# -*- coding: utf-8 -*-
"""
Zero-Friction Headless CLI for External AI Agents (Single or Multi-Agent Swarms).
Replaces slow browser button-hunting, modal clicking, and repetitive screenshot checks
with deterministic 1-line JSON commands.

Examples:
  python scripts/canvas_agent_cli.py projects
  python scripts/canvas_agent_cli.py summary P-DEMO
  python scripts/canvas_agent_cli.py export P-DEMO --board 0 --format png --scale 2
  python scripts/canvas_agent_cli.py export P-DEMO --all --format pdf
  python scripts/canvas_agent_cli.py export P-DEMO --all --format pptx
  python scripts/canvas_agent_cli.py export P-DEMO --board 0 --format psd
  python scripts/canvas_agent_cli.py patch P-DEMO --agent layout_architect --json "{\"patch_nodes\":[{\"id\":\"wl_p01_h1\",\"fontSize\":46}]}"
  python scripts/canvas_agent_cli.py tool P-DEMO --op cutout --img "projects/P-DEMO_.../02_AI生成素材/hero.jpg"
"""
from __future__ import annotations

import argparse
import json
import sys
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path


def _detect_base_url(port: int | None) -> str:
    ports = [port] if port else [18766, 18765]
    for p in ports:
        url = f"http://127.0.0.1:{p}/api/agent/projects"
        try:
            req = urllib.request.Request(url, method="GET")
            with urllib.request.urlopen(req, timeout=1.5) as resp:
                if resp.status == 200:
                    return f"http://127.0.0.1:{p}"
        except Exception:
            continue
    return f"http://127.0.0.1:{port or 18766}"


