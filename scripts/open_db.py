# -*- coding: utf-8 -*-
"""
OpenCanvas Studio · Clean Open-Source Project, Folder & Asset SQLite Database.
Visual project/folder/trash/star management with zero private or contest-scraping code.
"""
from __future__ import annotations

import datetime
import json
import os
import re
import shutil
import sqlite3
from contextlib import closing
from pathlib import Path
from uuid import uuid4

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = BASE_DIR / "data"
DB_PATH = DATA_DIR / "opencanvas.db"
WORKSPACE_DIR = BASE_DIR / "projects"
INSP_IMG_DIR = BASE_DIR / "assets_library"

PROJECT_SUBFOLDERS = [
    ("01_参考与资料", "参考图片、Brief 文档与风格情绪板"),
    ("02_AI生成素材", "AI 精修、抠图、4x 放大、线稿与深度图"),
    ("03_设计源文件_PSD_SVG_3D", "PSD / SVG / EPS / 3D 模型源文件"),
    ("04_成品展示与Mockup", "展板导出、PPTX / DOCX / 分层 PSD / 样机"),
]

TEMPLATE_PRESETS = {
    "blank": {"label": "空白无限画布", "icon": "✨", "color": "#2563eb", "desc": "自由发散的无限画布，拖入图片/PSD/3D/文档即刻创作"},
    "deck169": {"label": "16:9 演示提案", "icon": "📊", "color": "#7c3aed", "desc": "预置 3 页 16:9 演示画板，支持一键导出可编辑 PPTX"},
    "poster_a3": {"label": "A3 竖版海报展板", "icon": "🖼️", "color": "#db2777", "desc": "预置 A3 300DPI 印刷画板与安全出血参考线"},
    "packaging3d": {"label": "包装刀模 & 3D", "icon": "📦", "color": "#ea580c", "desc": "预置可 720° 旋转的 3D 礼盒展台 + 包装结构校样工作区"},
    "brand_vi": {"label": "品牌 VI 规范", "icon": "🏷️", "color": "#059669", "desc": "预置品牌 5 色卡、授权字体工艺卡与徽标延展画板"},
    "showcase3d": {"label": "720° 3D 展台", "icon": "🧊", "color": "#0284c7", "desc": "专攻 IP 潮玩与产品设计：默认 720° 球面旋转与四视图输出"},
    "ai_team": {"label": "AI 创作团队全案", "icon": "🤖", "color": "#4f46e5", "desc": "打开即可启动纤维级 AI 多角色团队：策划→人工闸门→自动落画布"},
}


def sanitize_filename(name: str, max_len: int = 80) -> str:
    s = re.sub(r'[\\/:*?"<>|\r\n\t]+', "_", str(name or "").strip()).strip(". ")
    return (s or "untitled")[:max_len]


def get_conn(db_path: Path = DB_PATH) -> sqlite3.Connection:
    db_path.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(db_path), timeout=20.0)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL")
    conn.execute("PRAGMA foreign_keys=ON")
    return conn


def load_config(conn: sqlite3.Connection) -> dict:
    try:
        rows = conn.execute("SELECT key, value FROM config").fetchall()
        return {r["key"]: r["value"] for r in rows}
    except Exception:
        return {}


