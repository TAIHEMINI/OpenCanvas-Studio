"""Universal Office, Pro Design (Layered PSD / Vector / Raster), 3D (GLB) & External Watchdog Converters.
100% cross-platform (Windows + macOS Apple Silicon M4).
"""

from __future__ import annotations

import base64
import datetime
import io
import json
import os
import platform
import re
import struct
import subprocess
import threading
import time
from contextlib import closing
from pathlib import Path

from PIL import Image, ImageOps

from contest_db import BASE_DIR, DB_PATH, WORKSPACE_DIR, get_conn, sanitize_filename
from studio_engines import find_cli_tool, get_engine_config

# ==============================================================================
# 1. Pure-Python Spec-Compliant RGBA Layered PSD Writer (Zero Cython Dependency!)
# ==============================================================================

def _packbits_row(data: bytes) -> bytes:
    """Adobe PackBits RLE encoder for PSD scanlines."""
    out = bytearray()
    n = len(data)
    i = 0
    while i < n:
        # Look for run of >= 3 identical bytes
        run_len = 1
        while i + run_len < n and data[i + run_len] == data[i] and run_len < 128:
            run_len += 1
        if run_len >= 3:
            out.append((257 - run_len) & 0xFF)
            out.append(data[i])
            i += run_len
        else:
            lit_start = i
            lit_len = 0
            while i < n and lit_len < 128:
                if i + 2 < n and data[i] == data[i + 1] == data[i + 2]:
                    break
                i += 1
                lit_len += 1
            out.append((lit_len - 1) & 0xFF)
            out.extend(data[lit_start:lit_start + lit_len])
    return bytes(out)


def _encode_psd_channel_rle(channel_bytes: bytes, width: int, height: int) -> bytes:
    """Encode a single 8-bit PSD channel with PackBits RLE (compression=1)."""
    if width <= 0 or height <= 0:
        return struct.pack(">H", 0)
    rows = []
    counts = []
    for y in range(height):
        row = channel_bytes[y * width:(y + 1) * width]
        comp = _packbits_row(row)
        rows.append(comp)
        counts.append(len(comp))
    return struct.pack(">H", 1) + struct.pack(f">{height}H", *counts) + b"".join(rows)


