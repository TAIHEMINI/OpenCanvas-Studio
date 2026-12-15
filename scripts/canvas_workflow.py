"""SVG conversion, native PDF layers, and local submission tracking."""

import base64
import datetime
import json
import math
import os
import re
import uuid
import xml.etree.ElementTree as ET
import zipfile
from contextlib import closing, ExitStack
from io import BytesIO
from urllib.parse import urlparse

import requests
from PIL import Image, ImageCms, ImageOps

from contest_db import BASE_DIR, DB_PATH, get_conn, sanitize_filename


QIANFAN_URL = "https://qianfan.baidubce.com/v2/chat/completions"
UNLIMITED_SVG_URL = "http://127.0.0.1:10000/v1/chat/completions"
SVG_NS = "http://www.w3.org/2000/svg"
XLINK = "{http://www.w3.org/1999/xlink}href"
ET.register_namespace("", SVG_NS)
ET.register_namespace("xlink", "http://www.w3.org/1999/xlink")
SVG_TAGS = set("svg g defs title desc path rect circle ellipse line polyline polygon linearGradient radialGradient stop clipPath mask pattern symbol use text tspan".split())
SVG_ATTRS = set("""id x y x1 x2 y1 y2 cx cy r rx ry fx fy fr dx dy width height viewBox
    preserveAspectRatio d points transform fill stroke color opacity fill-opacity stroke-opacity
    stroke-width stroke-linecap stroke-linejoin stroke-miterlimit stroke-dasharray stroke-dashoffset
    fill-rule clip-rule clip-path clipPathUnits mask maskUnits maskContentUnits
    stop-color stop-opacity offset gradientUnits gradientTransform spreadMethod
    patternUnits patternContentUnits patternTransform font-family font-size font-weight
    font-style text-anchor dominant-baseline letter-spacing vector-effect display visibility""".split())
LOCAL_REF = re.compile(r"#[\w.:-]+")
LOCAL_PAINT = re.compile(r"url\(\s*['\"]?#[\w.:-]+['\"]?\s*\)", re.I)
STATUSES = ("making", "exported", "submitted", "shortlisted", "won", "not_selected")
ACCOUNT_FIELDS = ("name", "entrant", "platform", "url", "login_hint", "color", "status", "notes")


def init_workflow(conn):
    conn.executescript("""
        CREATE TABLE IF NOT EXISTS matrix_accounts (
            id TEXT PRIMARY KEY, name TEXT NOT NULL, entrant TEXT NOT NULL,
            platform TEXT NOT NULL, url TEXT NOT NULL, login_hint TEXT NOT NULL,
            color TEXT NOT NULL, status TEXT NOT NULL, notes TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS canvas_submission_limits (
            contest_id TEXT PRIMARY KEY, max_entries INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS canvas_submissions (
            contest_id TEXT NOT NULL, board_id TEXT NOT NULL, group_id TEXT NOT NULL,
            account_id TEXT, status TEXT NOT NULL DEFAULT 'making',
            submitted_at TEXT NOT NULL DEFAULT '', receipt TEXT NOT NULL DEFAULT '',
            channel TEXT NOT NULL DEFAULT '', proof BLOB,
            export_path TEXT NOT NULL DEFAULT '',
            PRIMARY KEY (contest_id, board_id, group_id)
        );
        CREATE INDEX IF NOT EXISTS canvas_submissions_account ON canvas_submissions(account_id);
        CREATE TABLE IF NOT EXISTS canvas_submission_assets (
            contest_id TEXT NOT NULL, board_id TEXT NOT NULL, group_id TEXT NOT NULL,
            account_id TEXT NOT NULL, export_path TEXT NOT NULL,
            PRIMARY KEY (contest_id, board_id, group_id, account_id, export_path)
        );
    """)


def field(body, key, limit):
    value = body.get(key, "")
    if not isinstance(value, str) or len(value) > limit:
        raise ValueError(f"字段格式或长度无效：{key}")
    return value.strip()


def web_url(value, https=False):
    url = urlparse(value)
    if (
        url.scheme not in (("https",) if https else ("http", "https"))
        or not url.hostname or url.username is not None or url.password is not None
        or re.search(r"[\x00-\x20\\]", value)
    ):
        raise ValueError("请输入有效的网页链接" if not https else "请输入有效的 HTTPS 链接")
    return value


