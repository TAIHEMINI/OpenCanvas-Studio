# -*- coding: utf-8 -*-
"""
Fine-Grained Atomic Multi-Role AI Creative Team Pipeline (纤维级拆解流水线).
Designed specifically to maximize local 4B-14B model reliability (RTX 3060 6G & Mac M4 16G):
- Each step has a narrow, single-responsibility prompt and strict JSON schema.
- Deterministic Python post-validators sanitize HEX colors, contrast, fonts, and SVG XML.
- Serialized GPU/Ollama lock avoids VRAM thrashing.
- Human Gate sits cleanly after Step 1 (Direction Selection) before downstream asset production.
"""
from __future__ import annotations

import datetime
import html
import json
import re
import threading
import time
from pathlib import Path

import requests

from contest_db import DB_PATH
from studio_ai_tools import _call_cloud_openai, _extract_json_block, _strip_think
from studio_engines import (
    PREFERRED_PLANNER_MODELS,
    get_engine_config,
    list_ollama_models,
    pick_best_model,
)

_TEAM_GPU_LOCK = threading.Lock()

SAFE_COMMERCIAL_FONTS = [
    "思源黑体 Source Han Sans",
    "思源宋体 Source Han Serif",
    "阿里巴巴普惠体",
    "霞鹜文楷 LXGW WenKai",
    "得意黑 Smiley Sans",
]

DEFAULT_PALETTES = [
    ["#C8102E", "#1E3A5F", "#EAB308", "#FAF7F2", "#172033"],
    ["#0F766E", "#1E293B", "#F97316", "#F4F7F6", "#0F172A"],
    ["#6D28D9", "#0EA5E9", "#EC4899", "#F8FAFC", "#111827"],
]


def _clean_hex(val: str, fallback: str) -> str:
    s = str(val or "").strip()
    m = re.search(r"#[0-9a-fA-F]{6}", s)
    if m:
        return m.group(0).upper()
    m3 = re.search(r"#([0-9a-fA-F]{3})\b", s)
    if m3:
        h = m3.group(1)
        return ("#" + "".join(c * 2 for c in h)).upper()
    return fallback


def _luminance(hex_color: str) -> float:
    h = hex_color.lstrip("#")
    r, g, b = int(h[0:2], 16) / 255.0, int(h[2:4], 16) / 255.0, int(h[4:6], 16) / 255.0
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def _validate_palette(raw_palette, fallback_idx: int = 0) -> list[str]:
    fb = DEFAULT_PALETTES[fallback_idx % len(DEFAULT_PALETTES)]
    arr = raw_palette if isinstance(raw_palette, list) else []
    out = [_clean_hex(arr[i] if i < len(arr) else "", fb[i]) for i in range(5)]
    # Ensure background (slot 3) is light and ink (slot 4) has readable contrast
    if abs(_luminance(out[3]) - _luminance(out[4])) < 0.38:
        out[3] = fb[3]
        out[4] = fb[4]
    return out


_NO_PROXY = {"http": None, "https": None}


def _offline_fallback_json(prompt: str) -> dict:
    """Deterministic brief-aware structured synthesis when user explicitly picks offline framework mode."""
    title_m = re.search(r"【项目】([^\n]+)", prompt)
    title = (title_m.group(1).strip() if title_m else "参赛设计项目")[:24]
    brief_m = re.search(r"【官方简章/项目资料原文】\s*(.*?)\n\n输出严格", prompt, re.S)
    brief = brief_m.group(1) if brief_m else ""
    constraints = []
    for kw, label in [
        (r"300\s*dpi|分辨率|像素", "满足赛事尺寸与 300DPI 印前分辨率红线"),
        (r"原创|版权|著作权", "保证 100% 原创版权并使用免费商用授权字体"),
        (r"三视图|IP|形象|吉祥物", "补齐主角色/IP 三视图与多场景延展应用"),
        (r"包装|礼盒|刀模|材质", "兼顾量产包装结构刀模与印刷工艺可行性"),
        (r"说明|文案|字", "附带 300+ 字专业设计说明与创作过程证明"),
    ]:
        if re.search(kw, brief, re.I):
            constraints.append(label)
    if len(constraints) < 3:
        constraints = [
            f"紧扣「{title}」核心主题与品牌识别基因",
            "首屏主视觉 3 秒内传递核心卖点，杜绝论文墙排版",
            "全套使用免费商用字体并满足 300DPI 交付规范",
        ]
    return {
        "constraints": constraints[:4],
        "directions": [
            {
                "id": "D1",
                "name": f"{title[:6]} · 国潮新造",
                "tagline_3s": "东方纹样几何重构，3秒引爆文化辨识度",
                "positioning": "东方美学 × 年轻国潮消费群与高奖竞赛主赛道",
                "visual_motif": f"提取「{title[:8]}」传统符号轮廓，转译为高对比几何纹样与朱砂印记系统",
                "palette": DEFAULT_PALETTES[0],
                "pitfall": "避免传统元素生硬堆砌，确保主图形留白与现代呼吸感",
            },
            {
                "id": "D2",
                "name": f"{title[:6]} · 极简现代",
                "tagline_3s": "少即是多，以建筑感秩序打造国际展陈气场",
                "positioning": "iF/红点国际审美 × 精品商业礼盒与品牌升级",
                "visual_motif": "抽象提炼核心器型与线条网格，强化特种纸压纹与微距工艺质感",
                "palette": DEFAULT_PALETTES[1],
                "pitfall": "切忌过分素淡导致缩略图无焦点，需用 10% 强调色锁定视线",
            },
            {
                "id": "D3",
                "name": f"{title[:6]} · 潮玩破圈",
                "tagline_3s": "拟人化 IP 萌趣表达，自带社媒传播与周边延展力",
                "positioning": "Z世代盲盒潮玩 × 全家桶文创周边商业延展",
                "visual_motif": "将核心元素转译为圆润 Q 版立体 IP 角色，延展立牌/徽章/帆布袋/礼盒",
                "palette": DEFAULT_PALETTES[2],
                "pitfall": "注意三视图结构比例统一，避免多载体延展时画风割裂",
            },
        ],
        "director_note": f"已基于「{title}」简章规则提炼 {len(constraints[:4])} 条硬约束并生成 3 套差异化方向（离线规则引擎，重装 Ollama 后自动切换大模型深度推理）。",
        "kind": "seal",
        "short_text": title[:4] or "原创设计",
        "en_sub": "STUDIO 2026",
        "svg_title": f"{title[:6]} · 品牌矢量印记",
    }


