#!/usr/bin/env python3
"""Validate (--dry-run) or publish the 14 insurance-knowledge guides to bojogae.net.

Uses per-guide streaming over SSH into `bojogae-app-1` matching the pattern in
`bojogae-backend/tools/publish_industry_news_batch.py`.
Default mode is `--dry-run`; pass `--publish` explicitly to touch production.
"""

from __future__ import annotations

import argparse
import base64
import json
import os
import subprocess
import sys
import tempfile
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent
MANIFEST_PATH = ROOT / "manifest.json"
BACKEND_LOCAL_DEV = (
    Path(r"E:\work\bojogae-backend\tools\local_dev")
    if Path(r"E:\work\bojogae-backend\tools\local_dev").exists()
    else Path(r"F:\work\bojogae-backend\tools\local_dev")
)
VALID_CATEGORIES = {"DESIGN_TIPS", "COVERAGE_GUIDE", "CLAIM_GUIDE", "POLICY_CHANGE", "REFERENCE", "CASE_STUDY"}
MAX_PDF_BYTES = 100 * 1024 * 1024
MAX_IMG_BYTES = 30 * 1024 * 1024

REMOTE_PUBLISH_ONE = r"""
import asyncio
import base64
from html import escape
import json
import sys

from common.database import close_pool, get_connection, open_pool
from services.board_service import BoardUpload, board_service

ADMIN_ID = 8


def build_html(title: str, summary: str, pdf_filename: str, tokens: list[str], alt_suffixes: list[str] | None = None) -> str:
    alt = escape(title, quote=True)
    lead = escape(summary)
    note = escape(f"하단 첨부파일({pdf_filename})을 다운로드하면 A4 인쇄용 고해상도 PDF로 바로 출력할 수 있습니다.")
    parts = []
    for idx, tok in enumerate(tokens, 1):
        suffix = alt_suffixes[idx - 1] if alt_suffixes and idx - 1 < len(alt_suffixes) else f"{idx}페이지"
        parts.append(
            f'<div><img src="/api/v1/board-images/{tok}" alt="{alt} {escape(suffix, quote=True)}" style="width: 100%"></div>'
        )
    imgs = "".join(parts)
    return f"<p><strong>{lead}</strong></p><p>{note}</p>{imgs}"


async def run_one(payload: dict) -> dict:
    await open_pool(min_size=1, max_size=2)
    try:
        tokens = []
        alt_suffixes = []
        for idx, img in enumerate(payload["images"], 1):
            img_bytes = base64.b64decode(img["b64"])
            uploaded = await board_service.upload_image(ADMIN_ID, img["name"], img_bytes, "image/png")
            tokens.append(uploaded["token"])
            alt_suffixes.append(img.get("alt_suffix") or f"{idx}페이지")

        pdf_bytes = base64.b64decode(payload["pdf_b64"])
        uploads = [BoardUpload(filename=payload["pdf_filename"], data=pdf_bytes)]
        html = build_html(payload["title"], payload["summary"], payload["pdf_filename"], tokens, alt_suffixes)

        update_post_id = payload.get("update_post_id")
        if update_post_id:
            post = await board_service.update_post(
                ADMIN_ID,
                "insurance-knowledge",
                int(update_post_id),
                payload["category"],
                payload["title"],
                html,
                False,
                [],
                uploads,
                content_format="HTML",
                target_audience="ALL",
            )
            return {"action": "updated", "id": post["id"], "title": post["title"], "image_count": len(tokens)}

        async with get_connection() as conn:
            existing = await (
                await conn.execute(
                    '''
                    SELECT id FROM board_posts
                    WHERE board_type = 'insurance-knowledge' AND NOT is_deleted AND title = %s
                    ORDER BY id DESC LIMIT 1
                    ''',
                    (payload["title"],),
                )
            ).fetchone()

        if existing:
            post = await board_service.update_post(
                ADMIN_ID,
                "insurance-knowledge",
                int(existing["id"]),
                payload["category"],
                payload["title"],
                html,
                False,
                [],
                uploads,
                content_format="HTML",
                target_audience="ALL",
            )
            return {"action": "updated_existing", "id": post["id"], "title": post["title"], "image_count": len(tokens)}

        post = await board_service.create_post(
            ADMIN_ID,
            "insurance-knowledge",
            payload["category"],
            payload["title"],
            html,
            False,
            uploads,
            content_format="HTML",
            target_audience="ALL",
        )
        return {"action": "created", "id": post["id"], "title": post["title"], "image_count": len(tokens)}
    finally:
        await close_pool()


def main() -> None:
    payload = json.loads(sys.stdin.read())
    res = asyncio.run(run_one(payload))
    print(json.dumps(res, ensure_ascii=False))


if __name__ == "__main__":
    main()
"""


