"""Cross-platform AI Production Suite (Windows RTX + macOS Apple Silicon M4).
- Deep Creative Planner (Ollama qwen3:8b / qwen2.5:7b / Cloud OpenAI-compatible LLM)
- Vision Artwork Decomposer (Ollama qwen2.5vl / qwen3-vl / Cloud Vision)
- 4x HD Super-Resolution Upscaler (Real-ESRGAN ONNX if installed + crisp OpenCV/Lanczos detail fallback)
- Smart Brush Inpainting / Watermark & Object Removal (LaMa ONNX if installed + OpenCV Telea/NS fallback)
- Artistic Lineart / Sketch Extractor (XDoG / adaptive ink extraction for process-proof panels)
- Pro Cutout Polish (edge defringe + soft ground shadow)
- Unified Image-to-3D Adapter (Local Hunyuan3D-2mini / TripoSR / Cloud Hunyuan3D & Tripo API)
"""

from __future__ import annotations

import base64
import datetime
import io
import json
import os
import re
from pathlib import Path

import cv2
import numpy as np
import requests
from PIL import Image, ImageFilter, ImageOps

from contest_db import BASE_DIR, DB_PATH, sanitize_filename
from project_materials import find_project
from studio_engines import (
    PREFERRED_PLANNER_MODELS,
    PREFERRED_VISION_MODELS,
    get_engine_config,
    list_ollama_models,
    pick_best_model,
)

# ==============================================================================
# Helpers: Image Resolution & Safe Output Path
# ==============================================================================

def _resolve_local_image(rel_or_url: str) -> Path:
    raw = str(rel_or_url or "").strip()
    if raw.startswith("/media/"):
        raw = raw[len("/media/"):]
    raw = raw.split("?", 1)[0].lstrip("/")
    p = (BASE_DIR / raw).resolve()
    if not p.is_relative_to(BASE_DIR.resolve()) or not p.is_file():
        raise ValueError("找不到要处理的本地图片文件")
    return p


def _save_project_image(cid: str, stem: str, img: Image.Image, db_path: Path = DB_PATH, subdir: str = "02_AI生成素材") -> dict:
    project = find_project(cid, db_path)
    out_dir = project / subdir
    out_dir.mkdir(parents=True, exist_ok=True)
    ts = datetime.datetime.now().strftime("%H%M%S")
    name = f"{sanitize_filename(stem, 60)}_{ts}.png"
    out_path = out_dir / name
    img.save(out_path, format="PNG")
    rel = out_path.resolve().relative_to(BASE_DIR.resolve()).as_posix()
    return {"rel": rel, "url": "/media/" + rel, "width": img.width, "height": img.height, "name": name}


def _call_llm(prompt: str, system: str = "", images_b64: list[str] | None = None, db_path: Path = DB_PATH, json_mode: bool = False) -> tuple[str, str]:
    """Call local Ollama (auto-picking strongest planner or vision model) or Cloud OpenAI-compatible LLM."""
    cfg = get_engine_config(db_path)

    # 1. If user explicitly configured a Cloud LLM, prefer it when Ollama vision is unavailable or cloud requested
    use_cloud = bool(cfg["cloud_llm_base"] and cfg["cloud_llm_key"] and cfg["cloud_llm_model"])
    ollama_ok, ollama_models = list_ollama_models(cfg["ollama_url"])

    if images_b64:
        v_model = pick_best_model(ollama_models, cfg["vision_model"], PREFERRED_VISION_MODELS)
        if v_model and not any(k in v_model.lower() for k in ("vl", "vision", "llava", "minicpm-v", "qwen3.5", "qwen35", "gemma3", "gemma4")):
            v_model = ""
        if ollama_ok and v_model:
            url = cfg["ollama_url"].rstrip("/") + "/api/chat"
            msgs = []
            if system:
                msgs.append({"role": "system", "content": system})
            msgs.append({"role": "user", "content": prompt, "images": images_b64})
            payload = {"model": v_model, "messages": msgs, "stream": False, "options": {"temperature": 0.35}}
            if json_mode:
                payload["format"] = "json"
            r = requests.post(url, json=payload, timeout=180)
            r.raise_for_status()
            content = (r.json().get("message") or {}).get("content", "")
            return _strip_think(content), f"Ollama · {v_model}"
        if use_cloud:
            return _call_cloud_openai(cfg, prompt, system, images_b64, json_mode), f"Cloud · {cfg['cloud_llm_model']}"
        raise ValueError("尚未安装本机视觉模型（建议在引擎设置里一键拉取 qwen2.5vl:7b，或在设置里配置云端 API）")

    # Text planning: prefer local Ollama strongest model unless cloud is explicitly configured and Ollama offline
    p_model = pick_best_model(ollama_models, cfg["planner_model"], PREFERRED_PLANNER_MODELS)
    if ollama_ok and p_model:
        url = cfg["ollama_url"].rstrip("/") + "/api/chat"
        msgs = []
        if system:
            msgs.append({"role": "system", "content": system})
        msgs.append({"role": "user", "content": prompt})
        payload = {"model": p_model, "messages": msgs, "stream": False, "options": {"temperature": 0.45, "num_ctx": 8192}}
        if json_mode:
            payload["format"] = "json"
        r = requests.post(url, json=payload, timeout=180)
        r.raise_for_status()
        content = (r.json().get("message") or {}).get("content", "")
        return _strip_think(content), f"Ollama · {p_model}"

    if use_cloud:
        return _call_cloud_openai(cfg, prompt, system, None, json_mode), f"Cloud · {cfg['cloud_llm_model']}"

    raise ValueError("本机 Ollama 服务未运行且未配置云端 API，请先启动 Ollama 或在引擎设置里配置云端接口")


