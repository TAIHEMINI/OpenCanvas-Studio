#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"

echo "========================================================"
echo "  OpenCanvas Studio - Infinite Design Canvas (macOS)"
echo "========================================================"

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
  echo "[1/3] Creating local venv .venv_mac ..."
  "$PY_BIN" -m venv .venv_mac
fi

source .venv_mac/bin/activate

if ! python -c "import PIL" >/dev/null 2>&1; then
  echo "[2/3] Installing requirements.txt ..."
  pip install --upgrade pip
  pip install -r requirements.txt
fi

echo "[3/3] Starting OpenCanvas Studio at http://127.0.0.1:18766/ ..."
python scripts/open_server.py 18766 --open