def account_api(method, body, query):
    with closing(get_conn(DB_PATH)) as conn, conn:
        if method == "GET":
            rows = conn.execute("SELECT * FROM matrix_accounts ORDER BY name, id")
            return {"accounts": [dict(row) for row in rows]}
        conn.execute("BEGIN IMMEDIATE")
        account_id = field(body, "id", 64) or query.get("id", [""])[0]
        if method in ("PUT", "DELETE") and not conn.execute(
            "SELECT 1 FROM matrix_accounts WHERE id=?", (account_id,)
        ).fetchone():
            raise ValueError("找不到该账号")
        if method == "DELETE":
            if conn.execute("SELECT 1 FROM canvas_submissions WHERE account_id=?", (account_id,)).fetchone():
                raise ValueError("该账号仍关联投递记录，可将账号标为停用")
            conn.execute("DELETE FROM matrix_accounts WHERE id=?", (account_id,))
            return {}

        values = {key: field(body, key, limit) for key, limit in zip(
            ACCOUNT_FIELDS, (60, 100, 100, 2048, 80, 7, 30, 1000)
        )}
        if not values["name"]:
            raise ValueError("请输入账号代号")
        if any(
            sanitize_filename(row["name"]).casefold() == sanitize_filename(values["name"]).casefold()
            for row in conn.execute("SELECT name FROM matrix_accounts WHERE id<>?", (account_id,))
        ):
            raise ValueError("此账号代号与现有账号的导出文件名重复")
        if values["url"]:
            web_url(values["url"])
        hint = values["login_hint"]
        if hint and not re.fullmatch(r"(?:\d{4}|\d{0,3}\*{2,}\d{4}|[^@\s]+@(?:…|\.{3}|\*{2,}))", hint):
            raise ValueError("登录标识请填写后四位、脱敏手机号或邮箱前缀@…")
        values["color"] = values["color"] or "#2563eb"
        if not re.fullmatch(r"#[\da-fA-F]{6}", values["color"]):
            raise ValueError("标签色无效")
        values["status"] = values["status"] or "正常"
        values["id"] = uuid.uuid4().hex if method == "POST" else account_id
        conn.execute("""
            INSERT INTO matrix_accounts(id,name,entrant,platform,url,login_hint,color,status,notes)
            VALUES(:id,:name,:entrant,:platform,:url,:login_hint,:color,:status,:notes)
            ON CONFLICT(id) DO UPDATE SET name=excluded.name, entrant=excluded.entrant,
                platform=excluded.platform, url=excluded.url, login_hint=excluded.login_hint,
                color=excluded.color, status=excluded.status, notes=excluded.notes
        """, values)
        return {"account": values}


def submission_api(method, body, query):
    cid = field(body, "contest_id", 80) or query.get("contest_id", [""])[0]
    with closing(get_conn(DB_PATH)) as conn, conn:
        if method == "GET":
            limit = conn.execute("SELECT max_entries FROM canvas_submission_limits WHERE contest_id=?", (cid,)).fetchone()
            rows = conn.execute("""
                SELECT board_id,group_id,account_id,status,submitted_at,receipt,channel,
                       proof IS NOT NULL AS has_proof,export_path
                FROM canvas_submissions WHERE contest_id=?
            """, (cid,))
            return {"submissions": [dict(row) for row in rows], "max_entries": limit[0] if limit else None}
        conn.execute("BEGIN IMMEDIATE")
        if not conn.execute("SELECT 1 FROM projects WHERE contest_id=?", (cid,)).fetchone():
            raise ValueError("请先选择已立项的赛事")
        if "max_entries" in body:
            value = body["max_entries"]
            if type(value) is not int or not 0 <= value <= 999:
                raise ValueError("限投件数必须是 0–999 的整数")
            conn.execute("INSERT OR REPLACE INTO canvas_submission_limits VALUES (?,?)", (cid, value))
        else:
            key = (cid, field(body, "board_id", 80), field(body, "group_id", 80))
            if not key[1]:
                raise ValueError("请选择方案")
            account = field(body, "account_id", 64) or None
            if account and not conn.execute("SELECT 1 FROM matrix_accounts WHERE id=?", (account,)).fetchone():
                raise ValueError("账号已移除，请重新选择")
            status = field(body, "status", 30)
            submitted_at = field(body, "submitted_at", 40)
            if status not in STATUSES or (status in STATUSES[2:] and not account):
                raise ValueError("请为投递记录选择账号和有效状态")
            if status in STATUSES[2:] and not submitted_at:
                raise ValueError("请填写投递时间")
            if submitted_at:
                datetime.datetime.fromisoformat(submitted_at)
            proof = None
            if body.get("proof"):
                image = open_data_image(body["proof"], max_bytes=5_000_000)
                image.thumbnail((1800, 1800))
                buffer = BytesIO()
                image.convert("RGB").save(buffer, "JPEG", quality=87)
                proof = buffer.getvalue()
            conn.execute("""
                INSERT INTO canvas_submissions
                    (contest_id,board_id,group_id,account_id,status,submitted_at,receipt,channel,proof)
                VALUES (?,?,?,?,?,?,?,?,?)
                ON CONFLICT(contest_id,board_id,group_id) DO UPDATE SET
                    account_id=excluded.account_id,status=excluded.status,submitted_at=excluded.submitted_at,
                    receipt=excluded.receipt,channel=excluded.channel,
                    proof=CASE WHEN ? THEN NULL ELSE COALESCE(excluded.proof,canvas_submissions.proof) END
            """, (*key, account, status, submitted_at, field(body, "receipt", 240),
                  field(body, "channel", 240), proof, bool(body.get("remove_proof"))))
    return {}


