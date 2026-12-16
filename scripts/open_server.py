# -*- coding: utf-8 -*-
"""
OpenCanvas Studio · Clean Open-Source Local Web Server.
- Canva-style Project / Folder / Asset Management Hub at `/`
- Infinite Design Canvas (2D / Vector SVG / 720° 3D / Packaging Dieline / AI Creative Team / Universal Converter) at `/studio/`
- 100% Local-First, Cross-Platform (Windows + macOS Apple Silicon M4), Zero Cloud Lock-in.
"""
from __future__ import annotations

import base64
import datetime
import hashlib
import io
import json
import mimetypes
import os
import platform
import re
import socket
import subprocess
import sys
import webbrowser
from contextlib import closing
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from shutil import copyfile
from urllib.parse import parse_qs, quote, unquote, urlparse
from uuid import uuid4

try:
    import winreg
except Exception:
    winreg = None

from PIL import Image, ImageOps

import canvas_agent_api
import canvas_workflow
import open_db
import project_materials
import studio_ai_team
import studio_ai_tools
import studio_assets
import studio_converters
import studio_engines
import studio_filebox
from open_db import (
    BASE_DIR,
    DB_PATH,
    INSP_IMG_DIR,
    WORKSPACE_DIR,
    ensure_open_schema,
    get_conn,
    sanitize_filename,
)

SCRIPTS_DIR = Path(__file__).resolve().parent
HUB_HTML_PATH = SCRIPTS_DIR / "open_hub.html"
STUDIO_HTML_PATH = SCRIPTS_DIR / "jimeng_canvas.html"
EXPORTS_TEMP_DIR = SCRIPTS_DIR / "exports_temp"
DEFAULT_PORT = 18766

# Auto-wire portable bundled small models when present
for _env_key, _sub in (("U2NET_HOME", "bundled_models/u2net"), ("OLLAMA_MODELS", "bundled_models/ollama")):
    _p = BASE_DIR / _sub
    if _p.exists():
        os.environ.setdefault(_env_key, str(_p))

_FONT_CACHE = None

# Clean open-edition & commercial-theme patch injected into jimeng_canvas.html
OPEN_CANVAS_INJECT = """
<link rel="icon" type="image/png" href="/assets/icon.png" />
<link rel="stylesheet" href="/studio/studio_commercial.css" />
<style id="open-edition-css">
  .top-left-pill .studio-excel { display: none !important; }
  [data-pane="production"], #dtab-production, .brief-btn-contest-only { display: none !important; }
</style>
<script>
(function(){
  const savedTheme = localStorage.getItem('opencanvas_theme') || 'light';
  document.documentElement.setAttribute('data-theme', savedTheme);
  const applyOpenStudioPolish = () => {
    const back = document.querySelector('.top-left-pill .studio-back');
    if (back) { back.textContent = '← 我的项目'; back.href = '/'; back.title = '返回 OpenCanvas 项目主页'; }
    document.querySelectorAll('.top-left-pill *').forEach(el => {
      if (el.childElementCount === 0 && el.textContent.includes('即梦')) {
        el.textContent = '✦ OpenCanvas';
      }
    });
    document.title = 'OpenCanvas Studio · 无限设计画布';
    // Rename contest label -> 项目 in open-source rail (after studio_workspace.js mounts)
    document.querySelectorAll('button').forEach(btn => {
      if (btn.title && btn.title.includes('赛题')) btn.title = btn.title.replace(/赛题/g, '项目');
      for (const node of btn.childNodes) {
        if (node.nodeType === 3 && node.textContent.trim() === '赛题') node.textContent = '项目';
      }
      btn.querySelectorAll('span, small, div, b').forEach(el => {
        if (el.childElementCount === 0 && el.textContent.trim() === '赛题') el.textContent = '项目';
      });
    });
    // Add commercial Light/Dark Pro Studio theme toggle to top-right pill
    const tr = document.querySelector('.top-right-pill');
    if (tr && !document.getElementById('oc-studio-theme-btn')) {
      const btn = document.createElement('button');
      btn.id = 'oc-studio-theme-btn';
      btn.className = 'pill-btn oc-theme-btn';
      btn.style.cssText = 'display:inline-flex !important;align-items:center;justify-content:center;width:30px;height:30px;padding:0;';
      btn.title = '切换浅色 / 深色专业工作台';
      const syncIcon = () => {
        const dark = document.documentElement.getAttribute('data-theme') === 'dark';
        btn.innerHTML = dark
          ? '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>'
          : '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>';
      };
      syncIcon();
      btn.onclick = () => {
        const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
        document.documentElement.setAttribute('data-theme', next);
        localStorage.setItem('opencanvas_theme', next);
        syncIcon();
      };
      tr.insertBefore(btn, tr.lastElementChild || null);
    }
  };
  window.addEventListener('DOMContentLoaded', () => {
    applyOpenStudioPolish();
    setTimeout(applyOpenStudioPolish, 350);
    setTimeout(applyOpenStudioPolish, 1100);
  });
  // Direct programmatic bridge for external AI agents (zero DOM button-hunting)
  window.OpenCanvasAgent = {
    async projects() {
      return (await fetch('/api/agent/projects')).json();
    },
    async summary(cid) {
      const id = cid || new URLSearchParams(location.search).get('cid') || '';
      return (await fetch('/api/agent/summary?cid=' + encodeURIComponent(id))).json();
    },
    async exportBoard(opts = {}) {
      const cid = opts.cid || new URLSearchParams(location.search).get('cid') || '';
      return (await fetch('/api/agent/export-board', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cid, format: 'png', scale: 2, ...opts })
      })).json();
    },
    async patch(opts = {}) {
      const cid = opts.cid || new URLSearchParams(location.search).get('cid') || '';
      const res = await (await fetch('/api/agent/patch', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cid, ...opts })
      })).json();
      if (res.ok && opts.reload !== false) location.reload();
      return res;
    },
    reload() { location.reload(); }
  };
})();
</script>
"""


