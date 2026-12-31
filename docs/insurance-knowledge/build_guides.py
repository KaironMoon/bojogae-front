#!/usr/bin/env python3
r"""Build A4 PDFs, 150 DPI page PNGs, run DOM overflow audits, and generate index.html.

Uses a single Playwright Chromium session (`_render_worker.py`) over ThreadingHTTPServer
via `E:\work\bojogae-browser\.venv\Scripts\python.exe`, then PyMuPDF in this interpreter
to verify exact page counts and extract 150 DPI PNGs.
"""

from __future__ import annotations

import argparse
import html as html_lib
import json
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

import pymupdf

ROOT = Path(__file__).resolve().parent
MANIFEST_PATH = ROOT / "manifest.json"
WORKER_PATH = ROOT / "_render_worker.py"
PLAYWRIGHT_PYTHON = (
    Path(r"E:\work\bojogae-browser\.venv\Scripts\python.exe")
    if Path(r"E:\work\bojogae-browser\.venv\Scripts\python.exe").exists()
    else Path(r"F:\work\bojogae-browser\.venv\Scripts\python.exe")
)


def extract_pngs(pdf_path: Path, slug: str, dpi: int, expected_pages: int) -> tuple[int, list[Path]]:
    out_dir = ROOT / "pages" / slug
    if out_dir.exists():
        for old in out_dir.glob("page_*.png"):
            old.unlink()
    out_dir.mkdir(parents=True, exist_ok=True)

    doc = pymupdf.open(str(pdf_path))
    try:
        count = len(doc)
        paths: list[Path] = []
        for idx, page in enumerate(doc, 1):
            pix = page.get_pixmap(dpi=dpi, alpha=False)
            dst = out_dir / f"page_{idx:02d}.png"
            pix.save(str(dst))
            paths.append(dst)
    finally:
        doc.close()

    if count != expected_pages:
        raise RuntimeError(f"PDF page count mismatch for {slug}: got {count}, expected {expected_pages}")
    return count, paths


