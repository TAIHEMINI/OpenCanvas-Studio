"""Revision-checked project canvases and local PSD assets."""

import base64
import hashlib
import json
import os
import re
import struct
from contextlib import closing
from datetime import datetime
from io import BytesIO
from pathlib import Path
from tempfile import NamedTemporaryFile

from PIL import Image

from contest_db import BASE_DIR, get_conn, sanitize_filename
from project_materials import find_project


def canvas_revision(raw):
    return hashlib.sha256((raw or "").encode("utf-8")).hexdigest()


def canvas_api(method, body, query, db_path):
    cid = str((body or {}).get("contest_id") or query.get("cid", [""])[0]).strip()
    with closing(get_conn(db_path)) as conn, conn:
        if method == "POST":
            conn.execute("BEGIN IMMEDIATE")
        row = conn.execute("SELECT canvas_json FROM projects WHERE contest_id=?", (cid,)).fetchone()
        if row is None:
            raise ValueError("项目不存在")
        raw = row["canvas_json"] or ""
        revision = canvas_revision(raw)
        if method == "GET":
            changed = query.get("revision") != [revision]
            return {"revision": revision, "changed": changed, **({"canvas": json.loads(raw) if raw else None} if changed else {})}
        if body.get("base_revision") != revision:
            return {"ok": False, "conflict": True, "revision": revision}
        canvas = body.get("canvas")
        if not isinstance(canvas, dict) or not any(isinstance(canvas.get(key), list) for key in ("boards", "nodes")):
            raise ValueError("画布数据无效")
        snapshot = json.dumps(canvas, ensure_ascii=False, separators=(",", ":"))
        if snapshot != raw:
            conn.execute("UPDATE projects SET canvas_json=?, updated_at=? WHERE contest_id=?",
                         (snapshot, datetime.now().isoformat(sep=" ", timespec="seconds"), cid))
        return {"revision": canvas_revision(snapshot)}


def init_canvas_versions(conn):
    conn.execute("""
        CREATE TABLE IF NOT EXISTS canvas_versions (
            id INTEGER PRIMARY KEY,
            contest_id TEXT NOT NULL,
            board_id TEXT NOT NULL,
            name TEXT NOT NULL,
            created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
            snapshot TEXT NOT NULL,
            FOREIGN KEY (contest_id) REFERENCES projects(contest_id) ON DELETE CASCADE
        )
    """)
    conn.execute("CREATE INDEX IF NOT EXISTS canvas_versions_board ON canvas_versions(contest_id, board_id, id)")


def canvas_versions_api(method, body, query, db_path):
    cid = query.get("cid", [""])[0]
    board_id = query.get("board", [""])[0]
    if not cid or not board_id:
        raise ValueError("请选择项目和方案")
    with closing(get_conn(db_path)) as conn, conn:
        if method == "GET":
            version_id = query.get("id", [""])[0]
            if version_id:
                row = conn.execute("SELECT snapshot FROM canvas_versions WHERE contest_id=? AND board_id=? AND id=?",
                                   (cid, board_id, version_id)).fetchone()
                if row is None:
                    raise ValueError("找不到该版本")
                return {"snapshot": json.loads(row["snapshot"])}
            rows = conn.execute("SELECT id, name, created_at FROM canvas_versions "
                                "WHERE contest_id=? AND board_id=? ORDER BY id DESC", (cid, board_id))
            return {"versions": [dict(row) for row in rows]}
        name = str(body.get("name") or "").strip()
        if not 1 <= len(name) <= 80:
            raise ValueError("请输入 1–80 字的版本名称")
        conn.execute("BEGIN IMMEDIATE")
        row = conn.execute("SELECT canvas_json FROM projects WHERE contest_id=?", (cid,)).fetchone()
        raw = row["canvas_json"] if row else None
        if not raw:
            raise ValueError("请先保存这张方案板")
        if body.get("revision") != canvas_revision(raw):
            raise ValueError("画布刚刚更新，请同步后再存档")
        canvas = json.loads(raw)
        boards = canvas.get("boards")
        if boards is None and isinstance(canvas.get("nodes"), list):
            boards = [{"id": "b1", "name": "主方案", "nodes": canvas["nodes"], "edges": canvas.get("edges", [])}]
        board = next((item for item in boards or [] if item.get("id") == board_id), None)
        if not board:
            raise ValueError("找不到此方案")
        result = conn.execute("INSERT INTO canvas_versions(contest_id, board_id, name, snapshot) VALUES (?, ?, ?, ?)",
                              (cid, board_id, name, json.dumps(board, ensure_ascii=False, separators=(",", ":"))))
        return {"id": result.lastrowid}


