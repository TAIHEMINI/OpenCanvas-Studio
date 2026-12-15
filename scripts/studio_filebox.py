"""Local file storage and on-demand previews for shared canvases."""

import hashlib
import json
import mimetypes
import re
import struct
from functools import lru_cache
from io import BytesIO
from itertools import islice
from pathlib import Path
from tempfile import NamedTemporaryFile
from threading import Lock
from zipfile import ZipFile

from PIL import Image, ImageChops, ImageOps, PngImagePlugin

from contest_db import BASE_DIR, INSP_IMG_DIR, sanitize_filename
from project_materials import find_project, parse_material
from studio_assets import write_asset
from studio_document_analysis import SECTION_LIMIT, analyze_sections, enrich_analysis

MAX_UPLOAD = 512 * 1024 * 1024
DESIGN = {".psd": "psd", ".psb": "psd", ".ai": "ai"}
OFFICE = {".pdf": "pdf", ".docx": "word", ".doc": "word", ".xlsx": "excel", ".xls": "excel", ".pptx": "pptx", ".ppt": "pptx"}
IMAGES = set(".png .jpg .jpeg .webp .avif .gif .bmp .tif .tiff .ico".split())
VIDEOS = set(".mp4 .m4v .webm .mov .ogv".split())
PREVIEW_LOCK = Lock()


def param(query, name, default=""):
    return query.get(name, [default])[0]


def asset_root(cid, db_path):
    project = find_project(cid, db_path)
    root = (project / "画布附件").resolve()
    if not root.is_relative_to(project):
        raise ValueError("画布附件目录无效")
    return root


def asset_folder(root, asset_id):
    if not re.fullmatch(r"[a-f0-9]{64}", asset_id):
        raise ValueError("附件标识无效")
    folder = (root / asset_id).resolve()
    if not folder.is_relative_to(root):
        raise ValueError("附件目录无效")
    return folder


def upload(stream, length, query, db_path):
    cid = param(query, "cid")
    supplied_name = Path(param(query, "name").replace("\\", "/")).name
    stem = Path(supplied_name).stem
    ext = Path(supplied_name).suffix.lower()
    name = sanitize_filename(stem, 110) + ext
    kind = DESIGN.get(ext) or OFFICE.get(ext)
    if not kind:
        kind = "image" if ext in IMAGES else "video" if ext in VIDEOS else ""
    if not kind or not 0 < length <= MAX_UPLOAD:
        raise ValueError("请选择受支持且小于 512 MB 的文件")
    root = asset_root(cid, db_path)
    root.mkdir(parents=True, exist_ok=True)
    digest = hashlib.sha256(ext.encode())
    with NamedTemporaryFile(dir=root, delete=False) as incoming:
        temporary = Path(incoming.name)
        try:
            remaining = length
            while remaining:
                chunk = stream.read(min(remaining, 1024 * 1024))
                if not chunk:
                    raise ValueError("上传中断，请重试")
                digest.update(chunk)
                incoming.write(chunk)
                remaining -= len(chunk)
            incoming.close()
            asset_id = digest.hexdigest()
            folder = asset_folder(root, asset_id)
            folder.mkdir(exist_ok=True)
            source = folder / ("original" + ext)
            if not source.exists():
                try:
                    temporary.rename(source)
                except FileExistsError:
                    pass
            info = {"cid": cid, "id": asset_id, "name": name, "kind": kind}
            if kind == "image":
                with Image.open(source) as image:
                    info["width"], info["height"] = image.size
                    if ext in {".tif", ".tiff", ".ico"}:
                        browser_image = folder / "image.png"
                        if not browser_image.exists():
                            converted = BytesIO()
                            ImageOps.exif_transpose(image).convert("RGBA").save(converted, "PNG")
                            write_asset(browser_image, converted.getvalue())
                    else:
                        browser_image = source
                info["image"] = browser_image.relative_to(BASE_DIR).as_posix()
            write_asset(folder / "metadata.json", json.dumps(info | {"ext": ext}, ensure_ascii=False).encode())
            return {"asset": info}
        finally:
            incoming.close()
            temporary.unlink(missing_ok=True)