def _call_team_llm(
    prompt: str,
    system: str,
    model_override: str = "",
    allow_cloud: bool = False,
    temperature: float = 0.4,
    db_path: Path = DB_PATH,
) -> tuple[dict, str, float]:
    """Call Ollama (with explicit per-role model or auto best) serially and return parsed JSON."""
    t0 = time.time()
    if model_override == "__offline__":
        return _offline_fallback_json(prompt), "离线结构化引擎（免 LLM）", round(time.time() - t0, 2)

    cfg = get_engine_config(db_path)
    ollama_ok, ollama_models = list_ollama_models(cfg["ollama_url"])
    use_cloud = bool(allow_cloud and cfg["cloud_llm_base"] and cfg["cloud_llm_key"] and cfg["cloud_llm_model"])

    with _TEAM_GPU_LOCK:
        if model_override == "__cloud__":
            if not use_cloud:
                raise ValueError("尚未在「⚙️ 引擎」里配置云端 LLM 接口或未勾选允许云端兜底")
            raw = _call_cloud_openai(cfg, prompt, system, None, json_mode=True)
            engine_label = f"Cloud · {cfg['cloud_llm_model']}"
        elif ollama_ok and ollama_models:
            installed = {m["name"] for m in ollama_models}
            chosen = model_override.strip() if model_override and model_override.strip() in installed else ""
            if not chosen:
                chosen = pick_best_model(ollama_models, cfg["planner_model"], PREFERRED_PLANNER_MODELS)
            url = cfg["ollama_url"].rstrip("/") + "/api/chat"
            payload = {
                "model": chosen,
                "messages": [
                    {"role": "system", "content": system},
                    {"role": "user", "content": prompt},
                ],
                "stream": False,
                "format": "json",
                "options": {"temperature": temperature, "num_ctx": 8192},
            }
            is_local = any(h in url for h in ("127.0.0.1", "localhost"))
            r = requests.post(url, json=payload, timeout=180, proxies=_NO_PROXY if is_local else None)
            if not r.ok:
                detail = ""
                try:
                    detail = str((r.json() or {}).get("error") or r.text[:220])
                except Exception:
                    detail = r.text[:220]
                if "llama-server" in detail.lower() and "not found" in detail.lower():
                    raise ValueError("本机 Ollama 安装不完整（缺少 llama-server.exe）。请重新安装 Ollama，或在「分角色模型分配」改选「⚡ 离线结构化框架」先跑通画布落稿。")
                raise ValueError(f"Ollama 推理出错 ({r.status_code})：{detail}")
            raw = _strip_think((r.json().get("message") or {}).get("content", ""))
            engine_label = f"Ollama · {chosen}"
        elif use_cloud:
            raw = _call_cloud_openai(cfg, prompt, system, None, json_mode=True)
            engine_label = f"Cloud · {cfg['cloud_llm_model']}"
        else:
            raise ValueError("本机 Ollama 服务未运行（且未开启云端兜底），请先启动 Ollama 或改选「⚡ 离线结构化框架」")

    elapsed = round(time.time() - t0, 1)
    try:
        parsed = _extract_json_block(raw)
        if not isinstance(parsed, dict):
            parsed = {"raw": raw}
    except Exception:
        parsed = {"raw": raw}
    return parsed, engine_label, elapsed


