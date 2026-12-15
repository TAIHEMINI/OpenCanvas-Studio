"""Cross-platform AI & external creative engine registry (Windows RTX + macOS Apple Silicon M4 ready)."""

from __future__ import annotations

import json
import os
import platform
import shutil
import sqlite3
import subprocess
from contextlib import closing
from pathlib import Path

import requests

from contest_db import BASE_DIR, DB_PATH, get_conn, load_config

DEFAULT_ENGINE_CONFIG = {
    "ollama_url": "http://127.0.0.1:11434",
    "planner_model": "",          # auto-picks strongest installed (qwen3:8b > qwen2.5:7b > qwen3.5:4b > qwen3:4b-instruct)
    "vision_model": "",           # auto-picks vision model (qwen2.5vl:7b > qwen3-vl > minicpm-v > llava)
    "cloud_llm_base": "",         # OpenAI-compatible base URL (optional)
    "cloud_llm_key": "",          # Optional API key (kept local in SQLite)
    "cloud_llm_model": "",        # e.g., deepseek-chat / gemini-2.5-flash / qwen-max
    "model3d_provider": "local_hunyuan3d",  # local_hunyuan3d | local_triposr | cloud_hunyuan3d | cloud_tripo
    "model3d_endpoint": "http://127.0.0.1:8081",
    "model3d_api_key": "",
    "engines_dir": "",            # Optional custom engines root (e.g., D:\DesignStudio_Engines or ~/DesignStudio_Engines)
}

PREFERRED_PLANNER_MODELS = (
    "qwen3.5:9b",
    "qwen3:14b",
    "qwen3:8b",
    "deepseek-r1:14b",
    "deepseek-r1:8b",
    "qwen2.5:7b-instruct",
    "qwen2.5:7b",
    "qwen3.5:4b",
    "qwen3:4b-instruct",
    "qwen3:1.7b",
)

PREFERRED_VISION_MODELS = (
    "qwen2.5vl:7b",
    "qwen3.5:9b",
    "qwen3.5:4b",
    "gemma3:12b",
    "gemma4",
    "qwen2.5vl:3b",
    "qwen3-vl:8b",
    "qwen3-vl:4b",
    "minicpm-v",
    "llama3.2-vision",
    "llava",
)


def default_engines_root() -> Path:
    env_dir = os.environ.get("DESIGN_STUDIO_ENGINES", "").strip()
    if env_dir:
        return Path(env_dir)
    if platform.system() == "Windows":
        d_root = Path("D:/DesignStudio_Engines")
        if Path("D:/").exists():
            return d_root
    return BASE_DIR / "engines"


def get_engine_config(db_path: Path = DB_PATH) -> dict:
    with closing(get_conn(db_path)) as conn:
        cfg = load_config(conn)
    out = dict(DEFAULT_ENGINE_CONFIG)
    for key in DEFAULT_ENGINE_CONFIG:
        db_key = f"engine_{key}"
        if db_key in cfg and cfg[db_key] is not None:
            out[key] = str(cfg[db_key]).strip()
    if not out["engines_dir"]:
        out["engines_dir"] = str(default_engines_root())
    return out


def save_engine_config(updates: dict, db_path: Path = DB_PATH) -> dict:
    with closing(get_conn(db_path)) as conn, conn:
        for key in DEFAULT_ENGINE_CONFIG:
            if key in updates and updates[key] is not None:
                val = str(updates[key]).strip()
                conn.execute(
                    "INSERT INTO config(key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value",
                    (f"engine_{key}", val),
                )
    return get_engine_config(db_path)


def list_ollama_models(ollama_url: str) -> tuple[bool, list[dict]]:
    url = (ollama_url or "http://127.0.0.1:11434").rstrip("/") + "/api/tags"
    try:
        resp = requests.get(url, timeout=2.5)
        if not resp.ok:
            return False, []
        models = resp.json().get("models") or []
        return True, [
            {
                "name": m.get("name", ""),
                "size_gb": round((m.get("size") or 0) / (1024 ** 3), 2),
                "family": (m.get("details") or {}).get("family", ""),
                "params": (m.get("details") or {}).get("parameter_size", ""),
            }
            for m in models
            if m.get("name")
        ]
    except Exception:
        return False, []