def open_asset(query, db_path):
    folder = asset_folder(asset_root(param(query, "cid"), db_path), param(query, "id"))
    info = json.loads((folder / "metadata.json").read_text(encoding="utf-8"))
    source = folder / ("original" + info["ext"])
    if not source.is_file() or not source.resolve().is_relative_to(folder):
        raise ValueError("附件原件不存在")
    return source, info


def check_zip(path):
    with ZipFile(path) as archive:
        if sum(member.file_size for member in archive.infolist()) > 100 * 1024 * 1024:
            raise ValueError("办公文件展开后太大，请下载原件查看")


def preview_excel(path, sheet):
    if path.suffix == ".xls":
        import xlrd

        book = xlrd.open_workbook(str(path), on_demand=True)
        try:
            names = book.sheet_names()
            table = book.sheet_by_index(sheet if 0 <= sheet < len(names) else 0)
            rows = [table.row_values(row, end_colx=min(24, table.ncols)) for row in range(min(80, table.nrows))]
        finally:
            book.release_resources()
    else:
        from openpyxl import load_workbook

        check_zip(path)
        book = load_workbook(path, read_only=True, data_only=True, keep_links=False)
        try:
            names = [table.title for table in book.worksheets]
            if not names:
                return {"sheets": [], "rows": []}
            table = book[names[sheet if 0 <= sheet < len(names) else 0]]
            rows = list(table.iter_rows(max_row=min(80, table.max_row or 80),
                                        max_col=min(24, table.max_column or 24), values_only=True))
        finally:
            book.close()
    return {"sheets": names, "rows": [["" if value is None else str(value)[:600] for value in row] for row in rows]}


def open_pdf(path):
    import fitz

    document = fitz.open(path, filetype="pdf")
    if document.needs_pass or not len(document):
        document.close()
        raise ValueError("请先解锁文件再预览")
    return document


def open_psd(path):
    from psd_tools import PSDImage

    with path.open("rb") as stream:
        header = stream.read(26)
    if len(header) != 26 or header[:4] != b"8BPS":
        raise ValueError("无法读取这份 Photoshop 文件")
    height, width = struct.unpack_from(">II", header, 14)
    if not 0 < width * height <= 64_000_000:
        raise ValueError("画面超过 6400 万像素，请下载原件查看")
    return PSDImage.open(path)


def pdf_metadata(path, kind):
    try:
        with open_pdf(path) as document:
            layers = [{"index": xref, "name": values["name"], "extractable": True}
                      for xref, values in islice(document.get_ocgs().items(), 400)] if kind == "ai" else []
            first = document[0].rect if len(document) else None
            return {"pages": len(document), "layers": layers,
                    "aspect": first.width / first.height if first and first.height else None}
    except RuntimeError as exc:
        if kind == "ai":
            raise ValueError("请在 Illustrator 中以「创建 PDF 兼容文件」另存后预览") from exc
        raise ValueError("无法读取这份 PDF") from exc


@lru_cache(maxsize=64)
def preview_metadata(path, kind, sheet):
    if kind == "word":
        if path.suffix == ".doc":
            raise ValueError("旧版 DOC 可下载原件，请另存为 DOCX 后预览")
        check_zip(path)
        return {"text": parse_material(path)["text"]}
    if kind == "pptx":
        if path.suffix == ".ppt":
            raise ValueError("旧版 PPT 请先在「万能格式转换」转为 PDF/PPTX 或下载原件查看")
        check_zip(path)
        from pptx import Presentation
        prs = Presentation(str(path))
        slides_txt = []
        for i, slide in enumerate(prs.slides, 1):
            lines = [sh.text.strip() for sh in slide.shapes if getattr(sh, "has_text_frame", False) and sh.text.strip()]
            note = slide.notes_slide.notes_text_frame.text.strip() if slide.has_notes_slide and slide.notes_slide.notes_text_frame else ""
            block = f"【第 {i} 页】\n" + ("\n".join(lines) if lines else "（纯视觉页）")
            if note:
                block += f"\n[备注] {note}"
            slides_txt.append(block)
        return {"text": "\n\n".join(slides_txt) or "空白 PPTX 演示文稿", "pages": len(prs.slides)}
    if kind == "excel":
        return preview_excel(path, sheet)
    if kind in {"pdf", "ai"}:
        return pdf_metadata(path, kind)
    if kind == "psd":
        with PREVIEW_LOCK:
            psd = open_psd(path)
            layers = []
            for index, layer in enumerate(islice(psd.descendants(), 400)):
                extractable = layer.kind not in {"group", "artboard", "adjustment"} and layer.has_pixels()
                layers.append({"index": index, "name": layer.name, "extractable": extractable,
                               "visible": layer.is_visible(), "opacity": layer.opacity / 255})
            return {"pages": 1, "layers": layers, "width": psd.width, "height": psd.height}
    return {}