def _get_font_dirs() -> list[Path]:
    dirs = []
    win_fonts = Path(os.environ.get("WINDIR", r"C:\Windows")) / "Fonts"
    if win_fonts.exists():
        dirs.append(win_fonts)
    local_app = os.environ.get("LOCALAPPDATA", "")
    if local_app:
        u_fonts = Path(local_app) / "Microsoft" / "Windows" / "Fonts"
        if u_fonts.exists():
            dirs.append(u_fonts)
    for mac_dir in (
        Path.home() / "Library" / "Fonts",
        Path("/Library/Fonts"),
        Path("/System/Library/Fonts"),
        Path("/System/Library/Fonts/Supplemental"),
        BASE_DIR / "bundled_models" / "fonts",
    ):
        if mac_dir.exists():
            dirs.append(mac_dir)
    return dirs


def _resolve_font_file(filename: str) -> Path | None:
    if not filename or "/" in filename or "\\" in filename or ".." in filename:
        return None
    for d in _get_font_dirs():
        p = (d / filename).resolve()
        try:
            p.relative_to(d.resolve())
        except ValueError:
            continue
        if p.exists() and p.is_file() and p.suffix.lower() in (".ttf", ".otf"):
            return p
    return None


def scan_local_fonts() -> list[dict]:
    global _FONT_CACHE
    if _FONT_CACHE is not None:
        return _FONT_CACHE
    curated = [
        {"id": "sys_yahei", "label": "系统现代黑体 (无衬线)", "css_family": '"PingFang SC", "Microsoft YaHei", sans-serif', "filename": "", "category": "中文设计", "is_cjk": True},
        {"id": "sys_song", "label": "出版宋体 (典雅人文)", "css_family": '"Songti SC", "STSong", "SimSun", serif', "filename": "", "category": "中文设计", "is_cjk": True},
        {"id": "sys_kai", "label": "国风楷体 (书法题字)", "css_family": '"Kaiti SC", "STKaiti", "KaiTi", serif', "filename": "", "category": "中文设计", "is_cjk": True},
        {"id": "sys_impact", "label": "Impact (超粗海报冲击)", "css_family": '"Impact", "Arial Black", sans-serif', "filename": "", "category": "英文设计", "is_cjk": False},
        {"id": "sys_georgia", "label": "Georgia (优雅杂志衬线)", "css_family": '"Georgia", serif', "filename": "", "category": "英文设计", "is_cjk": False},
    ]
    found, seen = [], set()
    cjk_hints = ("song", "hei", "kai", "fang", "yuan", "ming", "han", "sc", "cn", "pingfang", "yahei", "sim", "source", "noto", "alibaba", "zcool", "lxgw")
    skip_hints = ("emoji", "symbol", "wingding", "webding", "marlett")
    for d in _get_font_dirs():
        try:
            for p in d.iterdir():
                if not p.is_file() or p.suffix.lower() not in (".ttf", ".otf"):
                    continue
                low = p.name.lower()
                if low in seen or any(sk in low for sk in skip_hints):
                    continue
                seen.add(low)
                lbl = p.stem.replace("_", " ").replace("-", " ")[:34]
                is_cjk = bool(re.search(r"[\u4e00-\u9fff]", lbl)) or any(h in low for h in cjk_hints)
                fid = "wf_" + hashlib.md5(low.encode()).hexdigest()[:10]
                found.append({
                    "id": fid, "label": lbl, "css_family": f'"{fid}"', "filename": p.name,
                    "category": "本机中文字体" if is_cjk else "本机英文字体", "is_cjk": is_cjk,
                })
        except Exception:
            pass
    found.sort(key=lambda x: (0 if x["is_cjk"] else 1, x["label"].lower()))
    _FONT_CACHE = curated + found[:280]
    return _FONT_CACHE