def _strip_think(text: str) -> str:
    return re.sub(r"<think>.*?</think>", "", str(text or ""), flags=re.S).strip()


def _call_cloud_openai(cfg: dict, prompt: str, system: str, images_b64: list[str] | None, json_mode: bool) -> str:
    base = cfg["cloud_llm_base"].rstrip("/")
    url = base if base.endswith("/chat/completions") else base + "/chat/completions"
    msgs = []
    if system:
        msgs.append({"role": "system", "content": system})
    if images_b64:
        parts = [{"type": "text", "text": prompt}]
        for b64 in images_b64:
            parts.append({"type": "image_url", "image_url": {"url": f"data:image/jpeg;base64,{b64}"}})
        msgs.append({"role": "user", "content": parts})
    else:
        msgs.append({"role": "user", "content": prompt})
    body = {"model": cfg["cloud_llm_model"], "messages": msgs, "temperature": 0.45}
    if json_mode:
        body["response_format"] = {"type": "json_object"}
    r = requests.post(url, headers={"Authorization": f"Bearer {cfg['cloud_llm_key']}"}, json=body, timeout=120)
    r.raise_for_status()
    return _strip_think(r.json()["choices"][0]["message"]["content"])


def _extract_json_block(text: str) -> dict:
    text = text.strip()
    m = re.search(r"```(?:json)?\s*(\{.*?\})\s*```", text, re.S)
    if m:
        text = m.group(1)
    else:
        s, e = text.find("{"), text.rfind("}")
        if s >= 0 and e > s:
            text = text[s:e + 1]
    return json.loads(text)


# ==============================================================================
# 1. Deep Creative Planner (Brief -> 3 Directions + 350-word Statement + Prompts)
# ==============================================================================

def run_creative_planner(body: dict, db_path: Path = DB_PATH) -> dict:
    title = str(body.get("title") or "参赛设计项目").strip()
    brief = str(body.get("brief") or "").strip()[:6000]
    goal = str(body.get("goal") or "高奖率差异化参赛方案").strip()

    system = (
        "你是拿过国际设计大奖的资深视觉与 IP/包装设计总监。"
        "严格输出合法 JSON，不要输出多余解释。"
    )
    prompt = f"""请基于以下竞赛与资料汇总，为设计师生成可直接落地的深度创作方案：
【项目名称】{title}
【创作目标】{goal}
【官方简章与资料汇总】
{brief or "请结合项目名称推导高辨识度的文化/商业视觉方案。"}

请输出严格 JSON，包含以下字段：
{{
  "directions": [
    {{
      "name": "方向作品名（有记忆点，4-10字）",
      "positioning": "一句话差异化定位",
      "visual_motif": "核心视觉符号与转译手法",
      "palette": ["#主色HEX", "#辅色HEX", "#强调色HEX", "#浅底HEX", "#深字HEX"],
      "pitfall": "这个方向最需要避开的评审雷区"
    }}
  ],
  "design_statement": "一段 320~420 字的高质量专业参赛设计说明（包含文化/痛点溯源、核心造型转译、色彩材质工艺、商业落地价值，可直接放进展板和申报书）",
  "image_prompt_zh": "可直接用于即梦/豆包生图的中文主KV提示词（含主体动作、材质、构图留白、灯光、禁止文字水印）",
  "image_prompt_en": "English Midjourney/Flux prompt for the hero key visual, studio lighting, clean composition, no text, no watermark",
  "key_deliverables": ["最能拉高评委得分的 4-5 个必做视觉载体"]
}}
要求：directions 必须给出 3 套风格截然不同的差异化方向，palette 每套 5 个标准 6 位 HEX 色值。"""

    raw, engine_label = _call_llm(prompt, system=system, db_path=db_path, json_mode=True)
    try:
        data = _extract_json_block(raw)
    except Exception:
        data = {"directions": [], "design_statement": raw, "image_prompt_zh": "", "image_prompt_en": "", "key_deliverables": []}
    return {"plan": data, "engine": engine_label}


