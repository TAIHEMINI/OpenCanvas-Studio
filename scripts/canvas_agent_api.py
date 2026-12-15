# -*- coding: utf-8 -*-
"""
Headless Multi-Agent Canvas Control & Direct Artboard Export Engine.
Designed so external AI agents (single or 6-agent parallel teams) NEVER need to hunt DOM buttons,
click modals, or repeatedly screenshot the browser just to inspect, edit, or export artboards.

Capabilities:
  1. GET  /api/agent/projects     -> Compact list of projects, board counts, artboard counts
  2. GET  /api/agent/summary      -> Token-efficient structured map of artboards & nodes
  3. POST /api/agent/patch        -> Concurrency-safe atomic SQLite patch (zero 409 conflicts for 6 parallel agents!)
  4. POST /api/agent/export-board -> 1-call server-side HiDPI artboard render & export (PNG/JPG/PDF/PPTX/PSD/DOCX)
                                     without touching layout or opening any browser UI!
"""
from __future__ import annotations

import base64
import datetime
import hashlib
import io
import json
import os
import re
from contextlib import closing
from pathlib import Path
from shutil import copyfile
from urllib.parse import quote
from uuid import uuid4

from PIL import Image, ImageDraw, ImageFont, ImageOps

import project_materials
import studio_converters
from contest_db import BASE_DIR, get_conn, sanitize_filename

BG_PRESETS = {
    "white": (255, 255, 255),
    "paper": (250, 249, 245),
    "cream": (247, 243, 234),
    "mist": (241, 245, 249),
    "dark": (15, 23, 42),
    "obsidian": (10, 14, 26),
    "black": (12, 12, 14),
}


def _canvas_revision(raw: str) -> str:
    return hashlib.sha256((raw or "").encode("utf-8")).hexdigest()


def _parse_hex_rgb(val: str, fallback: tuple[int, int, int] = (24, 30, 44)) -> tuple[int, int, int]:
    s = str(val or "").strip()
    m = re.search(r"#([0-9a-fA-F]{6})", s)
    if m:
        h = m.group(1)
        return int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16)
    m3 = re.search(r"#([0-9a-fA-F]{3})\b", s)
    if m3:
        h = m3.group(1)
        return int(h[0] * 2, 16), int(h[1] * 2, 16), int(h[2] * 2, 16)
    return fallback


def _load_font(size: int, bold: bool = False) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    size = max(10, int(round(size)))
    if bold:
        cands = [
            r"C:\Windows\Fonts\msyhbd.ttc",
            r"C:\Windows\Fonts\simhei.ttf",
            r"C:\Windows\Fonts\segoeuib.ttf",
            "/System/Library/Fonts/PingFang.ttc",
            "/System/Library/Fonts/STHeiti Medium.ttc",
        ]
    else:
        cands = [
            r"C:\Windows\Fonts\msyh.ttc",
            r"C:\Windows\Fonts\simsun.ttc",
            r"C:\Windows\Fonts\segoeui.ttf",
            "/System/Library/Fonts/PingFang.ttc",
            "/System/Library/Fonts/STHeiti Light.ttc",
        ]
    for p in cands:
        if os.path.exists(p):
            try:
                return ImageFont.truetype(p, size)
            except Exception:
                continue
    return ImageFont.load_default()


def _wrap_text(draw: ImageDraw.ImageDraw, text: str, font, max_w: int) -> list[str]:
    lines: list[str] = []
    for para in str(text or "").split("\n"):
        if not para:
            lines.append("")
            continue
        cur = ""
        for ch in para:
            cand = cur + ch
            bb = draw.textbbox((0, 0), cand, font=font)
            if (bb[2] - bb[0]) <= max_w or not cur:
                cur = cand
            else:
                lines.append(cur)
                cur = ch
        if cur:
            lines.append(cur)
    return lines


def _resolve_image_path(rel_or_url: str) -> Path | None:
    s = str(rel_or_url or "").strip()
    if not s or s.startswith("data:") or s.startswith("http://") or s.startswith("https://"):
        return None
    if s.startswith("/media/"):
        s = s[len("/media/"):]
    s = s.split("?", 1)[0].lstrip("/\\")
    cand = (BASE_DIR / s).resolve()
    try:
        cand.relative_to(BASE_DIR.resolve())
    except ValueError:
        return None
    return cand if cand.is_file() else None