def _open_local_path(rel_path: str) -> dict:
    target = (BASE_DIR / rel_path.lstrip("/\\")).resolve()
    if not target.is_relative_to(BASE_DIR.resolve()) or not target.exists():
        raise ValueError("目标目录不存在")
    sys_name = platform.system()
    if sys_name == "Windows":
        os.startfile(str(target))
    elif sys_name == "Darwin":
        subprocess.Popen(["open", str(target)])
    else:
        subprocess.Popen(["xdg-open", str(target)])
    return {"opened": str(target)}


def _upload_local_image(body: dict) -> dict:
    fname = sanitize_filename(str(body.get("filename") or f"img_{uuid4().hex[:6]}.png"), 80)
    data_url = str(body.get("data_url") or "")
    if "," not in data_url:
        raise ValueError("缺少图片数据")
    raw = base64.b64decode(data_url.split(",", 1)[1])
    INSP_IMG_DIR.mkdir(parents=True, exist_ok=True)
    ext = Path(fname).suffix.lower()
    if ext not in (".png", ".jpg", ".jpeg", ".webp", ".gif"):
        ext = ".png"
    out = INSP_IMG_DIR / f"{Path(fname).stem}_{uuid4().hex[:6]}{ext}"
    out.write_bytes(raw)
    w = h = 0
    try:
        with Image.open(out) as im:
            w, h = im.size
    except Exception:
        pass
    rel = out.resolve().relative_to(BASE_DIR.resolve()).as_posix()
    rec = open_db.save_local_asset_record({
        "title": Path(fname).stem,
        "local_image": rel,
        "web_thumb": rel,
        "group_tag": str(body.get("group_tag") or "画布素材"),
        "width": w, "height": h,
        "sha256": hashlib.sha256(raw).hexdigest()[:16],
    })
    return {"image": rec, "state": open_db.get_studio_state()}


def _handle_canvas_export(body: dict) -> dict:
    fmt = str(body.get("format") or "png").lower()
    cid = str(body.get("contest_id") or "").strip()
    pages = body.get("pages") or []
    base_name = sanitize_filename(str(body.get("name") or "OpenCanvas_Export"), 80)
    EXPORTS_TEMP_DIR.mkdir(parents=True, exist_ok=True)
    ts = datetime.datetime.now().strftime("%H%M%S")

    if fmt == "pptx":
        out = EXPORTS_TEMP_DIR / f"{base_name}_{ts}.pptx"
        studio_converters.export_board_pptx(pages, base_name, out)
    elif fmt == "docx":
        out = EXPORTS_TEMP_DIR / f"{base_name}_{ts}.docx"
        studio_converters.export_brief_docx(base_name, None, str(body.get("design_statement") or ""), body.get("sections") or [], pages, out)
    elif fmt == "psd":
        out = EXPORTS_TEMP_DIR / f"{base_name}_{ts}.psd"
        w = int(body.get("width") or 1920)
        h = int(body.get("height") or 1080)
        layers = body.get("layers") or []
        if not layers and pages and pages[0].get("data_url"):
            layers = [{"name": pages[0].get("name") or "Artboard", "data_url": pages[0]["data_url"], "x": 0, "y": 0}]
        studio_converters.export_layered_psd(w, h, layers, out)
    elif fmt == "svg" and body.get("svg"):
        out = EXPORTS_TEMP_DIR / f"{base_name}_{ts}.svg"
        out.write_text(str(body["svg"]), encoding="utf-8")
    elif fmt == "pdf":
        out = EXPORTS_TEMP_DIR / f"{base_name}_{ts}.pdf"
        imgs = []
        for p in pages:
            du = p.get("data_url") or ""
            if "," in du:
                im = Image.open(io.BytesIO(base64.b64decode(du.split(",", 1)[1]))).convert("RGB")
                imgs.append(im)
        if not imgs:
            raise ValueError("缺少可导出的画板图像")
        imgs[0].save(out, format="PDF", resolution=float(body.get("dpi") or 300), save_all=True, append_images=imgs[1:])
    else:
        if not pages or "," not in (pages[0].get("data_url") or ""):
            raise ValueError("缺少可导出的图像数据")
        im = Image.open(io.BytesIO(base64.b64decode(pages[0]["data_url"].split(",", 1)[1])))
        ext = "jpg" if fmt in ("jpg", "jpeg", "cmyk_jpg") else "png"
        out = EXPORTS_TEMP_DIR / f"{base_name}_{ts}.{ext}"
        tmp = EXPORTS_TEMP_DIR / f"exp_{uuid4().hex[:6]}.png"
        im.save(tmp, format="PNG")
        try:
            studio_converters.convert_raster_image(tmp, fmt, out, dpi=int(body.get("dpi") or 300), max_mb=float(body.get("max_mb") or 0))
        finally:
            tmp.unlink(missing_ok=True)

    saved_rel = ""
    if cid:
        try:
            proj = project_materials.find_project(cid, DB_PATH)
            dest = proj / "04_成品展示与Mockup" / out.name
            dest.parent.mkdir(parents=True, exist_ok=True)
            copyfile(out, dest)
            saved_rel = dest.resolve().relative_to(BASE_DIR.resolve()).as_posix()
        except Exception:
            pass
    return {"filename": out.name, "download_url": "/api/exports/" + quote(out.name), "saved_rel": saved_rel, "size_kb": round(out.stat().st_size / 1024, 1)}