def generate_catalog(manifest: dict) -> Path:
    cat_labels = {
        "POLICY_CHANGE": ("법·제도 변화", "#b45309", "#fef3c7"),
        "DESIGN_TIPS": ("설계 노하우", "#6d28d9", "#ede9fe"),
        "COVERAGE_GUIDE": ("보험 담보 설명", "#1d4ed8", "#dbeafe"),
        "CLAIM_GUIDE": ("보험금 청구 방법", "#047857", "#d1fae5"),
        "REFERENCE": ("참고 정보", "#334155", "#e2e8f0"),
        "CASE_STUDY": ("사례집", "#4338ca", "#e0e7ff"),
    }
    cards = []
    viewer_guides = []
    total_pages = 0
    for idx, g in enumerate(manifest["guides"], 1):
        slug = g["slug"]
        cat_label, cat_fg, cat_bg = cat_labels.get(g["category"], (g["category"], "#334155", "#e2e8f0"))
        pdf_path = ROOT / g["pdf_file"]
        pdf_mb = f"{pdf_path.stat().st_size / (1024 * 1024):.1f} MB" if pdf_path.exists() else "-"
        thumb = f"pages/{slug}/page_01.png"
        total_pages += g["expected_pages"]
        badge = g.get("badge", "신규")
        badge_cls = "badge-update" if g.get("update_post_id") else ("badge-core" if "핵심" in badge else ("badge-illu" if "도해" in badge else "badge-new"))
        post_info = f"기존 Post #{g['update_post_id']} 업데이트" if g.get("update_post_id") else "신규 등록 예정"
        pngs = [f"pages/{slug}/page_{p:02d}.png" for p in range(1, int(g["expected_pages"]) + 1)]
        viewer_guides.append({
            "num": f"{idx:02d}",
            "slug": slug,
            "title": g["title"],
            "summary": g["summary"],
            "category": g["category"],
            "catLabel": cat_label,
            "catFg": cat_fg,
            "catBg": cat_bg,
            "badge": badge,
            "postInfo": post_info,
            "htmlFile": g["html_file"],
            "pdfFile": g["pdf_file"],
            "pdfMb": pdf_mb,
            "pages": pngs,
        })
        cards.append(f"""
      <article class="card" data-category="{html_lib.escape(g['category'])}">
        <button type="button" class="thumb-wrap" data-open-guide="{idx - 1}" aria-label="{html_lib.escape(g['title'])} 빠른 훑어보기">
          <img src="{html_lib.escape(thumb)}" alt="{html_lib.escape(g['title'])}" loading="lazy">
          <span class="num-pill">{idx:02d}</span>
          <span class="status-pill {badge_cls}">{html_lib.escape(badge)}</span>
          <span class="thumb-hover-cta">클릭해서 전체 {g['expected_pages']}페이지 훑어보기 →</span>
        </button>
        <div class="card-body">
          <div class="meta-row">
            <span class="cat-pill" style="color:{cat_fg};background:{cat_bg}">{html_lib.escape(cat_label)}</span>
            <span class="pages-pill">{g['expected_pages']}p · PDF {pdf_mb}</span>
          </div>
          <h2>{html_lib.escape(g['title'])}</h2>
          <p>{html_lib.escape(g['summary'])}</p>
          <div class="card-foot">
            <span class="post-meta">{html_lib.escape(post_info)}</span>
            <div class="btn-row-3">
              <button type="button" class="btn btn-quick" data-open-guide="{idx - 1}">빠른 훑어보기</button>
              <a class="btn btn-outline" href="{html_lib.escape(g['html_file'])}" target="_blank">HTML 인쇄</a>
              <a class="btn btn-primary" href="{html_lib.escape(g['pdf_file'])}" target="_blank">A4 PDF</a>
            </div>
          </div>
        </div>
      </article>""")

    guides_json = json.dumps(viewer_guides, ensure_ascii=False).replace("</", "<\\/")
    guide_count = len(manifest["guides"])
    updated_count = sum(1 for g in manifest["guides"] if g.get("update_post_id"))
    new_count = guide_count - updated_count
    illu_dir = ROOT / "shared" / "illustrations"
    illu_count = len([p for p in illu_dir.iterdir() if p.is_file() and p.suffix.lower() in {".svg", ".jpg", ".jpeg", ".png", ".webp"}]) if illu_dir.exists() else 0

    doc_html = f"""<!doctype html>
<html lang="ko">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>보조개 보험지식 A4 고객 안내자료 카탈로그 ({guide_count}편 풀 패키지)</title>
  <style>
    @font-face {{
      font-family: "Pretendard";
      src: url("./shared/fonts/Pretendard-Regular.woff2") format("woff2");
      font-weight: 400; font-style: normal; font-display: swap;
    }}
    @font-face {{
      font-family: "Pretendard";
      src: url("./shared/fonts/Pretendard-Medium.woff2") format("woff2");
      font-weight: 500; font-style: normal; font-display: swap;
    }}
    @font-face {{
      font-family: "Pretendard";
      src: url("./shared/fonts/Pretendard-SemiBold.woff2") format("woff2");
      font-weight: 600; font-style: normal; font-display: swap;
    }}
    @font-face {{
      font-family: "Pretendard";
      src: url("./shared/fonts/Pretendard-Bold.woff2") format("woff2");
      font-weight: 700; font-style: normal; font-display: swap;
    }}
    @font-face {{
      font-family: "Pretendard";
      src: url("./shared/fonts/Pretendard-ExtraBold.woff2") format("woff2");
      font-weight: 800; font-style: normal; font-display: swap;
    }}
    @font-face {{
      font-family: "Pretendard";
      src: url("./shared/fonts/Pretendard-Black.woff2") format("woff2");
      font-weight: 900; font-style: normal; font-display: swap;
    }}
    * {{ box-sizing: border-box; }}
    body {{
      margin: 0;
      font-family: "Pretendard", "Malgun Gothic", sans-serif;
      background: #f1f5f9;
      color: #0f172a;
      line-height: 1.5;
    }}
    header {{
      background: linear-gradient(135deg, #064e3b 0%, #047857 55%, #0f766e 100%);
      color: #fff;
      padding: 28px 24px 24px;
    }}
    .wrap {{ max-width: 1380px; margin: 0 auto; }}
    .eyebrow {{
      display: inline-block;
      font-size: 12px;
      font-weight: 800;
      letter-spacing: 0.08em;
      padding: 4px 12px;
      border-radius: 999px;
      background: rgba(255,255,255,0.18);
      margin-bottom: 10px;
    }}
    h1 {{ margin: 0; font-size: 26px; font-weight: 900; letter-spacing: -0.02em; }}
    header p {{ margin: 7px 0 0; opacity: 0.9; font-size: 14.5px; max-width: 820px; }}
    .header-top {{
      display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 16px;
    }}
    .stats {{ display: flex; flex-wrap: wrap; gap: 10px; margin-top: 16px; }}
    .stat-box {{
      background: rgba(255,255,255,0.14);
      border: 1px solid rgba(255,255,255,0.22);
      border-radius: 12px;
      padding: 9px 16px;
    }}
    .stat-box strong {{ display: block; font-size: 19px; font-weight: 900; color: #fde68a; }}
    .stat-box span {{ font-size: 12px; opacity: 0.88; }}

    /* Mode Switch Tabs */
    .mode-bar {{
      background: #fff;
      border-bottom: 1px solid #e2e8f0;
      position: sticky;
      top: 0;
      z-index: 40;
      box-shadow: 0 2px 8px rgba(15,23,42,0.04);
    }}
    .mode-bar-inner {{
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 10px 24px;
      flex-wrap: wrap;
    }}
    .mode-tabs {{
      display: inline-flex;
      background: #f1f5f9;
      padding: 4px;
      border-radius: 12px;
      gap: 4px;
    }}
    .mode-tab {{
      border: 0;
      background: transparent;
      color: #475569;
      padding: 8px 16px;
      border-radius: 9px;
      font: inherit;
      font-size: 13.5px;
      font-weight: 800;
      cursor: pointer;
      transition: all 0.15s ease;
    }}
    .mode-tab.active {{
      background: #0f172a;
      color: #fff;
      box-shadow: 0 2px 6px rgba(15,23,42,0.18);
    }}
    .mode-hint {{
      font-size: 12.5px;
      color: #64748b;
      font-weight: 600;
    }}

    /* Card Grid View */
    main {{ padding: 24px 24px 60px; }}
    .filters {{ display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 18px; }}
    .filter-btn {{
      border: 1px solid #cbd5e1;
      background: #fff;
      color: #334155;
      padding: 7px 14px;
      border-radius: 999px;
      font: inherit;
      font-size: 13px;
      font-weight: 700;
      cursor: pointer;
    }}
    .filter-btn.active {{ background: #0f172a; color: #fff; border-color: #0f172a; }}
    .grid {{
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(305px, 1fr));
      gap: 18px;
    }}
    .card {{
      background: #fff;
      border: 1px solid #e2e8f0;
      border-radius: 16px;
      overflow: hidden;
      display: flex;
      flex-direction: column;
      box-shadow: 0 2px 10px rgba(15,23,42,0.05);
      transition: transform 0.15s ease, box-shadow 0.15s ease;
    }}
    .card:hover {{ transform: translateY(-2px); box-shadow: 0 10px 24px rgba(15,23,42,0.1); }}
    .thumb-wrap {{
      position: relative;
      display: block;
      width: 100%;
      border: 0;
      padding: 0;
      cursor: pointer;
      aspect-ratio: 210 / 260;
      overflow: hidden;
      background: #e2e8f0;
      border-bottom: 1px solid #e2e8f0;
    }}
    .thumb-wrap img {{
      width: 100%; height: 100%; object-fit: cover; object-position: top; display: block;
    }}
    .thumb-hover-cta {{
      position: absolute;
      left: 10px; right: 10px; bottom: 10px;
      background: rgba(15,23,42,0.86);
      color: #fff;
      font-size: 12px;
      font-weight: 800;
      text-align: center;
      padding: 7px 10px;
      border-radius: 9px;
      opacity: 0;
      transform: translateY(4px);
      transition: all 0.15s ease;
    }}
    .thumb-wrap:hover .thumb-hover-cta {{ opacity: 1; transform: translateY(0); }}
    .num-pill {{
      position: absolute; top: 10px; left: 10px;
      background: rgba(15,23,42,0.86); color: #fff;
      font-size: 12px; font-weight: 900; padding: 3px 9px; border-radius: 8px;
    }}
    .status-pill {{
      position: absolute; top: 10px; right: 10px;
      font-size: 11px; font-weight: 800; padding: 3px 9px; border-radius: 999px; color: #fff;
    }}
    .badge-update {{ background: #2563eb; }}
    .badge-core {{ background: #b45309; }}
    .badge-illu {{ background: #6d28d9; }}
    .badge-new {{ background: #059669; }}
    .card-body {{ padding: 15px; display: flex; flex-direction: column; flex: 1; }}
    .meta-row {{ display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 8px; }}
    .cat-pill {{ font-size: 11px; font-weight: 800; padding: 3px 9px; border-radius: 999px; }}
    .pages-pill {{ font-size: 11.5px; color: #64748b; font-weight: 700; }}
    h2 {{ margin: 0 0 7px; font-size: 15.2px; font-weight: 850; line-height: 1.35; color: #0f172a; }}
    .card-body p {{ margin: 0 0 13px; font-size: 12.6px; color: #475569; line-height: 1.5; flex: 1; }}
    .card-foot {{ display: flex; flex-direction: column; gap: 8px; padding-top: 10px; border-top: 1px solid #f1f5f9; }}
    .post-meta {{ font-size: 11.5px; color: #64748b; font-weight: 600; }}
    .btn-row-3 {{ display: grid; grid-template-columns: 1.15fr 1fr 0.9fr; gap: 6px; }}
    .btn {{
      text-align: center; text-decoration: none; padding: 8px 8px; border-radius: 9px;
      font: inherit; font-size: 12px; font-weight: 800; cursor: pointer;
      display: inline-flex; align-items: center; justify-content: center; white-space: nowrap;
    }}
    .btn-quick {{ background: #0f172a; color: #fff; border: 1px solid #0f172a; }}
    .btn-quick:hover {{ background: #1e293b; }}
    .btn-outline {{ border: 1px solid #cbd5e1; color: #1e293b; background: #fff; }}
    .btn-outline:hover {{ background: #f8fafc; }}
    .btn-primary {{ background: #047857; color: #fff; border: 1px solid #047857; }}
    .btn-primary:hover {{ background: #065f46; }}

    /* One-Stop 92-Page Viewer */
    .viewer-shell {{
      display: none;
      max-width: 1460px;
      margin: 0 auto;
      padding: 18px 24px 60px;
      gap: 20px;
      align-items: flex-start;
    }}
    .viewer-shell.active {{ display: flex; }}
    .viewer-sidebar {{
      width: 310px;
      flex-shrink: 0;
      position: sticky;
      top: 74px;
      max-height: calc(100vh - 92px);
      overflow-y: auto;
      background: #fff;
      border: 1px solid #e2e8f0;
      border-radius: 16px;
      padding: 10px;
      box-shadow: 0 2px 10px rgba(15,23,42,0.04);
    }}
    .sidebar-head {{
      padding: 6px 8px 10px;
      font-size: 12px;
      font-weight: 800;
      color: #64748b;
      border-bottom: 1px solid #f1f5f9;
      margin-bottom: 6px;
      display: flex;
      justify-content: space-between;
    }}
    .side-item {{
      width: 100%;
      border: 0;
      background: transparent;
      text-align: left;
      padding: 9px 10px;
      border-radius: 10px;
      cursor: pointer;
      display: flex;
      align-items: flex-start;
      gap: 9px;
      font: inherit;
      color: #1e293b;
      margin-bottom: 3px;
      transition: background 0.12s ease;
    }}
    .side-item:hover {{ background: #f8fafc; }}
    .side-item.active {{
      background: #ecfdf5;
      color: #064e3b;
      box-shadow: inset 3px 0 0 #047857;
    }}
    .side-num {{
      font-size: 11px;
      font-weight: 900;
      background: #e2e8f0;
      color: #334155;
      border-radius: 6px;
      padding: 2px 6px;
      flex-shrink: 0;
      margin-top: 1px;
    }}
    .side-item.active .side-num {{ background: #047857; color: #fff; }}
    .side-title {{ font-size: 12.6px; font-weight: 750; line-height: 1.32; display: block; }}
    .side-meta {{ font-size: 11px; color: #64748b; display: block; margin-top: 2px; }}

    .viewer-main {{ flex: 1; min-width: 0; }}
    .viewer-toolbar {{
      position: sticky;
      top: 74px;
      z-index: 20;
      background: rgba(255,255,255,0.96);
      backdrop-filter: blur(8px);
      border: 1px solid #e2e8f0;
      border-radius: 14px;
      padding: 12px 16px;
      margin-bottom: 16px;
      box-shadow: 0 4px 14px rgba(15,23,42,0.06);
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
    }}
    .vt-info {{ min-width: 0; flex: 1; }}
    .vt-title {{ font-size: 16px; font-weight: 900; color: #0f172a; line-height: 1.3; }}
    .vt-sub {{ font-size: 12px; color: #64748b; margin-top: 2px; }}
    .vt-actions {{ display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }}
    .v-btn {{
      border: 1px solid #cbd5e1;
      background: #fff;
      color: #0f172a;
      padding: 7px 11px;
      border-radius: 9px;
      font: inherit;
      font-size: 12px;
      font-weight: 800;
      cursor: pointer;
      text-decoration: none;
      display: inline-flex;
      align-items: center;
      gap: 4px;
    }}
    .v-btn:hover:not(:disabled) {{ background: #f1f5f9; }}
    .v-btn:disabled {{ opacity: 0.4; cursor: default; }}
    .v-btn.primary {{ background: #047857; border-color: #047857; color: #fff; }}
    .v-btn.primary:hover {{ background: #065f46; }}
    .v-btn.dark {{ background: #0f172a; border-color: #0f172a; color: #fff; }}
    .v-btn.dark.active {{ background: #1d4ed8; border-color: #1d4ed8; }}

    .page-stack {{
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 18px;
    }}
    .page-card {{
      width: 100%;
      max-width: 860px;
      background: #fff;
      border: 1px solid #cbd5e1;
      border-radius: 12px;
      overflow: hidden;
      box-shadow: 0 8px 24px rgba(15,23,42,0.08);
    }}
    .page-card-head {{
      padding: 7px 14px;
      background: #f8fafc;
      border-bottom: 1px solid #e2e8f0;
      font-size: 12px;
      font-weight: 800;
      color: #475569;
      display: flex;
      justify-content: space-between;
    }}
    .page-card img {{
      width: 100%;
      height: auto;
      display: block;
    }}
    .single-nav {{
      display: none;
      align-items: center;
      justify-content: center;
      gap: 12px;
      margin-bottom: 14px;
    }}
    .single-nav.active {{ display: flex; }}
    .single-indicator {{
      font-size: 13.5px;
      font-weight: 800;
      color: #0f172a;
      min-width: 110px;
      text-align: center;
    }}
    .hidden {{ display: none !important; }}
    @media (max-width: 960px) {{
      .viewer-shell.active {{ flex-direction: column; }}
      .viewer-sidebar {{ width: 100%; position: static; max-height: 260px; }}
      .viewer-toolbar {{ position: static; }}
    }}
  </style>
</head>
<body>
  <header>
    <div class="wrap">
      <div class="header-top">
        <div>
          <span class="eyebrow">BOJOGAE INSURANCE KNOWLEDGE · 2026 EDITION</span>
          <h1>보조개 보험지식 A4 고객 안내자료 풀 패키지</h1>
          <p>현장 보험설계사가 A4 용지로 인쇄해 고객 상담에 즉시 활용할 수 있도록 약관·의학·법학·세법·국제 거시경제·화재/특수사업장/법인CEO 통계를 집약한 {guide_count}편 마스터 시리즈입니다.</p>
        </div>
      </div>
      <div class="stats">
        <div class="stat-box"><strong>{guide_count}편</strong><span>전 종목 완성 (기존 {updated_count}건 보강 + 신규 {new_count}편)</span></div>
        <div class="stat-box"><strong>{total_pages}페이지</strong><span>A4 세로 1:1 인쇄 최적화</span></div>
        <div class="stat-box"><strong>{illu_count}종</strong><span>맞춤 에디토리얼 삽화</span></div>
        <div class="stat-box"><strong>오프라인 100%</strong><span>로컬 정적 Pretendard + 인라인 SVG</span></div>
      </div>
    </div>
  </header>

  <nav class="mode-bar" aria-label="보기 방식 전환">
    <div class="wrap mode-bar-inner">
      <div class="mode-tabs" role="tablist">
        <button type="button" class="mode-tab active" id="tabCatalog" role="tab" aria-selected="true">카드 목록 보기 ({guide_count}편)</button>
        <button type="button" class="mode-tab" id="tabViewer" role="tab" aria-selected="false">{guide_count}편 전체 훑어보기 ({total_pages}p 원스톱 뷰어)</button>
      </div>
      <span class="mode-hint" id="modeHint">카드를 클릭하거나 상단 탭을 눌러 {total_pages}페이지를 한 화면에서 바로 넘겨보세요.</span>
    </div>
  </nav>

  <main class="wrap" id="catalogView">
    <div class="filters">
      <button class="filter-btn active" data-filter="ALL">전체 ({len(manifest['guides'])})</button>
      <button class="filter-btn" data-filter="DESIGN_TIPS">설계 노하우·연금/종신/달러</button>
      <button class="filter-btn" data-filter="COVERAGE_GUIDE">보험 담보·도해 해설</button>
      <button class="filter-btn" data-filter="POLICY_CHANGE">법·제도 변화</button>
      <button class="filter-btn" data-filter="REFERENCE">참고 정보</button>
      <button class="filter-btn" data-filter="CLAIM_GUIDE">보험금 청구·법률</button>
      <button class="filter-btn" data-filter="CASE_STUDY">실전 사례집</button>
    </div>
    <section class="grid">{''.join(cards)}
    </section>
  </main>

  <section class="viewer-shell" id="viewerView" aria-label="{guide_count}편 전체 훑어보기 뷰어">
    <aside class="viewer-sidebar" aria-label="가이드 목록">
      <div class="sidebar-head">
        <span>전체 안내서 목록</span>
        <span>{len(manifest['guides'])}편 · {total_pages}p</span>
      </div>
      <div id="sidebarList"></div>
    </aside>

    <div class="viewer-main">
      <div class="viewer-toolbar">
        <div class="vt-info">
          <div class="vt-title" id="vtTitle"></div>
          <div class="vt-sub" id="vtSub"></div>
        </div>
        <div class="vt-actions">
          <button type="button" class="v-btn" id="btnPrevGuide">← 이전 편</button>
          <button type="button" class="v-btn" id="btnNextGuide">다음 편 →</button>
          <button type="button" class="v-btn dark active" id="btnModeScroll">연속 스크롤</button>
          <button type="button" class="v-btn dark" id="btnModeSingle">1페이지씩 넘김</button>
          <a class="v-btn" id="vtHtmlLink" href="#" target="_blank">HTML 인쇄</a>
          <a class="v-btn primary" id="vtPdfLink" href="#" target="_blank">A4 PDF</a>
        </div>
      </div>

      <div class="single-nav" id="singleNav">
        <button type="button" class="v-btn" id="btnPrevPage">‹ 이전 페이지 (←)</button>
        <span class="single-indicator" id="singleIndicator">1 / 1</span>
        <button type="button" class="v-btn" id="btnNextPage">다음 페이지 (→) ›</button>
      </div>

      <div class="page-stack" id="pageStack"></div>
    </div>
  </section>

  <script>
    const GUIDES = {guides_json};
    let currentGuideIdx = 0;
    let currentPageIdx = 0;
    let viewMode = 'scroll'; // 'scroll' | 'single'

    const tabCatalog = document.getElementById('tabCatalog');
    const tabViewer = document.getElementById('tabViewer');
    const catalogView = document.getElementById('catalogView');
    const viewerView = document.getElementById('viewerView');
    const modeHint = document.getElementById('modeHint');
    const sidebarList = document.getElementById('sidebarList');
    const vtTitle = document.getElementById('vtTitle');
    const vtSub = document.getElementById('vtSub');
    const vtHtmlLink = document.getElementById('vtHtmlLink');
    const vtPdfLink = document.getElementById('vtPdfLink');
    const btnPrevGuide = document.getElementById('btnPrevGuide');
    const btnNextGuide = document.getElementById('btnNextGuide');
    const btnModeScroll = document.getElementById('btnModeScroll');
    const btnModeSingle = document.getElementById('btnModeSingle');
    const singleNav = document.getElementById('singleNav');
    const singleIndicator = document.getElementById('singleIndicator');
    const btnPrevPage = document.getElementById('btnPrevPage');
    const btnNextPage = document.getElementById('btnNextPage');
    const pageStack = document.getElementById('pageStack');

    // Category filter in catalog
    document.querySelectorAll('.filter-btn').forEach(btn => {{
      btn.addEventListener('click', () => {{
        document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        const f = btn.dataset.filter;
        document.querySelectorAll('.card').forEach(c => {{
          c.style.display = (f === 'ALL' || c.dataset.category === f) ? 'flex' : 'none';
        }});
      }});
    }});

    function renderSidebar() {{
      sidebarList.innerHTML = GUIDES.map((g, idx) => `
        <button type="button" class="side-item ${{idx === currentGuideIdx ? 'active' : ''}}" data-idx="${{idx}}">
          <span class="side-num">${{g.num}}</span>
          <span>
            <span class="side-title">${{g.title}}</span>
            <span class="side-meta">${{g.catLabel}} · ${{g.pages.length}}p · ${{g.badge}}</span>
          </span>
        </button>
      `).join('');
      sidebarList.querySelectorAll('.side-item').forEach(el => {{
        el.addEventListener('click', () => selectGuide(Number(el.dataset.idx), true));
      }});
    }}

    function renderPages() {{
      const g = GUIDES[currentGuideIdx];
      vtTitle.textContent = `${{g.num}}. ${{g.title}}`;
      vtSub.textContent = `${{g.catLabel}} · 총 ${{g.pages.length}}페이지 · PDF ${{g.pdfMb}} · ${{g.postInfo}}`;
      vtHtmlLink.href = g.htmlFile;
      vtPdfLink.href = g.pdfFile;
      btnPrevGuide.disabled = currentGuideIdx === 0;
      btnNextGuide.disabled = currentGuideIdx === GUIDES.length - 1;
      btnModeScroll.classList.toggle('active', viewMode === 'scroll');
      btnModeSingle.classList.toggle('active', viewMode === 'single');
      singleNav.classList.toggle('active', viewMode === 'single');

      if (viewMode === 'single') {{
        const src = g.pages[currentPageIdx];
        singleIndicator.textContent = `${{currentPageIdx + 1}} / ${{g.pages.length}} 페이지`;
        btnPrevPage.disabled = currentPageIdx === 0;
        btnNextPage.disabled = currentPageIdx === g.pages.length - 1;
        pageStack.innerHTML = `
          <div class="page-card">
            <div class="page-card-head">
              <span>${{g.num}}. ${{g.title}}</span>
              <span>Page ${{currentPageIdx + 1}} / ${{g.pages.length}}</span>
            </div>
            <img src="${{src}}" alt="${{g.title}} ${{currentPageIdx + 1}}페이지">
          </div>
        `;
      }} else {{
        pageStack.innerHTML = g.pages.map((src, pIdx) => `
          <div class="page-card">
            <div class="page-card-head">
              <span>${{g.num}}. ${{g.title}}</span>
              <span>Page ${{pIdx + 1}} / ${{g.pages.length}}</span>
            </div>
            <img src="${{src}}" alt="${{g.title}} ${{pIdx + 1}}페이지" loading="${{pIdx < 2 ? 'eager' : 'lazy'}}">
          </div>
        `).join('');
      }}
    }}

    function selectGuide(idx, scrollToTop = false) {{
      currentGuideIdx = Math.max(0, Math.min(GUIDES.length - 1, idx));
      currentPageIdx = 0;
      renderSidebar();
      renderPages();
      if (scrollToTop) {{
        window.scrollTo({{ top: Math.max(0, viewerView.offsetTop - 72), behavior: 'smooth' }});
      }}
    }}

    function setTab(mode) {{
      const isViewer = mode === 'viewer';
      tabCatalog.classList.toggle('active', !isViewer);
      tabViewer.classList.toggle('active', isViewer);
      tabCatalog.setAttribute('aria-selected', String(!isViewer));
      tabViewer.setAttribute('aria-selected', String(isViewer));
      catalogView.classList.toggle('hidden', isViewer);
      viewerView.classList.toggle('active', isViewer);
      modeHint.textContent = isViewer
        ? '좌측 목록으로 {guide_count}편을 즉시 전환하고, 1페이지씩 넘김 모드에서는 키보드 ← / → 로 넘길 수 있습니다.'
        : '카드를 클릭하거나 상단 탭을 눌러 {total_pages}페이지를 한 화면에서 바로 넘겨보세요.';
      if (isViewer) {{
        renderSidebar();
        renderPages();
        window.scrollTo({{ top: 0, behavior: 'smooth' }});
      }}
    }}

    tabCatalog.addEventListener('click', () => setTab('catalog'));
    tabViewer.addEventListener('click', () => setTab('viewer'));
    document.querySelectorAll('[data-open-guide]').forEach(btn => {{
      btn.addEventListener('click', () => {{
        currentGuideIdx = Number(btn.dataset.openGuide);
        currentPageIdx = 0;
        setTab('viewer');
      }});
    }});

    btnPrevGuide.addEventListener('click', () => selectGuide(currentGuideIdx - 1, true));
    btnNextGuide.addEventListener('click', () => selectGuide(currentGuideIdx + 1, true));
    btnModeScroll.addEventListener('click', () => {{ viewMode = 'scroll'; renderPages(); }});
    btnModeSingle.addEventListener('click', () => {{ viewMode = 'single'; currentPageIdx = 0; renderPages(); }});
    btnPrevPage.addEventListener('click', () => {{
      if (currentPageIdx > 0) {{ currentPageIdx--; renderPages(); }}
    }});
    btnNextPage.addEventListener('click', () => {{
      const len = GUIDES[currentGuideIdx].pages.length;
      if (currentPageIdx < len - 1) {{ currentPageIdx++; renderPages(); }}
    }});

    window.addEventListener('keydown', (e) => {{
      if (!viewerView.classList.contains('active') || viewMode !== 'single') return;
      if (e.key === 'ArrowLeft') btnPrevPage.click();
      if (e.key === 'ArrowRight') btnNextPage.click();
    }});
  </script>
</body>
</html>
"""
    out = ROOT / "index.html"
    out.write_text(doc_html, encoding="utf-8")
    return out


