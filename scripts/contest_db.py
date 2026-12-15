# -*- coding: utf-8 -*-
"""Clean compatibility shim for OpenCanvas Studio open-source edition (re-exports open_db)."""
from open_db import (  # noqa: F401
    BASE_DIR,
    DB_PATH,
    INSP_IMG_DIR,
    WORKSPACE_DIR,
    ensure_open_schema as ensure_v4_schema,
    get_conn,
    load_config,
    sanitize_filename,
)