def _build_template_canvas(template: str, title: str) -> str:
    now = datetime.datetime.now().strftime("%Y-%m-%d")
    nodes = []
    edges = []

    if template == "welcome":
        nodes = [
            {
                "id": "n_welcome_md", "type": "markdown", "color": "#2563eb",
                "title": "✨ 欢迎使用 OpenCanvas Studio（开源无限设计画布）",
                "text": (
                    "# 欢迎体验 OpenCanvas Studio\n\n"
                    "这是一套 **100% 本地优先、跨平台（Windows / macOS Apple Silicon）** 的开源设计创作台：\n\n"
                    "- **🧊 右侧 3D 卡片**：鼠标按住即可 **720° 无死角自由旋转**，右键可一键输出标准四视图，右上角 `GLB 🔄` 可互转 OBJ / STL\n"
                    "- **🤖 左侧「工具箱」**：启动 **AI 创作团队（纤维拆解流水线）**、4x 放大、发丝抠图、去水印、线稿、深度图、本地 3D 创作台\n"
                    "- **🔄 任意文件拖入即转格式**：拖入 PDF / PPTX / DOCX / PSD / EPS / SVG / PNG / GLB，点卡片右上角 **`🔄`** 即可互转并直接放入画布\n"
                    "- **⚙️ 左侧「引擎」**：查看本机 GPU 与 Ollama 状态，一键拉取本地开源大模型\n"
                ),
                "x": 120, "y": 110, "w": 420, "angle": 0, "z": 5,
            },
            {
                "id": "n_welcome_pal", "type": "palette", "color": "#7c3aed",
                "title": "🎨 品牌 5 色规范卡（选中可一键换肤展板 / 导 ASE）",
                "colors": ["#2563EB", "#7C3AED", "#F59E0B", "#F8FAFC", "#0F172A"],
                "text": "60% 浅灰白呼吸底面 + 30% 钴蓝主视觉 + 10% 琥珀强调焦点",
                "x": 120, "y": 555, "w": 420, "angle": 0, "z": 6,
            },
            {
                "id": "n_welcome_3d", "type": "model3d",
                "title": "零售折盒_720°交互示例",
                "modelUrl": "/media/scripts/vendor/themark/models/retail-box.glb",
                "modelRel": "scripts/vendor/themark/models/retail-box.glb",
                "vertices": 1200, "faces": 2400, "sizeKb": 180,
                "x": 580, "y": 110, "w": 340, "angle": 0, "z": 7,
            },
            {
                "id": "n_welcome_ab", "type": "artboard",
                "title": "P01 · 16:9 演示画板（选中可导出 PNG/PDF/PPTX/分层PSD）",
                "specLabel": "960 × 540 px", "bgKey": "white", "guides": "none", "layout": "spread",
                "pixelExact": True, "x": 580, "y": 430, "w": 960, "h": 540, "z": 1,
            },
            {
                "id": "n_welcome_h1", "type": "heading",
                "text": "OpenCanvas Studio",
                "x": 620, "y": 545, "w": 330, "fontSize": 32, "fontWeight": "800",
                "fontFamily": "system-ui", "letterSpacing": 0, "lineHeight": 1.2, "color": "#0f172a", "z": 8,
            },
            {
                "id": "n_welcome_h2", "type": "heading",
                "text": "本地 AI 驱动的无限设计工作台 · 2D / 矢量 / 3D / 全格式一站式",
                "x": 620, "y": 655, "w": 320, "fontSize": 15, "fontWeight": "500",
                "fontFamily": "system-ui", "letterSpacing": 0, "lineHeight": 1.45, "color": "#475569", "z": 9,
            },
            {
                "id": "n_welcome_slot", "type": "art-slot",
                "title": "拖入你的主视觉图片",
                "x": 970, "y": 462, "w": 530, "h": 454, "z": 10,
            },
        ]
        edges = [{"id": "e_w1", "from": "n_welcome_md", "to": "n_welcome_3d", "label": "拖拽 720° 旋转"}]
    elif template == "deck169":
        for i, (t_txt, sub_txt) in enumerate([
            (title, "项目封面 · 一句话核心主张"),
            ("设计洞察与符号转译", "从原型调研到核心视觉语言"),
            ("多场景应用与交付", "样机预览 · 材质工艺 · 总结"),
        ]):
            bx = 120 + i * 1020
            nodes.extend([
                {"id": f"ab_{i}", "type": "artboard", "title": f"P0{i+1} · {t_txt}", "specLabel": "960 × 540 px",
                 "bgKey": "white", "guides": "none", "pixelExact": True, "x": bx, "y": 140, "w": 960, "h": 540, "z": 1},
                {"id": f"h1_{i}", "type": "heading", "text": t_txt, "x": bx + 44, "y": 176, "w": 840, "fontSize": 34,
                 "fontWeight": "800", "fontFamily": "system-ui", "color": "#0f172a", "z": 5 + i * 3},
                {"id": f"h2_{i}", "type": "heading", "text": sub_txt, "x": bx + 44, "y": 224, "w": 840, "fontSize": 16,
                 "fontWeight": "500", "fontFamily": "system-ui", "color": "#526179", "z": 6 + i * 3},
                {"id": f"sl_{i}", "type": "art-slot", "title": f"P0{i+1} 主视觉画面", "x": bx + 44, "y": 270, "w": 872, "h": 365, "z": 7 + i * 3},
            ])
    elif template == "poster_a3":
        nodes = [
            {"id": "ab_a3", "type": "artboard", "title": f"A3 竖版海报 · {title}", "specLabel": "840 × 1188 px (A3 比例)",
             "bgKey": "paper", "guides": "thirds", "pixelExact": True, "x": 180, "y": 80, "w": 840, "h": 1188, "z": 1},
            {"id": "h_a3", "type": "heading", "text": title, "x": 226, "y": 132, "w": 740, "fontSize": 48,
             "fontWeight": "800", "fontFamily": "system-ui", "color": "#172033", "z": 6},
            {"id": "sl_a3", "type": "art-slot", "title": "主海报视觉区（支持 4x 超清放大）", "x": 226, "y": 230, "w": 748, "h": 880, "z": 7},
        ]
    elif template in ("packaging3d", "showcase3d"):
        nodes = [
            {
                "id": "n_3d_init", "type": "model3d",
                "title": f"{title} · 720° 3D 模型",
                "modelUrl": "/media/scripts/vendor/themark/models/retail-box.glb",
                "modelRel": "scripts/vendor/themark/models/retail-box.glb",
                "vertices": 1200, "faces": 2400, "sizeKb": 180,
                "x": 180, "y": 140, "w": 360, "angle": 0, "z": 6,
            },
            {
                "id": "n_3d_tip", "type": "note", "color": "#ea580c",
                "title": "📦 包装与 3D 工作区指引",
                "text": "1. 直接拖拽左侧 3D 模型可 720° 旋转，右键输出正/侧/背/45° 四视图；\n2. 拖入本地 .glb/.obj/.stl/.fbx 立即预览；\n3. 双击空白处 → 设计排版可生成参数化包装刀模。",
                "x": 580, "y": 140, "w": 340, "angle": 0, "z": 7,
            },
        ]
    elif template == "brand_vi":
        nodes = [
            {"id": "vi_pal", "type": "palette", "color": "#059669", "title": f"🎨 {title} · 核心 5 色卡",
             "colors": ["#0F766E", "#1E293B", "#F59E0B", "#F8FAFC", "#0F172A"],
             "text": "主色 / 辅色 / 强调色 / 浅底 / 深字（选中可导出 .ase）", "x": 140, "y": 130, "w": 340, "angle": 0, "z": 6},
            {"id": "vi_fm", "type": "fontmat", "color": "#2563eb", "title": "🔤 品牌授权字体与材质工艺",
             "titleFont": "思源黑体 Source Han Sans", "bodyFont": "阿里巴巴普惠体",
             "materials": ["特种压纹纸", "局部烫金", "哑光击凸"], "notes": "确保商业交付使用免费商用授权字体。",
             "x": 520, "y": 130, "w": 340, "angle": 0, "z": 7},
        ]
    elif template == "ai_team":
        nodes = [
            {"id": "ai_tip", "type": "note", "color": "#4f46e5", "title": "🤖 启动 AI 创作团队",
             "text": f"项目：{title}（创建于 {now}）\n\n点击左侧栏「🧰 工具箱」顶部「🚀 启动多角色自主协作造素材」，输入你的创意需求，AI 团队将按「策划拆解 → 人工拍板 → 美术/文案/评委 → 自动落画布」一步步产出全套素材。",
             "x": 200, "y": 160, "w": 400, "angle": 0, "z": 6},
        ]

    payload = {
        "version": 2,
        "activeBoardId": "b1",
        "boards": [{"id": "b1", "name": "主画布", "cam": {"x": 80, "y": 60, "z": 0.9}, "nodes": nodes, "edges": edges}],
    }
    return json.dumps(payload, ensure_ascii=False)