# ==============================================================================
# 2. Vision Artwork Decomposer (Image -> Composition + Palette + Prompt)
# ==============================================================================

def run_vision_decompose(body: dict, db_path: Path = DB_PATH) -> dict:
    src = _resolve_local_image(body.get("img") or "")
    with Image.open(src) as im:
        im = ImageOps.exif_transpose(im).convert("RGB")
        im.thumbnail((1024, 1024))
        buf = io.BytesIO()
        im.save(buf, format="JPEG", quality=88)
        b64 = base64.b64encode(buf.getvalue()).decode("ascii")

    prompt = (
        "你是资深设计总监。请拆解这张设计参考图，输出严格 JSON：\n"
        '{"style":"风格标签","composition":"构图与视觉动线拆解(2句话)","color_logic":"主辅色与氛围逻辑",'
        '"craft_material":"材质/光影/工艺亮点","reusable_formula":"可直接借鉴到新比赛的套路",'
        '"prompt_zh":"反推的中文生图提示词（去掉原图文字水印，保留风格与构图）",'
        '"prompt_en":"Reverse-engineered English prompt for Midjourney/Flux, no text"}'
    )
    raw, engine_label = _call_llm(prompt, images_b64=[b64], db_path=db_path, json_mode=True)
    try:
        analysis = _extract_json_block(raw)
    except Exception:
        analysis = {"style": "视觉参考", "composition": raw, "color_logic": "", "craft_material": "", "reusable_formula": "", "prompt_zh": "", "prompt_en": ""}
    return {"analysis": analysis, "engine": engine_label}


# ==============================================================================
# 3. 4x HD Super-Resolution Upscaler (Real-ESRGAN ONNX + Crisp Detail Fallback)
# ==============================================================================

def _upscale_onnx_realesrgan(img_rgb: np.ndarray, onnx_path: Path, scale: int) -> np.ndarray:
    import onnxruntime as ort

    providers = ["CUDAExecutionProvider", "CoreMLExecutionProvider", "CPUExecutionProvider"]
    avail = [p for p in providers if p in ort.get_available_providers()]
    sess = ort.InferenceSession(str(onnx_path), providers=avail or ["CPUExecutionProvider"])
    in_name = sess.get_inputs()[0].name
    h, w, _ = img_rgb.shape
    tile = 256
    pad = 16
    out = np.zeros((h * scale, w * scale, 3), dtype=np.uint8)
    for y in range(0, h, tile):
        for x in range(0, w, tile):
            y0, x0 = max(0, y - pad), max(0, x - pad)
            y1, x1 = min(h, y + tile + pad), min(w, x + tile + pad)
            crop = img_rgb[y0:y1, x0:x1].astype(np.float32) / 255.0
            inp = np.transpose(crop, (2, 0, 1))[None, ...]
            pred = sess.run(None, {in_name: inp})[0][0]
            pred = np.clip(np.transpose(pred, (1, 2, 0)) * 255.0, 0, 255).astype(np.uint8)
            oy0, ox0 = (y - y0) * scale, (x - x0) * scale
            th, tw = min(tile, h - y) * scale, min(tile, w - x) * scale
            out[y * scale:y * scale + th, x * scale:x * scale + tw] = pred[oy0:oy0 + th, ox0:ox0 + tw]
    return out


def run_upscale(body: dict, db_path: Path = DB_PATH) -> dict:
    cid = str(body.get("cid") or "").strip()
    scale = 4 if int(body.get("scale") or 2) >= 4 else 2
    src = _resolve_local_image(body.get("img") or "")
    cfg = get_engine_config(db_path)
    models_dir = Path(cfg["engines_dir"]) / "models"
    esrgan = next(models_dir.glob("*esrgan*.onnx"), None) if models_dir.exists() else None

    with Image.open(src) as im:
        im = ImageOps.exif_transpose(im).convert("RGBA")
        # Cap output at 4800px max edge to protect RAM & browser
        max_dim = max(im.width, im.height)
        eff_scale = scale if max_dim * scale <= 4800 else max(1.25, 4800 / max(max_dim, 1))
        tw, th = int(round(im.width * eff_scale)), int(round(im.height * eff_scale))
        alpha = im.getchannel("A")
        rgb = np.array(im.convert("RGB"))

        engine = "OpenCV-Detail-SR"
        if esrgan and scale in (2, 4) and max_dim * 4 <= 4800:
            try:
                up_rgb = _upscale_onnx_realesrgan(rgb, esrgan, 4)
                if eff_scale != 4:
                    up_rgb = cv2.resize(up_rgb, (tw, th), interpolation=cv2.INTER_LANCZOS4)
                engine = f"Real-ESRGAN ONNX ({esrgan.name})"
            except Exception:
                up_rgb = None
        else:
            up_rgb = None

        if up_rgb is None:
            # Crisp multi-stage Lanczos + edge-preserving detail sharpening
            up_rgb = cv2.resize(rgb, (tw, th), interpolation=cv2.INTER_LANCZOS4)
            blur = cv2.GaussianBlur(up_rgb, (0, 0), 1.15)
            up_rgb = cv2.addWeighted(up_rgb, 1.32, blur, -0.32, 0)

        out_img = Image.fromarray(up_rgb, mode="RGB").convert("RGBA")
        if alpha.getextrema()[0] < 255:
            out_img.putalpha(alpha.resize((tw, th), Image.Resampling.LANCZOS))

    saved = _save_project_image(cid, f"{src.stem}_{scale}x超清", out_img, db_path)
    return {**saved, "engine": engine, "scale": scale}