def pick_best_model(installed: list[dict], configured: str, preferred: tuple[str, ...]) -> str:
    names = [m["name"] for m in installed]
    if configured:
        for n in names:
            if n == configured or n.startswith(configured + ":"):
                return n
        return configured
    for pref in preferred:
        for n in names:
            if n == pref or n.startswith(pref + ":") or pref in n.lower():
                return n
    return names[0] if names else ""


def find_cli_tool(name: str, engines_dir: str = "") -> str:
    """Cross-platform binary discovery for Windows & macOS Apple Silicon."""
    hit = shutil.which(name)
    if hit:
        return hit
    candidates: list[Path] = []
    root = Path(engines_dir) if engines_dir else default_engines_root()
    sys_name = platform.system()
    if sys_name == "Windows":
        exe = name if name.endswith(".exe") else name + ".exe"
        mapping = {
            "inkscape": [
                root / "inkscape" / "bin" / "inkscape.exe",
                Path("C:/Program Files/Inkscape/bin/inkscape.exe"),
                Path("D:/Program Files/Inkscape/bin/inkscape.exe"),
            ],
            "soffice": [
                root / "libreoffice" / "program" / "soffice.exe",
                Path("C:/Program Files/LibreOffice/program/soffice.exe"),
                Path("D:/Program Files/LibreOffice/program/soffice.exe"),
            ],
            "blender": [
                root / "blender" / "blender.exe",
                *sorted(Path("C:/Program Files/Blender Foundation").glob("*/blender.exe"), reverse=True),
                *sorted(Path("D:/Program Files/Blender Foundation").glob("*/blender.exe"), reverse=True),
            ],
            "ffmpeg": [
                root / "ffmpeg" / "bin" / "ffmpeg.exe",
            ],
        }
        candidates.extend(mapping.get(name, [root / name / exe]))
    elif sys_name == "Darwin":
        mapping = {
            "inkscape": [
                Path("/Applications/Inkscape.app/Contents/MacOS/inkscape"),
                Path("/opt/homebrew/bin/inkscape"),
            ],
            "soffice": [
                Path("/Applications/LibreOffice.app/Contents/MacOS/soffice"),
                Path("/opt/homebrew/bin/soffice"),
            ],
            "blender": [
                Path("/Applications/Blender.app/Contents/MacOS/Blender"),
                Path("/opt/homebrew/bin/blender"),
            ],
            "ffmpeg": [
                Path("/opt/homebrew/bin/ffmpeg"),
                Path("/usr/local/bin/ffmpeg"),
            ],
        }
        candidates.extend(mapping.get(name, [Path("/opt/homebrew/bin") / name]))
    for cand in candidates:
        if cand.is_file():
            return str(cand)
    return ""


def check_http_endpoint(url: str) -> bool:
    if not url:
        return False
    try:
        r = requests.get(url.rstrip("/") + "/health", timeout=1.2)
        return r.status_code < 500
    except Exception:
        try:
            r = requests.get(url.rstrip("/"), timeout=1.2)
            return r.status_code < 500
        except Exception:
            return False