def ensure_open_schema(db_path: Path = DB_PATH) -> None:
    WORKSPACE_DIR.mkdir(parents=True, exist_ok=True)
    INSP_IMG_DIR.mkdir(parents=True, exist_ok=True)
    with closing(get_conn(db_path)) as conn, conn:
        conn.executescript("""
            CREATE TABLE IF NOT EXISTS config (
                key TEXT PRIMARY KEY,
                value TEXT
            );
            CREATE TABLE IF NOT EXISTS folders (
                folder_id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                color TEXT DEFAULT '#2563eb',
                sort_order INTEGER DEFAULT 0,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP
            );
            CREATE TABLE IF NOT EXISTS projects (
                contest_id TEXT PRIMARY KEY,
                title TEXT NOT NULL,
                folder_id TEXT DEFAULT '',
                template TEXT DEFAULT 'blank',
                starred INTEGER DEFAULT 0,
                trashed INTEGER DEFAULT 0,
                cover_color TEXT DEFAULT '#2563eb',
                cover_img TEXT DEFAULT '',
                tags TEXT DEFAULT '',
                notes TEXT DEFAULT '',
                stage TEXT DEFAULT '1-创作中',
                folder_path TEXT DEFAULT '',
                local_folder TEXT DEFAULT '',
                canvas_json TEXT DEFAULT '',
                canvas_revision INTEGER DEFAULT 1,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP,
                updated_at TEXT DEFAULT CURRENT_TIMESTAMP
            );
            CREATE TABLE IF NOT EXISTS contests (
                contest_id TEXT PRIMARY KEY,
                title TEXT NOT NULL,
                organizer TEXT DEFAULT '',
                category TEXT DEFAULT '自由创作',
                prize_desc TEXT DEFAULT '',
                max_prize REAL DEFAULT 0,
                deadline_text TEXT DEFAULT '',
                deadline_date TEXT DEFAULT '',
                days_left INTEGER DEFAULT 30,
                submit_info TEXT DEFAULT '',
                url TEXT DEFAULT '',
                local_folder TEXT DEFAULT '',
                status TEXT DEFAULT '进行中'
            );
            CREATE TABLE IF NOT EXISTS inspirations (
                insp_id TEXT PRIMARY KEY,
                title TEXT DEFAULT '',
                source_site TEXT DEFAULT '本地图库',
                source_url TEXT DEFAULT '',
                image_url TEXT DEFAULT '',
                local_image TEXT DEFAULT '',
                web_thumb TEXT DEFAULT '',
                xls_thumb TEXT DEFAULT '',
                group_tag TEXT DEFAULT '默认素材',
                award TEXT DEFAULT '',
                dominant_colors TEXT DEFAULT '',
                width INTEGER DEFAULT 0,
                height INTEGER DEFAULT 0,
                sha256 TEXT DEFAULT '',
                dhash TEXT DEFAULT '',
                created_at TEXT DEFAULT CURRENT_TIMESTAMP
            );
            CREATE TABLE IF NOT EXISTS tasks (
                task_id INTEGER PRIMARY KEY AUTOINCREMENT,
                contest_id TEXT,
                title TEXT,
                done INTEGER DEFAULT 0,
                due_date TEXT DEFAULT '',
                created_at TEXT DEFAULT CURRENT_TIMESTAMP
            );
        """)

        # Seed default folders & 1 clean welcome project ONLY on brand-new empty DB
        if conn.execute("SELECT COUNT(*) FROM folders").fetchone()[0] == 0:
            for idx, (fid, name, col) in enumerate([
                ("f_brand", "品牌与视觉", "#2563eb"),
                ("f_pack3d", "包装与 3D 样机", "#ea580c"),
                ("f_deck", "演示提案与海报", "#7c3aed"),
            ]):
                conn.execute("INSERT OR IGNORE INTO folders(folder_id, name, color, sort_order) VALUES (?,?,?,?)", (fid, name, col, idx))

        if conn.execute("SELECT COUNT(*) FROM projects").fetchone()[0] == 0:
            _create_project_in_conn(
                conn,
                title="欢迎体验 · 无限设计画布",
                template="welcome",
                folder_id="f_brand",
                project_id="P-001",
                starred=1,
                tags="示例,入门引导,3D",
            )