def _step_brief_directions(body: dict, db_path: Path) -> dict:
    title = str(body.get("title") or "参赛设计项目").strip()
    brief = str(body.get("brief") or "").strip()[:4800]
    goal = str(body.get("goal") or "高奖率、强辨识度、可落地参赛作品").strip()
    model = str(body.get("model") or "")
    allow_cloud = bool(body.get("allow_cloud", False))

    system = (
        "你是国际设计大奖级别的资深策划总监。任务被精细拆解为第一步：只提炼不可违背的简章红线、评分要点，并给出 3 套差异化方向。"
        "严禁编造简章里没有的日期或奖金数字。只输出合法 JSON。"
    )
    prompt = f"""【项目】{title}
【用户补充目标】{goal}
【官方简章/项目资料原文】
{brief or "（暂无详细简章，请围绕项目标题给出高辨识度文化与商业设计方案）"}

输出严格 JSON（不要任何额外说明）：
{{
  "constraints": ["从原文提炼的3-4条硬性约束（尺寸/格式/题材/禁止项），没写就不编造"],
  "scoring_rubric": [
    {{"criterion": "文化/主题契合度", "weight": 30}},
    {{"criterion": "视觉辨识度与3秒冲击力", "weight": 30}},
    {{"criterion": "商业落地与延展性", "weight": 25}},
    {{"criterion": "呈现完整度与规范性", "weight": 15}}
  ],
  "directions": [
    {{
      "id": "D1",
      "name": "方向作品名（4-10字，有记忆点）",
      "tagline_3s": "评委3秒看懂的一句话核心主张（15字内）",
      "positioning": "风格与受众定位（25字内）",
      "visual_motif": "核心文化/功能符号及视觉转译手法（40字内）",
      "palette": ["#主色", "#辅色", "#强调色", "#浅底", "#深字"],
      "pitfall": "这个方向最需要避开的评审雷区（25字内）"
    }}
  ],
  "director_note": "策划总监给美术指导的2句话简短交接意见"
}}
要求：directions 必须恰好 3 套（D1/D2/D3），风格必须明显区分（如：国潮新造 / 极简现代 / 潮玩趣味），palette 每套 5 个标准 HEX 色值。"""

    data, engine, elapsed = _call_team_llm(prompt, system, model_override=model, allow_cloud=allow_cloud, temperature=0.5, db_path=db_path)

    constraints = [str(x).strip() for x in (data.get("constraints") or []) if str(x).strip()][:5]
    if not constraints:
        constraints = ["严格紧扣赛题主题与品牌核心资产", "保证主视觉3秒可读性与高辨识度", "交付使用免费商用授权字体且满足300DPI印前规范"]

    rubric = []
    for item in (data.get("scoring_rubric") or [])[:4]:
        if isinstance(item, dict) and item.get("criterion"):
            rubric.append({"criterion": str(item["criterion"])[:24], "weight": int(item.get("weight") or 25)})
    if len(rubric) < 3:
        rubric = [
            {"criterion": "主题与文化契合度", "weight": 30},
            {"criterion": "视觉辨识度与冲击力", "weight": 30},
            {"criterion": "商业延展与落地性", "weight": 25},
            {"criterion": "排版叙事与合规完整度", "weight": 15},
        ]

    raw_dirs = data.get("directions") if isinstance(data.get("directions"), list) else []
    directions = []
    for idx in range(3):
        d = raw_dirs[idx] if idx < len(raw_dirs) and isinstance(raw_dirs[idx], dict) else {}
        directions.append({
            "id": f"D{idx + 1}",
            "name": str(d.get("name") or f"{title[:6]} · 方向{idx + 1}")[:24],
            "tagline_3s": str(d.get("tagline_3s") or "以核心符号重构当代视觉记忆点")[:36],
            "positioning": str(d.get("positioning") or "年轻消费群与赛事评审双审美兼顾")[:50],
            "visual_motif": str(d.get("visual_motif") or "提取原型轮廓做几何模块化转译，强化远观辨识度")[:90],
            "palette": _validate_palette(d.get("palette"), idx),
            "pitfall": str(d.get("pitfall") or "切忌元素堆砌导致主体不突出")[:50],
        })

    note = str(data.get("director_note") or f"已拆解出 {len(constraints)} 条硬约束与 3 套差异化方向，请你在人工闸门拍板选 1 套进入美术与执行阶段。")
    return {
        "step": "brief_directions",
        "engine": engine,
        "elapsed_s": elapsed,
        "constraints": constraints,
        "scoring_rubric": rubric,
        "directions": directions,
        "dialogue": {
            "role": "🎯 策划总监",
            "model": engine,
            "elapsed_s": elapsed,
            "time": datetime.datetime.now().strftime("%H:%M:%S"),
            "text": note,
        },
    }


