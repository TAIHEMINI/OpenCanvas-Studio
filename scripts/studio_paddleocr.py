"""Local PP-OCRv6 client and CPU worker. The worker runs in a project-local venv."""

import atexit
import json
import os
import subprocess
import sys
from functools import lru_cache
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Lock

ROOT = Path(__file__).resolve().parents[1]
MODELS = ROOT / "models" / "paddleocr"
TIERS = ("small", "medium")
LOCK = Lock()
WORKER = None


def stop_worker():
    global WORKER
    if WORKER is not None:
        if WORKER.poll() is None:
            WORKER.stdin.close()
            try:
                WORKER.wait(timeout=3)
            except subprocess.TimeoutExpired:
                WORKER.terminate()
                WORKER.wait()
        WORKER.stdout.close()
        WORKER = None


atexit.register(stop_worker)


def release_worker():
    with LOCK:
        stop_worker()


def recognize(image, tier, *, details=False):
    global WORKER
    if tier not in TIERS:
        raise ValueError("请选择 PP-OCRv6 Small 或 Medium")
    venv = MODELS.with_name("paddleocr-runtime")
    python = venv / ("Scripts/python.exe" if os.name == "nt" else "bin/python")
    if not python.is_file():
        raise ValueError("本机尚未安装 PaddleOCR 运行环境")
    with LOCK, TemporaryDirectory(prefix="studio-ocr-") as folder:
        source = Path(folder) / "input.png"
        image.save(source, format="PNG")
        if WORKER is None or WORKER.poll() is not None:
            stop_worker()
            env = os.environ.copy()
            # Windows Paddle native inference requires an ASCII path for model files.
            model_alias = venv.resolve().parent / "models"
            if os.name == "nt" and model_alias.is_dir() and model_alias.samefile(MODELS):
                env["STUDIO_PADDLEOCR_MODEL_PATH"] = str(model_alias)
            WORKER = subprocess.Popen(
                [str(python.resolve()), "-X", "utf8", str(Path(__file__).resolve())],
                stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True, encoding="utf-8",
                creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0), env=env,
            )
        try:
            WORKER.stdin.write(json.dumps({"image": str(source), "tier": tier, "details": details}) + "\n")
            WORKER.stdin.flush()
            response = json.loads(WORKER.stdout.readline())
        except (OSError, ValueError) as exc:
            stop_worker()
            raise ValueError("PaddleOCR 服务退出，请重试") from exc
        if response.get("error"):
            raise ValueError(response["error"])
        return response["lines"] if details else response["text"]


@lru_cache(maxsize=2)
def pipeline(tier):
    from paddleocr import PaddleOCR

    options = {}
    model_root = Path(os.environ.get("STUDIO_PADDLEOCR_MODEL_PATH", str(MODELS)))
    for key, suffix in (("text_detection", "det"), ("text_recognition", "rec")):
        name = f"PP-OCRv6_{tier}_{suffix}"
        directory = model_root / (name + "_infer")
        if not (directory / "inference.yml").is_file():
            raise ValueError(f"本机缺少模型 {name}")
        options[f"{key}_model_dir"] = str(directory)
        options[f"{key}_model_name"] = name
    return PaddleOCR(
        **options, use_doc_orientation_classify=False, use_doc_unwarping=False,
        use_textline_orientation=False, device="cpu", enable_mkldnn=False,
        cpu_threads=4, text_det_limit_side_len=1280 if tier == "small" else 1920,
        text_det_limit_type="max",
    )


def serve():
    os.environ["PADDLE_PDX_DISABLE_MODEL_SOURCE_CHECK"] = "True"
    with os.fdopen(os.dup(sys.stdout.fileno()), "w", encoding="utf-8") as channel:
        os.dup2(sys.stderr.fileno(), sys.stdout.fileno())
        sys.stdout = sys.stderr
        for line in sys.stdin:
            try:
                request = json.loads(line)
                result = pipeline(request["tier"]).predict(request["image"])
                response = {"text": "\n".join(text for page in result for text in page["rec_texts"])[:60000]}
                if request.get("details"):
                    response["lines"] = [
                        {"text": str(text), "score": float(score), "box": [int(value) for value in box]}
                        for page in result for text, score, box in
                        zip(page["rec_texts"], page["rec_scores"], page["rec_boxes"])
                    ]
            except Exception as exc:
                response = {"error": f"PP-OCRv6 识别失败：{exc}"}
            channel.write(json.dumps(response) + "\n")
            channel.flush()


if __name__ == "__main__":
    serve()