def get_proof(query):
    with closing(get_conn(DB_PATH)) as conn:
        row = conn.execute("""
            SELECT proof FROM canvas_submissions WHERE contest_id=? AND board_id=? AND group_id=?
        """, tuple(query.get(key, [""])[0] for key in ("contest_id", "board_id", "group_id"))).fetchone()
        return row["proof"] if row else None


def record_export(contest_id, board_id, group_id, path):
    if not contest_id or not board_id:
        return
    with closing(get_conn(DB_PATH)) as conn, conn:
        conn.execute("""
            INSERT INTO canvas_submissions(contest_id,board_id,group_id,status,export_path)
            SELECT ?,?,?,'exported',? WHERE EXISTS(SELECT 1 FROM projects WHERE contest_id=?)
            ON CONFLICT(contest_id,board_id,group_id) DO UPDATE SET
                status=CASE WHEN status='making' THEN 'exported' ELSE status END,
                export_path=excluded.export_path
        """, (contest_id, board_id, group_id, path, contest_id))
        if not path.startswith("/api/"):
            conn.execute("""
                DELETE FROM canvas_submission_assets WHERE contest_id=? AND export_path=?
            """, (contest_id, path))
            conn.execute("""
                INSERT INTO canvas_submission_assets
                SELECT contest_id,board_id,group_id,COALESCE(account_id,''),?
                FROM canvas_submissions WHERE contest_id=? AND board_id=? AND group_id=?
            """, (path, contest_id, board_id, group_id))


def submission_package(body):
    key = (field(body, "contest_id", 80), field(body, "board_id", 80), field(body, "group_id", 80))
    with closing(get_conn(DB_PATH)) as conn:
        tracked = conn.execute("""
            SELECT p.local_folder, m.name, a.export_path
            FROM canvas_submissions s
            JOIN canvas_submission_assets a
                ON (s.contest_id,s.board_id,s.group_id,COALESCE(s.account_id,'')) =
                   (a.contest_id,a.board_id,a.group_id,a.account_id)
            JOIN projects p ON p.contest_id=s.contest_id
            JOIN matrix_accounts m ON m.id=s.account_id
            WHERE (s.contest_id,s.board_id,s.group_id)=(?,?,?)
            ORDER BY a.export_path
        """, key).fetchall()
    if not tracked:
        raise ValueError("请先为当前账号导出成品并勾选同步存入项目目录")
    project_dir = (BASE_DIR / tracked[0]["local_folder"]).resolve()
    if not project_dir.is_relative_to(BASE_DIR.resolve()):
        raise ValueError("项目目录无效")
    final_dir = (project_dir / "04_成品展示与Mockup").resolve()
    files = [(BASE_DIR / row["export_path"]).resolve() for row in tracked]
    if not all(path.is_relative_to(final_dir) and path.is_file() for path in files):
        raise ValueError("部分成品文件已移动，请重新导出此方案")
    package_dir = project_dir / "05_投递凭证与回执"
    package_dir.mkdir(parents=True, exist_ok=True)
    title = field(body, "work_name", 180) or key[1]
    name = sanitize_filename(f"{tracked[0]['name']}_{title}_交稿包", 120)
    path = package_dir / f"{name}_{uuid.uuid4().hex[:8]}.zip"
    with zipfile.ZipFile(path, "x", zipfile.ZIP_DEFLATED) as archive:
        for file in files:
            archive.write(file, arcname=file.name)
    return path


def open_data_image(data_url, max_bytes=35_000_000):
    if not isinstance(data_url, str) or not data_url.startswith("data:image/") or ";base64," not in data_url:
        raise ValueError("图片数据无效")
    encoded = data_url.split(";base64,", 1)[1]
    if len(encoded) > (max_bytes + 2) // 3 * 4:
        raise ValueError("图片文件过大")
    return Image.open(BytesIO(base64.b64decode(encoded, validate=True)))


