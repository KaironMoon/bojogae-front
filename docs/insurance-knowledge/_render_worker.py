#!/usr/bin/env python3
"""Playwright Chromium render worker (runs inside bojogae-browser venv).

Reads a JSON job spec from stdin, serves the guide root over ThreadingHTTPServer,
runs DOM overflow audits on every guide in a single Chromium session, and renders
exact A4 PDFs to ASCII temporary paths. Prints JSON results to stdout.
"""

from __future__ import annotations

import http.server
import json
import sys
import threading
import time
from pathlib import Path

from playwright.sync_api import sync_playwright

AUDIT_JS = """() => {
  const pages = Array.from(document.querySelectorAll('.page'));
  return pages.map((p, idx) => {
    const pageOverflowY = Math.round(p.scrollHeight - p.clientHeight);
    const pageOverflowX = Math.round(p.scrollWidth - p.clientWidth);
    const body = p.querySelector('.page-body');
    const bodyOverflowY = body ? Math.round(body.scrollHeight - body.clientHeight) : 0;
    const clipped = [];
    p.querySelectorAll('.card, .card-soft, .card-accent, .card-accent2, .card-warn, .card-danger, .card-ok, .chart-box, .illu-frame, table.compare-table').forEach((el) => {
      const dy = Math.round(el.scrollHeight - el.clientHeight);
      if (dy > 3) {
        clipped.push({ tag: el.tagName, cls: String(el.className || ''), dy });
      }
    });
    return { page: idx + 1, pageOverflowY, pageOverflowX, bodyOverflowY, clipped };
  });
}"""


def main() -> int:
    sys.stdout.reconfigure(encoding="utf-8")
    job = json.loads(sys.stdin.read())
    serve_root = Path(job["serve_root"])
    items = job["items"]
    check_only = bool(job.get("check_only"))
    skip_audit = bool(job.get("skip_audit"))

    class QuietHandler(http.server.SimpleHTTPRequestHandler):
        def __init__(self, *args, **kwargs):
            super().__init__(*args, directory=str(serve_root), **kwargs)

        def log_message(self, *args):
            pass

    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), QuietHandler)
    port = srv.server_address[1]
    thread = threading.Thread(target=srv.serve_forever, daemon=True)
    thread.start()

    results = []
    try:
        with sync_playwright() as p:
            launch_kwargs = {"headless": True, "args": ["--no-sandbox", "--disable-gpu"]}
            try:
                browser = p.chromium.launch(**launch_kwargs)
            except Exception:
                edge_candidates = [
                    Path(r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"),
                    Path(r"C:\Program Files\Microsoft\Edge\Application\msedge.exe"),
                ]
                edge_bin = next((str(c) for c in edge_candidates if c.exists()), None)
                if not edge_bin:
                    raise
                browser = p.chromium.launch(executable_path=edge_bin, **launch_kwargs)
            try:
                page = browser.new_page(viewport={"width": 794, "height": 1123})
                for item in items:
                    slug = item["slug"]
                    rel_url = item["rel_url"]
                    tmp_pdf = item.get("tmp_pdf")
                    t0 = time.time()
                    entry = {"slug": slug, "ok": True, "audit": None, "pdf_ok": False, "pdf_bytes": 0, "error": None, "elapsed_s": 0.0}
                    try:
                        url = f"http://127.0.0.1:{port}/{rel_url}"
                        page.goto(url, wait_until="load", timeout=30000)
                        page.evaluate("() => document.fonts.ready")
                        page.wait_for_timeout(120)

                        if not skip_audit:
                            entry["audit"] = page.evaluate(AUDIT_JS)

                        if not check_only and tmp_pdf:
                            pdf_bytes = page.pdf(
                                path=tmp_pdf,
                                format="A4",
                                print_background=True,
                                prefer_css_page_size=True,
                                margin={"top": "0", "bottom": "0", "left": "0", "right": "0"},
                            )
                            entry["pdf_ok"] = Path(tmp_pdf).exists() and Path(tmp_pdf).stat().st_size > 0
                            entry["pdf_bytes"] = len(pdf_bytes) if pdf_bytes else Path(tmp_pdf).stat().st_size
                    except Exception as exc:
                        entry["ok"] = False
                        entry["error"] = f"{type(exc).__name__}: {exc}"
                    entry["elapsed_s"] = round(time.time() - t0, 2)
                    results.append(entry)
            finally:
                browser.close()
    finally:
        srv.shutdown()

    print(json.dumps({"results": results}, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