def validate_guide(g: dict) -> dict:
    errors: list[str] = []
    slug = g["slug"]
    category = g.get("category", "")
    if category not in VALID_CATEGORIES:
        errors.append(f"Invalid category: {category}")
    if not g.get("title"):
        errors.append("Missing title")
    if not g.get("summary"):
        errors.append("Missing summary")

    pdf_path = ROOT / g["pdf_file"]
    if not pdf_path.exists():
        errors.append(f"PDF missing: {pdf_path}")
        pdf_size = 0
    else:
        pdf_size = pdf_path.stat().st_size
        if pdf_size == 0 or pdf_size > MAX_PDF_BYTES:
            errors.append(f"PDF invalid size: {pdf_size} bytes")

    pages_dir = ROOT / "pages" / slug
    pngs = sorted(pages_dir.glob("page_*.png")) if pages_dir.exists() else []
    expected = int(g["expected_pages"])
    if len(pngs) != expected:
        errors.append(f"PNG count mismatch: got {len(pngs)}, expected {expected}")
    total_png_bytes = 0
    for p in pngs:
        sz = p.stat().st_size
        total_png_bytes += sz
        if sz == 0 or sz > MAX_IMG_BYTES:
            errors.append(f"PNG invalid size ({p.name}): {sz} bytes")

    cover_name = None
    cover_count = 0
    cover_rel = g.get("cover_image")
    if cover_rel:
        cover_path = ROOT / cover_rel
        cover_name = cover_path.name
        if not cover_path.exists():
            errors.append(f"Cover image missing: {cover_path}")
        else:
            csz = cover_path.stat().st_size
            total_png_bytes += csz
            cover_count = 1
            if csz == 0 or csz > MAX_IMG_BYTES:
                errors.append(f"Cover image invalid size ({cover_path.name}): {csz} bytes")

    return {
        "slug": slug,
        "action": f"UPDATE Post #{g['update_post_id']}" if g.get("update_post_id") else "CREATE",
        "category": category,
        "title": g["title"],
        "pdf_file": pdf_path.name,
        "pdf_mb": round(pdf_size / (1024 * 1024), 2),
        "cover_image": cover_name,
        "png_count": len(pngs) + cover_count,
        "png_mb": round(total_png_bytes / (1024 * 1024), 2),
        "ok": len(errors) == 0,
        "errors": errors,
    }