def decode_preflight_upload(value, max_bytes):
    if not isinstance(value, str) or not value.startswith("data:") or ";base64," not in value:
        raise ValueError("请选择本地文件")
    encoded = value.split(";base64,", 1)[1]
    if len(encoded) > (max_bytes + 2) // 3 * 4:
        raise ValueError("文件超过预检大小上限")
    raw = base64.b64decode(encoded, validate=True)
    if not raw or len(raw) > max_bytes:
        raise ValueError("文件为空或超过预检大小上限")
    return raw


def inspect_print_pdf(value):
    import fitz

    raw = decode_preflight_upload(value, 25_000_000)
    if not raw.startswith(b"%PDF-"):
        raise ValueError("请选择真实的 PDF")
    try:
        document = fitz.open(stream=raw, filetype="pdf")
    except fitz.FileDataError as exc:
        raise ValueError("PDF 损坏或无法读取") from exc
    with document:
        if document.needs_pass:
            raise ValueError("请提供可直接打开的 PDF")
        if not 1 <= len(document) <= 80:
            raise ValueError("单次预检支持 1–80 页")
        pages = []
        for page in document:
            boxes = {}
            for name in ("MediaBox", "TrimBox", "BleedBox"):
                rect = getattr(page, name.lower())
                boxes[name] = {
                    "mm": [round(rect.width * 25.4 / 72, 2), round(rect.height * 25.4 / 72, 2)],
                    "page_explicit": document.xref_get_key(page.xref, name)[0] != "null",
                }
            trim, bleed = page.trimbox, page.bleedbox
            bleed_sides = [trim.x0 - bleed.x0, trim.y0 - bleed.y0, bleed.x1 - trim.x1, bleed.y1 - trim.y1]
            placements = page.get_image_info()
            low_dpi = []
            minimum = None
            for index, image in enumerate(placements, start=1):
                a, b, c, d, _, _ = image["transform"]
                x_scale, y_scale = math.hypot(a, b), math.hypot(c, d)
                if not x_scale or not y_scale:
                    continue
                dpi = min(image["width"] * 72 / x_scale, image["height"] * 72 / y_scale)
                minimum = dpi if minimum is None else min(minimum, dpi)
                if dpi < 300 and len(low_dpi) < 12:
                    low_dpi.append({"index": index, "dpi": round(dpi, 1)})
            pages.append({"page": page.number + 1, "boxes": boxes,
                          "bleed_sides_mm": [round(value * 25.4 / 72, 2) for value in bleed_sides], "images": len(placements),
                          "minimum_dpi": None if minimum is None else round(minimum, 1), "low_dpi": low_dpi})
        return {"pages": pages}


def proof_print_image(body):
    raw = decode_preflight_upload(body.get("image"), 20_000_000)
    profile_raw = decode_preflight_upload(body.get("profile"), 4_000_000)
    try:
        output_profile = ImageCms.getOpenProfile(BytesIO(profile_raw))
        if str(output_profile.profile.xcolor_space).strip() != "CMYK":
            raise ValueError("目标 ICC 必须为 CMYK 输出配置")
        srgb = ImageCms.createProfile("sRGB")
        with Image.open(BytesIO(raw)) as original:
            original_size = original.size
            image = ImageOps.exif_transpose(original)
            embedded = image.info.get("icc_profile")
            if image.mode == "CMYK":
                if not embedded:
                    raise ValueError("CMYK 原图缺少源 ICC，请使用附有源配置的文件")
                source_profile = ImageCms.getOpenProfile(BytesIO(embedded))
            else:
                if embedded and image.mode not in ("RGB", "RGBA"):
                    raise ValueError("有嵌入配置的非 RGB 原图，请先转换为带 ICC 的 RGB 或 CMYK")
                source_profile = ImageCms.getOpenProfile(BytesIO(embedded)) if embedded else srgb
                if image.mode in ("RGBA", "LA", "PA") or "transparency" in image.info:
                    layer = image.convert("RGBA")
                    background = Image.new("RGB", layer.size, "white")
                    background.paste(layer, mask=layer.getchannel("A"))
                    image = background
                else:
                    image = image.convert("RGB")
            image.thumbnail((800, 800), Image.Resampling.LANCZOS)
            transform = ImageCms.buildProofTransform(
                source_profile, srgb, output_profile, image.mode, "RGB",
                renderingIntent=ImageCms.Intent.RELATIVE_COLORIMETRIC,
                proofRenderingIntent=ImageCms.Intent.ABSOLUTE_COLORIMETRIC,
                flags=ImageCms.Flags.SOFTPROOFING,
            )
            proof = ImageCms.applyTransform(image, transform)
            reference = ImageCms.profileToProfile(image, source_profile, srgb,
                                                 renderingIntent=ImageCms.Intent.RELATIVE_COLORIMETRIC,
                                                 outputMode="RGB")
            cmyk = ImageCms.profileToProfile(image, source_profile, output_profile,
                                            renderingIntent=ImageCms.Intent.RELATIVE_COLORIMETRIC,
                                            outputMode="CMYK")
    except (ImageCms.PyCMSError, Image.DecompressionBombError) as exc:
        raise ValueError("ICC 无法用于该图像和纸张组合，请核对源配置与 CMYK 输出配置") from exc

    channels = cmyk.tobytes()
    histogram = [0] * 1021
    for i in range(0, len(channels), 4):
        histogram[channels[i] + channels[i+1] + channels[i+2] + channels[i+3]] += 1
    maximum = max(i for i, count in enumerate(histogram) if count)
    threshold = body.get("ink_limit")
    ink_over_limit = None
    if threshold is not None:
        if type(threshold) not in (int, float) or not 0 < threshold <= 400:
            raise ValueError("总墨量限值应由印厂提供，取值范围 1–400%")
        ink_over_limit = round(sum(histogram[math.floor(threshold * 255 / 100) + 1:]) * 100
                               / (cmyk.width * cmyk.height), 2)
    display_profile = ImageCms.ImageCmsProfile(srgb).tobytes()

    def preview_url(preview):
        buffer = BytesIO()
        preview.save(buffer, "PNG", icc_profile=display_profile)
        return "data:image/png;base64," + base64.b64encode(buffer.getvalue()).decode("ascii")

    return {"image": preview_url(proof), "reference": preview_url(reference),
            "profile": ImageCms.getProfileDescription(output_profile).strip(),
            "input_size": original_size, "sample_size": proof.size, "ink_max": round(maximum * 100 / 255, 1),
            "ink_over_limit": ink_over_limit, "assumed_srgb": not embedded}


