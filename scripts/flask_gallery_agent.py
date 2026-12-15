#!/usr/bin/env python3
"""
Lightweight zero-copy Flask (or stdlib fallback) image gallery server for remote GPU machines.
Run on the server storing your CV images, forward the port via SSH tunnel to your PC / DSH host:
    python3 flask_gallery_agent.py --dir /path/to/images --port 5050
    ssh -L 5050:127.0.0.1:5050 user@gpu-server

Endpoints:
  GET /                       -> Simple searchable web gallery (click to zoom)
  GET /api/list?path=&q=      -> JSON list of images for DSH HTML Deck media picker
  GET /<relative/image.jpg>   -> Serves the raw image without copying
"""
import argparse
import json
import mimetypes
import os
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, unquote, urlparse

IMAGE_EXTS = {".png", ".jpg", ".jpeg", ".webp", ".gif", ".bmp", ".svg"}


def scan_images(root: Path, subpath: str = "", query: str = "", limit: int = 500):
    base = root.resolve()
    target = (base / subpath).resolve() if subpath else base
    if base != target and base not in target.parents:
        return []
    if not target.exists():
        return []
    q = query.strip().lower()
    results = []
    for dirpath, dirnames, filenames in os.walk(target):
        dirnames[:] = sorted(d for d in dirnames if not d.startswith("."))
        for fname in sorted(filenames):
            if Path(fname).suffix.lower() not in IMAGE_EXTS:
                continue
            full = Path(dirpath) / fname
            rel = full.relative_to(base).as_posix()
            if q and q not in rel.lower():
                continue
            results.append({"name": fname, "relPath": rel})
            if len(results) >= limit:
                return results
    return results


GALLERY_HTML = """<!DOCTYPE html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>CV Image Gallery</title>
<style>
body{margin:0;font-family:system-ui,sans-serif;background:#0f172a;color:#f8fafc;padding:20px}
.bar{display:flex;gap:10px;margin-bottom:16px;align-items:center}
input{padding:8px 12px;border-radius:8px;border:1px solid #334155;background:#1e293b;color:#fff;width:320px}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:12px}
.card{background:#1e293b;border:1px solid #334155;border-radius:10px;overflow:hidden;cursor:pointer}
.card img{width:100%;height:170px;object-fit:cover;display:block}
.cap{padding:8px 10px;font-size:12px;color:#cbd5e1;word-break:break-all}
</style></head><body>
<div class="bar"><strong>CV Image Gallery</strong><input id="q" placeholder="筛选路径或文件名..." /><span id="cnt"></span></div>
<div id="grid" class="grid"></div>
<script>
const params = new URLSearchParams(location.search);
const qInput = document.getElementById('q');
qInput.value = params.get('q') || '';
async function load() {
  const path = params.get('path') || '';
  const r = await fetch('/api/list?path=' + encodeURIComponent(path) + '&q=' + encodeURIComponent(qInput.value));
  const data = await r.json();
  document.getElementById('cnt').textContent = data.images.length + ' 张图';
  document.getElementById('grid').innerHTML = data.images.map(it =>
    `<div class="card" onclick="window.open('/${encodeURI(it.relPath)}','_blank')"><img loading="lazy" src="/${encodeURI(it.relPath)}"><div class="cap">${it.relPath}</div></div>`
  ).join('');
}
qInput.addEventListener('input', load);
load();
</script></body></html>"""


def make_handler(root_dir: Path):
    base = root_dir.resolve()

    class GalleryHandler(BaseHTTPRequestHandler):
        def do_GET(self):
            parsed = urlparse(self.path)
            if parsed.path == "/" or parsed.path == "/index.html":
                body = GALLERY_HTML.encode("utf-8")
                self.send_response(200)
                self.send_header("Content-Type", "text/html; charset=utf-8")
                self.send_header("Content-Length", str(len(body)))
                self.end_headers()
                self.wfile.write(body)
                return

            if parsed.path == "/api/list":
                qs = parse_qs(parsed.query)
                sub = (qs.get("path") or [""])[0]
                q = (qs.get("q") or [""])[0]
                limit = int((qs.get("limit") or ["500"])[0])
                images = scan_images(base, sub, q, limit=min(2000, max(1, limit)))
                body = json.dumps({"images": images}, ensure_ascii=False).encode("utf-8")
                self.send_response(200)
                self.send_header("Content-Type", "application/json; charset=utf-8")
                self.send_header("Content-Length", str(len(body)))
                self.end_headers()
                self.wfile.write(body)
                return

            rel = unquote(parsed.path.lstrip("/"))
            target = (base / rel).resolve()
            if base != target and base not in target.parents:
                self.send_error(403)
                return
            if not target.is_file():
                self.send_error(404)
                return
            data = target.read_bytes()
            mime, _ = mimetypes.guess_type(str(target))
            self.send_response(200)
            self.send_header("Content-Type", mime or "application/octet-stream")
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)

        def log_message(self, fmt, *args):
            pass

    return GalleryHandler


def main():
    parser = argparse.ArgumentParser(description="Lightweight remote image gallery for DSH HTML Deck")
    parser.add_argument("--dir", required=True, help="Root directory containing images")
    parser.add_argument("--host", default="127.0.0.1", help="Bind host (default 127.0.0.1)")
    parser.add_argument("--port", type=int, default=5050, help="Bind port (default 5050)")
    args = parser.parse_args()
    root = Path(args.dir).resolve()
    if not root.is_dir():
        raise SystemExit(f"Directory not found: {root}")
    server = ThreadingHTTPServer((args.host, args.port), make_handler(root))
    print(f"Serving {root} at http://{args.host}:{args.port} (API: /api/list)")
    server.serve_forever()


if __name__ == "__main__":
    main()