# ==============================================================================
# 4. Smart Brush Inpainting (Watermark / Artifact Removal)
# ==============================================================================

def run_inpaint(body: dict, db_path: Path = DB_PATH) -> dict:
    cid = str(body.get("cid") or "").strip()
    src = _resolve_local_image(body.get("img") or "")
    mask_url = str(body.get("mask") or "").strip()
    if not mask_url:
        raise ValueError("请先用画笔涂抹需要消除的区域")

    mask_bytes = base64.b64decode(mask_url.split(",", 1)[1] if "," in mask_url else mask_url)
    with Image.open(src) as im, Image.open(io.BytesIO(mask_bytes)) as mask_im:
        im = ImageOps.exif_transpose(im).convert("RGBA")
        w, h = im.size
        mask_alpha = mask_im.convert("RGBA").resize((w, h), Image.Resampling.NEAREST).getchannel("A")
        mask_np = (np.array(mask_alpha) > 20).astype(np.uint8) * 255
        if not mask_np.any():
            raise ValueError("未检测到涂抹区域")

        # Slight dilation to catch watermark/text anti-aliased fringe
        kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5))
        mask_np = cv2.dilate(mask_np, kernel, iterations=1)

        bgr = cv2.cvtColor(np.array(im.convert("RGB")), cv2.COLOR_RGB2BGR)
        cfg = get_engine_config(db_path)
        models_dir = Path(cfg["engines_dir"]) / "models"
        lama = next(models_dir.glob("*lama*.onnx"), None) if models_dir.exists() else None
        engine = "OpenCV-NS-Inpaint"
        result_bgr = None

        if lama:
            try:
                import onnxruntime as ort
                sess = ort.InferenceSession(str(lama), providers=["CUDAExecutionProvider", "CoreMLExecutionProvider", "CPUExecutionProvider"])
                # LaMa expects 512x512 RGB float [0,1] + mask [0,1]
                rgb_512 = cv2.resize(cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB), (512, 512)).astype(np.float32) / 255.0
                m_512 = (cv2.resize(mask_np, (512, 512)) > 127).astype(np.float32)
                inp_img = np.transpose(rgb_512, (2, 0, 1))[None, ...]
                inp_m = m_512[None, None, ...]
                ins = {sess.get_inputs()[0].name: inp_img, sess.get_inputs()[1].name: inp_m}
                pred = sess.run(None, ins)[0][0]
                pred_rgb = np.clip(np.transpose(pred, (1, 2, 0)), 0, 255).astype(np.uint8)
                if pred_rgb.max() <= 1:
                    pred_rgb = np.clip(np.transpose(pred, (1, 2, 0)) * 255.0, 0, 255).astype(np.uint8)
                pred_bgr = cv2.resize(cv2.cvtColor(pred_rgb, cv2.COLOR_RGB2BGR), (w, h), interpolation=cv2.INTER_LANCZOS4)
                blend = (mask_np > 0)[..., None]
                result_bgr = np.where(blend, pred_bgr, bgr)
                engine = f"LaMa ONNX ({lama.name})"
            except Exception:
                result_bgr = None

        if result_bgr is None:
            result_bgr = cv2.inpaint(bgr, mask_np, inpaintRadius=5, flags=cv2.INPAINT_TELEA)

        out_rgb = cv2.cvtColor(result_bgr, cv2.COLOR_BGR2RGB)
        out_img = Image.fromarray(out_rgb, mode="RGB").convert("RGBA")
        if im.getchannel("A").getextrema()[0] < 255:
            out_img.putalpha(im.getchannel("A"))

    saved = _save_project_image(cid, f"{src.stem}_消除修复", out_img, db_path)
    return {**saved, "engine": engine}


# ==============================================================================
# 5. Artistic Lineart / Sketch Extractor (Process-Proof Panel Helper)
# ==============================================================================

