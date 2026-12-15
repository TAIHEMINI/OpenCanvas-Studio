# -*- coding: utf-8 -*-
"""
OpenCanvas Studio · Native Cross-Platform Desktop Client (Windows WebView2 / macOS WKWebView).
Double-click launcher with embedded local server, zero browser chrome, and automatic clean shutdown.
"""
from __future__ import annotations

import os
import platform
import shutil
import socket
import subprocess
import sys
import threading
import time
import urllib.request
import webbrowser
from pathlib import Path


def _base_dir() -> Path:
    if getattr(sys, "frozen", False):
        return Path(sys.executable).resolve().parent
    return Path(__file__).resolve().parent


BASE_DIR = _base_dir()
DESKTOP_DEPS = BASE_DIR / ".desktop_deps"
SCRIPTS_DIR = (Path(getattr(sys, "_MEIPASS", BASE_DIR)) / "scripts") if getattr(sys, "frozen", False) else (BASE_DIR / "scripts")

for _p in (str(DESKTOP_DEPS), str(SCRIPTS_DIR)):
    if _p not in sys.path and Path(_p).exists():
        sys.path.insert(0, _p)


def _find_free_port(preferred: int = 18766) -> int:
    for port in (preferred, 0):
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
            try:
                s.bind(("127.0.0.1", port))
                return s.getsockname()[1]
            except OSError:
                continue
    return preferred


def _wait_ready(url: str, timeout: float = 12.0) -> bool:
    deadline = time.time() + timeout
    while time.time() < deadline:
        try:
            with urllib.request.urlopen(url, timeout=1.0) as r:
                if r.status == 200:
                    return True
        except Exception:
            time.sleep(0.15)
    return False


def _launch_standalone_browser_fallback(url: str) -> bool:
    """Fallback standalone borderless app window via Edge / Chrome --app mode."""
    profile_dir = BASE_DIR / "data" / "app_profile"
    profile_dir.mkdir(parents=True, exist_ok=True)
    candidates = []
    if platform.system() == "Windows":
        candidates = [
            r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
            r"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
            r"C:\Program Files\Google\Chrome\Application\chrome.exe",
        ]
    elif platform.system() == "Darwin":
        candidates = [
            "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
            "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
        ]
    for exe in candidates:
        if Path(exe).exists():
            proc = subprocess.Popen([
                exe,
                f"--app={url}",
                f"--user-data-dir={profile_dir}",
                "--window-size=1440,900",
                "--no-first-run",
                "--no-default-browser-check",
            ])
            proc.wait()
            return True
    return False


def main():
    import open_server

    port = _find_free_port(open_server.DEFAULT_PORT)
    # Bind 0.0.0.0 so LAN sharing (QR code for iPad / teammate browser on same Wi-Fi) works seamlessly
    server = open_server.create_server(port=port, host="0.0.0.0")
    srv_thread = threading.Thread(target=server.serve_forever, daemon=True)
    srv_thread.start()

    url = f"http://127.0.0.1:{port}/"
    _wait_ready(f"{url}api/open/workspace", timeout=12.0)

    # Keep WebView2 user-data inside project folder (never fills C: drive)
    wv_profile = BASE_DIR / "data" / "webview_profile"
    wv_profile.mkdir(parents=True, exist_ok=True)
    os.environ.setdefault("WEBVIEW2_USER_DATA_FOLDER", str(wv_profile))

    try:
        import webview

        webview.settings["ALLOW_DOWNLOADS"] = True
        icon_path = BASE_DIR / "assets" / ("icon.ico" if platform.system() == "Windows" else "icon.png")
        win = webview.create_window(
            title="OpenCanvas Studio",
            url=url,
            width=1420,
            height=880,
            min_size=(1060, 660),
            resizable=True,
            background_color="#F6F7F9",
            confirm_close=False,
        )
        start_kwargs = {
            "private_mode": False,
            "storage_path": str(wv_profile),
        }
        if platform.system() == "Windows":
            start_kwargs["gui"] = "edgechromium"
        if icon_path.exists() and platform.system() != "Darwin":
            start_kwargs["icon"] = str(icon_path)
        webview.start(**start_kwargs)
    except Exception as e:
        print(f"[OpenCanvas Desktop] pywebview unavailable ({e}), falling back to app-window mode...")
        if not _launch_standalone_browser_fallback(url):
            webbrowser.open(url)
            try:
                while srv_thread.is_alive():
                    time.sleep(0.5)
            except KeyboardInterrupt:
                pass
    finally:
        try:
            server.shutdown()
            server.server_close()
        except Exception:
            pass


if __name__ == "__main__":
    main()