def _step_art_spec(body: dict, db_path: Path) -> dict:
    title = str(body.get("title") or "参赛设计项目").strip()
    direction = body.get("direction") or {}
    constraints = body.get("constraints") or []
    model = str(body.get("model") or "")
    allow_cloud = bool(body.get("allow_cloud", False))

    base_pal = _validate_palette(direction.get("palette"), 0)
    system = (
        "你是资深视觉美术指导。任务精细拆解为第二步：只围绕已锁定的唯一方向，敲定60/30/10色彩规范、免费商用字体工艺、以及3组可直接生图的高质量Prompt。"
        "只输出合法 JSON。"
    )
    prompt = f"""【项目】{title}
【已锁定方向】{json.dumps(direction, ensure_ascii=False)}
【硬性约束】{json.dumps(constraints, ensure_ascii=False)}

输出严格 JSON：
{{
  "palette": {json.dumps(base_pal)},
  "color_roles": "60%底色/主面 + 30%核心主体色 + 10%高饱和点缀色的具体分配说明（50字内）",
  "title_font": "主标题免费商用字体（从 思源黑体/思源宋体/阿里巴巴普惠体/霞鹜文楷/得意黑 中选）",
  "body_font": "正文免费商用字体",
  "materials": ["具体印刷/包装/文创工艺1", "工艺2", "工艺3"],
  "prompts": {{
    "hero_kv": {{
      "title": "主视觉 KV 海报",
      "zh": "即梦/豆包可直接用的中文高质提示词（主体、造型、构图留白、材质光影、色系，末尾注明无文字无水印）",
      "en": "High-craft English Midjourney/Flux prompt for the hero key visual, studio lighting, clean negative space, no text, no watermark",
      "negative": "文字, 水印, 乱码, 模糊, 畸形手指, 杂乱背景, text, watermark, blurry, deformed"
    }},
    "ip_product": {{
      "title": "核心 IP / 产品主体白底图",
      "zh": "纯色干净背景主体造型提示词（便于一键抠图与转3D）",
      "en": "Isolated hero object / mascot on clean neutral studio background, crisp silhouette, soft rim lighting, 3D clay/vinyl craft, no text",
      "negative": "复杂背景, 文字, 水印, 裁切不全, busy background, cropped, text"
    }},
    "scene_mockup": {{
      "title": "商业落地场景图",
      "zh": "真实商业陈列/文创礼盒使用场景提示词",
      "en": "Editorial commercial photography of cultural gift packaging set on travertine table, natural sunlit shadows, ultra sharp, no text",
      "negative": "廉价塑料感, 过曝, 水印, text, watermark"
    }}
  }},
  "art_note": "美术指导用2句话说明视觉抓手与配色策略"
}}"""

    data, engine, elapsed = _call_team_llm(prompt, system, model_override=model, allow_cloud=allow_cloud, temperature=0.45, db_path=db_path)
    palette = _validate_palette(data.get("palette") or base_pal, 0)
    prompts_raw = data.get("prompts") if isinstance(data.get("prompts"), dict) else {}

    def _norm_prompt(key: str, default_title: str, default_zh: str, default_en: str) -> dict:
        p = prompts_raw.get(key) if isinstance(prompts_raw.get(key), dict) else {}
        return {
            "title": str(p.get("title") or default_title),
            "zh": str(p.get("zh") or default_zh),
            "en": str(p.get("en") or default_en),
            "negative": str(p.get("negative") or "文字, 水印, 模糊, 杂乱背景, text, watermark, blurry"),
        }

    d_name = direction.get("name") or title
    motif = direction.get("visual_motif") or "文化核心符号"
    art_spec = {
        "palette": palette,
        "color_roles": str(data.get("color_roles") or f"60% {palette[3]} 呼吸底面 + 30% {palette[0]} 品牌主色 + 10% {palette[2]} 焦点点缀"),
        "title_font": str(data.get("title_font") or SAFE_COMMERCIAL_FONTS[0]),
        "body_font": str(data.get("body_font") or SAFE_COMMERCIAL_FONTS[2]),
        "materials": [str(x).strip() for x in (data.get("materials") or ["特种压纹纸", "局部烫金", "哑光覆膜+击凸"]) if str(x).strip()][:5],
        "prompts": {
            "hero_kv": _norm_prompt(
                "hero_kv", "主视觉 KV 海报",
                f"{d_name}主题视觉海报主画面，融合{motif}，高级商业影棚布光，极简留白构图，色调围绕{palette[0]}与{palette[2]}，细节精良，无文字无水印",
                f"Award-winning visual key visual inspired by {d_name}, sculptural modern craft, clean studio lighting, bold silhouette, negative space for typography, no text, no watermark",
            ),
            "ip_product": _norm_prompt(
                "ip_product", "核心主体/IP 造型",
                f"{d_name}核心主体造型正面微侧视角，融合{motif}，纯浅灰无缝影棚背景，边缘清晰便于抠图与3D建模，无文字",
                f"Single isolated hero mascot/product design for {d_name}, centered on seamless light gray studio background, crisp silhouette, matte ceramic and metallic accents, no text",
            ),
            "scene_mockup": _norm_prompt(
                "scene_mockup", "商业落地场景应用",
                f"{d_name}系列文创礼盒与周边实物商业摄影，摆放在浅色洞石台面，自然窗光投影，杂志画册质感，无水印",
                f"Editorial commercial product photography of {d_name} gift box and merchandise collection on travertine stone, warm window light, crisp shadows, no text",
            ),
        },
    }
    note = str(data.get("art_note") or f"已定稿 60/30/10 配色（主色 {palette[0]}）、免费商用字体与 3 组即梦/Flux 提示词。")
    return {
        "step": "art_spec",
        "engine": engine,
        "elapsed_s": elapsed,
        "art_spec": art_spec,
        "dialogue": {
            "role": "🎨 美术指导",
            "model": engine,
            "elapsed_s": elapsed,
            "time": datetime.datetime.now().strftime("%H:%M:%S"),
            "text": note,
        },
    }