def _detect_ram_gb() -> int:
    try:
        sys_name = platform.system()
        if sys_name == "Windows":
            import ctypes
            class _MEM(ctypes.Structure):
                _fields_ = [
                    ("dwLength", ctypes.c_ulong),
                    ("dwMemoryLoad", ctypes.c_ulong),
                    ("ullTotalPhys", ctypes.c_ulonglong),
                    ("ullAvailPhys", ctypes.c_ulonglong),
                    ("ullTotalPageFile", ctypes.c_ulonglong),
                    ("ullAvailPageFile", ctypes.c_ulonglong),
                    ("ullTotalVirtual", ctypes.c_ulonglong),
                    ("ullAvailVirtual", ctypes.c_ulonglong),
                    ("sullAvailExtendedVirtual", ctypes.c_ulonglong),
                ]
            m = _MEM()
            m.dwLength = ctypes.sizeof(_MEM)
            if ctypes.windll.kernel32.GlobalMemoryStatusEx(ctypes.byref(m)):
                return max(1, int(round(m.ullTotalPhys / (1024 ** 3))))
        elif sys_name == "Darwin":
            out = subprocess.check_output(["sysctl", "-n", "hw.memsize"], timeout=2).decode().strip()
            return max(1, int(round(int(out) / (1024 ** 3))))
        else:
            with open("/proc/meminfo", encoding="utf-8") as f:
                for line in f:
                    if line.startswith("MemTotal:"):
                        return max(1, int(round(int(line.split()[1]) / (1024 ** 2))))
    except Exception:
        pass
    return 0


def detect_hardware() -> dict:
    sys_name = platform.system()
    arch = platform.machine()
    ram_gb = _detect_ram_gb()
    info = {
        "os": sys_name,
        "arch": arch,
        "python": platform.python_version(),
        "cpu_cores": os.cpu_count() or 4,
        "ram_gb": ram_gb,
        "gpu": "CPU / Integrated",
        "vram_mb": 0,
        "cuda": False,
        "mps": False,
    }
    try:
        import torch
        if torch.cuda.is_available():
            info["cuda"] = True
            info["gpu"] = torch.cuda.get_device_name(0)
            info["vram_mb"] = int(torch.cuda.get_device_properties(0).total_memory / (1024 * 1024))
        elif getattr(torch.backends, "mps", None) and torch.backends.mps.is_available():
            info["mps"] = True
            info["gpu"] = "Apple Silicon Metal (MPS)"
    except Exception:
        pass

    # Fallback GPU detection without torch (nvidia-smi / Apple Silicon sysctl)
    if not info["cuda"] and not info["mps"]:
        if sys_name == "Darwin" and arch.lower() in ("arm64", "aarch64"):
            info["mps"] = True
            try:
                brand = subprocess.check_output(["sysctl", "-n", "machdep.cpu.brand_string"], timeout=2).decode().strip()
                info["gpu"] = f"{brand} Unified GPU" if brand else "Apple Silicon Unified GPU"
            except Exception:
                info["gpu"] = "Apple Silicon Unified GPU"
        else:
            smi = shutil.which("nvidia-smi")
            if smi:
                try:
                    out = subprocess.check_output(
                        [smi, "--query-gpu=name,memory.total", "--format=csv,noheader,nounits"],
                        timeout=2.5,
                    ).decode("utf-8", errors="ignore").strip().splitlines()
                    if out:
                        parts = [x.strip() for x in out[0].split(",")]
                        info["cuda"] = True
                        info["gpu"] = parts[0]
                        info["vram_mb"] = int(float(parts[1])) if len(parts) > 1 else 0
                except Exception:
                    pass
    return info