def _ensure_project_dirs(project_id: str, title: str) -> str:
    slug = f"{project_id}_{sanitize_filename(title, 40)}"
    pdir = WORKSPACE_DIR / slug
    for sub, _ in PROJECT_SUBFOLDERS:
        (pdir / sub).mkdir(parents=True, exist_ok=True)
    return pdir.relative_to(BASE_DIR).as_posix()


def _create_project_in_conn(
    conn: sqlite3.Connection,
    title: str,
    template: str = "blank",
    folder_id: str = "",
    project_id: str = "",
    starred: int = 0,
    tags: str = "",
) -> dict:
    pid = project_id or ("P-" + uuid4().hex[:6].upper())
    tpl = template if template in TEMPLATE_PRESETS or template == "welcome" else "blank"
    col = TEMPLATE_PRESETS.get(tpl, TEMPLATE_PRESETS["blank"])["color"]
    rel_dir = _ensure_project_dirs(pid, title)
    cjson = _build_template_canvas(tpl, title)
    now = datetime.datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    conn.execute(
        """INSERT INTO projects(contest_id, title, folder_id, template, starred, trashed, cover_color, tags, folder_path, local_folder, canvas_json, canvas_revision, created_at, updated_at)
           VALUES (?,?,?,?,?,0,?,?,?,?,?,1,?,?)""",
        (pid, title, folder_id, tpl, int(starred), col, tags, rel_dir, rel_dir, cjson, now, now),
    )
    conn.execute(
        """INSERT OR REPLACE INTO contests(contest_id, title, category, days_left, local_folder, status) VALUES (?,?,?,?,?,?)""",
        (pid, title, TEMPLATE_PRESETS.get(tpl, TEMPLATE_PRESETS["blank"])["label"], 30, rel_dir, "进行中"),
    )
    return {"id": pid, "contest_id": pid, "title": title, "folder_id": folder_id, "template": tpl, "folder_path": rel_dir}