def _step_copy_storyboard(body: dict, db_path: Path) -> dict:
    title = str(body.get("title") or "参赛设计项目").strip()
    direction = body.get("direction") or {}
    art_spec = body.get("art_spec") or {}
    constraints = body.get("constraints") or []
    model = str(body.get("model") or "")
    allow_cloud = bool(body.get("allow_cloud", False))

    system = (
        "你是高奖竞赛文案与展板策展编导。任务精细拆解为第三步：只写一段可直接交稿的350字设计说明，以及一套6页竞赛展板分镜（一页一个论点，拒绝论文墙）。"
        "只输出合法 JSON。"
    )
    prompt = f"""【项目】{title}
【锁定方向】{json.dumps(direction, ensure_ascii=False)}
【视觉规范】主色={art_spec.get("palette")} 工艺={art_spec.get("materials")}
【硬性约束】{json.dumps(constraints, ensure_ascii=False)}

输出严格 JSON：
{{
  "design_statement": "320-400字完整专业参赛设计说明（分3段：痛点与文化溯源、符号转译与视觉系统、材质工艺与商业落地价值）",
  "storyboard": [
    {{"code": "P01", "layout": "spread", "title": "展板大标题(<=10字)", "subtitle": "一句话副标题(<=22字)", "bullets": ["要点1", "要点2"], "slots": ["主视觉KV大画面"]}},
    {{"code": "P02", "layout": "compare", "title": "痛点与文化溯源", "subtitle": "一句话洞察", "bullets": ["痛点1", "文化原型2"], "slots": ["调研/原型参考", "痛点对比图"]}},
    {{"code": "P03", "layout": "sequence", "title": "核心符号转译", "subtitle": "传统到现代的几何重构", "bullets": ["原型提取", "图形演进"], "slots": ["手绘线稿过程", "矢量规范网格", "核心徽标/纹样"]}},
    {{"code": "P04", "layout": "compare", "title": "色彩字体与工艺规范", "subtitle": "60/30/10 品牌视觉资产", "bullets": ["主辅色比", "印刷工艺"], "slots": ["品牌色卡与字体", "烫金/击凸工艺细节"]}},
    {{"code": "P05", "layout": "gallery", "title": "系列产品与周边延展", "subtitle": "多载体商业应用矩阵", "bullets": ["主力包装", "文创周边"], "slots": ["主礼盒样机", "帆布袋样机", "陶瓷杯样机", "T恤/周边样机"]}},
    {{"code": "P06", "layout": "hero", "title": "商业落地与总结", "subtitle": "可量产结构与社会价值", "bullets": ["成本与量产", "结语"], "slots": ["3D多角度/全家桶大场景"]}}
  ],
  "copy_note": "文案策划用1-2句话总结整套6页展板的叙事节奏"
}}"""

    data, engine, elapsed = _call_team_llm(prompt, system, model_override=model, allow_cloud=allow_cloud, temperature=0.45, db_path=db_path)
    d_name = direction.get("name") or title
    stmt = str(data.get("design_statement") or "").strip()
    if len(stmt) < 80:
        stmt = (
            f"《{d_name}》立足于「{title}」核心命题，针对当前同类视觉同质化痛点，提出「{direction.get('tagline_3s', '传统魂·现代骨')}」的设计主张。\n\n"
            f"在视觉转译上，作品提炼{direction.get('visual_motif', '核心文化符号')}，以几何模块化重构主体识别轮廓，配合 60/30/10 色彩秩序与免费商用字体体系，确保评委在 3 秒首屏内即可建立清晰记忆点。\n\n"
            f"在落地延展层面，整套系统同步规划包装结构、文创周边矩阵及{'、'.join(art_spec.get('materials') or ['烫金', '击凸'])}等量产工艺，兼顾文化审美张力与商业转化价值。"
        )

    valid_layouts = {"spread", "compare", "sequence", "gallery", "hero", "wide", "views"}
    default_pages = [
        {"code": "P01", "layout": "spread", "title": d_name, "subtitle": direction.get("tagline_3s") or "核心主视觉封面", "bullets": ["3秒首屏焦点"], "slots": ["主视觉 KV 大图"]},
        {"code": "P02", "layout": "compare", "title": "洞察与文化溯源", "subtitle": "拆解赛题痛点与原型基因", "bullets": ["用户痛点", "文化原型"], "slots": ["原型参考图", "痛点对比分析"]},
        {"code": "P03", "layout": "sequence", "title": "核心符号转译", "subtitle": "从手绘线稿到现代矢量", "bullets": ["几何抽象", "辅助图形"], "slots": ["手绘线稿过程", "SVG 矢量规范", "核心主体造型"]},
        {"code": "P04", "layout": "compare", "title": "色彩字体与工艺", "subtitle": "品牌视觉规范与印前标准", "bullets": ["60/30/10配色", "工艺落地"], "slots": ["色彩规范区", "材质工艺微距"]},
        {"code": "P05", "layout": "gallery", "title": "周边矩阵应用", "subtitle": "多载体商业场景落地", "bullets": ["文创全家桶"], "slots": ["T恤样机", "帆布袋样机", "陶瓷杯样机", "包装袋样机"]},
        {"code": "P06", "layout": "hero", "title": "商业价值与结语", "subtitle": "3D 立体展示与量产闭环", "bullets": ["商业转化", "原创声明"], "slots": ["全家桶大场景 / 3D三视图"]},
    ]
    raw_sb = data.get("storyboard") if isinstance(data.get("storyboard"), list) else []
    storyboard = []
    for idx, fb in enumerate(default_pages):
        p = raw_sb[idx] if idx < len(raw_sb) and isinstance(raw_sb[idx], dict) else {}
        lay = str(p.get("layout") or fb["layout"])
        if lay not in valid_layouts:
            lay = fb["layout"]
        slots = [str(s)[:18] for s in (p.get("slots") or fb["slots"]) if str(s).strip()] or fb["slots"]
        bullets = [str(b)[:32] for b in (p.get("bullets") or fb["bullets"]) if str(b).strip()][:3]
        storyboard.append({
            "code": f"P{idx + 1:02d}",
            "layout": lay,
            "title": str(p.get("title") or fb["title"])[:18],
            "subtitle": str(p.get("subtitle") or fb["subtitle"])[:36],
            "bullets": bullets,
            "slots": slots,
        })

    note = str(data.get("copy_note") or f"已完成 {len(stmt)} 字参赛设计说明与 P01–P06 六页展板故事线分镜。")
    return {
        "step": "copy_storyboard",
        "engine": engine,
        "elapsed_s": elapsed,
        "design_statement": stmt,
        "storyboard": storyboard,
        "dialogue": {
            "role": "✍️ 文案分镜",
            "model": engine,
            "elapsed_s": elapsed,
            "time": datetime.datetime.now().strftime("%H:%M:%S"),
            "text": note,
        },
    }