def export_layered_psd(width: int, height: int, layers: list[dict], out_path: Path) -> Path:
    """Write a real multi-layer 8-bit RGBA Adobe Photoshop .psd file.
    Each layer dict: {"name": str, "image": PIL.Image (RGBA), "x": int, "y": int, "opacity": 0..255, "visible": bool}
    """
    width = max(1, min(30000, int(width)))
    height = max(1, min(30000, int(height)))
    if not layers:
        layers = [{"name": "背景", "image": Image.new("RGBA", (width, height), (255, 255, 255, 255)), "x": 0, "y": 0, "opacity": 255, "visible": True}]

    composite = Image.new("RGBA", (width, height), (255, 255, 255, 255))
    layer_records = bytearray()
    channel_blobs = bytearray()

    for idx, layer in enumerate(layers):
        img = layer["image"].convert("RGBA")
        lx = int(layer.get("x", 0))
        ly = int(layer.get("y", 0))
        lw, lh = img.size
        opacity = max(0, min(255, int(layer.get("opacity", 255))))
        visible = bool(layer.get("visible", True))
        name = str(layer.get("name") or f"图层 {idx + 1}").strip()[:60]

        if visible:
            paste_img = img
            if opacity < 255:
                r, g, b, a = img.split()
                a = a.point(lambda v: int(v * opacity / 255))
                paste_img = Image.merge("RGBA", (r, g, b, a))
            composite.alpha_composite(paste_img, dest=(max(0, lx), max(0, ly)))

        # Split channels: A(-1), R(0), G(1), B(2)
        r_ch, g_ch, b_ch, a_ch = img.split()
        ch_specs = [
            (-1, _encode_psd_channel_rle(a_ch.tobytes(), lw, lh)),
            (0, _encode_psd_channel_rle(r_ch.tobytes(), lw, lh)),
            (1, _encode_psd_channel_rle(g_ch.tobytes(), lw, lh)),
            (2, _encode_psd_channel_rle(b_ch.tobytes(), lw, lh)),
        ]

        # Layer record header: top, left, bottom, right
        layer_records.extend(struct.pack(">iiii", ly, lx, ly + lh, lx + lw))
        layer_records.extend(struct.pack(">H", len(ch_specs)))
        for ch_id, ch_data in ch_specs:
            layer_records.extend(struct.pack(">hI", ch_id, len(ch_data)))
            channel_blobs.extend(ch_data)

        # Blend mode signature + key ('norm') + opacity + clipping + flags + filler
        flags = 0 if visible else 2
        layer_records.extend(b"8BIMnorm")
        layer_records.extend(struct.pack(">BBBB", opacity, 0, flags, 0))

        # Extra data: mask(4=0), blending ranges(4=0), Pascal name (padded to 4 bytes), luni Unicode name
        ascii_name = name.encode("latin-1", "replace")[:255]
        pascal = bytes([len(ascii_name)]) + ascii_name
        while len(pascal) % 4 != 0:
            pascal += b"\x00"
        utf16 = name.encode("utf-16-be")
        luni_data = struct.pack(">I", len(name)) + utf16
        if len(luni_data) % 2 != 0:
            luni_data += b"\x00"
        luni_block = b"8BIMluni" + struct.pack(">I", len(luni_data)) + luni_data
        extra = struct.pack(">II", 0, 0) + pascal + luni_block
        layer_records.extend(struct.pack(">I", len(extra)))
        layer_records.extend(extra)

    layer_info = struct.pack(">h", -len(layers)) + bytes(layer_records) + bytes(channel_blobs)
    if len(layer_info) % 2 != 0:
        layer_info += b"\x00"

    layer_and_mask = struct.pack(">I", len(layer_info)) + layer_info + struct.pack(">I", 0)

    # Merged composite image (4 channels RGBA, PackBits RLE)
    cr, cg, cb, ca = composite.split()
    comp_counts = []
    comp_rows = []
    for ch in (cr, cg, cb, ca):
        raw = ch.tobytes()
        for y in range(height):
            comp = _packbits_row(raw[y * width:(y + 1) * width])
            comp_counts.append(len(comp))
            comp_rows.append(comp)
    image_data = struct.pack(">H", 1) + struct.pack(f">{len(comp_counts)}H", *comp_counts) + b"".join(comp_rows)

    # File Header (26 bytes): 8BPS, v1, 6 zero bytes, 4 channels, H, W, 8-bit, RGB(3)
    header = struct.pack(">4sH6sHIIHH", b"8BPS", 1, b"\x00" * 6, 4, height, width, 8, 3)
    color_mode = struct.pack(">I", 0)
    image_resources = struct.pack(">I", 0)

    out_path.parent.mkdir(parents=True, exist_ok=True)
    with out_path.open("wb") as f:
        f.write(header)
        f.write(color_mode)
        f.write(image_resources)
        f.write(struct.pack(">I", len(layer_and_mask)))
        f.write(layer_and_mask)
        f.write(image_data)
    return out_path


# ==============================================================================
# 2. Office Exports: Editable 16:9 PPTX Proposal & Formatted DOCX Brief
# ==============================================================================

def _decode_data_url_image(data_url: str) -> Image.Image:
    raw = base64.b64decode(data_url.split(",", 1)[1] if "," in data_url else data_url)
    return Image.open(io.BytesIO(raw))