def run_extract_lines(body: dict, db_path: Path = DB_PATH) -> dict:
    cid = str(body.get("cid") or "").strip()
    transparent = bool(body.get("transparent", True))
    src = _resolve_local_image(body.get("img") or "")

    with Image.open(src) as im:
        im = ImageOps.exif_transpose(im).convert("RGBA")
        bg = Image.new("RGB", im.size, (255, 255, 255))
        bg.paste(im, mask=im.getchannel("A"))
        gray = cv2.cvtColor(np.array(bg), cv2.COLOR_RGB2GRAY)
        # Clean artistic pencil/ink dodge sketch + adaptive edge blend
        inv = 255 - gray
        blur = cv2.GaussianBlur(inv, (0, 0), 7)
        sketch = cv2.divide(gray, 255 - blur, scale=256)
        edges = cv2.adaptiveThreshold(cv2.medianBlur(gray, 3), 255, cv2.ADAPTIVE_THRESH_GAUSSIAN_C, cv2.THRESH_BINARY, 11, 5)
        combined = cv2.min(sketch, cv2.addWeighted(sketch, 0.55, edges, 0.45, 0))
        # Enhance contrast so white paper is pure white
        combined = np.clip((combined.astype(np.float32) - 25) * 1.18, 0, 255).astype(np.uint8)

        if transparent:
            alpha = 255 - combined
            alpha[alpha < 24] = 0
            rgba = np.zeros((im.height, im.width, 4), dtype=np.uint8)
            rgba[..., :3] = 24  # dark ink color
            rgba[..., 3] = alpha
            out_img = Image.fromarray(rgba, mode="RGBA")
        else:
            out_img = Image.fromarray(combined, mode="L").convert("RGBA")

    saved = _save_project_image(cid, f"{src.stem}_线稿过程稿", out_img, db_path)
    return {**saved, "engine": "OpenCV-Artistic-Lineart"}


# ==============================================================================
# 6. Pro Cutout Polish (Edge Defringe + Soft Ground Contact Shadow)
# ==============================================================================