def clean_svg(value):
    if not isinstance(value, str) or len(value.encode("utf-8")) > 4_000_000:
        raise ValueError("SVG 体积超过 4 MB")
    # VTracer and common SVG editors can emit an XML declaration or SVG doctype.
    value = re.sub(r"<!DOCTYPE\s+svg\s+[^\[>]*>", "", value, flags=re.I)
    if re.search(r"<!\s*(?:doctype|entity)", value, re.I):
        raise ValueError("SVG 包含不受支持的实体定义")
    root = ET.fromstring(value.strip())
    if root.tag not in ("svg", f"{{{SVG_NS}}}svg"):
        raise ValueError("文件根元素必须为 SVG")
    count = 0
    class_styles = {}
    for stylesheet in (node for node in root.iter() if node.tag in ("style", f"{{{SVG_NS}}}style")):
        for selector, declarations in re.findall(r"([^{}]+)\{([^{}]*)\}", stylesheet.text or ""):
            for name in selector.split(","):
                if re.fullmatch(r"\.[\w-]+", name.strip()):
                    class_styles.setdefault(name.strip()[1:], []).append(declarations)

    def clean(node, depth):
        nonlocal count
        count += 1
        if count > 30000 or depth > 64:
            raise ValueError("SVG 图层过多或嵌套过深")
        node.tag = f"{{{SVG_NS}}}" + node.tag.split("}")[-1]
        attrs = dict(node.attrib)
        class_names = attrs.pop("class", "").split()
        declarations = [s for name in class_names for s in class_styles.get(name, [])]
        declarations.append(attrs.pop("style", ""))
        for item in ";".join(declarations).split(";"):
            key, sep, val = item.partition(":")
            if sep:
                attrs[key.strip()] = val.strip()
        node.attrib.clear()
        for key, val in attrs.items():
            val = val.strip()
            if key in ("href", XLINK) and LOCAL_REF.fullmatch(val):
                node.set(XLINK, val)
            elif key in SVG_ATTRS and not re.search(r"[();\\]", val):
                node.set(key, val)
            elif key in ("fill", "stroke", "clip-path", "mask") and LOCAL_PAINT.fullmatch(val):
                node.set(key, val)
            elif key in ("fill", "stroke", "color", "stop-color") and re.fullmatch(r"rgba?\([\d.% ,/+\-]+\)", val, re.I):
                node.set(key, val)
            elif key in ("transform", "gradientTransform", "patternTransform") and re.fullmatch(
                r"(?:\s*(?:matrix|translate|scale|rotate|skewX|skewY)\([\d.eE,+\-\s]+\)[\s,]*)+", val
            ):
                node.set(key, val)
        for child in list(node):
            if child.tag.split("}")[-1] not in SVG_TAGS:
                node.remove(child)
            else:
                clean(child, depth + 1)

    clean(root, 0)
    if "fill" not in root.attrib:
        root.set("fill", "#000000")
    if not any(n.tag.split("}")[-1] in {"path", "rect", "circle", "ellipse", "line", "polyline", "polygon", "use", "text"} for n in root.iter()):
        raise ValueError("SVG 中没有可用的矢量图形")
    return ET.tostring(root, encoding="unicode")