def export_board_pptx(pages: list[dict], deck_title: str, out_path: Path) -> Path:
    """Export artboard pages into an editable 16:9 widescreen PowerPoint (.pptx)."""
    from pptx import Presentation
    from pptx.dml.color import RGBColor
    from pptx.util import Inches, Pt

    prs = Presentation()
    prs.slide_width = Inches(13.333)
    prs.slide_height = Inches(7.5)
    blank_layout = prs.slide_layouts[6]

    for idx, page in enumerate(pages):
        slide = prs.slides.add_slide(blank_layout)
        # Subtle dark/neutral background
        bg = slide.background.fill
        bg.solid()
        bg.fore_color.rgb = RGBColor(246, 248, 251)

        data_url = page.get("data_url", "")
        if data_url:
            img = _decode_data_url_image(data_url)
            buf = io.BytesIO()
            img.convert("RGB").save(buf, format="PNG")
            buf.seek(0)
            iw, ih = img.size
            slide_w, slide_h = 13.333, 7.5
            scale = min(slide_w / max(iw, 1), slide_h / max(ih, 1))
            dw, dh = iw * scale, ih * scale
            left = (slide_w - dw) / 2
            top = (slide_h - dh) / 2
            slide.shapes.add_picture(buf, Inches(left), Inches(top), width=Inches(dw), height=Inches(dh))
        else:
            tx = slide.shapes.add_textbox(Inches(0.8), Inches(2.5), Inches(11.7), Inches(2.0))
            tf = tx.text_frame
            p = tf.paragraphs[0]
            p.text = page.get("name") or f"{deck_title} · 第 {idx + 1} 页"
            p.font.size = Pt(36)
            p.font.bold = True

        # Add speaker notes
        notes_text = page.get("notes") or f"{deck_title} - {page.get('name', f'P{idx+1:02d}')}"
        if notes_text:
            slide.notes_slide.notes_text_frame.text = str(notes_text)

    out_path.parent.mkdir(parents=True, exist_ok=True)
    prs.save(str(out_path))
    return out_path


def export_brief_docx(
    title: str,
    contest: dict | None,
    design_statement: str,
    sections: list[dict],
    pages: list[dict],
    out_path: Path,
) -> Path:
    """Export a formatted competition submission document (.docx)."""
    from docx import Document
    from docx.shared import Inches, Pt

    doc = Document()
    style = doc.styles["Normal"]
    style.font.name = "Microsoft YaHei"
    style.font.size = Pt(10.5)

    doc.add_heading(title or "参赛作品申报与设计说明", level=0)
    meta = doc.add_paragraph()
    meta.add_run(f"生成日期：{datetime.date.today().isoformat()}").italic = True

    if contest:
        doc.add_heading("一、赛事基本信息", level=1)
        table = doc.add_table(rows=5, cols=2)
        table.style = "Light Grid Accent 1"
        rows = [
            ("赛事名称", contest.get("title") or "-"),
            ("主办单位", contest.get("organizer") or "-"),
            ("参赛赛道", contest.get("category") or "-"),
            ("最高奖金", str(contest.get("prize_desc") or contest.get("max_prize") or "-")),
            ("截稿时间", str(contest.get("deadline_text") or contest.get("deadline_date") or "-")),
        ]
        for i, (k, v) in enumerate(rows):
            table.cell(i, 0).text = k
            table.cell(i, 1).text = v

    if design_statement:
        doc.add_heading("二、核心设计说明", level=1)
        for para in str(design_statement).splitlines():
            if para.strip():
                doc.add_paragraph(para.strip())

    if sections:
        doc.add_heading("三、创作策略与规范核对", level=1)
        for sec in sections:
            if sec.get("heading"):
                doc.add_heading(str(sec["heading"]), level=2)
            for line in str(sec.get("body") or "").splitlines():
                if line.strip():
                    doc.add_paragraph(line.strip())

    if pages:
        doc.add_heading("四、作品展板与视觉预览", level=1)
        for idx, page in enumerate(pages[:16]):
            doc.add_heading(page.get("name") or f"展板 P{idx + 1:02d}", level=2)
            if page.get("data_url"):
                img = _decode_data_url_image(page["data_url"])
                buf = io.BytesIO()
                img.convert("RGB").save(buf, format="JPEG", quality=90)
                buf.seek(0)
                doc.add_picture(buf, width=Inches(6.0))
            if page.get("notes"):
                doc.add_paragraph(str(page["notes"]))

    out_path.parent.mkdir(parents=True, exist_ok=True)
    doc.save(str(out_path))
    return out_path


# ==============================================================================
# 3. Universal Format Conversion (Raster / Vector / Office / 3D -> GLB)
# ==============================================================================