def create_open_project(title: str, template: str = "blank", folder_id: str = "", tags: str = "", db_path: Path = DB_PATH) -> dict:
    clean_title = (title or "").strip() or (TEMPLATE_PRESETS.get(template, {}).get("label") or "未命名设计项目")
    with closing(get_conn(db_path)) as conn, conn:
        return _create_project_in_conn(conn, clean_title, template=template, folder_id=folder_id, tags=tags)


def _extract_cover_stats(canvas_json: str) -> tuple[str, int, int]:
    try:
        data = json.loads(canvas_json or "{}")
        boards = data.get("boards") or []
        node_cnt, ab_cnt, cover = 0, 0, ""
        for b in boards:
            for n in (b.get("nodes") or []):
                node_cnt += 1
                if n.get("type") == "artboard":
                    ab_cnt += 1
                if not cover and n.get("type") == "image" and n.get("img"):
                    cover = str(n["img"])
        return cover, node_cnt, ab_cnt
    except Exception:
        return "", 0, 0


def list_open_workspace(db_path: Path = DB_PATH) -> dict:
    ensure_open_schema(db_path)
    with closing(get_conn(db_path)) as conn:
        folders = [dict(r) for r in conn.execute("SELECT * FROM folders ORDER BY sort_order ASC, created_at ASC").fetchall()]
        rows = conn.execute("SELECT * FROM projects ORDER BY starred DESC, updated_at DESC").fetchall()
    projects = []
    for r in rows:
        d = dict(r)
        cover, node_cnt, ab_cnt = _extract_cover_stats(d.pop("canvas_json", ""))
        d["id"] = d["contest_id"]
        d["cover_img"] = d.get("cover_img") or cover
        d["node_count"] = node_cnt
        d["artboard_count"] = ab_cnt
        projects.append(d)
    return {
        "folders": folders,
        "projects": projects,
        "templates": [{"id": k, **v} for k, v in TEMPLATE_PRESETS.items()],
    }