def vector_input_image(body):
    if body.get("image_data"):
        with open_data_image(body["image_data"], max_bytes=5_000_000) as src:
            return ImageOps.exif_transpose(src).convert("RGBA")
    path = (BASE_DIR / field(body, "img", 2048)).resolve()
    if not path.is_relative_to(BASE_DIR.resolve()) or not path.is_file():
        raise ValueError("未找到画布原图")
    with Image.open(path) as src:
        return ImageOps.exif_transpose(src).convert("RGBA")


def trace_image(body):
    image = vector_input_image(body)
    mode = body.get("mode", "color")
    detailed = body.get("quality", "detail") == "detail"
    if mode == "mono":
        import potrace
        limit = 3072 if detailed else 1000
        image.thumbnail((limit, limit))
        gray = Image.new("RGB", image.size, "white")
        gray.paste(image, mask=image.getchannel("A"))
        curves = potrace.Bitmap(gray.convert("L")).trace(turdsize=2 if detailed else 3)

        def point(p):
            return f"{p.x:.3f},{p.y:.3f}"

        paths = []
        for curve in curves:
            if curve.start_point is None:
                continue
            parts = ["M" + point(curve.start_point)]
            for segment in curve:
                end = point(segment.end_point)
                if segment.is_corner:
                    parts.append(f"L{point(segment.c)} {end}")
                else:
                    parts.append(f"C{point(segment.c1)} {point(segment.c2)} {end}")
            paths.append(" ".join(parts) + " Z")
        svg = f'<svg viewBox="0 0 {image.width} {image.height}"><path fill="#000000" fill-rule="evenodd" d="{" ".join(paths)}"/></svg>'
        if not paths:
            raise ValueError("未检测到深色轮廓，请尝试彩色模式")
        engine = "Potrace"
    elif mode == "color":
        import vtracer
        limit = 4096 if detailed else 1600
        image.thumbnail((limit, limit))
        buffer = BytesIO()
        image.save(buffer, "PNG")
        config = vtracer.Config(filter_speckle=4, color_precision=7, layer_difference=12,
                                length_threshold=3.0, path_precision=3) if detailed else None
        svg = vtracer.convert_bytes(buffer.getvalue(), config=config)
        engine = "VTracer"
    else:
        raise ValueError("请选择彩色或黑白描摹")
    try:
        cleaned = clean_svg(svg)
    except ValueError:
        if detailed:
            raise ValueError("高清路径过多或 SVG 过大，请切换到标准档或先裁剪主体") from None
        raise
    return {"svg": cleaned, "engine": f"{engine} {'高清' if detailed else '标准'}"}


def place_mockup_artwork(body, output_dir):
    import numpy as np

    coords = body.get("corners")
    if not isinstance(coords, list) or len(coords) != 4 or any(
        not isinstance(point, list) or len(point) != 2 or
        any(type(value) not in (float, int) or not 0 <= value <= 1 for value in point)
        for point in coords
    ):
        raise ValueError("请在样机图内标出四个角")
    points = np.array(coords, dtype=float)
    delta = np.roll(points, -1, axis=0) - points
    next_delta = np.roll(delta, -1, axis=0)
    crosses = delta[:, 0] * next_delta[:, 1] - delta[:, 1] * next_delta[:, 0]
    if (crosses <= 0.00001).any():
        raise ValueError("四角应按左上、右上、右下、左下排列，且不可交叉")

    background = vector_input_image({"img": field(body, "background", 2048)})
    background.thumbnail((2400, 2400))
    artwork = vector_input_image({"img": field(body, "artwork", 2048)})
    artwork.thumbnail((2400, 2400))
    targets = points * (background.width, background.height)
    corners = [(0, 0), (artwork.width, 0), artwork.size, (0, artwork.height)]
    equations, values = [], []
    for (x, y), (u, v) in zip(targets, corners):
        equations.extend(([x, y, 1, 0, 0, 0, -u*x, -u*y], [0, 0, 0, x, y, 1, -v*x, -v*y]))
        values.extend((u, v))
    try:
        coefficients = np.linalg.solve(equations, values)
    except np.linalg.LinAlgError as exc:
        raise ValueError("四角过于接近，请标出更大的贴图区域") from exc
    layer = artwork.transform(background.size, Image.Transform.PERSPECTIVE, tuple(coefficients),
                              resample=Image.Resampling.BICUBIC)
    background.alpha_composite(layer)
    output_dir.mkdir(parents=True, exist_ok=True)
    destination = output_dir / f"mockup_{uuid.uuid4().hex[:12]}.png"
    background.save(destination, "PNG")
    return {"img": destination.relative_to(BASE_DIR).as_posix(), "width": background.width, "height": background.height}