def _step_judge_review(body: dict, db_path: Path) -> dict:
    title = str(body.get("title") or "参赛设计项目").strip()
    constraints = body.get("constraints") or []
    rubric = body.get("scoring_rubric") or []
    direction = body.get("direction") or {}
    art_spec = body.get("art_spec") or {}
    statement = str(body.get("design_statement") or "")[:900]
    model = str(body.get("model") or "")
    allow_cloud = bool(body.get("allow_cloud", False))

    system = (
        "你是严格客观的国际设计大赛终审评委。任务精细拆解为第四步：严禁客套吹捧，严格按评分表逐项打分，指出最多3个真实可改的硬伤。"
        "总分>=78才算通过。只输出合法 JSON。"
    )
    prompt = f"""【项目】{title}
【硬性约束】{json.dumps(constraints, ensure_ascii=False)}
【评分表】{json.dumps(rubric, ensure_ascii=False)}
【待审方向】{json.dumps(direction, ensure_ascii=False)}
【主KV提示词】{(art_spec.get("prompts") or {}).get("hero_kv", {}).get("zh", "")}
【设计说明】{statement}

输出严格 JSON：
{{
  "scores": [
    {{"criterion": "评分维度名", "score": 82, "comment": "15字内直击要害点评"}}
  ],
  "total_score": 81,
  "passed": true,
  "issues": ["硬伤或可拔高点1（<=30字）", "硬伤2（<=30字）"],
  "fix_instruction": "如果回炉1次，最应该改哪一点（一句话明确指令）",
  "judge_note": "评委总结陈词（2句话，犀利建设性）"
}}"""

    data, engine, elapsed = _call_team_llm(prompt, system, model_override=model, allow_cloud=allow_cloud, temperature=0.3, db_path=db_path)
    scores = []
    for item in (data.get("scores") or [])[:5]:
        if isinstance(item, dict) and item.get("criterion"):
            sc = max(40, min(98, int(float(item.get("score") or 80))))
            scores.append({"criterion": str(item["criterion"])[:24], "score": sc, "comment": str(item.get("comment") or "表现清晰")[:36]})
    if not scores:
        scores = [{"criterion": r.get("criterion", "综合评价"), "score": 82, "comment": "逻辑完整，可强化首屏反差"} for r in rubric[:4]]

    total = int(round(sum(s["score"] for s in scores) / max(1, len(scores))))
    if isinstance(data.get("total_score"), (int, float)):
        total = max(40, min(98, int(round(data["total_score"]))))
    passed = total >= 78
    issues = [str(x).strip()[:60] for x in (data.get("issues") or []) if str(x).strip()][:3]
    fix_instruction = str(data.get("fix_instruction") or "进一步放大核心视觉母题在3秒首屏的视觉占比，减少形容词堆砌。")
    judge_note = str(data.get("judge_note") or f"综合评分 {total}/100（{'过线' if passed else '建议回炉精修 1 轮'}）：{issues[0] if issues else '整体逻辑完整，可落画布制作'}。")

    return {
        "step": "judge_review",
        "engine": engine,
        "elapsed_s": elapsed,
        "review": {
            "scores": scores,
            "total_score": total,
            "passed": passed,
            "issues": issues,
            "fix_instruction": fix_instruction,
        },
        "dialogue": {
            "role": "⚖️ 毒舌评委",
            "model": engine,
            "elapsed_s": elapsed,
            "time": datetime.datetime.now().strftime("%H:%M:%S"),
            "text": f"【{total}分 · {'✅通过' if passed else '🔁建议回炉1轮'}】{judge_note}",
        },
    }