def render_page(source, kind, page, full=False):
    if kind == "psd":
        if page != 1:
            raise ValueError("页码无效")
        psd = open_psd(source)
        image = psd.topil() or psd.composite()
        if image is None:
            raise ValueError("源文件中没有可预览的画面")
        if not full:
            image.thumbnail((1440, 1440))
        out = BytesIO()
        image.convert("RGBA").save(out, "PNG")
        return out.getvalue()
    import fitz

    with open_pdf(source) as doc:
        if not 1 <= page <= len(doc):
            raise ValueError("页码无效")
        sheet = doc[page - 1]
        scale = min(5 if full else 3, (5200 if full else 1440) / max(sheet.rect.width, sheet.rect.height, 1))
        return sheet.get_pixmap(matrix=fitz.Matrix(scale, scale), alpha=kind == "ai").tobytes("png")


def render_layer(source, kind, index, page):
    if kind == "psd":
        from psd_tools.constants import ChannelID

        psd = open_psd(source)
        layer = next(islice(psd.descendants(), index, index + 1), None) if 0 <= index < 400 else None
        if layer is None or layer.kind in {"group", "artboard", "adjustment"} or not layer.has_pixels():
            raise ValueError("该图层没有可提取的像素")
        if layer.width * layer.height > 64_000_000:
            raise ValueError("图层超过 6400 万像素")
        image = layer.topil()
        if image is None:
            raise ValueError("无法提取该图层")
        out = BytesIO()
        if layer.has_mask() or layer.has_vector_mask():
            layer.opacity = 255
            image = layer.composite(viewport=layer.bbox, force=True, layer_filter=lambda item: item is layer) or image
        picture = image.convert("RGBA")
        if image.mode == "CMYK":
            alpha = layer.topil(ChannelID.TRANSPARENCY_MASK)
            if alpha is not None:
                picture.putalpha(alpha.convert("L"))
        metadata = PngImagePlugin.PngInfo()
        for key, value in {"x": layer.left, "y": layer.top, "canvasWidth": psd.width,
                           "canvasHeight": psd.height}.items():
            metadata.add_text(key, str(value))
        picture.save(out, "PNG", pnginfo=metadata)
        return out.getvalue(), image.width, image.height
    import fitz

    with open_pdf(source) as doc:
        groups = doc.get_ocgs()
        if index not in groups or not 1 <= page <= len(doc):
            raise ValueError("图层或页码无效")
        rect = doc[page - 1].rect
        scale = min(4, 5200 / max(rect.width, rect.height, 1))
        matrix = fitz.Matrix(scale, scale)
        def raster(enabled):
            doc.set_layer(-1, basestate="OFF", on=enabled, off=[key for key in groups if key not in enabled])
            with fitz.open(stream=doc.tobytes(), filetype="pdf") as isolated:
                return Image.open(BytesIO(isolated[page - 1].get_pixmap(matrix=matrix, alpha=True).tobytes("png"))).convert("RGBA")

        layer = raster([index])
        base = raster([])
        if base.getbbox():
            diff = ImageChops.difference(layer, base).split()
            changed = ImageChops.lighter(ImageChops.lighter(diff[0], diff[1]), ImageChops.lighter(diff[2], diff[3]))
            layer.putalpha(ImageChops.multiply(layer.getchannel("A"), changed.point([0] + [255] * 255)))
        out = BytesIO()
        layer.save(out, "PNG")
        return out.getvalue(), layer.width, layer.height