def build_personalized_ai_plan(hw: dict, installed_models: list[dict], ollama_online: bool) -> dict:
    """Automatically reads this exact machine's hardware and returns ONE tailored local AI setup plan."""
    installed_names = {m.get("name", "").lower() for m in (installed_models or [])}
    vram_gb = round((hw.get("vram_mb") or 0) / 1024.0, 1)
    ram_gb = hw.get("ram_gb") or 0
    is_mac_arm = bool(hw.get("mps")) or (hw.get("os") == "Darwin" and "arm" in str(hw.get("arch", "")).lower())
    gpu_name = hw.get("gpu") or "本机处理器"

    def _has(model_tag: str) -> bool:
        t = model_tag.lower()
        return any(n == t or n.startswith(t + ":") or t == n.split(":")[0] for n in installed_names)

    if is_mac_arm and ram_gb >= 22:
        tier = "Apple Silicon 旗舰统一内存方案"
        summary = f"已自动读取你的设备（{gpu_name} · {ram_gb} GB 统一内存），可直接流畅运行 14B 级主力策划模型 + 独立视觉看图模型。"
        picks = [
            {"id": "qwen3:14b", "role": "主力策划与长案引擎", "size": "~9.0 GB", "reason": "深度策略拆解、多页文案与 AI 创作团队满血运行"},
            {"id": "qwen2.5vl:7b", "role": "高清视觉看图拆解", "size": "~4.7 GB", "reason": "上传参考图/金奖作品一键反推构图、配色与生图 Prompt"},
            {"id": "qwen3.5:9b", "role": "极速日常多模态", "size": "~6.0 GB", "reason": "图文一体秒响应，适合高频迭代与批量排版"},
        ]
    elif is_mac_arm and ram_gb >= 14:
        tier = "Apple Silicon 16GB 黄金平衡方案"
        summary = f"已自动读取你的设备（{gpu_name} · {ram_gb} GB 统一内存），为你匹配兼顾聪明度与流畅度的本地模型组合。"
        picks = [
            {"id": "qwen3.5:9b", "role": "主力策划 + 原生看图", "size": "~6.0 GB", "reason": "单模型同时搞定创意策划与图片分析，16GB 内存无压力"},
            {"id": "qwen3:14b", "role": "深度全案策划（进阶）", "size": "~9.0 GB", "reason": "复杂品牌全案与深度评审打分首选"},
            {"id": "qwen2.5vl:7b", "role": "专项视觉反推", "size": "~4.7 GB", "reason": "专注海报/包装参考图拆解与风格提炼"},
        ]
    elif vram_gb >= 11.5:
        tier = "高显存工作站旗舰方案"
        summary = f"已自动读取你的显卡（{gpu_name} · {vram_gb:.0f} GB 显存），可直接本地满速运行 14B 旗舰策划与独立多模态模型。"
        picks = [
            {"id": "qwen3:14b", "role": "主力策划大脑", "size": "~9.0 GB", "reason": "长文策划、卖点提炼与 AI 创作团队高质量输出"},
            {"id": "qwen2.5vl:7b", "role": "高清视觉看图拆解", "size": "~4.7 GB", "reason": "精准解析参考图构图、光影、材质与配色"},
            {"id": "qwen3.5:9b", "role": "快速图文多模态", "size": "~6.0 GB", "reason": "图文混合问答极速响应"},
        ]
    elif vram_gb >= 7.5:
        tier = "8GB 独显甜点进阶方案"
        summary = f"已自动读取你的显卡（{gpu_name} · {vram_gb:.0f} GB 显存），已为你匹配不爆显存且质量最稳的 7B–9B 本地组合。"
        picks = [
            {"id": "qwen3.5:9b", "role": "主力策划 + 原生看图", "size": "~5.8 GB", "reason": "图文二合一，吃满 8GB 显存甜点区间"},
            {"id": "qwen2.5vl:7b", "role": "专项视觉拆解", "size": "~4.7 GB", "reason": "参考图反推 Prompt 与风格分析"},
            {"id": "qwen3:4b-instruct", "role": "极速轻量辅助", "size": "~2.6 GB", "reason": "秒级响应的标题、标签与格式整理"},
        ]
    elif vram_gb >= 5.0:
        tier = "6GB 独显极速多模态方案"
        summary = f"已自动读取你的显卡（{gpu_name} · {vram_gb:.0f} GB 显存{f' · {ram_gb} GB 内存' if ram_gb else ''}），已为你精准锁定不爆显存的原生多模态极速方案。"
        picks = [
            {"id": "qwen3.5:4b", "role": "主力策划 + 原生看图", "size": "~3.2 GB", "reason": "原生图文多模态，6GB 显存全速直跑，同时胜任策划与看图"},
            {"id": "qwen3:4b-instruct", "role": "极速结构化文案引擎", "size": "~2.6 GB", "reason": "AI 创作团队 JSON 分镜与标题生成极稳极快"},
            {"id": "qwen2.5vl:7b", "role": "进阶高清看图（可选）", "size": "~4.7 GB", "reason": "复杂设计图深度构图拆解与反推"},
        ]
    else:
        tier = "轻量化极速离线方案"
        summary = f"已自动读取你的设备（{gpu_name}{f' · {ram_gb} GB 内存' if ram_gb else ''}），已为你匹配超轻量本地模型 + 全套零显存依赖的离线设计工具链。"
        picks = [
            {"id": "qwen3:1.7b", "role": "超轻量本地策划", "size": "~1.4 GB", "reason": "普通核显/轻薄本也能流畅运行的基础策划与文案"},
            {"id": "qwen3.5:4b", "role": "进阶图文多模态（内存 ≥ 16GB）", "size": "~3.2 GB", "reason": "支持看图拆解与更丰富创意方案"},
        ]

    for p in picks:
        p["installed"] = _has(p["id"])
        p["command"] = f"ollama pull {p['id']}"

    ready_count = sum(1 for p in picks if p["installed"])
    return {
        "tier": tier,
        "summary": summary,
        "ollama_online": ollama_online,
        "ready_count": ready_count,
        "total_count": len(picks),
        "primary_model": picks[0]["id"],
        "models": picks,
    }