STUDIO_STATIC_SCRIPTS = {
    "/studio/canvas_workflow.js": "canvas_workflow.js",
    "/studio/packaging_dieline.js": "packaging_dieline.js",
    "/studio/image_library.js": "image_library.js",
    "/studio/project_materials.js": "project_materials.js",
    "/studio/studio_editing.js": "studio_editing.js",
    "/studio/studio_filebox.js": "studio_filebox.js",
    "/studio/studio_reader.js": "studio_reader.js",
    "/studio/studio_mockup3d.js": "studio_mockup3d.js",
    "/studio/mockup3d-engine.js": "vendor/mockup3d-engine.js",
    "/studio/studio_design.js": "studio_design.js",
    "/studio/studio_storyboards.js": "studio_storyboards.js",
    "/studio/studio_production.js": "studio_production.js",
    "/studio/studio_workspace.js": "studio_workspace.js",
    "/studio/studio_workspace.css": "studio_workspace.css",
    "/studio/studio_3d_viewer.js": "studio_3d_viewer.js",
    "/studio/studio_pro_suite.js": "studio_pro_suite.js",
    "/studio/studio_ai_team.js": "studio_ai_team.js",
    "/studio/studio_commercial.css": "studio_commercial.css",
}


class OpenCanvasHandler(BaseHTTPRequestHandler):
    def log_message(self, fmt, *args):
        pass

    def _is_local_client(self) -> bool:
        ip = (self.client_address[0] or "").strip()
        return ip in ("127.0.0.1", "::1", "::ffff:127.0.0.1", "localhost")

    def _require_local(self):
        if not self._is_local_client():
            raise ValueError("该本机操作仅允许在本机端执行，局域网设备不可触发")

    def _send_json(self, obj: dict, code: int = 200):
        data = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        try:
            self.wfile.write(data)
        except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError):
            pass

    def _send_bytes(self, data: bytes, ctype: str, cache: str = "no-cache", download: str = ""):
        self.send_response(200)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", cache)
        if download:
            self.send_header("Content-Disposition", "attachment; filename*=UTF-8''" + quote(download))
        self.end_headers()
        try:
            self.wfile.write(data)
        except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError):
            pass

    def _read_json(self, max_bytes: int = 210_000_000) -> dict:
        length = int(self.headers.get("Content-Length", "0") or 0)
        if length <= 0:
            return {}
        if length > max_bytes:
            raise ValueError("请求体超过限制")
        return json.loads(self.rfile.read(length).decode("utf-8"))

    def do_GET(self):
        parsed = urlparse(self.path)
        path = parsed.path
        query = parse_qs(parsed.query)
        try:
            if path in ("/", "/index.html"):
                self._send_bytes(HUB_HTML_PATH.read_bytes(), "text/html; charset=utf-8", "no-store")
                return
            if path in ("/studio", "/studio/"):
                raw_html = STUDIO_HTML_PATH.read_text(encoding="utf-8")
                patched = raw_html.replace("</body>", OPEN_CANVAS_INJECT + "\n</body>")
                self._send_bytes(patched.encode("utf-8"), "text/html; charset=utf-8", "no-store")
                return
            if path.startswith("/assets/"):
                fn = unquote(path[len("/assets/"):]).strip("/\\")
                fp = (BASE_DIR / "assets" / fn).resolve()
                if not fp.is_relative_to((BASE_DIR / "assets").resolve()) or not fp.is_file():
                    self.send_error(404)
                    return
                ctype, _ = mimetypes.guess_type(str(fp))
                self._send_bytes(fp.read_bytes(), ctype or "application/octet-stream", "public, max-age=3600")
                return
            if path in STUDIO_STATIC_SCRIPTS:
                fp = SCRIPTS_DIR / STUDIO_STATIC_SCRIPTS[path]
                ctype = "text/css; charset=utf-8" if path.endswith(".css") else "text/javascript; charset=utf-8"
                self._send_bytes(fp.read_bytes(), ctype, "no-cache")
                return
            if path == "/api/open/workspace":
                self._send_json({"ok": True, **open_db.list_open_workspace(DB_PATH)})
                return
            if path == "/api/open/project-files":
                pid = (query.get("id") or [""])[0]
                self._send_json({"ok": True, **open_db.list_project_files(pid, DB_PATH)})
                return
            if path == "/api/state":
                cid = (query.get("cid") or [""])[0]
                inc = (query.get("include_canvas") or ["1"])[0] != "0"
                self._send_json(open_db.get_studio_state(cid, inc, DB_PATH))
                return
            if path == "/api/studio/engines":
                self._send_json({"ok": True, **studio_engines.engines_status(DB_PATH)})
                return
            if path == "/api/studio/file-updates":
                since = float((query.get("since") or ["0"])[0] or 0)
                self._send_json({"ok": True, "now": datetime.datetime.now().timestamp(), "changes": studio_converters.get_recent_file_changes(since)})
                return
            if path == "/api/project/canvas":
                self._send_json({"ok": True, **studio_assets.canvas_api("GET", {}, query, DB_PATH)})
                return
            if path == "/api/agent/projects":
                self._send_json({"ok": True, **canvas_agent_api.list_agent_projects(DB_PATH)})
                return
            if path == "/api/agent/summary":
                cid = (query.get("cid") or [""])[0]
                bid = (query.get("board_id") or [""])[0]
                self._send_json({"ok": True, **canvas_agent_api.get_agent_summary(cid, bid, DB_PATH)})
                return
            if path == "/api/project/canvas-versions":
                self._send_json({"ok": True, **studio_assets.canvas_versions_api("GET", {}, query, DB_PATH)})
                return
            if path == "/api/project/filebox":
                res = studio_filebox.fetch_asset(query, DB_PATH)
                if isinstance(res, dict):
                    self._send_json({"ok": True, **res})
                else:
                    asset, ctype, dl = res
                    self._send_bytes(Path(asset).read_bytes(), ctype, "private, max-age=3600", dl or "")
                return
            if path == "/api/project/materials":
                self._send_json({"ok": True, **project_materials.list_materials(query, DB_PATH)})
                return
            if path == "/api/project/finals":
                self._send_json({"ok": True, "files": []})
                return
            if path == "/api/project/tasks":
                self._send_json({"ok": True, "tasks": []})
                return
            if path in ("/api/accounts", "/api/submissions/track"):
                self._send_json({"ok": True, "accounts": [], "submissions": []})
                return
            if path == "/api/images/sync_state":
                self._send_json({"ok": True, "pending": 0, "synced": True, "open_edition": True})
                return
            if path == "/api/fonts/list":
                self._send_json({"ok": True, "fonts": scan_local_fonts()})
                return
            if path == "/api/fonts/file":
                fn = (query.get("name") or [""])[0]
                fp = _resolve_font_file(fn)
                if not fp:
                    self.send_error(404)
                    return
                ctype = "font/otf" if fp.suffix.lower() == ".otf" else "font/ttf"
                self._send_bytes(fp.read_bytes(), ctype, "max-age=86400")
                return
            if path.startswith("/api/exports/"):
                fn = unquote(path[len("/api/exports/"):]).strip("/\\")
                fp = (EXPORTS_TEMP_DIR / fn).resolve()
                if not fp.is_relative_to(EXPORTS_TEMP_DIR.resolve()) or not fp.is_file():
                    self.send_error(404)
                    return
                ctype, _ = mimetypes.guess_type(str(fp))
                self._send_bytes(fp.read_bytes(), ctype or "application/octet-stream", "no-store", fn)
                return
            if path == "/api/media/thumb":
                rel = (query.get("path") or [""])[0].lstrip("/\\")
                fp = (BASE_DIR / rel).resolve()
                if not fp.is_relative_to(BASE_DIR.resolve()) or not fp.is_file():
                    self.send_error(404)
                    return
                with Image.open(fp) as im:
                    im = ImageOps.exif_transpose(im)
                    im.thumbnail((480, 480))
                    buf = io.BytesIO()
                    im.save(buf, format="WEBP", quality=82)
                self._send_bytes(buf.getvalue(), "image/webp", "private, max-age=3600")
                return
            if path.startswith("/media/"):
                rel = unquote(path[len("/media/"):]).lstrip("/\\")
                fp = (BASE_DIR / rel).resolve()
                ext = fp.suffix.lower()
                if not fp.is_relative_to(BASE_DIR.resolve()) or not fp.is_file():
                    self.send_error(404)
                    return
                if ext not in (".jpg", ".jpeg", ".png", ".webp", ".avif", ".gif", ".bmp", ".tif", ".tiff", ".ico", ".svg", ".glb", ".gltf", ".obj", ".stl", ".ply"):
                    self.send_error(404)
                    return
                ctype, _ = mimetypes.guess_type(str(fp))
                if ext == ".glb":
                    ctype = "model/gltf-binary"
                elif ext == ".gltf":
                    ctype = "model/gltf+json"
                self._send_bytes(fp.read_bytes(), ctype or "application/octet-stream", "max-age=3600")
                return
            self.send_error(404)
        except Exception as e:
            self._send_json({"ok": False, "error": str(e)}, 400)

    def do_POST(self):
        parsed = urlparse(self.path)
        path = parsed.path
        query = parse_qs(parsed.query)
        try:
            # Raw binary streaming endpoints (up to 200 MB, zero Base64 overhead)
            if path == "/api/project/filebox" and self.headers.get_content_type() == "application/octet-stream":
                res = studio_filebox.upload(self.rfile, int(self.headers.get("Content-Length", "0")), query, DB_PATH)
                self._send_json({"ok": True, **res})
                return
            if path == "/api/studio/upload-3d" and self.headers.get_content_type() == "application/octet-stream":
                cid = (query.get("cid") or [""])[0].strip()
                fname = sanitize_filename((query.get("name") or ["model.glb"])[0], 100)
                length = int(self.headers.get("Content-Length", "0") or 0)
                if not 0 < length <= 210_000_000:
                    raise ValueError("3D 模型需小于 200 MB")
                proj = project_materials.find_project(cid, DB_PATH)
                m_dir = proj / "03_设计源文件_PSD_SVG_3D" / "3D模型"
                m_dir.mkdir(parents=True, exist_ok=True)
                src_p = m_dir / f"{Path(fname).stem}_{datetime.datetime.now().strftime('%H%M%S')}{Path(fname).suffix.lower() or '.glb'}"
                rem = length
                with src_p.open("wb") as f:
                    while rem > 0:
                        chunk = self.rfile.read(min(262144, rem))
                        if not chunk:
                            break
                        f.write(chunk)
                        rem -= len(chunk)
                out_glb = src_p.with_suffix(".glb")
                stats = studio_converters.convert_3d_to_glb(src_p, out_glb, DB_PATH)
                rel = out_glb.resolve().relative_to(BASE_DIR.resolve()).as_posix()
                self._send_json({"ok": True, "rel": rel, "url": "/media/" + rel, "name": out_glb.name, **stats})
                return
            if path == "/api/studio/convert" and self.headers.get_content_type() == "application/octet-stream":
                cid = (query.get("cid") or [""])[0].strip()
                target_fmt = (query.get("target_fmt") or ["png"])[0].strip().lower()
                fname = sanitize_filename((query.get("name") or ["file"])[0], 100)
                length = int(self.headers.get("Content-Length", "0") or 0)
                if not 0 < length <= 210_000_000:
                    raise ValueError("待转换文件需小于 200 MB")
                EXPORTS_TEMP_DIR.mkdir(parents=True, exist_ok=True)
                tmp_src = EXPORTS_TEMP_DIR / f"conv_{uuid4().hex[:8]}_{fname}"
                rem = length
                with tmp_src.open("wb") as f:
                    while rem > 0:
                        chunk = self.rfile.read(min(262144, rem))
                        if not chunk:
                            break
                        f.write(chunk)
                        rem -= len(chunk)
                out_ext = "jpg" if target_fmt == "cmyk_jpg" else ("tiff" if target_fmt == "cmyk_tiff" else target_fmt)
                out_name = f"{Path(fname).stem}_{datetime.datetime.now().strftime('%H%M%S')}.{out_ext}"
                out_p = EXPORTS_TEMP_DIR / out_name
                opts = {"dpi": int((query.get("dpi") or ["300"])[0] or 300), "max_mb": float((query.get("max_mb") or ["0"])[0] or 0), "text_to_path": (query.get("text_to_path") or ["0"])[0] == "1"}
                try:
                    info = studio_converters.convert_any_file(tmp_src, target_fmt, out_p, opts, DB_PATH)
                finally:
                    tmp_src.unlink(missing_ok=True)
                saved_rel = ""
                if cid and (query.get("save_to_project") or ["1"])[0] != "0":
                    try:
                        dest = project_materials.find_project(cid, DB_PATH) / "04_成品展示与Mockup" / out_name
                        dest.parent.mkdir(parents=True, exist_ok=True)
                        copyfile(out_p, dest)
                        saved_rel = dest.resolve().relative_to(BASE_DIR.resolve()).as_posix()
                    except Exception:
                        pass
                self._send_json({"ok": True, "filename": out_name, "download_url": "/api/exports/" + quote(out_name), "saved_rel": saved_rel, **info})
                return

            body = self._read_json()

            # Canva Hub endpoints
            if path == "/api/open/projects":
                self._send_json({"ok": True, **open_db.create_open_project(body.get("title", ""), body.get("template", "blank"), body.get("folder_id", ""), body.get("tags", ""), DB_PATH)})
                return
            if path == "/api/open/projects/update":
                self._send_json({"ok": True, **open_db.update_open_project(body, DB_PATH)})
                return
            if path == "/api/open/folders":
                self._send_json({"ok": True, **open_db.manage_open_folder(body, DB_PATH)})
                return
            if path == "/api/local/open":
                self._require_local()
                self._send_json({"ok": True, **_open_local_path(str(body.get("path") or ""))})
                return

            # Studio Core & Canvas endpoints
            if path == "/api/project/canvas":
                res = studio_assets.canvas_api("POST", body, query, DB_PATH)
                self._send_json(res if res.get("conflict") else {"ok": True, **res}, 409 if res.get("conflict") else 200)
                return
            if path == "/api/agent/patch":
                self._send_json({"ok": True, **canvas_agent_api.apply_agent_patch(body, DB_PATH)})
                return
            if path == "/api/agent/export-board":
                self._send_json({"ok": True, **canvas_agent_api.export_artboards_headless(body, DB_PATH, EXPORTS_TEMP_DIR)})
                return
            if path == "/api/project/filebox-ocr":
                self._send_json({"ok": True, **studio_filebox.recognize(body, DB_PATH)})
                return
            if path == "/api/project/canvas-versions":
                self._send_json({"ok": True, **studio_assets.canvas_versions_api("POST", body, query, DB_PATH)})
                return
            if path == "/api/inspiration/upload":
                self._send_json({"ok": True, **_upload_local_image(body)})
                return
            if path == "/api/canvas/export":
                self._send_json({"ok": True, **_handle_canvas_export(body)})
                return
            if path == "/api/canvas/psd":
                self._send_json({"ok": True, **studio_assets.import_psd(body, DB_PATH)})
                return
            if path == "/api/canvas/to_svg":
                self._send_json({"ok": True, **canvas_workflow.to_svg_api(body)})
                return
            if path == "/api/canvas/import_svg":
                self._send_json({"ok": True, **canvas_workflow.import_svg_api(body)})
                return
            if path == "/api/canvas/remove_bg":
                self._send_json({"ok": True, **studio_ai_tools.run_hq_cutout({"cid": body.get("cid") or "", "img": body.get("img") or "", "model": "u2net", "defringe": 1, "shadow": False}, DB_PATH)})
                return

            # Universal Converter JSON fallback (for canvas src_rel)
            if path == "/api/studio/convert":
                cid = str(body.get("cid") or "").strip()
                target_fmt = str(body.get("target_fmt") or "png").lower()
                fname = sanitize_filename(str(body.get("name") or "asset.png"), 100)
                src_rel = str(body.get("src_rel") or "").strip()
                EXPORTS_TEMP_DIR.mkdir(parents=True, exist_ok=True)
                tmp_src = None
                if src_rel:
                    raw_rel = src_rel[len("/media/"):] if src_rel.startswith("/media/") else src_rel
                    src_p = (BASE_DIR / raw_rel.split("?", 1)[0].lstrip("/")).resolve()
                    if not src_p.is_relative_to(BASE_DIR.resolve()) or not src_p.is_file():
                        raise ValueError("找不到待转换的源文件")
                else:
                    d64 = str(body.get("data") or "")
                    tmp_src = EXPORTS_TEMP_DIR / f"conv_{uuid4().hex[:8]}_{fname}"
                    tmp_src.write_bytes(base64.b64decode(d64.split(",", 1)[1] if "," in d64 else d64))
                    src_p = tmp_src
                out_ext = "jpg" if target_fmt == "cmyk_jpg" else ("tiff" if target_fmt == "cmyk_tiff" else target_fmt)
                out_name = f"{Path(fname).stem}_{datetime.datetime.now().strftime('%H%M%S')}.{out_ext}"
                out_p = EXPORTS_TEMP_DIR / out_name
                try:
                    info = studio_converters.convert_any_file(src_p, target_fmt, out_p, body.get("options") or {}, DB_PATH)
                finally:
                    if tmp_src:
                        tmp_src.unlink(missing_ok=True)
                saved_rel = ""
                if cid and body.get("save_to_project", True):
                    try:
                        dest = project_materials.find_project(cid, DB_PATH) / "04_成品展示与Mockup" / out_name
                        dest.parent.mkdir(parents=True, exist_ok=True)
                        copyfile(out_p, dest)
                        saved_rel = dest.resolve().relative_to(BASE_DIR.resolve()).as_posix()
                    except Exception:
                        pass
                self._send_json({"ok": True, "filename": out_name, "download_url": "/api/exports/" + quote(out_name), "saved_rel": saved_rel, **info})
                return

            # Engines & External Hot Reload (host-only security guard)
            if path == "/api/studio/engines":
                self._require_local()
                if body.get("action") == "pull_ollama":
                    m = str(body.get("model") or "").strip()
                    if not m:
                        raise ValueError("缺少模型名称")
                    subprocess.Popen(["ollama", "pull", m])
                    self._send_json({"ok": True, "started": m})
                    return
                self._send_json({"ok": True, "config": studio_engines.save_engine_config(body, DB_PATH)})
                return
            if path == "/api/studio/open-external":
                self._require_local()
                self._send_json({"ok": True, **studio_converters.open_in_native_app(str(body.get("rel") or ""))})
                return
            if path == "/api/studio/share":
                cid = str(body.get("cid") or "").strip()
                board = str(body.get("board") or "").strip()
                ip = _lan_ip()
                port = self.server.server_port
                qs_parts = []
                if cid:
                    qs_parts.append(f"cid={quote(cid)}")
                if board:
                    qs_parts.append(f"board={quote(board)}")
                q = ("?" + "&".join(qs_parts)) if qs_parts else ""
                share_url = f"http://{ip}:{port}/studio/{q}"
                qr_data = ""
                if not body.get("announce_only"):
                    try:
                        import qrcode
                        buf = io.BytesIO()
                        qrcode.make(share_url).save(buf, format="PNG")
                        qr_data = "data:image/png;base64," + base64.b64encode(buf.getvalue()).decode("ascii")
                    except Exception:
                        qr_data = ""
                self._send_json({
                    "ok": True,
                    "lan_ip": ip,
                    "port": port,
                    "share_url": share_url,
                    "url": share_url,
                    "qr": qr_data,
                })
                return

            # AI Suite & AI Creative Team
            ai_routes = {
                "/api/ai/plan": studio_ai_tools.run_creative_planner,
                "/api/ai/vision-analyze": studio_ai_tools.run_vision_decompose,
                "/api/ai/upscale": studio_ai_tools.run_upscale,
                "/api/ai/inpaint": studio_ai_tools.run_inpaint,
                "/api/ai/extract-lines": studio_ai_tools.run_extract_lines,
                "/api/ai/cutout-polish": studio_ai_tools.run_cutout_polish,
                "/api/ai/hq-cutout": studio_ai_tools.run_hq_cutout,
                "/api/ai/depth-map": studio_ai_tools.run_depth_map,
                "/api/ai/image-to-3d": studio_ai_tools.run_image_to_3d,
                "/api/ai/text-to-3d": studio_ai_tools.run_text_to_3d,
                "/api/ai/team/step": studio_ai_team.run_team_step,
            }
            if path in ai_routes:
                self._send_json({"ok": True, **ai_routes[path](body, DB_PATH)})
                return

            self.send_error(404)
        except Exception as e:
            self._send_json({"ok": False, "error": str(e)}, 400)