def update_open_project(body: dict, db_path: Path = DB_PATH) -> dict:
    pid = str(body.get("id") or body.get("contest_id") or "").strip()
    action = str(body.get("action") or "update").strip()
    if not pid:
        raise ValueError("缺少项目 ID")
    now = datetime.datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    with closing(get_conn(db_path)) as conn, conn:
        row = conn.execute("SELECT * FROM projects WHERE contest_id=?", (pid,)).fetchone()
        if not row:
            raise ValueError("找不到该项目")
        if action == "duplicate":
            new_title = f"{row['title']} (副本)"
            new_id = "P-" + uuid4().hex[:6].upper()
            rel_dir = _ensure_project_dirs(new_id, new_title)
            conn.execute(
                """INSERT INTO projects(contest_id, title, folder_id, template, starred, trashed, cover_color, cover_img, tags, folder_path, local_folder, canvas_json, canvas_revision, created_at, updated_at)
                   VALUES (?,?,?,?,0,0,?,?,?,?,?,?,1,?,?)""",
                (new_id, new_title, row["folder_id"], row["template"], row["cover_color"], row["cover_img"], row["tags"], rel_dir, rel_dir, row["canvas_json"], now, now),
            )
            conn.execute("INSERT OR REPLACE INTO contests(contest_id, title, category, days_left, local_folder, status) VALUES (?,?,?,30,?,'进行中')", (new_id, new_title, "复制项目", rel_dir))
            return {"id": new_id, "title": new_title}
        if action == "trash":
            conn.execute("UPDATE projects SET trashed=1, updated_at=? WHERE contest_id=?", (now, pid))
            return {"id": pid, "trashed": 1}
        if action == "restore":
            conn.execute("UPDATE projects SET trashed=0, updated_at=? WHERE contest_id=?", (now, pid))
            return {"id": pid, "trashed": 0}
        if action == "delete_forever":
            conn.execute("DELETE FROM projects WHERE contest_id=?", (pid,))
            conn.execute("DELETE FROM contests WHERE contest_id=?", (pid,))
            if row["folder_path"]:
                pdir = (BASE_DIR / row["folder_path"]).resolve()
                if pdir.is_relative_to(WORKSPACE_DIR.resolve()) and pdir.exists():
                    shutil.rmtree(pdir, ignore_errors=True)
            return {"id": pid, "deleted": True}

        fields = []
        vals = []
        for col in ("title", "folder_id", "starred", "cover_color", "tags", "notes"):
            if col in body and body[col] is not None:
                fields.append(f"{col}=?")
                vals.append(int(bool(body[col])) if col == "starred" else str(body[col]))
        if fields:
            fields.append("updated_at=?")
            vals.extend([now, pid])
            conn.execute(f"UPDATE projects SET {', '.join(fields)} WHERE contest_id=?", vals)
            if "title" in body and body["title"]:
                conn.execute("UPDATE contests SET title=? WHERE contest_id=?", (str(body["title"]), pid))
        return {"id": pid, "updated": True}


def manage_open_folder(body: dict, db_path: Path = DB_PATH) -> dict:
    action = str(body.get("action") or "create").strip()
    with closing(get_conn(db_path)) as conn, conn:
        if action == "create":
            name = str(body.get("name") or "新文件夹").strip()[:28]
            color = str(body.get("color") or "#2563eb")
            fid = "f_" + uuid4().hex[:6]
            conn.execute("INSERT INTO folders(folder_id, name, color) VALUES (?,?,?)", (fid, name, color))
            return {"folder_id": fid, "name": name, "color": color}
        fid = str(body.get("folder_id") or "").strip()
        if not fid:
            raise ValueError("缺少文件夹 ID")
        if action == "rename":
            name = str(body.get("name") or "未命名文件夹").strip()[:28]
            conn.execute("UPDATE folders SET name=? WHERE folder_id=?", (name, fid))
            return {"folder_id": fid, "name": name}
        if action == "delete":
            conn.execute("UPDATE projects SET folder_id='' WHERE folder_id=?", (fid,))
            conn.execute("DELETE FROM folders WHERE folder_id=?", (fid,))
            return {"folder_id": fid, "deleted": True}
    raise ValueError("未知文件夹操作")


