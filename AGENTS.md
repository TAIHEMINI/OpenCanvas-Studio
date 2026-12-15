# AI Agent Canvas Control Playbook (`AGENTS.md`)

When operating on this canvas workspace, **DO NOT waste turns clicking DOM buttons, opening modals, or repeatedly taking screenshots** just to inspect state, move nodes, or export artboards.

Use the built-in **Headless Agent CLI** (`scripts/canvas_agent_cli.py`) or local HTTP API (`http://127.0.0.1:18766` / `18765`) directly.

## 1. Zero-Click Direct Commands (Always Prefer These)

```bash
# List all projects and artboard counts
python scripts/canvas_agent_cli.py projects

# Get compact JSON map of artboards, coordinates, and nodes
python scripts/canvas_agent_cli.py summary <PROJECT_ID>

# Export an existing artboard WITHOUT touching layout (0.5s, zero browser clicks!)
python scripts/canvas_agent_cli.py export <PROJECT_ID> --board 0 --format png --scale 2
python scripts/canvas_agent_cli.py export <PROJECT_ID> --all --format pdf
python scripts/canvas_agent_cli.py export <PROJECT_ID> --all --format pptx
python scripts/canvas_agent_cli.py export <PROJECT_ID> --board 0 --format psd

# Concurrency-safe atomic canvas patch (safe for 6 parallel agents, zero 409 conflicts!)
python scripts/canvas_agent_cli.py patch <PROJECT_ID> --agent layout --json '{"patch_nodes":[{"id":"node_1","x":120,"y":80}]}'

# Run local AI tools directly (cutout / upscale / lineart / depth / svg / vision)
python scripts/canvas_agent_cli.py tool <PROJECT_ID> --op cutout --img "projects/.../hero.jpg"

# Convert any local file (PNG/JPG/PDF/PSD/SVG/GLB/WebP/CMYK)
python scripts/canvas_agent_cli.py convert "path/to/file.png" --to pdf --cid <PROJECT_ID>
```

## 2. Browser Fast-Bridge (Only If Visual Inspection Is Needed)

If you already have `/studio/` open in a browser, call `window.OpenCanvasAgent` directly instead of hunting buttons:
- `await window.OpenCanvasAgent.summary()`
- `await window.OpenCanvasAgent.exportBoard({ artboard_index: 0, format: 'png', scale: 2 })`
- `await window.OpenCanvasAgent.patch({ patch_nodes: [...], reload: true })`

## 3. Multi-Agent Parallel Safety Rules

- Multiple agents working simultaneously MUST use `canvas_agent_cli.py patch` (backed by SQLite `BEGIN IMMEDIATE`), NEVER overwrite the entire `canvas_json` file directly.
- Assign disjoint `artboard_id` or `node_id` prefixes per agent (e.g., `vis_*`, `lay_*`, `copy_*`, `m3d_*`) so parallel writes never collide semantically.
- Only read exported PNG images at the final QA stage to visually verify alignment, contrast, and zero overlap.