def convert_raster_image(src_path: Path, target_fmt: str, out_path: Path, dpi: int = 300, max_mb: float = 0) -> dict:
    fmt = target_fmt.lower().strip(".")
    with Image.open(src_path) as im:
        im = ImageOps.exif_transpose(im)
        out_path.parent.mkdir(parents=True, exist_ok=True)
        if fmt in ("jpg", "jpeg", "cmyk_jpg"):
            mode = "CMYK" if fmt == "cmyk_jpg" else "RGB"
            if im.mode in ("RGBA", "LA", "P"):
                bg = Image.new("RGB", im.size, (255, 255, 255))
                bg.paste(im.convert("RGBA"), mask=im.convert("RGBA").getchannel("A"))
                out_im = bg.convert(mode)
            else:
                out_im = im.convert(mode)
            q = 95
            while True:
                buf = io.BytesIO()
                out_im.save(buf, format="JPEG", quality=q, dpi=(dpi, dpi), subsampling=0 if q >= 90 else 2)
                if not max_mb or buf.tell() <= max_mb * 1024 * 1024 or q <= 35:
                    out_path.write_bytes(buf.getvalue())
                    break
                q -= 8
        elif fmt == "png":
            im.convert("RGBA").save(out_path, format="PNG", dpi=(dpi, dpi))
        elif fmt == "webp":
            im.convert("RGBA").save(out_path, format="WEBP", quality=92, method=6)
        elif fmt in ("tif", "tiff", "cmyk_tiff"):
            mode = "CMYK" if fmt == "cmyk_tiff" else "RGB"
            im.convert(mode).save(out_path, format="TIFF", compression="tiff_lzw", dpi=(dpi, dpi))
        elif fmt == "bmp":
            im.convert("RGB").save(out_path, format="BMP")
        elif fmt == "ico":
            im.convert("RGBA").save(out_path, format="ICO", sizes=[(256, 256), (128, 128), (64, 64), (32, 32)])
        elif fmt == "pdf":
            im.convert("RGB").save(out_path, format="PDF", resolution=float(dpi))
        elif fmt == "eps":
            if im.mode in ("RGBA", "LA", "P"):
                bg = Image.new("RGB", im.size, (255, 255, 255))
                bg.paste(im.convert("RGBA"), mask=im.convert("RGBA").getchannel("A"))
                bg.save(out_path, format="EPS")
            else:
                im.convert("RGB").save(out_path, format="EPS")
        elif fmt == "psd":
            export_layered_psd(im.width, im.height, [{"name": src_path.stem, "image": im.convert("RGBA"), "x": 0, "y": 0}], out_path)
        elif fmt == "docx":
            buf = io.BytesIO()
            im.convert("RGB").save(buf, format="PNG")
            durl = "data:image/png;base64," + base64.b64encode(buf.getvalue()).decode("ascii")
            export_brief_docx(src_path.stem, None, "", [], [{"name": src_path.stem, "data_url": durl}], out_path)
        else:
            raise ValueError(f"暂不支持转换到格式：{target_fmt}")
    return {"path": str(out_path), "size_kb": round(out_path.stat().st_size / 1024, 1)}


def convert_3d_to_glb(src_path: Path, out_path: Path, db_path: Path = DB_PATH) -> dict:
    """Convert .obj / .stl / .ply / .off / .gltf / .glb (or .fbx/.blend via Blender) to normalized .glb."""
    ext = src_path.suffix.lower()
    out_path.parent.mkdir(parents=True, exist_ok=True)
    if ext == ".glb":
        if src_path.resolve() != out_path.resolve():
            out_path.write_bytes(src_path.read_bytes())
    elif ext in (".obj", ".stl", ".ply", ".off", ".gltf", ".3mf", ".dae"):
        import trimesh
        loaded = trimesh.load(str(src_path), force="scene")
        loaded.export(str(out_path), file_type="glb")
    elif ext in (".fbx", ".blend", ".wrl", ".3ds"):
        cfg = get_engine_config(db_path)
        blender = find_cli_tool("blender", cfg["engines_dir"])
        if not blender:
            raise ValueError(f"转换 {ext.upper()} 需要安装开源 Blender（支持放在 D:\\DesignStudio_Engines\\blender 或系统 PATH），.glb/.obj/.stl 可免装直读")
        script = (
            "import bpy, sys; bpy.ops.wm.read_factory_settings(use_empty=True); "
            f"src=r'''{src_path}'''; dst=r'''{out_path}'''; "
            + ("bpy.ops.import_scene.fbx(filepath=src)" if ext == ".fbx" else "bpy.ops.wm.open_mainfile(filepath=src)")
            + "; bpy.ops.export_scene.gltf(filepath=dst, export_format='GLB')"
        )
        res = subprocess.run([blender, "--background", "--python-expr", script], capture_output=True, text=True, timeout=120)
        if res.returncode != 0 or not out_path.exists():
            raise ValueError("Blender 转换 3D 失败：" + (res.stderr or res.stdout)[-240:])
    else:
        raise ValueError(f"暂不支持的 3D 格式：{ext}")

    stats = {"vertices": 0, "faces": 0, "size_kb": round(out_path.stat().st_size / 1024, 1)}
    try:
        import trimesh
        scene = trimesh.load(str(out_path), force="scene")
        for g in scene.geometry.values():
            stats["vertices"] += int(len(getattr(g, "vertices", [])))
            stats["faces"] += int(len(getattr(g, "faces", [])))
    except Exception:
        pass
    return stats


