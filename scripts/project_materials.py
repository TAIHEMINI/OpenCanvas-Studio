"""Project folders and source excerpts for the official-materials panel."""

import base64
import re
from contextlib import closing
from pathlib import Path, PurePosixPath
from xml.etree import ElementTree
from zipfile import BadZipFile, ZipFile

from contest_db import BASE_DIR, WORKSPACE_DIR, get_conn, sanitize_filename

OFFICIAL = "01_简章与AI合规要求"
PLAN = "00_参赛任务书与倒排计划.md"
SECTIONS = {
    "rules": "01_官方简章",
    "forms": "02_报名与授权模板",
    "specs": "03_交付规格与示例",
}
TYPES = {
    ".md": "text", ".markdown": "text", ".txt": "text", ".docx": "document",
    ".pdf": "application/pdf", ".jpg": "image/jpeg", ".jpeg": "image/jpeg",
    ".png": "image/png", ".webp": "image/webp", ".gif": "image/gif",
}
MAX_FILE = 12_000_000
MAX_TEXT = 30_000
CHECKS = {
    "截稿与时间": r"截止|截稿|报名时间|提交时间|评审时间|deadline",
    "尺寸与印前": r"尺寸|分辨率|出血|印刷|CMYK|DPI|毫米|像素|px\b",
    "格式与体积": r"格式|文件大小|文件体积|文件命名|不超过|JPG|PNG|PDF|\d\s*MB\b",
    "投稿与资格": r"投稿|提交方式|提交渠道|参赛资格|报名表|授权书|报名方式",
    "AI 与版权": r"\bAI\b|AIGC|人工智能|生成式|版权|著作权|字体|原创|授权",
}


def project_path(relative):
    if not relative:
        raise ValueError("请先将赛题标记为「参与」，建立项目工作区")
    path = (BASE_DIR / relative).resolve()
    if not path.is_relative_to(WORKSPACE_DIR.resolve()) or path == WORKSPACE_DIR.resolve():
        raise ValueError("项目路径无效")
    return path


def official_folder(project):
    official = (project / OFFICIAL).resolve()
    if not official.is_relative_to(project):
        raise ValueError("官方资料目录无效")
    return official


def ensure_folders(project):
    official = official_folder(project)
    for folder in SECTIONS.values():
        target = official / folder
        if not target.resolve().is_relative_to(official):
            raise ValueError("官方资料分类目录无效")
        target.mkdir(parents=True, exist_ok=True)


def resolve_material(project, relative):
    name = PurePosixPath(relative)
    if name.is_absolute() or ".." in name.parts or "\\" in relative or ":" in relative:
        raise ValueError("资料路径无效")
    if relative != PLAN and (not name.parts or name.parts[0] != OFFICIAL):
        raise ValueError("只能查看当前项目的官方资料")
    path = project.joinpath(*name.parts).resolve()
    allowed_root = project if relative == PLAN else official_folder(project)
    if not path.is_relative_to(allowed_root) or not path.is_file() or path.suffix.lower() not in TYPES:
        raise ValueError("资料不存在或格式不支持")
    return path


def find_project(cid, db_path):
    with closing(get_conn(db_path)) as conn:
        row = conn.execute("SELECT local_folder FROM contests WHERE contest_id=?", (cid,)).fetchone()
    return project_path(row["local_folder"] if row else "")


def materials_api(method, body, query, db_path):
    cid = str(body.get("cid") or query.get("cid", [""])[0])
    project = find_project(cid, db_path)
    relative = query.get("file", [""])[0]
    if method == "GET" and relative:
        return parse_material(resolve_material(project, relative))
    if method == "POST":
        ensure_folders(project)
        if body.get("data"):
            store_material(project, body)
    official = official_folder(project)
    candidates = [project / PLAN, *official.glob("*"), *(p for folder in SECTIONS.values()
                  for p in (official / folder).glob("*") if p.parent.resolve().is_relative_to(official))]
    files = []
    for candidate in sorted(candidates):
        relative = candidate.relative_to(project).as_posix()
        try:
            path = resolve_material(project, relative)
        except ValueError:
            continue
        files.append({"file": relative, "name": candidate.name, "type": TYPES[path.suffix.lower()],
                      "section": candidate.parent.name if candidate.parent != project else "项目任务书",
                      "size": path.stat().st_size})
    return {"files": files, "sections": SECTIONS}