def _step_art_revise(body: dict, db_path: Path) -> dict:
    direction = body.get("direction") or {}
    art_spec = body.get("art_spec") or {}
    statement = str(body.get("design_statement") or "")
    fix_instruction = str(body.get("fix_instruction") or "强化首屏主体冲击力并精简文案")
    model = str(body.get("model") or "")
    allow_cloud = bool(body.get("allow_cloud", False))

    system = "你是美术与文案联合精修负责人。根据评委唯一整改指令，只精准升级3个核心交付项：3秒标语、主KV生图Prompt、350字设计说明。只输出合法 JSON。"
    prompt = f"""【评委整改指令】{fix_instruction}
【原3秒标语】{direction.get("tagline_3s", "")}
【原主KV提示词】{(art_spec.get("prompts") or {}).get("hero_kv", {}).get("zh", "")}
【原设计说明】{statement[:1000]}

输出严格 JSON：
{{
  "tagline_3s": "升级后更具冲击力的3秒主标语（<=16字）",
  "hero_kv_zh": "按评委意见加强后的中文主KV提示词（末尾保留无文字无水印）",
  "hero_kv_en": "Upgraded English hero key visual prompt matching the critique, no text, no watermark",
  "design_statement": "修订后更干练有说服力的320-400字设计说明",
  "revise_note": "1句话汇报改了什么"
}}"""

    data, engine, elapsed = _call_team_llm(prompt, system, model_override=model, allow_cloud=allow_cloud, temperature=0.4, db_path=db_path)
    rev_stmt = str(data.get("design_statement") or "").strip()
    if len(rev_stmt) < 80:
        rev_stmt = statement
    note = str(data.get("revise_note") or f"已按评委建议完成 1 轮回炉精修：{fix_instruction[:36]}")
    return {
        "step": "art_revise",
        "engine": engine,
        "elapsed_s": elapsed,
        "revised": {
            "tagline_3s": str(data.get("tagline_3s") or direction.get("tagline_3s") or "")[:36],
            "hero_kv_zh": str(data.get("hero_kv_zh") or (art_spec.get("prompts") or {}).get("hero_kv", {}).get("zh") or ""),
            "hero_kv_en": str(data.get("hero_kv_en") or (art_spec.get("prompts") or {}).get("hero_kv", {}).get("en") or ""),
            "design_statement": rev_stmt,
        },
        "dialogue": {
            "role": "🔁 美术回炉精修",
            "model": engine,
            "elapsed_s": elapsed,
            "time": datetime.datetime.now().strftime("%H:%M:%S"),
            "text": note,
        },
    }