def convert_any_file(src_path: Path, target_fmt: str, out_path: Path, options: dict | None = None, db_path: Path = DB_PATH) -> dict:
    """Unified converter entry for Office, Vector (AI/EPS/SVG/PDF), Raster, PSD & 3D."""
    opts = options or {}
    src_ext = src_path.suffix.lower()
    tgt = target_fmt.lower().strip(".")
    cfg = get_engine_config(db_path)

    # 3D -> GLB / OBJ / STL / PLY
    if tgt in ("glb", "obj", "stl", "ply") and src_ext in (".glb", ".gltf", ".obj", ".stl", ".ply", ".off", ".3mf", ".fbx", ".blend", ".dae", ".wrl", ".3ds"):
        if tgt == "glb":
            return convert_3d_to_glb(src_path, out_path, db_path)
        import trimesh
        if src_ext in (".fbx", ".blend"):
            tmp_glb = out_path.with_suffix(".tmp.glb")
            try:
                convert_3d_to_glb(src_path, tmp_glb, db_path)
                loaded = trimesh.load(str(tmp_glb), force="scene")
            finally:
                tmp_glb.unlink(missing_ok=True)
        else:
            loaded = trimesh.load(str(src_path), force="scene")
        out_path.parent.mkdir(parents=True, exist_ok=True)
        loaded.export(str(out_path), file_type=tgt)
        return {"path": str(out_path), "size_kb": round(out_path.stat().st_size / 1024, 1), "engine": "trimesh"}

    # Vector / AI / EPS / SVG / PDF via Inkscape (or PyMuPDF pure-Python fallback)
    if src_ext in (".svg", ".ai", ".eps", ".pdf") and tgt in ("svg", "pdf", "eps", "png", "jpg", "cmyk_jpg", "webp", "psd", "cmyk_tiff", "pptx"):
        inkscape = find_cli_tool("inkscape", cfg["engines_dir"])
        if inkscape and tgt in ("svg", "pdf", "eps", "png"):
            cmd = [inkscape, str(src_path), f"--export-type={tgt}", f"--export-filename={out_path}"]
            if opts.get("text_to_path"):
                cmd.append("--export-text-to-path")
            if tgt == "png":
                cmd.append(f"--export-dpi={int(opts.get('dpi') or 300)}")
            res = subprocess.run(cmd, capture_output=True, text=True, timeout=90)
            if res.returncode == 0 and out_path.exists():
                return {"path": str(out_path), "size_kb": round(out_path.stat().st_size / 1024, 1), "engine": "inkscape"}
        # Pure Python PyMuPDF fallback for SVG -> PDF / PNG / JPG / PSD / PPTX / EPS
        if src_ext == ".svg" and tgt in ("pdf", "png", "jpg", "cmyk_jpg", "webp", "psd", "cmyk_tiff", "pptx", "eps"):
            import fitz
            with fitz.open(str(src_path), filetype="svg") as svg_doc:
                pdf_bytes = svg_doc.convert_to_pdf()
            if tgt == "pdf":
                out_path.parent.mkdir(parents=True, exist_ok=True)
                out_path.write_bytes(pdf_bytes)
                return {"path": str(out_path), "size_kb": round(out_path.stat().st_size / 1024, 1), "engine": "pymupdf"}
            dpi = int(opts.get("dpi") or 300)
            with fitz.open("pdf", pdf_bytes) as pdf_doc:
                pix = pdf_doc[0].get_pixmap(dpi=dpi, alpha=(tgt in ("png", "webp", "psd")))
            tmp_png = out_path.with_suffix(".tmp.png")
            pix.save(str(tmp_png))
            try:
                if tgt == "pptx":
                    return convert_any_file(tmp_png, "pptx", out_path, opts, db_path)
                return convert_raster_image(tmp_png, tgt, out_path, dpi=dpi, max_mb=float(opts.get("max_mb") or 0))
            finally:
                tmp_png.unlink(missing_ok=True)
        # Pure Python PyMuPDF fallback for PDF / PDF-compatible AI -> PNG/JPG/CMYK/PSD/SVG/EPS
        if src_ext in (".pdf", ".ai") and tgt in ("svg", "png", "jpg", "cmyk_jpg", "webp", "psd", "cmyk_tiff", "eps"):
            import fitz
            with fitz.open(str(src_path), filetype="pdf") as doc:
                page = doc[0]
                if tgt == "svg":
                    out_path.write_text(page.get_svg_image(), encoding="utf-8")
                    return {"path": str(out_path), "size_kb": round(out_path.stat().st_size / 1024, 1), "engine": "pymupdf"}
                dpi = int(opts.get("dpi") or 300)
                pix = page.get_pixmap(dpi=dpi, alpha=(tgt in ("png", "webp", "psd")))
                tmp_png = out_path.with_suffix(".tmp.png")
                pix.save(str(tmp_png))
                try:
                    return convert_raster_image(tmp_png, tgt, out_path, dpi=dpi, max_mb=float(opts.get("max_mb") or 0))
                finally:
                    tmp_png.unlink(missing_ok=True)
        if tgt in ("eps", "svg") and not inkscape:
            raise ValueError("AI/EPS/SVG 矢量无损互转与文字转曲需要便携版 Inkscape（安装到 D:\\DesignStudio_Engines\\inkscape 或系统 PATH 即可自动识别）")

    # PDF -> DOCX via pdf2docx
    if src_ext == ".pdf" and tgt == "docx":
        from pdf2docx import Converter
        cv = Converter(str(src_path))
        try:
            cv.convert(str(out_path))
        finally:
            cv.close()
        return {"path": str(out_path), "size_kb": round(out_path.stat().st_size / 1024, 1), "engine": "pdf2docx"}

    # PDF -> PPTX (Pure Python PyMuPDF + python-pptx, works offline on Windows & Mac!)
    if src_ext == ".pdf" and tgt == "pptx":
        import fitz
        pages = []
        dpi = int(opts.get("dpi") or 180)
        with fitz.open(str(src_path), filetype="pdf") as doc:
            for idx in range(min(len(doc), 40)):
                pix = doc[idx].get_pixmap(dpi=dpi)
                b64 = base64.b64encode(pix.tobytes("png")).decode("ascii")
                pages.append({"name": f"第 {idx + 1} 页", "data_url": "data:image/png;base64," + b64, "notes": doc[idx].get_text().strip()[:1000]})
        export_board_pptx(pages, src_path.stem, out_path)
        return {"path": str(out_path), "size_kb": round(out_path.stat().st_size / 1024, 1), "engine": "pymupdf+python-pptx"}

    # DOCX / PPTX -> TXT / MD or PPTX -> DOCX text summary
    if src_ext == ".pptx" and tgt == "docx":
        from pptx import Presentation
        prs = Presentation(str(src_path))
        secs = []
        for idx, slide in enumerate(prs.slides):
            texts = [sh.text.strip() for sh in slide.shapes if getattr(sh, "has_text_frame", False) and sh.text.strip()]
            secs.append({"heading": f"幻灯片 {idx + 1}", "body": "\n".join(texts) or "（无正文文本）"})
        export_brief_docx(src_path.stem, None, "", secs, [], out_path)
        return {"path": str(out_path), "size_kb": round(out_path.stat().st_size / 1024, 1), "engine": "python-pptx+docx"}

    # Raster / PSD -> PPTX (single slide deck)
    if src_ext in (".png", ".jpg", ".jpeg", ".webp", ".bmp", ".tif", ".tiff") and tgt == "pptx":
        with Image.open(src_path) as im:
            buf = io.BytesIO()
            im.convert("RGB").save(buf, format="PNG")
            durl = "data:image/png;base64," + base64.b64encode(buf.getvalue()).decode("ascii")
        export_board_pptx([{"name": src_path.stem, "data_url": durl}], src_path.stem, out_path)
        return {"path": str(out_path), "size_kb": round(out_path.stat().st_size / 1024, 1), "engine": "python-pptx"}

    # Office -> PDF via LibreOffice (or pure-Python PyMuPDF fallback for .docx/.pptx/.xlsx)
    if src_ext in (".doc", ".docx", ".xls", ".xlsx", ".ppt", ".pptx") and tgt == "pdf":
        soffice = find_cli_tool("soffice", cfg["engines_dir"])
        if soffice:
            out_path.parent.mkdir(parents=True, exist_ok=True)
            res = subprocess.run([soffice, "--headless", "--convert-to", "pdf", "--outdir", str(out_path.parent), str(src_path)],
                                 capture_output=True, text=True, timeout=90)
            produced = out_path.parent / (src_path.stem + ".pdf")
            if res.returncode == 0 and produced.exists():
                if produced.resolve() != out_path.resolve():
                    produced.replace(out_path)
                return {"path": str(out_path), "size_kb": round(out_path.stat().st_size / 1024, 1), "engine": "libreoffice"}
        if src_ext in (".docx", ".pptx", ".xlsx"):
            import html as _html, fitz
            blocks = [f"<h2>{_html.escape(src_path.stem)}</h2>"]
            if src_ext == ".docx":
                from docx import Document
                doc = Document(str(src_path))
                for p in doc.paragraphs:
                    if p.text.strip():
                        blocks.append(f"<p>{_html.escape(p.text.strip())}</p>")
            elif src_ext == ".pptx":
                from pptx import Presentation
                prs = Presentation(str(src_path))
                for idx, slide in enumerate(prs.slides):
                    blocks.append(f"<h3>Slide {idx + 1}</h3>")
                    for sh in slide.shapes:
                        if getattr(sh, "has_text_frame", False) and sh.text.strip():
                            blocks.append(f"<p>{_html.escape(sh.text.strip())}</p>")
            elif src_ext == ".xlsx":
                import openpyxl
                wb = openpyxl.load_workbook(str(src_path), data_only=True)
                for sname in wb.sheetnames[:6]:
                    blocks.append(f"<h3>{_html.escape(sname)}</h3><table border='1' cellspacing='0' cellpadding='3'>")
                    ws = wb[sname]
                    for r in ws.iter_rows(max_row=80, max_col=12, values_only=True):
                        if any(c is not None for c in r):
                            blocks.append("<tr>" + "".join(f"<td>{_html.escape(str(c if c is not None else ''))}</td>" for c in r) + "</tr>")
                    blocks.append("</table>")
            html_str = "<style>body{font-family:sans-serif;font-size:10.5pt;line-height:1.5;}table{border-collapse:collapse;font-size:8.5pt;}</style>" + "".join(blocks)
            story = fitz.Story(html=html_str)
            out_path.parent.mkdir(parents=True, exist_ok=True)
            writer = fitz.DocumentWriter(str(out_path))
            mediabox = fitz.paper_rect("a4")
            where = mediabox + (36, 36, -36, -36)
            more = True
            while more:
                dev = writer.begin_page(mediabox)
                more, _ = story.place(where)
                story.draw(dev)
                writer.end_page()
            writer.close()
            return {"path": str(out_path), "size_kb": round(out_path.stat().st_size / 1024, 1), "engine": "pymupdf-office"}
        raise ValueError("旧版 Office (.doc/.xls/.ppt) 转 PDF 需要安装开源 LibreOffice（放 D:\\DesignStudio_Engines\\libreoffice 即可自动识别）")

    # PSD -> Raster / PDF / PPTX / SVG
    if src_ext in (".psd", ".psb"):
        from psd_tools import PSDImage
        psd = PSDImage.open(str(src_path))
        img = psd.composite() or psd.topil()
        if img is None:
            raise ValueError("无法合成 PSD 预览画面")
        tmp_png = out_path.with_suffix(".tmp.png")
        img.convert("RGBA").save(str(tmp_png))
        try:
            if tgt in ("pptx", "svg"):
                return convert_any_file(tmp_png, tgt, out_path, opts, db_path)
            return convert_raster_image(tmp_png, tgt, out_path, dpi=int(opts.get("dpi") or 300), max_mb=float(opts.get("max_mb") or 0))
        finally:
            tmp_png.unlink(missing_ok=True)

    # Raster -> SVG via VTracer (100% offline color vectorization)
    if src_ext in (".png", ".jpg", ".jpeg", ".webp", ".avif", ".bmp", ".tif", ".tiff", ".gif") and tgt == "svg":
        import vtracer
        out_path.parent.mkdir(parents=True, exist_ok=True)
        tmp_png = out_path.with_suffix(".vt.png")
        with Image.open(src_path) as im:
            ImageOps.exif_transpose(im).convert("RGBA").save(str(tmp_png), format="PNG")
        try:
            vtracer.convert_image_to_svg_py(str(tmp_png), str(out_path), colormode="color", mode="spline")
        finally:
            tmp_png.unlink(missing_ok=True)
        return {"path": str(out_path), "size_kb": round(out_path.stat().st_size / 1024, 1), "engine": "vtracer"}

    # Raster -> Raster / PSD / PDF
    if src_ext in (".png", ".jpg", ".jpeg", ".webp", ".avif", ".bmp", ".tif", ".tiff", ".gif", ".ico"):
        return convert_raster_image(src_path, tgt, out_path, dpi=int(opts.get("dpi") or 300), max_mb=float(opts.get("max_mb") or 0))

    raise ValueError(f"暂不支持从 {src_ext} 转换到 .{tgt}")