def full_svg_image(body):
    image = vector_input_image(body)
    white = Image.new("RGB", image.size, "white")
    white.paste(image, mask=image.getchannel("A"))
    prepared = ImageOps.pad(
        white, (2048, 2048), method=Image.Resampling.BICUBIC, color=(127, 127, 127)
    )
    buffer = BytesIO()
    prepared.save(buffer, "PNG")
    return "data:image/png;base64," + base64.b64encode(buffer.getvalue()).decode("ascii")


def completion_svg(response, streaming):
    text_parts = []
    finish_reason = None
    count = 0
    if streaming:
        for line in response.iter_lines():
            count += len(line)
            if count > 8_000_000:
                raise ValueError("SVG 推理响应体积过大")
            if not line.startswith(b"data:"):
                continue
            data = line[5:].strip()
            if data == b"[DONE]":
                break
            choices = json.loads(data).get("choices") or []
            if choices:
                choice = choices[0]
                text_parts.append(choice.get("delta", {}).get("content") or "")
                finish_reason = choice.get("finish_reason") or finish_reason
    else:
        raw = bytearray()
        for chunk in response.iter_content(65_536):
            raw.extend(chunk)
            if len(raw) > 5_000_000:
                raise ValueError("SVG 推理响应体积过大")
        choices = json.loads(raw).get("choices") or []
        if choices:
            finish_reason = choices[0].get("finish_reason")
            text_parts.append(choices[0].get("message", {}).get("content") or "")
    if finish_reason == "length":
        raise ValueError("模型输出达到长度上限，SVG 未生成完整")
    source = "".join(part for part in text_parts if isinstance(part, str))
    match = re.search(r"<svg\b.*?</svg\s*>", source, re.S)
    if not match:
        raise ValueError("模型未返回完整 SVG")
    return clean_svg(match[0])


def cloud_svg(body):
    model = field(body, "model", 160)
    provider = field(body, "provider", 30) or ("qianfan" if model in ("", "unlimited-svg") else "custom")
    address = field(body, "endpoint", 2048)
    api_key = field(body, "api_key", 2048)
    streaming = provider == "full"
    if streaming:
        endpoint = address or os.environ.get("UNLIMITED_SVG_ENDPOINT", "") or UNLIMITED_SVG_URL
        server = urlparse(web_url(endpoint))
        if server.scheme == "http" and (
            server.hostname not in ("127.0.0.1", "localhost", "::1")
            or server.path != "/v1/chat/completions"
        ):
            raise ValueError("完整权重服务需使用 HTTPS 或本机 /v1/chat/completions")
        model = model or "Unlimited-SVG"
        api_key = api_key or os.environ.get("UNLIMITED_SVG_API_KEY", "") or "EMPTY"
        url = full_svg_image(body)
        options = {"temperature": 0, "top_p": 1, "max_tokens": 30000, "top_k": 0, "repetition_penalty": 1}
        engine = "百度 Unlimited SVG · 完整权重服务"
    elif provider == "qianfan":
        endpoint = web_url(address or QIANFAN_URL, https=True)
        model = "unlimited-svg"
        if endpoint == QIANFAN_URL:
            api_key = api_key or os.environ.get("QIANFAN_API_KEY", "")
        url = web_url(field(body, "image_url", 2048))
        options = {"temperature": 0.3, "max_tokens": 30000}
        engine = "百度 Unlimited SVG · 千帆"
    elif provider == "custom":
        endpoint = web_url(address, https=True)
        prompt = field(body, "prompt", 8000)
        if not model or not prompt:
            raise ValueError("请填写模型 ID 和生成提示词")
        options = {}
        engine = model
    else:
        raise ValueError("请选择受支持的 SVG 模型")
    if not api_key:
        raise ValueError("请先填写所选模型的 API Key")
    if provider == "custom":
        content = "Return only a self-contained SVG using vector shapes and inline attributes. " + prompt
    else:
        content = [
            {"type": "image_url", "image_url": {"url": url}},
            {"type": "text", "text": "<image> SVG:"},
        ]
    try:
        with requests.post(
            endpoint, headers={"Authorization": f"Bearer {api_key}"},
            json={"model": model, "messages": [{"role": "user", "content": content}],
                  "stream": streaming, **options},
            timeout=(12, 900 if streaming else 240), allow_redirects=False, stream=True,
        ) as response:
            if response.status_code != 200:
                raise ValueError(f"云端接口返回 HTTP {response.status_code}，请检查配置和模型权限")
            svg = completion_svg(response, streaming)
    except requests.RequestException:
        message = ("完整权重推理服务未连接或超时，请检查服务是否已启动"
                   if streaming else "云端 SVG 接口连接失败或超时")
        raise ValueError(message) from None
    return {"svg": svg, "engine": engine}