def _req(base: str, method: str, path: str, payload: dict | None = None, timeout: int = 120) -> dict:
    url = base + path
    data = json.dumps(payload, ensure_ascii=False).encode("utf-8") if payload is not None else None
    headers = {"Content-Type": "application/json; charset=utf-8"} if data is not None else {}
    req = urllib.request.Request(url, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            return json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        raw = e.read().decode("utf-8", errors="replace")
        try:
            err_obj = json.loads(raw)
        except Exception:
            err_obj = {"ok": False, "status": e.code, "error": raw}
        print(json.dumps(err_obj, ensure_ascii=False, indent=2), file=sys.stderr)
        sys.exit(1)
    except Exception as e:
        print(json.dumps({"ok": False, "error": f"无法连接本地画布服务 ({base}): {e}"}, ensure_ascii=False), file=sys.stderr)
        sys.exit(1)


def main():
    parser = argparse.ArgumentParser(description="OpenCanvas Headless Agent CLI (zero browser clicking)")
    parser.add_argument("--port", type=int, default=None, help="Server port (auto-detects 18766 or 18765)")
    sub = parser.add_subparsers(dest="cmd", required=True)

    sub.add_parser("projects", help="List all canvas projects with board/artboard counts")

    p_sum = sub.add_parser("summary", help="Get compact structural map of artboards and nodes")
    p_sum.add_argument("cid", help="Project ID (contest_id)")
    p_sum.add_argument("--board-id", default="", help="Optional board ID")

    p_exp = sub.add_parser("export", help="1-command headless export of existing artboard(s) without touching layout")
    p_exp.add_argument("cid", help="Project ID (contest_id)")
    p_exp.add_argument("--board", type=int, default=None, help="Artboard index (0-based)")
    p_exp.add_argument("--artboard-id", default="", help="Specific artboard node ID")
    p_exp.add_argument("--all", action="store_true", help="Export all artboards (multi-page PDF / PPTX / DOCX)")
    p_exp.add_argument("--format", default="png", choices=["png", "jpg", "cmyk_jpg", "pdf", "pptx", "psd", "docx"])
    p_exp.add_argument("--scale", type=float, default=2.0, help="HiDPI render scale (default 2.0 -> 1920x1080 for 960x540)")
    p_exp.add_argument("--dpi", type=int, default=300, help="Output DPI metadata")
    p_exp.add_argument("--max-mb", type=float, default=0.0, help="Optional file size cap in MB")
    p_exp.add_argument("--name", default="", help="Optional output base filename")
    p_exp.add_argument("--board-id", default="", help="Optional workspace board ID")

    p_patch = sub.add_parser("patch", help="Concurrency-safe atomic patch (safe for 6 parallel agents)")
    p_patch.add_argument("cid", help="Project ID (contest_id)")
    p_patch.add_argument("--board-id", default="", help="Optional workspace board ID")
    p_patch.add_argument("--agent", default="codex-agent", help="Agent role name for audit trace")
    p_patch.add_argument("--json", dest="json_str", default="", help="Inline JSON patch payload")
    p_patch.add_argument("--file", dest="json_file", default="", help="Path to JSON patch file")

    p_tool = sub.add_parser("tool", help="Invoke local AI imaging/vector/3D tool directly")
    p_tool.add_argument("cid", help="Project ID")
    p_tool.add_argument("--op", required=True, choices=["cutout", "upscale", "lineart", "depth", "svg", "vision"])
    p_tool.add_argument("--img", required=True, help="Relative image path (from summary output)")
    p_tool.add_argument("--scale", type=int, default=4, help="Upscale factor (2 or 4)")
    p_tool.add_argument("--model", default="isnet-general-use", help="Cutout model")

    p_conv = sub.add_parser("convert", help="Convert any local file via Universal Converter")
    p_conv.add_argument("file_path", help="Local source file path")
    p_conv.add_argument("--to", required=True, help="Target format (png/jpg/pdf/psd/svg/glb/webp/cmyk_jpg/cmyk_tiff)")
    p_conv.add_argument("--cid", default="", help="Optional project ID to archive result")
    p_conv.add_argument("--dpi", type=int, default=300)
    p_conv.add_argument("--max-mb", type=float, default=0.0)

    args = parser.parse_args()
    base = _detect_base_url(args.port)

    if args.cmd == "projects":
        res = _req(base, "GET", "/api/agent/projects")
    elif args.cmd == "summary":
        qs = urllib.parse.urlencode({"cid": args.cid, "board_id": args.board_id})
        res = _req(base, "GET", f"/api/agent/summary?{qs}")
    elif args.cmd == "export":
        payload = {
            "cid": args.cid,
            "board_id": args.board_id,
            "artboard_index": args.board,
            "artboard_id": args.artboard_id,
            "all": args.all,
            "format": args.format,
            "scale": args.scale,
            "dpi": args.dpi,
            "max_mb": args.max_mb,
            "name": args.name,
        }
        res = _req(base, "POST", "/api/agent/export-board", payload)
    elif args.cmd == "patch":
        if args.json_file:
            raw = Path(args.json_file).read_text(encoding="utf-8")
        elif args.json_str:
            raw = args.json_str
        else:
            raw = sys.stdin.read()
        payload = json.loads(raw)
        payload["cid"] = args.cid
        if args.board_id:
            payload["board_id"] = args.board_id
        payload.setdefault("agent_name", args.agent)
        res = _req(base, "POST", "/api/agent/patch", payload)
    elif args.cmd == "tool":
        op_map = {
            "cutout": ("/api/ai/hq-cutout", {"cid": args.cid, "img": args.img, "model": args.model, "defringe": 1}),
            "upscale": ("/api/ai/upscale", {"cid": args.cid, "img": args.img, "scale": args.scale}),
            "lineart": ("/api/ai/extract-lines", {"cid": args.cid, "img": args.img}),
            "depth": ("/api/ai/depth-map", {"cid": args.cid, "img": args.img}),
            "svg": ("/api/canvas/to_svg", {"cid": args.cid, "img": args.img, "engine": "vtracer"}),
            "vision": ("/api/ai/vision-analyze", {"cid": args.cid, "img": args.img}),
        }
        ep, payload = op_map[args.op]
        res = _req(base, "POST", ep, payload, timeout=180)
    elif args.cmd == "convert":
        src = Path(args.file_path).resolve()
        if not src.is_file():
            print(json.dumps({"ok": False, "error": f"文件不存在: {src}"}, ensure_ascii=False), file=sys.stderr)
            sys.exit(1)
        qs = urllib.parse.urlencode({
            "cid": args.cid,
            "target_fmt": args.to.lower(),
            "name": src.name,
            "dpi": str(args.dpi),
            "max_mb": str(args.max_mb),
        })
        req = urllib.request.Request(
            f"{base}/api/studio/convert?{qs}",
            data=src.read_bytes(),
            headers={"Content-Type": "application/octet-stream"},
            method="POST",
        )
        with urllib.request.urlopen(req, timeout=180) as resp:
            res = json.loads(resp.read().decode("utf-8"))
    else:
        raise ValueError("Unknown command")

    print(json.dumps(res, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