# ==============================================================================
# 4. External PS/AI Launch + Live Watchdog File-Change Tracker
# ==============================================================================

_WATCH_LOCK = threading.Lock()
_FILE_CHANGES: dict[str, float] = {}
_WATCHER_STARTED = False


def start_workspace_watcher() -> None:
    """Monitor WORKSPACE_DIR for external PS/AI/image saves so the canvas hot-reloads."""
    global _WATCHER_STARTED
    if _WATCHER_STARTED or not WORKSPACE_DIR.exists():
        return
    try:
        from watchdog.events import FileSystemEventHandler
        from watchdog.observers import Observer

        class _Handler(FileSystemEventHandler):
            def _mark(self, event):
                if event.is_directory:
                    return
                try:
                    rel = Path(event.src_path).resolve().relative_to(BASE_DIR.resolve()).as_posix()
                    with _WATCH_LOCK:
                        _FILE_CHANGES[rel] = time.time()
                except Exception:
                    pass

            on_modified = _mark
            on_created = _mark

        obs = Observer()
        obs.schedule(_Handler(), str(WORKSPACE_DIR), recursive=True)
        obs.daemon = True
        obs.start()
        _WATCHER_STARTED = True
    except Exception:
        pass


def get_recent_file_changes(since: float = 0.0) -> dict[str, float]:
    with _WATCH_LOCK:
        return {k: v for k, v in _FILE_CHANGES.items() if v > since}


def open_in_native_app(rel_path: str) -> dict:
    """Open a local project file in the OS default app (Photoshop/Illustrator/etc.), Windows + macOS."""
    target = (BASE_DIR / rel_path).resolve()
    if not target.is_relative_to(BASE_DIR.resolve()) or not target.exists():
        raise ValueError("找不到本地源文件")
    start_workspace_watcher()
    sys_name = platform.system()
    if sys_name == "Windows":
        os.startfile(str(target))
    elif sys_name == "Darwin":
        subprocess.Popen(["open", str(target)])
    else:
        subprocess.Popen(["xdg-open", str(target)])
    return {"opened": target.name, "rel": target.relative_to(BASE_DIR.resolve()).as_posix()}
