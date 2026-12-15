#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"

source .venv_mac/bin/activate 2>/dev/null || true
pip install pyinstaller pywebview

pyinstaller --noconfirm --clean --windowed \
  --name "OpenCanvas Studio" \
  --icon "assets/icon.png" \
  --distpath "build_dist/dist" \
  --workpath "build_dist/work" \
  --specpath "build_dist" \
  --add-data "scripts:scripts" \
  --add-data "assets:assets" \
  desktop_app.py

echo "Built macOS App Bundle at: build_dist/dist/OpenCanvas Studio.app"