class OpenStudioServer(ThreadingHTTPServer):
    allow_reuse_address = os.name != "nt"


def _lan_ip() -> str:
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(("8.8.8.8", 80))
        ip = s.getsockname()[0]
        s.close()
        return ip
    except Exception:
        return "127.0.0.1"


def create_server(port: int = DEFAULT_PORT, host: str = "127.0.0.1") -> OpenStudioServer:
    ensure_open_schema(DB_PATH)
    return OpenStudioServer((host, port), OpenCanvasHandler)


def main():
    ensure_open_schema(DB_PATH)
    port = DEFAULT_PORT
    open_browser = "--open" in sys.argv
    for arg in sys.argv[1:]:
        if arg.isdigit():
            port = int(arg)
    server = create_server(port=port, host="0.0.0.0")
    url = f"http://127.0.0.1:{port}/"
    print("====================================================================")
    print("  ✦ OpenCanvas Studio (Open-Source Edition) is running!")
    print(f"  💻 Project Hub (Canva Style): {url}")
    print(f"  🎨 Infinite Canvas Studio:    http://127.0.0.1:{port}/studio/")
    print(f"  📱 LAN Devices:               http://{_lan_ip()}:{port}/")
    print("====================================================================", flush=True)
    if open_browser:
        webbrowser.open(url)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