def list_project_files(project_id: str, db_path: Path = DB_PATH) -> dict:
    with closing(get_conn(db_path)) as conn:
        row = conn.execute("SELECT title, folder_path FROM projects WHERE contest_id=?", (project_id,)).fetchone()
    if not row or not row["folder_path"]:
        raise ValueError("找不到项目目录")
    pdir = (BASE_DIR / row["folder_path"]).resolve()
    if not pdir.is_relative_to(WORKSPACE_DIR.resolve()):
        raise ValueError("项目路径非法")
    sections = []
    for sub, desc in PROJECT_SUBFOLDERS:
        sdir = pdir / sub
        sdir.mkdir(parents=True, exist_ok=True)
        files = []
        for f in sorted(sdir.rglob("*")):
            if f.is_file():
                rel = f.resolve().relative_to(BASE_DIR.resolve()).as_posix()
                files.append({
                    "name": f.name,
                    "rel": rel,
                    "size_kb": round(f.stat().st_size / 1024, 1),
                    "ext": f.suffix.lower().lstrip("."),
                    "mtime": datetime.datetime.fromtimestamp(f.stat().st_mtime).strftime("%Y-%m-%d %H:%M"),
                })
        sections.append({"folder": sub, "desc": desc, "files": files})
    return {"id": project_id, "title": row["title"], "folder_path": row["folder_path"], "sections": sections}


def get_studio_state(canvas_cid: str = "", include_canvas: bool = True, db_path: Path = DB_PATH) -> dict:
    """Clean /api/state response compatible with jimeng_canvas.html."""
    ensure_open_schema(db_path)
    with closing(get_conn(db_path)) as conn:
        prows = conn.execute("SELECT * FROM projects WHERE trashed=0 ORDER BY starred DESC, updated_at DESC").fetchall()
        crows = conn.execute("SELECT * FROM contests").fetchall()
        irows = conn.execute("SELECT * FROM inspirations ORDER BY created_at DESC LIMIT 300").fetchall()
    projects = []
    for r in prows:
        d = dict(r)
        if not include_canvas or (canvas_cid and d["contest_id"] != canvas_cid):
            d["canvas_json"] = ""
        projects.append(d)
    return {
        "open_edition": True,
        "today": datetime.date.today().isoformat(),
        "projects": projects,
        "contests": [dict(r) for r in crows],
        "inspirations": [dict(r) for r in irows],
        "image_sync": {"total": len(irows), "pending_images": 0, "pending_links": 0, "excel_pending": False},
        "kpis": {"active": len(projects), "in_progress": len(projects), "submitted": 0, "inspirations": len(irows), "super_urgent": 0, "urgent_7": 0},
    }


def save_local_asset_record(record: dict, db_path: Path = DB_PATH) -> dict:
    """Save an uploaded local asset to the clean local inspiration library (no web crawler)."""
    ensure_open_schema(db_path)
    insp_id = record.get("insp_id") or ("A-" + uuid4().hex[:8].upper())
    with closing(get_conn(db_path)) as conn, conn:
        conn.execute(
            """INSERT OR REPLACE INTO inspirations
               (insp_id, title, source_site, source_url, local_image, web_thumb, group_tag, award, dominant_colors, width, height, sha256, dhash)
               VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)""",
            (
                insp_id,
                str(record.get("title") or "本地素材"),
                "本地上传",
                "",
                str(record.get("local_image") or ""),
                str(record.get("web_thumb") or record.get("local_image") or ""),
                str(record.get("group_tag") or "画布素材"),
                str(record.get("award") or ""),
                str(record.get("dominant_colors") or ""),
                int(record.get("width") or 0),
                int(record.get("height") or 0),
                str(record.get("sha256") or ""),
                str(record.get("dhash") or ""),
            ),
        )
    return {"insp_id": insp_id, **record}