def archive_ocr(image):
    from studio_paddleocr import recognize as paddle_recognize

    image = ImageOps.exif_transpose(image)
    width, height = image.size
    vertical = height >= width
    span, cross = (height, width) if vertical else (width, height)
    tile_size = min(span, max(1, round(cross * 1.7), (span + 6) // 7)) if span > cross * 2.2 else span
    step = max(1, round(tile_size * .86))
    offset = 0
    lines = []
    while True:
        end = min(span, offset + tile_size)
        bounds = (0, offset, width, end) if vertical else (offset, 0, end, height)
        tile = image.crop(bounds).convert("RGBA")
        original_width, original_height = tile.size
        tile.thumbnail((1600, 1600))
        background = Image.new("RGB", tile.size, "white")
        background.paste(tile, mask=tile.getchannel("A"))
        sx, sy = original_width / tile.width, original_height / tile.height
        for line in paddle_recognize(background, "medium", details=True):
            x0, y0, x1, y1 = line["box"]
            if offset and (y1 if vertical else x1) < (tile_size - step) / (sy if vertical else sx) * .6:
                continue
            line["box"] = [x0 * sx + bounds[0], y0 * sy + bounds[1], x1 * sx + bounds[0], y1 * sy + bounds[1]]
            lines.append(line)
        if end == span:
            break
        offset += step
    lines.sort(key=lambda item: (item["box"][1], item["box"][0]))
    return [line for line in lines if line["score"] >= .68]


def analysis_pdf_text(page):
    # Keep separated columns together, especially percentages beside rubric titles.
    import fitz

    original = page.get_text()
    if re.search(r"(作品征集|征稿时间|投稿时间)[：:]\s*\d{4}年",original):
        return original
    lines = [line["bbox"] for block in page.get_text("dict", flags=fitz.TEXTFLAGS_TEXT)["blocks"]
             for line in block.get("lines", ())]
    width, height = page.cropbox.width, page.cropbox.height
    middle = width / 2
    left = sum(box[2] <= middle for box in lines)
    right = sum(box[0] >= middle for box in lines)
    if left >= 3 and right >= 3 and left + right >= len(lines) * .9:
        columns = (fitz.Rect(0, 0, middle, height), fitz.Rect(middle, 0, width, height))
        joined = "\n\n".join(page.get_text(sort=True, clip=column).strip() for column in columns)
        text = page.get_text(sort=True)
        if len(re.sub(r"\s+", "", joined)) >= len(re.sub(r"\s+", "", text)) * .97:
            return joined
        return text
    return page.get_text(sort=True)


def analysis_pdf_boxes(page):
    import fitz

    boxes = []
    for block in page.get_text("dict", flags=fitz.TEXTFLAGS_TEXT, sort=True)["blocks"]:
        for line in block.get("lines", ()):
            text = "".join(span["text"] for span in line["spans"]).strip()
            if not text:
                continue
            rect = fitz.Rect(line["bbox"]) * page.rotation_matrix
            boxes.append((text, [rect.x0/page.rect.width, rect.y0/page.rect.height,
                                rect.x1/page.rect.width, rect.y1/page.rect.height]))
    return boxes


def analysis_image_text(raster, native=""):
    lines = archive_ocr(raster)
    width, height = ImageOps.exif_transpose(raster).size
    boxes = [(line["text"], [line["box"][0]/width, line["box"][1]/height,
                           line["box"][2]/width, line["box"][3]/height]) for line in lines]
    seen = set(line.strip() for line in native.splitlines() if line.strip())
    unique = []
    for line in lines:
        text = line["text"].strip()
        if text and text not in seen:
            unique.append(text)
            seen.add(text)
    return "\n".join(filter(None, (native, "\n".join(unique)))), boxes


ANALYSIS_TEXT_LIMIT = 180_000


def spreadsheet_sections(source):
    """Read worksheet contents separately from the small interactive preview."""
    from openpyxl.utils import get_column_letter

    legacy = source.suffix.lower() == ".xls"
    if legacy:
        import xlrd
        book = xlrd.open_workbook(str(source), on_demand=True)
    else:
        from openpyxl import load_workbook
        check_zip(source)
        book = load_workbook(source, read_only=True, data_only=True, keep_links=False)
    total = 0
    try:
        names = book.sheet_names() if legacy else [s.title for s in book.worksheets]
        for index, name in enumerate(names):
            sheet = book.sheet_by_index(index) if legacy else book[name]
            if legacy:
                rows = (sheet.row_values(i) for i in range(sheet.nrows))
            else:
                sheet.reset_dimensions()
                rows = sheet.iter_rows(values_only=True)
            lines, start, last, size = [], 0, 0, 0
            for num, row in enumerate(rows, 1):
                if num > 50000:
                    raise ValueError(f"{name} 超过 5 万行，请按工作表拆分或清理多余空行")
                line = " · ".join(f"{get_column_letter(col)}{num} {str(cell).strip()}"
                                  for col, cell in enumerate(row, 1) if cell is not None and str(cell).strip())
                if not line:
                    continue
                total += len(line) + 1
                if total > ANALYSIS_TEXT_LIMIT:
                    raise ValueError("表格正文超过 18 万字，请按工作表拆分后归档")
                if lines and size + len(line) >= SECTION_LIMIT:
                    yield {"location": f"{name} · 第 {start}–{last} 行", "sheet": index,
                           "text": "\n".join(lines), "method": "原文"}
                    lines, size = [], 0
                if not lines:
                    start = num
                lines.append(line)
                last = num
                size += len(line) + 1
            if lines:
                yield {"location": f"{name} · 第 {start}–{last} 行", "sheet": index,
                       "text": "\n".join(lines), "method": "原文"}
    finally:
        book.release_resources() if legacy else book.close()


def page_needs_ocr(page, text):
    if len(text) < 30:
        return True
    if len(text) >= 500:
        return False
    # A large placed scan with a short, selectable header can hide the requirements.
    import fitz
    bounds = fitz.Rect(0, 0, page.cropbox.width, page.cropbox.height)
    return any((fitz.Rect(item["bbox"]) & bounds).get_area() > bounds.get_area() * .32
               for item in page.get_image_info())


def document_sections(source, kind):
    if kind in {"pdf", "ai"}:
        import fitz

        with open_pdf(source) as document:
            for unit, page in enumerate(document, 1):
                text = analysis_pdf_text(page).strip()
                method = "原文"
                boxes = analysis_pdf_boxes(page)
                if page_needs_ocr(page, text):
                    scale = min(5, 5200 / max(page.rect.width, page.rect.height, 1),
                                1800 / max(min(page.rect.width, page.rect.height), 1))
                    with Image.open(BytesIO(page.get_pixmap(matrix=fitz.Matrix(scale, scale)).tobytes("png"))) as raster:
                        try:
                            recognized, ocr_boxes = analysis_image_text(raster, text)
                            boxes.extend(ocr_boxes)
                        except (RuntimeError, ValueError):
                            recognized = text
                        method = ("原文 + OCR" if text else "OCR") if recognized != text else "待核对"
                        text = recognized
                yield {"location": f"第 {unit} 页", "page": unit, "rect": [0, 0, 1, 1],
                       "text": text, "method": method, "boxes": boxes}
    elif kind in {"image", "psd"}:
        with Image.open(BytesIO(render_page(source, kind, 1, full=True)) if kind == "psd" else source) as raster:
            text, boxes = analysis_image_text(raster)
        yield {"location": "原图", "page": 1, "rect": [0, 0, 1, 1], "text": text, "method": "OCR", "boxes": boxes}
    elif kind == "word":
        if source.suffix.lower() == ".doc":
            raise ValueError("旧版 DOC 请先另存为 DOCX 后解析")
        check_zip(source)
        doc = parse_material(source, text_limit=ANALYSIS_TEXT_LIMIT)
        if doc["notice"]:
            raise ValueError("正文超过 18 万字，请拆分文档后归档")
        lines = doc["text"].splitlines()
        for i in range(0, len(lines), 20):
            yield {"location": f"正文第 {i+1}–{min(i+20,len(lines))} 行",
                   "text": "\n".join(lines[i:i+20]), "method": "原文"}
    elif kind == "excel":
        yield from spreadsheet_sections(source)
    else:
        raise ValueError("该格式暂不支持解析归档")


def analyze_asset(source, info):
    from studio_paddleocr import release_worker

    reviewed = source.with_name("analysis-reviewed.json")
    if reviewed.is_file():
        try:
            verified = json.loads(reviewed.read_text(encoding="utf-8"))
            with source.open("rb") as original:
                digest = hashlib.file_digest(original, "sha256").hexdigest()
            if digest == verified["sha256"]:
                result = verified["analysis"]
                locations = {int(key): ref for key, ref in result["sources"].items()}
                if info["kind"] in {"pdf", "ai"}:
                    with open_pdf(source) as document:
                        pages = {ref["page"] for ref in locations.values()
                                 if 1 <= ref.get("page", 0) <= len(document)}
                        boxes = {page: analysis_pdf_boxes(document[page-1]) for page in pages}
                        locations = {key: {**ref, "boxes": boxes.get(ref.get("page"), [])}
                                     for key, ref in locations.items()}
                return enrich_analysis(result, locations)
        except (OSError, ValueError, KeyError, TypeError):
            pass

    sections, unread = [], []
    try:
        for entry in document_sections(source, info["kind"]):
            content = entry.pop("text").strip()
            if entry["method"] == "待核对" or not content:
                unread.append(entry["location"])
            while content:
                end = len(content) if len(content) <= SECTION_LIMIT else content.rfind("\n", SECTION_LIMIT * 3 // 4, SECTION_LIMIT)
                if end < 1:
                    end = SECTION_LIMIT
                sections.append({**entry, "id": len(sections) + 1, "text": content[:end]})
                content = content[end:].lstrip()
    finally:
        release_worker()
    result = analyze_sections(info["name"], sections)
    result["unread"] = unread
    return result


def fetch_asset(query, db_path):
    source, info = open_asset(query, db_path)
    action = param(query, "view", "preview")
    kind = info["kind"]
    if action == "original":
        requested = Path(param(query, "name", info["name"]))
        name = sanitize_filename(requested.stem, 110) + source.suffix
        return source, "application/octet-stream", name
    if action == "image" and kind == "image":
        rendered = source.with_name("image.png")
        image = rendered if rendered.is_file() else source
        return image, mimetypes.guess_type(image.name)[0] or "application/octet-stream", ""
    if action == "video" and kind == "video":
        content_type = {".m4v": "video/mp4", ".mov": "video/quicktime"}.get(source.suffix)
        return source, content_type or mimetypes.guess_type(source.name)[0] or "video/mp4", ""
    if action == "preview":
        return preview_metadata(source, kind, max(0, int(param(query, "sheet", "0"))))
    if action == "analysis":
        return analyze_asset(source, info)
    page = int(param(query, "page", "1"))
    if action == "text" and kind in {"pdf", "ai"}:
        with open_pdf(source) as doc:
            if not 1 <= page <= len(doc):
                raise ValueError("页码无效")
            return {"text": doc[page - 1].get_text(sort=True)[:40000]}
    if action == "page" and kind in {"pdf", "psd", "ai"}:
        full = param(query, "quality") == "source"
        image = source.with_name(f"page-{'source-' if full else ''}{page}.png")
        with PREVIEW_LOCK:
            if not image.exists():
                write_asset(image, render_page(source, kind, page, full))
        return image, "image/png", ""
    if action == "layer" and kind in {"psd", "ai"}:
        index = int(param(query, "layer"))
        target = source.with_name(f"layer-rgba-v2-{page}-{index}.png")
        with PREVIEW_LOCK:
            if not target.is_file():
                data, _, _ = render_layer(source, kind, index, page)
                write_asset(target, data)
            with Image.open(target) as raster:
                width, height = raster.size
                geometry = {key: int(raster.info.get(key, fallback)) for key, fallback in
                            {"x": 0, "y": 0, "canvasWidth": width, "canvasHeight": height}.items()}
        return {"image": target.relative_to(BASE_DIR).as_posix(), "width": width, "height": height, **geometry}
    raise ValueError("该文件不支持此预览")


def recognize(body, db_path):
    from studio_paddleocr import recognize as paddle_recognize

    project_root = asset_root(str(body.get("cid") or ""), db_path)
    source = (BASE_DIR / str(body.get("image") or "")).resolve()
    if not any(source.is_relative_to(root) for root in (project_root, INSP_IMG_DIR.resolve())) or source.suffix.lower() not in IMAGES:
        raise ValueError("请选择本项目内的图片")
    with Image.open(source) as image:
        rgb = ImageOps.exif_transpose(image).convert("RGBA")
        rgb.thumbnail((2800, 2800))
        background = Image.new("RGB", rgb.size, "#fff")
        background.paste(rgb, mask=rgb.getchannel("A"))
    tier = str(body.get("model") or "small").lower().strip()
    return {"text": paddle_recognize(background, tier), "model": "PP-OCRv6 " + tier.title()}
