@echo off
chcp 65001 >nul
title OpenCanvas Studio Desktop
cd /d "%~dp0"

where python >nul 2>nul
if errorlevel 1 (
    echo [ERROR] Python 3.10+ not found. Please install Python from https://www.python.org/downloads/
    pause
    exit /b 1
)

if not exist ".desktop_deps\webview" (
    echo [Setup] Installing native desktop window engine pywebview into local .desktop_deps ...
    set "TEMP=%~dp0_tmp"
    set "TMP=%~dp0_tmp"
    set "PIP_CACHE_DIR=%~dp0_tmp\pip"
    mkdir "%~dp0_tmp\pip" >nul 2>nul
    python -m pip install --no-cache-dir --target "%~dp0.desktop_deps" pywebview
    rmdir /s /q "%~dp0_tmp" >nul 2>nul
)

start "" pythonw "%~dp0desktop_app.py"