def _open_node_image(node: dict) -> Image.Image | None:
    raw_src = str(node.get("img") or node.get("src") or "").strip()
    if raw_src.startswith("data:image") and "," in raw_src:
        try:
            data = base64.b64decode(raw_src.split(",", 1)[1])
            return ImageOps.exif_transpose(Image.open(io.BytesIO(data))).convert("RGBA")
        except Exception:
            return None
    p = _resolve_image_path(raw_src)
    if p is not None:
        try:
            return ImageOps.exif_transpose(Image.open(p)).convert("RGBA")
        except Exception:
            return None
    return None


def _rounded_mask(w: int, h: int, radius: int) -> Image.Image:
    r = max(0, min(radius, min(w, h) // 2))
    mask = Image.new("L", (w, h), 0)
    d = ImageDraw.Draw(mask)
    d.rounded_rectangle([0, 0, w - 1, h - 1], radius=r, fill=255)
    return mask


def _normalize_boards(canvas: dict) -> tuple[list[dict], str]:
    boards = canvas.get("boards")
    if not isinstance(boards, list) or not boards:
        boards = [{
            "id": "b1",
            "name": "主画布",
            "nodes": canvas.get("nodes") if isinstance(canvas.get("nodes"), list) else [],
            "edges": canvas.get("edges") if isinstance(canvas.get("edges"), list) else [],
        }]
        canvas["boards"] = boards
    active_id = str(canvas.get("activeBoardId") or boards[0].get("id") or "b1")
    return boards, active_id


def _pick_board(canvas: dict, board_id: str = "") -> dict:
    boards, active_id = _normalize_boards(canvas)
    target = board_id.strip() or active_id
    for b in boards:
        if str(b.get("id") or "") == target:
            return b
    return boards[0]


def _node_bbox(n: dict) -> tuple[float, float, float, float]:
    x = float(n.get("x") or 0)
    y = float(n.get("y") or 0)
    w = float(n.get("w") or 260)
    h = float(n.get("h") or 0)
    if h <= 0:
        t = str(n.get("type") or "")
        if t == "heading":
            fs = float(n.get("fontSize") or 22)
            lines = max(1, str(n.get("text") or "").count("\n") + 1)
            h = max(fs * 1.4 * lines, 32)
        elif t == "palette":
            h = 165
        elif t in ("note", "markdown"):
            h = 220
        else:
            h = w * 0.75
    return x, y, w, h


def _children_of_artboard(ab: dict, nodes: list[dict]) -> list[dict]:
    ax, ay, aw, ah = float(ab.get("x") or 0), float(ab.get("y") or 0), float(ab.get("w") or 960), float(ab.get("h") or 540)
    kids = []
    for n in nodes:
        if n.get("id") == ab.get("id") or n.get("type") in ("artboard", "group"):
            continue
        nx, ny, nw, nh = _node_bbox(n)
        cx, cy = nx + nw * 0.5, ny + nh * 0.5
        # Inside artboard if center lies inside OR major overlap
        in_center = (ax - 10 <= cx <= ax + aw + 10) and (ay - 10 <= cy <= ay + ah + 10)
        in_anchor = (ax - 6 <= nx <= ax + aw - 10) and (ay - 6 <= ny <= ay + ah - 10)
        if in_center or in_anchor:
            kids.append(n)
    kids.sort(key=lambda item: float(item.get("z") or 0))
    return kids


def list_agent_projects(db_path: Path) -> dict:
    with closing(get_conn(db_path)) as conn:
        # Support both title and contest_name project schemas
        cols = {r[1] for r in conn.execute("PRAGMA table_info(projects)").fetchall()}
        title_col = "title" if "title" in cols else ("contest_name" if "contest_name" in cols else "contest_id")
        rows = conn.execute(
            f"SELECT contest_id, {title_col} AS title, updated_at, canvas_json FROM projects ORDER BY updated_at DESC"
        ).fetchall()
        items = []
        for r in rows:
            raw = r["canvas_json"] or ""
            artboards = 0
            nodes_cnt = 0
            boards_cnt = 0
            if raw:
                try:
                    c = json.loads(raw)
                    bs, _ = _normalize_boards(c)
                    boards_cnt = len(bs)
                    for b in bs:
                        ns = b.get("nodes") or []
                        nodes_cnt += len(ns)
                        artboards += sum(1 for n in ns if n.get("type") == "artboard")
                except Exception:
                    pass
            items.append({
                "contest_id": r["contest_id"],
                "title": r["title"] or r["contest_id"],
                "updated_at": r["updated_at"] or "",
                "boards": boards_cnt,
                "artboards": artboards,
                "nodes": nodes_cnt,
            })
        return {"projects": items, "count": len(items)}


def get_agent_summary(cid: str, board_id: str, db_path: Path) -> dict:
    cid = str(cid or "").strip()
    if not cid:
        raise ValueError("缺少项目 ID (cid)")
    with closing(get_conn(db_path)) as conn:
        row = conn.execute("SELECT canvas_json, updated_at FROM projects WHERE contest_id=?", (cid,)).fetchone()
        if row is None:
            raise ValueError(f"项目不存在: {cid}")
        raw = row["canvas_json"] or ""
        revision = _canvas_revision(raw)
        canvas = json.loads(raw) if raw else {"boards": [{"id": "b1", "name": "主画布", "nodes": [], "edges": []}], "activeBoardId": "b1"}
        boards, active_id = _normalize_boards(canvas)
        board = _pick_board(canvas, board_id)
        nodes = board.get("nodes") or []
        artboards = []
        for idx, n in enumerate(n for n in nodes if n.get("type") == "artboard"):
            kids = _children_of_artboard(n, nodes)
            artboards.append({
                "index": idx,
                "id": n.get("id"),
                "title": n.get("title") or f"展板 {idx + 1}",
                "x": n.get("x", 0),
                "y": n.get("y", 0),
                "w": n.get("w", 960),
                "h": n.get("h", 540),
                "bgKey": n.get("bgKey") or "white",
                "specLabel": n.get("specLabel") or "",
                "child_ids": [k.get("id") for k in kids],
                "child_count": len(kids),
            })
        compact_nodes = []
        for n in nodes:
            entry = {
                "id": n.get("id"),
                "type": n.get("type"),
                "x": n.get("x", 0),
                "y": n.get("y", 0),
                "w": n.get("w"),
                "h": n.get("h"),
                "z": n.get("z", 1),
            }
            if n.get("title"):
                entry["title"] = str(n["title"])[:80]
            if n.get("text"):
                entry["text"] = str(n["text"])[:140]
            if n.get("img") or n.get("src"):
                entry["img"] = str(n.get("img") or n.get("src"))[:140]
            if n.get("modelUrl") or n.get("modelRel"):
                entry["model"] = str(n.get("modelRel") or n.get("modelUrl"))[:140]
            if n.get("color"):
                entry["color"] = n["color"]
            if n.get("fontSize"):
                entry["fontSize"] = n["fontSize"]
            compact_nodes.append(entry)
        return {
            "contest_id": cid,
            "revision": revision,
            "updated_at": row["updated_at"] or "",
            "active_board_id": active_id,
            "board_id": board.get("id"),
            "board_name": board.get("name") or "主画布",
            "all_boards": [{"id": b.get("id"), "name": b.get("name") or b.get("id"), "node_count": len(b.get("nodes") or [])} for b in boards],
            "artboards": artboards,
            "nodes": compact_nodes,
            "edge_count": len(board.get("edges") or []),
        }


def apply_agent_patch(body: dict, db_path: Path) -> dict:
    """
    Concurrency-safe atomic patch for multi-agent parallel workflows (e.g., 6 concurrent subagents).
    Uses SQLite BEGIN IMMEDIATE so concurrent edits serialize cleanly with ZERO 409 conflicts.
    """
    cid = str(body.get("contest_id") or body.get("cid") or "").strip()
    if not cid:
        raise ValueError("缺少项目 ID (contest_id / cid)")
    board_id = str(body.get("board_id") or "").strip()
    upsert_nodes = body.get("upsert_nodes") or []
    patch_nodes = body.get("patch_nodes") or []
    delete_ids = set(str(i) for i in (body.get("delete_ids") or []) if i)
    add_edges = body.get("add_edges") or []
    remove_edges = body.get("remove_edges") or []
    agent_name = str(body.get("agent_name") or "external-agent").strip()[:40]

    with closing(get_conn(db_path)) as conn, conn:
        conn.execute("BEGIN IMMEDIATE")
        row = conn.execute("SELECT canvas_json FROM projects WHERE contest_id=?", (cid,)).fetchone()
        if row is None:
            raise ValueError(f"项目不存在: {cid}")
        raw = row["canvas_json"] or ""
        canvas = json.loads(raw) if raw else {"version": 2, "activeBoardId": "b1", "boards": [{"id": "b1", "name": "主画布", "nodes": [], "edges": []}]}
        board = _pick_board(canvas, board_id)
        nodes: list[dict] = board.setdefault("nodes", [])
        edges: list[dict] = board.setdefault("edges", [])

        idx_by_id = {str(n.get("id")): i for i, n in enumerate(nodes) if n.get("id")}
        added, updated, deleted = [], [], []

        # 1. Upsert full nodes (create if missing, replace/merge if exists)
        for item in upsert_nodes:
            if not isinstance(item, dict):
                continue
            nid = str(item.get("id") or f"ag_{uuid4().hex[:8]}")
            item = {**item, "id": nid}
            if nid in idx_by_id:
                nodes[idx_by_id[nid]] = {**nodes[idx_by_id[nid]], **item}
                updated.append(nid)
            else:
                if "z" not in item:
                    item["z"] = max((float(n.get("z") or 0) for n in nodes), default=10) + 1
                idx_by_id[nid] = len(nodes)
                nodes.append(item)
                added.append(nid)

        # 2. Partial field patches on existing nodes
        for p in patch_nodes:
            if not isinstance(p, dict) or not p.get("id"):
                continue
            nid = str(p["id"])
            if nid in idx_by_id:
                nodes[idx_by_id[nid]].update({k: v for k, v in p.items() if k != "id"})
                if nid not in updated:
                    updated.append(nid)

        # 3. Deletions
        if delete_ids:
            kept = []
            for n in nodes:
                if str(n.get("id")) in delete_ids:
                    deleted.append(str(n.get("id")))
                else:
                    kept.append(n)
            board["nodes"] = kept
            edges[:] = [e for e in edges if str(e.get("from")) not in delete_ids and str(e.get("to")) not in delete_ids]

        # 4. Edges
        existing_edges = {(str(e.get("from")), str(e.get("to"))) for e in edges}
        for e in add_edges:
            if isinstance(e, dict) and e.get("from") and e.get("to"):
                key = (str(e["from"]), str(e["to"]))
                if key not in existing_edges:
                    edges.append({
                        "id": str(e.get("id") or f"e_{uuid4().hex[:8]}"),
                        "from": key[0],
                        "to": key[1],
                        "label": str(e.get("label") or ""),
                    })
                    existing_edges.add(key)
        if remove_edges:
            rem_set = {(str(e.get("from")), str(e.get("to"))) for e in remove_edges if isinstance(e, dict)}
            edges[:] = [e for e in edges if (str(e.get("from")), str(e.get("to"))) not in rem_set]

        snapshot = json.dumps(canvas, ensure_ascii=False, separators=(",", ":"))
        now_s = datetime.datetime.now().isoformat(sep=" ", timespec="seconds")
        conn.execute("UPDATE projects SET canvas_json=?, updated_at=? WHERE contest_id=?", (snapshot, now_s, cid))
        return {
            "contest_id": cid,
            "board_id": board.get("id"),
            "revision": _canvas_revision(snapshot),
            "agent": agent_name,
            "added": added,
            "updated": updated,
            "deleted": deleted,
            "total_nodes": len(board["nodes"]),
        }


def _render_artboard_pil(ab: dict, all_nodes: list[dict], scale: float = 2.0) -> tuple[Image.Image, list[dict]]:
    """
    Pure server-side HiDPI artboard renderer (zero browser required!).
    Also returns per-node RGBA layers for layered PSD export.
    """
    scale = max(1.0, min(4.0, float(scale or 2.0)))
    ax = float(ab.get("x") or 0)
    ay = float(ab.get("y") or 0)
    aw = max(100, int(round(float(ab.get("w") or 960))))
    ah = max(100, int(round(float(ab.get("h") or 540))))
    W = int(round(aw * scale))
    H = int(round(ah * scale))

    bg_key = str(ab.get("bgKey") or "white").lower()
    if ab.get("bgColor"):
        bg_rgb = _parse_hex_rgb(str(ab["bgColor"]), BG_PRESETS.get(bg_key, (255, 255, 255)))
    else:
        bg_rgb = BG_PRESETS.get(bg_key, (255, 255, 255))

    canvas_im = Image.new("RGBA", (W, H), (*bg_rgb, 255))
    psd_layers: list[dict] = []

    psd_layers.append({
        "name": f"Background ({ab.get('title') or 'Artboard'})"[:31],
        "image": canvas_im.copy(),
        "x": 0,
        "y": 0,
    })

    kids = _children_of_artboard(ab, all_nodes)
    for idx, n in enumerate(kids):
        ntype = str(n.get("type") or "")
        rx = int(round((float(n.get("x") or 0) - ax) * scale))
        ry = int(round((float(n.get("y") or 0) - ay) * scale))
        rw = max(16, int(round(float(n.get("w") or 260) * scale)))
        raw_h = float(n.get("h") or 0)

        if ntype in ("image", "art-slot"):
            im = _open_node_image(n)
            if im is None:
                # Render clean placeholder card if empty slot
                rh = int(round((raw_h if raw_h > 0 else float(n.get("w") or 260) * 0.65) * scale))
                layer = Image.new("RGBA", (rw, rh), (0, 0, 0, 0))
                d = ImageDraw.Draw(layer)
                d.rounded_rectangle([0, 0, rw - 1, rh - 1], radius=int(10 * scale), fill=(241, 245, 249, 220), outline=(148, 163, 184, 200), width=max(1, int(scale)))
                lbl = str(n.get("title") or n.get("label") or "图片位")
                fnt = _load_font(int(14 * scale))
                bb = d.textbbox((0, 0), lbl, font=fnt)
                d.text(((rw - (bb[2] - bb[0])) // 2, (rh - (bb[3] - bb[1])) // 2), lbl, fill=(100, 116, 139, 255), font=fnt)
            else:
                if raw_h > 0:
                    rh = max(16, int(round(raw_h * scale)))
                    fitted = ImageOps.fit(im, (rw, rh), method=Image.Resampling.LANCZOS)
                else:
                    rh = max(16, int(round(rw * im.height / max(1, im.width))))
                    fitted = im.resize((rw, rh), Image.Resampling.LANCZOS)
                layer = Image.new("RGBA", (rw, rh), (0, 0, 0, 0))
                mask = _rounded_mask(rw, rh, int(10 * scale))
                layer.paste(fitted, (0, 0), mask)
            canvas_im.alpha_composite(layer, (rx, ry))
            psd_layers.append({
                "name": str(n.get("title") or f"Image_{idx+1}")[:31],
                "image": layer.copy(),
                "x": rx,
                "y": ry,
            })

        elif ntype in ("heading", "text", "label"):
            txt = str(n.get("text") or n.get("title") or "").strip()
            if not txt:
                continue
            fs = float(n.get("fontSize") or 22) * scale
            fw = str(n.get("fontWeight") or "600")
            is_bold = fw in ("bold", "700", "800", "900") or (fw.isdigit() and int(fw) >= 650)
            lh = float(n.get("lineHeight") or 1.35)
            col = _parse_hex_rgb(str(n.get("color") or "#181E2C"))
            fnt = _load_font(int(round(fs)), bold=is_bold)
            probe = ImageDraw.Draw(Image.new("RGBA", (10, 10)))
            lines = _wrap_text(probe, txt, fnt, rw)
            step = max(int(round(fs * lh)), int(round(fs + 4)))
            lh_total = max(step * len(lines) + int(12 * scale), int(24 * scale))
            layer = Image.new("RGBA", (rw + int(16 * scale), lh_total), (0, 0, 0, 0))
            d = ImageDraw.Draw(layer)
            cy = 0
            for ln in lines:
                d.text((0, cy), ln, fill=(*col, 255), font=fnt)
                cy += step
            canvas_im.alpha_composite(layer, (rx, ry))
            psd_layers.append({
                "name": txt.replace("\n", " ")[:31],
                "image": layer.copy(),
                "x": rx,
                "y": ry,
            })

        elif ntype == "palette":
            colors = n.get("colors") if isinstance(n.get("colors"), list) else []
            rh = max(int(120 * scale), int(round(raw_h * scale)) if raw_h > 0 else int(145 * scale))
            layer = Image.new("RGBA", (rw, rh), (0, 0, 0, 0))
            d = ImageDraw.Draw(layer)
            d.rounded_rectangle([0, 0, rw - 1, rh - 1], radius=int(12 * scale), fill=(255, 255, 255, 240), outline=(226, 232, 240, 255), width=max(1, int(scale)))
            pad = int(14 * scale)
            title = str(n.get("title") or "配色方案")
            d.text((pad, pad), title, fill=(15, 23, 42, 255), font=_load_font(int(13 * scale), bold=True))
            if colors:
                sw_y = int(42 * scale)
                sw_h = max(int(48 * scale), rh - int(74 * scale))
                gap = int(8 * scale)
                sw_w = max(12, (rw - pad * 2 - gap * (len(colors) - 1)) // len(colors))
                for ci, hx in enumerate(colors[:8]):
                    sx = pad + ci * (sw_w + gap)
                    d.rounded_rectangle([sx, sw_y, sx + sw_w, sw_y + sw_h], radius=int(6 * scale), fill=(*_parse_hex_rgb(hx), 255))
                    d.text((sx, sw_y + sw_h + int(4 * scale)), str(hx).upper(), fill=(71, 85, 105, 255), font=_load_font(int(10 * scale)))
            canvas_im.alpha_composite(layer, (rx, ry))

        elif ntype in ("note", "markdown"):
            rh = max(int(140 * scale), int(round(raw_h * scale)) if raw_h > 0 else int(210 * scale))
            layer = Image.new("RGBA", (rw, rh), (0, 0, 0, 0))
            d = ImageDraw.Draw(layer)
            accent = _parse_hex_rgb(str(n.get("color") or "#4F46E5"))
            d.rounded_rectangle([0, 0, rw - 1, rh - 1], radius=int(12 * scale), fill=(255, 255, 255, 242), outline=(*accent, 140), width=max(1, int(scale)))
            pad = int(14 * scale)
            title = str(n.get("title") or "")
            cy = pad
            if title:
                d.text((pad, cy), title, fill=(15, 23, 42, 255), font=_load_font(int(14 * scale), bold=True))
                cy += int(24 * scale)
            body_fnt = _load_font(int(12 * scale))
            for ln in _wrap_text(d, str(n.get("text") or ""), body_fnt, rw - pad * 2):
                if cy + int(16 * scale) > rh - pad:
                    break
                d.text((pad, cy), ln, fill=(51, 65, 85, 255), font=body_fnt)
                cy += int(18 * scale)
            canvas_im.alpha_composite(layer, (rx, ry))

        elif ntype == "svg" and n.get("svg"):
            try:
                import fitz
                doc = fitz.open(stream=str(n["svg"]).encode("utf-8"), filetype="svg")
                page = doc[0]
                mat = fitz.Matrix(rw / max(1.0, page.rect.width), (raw_h * scale / max(1.0, page.rect.height)) if raw_h > 0 else (rw / max(1.0, page.rect.width)))
                pix = page.get_pixmap(matrix=mat, alpha=True)
                svg_im = Image.frombytes("RGBA", (pix.width, pix.height), pix.samples)
                canvas_im.alpha_composite(svg_im, (rx, ry))
                doc.close()
            except Exception:
                pass

    return canvas_im, psd_layers


def export_artboards_headless(body: dict, db_path: Path, exports_temp_dir: Path) -> dict:
    """
    1-call server-side artboard export (PNG / JPG / PDF / PPTX / PSD / DOCX).
    Reads existing artboard straight from SQLite — ZERO layout modification, ZERO browser clicks!
    """
    cid = str(body.get("contest_id") or body.get("cid") or "").strip()
    if not cid:
        raise ValueError("缺少项目 ID (contest_id / cid)")
    board_id = str(body.get("board_id") or "").strip()
    fmt = str(body.get("format") or "png").strip().lower()
    scale = float(body.get("scale") or 2.0)
    dpi = int(body.get("dpi") or 300)
    max_mb = float(body.get("max_mb") or 0)
    export_all = bool(body.get("all"))
    ab_id = str(body.get("artboard_id") or "").strip()
    ab_idx = body.get("artboard_index")

    with closing(get_conn(db_path)) as conn:
        row = conn.execute("SELECT canvas_json FROM projects WHERE contest_id=?", (cid,)).fetchone()
        if row is None:
            raise ValueError(f"项目不存在: {cid}")
        canvas = json.loads(row["canvas_json"] or "{}")

    board = _pick_board(canvas, board_id)
    nodes = board.get("nodes") or []
    artboards = [n for n in nodes if n.get("type") == "artboard"]
    if not artboards:
        raise ValueError("当前画布中还没有展板（type='artboard'），请先创建或检查 board_id")

    if export_all or fmt in ("pptx", "docx") and ab_id == "" and ab_idx is None:
        targets = artboards
    elif ab_id:
        targets = [a for a in artboards if str(a.get("id")) == ab_id]
        if not targets:
            raise ValueError(f"找不到指定展板 ID: {ab_id}")
    else:
        idx = int(ab_idx or 0)
        if not (0 <= idx < len(artboards)):
            raise ValueError(f"展板索引越界: {idx}（共有 {len(artboards)} 个展板）")
        targets = [artboards[idx]]

    exports_temp_dir.mkdir(parents=True, exist_ok=True)
    ts = datetime.datetime.now().strftime("%Y%m%d_%H%M%S")
    base_name = sanitize_filename(
        str(body.get("name") or (targets[0].get("title") if len(targets) == 1 else f"{cid}_全套展板")),
        80,
    )

    rendered_pages = []
    first_im = None
    first_layers = []
    for t_ab in targets:
        im, layers = _render_artboard_pil(t_ab, nodes, scale=scale)
        if first_im is None:
            first_im = im
            first_layers = layers
        buf = io.BytesIO()
        im.save(buf, format="PNG")
        rendered_pages.append({
            "id": t_ab.get("id"),
            "name": t_ab.get("title") or "展板",
            "width": im.width,
            "height": im.height,
            "data_url": "data:image/png;base64," + base64.b64encode(buf.getvalue()).decode("ascii"),
            "_im": im,
        })

    if fmt == "pptx":
        out = exports_temp_dir / f"{base_name}_{ts}.pptx"
        studio_converters.export_board_pptx(
            [{"name": p["name"], "data_url": p["data_url"]} for p in rendered_pages],
            base_name,
            out,
        )
    elif fmt == "docx":
        out = exports_temp_dir / f"{base_name}_{ts}.docx"
        studio_converters.export_brief_docx(
            base_name,
            None,
            str(body.get("design_statement") or ""),
            body.get("sections") or [],
            [{"name": p["name"], "data_url": p["data_url"]} for p in rendered_pages],
            out,
        )
    elif fmt == "psd":
        out = exports_temp_dir / f"{base_name}_{ts}.psd"
        studio_converters.export_layered_psd(first_im.width, first_im.height, first_layers, out)
    elif fmt == "pdf":
        out = exports_temp_dir / f"{base_name}_{ts}.pdf"
        rgb_pages = [p["_im"].convert("RGB") for p in rendered_pages]
        rgb_pages[0].save(out, format="PDF", resolution=float(dpi), save_all=True, append_images=rgb_pages[1:])
    else:
        ext = "jpg" if fmt in ("jpg", "jpeg", "cmyk_jpg") else "png"
        out = exports_temp_dir / f"{base_name}_{ts}.{ext}"
        tmp = exports_temp_dir / f"ag_exp_{uuid4().hex[:6]}.png"
        first_im.save(tmp, format="PNG")
        try:
            studio_converters.convert_raster_image(tmp, fmt, out, dpi=dpi, max_mb=max_mb)
        finally:
            tmp.unlink(missing_ok=True)

    saved_abs = str(out.resolve())
    saved_rel = ""
    try:
        proj = project_materials.find_project(cid, db_path)
        dest = proj / "04_成品展示与Mockup" / out.name
        dest.parent.mkdir(parents=True, exist_ok=True)
        copyfile(out, dest)
        saved_abs = str(dest.resolve())
        saved_rel = dest.resolve().relative_to(BASE_DIR.resolve()).as_posix()
    except Exception:
        pass

    return {
        "contest_id": cid,
        "format": fmt,
        "exported_boards": [{"id": p["id"], "name": p["name"], "width": p["width"], "height": p["height"]} for p in rendered_pages],
        "filename": out.name,
        "size_kb": round(out.stat().st_size / 1024, 1),
        "saved_path": saved_abs,
        "saved_rel": saved_rel,
        "download_url": "/api/exports/" + quote(out.name),
    }