def engines_status(db_path: Path = DB_PATH) -> dict:
    cfg = get_engine_config(db_path)
    ollama_ok, ollama_models = list_ollama_models(cfg["ollama_url"])
    active_planner = pick_best_model(ollama_models, cfg["planner_model"], PREFERRED_PLANNER_MODELS)
    active_vision = pick_best_model(ollama_models, cfg["vision_model"], PREFERRED_VISION_MODELS)
    # Check if vision model is actually vision-capable (includes natively multimodal Qwen3.5 / Gemma3 / Gemma4)
    if active_vision and not any(k in active_vision.lower() for k in ("vl", "vision", "llava", "minicpm-v", "qwen3.5", "qwen35", "gemma3", "gemma4")):
        active_vision = ""

    hw = detect_hardware()
    personalized_plan = build_personalized_ai_plan(hw, ollama_models, ollama_ok)

    models_dir = Path(cfg["engines_dir"]) / "models"
    realesrgan_onnx = next(models_dir.glob("*esrgan*.onnx"), None) if models_dir.exists() else None
    lama_onnx = next(models_dir.glob("*lama*.onnx"), None) if models_dir.exists() else None
    hunyuan_dir = Path(cfg["engines_dir"]) / "Hunyuan3D-2"

    def pkg_ok(mod: str) -> bool:
        try:
            __import__(mod)
            return True
        except Exception:
            return False

    return {
        "hardware": hw,
        "personalized_plan": personalized_plan,
        "config": {
            **cfg,
            "cloud_llm_key": "***" if cfg["cloud_llm_key"] else "",
            "model3d_api_key": "***" if cfg["model3d_api_key"] else "",
        },
        "ollama": {
            "online": ollama_ok,
            "models": ollama_models,
            "active_planner": active_planner,
            "active_vision": active_vision,
        },
        "capabilities": {
            "pptx_export": pkg_ok("pptx"),
            "docx_export": pkg_ok("docx"),
            "psd_layered_export": True,  # pure-Python RGBA PSD writer built in
            "trimesh_3d": pkg_ok("trimesh"),
            "opencv_ai": pkg_ok("cv2"),
            "rembg_cutout": pkg_ok("rembg"),
            "realesrgan_onnx": bool(realesrgan_onnx),
            "lama_onnx": bool(lama_onnx),
            "hunyuan3d_local": hunyuan_dir.exists() or check_http_endpoint(cfg["model3d_endpoint"]),
            "cloud_llm": bool(cfg["cloud_llm_base"] and cfg["cloud_llm_key"]),
            "inkscape": find_cli_tool("inkscape", cfg["engines_dir"]),
            "libreoffice": find_cli_tool("soffice", cfg["engines_dir"]),
            "blender": find_cli_tool("blender", cfg["engines_dir"]),
            "ffmpeg": find_cli_tool("ffmpeg", cfg["engines_dir"]),
        },
    }
