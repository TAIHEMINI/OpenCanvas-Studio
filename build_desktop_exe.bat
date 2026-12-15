@echo off
chcp 65001 >nul
title Build OpenCanvas Studio.exe
cd /d "%~dp0"

set "TEMP=%~dp0build_dist\_tmp"
set "TMP=%~dp0build_dist\_tmp"
set "PIP_CACHE_DIR=%~dp0build_dist\_tmp\pip"
mkdir "%~dp0build_dist\_tmp\pip" >nul 2>nul

python -c "import PyInstaller" >nul 2>nul
if errorlevel 1 (
    echo [1/3] Installing PyInstaller into local .desktop_deps ...
    python -m pip install --no-cache-dir --target "%~dp0.desktop_deps" pyinstaller
)

echo [2/3] Packaging standalone OpenCanvas Studio desktop app ...
set "PYTHONPATH=%~dp0.desktop_deps;%~dp0scripts"
python -m PyInstaller ^
  --noconfirm --clean --windowed ^
  --name "OpenCanvas Studio" ^
  --icon "assets\icon.ico" ^
  --distpath "build_dist\dist" ^
  --workpath "build_dist\work" ^
  --specpath "build_dist" ^
  --add-data "scripts;scripts" ^
  --add-data "assets;assets" ^
  desktop_app.py

echo.
echo [3/3] Done! Check build_dist\dist\OpenCanvas Studio\OpenCanvas Studio.exe
pause
