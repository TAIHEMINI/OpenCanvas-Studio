@echo off
chcp 65001 >nul
title OpenCanvas Studio (Open-Source Edition)
cd /d "%~dp0"

echo ========================================================
echo   OpenCanvas Studio - Infinite Design Canvas (Open)
echo ========================================================
echo.

where python >nul 2>nul
if errorlevel 1 (
    echo [ERROR] Python 3.10+ not found. Please install Python first:
    echo         https://www.python.org/downloads/
    pause
    exit /b 1
)

if not exist ".venv" (
    echo [1/3] Creating local Python virtual environment .venv ...
    python -m venv .venv
)

call ".venv\Scripts\activate.bat"

python -c "import PIL" >nul 2>nul
if errorlevel 1 (
    echo [2/3] Installing dependencies from requirements.txt ...
    pip install --upgrade pip
    pip install -r requirements.txt
)

echo [3/3] Starting OpenCanvas Studio on http://127.0.0.1:18766/ ...
echo       Close this window anytime to stop the local server.
echo.
python "scripts\open_server.py" 18766 --open
pause