def store_material(project, body):
    section = SECTIONS.get(str(body.get("section", "")))
    name = Path(str(body.get("name", "")).replace("\\", "/")).name
    extension = Path(name).suffix.lower()
    if not section or extension not in TYPES or not isinstance(body.get("data"), str):
        raise ValueError("请选择分类并上传 PDF、DOCX、Markdown、TXT 或常见图片")
    data = base64.b64decode(body["data"], validate=True)
    if not 0 < len(data) <= MAX_FILE:
        raise ValueError("资料为空或超过 12 MB")
    if extension == ".pdf" and not data.startswith(b"%PDF-"):
        raise ValueError("PDF 文件格式无效")
    if TYPES[extension].startswith("image/"):
        from io import BytesIO
        from PIL import Image
        try:
            with Image.open(BytesIO(data)) as image:
                if Image.MIME.get(image.format) != TYPES[extension]:
                    raise ValueError("图片内容和扩展名不匹配")
                image.verify()
        except (OSError, Image.DecompressionBombError) as exc:
            raise ValueError("图片文件无效") from exc
    stem = sanitize_filename(Path(name).stem, 72) or "资料"
    directory = official_folder(project) / section
    for index in range(1000):
        suffix = f"_{index + 1}" if index else ""
        try:
            with (directory / f"{stem}{suffix}{extension}").open("xb") as stream:
                stream.write(data)
            return
        except FileExistsError:
            continue
    raise ValueError("同名资料过多，请改名后上传")


def parse_material(path, *, text_limit=MAX_TEXT):
    kind = TYPES[path.suffix.lower()]
    if path.stat().st_size > MAX_FILE:
        raise ValueError("该资料超过 12 MB 的在线解析上限")
    notice = ""
    lines = []
    if kind == "application/pdf":
        import fitz
        try:
            document = fitz.open(path)
        except (RuntimeError, ValueError) as exc:
            raise ValueError("无法读取此 PDF") from exc
        with document:
            if document.needs_pass:
                raise ValueError("请先解锁 PDF 再解析")
            for index, page in enumerate(document):
                if index >= 40:
                    notice = "已解析前 40 页"
                    break
                lines.extend((f"第 {index + 1} 页", line) for line in page.get_text().splitlines())
            if not lines:
                notice = "PDF 未提取到可搜索文字，可能是扫描件"
    elif kind == "document":
        with ZipFile(path) as archive:
            try:
                info = archive.getinfo("word/document.xml")
            except KeyError as exc:
                raise ValueError("文档缺少 DOCX 正文") from exc
            if info.file_size > MAX_FILE:
                raise ValueError("文档正文过大")
            root = ElementTree.fromstring(archive.read(info))
        for index, paragraph in enumerate(root.findall(".//{*}p"), 1):
            lines.append((f"第 {index} 段", "".join(node.text or "" for node in paragraph.findall(".//{*}t"))))
    elif kind == "text":
        data = path.read_bytes()
        try:
            source = data.decode("utf-8-sig")
        except UnicodeDecodeError:
            source = data.decode("gb18030")
        lines = [(f"第 {index} 行", line) for index, line in enumerate(source.splitlines(), 1)]
    else:
        notice = "图片可直接预览，文字摘录需要可搜索的原文"

    findings = []
    for category, pattern in CHECKS.items():
        matches = [{"source": position, "text": line.strip()[:500]} for position, line in lines
                   if re.search(pattern, line, re.I)][:6]
        if matches:
            findings.append({"category": category, "matches": matches})
    content = "\n".join(line for _, line in lines)
    if len(content) > text_limit:
        notice = "；".join(filter(None, (notice, f"正文预览已截取前 {text_limit:,} 字")))
    return {"name": path.name, "type": kind, "text": content[:text_limit], "findings": findings, "notice": notice}