def psd_folder(cid, asset_id, db_path):
    if not re.fullmatch(r"[a-f0-9]{64}", asset_id):
        raise ValueError("PSD 文件标识无效")
    project = find_project(cid, db_path)
    folder = project / "03_源文件_PSD_AI_Blender" / "PSD导入" / asset_id
    if not folder.resolve().is_relative_to(project):
        raise ValueError("PSD 目录无效")
    return folder


def write_asset(path, data):
    with NamedTemporaryFile(dir=path.parent, delete=False) as out:
        temporary = Path(out.name)
        try:
            out.write(data)
            out.close()
            os.replace(temporary, path)
        finally:
            temporary.unlink(missing_ok=True)


def import_psd(body, db_path):
    from psd_tools import PSDImage

    cid = str(body.get("cid") or "")
    name = sanitize_filename(Path(str(body.get("name") or "原稿.psd")).name, 100)
    raw = base64.b64decode(str(body.get("data") or "").partition(",")[2], validate=True)
    if not 26 <= len(raw) <= 24_000_000 or raw[:6] != b"8BPS\x00\x01":
        raise ValueError("请选择 24 MB 以内的 PSD 文件")
    height, width = struct.unpack_from(">II", raw, 14)
    if not 0 < width <= 8192 or not 0 < height <= 8192 or width * height > 16_000_000:
        raise ValueError("PSD 尺寸上限为 1600 万像素，单边不超过 8192 像素")
    asset_id = hashlib.sha256(raw).hexdigest()
    folder = psd_folder(cid, asset_id, db_path)
    try:
        psd = PSDImage.open(BytesIO(raw))
        preview = psd.topil()
        if preview is None:
            preview = psd.composite()
        if preview is None:
            raise ValueError("PSD 中没有可预览的画面")
        preview = preview.convert("RGBA")
        preview.thumbnail((2000, 2000), Image.Resampling.LANCZOS)
        buffer = BytesIO()
        preview.save(buffer, format="WEBP", quality=87, method=4)
        layers = [
            {"index": i, "name": layer.name, "kind": layer.kind, "bbox": list(layer.bbox),
             "visible": layer.is_visible(), "extractable": layer.kind == "pixel" and layer.has_pixels()}
            for i, layer in enumerate(psd.descendants()) if i < 400
        ]
    except (AssertionError, IndexError, KeyError, OSError, OverflowError, TypeError, ValueError, struct.error) as exc:
        raise ValueError("PSD 无法解析，请检查文件或重新保存为标准 PSD") from exc
    folder.mkdir(parents=True, exist_ok=True)
    write_asset(folder / "original.psd", raw)
    write_asset(folder / "preview.webp", buffer.getvalue())
    return {"id": asset_id, "cid": cid, "name": name, "width": width, "height": height,
            "preview": (folder / "preview.webp").relative_to(BASE_DIR).as_posix(), "layers": layers}


def psd_asset(query, db_path):
    from psd_tools import PSDImage

    def param(name):
        return query.get(name, [""])[0]

    folder = psd_folder(param("cid"), param("id"), db_path)
    source = folder / "original.psd"
    if not source.is_file() or not source.resolve().is_relative_to(folder.resolve()):
        raise ValueError("找不到 PSD 原稿")
    if param("layer") == "":
        name = sanitize_filename(Path(param("name") or "原稿.psd").name, 100)
        return source, "application/octet-stream", name if name.lower().endswith(".psd") else name + ".psd"
    index = int(param("layer"))
    if not 0 <= index < 400:
        raise ValueError("PSD 图层标识无效")
    result = folder / f"layer-{index}.png"
    if not result.resolve().is_relative_to(folder.resolve()):
        raise ValueError("PSD 图层路径无效")
    if not result.is_file():
        layers = PSDImage.open(source).descendants()
        layer = next((layer for i, layer in enumerate(layers) if i == index), None)
        if layer is not None and (layer.width * layer.height > 16_000_000 or max(layer.width, layer.height) > 8192):
            raise ValueError("该像素层超出可提取的图层尺寸")
        image = layer.topil() if layer and layer.kind == "pixel" and layer.has_pixels() else None
        if image is None:
            raise ValueError("该图层暂无可提取的独立像素")
        output = BytesIO()
        image.convert("RGBA").save(output, format="PNG")
        write_asset(result, output.getvalue())
    return result, "image/png", None