def storyboard_gif(pages, frame_ms):
    if not isinstance(pages, list) or not 2 <= len(pages) <= 40:
        raise ValueError("GIF 需要 2–40 张展板")
    if not isinstance(frame_ms, int) or not 100 <= frame_ms <= 10_000:
        raise ValueError("每帧停留时间需在 0.1–10 秒")
    frames = []
    size = None
    try:
        for page in pages:
            if not isinstance(page, dict) or not isinstance(page.get("data_url"), str):
                raise ValueError("展板图像无效")
            with open_data_image(page["data_url"]) as source:
                width, height = source.size
                if source.format not in ("JPEG", "PNG", "WEBP") or max(width, height) > 1440:
                    raise ValueError("GIF 帧格式或尺寸超出范围")
                if width * height * len(pages) > 10_100_000 or size and size != source.size:
                    raise ValueError("GIF 帧尺寸不一致或总像素超出预算")
                size = source.size
                with source.convert("RGB") as rgb:
                    frames.append(rgb.quantize(colors=256, method=Image.Quantize.MEDIANCUT))
        output = BytesIO()
        frames[0].save(output, format="GIF", save_all=True, append_images=frames[1:],
                       duration=frame_ms, loop=0, disposal=2)
        return output.getvalue(), size[0], size[1], len(frames)
    finally:
        for frame in frames:
            frame.close()


def native_pdf(pages, dpi, max_bytes=0):
    import fitz
    from playwright.sync_api import Error as BrowserError, sync_playwright

    if not 1 <= len(pages) <= 40 or not 72 <= dpi <= 600:
        raise ValueError("PDF 页数或 DPI 超出范围")
    with ExitStack() as resources, fitz.open() as document:
        view = None
        if any("svg" in layer for spec in pages for layer in spec["layers"]):
            playwright = resources.enter_context(sync_playwright())
            for channel in ("msedge", "chrome", None):
                try:
                    browser = playwright.chromium.launch(channel=channel)
                    break
                except BrowserError:
                    continue
            else:
                raise ValueError("矢量 PDF 需要本机 Edge、Chrome 或 Playwright Chromium")
            resources.callback(browser.close)
            view = browser.new_page(java_script_enabled=False, offline=True)
            view.route("**/*", lambda route: route.abort())
        try:
            for spec in pages:
                width, height = (float(spec["width"]), float(spec["height"]))
                if not all(math.isfinite(v) and 1 <= v <= 14400 for v in (width, height)):
                    raise ValueError("PDF 页面尺寸无效")
                page = document.new_page(width=width, height=height)
                if spec.get("has_trim") is True:
                    page.set_trimbox(page.rect)
                for layer in spec["layers"]:
                    if "svg" in layer:
                        svg = clean_svg(layer["svg"])
                        view.set_content(f"""<!doctype html><meta charset="utf-8">
                            <style>@page {{size:{width}pt {height}pt;margin:0}}
                            html,body {{margin:0;height:100%;overflow:hidden}}
                            body>svg {{width:100%;height:100%;display:block}}</style>{svg}""")
                        printed = view.pdf(prefer_css_page_size=True, print_background=True)
                        with fitz.open("pdf", printed) as vector:
                            if vector[0].get_contents():
                                page.show_pdf_page(page.rect, vector, keep_proportion=False)
                    else:
                        image = open_data_image(layer["data_url"])
                        image.verify()
                        raw = base64.b64decode(layer["data_url"].split(",", 1)[1])
                        page.insert_image(page.rect, stream=raw, keep_proportion=False)
        except BrowserError:
            raise ValueError("Chromium 未能完成矢量 PDF 渲染") from None

        output = document.tobytes(garbage=3, deflate=True)
        if not max_bytes or len(output) <= max_bytes or not hasattr(document, "rewrite_images"):
            return output
        for quality in (88, 74, 58):
            with fitz.open(stream=output, filetype="pdf") as candidate:
                candidate.rewrite_images(dpi_target=0, bitonal=False, quality=quality)
                compressed = candidate.tobytes(garbage=3, deflate=True)
                if len(compressed) <= max_bytes:
                    return compressed
        return output