def run_cutout_polish(body: dict, db_path: Path = DB_PATH) -> dict:
    cid = str(body.get("cid") or "").strip()
    defringe = int(body.get("defringe", 1))
    add_shadow = bool(body.get("shadow", True))
    src = _resolve_local_image(body.get("img") or "")

    with Image.open(src) as im:
        im = ImageOps.exif_transpose(im).convert("RGBA")
        arr = np.array(im)
        alpha = arr[..., 3]
        if defringe > 0:
            k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (defringe * 2 + 1, defringe * 2 + 1))
            alpha = cv2.erode(alpha, k, iterations=1)
            alpha = cv2.GaussianBlur(alpha, (3, 3), 0.6)
            arr[..., 3] = alpha
        fg = Image.fromarray(arr, mode="RGBA")

        if add_shadow:
            pad_b = max(24, int(fg.height * 0.08))
            canvas = Image.new("RGBA", (fg.width, fg.height + pad_b), (0, 0, 0, 0))
            # Soft elliptical contact shadow under subject
            sh = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
            sh_arr = np.zeros((canvas.height, canvas.width, 4), dtype=np.uint8)
            cx, cy = canvas.width // 2, fg.height - max(4, pad_b // 5)
            rx, ry = max(12, int(fg.width * 0.34)), max(6, int(pad_b * 0.42))
            cv2.ellipse(sh_arr, (cx, cy), (rx, ry), 0, 0, 360, (15, 23, 42, 90), -1)
            sh = Image.fromarray(sh_arr, mode="RGBA").filter(ImageFilter.GaussianBlur(radius=max(6, pad_b // 3)))
            canvas.alpha_composite(sh)
            canvas.alpha_composite(fg, (0, 0))
            out_img = canvas
        else:
            out_img = fg

    saved = _save_project_image(cid, f"{src.stem}_精修去白边", out_img, db_path)
    return {**saved, "engine": "Cutout-Polish"}


# ==============================================================================
# 6B. High-Precision Hair / Complex-Edge Cutout (rembg isnet/birefnet + defringe)
# ==============================================================================

def run_hq_cutout(body: dict, db_path: Path = DB_PATH) -> dict:
    cid = str(body.get("cid") or "").strip()
    model_name = str(body.get("model") or "isnet-general-use").strip()
    defringe = int(body.get("defringe", 1))
    add_shadow = bool(body.get("shadow", False))
    src = _resolve_local_image(body.get("img") or "")

    from rembg import new_session, remove

    with Image.open(src) as im:
        im = ImageOps.exif_transpose(im).convert("RGBA")
        used_model = model_name
        try:
            sess = new_session(model_name)
            cut = remove(im, session=sess, alpha_matting=True, alpha_matting_foreground_threshold=240, alpha_matting_background_threshold=15, alpha_matting_erode_size=8)
        except Exception:
            used_model = "u2net-alpha-matting"
            cut = remove(im, alpha_matting=True)
        cut = cut.convert("RGBA")
        arr = np.array(cut)
        alpha = arr[..., 3]
        if defringe > 0:
            k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (defringe * 2 + 1, defringe * 2 + 1))
            alpha = cv2.erode(alpha, k, iterations=1)
            alpha = cv2.GaussianBlur(alpha, (3, 3), 0.5)
            arr[..., 3] = alpha
        fg = Image.fromarray(arr, mode="RGBA")
        # Auto-crop transparent margins
        bbox = fg.getbbox()
        if bbox:
            fg = fg.crop(bbox)
        if add_shadow:
            pad_b = max(24, int(fg.height * 0.08))
            canvas = Image.new("RGBA", (fg.width, fg.height + pad_b), (0, 0, 0, 0))
            sh_arr = np.zeros((canvas.height, canvas.width, 4), dtype=np.uint8)
            cx, cy = canvas.width // 2, fg.height - max(4, pad_b // 5)
            rx, ry = max(12, int(fg.width * 0.34)), max(6, int(pad_b * 0.42))
            cv2.ellipse(sh_arr, (cx, cy), (rx, ry), 0, 0, 360, (15, 23, 42, 85), -1)
            sh = Image.fromarray(sh_arr, mode="RGBA").filter(ImageFilter.GaussianBlur(radius=max(6, pad_b // 3)))
            canvas.alpha_composite(sh)
            canvas.alpha_composite(fg, (0, 0))
            out_img = canvas
        else:
            out_img = fg

    saved = _save_project_image(cid, f"{src.stem}_发丝高精抠图", out_img, db_path)
    return {**saved, "engine": f"HQ-Cutout ({used_model})"}


# ==============================================================================
# 6C. Depth Map Generator (Depth-Anything-V2 ONNX if present + Fast Spatial Depth)
# ==============================================================================

def run_depth_map(body: dict, db_path: Path = DB_PATH) -> dict:
    cid = str(body.get("cid") or "").strip()
    colorize = bool(body.get("colorize", False))
    src = _resolve_local_image(body.get("img") or "")
    cfg = get_engine_config(db_path)
    models_dir = Path(cfg["engines_dir"]) / "models"
    depth_onnx = next(models_dir.glob("*depth*.onnx"), None) if models_dir.exists() else None

    with Image.open(src) as im:
        im = ImageOps.exif_transpose(im).convert("RGB")
        w, h = im.size
        rgb = np.array(im)
        engine = "Spatial-Salience-Depth"
        depth_u8 = None

        if depth_onnx:
            try:
                import onnxruntime as ort
                sess = ort.InferenceSession(str(depth_onnx), providers=["CUDAExecutionProvider", "CoreMLExecutionProvider", "CPUExecutionProvider"])
                inp = cv2.resize(rgb, (518, 518)).astype(np.float32) / 255.0
                inp = (inp - np.array([0.485, 0.456, 0.406], np.float32)) / np.array([0.229, 0.224, 0.225], np.float32)
                pred = sess.run(None, {sess.get_inputs()[0].name: np.transpose(inp, (2, 0, 1))[None, ...]})[0].squeeze()
                pred = (pred - pred.min()) / max(float(pred.max() - pred.min()), 1e-6)
                depth_u8 = cv2.resize((pred * 255).astype(np.uint8), (w, h), interpolation=cv2.INTER_CUBIC)
                engine = f"Depth-Anything ONNX ({depth_onnx.name})"
            except Exception:
                depth_u8 = None

        if depth_u8 is None:
            # Fast multi-cue foreground-background depth map (focus/sharpness + vertical perspective + center saliency)
            gray = cv2.cvtColor(rgb, cv2.COLOR_RGB2GRAY).astype(np.float32)
            lap = np.abs(cv2.Laplacian(gray, cv2.CV_32F, ksize=3))
            sharp = cv2.GaussianBlur(lap, (0, 0), max(5, min(w, h) // 28))
            sharp = sharp / max(float(sharp.max()), 1e-5)
            yy = np.linspace(0.15, 0.95, h, dtype=np.float32)[:, None]
            xx = np.linspace(-1.0, 1.0, w, dtype=np.float32)[None, :]
            center_prior = np.exp(-(xx ** 2) * 1.1)
            combined = 0.52 * sharp + 0.28 * yy + 0.20 * center_prior
            combined = cv2.GaussianBlur(combined, (0, 0), max(3, min(w, h) // 60))
            combined = (combined - combined.min()) / max(float(combined.max() - combined.min()), 1e-6)
            depth_u8 = (combined * 255).astype(np.uint8)

        if colorize:
            colored = cv2.cvtColor(cv2.applyColorMap(depth_u8, cv2.COLORMAP_INFERNO), cv2.COLOR_BGR2RGB)
            out_img = Image.fromarray(colored, mode="RGB").convert("RGBA")
        else:
            out_img = Image.fromarray(depth_u8, mode="L").convert("RGBA")

    saved = _save_project_image(cid, f"{src.stem}_深度图", out_img, db_path)
    return {**saved, "engine": engine}


# ==============================================================================
# 7. Unified Image-to-3D Adapter (Local Hunyuan3D-2mini / TripoSR / Cloud API)
# ==============================================================================

def run_image_to_3d(body: dict, db_path: Path = DB_PATH) -> dict:
    cid = str(body.get("cid") or "").strip()
    src = _resolve_local_image(body.get("img") or "")
    cfg = get_engine_config(db_path)
    provider = str(body.get("provider") or cfg["model3d_provider"] or "local_hunyuan3d")
    endpoint = str(body.get("endpoint") or cfg["model3d_endpoint"] or "http://127.0.0.1:8081").rstrip("/")
    api_key = str(body.get("api_key") or cfg["model3d_api_key"] or "").strip()

    project = find_project(cid, db_path)
    out_dir = project / "03_源文件_PSD_AI_Blender" / "3D模型"
    out_dir.mkdir(parents=True, exist_ok=True)
    ts = datetime.datetime.now().strftime("%H%M%S")
    out_glb = out_dir / f"{sanitize_filename(src.stem, 50)}_{ts}.glb"

    if provider in ("local_hunyuan3d", "local_triposr"):
        # Standard HTTP worker contract (compatible with Hunyuan3D-2 api_server.py: POST /generate with base64 image -> GLB bytes)
        img_b64 = base64.b64encode(src.read_bytes()).decode("ascii")
        try:
            r = requests.post(
                f"{endpoint}/generate",
                json={"image": img_b64, "octree_resolution": 256, "num_inference_steps": 20, "texture": False},
                timeout=300,
            )
        except requests.RequestException:
            raise ValueError(
                f"未检测到本地 3D 推理服务（{endpoint}）。\n"
                "提示：你可直接把任意 .glb / .obj / .stl 拖进画布使用 3D 交互展台；"
                "若需本机运行混元 3D-2mini，请在「引擎设置」查看 D 盘启动指引，或切换为云端混元 3D / Tripo API。"
            )
        if not r.ok or len(r.content) < 100:
            raise ValueError(f"本地 3D 服务返回异常（HTTP {r.status_code}）：{r.text[:180]}")
        out_glb.write_bytes(r.content)
    elif provider in ("cloud_hunyuan3d", "cloud_tripo"):
        if not api_key or not endpoint.startswith("http"):
            raise ValueError("请在「引擎设置」填写云端 3D 接口地址与 API Key")
        img_b64 = base64.b64encode(src.read_bytes()).decode("ascii")
        r = requests.post(
            endpoint,
            headers={"Authorization": f"Bearer {api_key}"},
            json={"image": img_b64, "format": "glb"},
            timeout=180,
        )
        if not r.ok:
            raise ValueError(f"云端 3D 接口错误（HTTP {r.status_code}）：{r.text[:180]}")
        if "application/json" in r.headers.get("Content-Type", ""):
            j = r.json()
            glb_url = j.get("glb_url") or j.get("url") or (j.get("data") or {}).get("glb_url")
            if not glb_url:
                raise ValueError("云端接口未返回 GLB 下载地址")
            out_glb.write_bytes(requests.get(glb_url, timeout=120).content)
        else:
            out_glb.write_bytes(r.content)
    else:
        raise ValueError(f"不支持的 3D 生成引擎：{provider}")

    rel = out_glb.resolve().relative_to(BASE_DIR.resolve()).as_posix()
    return {"rel": rel, "url": "/media/" + rel, "name": out_glb.name, "size_kb": round(out_glb.stat().st_size / 1024, 1), "provider": provider}


# ==============================================================================
# 8. Text-to-3D Unified Adapter (Hunyuan3D / Cloud API + Parametric Primitive Fallback)
# ==============================================================================

def _build_parametric_glb(prompt: str, out_glb: Path) -> dict:
    """Instant offline cross-platform 3D blank model builder via trimesh for fast layout/3-view testing."""
    import trimesh

    text = prompt.lower()
    if any(k in text for k in ("瓶", "bottle", "罐", "can", "杯", "cup", "mug")):
        body = trimesh.creation.cylinder(radius=0.38, height=1.1, sections=48)
        if any(k in text for k in ("瓶", "bottle")):
            neck = trimesh.creation.cylinder(radius=0.14, height=0.35, sections=36)
            neck.apply_translation([0, 0, 0.72])
            cap = trimesh.creation.cylinder(radius=0.16, height=0.14, sections=36)
            cap.apply_translation([0, 0, 0.94])
            mesh = trimesh.util.concatenate([body, neck, cap])
        else:
            mesh = body
        mesh.apply_transform(trimesh.transformations.rotation_matrix(-np.pi / 2, [1, 0, 0]))
    elif any(k in text for k in ("ip", "公仔", "玩偶", "盲盒", "吉祥物", "角色", "character", "mascot", "球")):
        head = trimesh.creation.icosphere(subdivisions=3, radius=0.45)
        head.apply_translation([0, 0.42, 0])
        torso = trimesh.creation.capsule(height=0.42, radius=0.30, count=[24, 24])
        torso.apply_transform(trimesh.transformations.rotation_matrix(np.pi / 2, [1, 0, 0]))
        torso.apply_translation([0, -0.18, 0])
        ear_l = trimesh.creation.icosphere(subdivisions=2, radius=0.14)
        ear_l.apply_translation([-0.34, 0.76, 0])
        ear_r = trimesh.creation.icosphere(subdivisions=2, radius=0.14)
        ear_r.apply_translation([0.34, 0.76, 0])
        base = trimesh.creation.cylinder(radius=0.46, height=0.08, sections=40)
        base.apply_transform(trimesh.transformations.rotation_matrix(np.pi / 2, [1, 0, 0]))
        base.apply_translation([0, -0.58, 0])
        mesh = trimesh.util.concatenate([head, torso, ear_l, ear_r, base])
    elif any(k in text for k in ("徽章", "印章", "奖牌", "币", "badge", "medal", "coin")):
        mesh = trimesh.creation.cylinder(radius=0.55, height=0.10, sections=64)
    elif any(k in text for k in ("袋", "pouch", "bag", "提袋")):
        mesh = trimesh.creation.box(extents=[0.82, 1.05, 0.24])
    else:
        # Default packaging gift box
        mesh = trimesh.creation.box(extents=[0.85, 1.0, 0.55])

    mesh.visual.vertex_colors = np.array([232, 238, 246, 255], dtype=np.uint8)
    scene = trimesh.Scene([mesh])
    scene.export(str(out_glb), file_type="glb")
    return {"vertices": int(len(mesh.vertices)), "faces": int(len(mesh.faces))}


def run_text_to_3d(body: dict, db_path: Path = DB_PATH) -> dict:
    cid = str(body.get("cid") or "").strip()
    prompt = str(body.get("prompt") or "").strip()
    if not prompt:
        raise ValueError("请输入 3D 模型描述词（例如：国潮卡通公仔盲盒 / 方形礼盒包装 / 陶瓷马克杯）")
    cfg = get_engine_config(db_path)
    provider = str(body.get("provider") or "parametric_blank").strip()
    endpoint = str(body.get("endpoint") or cfg["model3d_endpoint"] or "http://127.0.0.1:8081").rstrip("/")
    api_key = str(body.get("api_key") or cfg["model3d_api_key"] or "").strip()

    project = find_project(cid, db_path)
    out_dir = project / "03_源文件_PSD_AI_Blender" / "3D模型"
    out_dir.mkdir(parents=True, exist_ok=True)
    ts = datetime.datetime.now().strftime("%H%M%S")
    out_glb = out_dir / f"{sanitize_filename(prompt, 36)}_{ts}.glb"

    stats = {"vertices": 0, "faces": 0}
    if provider == "parametric_blank":
        stats = _build_parametric_glb(prompt, out_glb)
    elif provider in ("local_hunyuan3d", "local_triposr"):
        try:
            r = requests.post(
                f"{endpoint}/generate",
                json={"text": prompt, "prompt": prompt, "octree_resolution": 256, "num_inference_steps": 20},
                timeout=300,
            )
        except requests.RequestException:
            raise ValueError(
                f"未检测到本地混元 3D 推理服务（{endpoint}）。\n"
                "提示：你可以先选「⚡ 本机秒出参数化 3D 白模」立即体验 3D 展台与四视图，等下载完混元 3D 权重启动服务后无缝切回「本地混元 3D」。"
            )
        if not r.ok or len(r.content) < 100:
            raise ValueError(f"本地 3D 服务返回异常（HTTP {r.status_code}）：{r.text[:180]}")
        out_glb.write_bytes(r.content)
    elif provider in ("cloud_hunyuan3d", "cloud_tripo"):
        if not api_key or not endpoint.startswith("http"):
            raise ValueError("请在「⚙ 引擎」填写云端 3D 接口地址与 API Key")
        r = requests.post(
            endpoint,
            headers={"Authorization": f"Bearer {api_key}"},
            json={"prompt": prompt, "format": "glb"},
            timeout=180,
        )
        if not r.ok:
            raise ValueError(f"云端 3D 接口错误（HTTP {r.status_code}）：{r.text[:180]}")
        if "application/json" in r.headers.get("Content-Type", ""):
            j = r.json()
            glb_url = j.get("glb_url") or j.get("url") or (j.get("data") or {}).get("glb_url")
            if not glb_url:
                raise ValueError("云端接口未返回 GLB 下载地址")
            out_glb.write_bytes(requests.get(glb_url, timeout=120).content)
        else:
            out_glb.write_bytes(r.content)
    else:
        raise ValueError(f"不支持的 3D 生成模式：{provider}")

    rel = out_glb.resolve().relative_to(BASE_DIR.resolve()).as_posix()
    return {
        "rel": rel,
        "url": "/media/" + rel,
        "name": out_glb.name,
        "size_kb": round(out_glb.stat().st_size / 1024, 1),
        "provider": provider,
        **stats,
    }
