#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"

PY_BIN=""
for cand in /opt/homebrew/bin/python3 /usr/local/bin/python3 python3; do
  if command -v "$cand" >/dev/null 2>&1; then
    PY_BIN="$cand"
    break
  fi
done

if [ -z "$PY_BIN" ]; then
  echo "[ERROR] Python 3.10+ not found. Run: brew install python"
  exit 1
fi

if [ ! -d ".venv_mac" ]; then
  "$PY_BIN" -m venv .venv_mac
fi
source .venv_mac/bin/activate

if ! python -c "import PIL, webview" >/dev/null 2>&1; then
  pip install --upgrade pip
  pip install -r requirements.txt pywebview
fi

python desktop_app.py