def check_audit(audit: list[dict] | None, expected_pages: int) -> tuple[bool, list[str]]:
    if audit is None:
        return True, []
    issues: list[str] = []
    if len(audit) != expected_pages:
        issues.append(f"DOM page count mismatch: got {len(audit)}, expected {expected_pages}")
    for entry in audit:
        pno = entry["page"]
        if entry["pageOverflowY"] > 2:
            issues.append(f"P{pno}: .page vertical overflow +{entry['pageOverflowY']}px")
        if entry["pageOverflowX"] > 2:
            issues.append(f"P{pno}: .page horizontal overflow +{entry['pageOverflowX']}px")
        if entry["bodyOverflowY"] > 2:
            issues.append(f"P{pno}: .page-body vertical overflow +{entry['bodyOverflowY']}px")
        for c in entry["clipped"]:
            issues.append(f"P{pno}: clipped <{c['tag']} class='{c['cls']}'> +{c['dy']}px")
    return len(issues) == 0, issues


def main() -> int:
    sys.stdout.reconfigure(encoding="utf-8")
    parser = argparse.ArgumentParser(description="Build & verify Bojogae A4 insurance-knowledge guides.")
    parser.add_argument("--only", default="", help="Comma-separated list of guide slugs to build.")
    parser.add_argument("--check-only", action="store_true", help="Run overflow audit only without rendering PDFs/PNGs.")
    parser.add_argument("--skip-audit", action="store_true", help="Skip DOM overflow audit.")
    parser.add_argument("--dpi", type=int, default=150, help="PNG render DPI (default 150).")
    args = parser.parse_args()

    if not PLAYWRIGHT_PYTHON.exists():
        print(f"Playwright Python not found: {PLAYWRIGHT_PYTHON}", file=sys.stderr)
        return 1

    manifest = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
    selected = {s.strip() for s in args.only.split(",") if s.strip()}
    guides = [g for g in manifest["guides"] if not selected or g["slug"] in selected]
    if not guides:
        print("No matching guides found.", file=sys.stderr)
        return 1

    guides_by_slug = {g["slug"]: g for g in guides}
    failures = 0

    with tempfile.TemporaryDirectory(prefix="bojogae_build_") as tmpdir:
        tmp = Path(tmpdir)
        items = []
        for g in guides:
            html_path = ROOT / g["html_file"]
            if not html_path.exists():
                print(f"[MISSING] {g['slug']}: {html_path}")
                failures += 1
                continue
            items.append({
                "slug": g["slug"],
                "rel_url": g["html_file"].replace("\\", "/"),
                "tmp_pdf": str(tmp / f"{g['slug']}.pdf"),
            })

        if not items:
            return 1

        job = {
            "serve_root": str(ROOT),
            "check_only": args.check_only,
            "skip_audit": args.skip_audit,
            "items": items,
        }
        proc = subprocess.run(
            [str(PLAYWRIGHT_PYTHON), str(WORKER_PATH)],
            input=json.dumps(job, ensure_ascii=False),
            capture_output=True,
            text=True,
            encoding="utf-8",
            timeout=600,
        )
        if proc.returncode != 0:
            print(proc.stderr or proc.stdout, file=sys.stderr)
            return proc.returncode

        worker_out = json.loads(proc.stdout)
        for res in worker_out["results"]:
            slug = res["slug"]
            g = guides_by_slug[slug]
            expected = int(g["expected_pages"])
            if not res["ok"]:
                print(f"[WORKER FAIL] {slug}: {res['error']}")
                failures += 1
                continue

            if not args.skip_audit:
                ok, issues = check_audit(res["audit"], expected)
                if not ok:
                    print(f"[OVERFLOW FAIL] {slug} ({res['elapsed_s']}s):")
                    for iss in issues:
                        print(f"   - {iss}")
                    failures += 1
                else:
                    print(f"[AUDIT PASS] {slug} ({expected}p, 0 overflow, {res['elapsed_s']}s)")

            if args.check_only:
                continue

            tmp_pdf = tmp / f"{slug}.pdf"
            final_pdf = ROOT / g["pdf_file"]
            try:
                if not res["pdf_ok"] or not tmp_pdf.exists():
                    raise RuntimeError("PDF not produced by worker.")
                final_pdf.parent.mkdir(parents=True, exist_ok=True)
                shutil.move(str(tmp_pdf), str(final_pdf))
                count, pngs = extract_pngs(final_pdf, slug, args.dpi, expected)
                total_png_mb = sum(p.stat().st_size for p in pngs) / (1024 * 1024)
                pdf_mb = final_pdf.stat().st_size / (1024 * 1024)
                print(f"[BUILT] {slug}: PDF {pdf_mb:.2f}MB ({count}p), PNG {len(pngs)} files ({total_png_mb:.2f}MB)")
            except Exception as exc:
                print(f"[BUILD FAIL] {slug}: {exc}")
                failures += 1

    if not args.check_only:
        idx_path = generate_catalog(manifest)
        print(f"[CATALOG] Updated {idx_path}")

    if failures:
        print(f"\nCompleted with {failures} failure(s).", file=sys.stderr)
        return 1
    print("\nAll selected guides PASSED.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