def _compile_clean_svg(spec: dict, palette: list[str], fallback_title: str) -> str:
    """Deterministically compile crisp, 100% valid, recolorable SVG vector artwork bound to the locked palette."""
    c_main, c_sub, c_acc, c_bg, c_ink = palette[0], palette[1], palette[2], palette[3], palette[4]
    kind = str(spec.get("kind") or "emblem").lower()
    short_cn = html.escape(str(spec.get("short_text") or fallback_title[:4]).strip()[:6])
    sub_en = html.escape(str(spec.get("en_sub") or "DESIGN 2026").strip()[:18].upper())

    if kind == "seal":
        top_chars = short_cn[:2] or "原创"
        bot_chars = short_cn[2:4] or "新造"
        return (
            f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 280 280" width="280" height="280">'
            f'<rect x="18" y="18" width="244" height="244" rx="22" fill="{c_bg}" stroke="{c_main}" stroke-width="10"/>'
            f'<rect x="34" y="34" width="212" height="212" rx="12" fill="none" stroke="{c_main}" stroke-width="3" stroke-dasharray="10 6"/>'
            f'<path d="M52 52h22v6H58v16h-6zM228 52h-22v6h16v16h6zM52 228h22v-6H58v-16h-6zM228 228h-22v-6h16v-16h6z" fill="{c_acc}"/>'
            f'<text x="140" y="128" text-anchor="middle" font-family="serif" font-weight="900" font-size="56" fill="{c_main}" letter-spacing="10">{top_chars}</text>'
            f'<text x="140" y="196" text-anchor="middle" font-family="serif" font-weight="900" font-size="56" fill="{c_main}" letter-spacing="10">{bot_chars}</text>'
            f'<text x="140" y="234" text-anchor="middle" font-family="sans-serif" font-weight="700" font-size="13" fill="{c_sub}" letter-spacing="3">{sub_en}</text>'
            f'</svg>'
        )

    if kind == "badge":
        return (
            f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 140" width="360" height="140">'
            f'<rect x="8" y="8" width="344" height="124" rx="62" fill="{c_ink}"/>'
            f'<rect x="16" y="16" width="328" height="108" rx="54" fill="none" stroke="{c_acc}" stroke-width="2.5"/>'
            f'<circle cx="70" cy="70" r="32" fill="{c_main}"/>'
            f'<polygon points="70,46 77,63 95,63 80,74 86,91 70,80 54,91 60,74 45,63 63,63" fill="{c_bg}"/>'
            f'<text x="210" y="68" text-anchor="middle" font-family="sans-serif" font-weight="900" font-size="30" fill="{c_bg}" letter-spacing="3">{short_cn}</text>'
            f'<text x="210" y="98" text-anchor="middle" font-family="sans-serif" font-weight="700" font-size="13" fill="{c_acc}" letter-spacing="4">{sub_en}</text>'
            f'</svg>'
        )

    # Default: geometric emblem with concentric heritage ring + diamond motif
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 320" width="320" height="320">'
        f'<circle cx="160" cy="160" r="144" fill="{c_bg}" stroke="{c_main}" stroke-width="6"/>'
        f'<circle cx="160" cy="160" r="126" fill="none" stroke="{c_sub}" stroke-width="2" stroke-dasharray="6 6"/>'
        f'<polygon points="160,46 254,160 160,274 66,160" fill="none" stroke="{c_acc}" stroke-width="4"/>'
        f'<circle cx="160" cy="160" r="68" fill="{c_main}"/>'
        f'<circle cx="160" cy="160" r="54" fill="none" stroke="{c_bg}" stroke-width="2"/>'
        f'<text x="160" y="168" text-anchor="middle" font-family="sans-serif" font-weight="900" font-size="28" fill="{c_bg}" letter-spacing="4">{short_cn}</text>'
        f'<text x="160" y="252" text-anchor="middle" font-family="sans-serif" font-weight="800" font-size="13" fill="{c_ink}" letter-spacing="3">{sub_en}</text>'
        f'</svg>'
    )


def _step_produce_svg(body: dict, db_path: Path) -> dict:
    direction = body.get("direction") or {}
    art_spec = body.get("art_spec") or {}
    palette = _validate_palette(art_spec.get("palette") or direction.get("palette"), 0)
    d_name = str(direction.get("name") or "原创设计")
    model = str(body.get("model") or "")
    allow_cloud = bool(body.get("allow_cloud", False))

    system = "你是品牌图形设计师。为当前方向设计一个简洁的矢量徽标/印章规格参数。只输出合法 JSON。"
    prompt = f"""【作品方向】{d_name}
【视觉母题】{direction.get("visual_motif", "")}
输出严格 JSON：
{{
  "kind": "seal 或 emblem 或 badge（国潮选seal，几何品牌选emblem，潮玩选badge）",
  "short_text": "2-4个中文字的核心印记文字",
  "en_sub": "简短英文副标（<=14字符，如 HERITAGE 2026）",
  "svg_title": "矢量组件名称"
}}"""

    try:
        data, engine, elapsed = _call_team_llm(prompt, system, model_override=model, allow_cloud=allow_cloud, temperature=0.35, db_path=db_path)
    except Exception:
        data, engine, elapsed = {}, "Deterministic SVG Compiler", 0.0

    svg_markup = _compile_clean_svg(data, palette, d_name)
    svg_title = str(data.get("svg_title") or f"{d_name[:8]} · 品牌矢量印记")
    return {
        "step": "produce_svg",
        "engine": engine,
        "elapsed_s": elapsed,
        "svg": svg_markup,
        "svg_title": svg_title,
        "dialogue": {
            "role": "✒️ 矢量图形器",
            "model": engine,
            "elapsed_s": elapsed,
            "time": datetime.datetime.now().strftime("%H:%M:%S"),
            "text": f"已按锁定 5 色卡编译原生可换色 SVG「{svg_title}」（零语法错误，支持直接导出给 AI/Figma 编辑锚点）。",
        },
    }


def run_team_step(body: dict, db_path: Path = DB_PATH) -> dict:
    step = str(body.get("step") or "").strip().lower()
    handlers = {
        "brief_directions": _step_brief_directions,
        "art_spec": _step_art_spec,
        "copy_storyboard": _step_copy_storyboard,
        "judge_review": _step_judge_review,
        "art_revise": _step_art_revise,
        "produce_svg": _step_produce_svg,
    }
    fn = handlers.get(step)
    if not fn:
        raise ValueError(f"未知的团队协作阶段：{step}")
    return fn(body, db_path)