def publish_one_remote(g: dict) -> dict:
    sys.path.insert(0, str(BACKEND_LOCAL_DEV))
    import sync_from_server as sfs  # type: ignore

    pdf_path = ROOT / g["pdf_file"]
    pngs = sorted((ROOT / "pages" / g["slug"]).glob("page_*.png"))
    images_payload = []
    if g.get("cover_image"):
        cover_path = ROOT / g["cover_image"]
        images_payload.append({
            "name": f"{g['slug']}_cover.png",
            "b64": base64.b64encode(cover_path.read_bytes()).decode("ascii"),
            "alt_suffix": "표지 썸네일",
        })
    for idx, p in enumerate(pngs, 1):
        images_payload.append({
            "name": f"{g['slug']}_{p.name}",
            "b64": base64.b64encode(p.read_bytes()).decode("ascii"),
            "alt_suffix": f"{idx}페이지",
        })

    payload = {
        "slug": g["slug"],
        "update_post_id": g.get("update_post_id"),
        "category": g["category"],
        "title": g["title"],
        "summary": g["summary"],
        "pdf_filename": pdf_path.name,
        "pdf_b64": base64.b64encode(pdf_path.read_bytes()).decode("ascii"),
        "images": images_payload,
    }

    payload_b64 = base64.b64encode(json.dumps(payload, ensure_ascii=False).encode("utf-8")).decode("ascii")
    script_b64 = base64.b64encode(REMOTE_PUBLISH_ONE.encode("utf-8")).decode("ascii")
    bootstrap = (
        "import base64, io, sys; "
        "raw = sys.stdin.buffer.read().decode('ascii'); "
        "s_b64, p_b64 = raw.split('|', 1); "
        "sys.stdin = io.StringIO(base64.b64decode(p_b64).decode('utf-8')); "
        "exec(base64.b64decode(s_b64).decode('utf-8'), {'__name__': '__main__'})"
    )
    stdin_blob = f"{script_b64}|{payload_b64}"

    host, port, user, pw = sfs._resolve_remote_credentials()
    with tempfile.NamedTemporaryFile("w", suffix=".cmd", delete=False) as f:
        f.write(f"@echo off\r\necho {pw}\r\n")
        askpass = f.name
    try:
        env = os.environ.copy()
        env["SSH_ASKPASS"] = askpass
        env["SSH_ASKPASS_REQUIRE"] = "force"
        env["DISPLAY"] = "dummy:0"
        proc = subprocess.run(
            [
                "ssh",
                "-o", "StrictHostKeyChecking=accept-new",
                "-o", "ConnectTimeout=20",
                "-p", str(port),
                f"{user}@{host}",
                f'docker exec -i bojogae-app-1 python3 -c "{bootstrap}"',
            ],
            input=stdin_blob,
            capture_output=True,
            text=True,
            encoding="utf-8",
            env=env,
            timeout=240,
        )
        if proc.returncode != 0:
            raise RuntimeError(f"SSH failed for {g['slug']}: {proc.stderr or proc.stdout}")
        res = json.loads(proc.stdout)
        # Verify HTTP 200 on live API and thumbnail
        pid = res["id"]
        post_data = json.loads(
            urllib.request.urlopen(f"https://bojogae.net/api/v1/board-posts/{pid}", timeout=15).read().decode("utf-8")
        )
        thumb_url = post_data["seo"]["image_url"]
        thumb_resp = urllib.request.urlopen(thumb_url, timeout=15)
        res["verified_http"] = thumb_resp.status
        res["url"] = f"https://bojogae.net/board/posts/{pid}"
        return res
    finally:
        if os.path.exists(askpass):
            os.unlink(askpass)


def main() -> int:
    sys.stdout.reconfigure(encoding="utf-8")
    parser = argparse.ArgumentParser(description="Publish insurance-knowledge guides to bojogae.net.")
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--dry-run", action="store_true", help="Validate files and print plan (default).")
    mode.add_argument("--publish", action="store_true", help="Upload images/PDFs and update/create live posts.")
    parser.add_argument("--only", default="", help="Comma-separated list of guide slugs.")
    args = parser.parse_args()

    manifest = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
    selected = {s.strip() for s in args.only.split(",") if s.strip()}
    guides = [g for g in manifest["guides"] if not selected or g["slug"] in selected]

    checks = [validate_guide(g) for g in guides]
    all_ok = all(c["ok"] for c in checks)

    if not args.publish:
        report = {
            "mode": "dry-run",
            "total": len(checks),
            "passed": sum(1 for c in checks if c["ok"]),
            "total_pdf_mb": round(sum(c["pdf_mb"] for c in checks), 2),
            "total_png_mb": round(sum(c["png_mb"] for c in checks), 2),
            "items": checks,
        }
        print(json.dumps(report, ensure_ascii=False, indent=2))
        return 0 if all_ok else 1

    if not all_ok:
        print("Aborting publish: validation failed.", file=sys.stderr)
        print(json.dumps(checks, ensure_ascii=False, indent=2), file=sys.stderr)
        return 1

    results = []
    for g in guides:
        print(f"Publishing {g['slug']} ...", flush=True)
        res = publish_one_remote(g)
        results.append(res)
        print(json.dumps(res, ensure_ascii=False), flush=True)

    print(json.dumps({"mode": "publish", "results": results}, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
