/* eslint-disable react/prop-types */
import BalanceAction from "@/pages/profile/BalanceAction";
// Layout copied from 로그인 홈페이지 개편안.html; values and actions supplied by the server-backed controller.
import { Link } from "react-router-dom";
import {
  ANDROID_APP_DOWNLOAD_LABEL,
  ANDROID_APP_PLAY_STORE_URL,
} from "@/constants/android-app";
import GooglePlayIcon from "@/components/GooglePlayIcon";
import { openKnowledgeDrawer } from "@/services/knowledge-drawer";
import { formatCompactKrw } from "../home-stats-utils";
import Icon from "./HomeIcon";

const fmtCount = (value, suffix = "건") =>
  value === null || value === undefined ? "—" : `${Number(value).toLocaleString("ko-KR")}${suffix}`;

export default function HomeReference({ vm }) {
  const ops = vm.ops || {};
  const hasPoints = Boolean(vm.hasPoints);
  const insurer = ops.insurer;
  const portal = ops.portal;
  const vault = ops.vault;
  const claims = ops.claims;
  const assistant = ops.assistant;
  const market = ops.market;
  const tax = ops.tax;
  const calendar = ops.calendar;
  const taxYear = ops.taxYear || new Date().getFullYear();

  return (
    <div id="viewHomeWorkspace" className="space-y-5">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-7 ns-card p-6 sm:p-7 bg-gradient-to-br from-[#121314] via-[#132a21] to-[#0f172a] text-white relative overflow-hidden flex flex-col justify-between">
          <div
            className="absolute -right-12 -top-12 w-60 h-60 rounded-full bg-[#03c75a]/20 blur-3xl pointer-events-none"
            aria-hidden="true"
          ></div>

          <div className="relative z-10 space-y-4">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2 flex-wrap">
                <div className="px-3 py-1 rounded-full bg-[#03c75a]/20 border border-[#03c75a]/50 text-emerald-300 text-xs font-black flex items-center gap-1.5">
                  <Icon
                    name="sparkles"
                    className="w-3.5 h-3.5 text-[#03c75a]"
                  />
                  <span className="">BOJOGAE AI</span>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-white/10 text-slate-200 text-[11px] font-bold">
                  총 {vm.promptCount}종 보고서 · AI 자동 추천 · 고객 자동 매칭
                </span>
              </div>
              <Link
                className="text-[11.5px] font-extrabold text-amber-300 hover:underline flex items-center gap-1"
                to="/proposals?tab=favorites"
              >
                ★ 내 즐겨찾기 프롬프트({vm.favoriteCount}) 바로 열기 ↗
              </Link>
            </div>

            <div className="space-y-1.5 pt-1">
              <h1 className="text-2xl sm:text-3xl lg:text-[31px] font-black tracking-tight text-white leading-tight">
                {vm.name}님, 오늘은 어떤 보고서를 만들까요?
              </h1>
              <p className="text-xs sm:text-sm font-semibold text-slate-300">
                제안서 AI 자동 추천과 고객 포털(1:1 상담), A4 보험 지식 21종, 보험사 19개사 고객등록·보조개 AI까지 한곳에서 바로 실행하세요.
              </p>
            </div>

            <div className="home-hero-primary-row">
              <Link
                data-discover="true"
                className="ns-hero-cta home-hero-btn-primary shadow-lg"
                to="/proposals?tab=all"
              >
                <Icon name="sparkles" className="w-4 h-4" />
                <span>보고서 만들기 ({vm.promptCount}종)</span>
                <Icon name="arrow-right" className="w-4 h-4" />
              </Link>

              <Link
                data-discover="true"
                className="home-hero-btn-portal"
                to={portal?.unreadChatCount > 0 ? "/crm/portal?tab=chat" : "/crm/portal"}
              >
                <Icon name="smartphone" className="w-4 h-4" />
                <span>고객 포털 · 1:1 상담</span>
                {hasPoints && portal?.unreadChatCount > 0 ? (
                  <span className="home-hero-btn-tag is-alert">
                    새 톡 {portal.unreadChatCount}
                  </span>
                ) : (
                  <span className="home-hero-btn-tag is-teal">NEW</span>
                )}
              </Link>

              <Link
                data-discover="true"
                className="home-hero-btn-insurer"
                to="/insurer-registration/apply"
              >
                <Icon name="bot" className="w-4 h-4" />
                <span>보험사 고객등록</span>
                {insurer?.needsAttentionCount > 0 ? (
                  <span className="home-hero-btn-tag is-alert">
                    대기 {insurer.needsAttentionCount}
                  </span>
                ) : (
                  <span className="home-hero-btn-tag is-blue">19개사 BETA</span>
                )}
              </Link>

              <Link
                data-discover="true"
                className="home-hero-btn-ai"
                to="/assistant"
              >
                <Icon name="message-circle" className="w-4 h-4" />
                <span>보조개 AI</span>
                <span className="home-hero-btn-tag is-purple">BETA</span>
              </Link>
            </div>

            <div className="home-hero-sub-row">
              <button
                type="button"
                className="home-hero-pill"
                onClick={() => openKnowledgeDrawer()}
                style={{ cursor: "pointer" }}
              >
                <Icon name="book-open" className="w-3.5 h-3.5 text-purple-300" />
                <span>보험 지식·상담자료</span>
                <span className="home-hero-pill-badge">21종 PDF</span>
              </button>
              <Link data-discover="true" className="home-hero-pill" to="/claims/new">
                <Icon name="receipt" className="w-3.5 h-3.5 text-emerald-400" />
                <span>보험금 청구</span>
                <span className="home-hero-pill-badge">모바일팩스 0꼬막</span>
              </Link>
              <Link data-discover="true" className="home-hero-pill" to="/proposal-trends">
                <Icon name="trending-up" className="w-3.5 h-3.5 text-emerald-300" />
                <span>설계 트렌드</span>
              </Link>
              <Link data-discover="true" className="home-hero-pill" to="/crm/documents">
                <Icon name="folder-open" className="w-3.5 h-3.5 text-amber-300" />
                <span>고객 문서함</span>
              </Link>
              <Link data-discover="true" className="home-hero-pill" to="/insurers">
                <Icon name="landmark" className="w-3.5 h-3.5 text-purple-300" />
                <span>보험사 정보·링크</span>
              </Link>
              {!vm.isAndroidWebView && (
                <a
                  href={ANDROID_APP_PLAY_STORE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="home-hero-pill is-android"
                >
                  <Icon name="smartphone" className="w-3.5 h-3.5 text-emerald-300" />
                  <span>Android 앱 다운로드</span>
                  <span className="home-hero-pill-badge">Google Play</span>
                </a>
              )}
            </div>
          </div>

          {vm.favorites}
        </div>

        {vm.banner}
      </div>

      <div className="ns-card p-4 sm:p-5 bg-white space-y-3.5 border-l-4 border-l-[#03c75a]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b border-[#f1f5f9]">
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="w-8 h-8 rounded-xl bg-primary-soft text-primary flex items-center justify-center shrink-0">
              <Icon name="contact-round" className="w-4 h-4" />
            </span>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <p className="text-sm sm:text-base font-black text-[#121314]">
                  내고객·계약 업무
                </p>
                <span className="px-2 py-0.5 rounded-full bg-primary-soft text-primary text-[11px] font-black">
                  고객관리 · 할 일·방문 일정 직통 연결
                </span>
              </div>
              <p className="text-xs font-semibold text-[#64748b]">
                각 항목을 클릭하면{" "}
                <strong className="text-[#121314]">[고객관리 &gt; 내 고객]</strong>
                ,{" "}
                <strong className="text-[#121314]">[고객관리 &gt; 내 계약]</strong>
                , <strong className="text-[#121314]">[할 일·방문 일정]</strong>{" "}
                페이지의 해당 필터로 바로 이동합니다.
              </p>
            </div>
          </div>

          <div className="home-crm-actions">
            <Link
              data-discover="true"
              className="home-crm-chip-btn is-portal"
              to={portal?.unreadChatCount > 0 ? "/crm/portal?tab=chat" : "/crm/portal"}
            >
              <Icon name="message-circle" className="w-3.5 h-3.5" />
              <span>고객 포털 (1:1 상담)</span>
              {hasPoints && portal?.unreadChatCount > 0 ? (
                <span className="home-crm-chip-badge is-alert">
                  미읽음 {portal.unreadChatCount}
                </span>
              ) : hasPoints && portal?.linkedCustomers > 0 ? (
                <span className="home-crm-chip-badge">
                  {portal.linkedCustomers.toLocaleString("ko-KR")}명
                </span>
              ) : null}
            </Link>
            <Link data-discover="true" className="home-crm-chip-btn" to="/crm/documents">
              <Icon name="folder-open" className="w-3.5 h-3.5" />
              <span>
                고객 문서함
                {hasPoints && vault ? ` (${Number(vault.total || 0).toLocaleString("ko-KR")})` : ""}
              </span>
            </Link>
            <Link data-discover="true" className="home-crm-chip-btn" to="/crm/calendar-sync">
              <span className={`home-crm-dot ${calendar?.connected ? "is-on" : ""}`} aria-hidden="true" />
              <Icon name="calendar-days" className="w-3.5 h-3.5" />
              <span>{calendar?.connected ? "캘린더 (연동됨)" : "캘린더(달력)"}</span>
            </Link>
            <Link
              data-discover="true"
              className="px-3.5 py-1.5 rounded-xl bg-[#121314] hover:bg-primary text-white text-xs font-black flex items-center gap-1 transition-colors"
              to="/crm/tasks"
            >
              <span>전체 업무</span>
              <Icon name="chevron-right" className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-center">
          <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-4 gap-2">
            <Link
              data-discover="true"
              className="p-3 rounded-xl bg-[#f8fafc] hover:bg-primary-soft/50 border border-[#e6eaee] hover:border-primary transition-all block"
              to="/crm/customers"
            >
              <div className="text-[11px] font-bold text-[#64748b] flex items-center justify-between">
                <span>고객관리 &gt; 내 고객</span>
                <Icon name="users" className="w-3.5 h-3.5 text-primary" />
              </div>
              <span
                id="chipTextCustomers"
                className="block text-sm sm:text-[15px] font-black text-[#121314] mt-1"
              >
                {vm.crmLabel("customers", "관리 고객 ", "명")}
              </span>
            </Link>

            <Link
              data-discover="true"
              className="p-3 rounded-xl bg-[#f8fafc] hover:bg-sub-soft/50 border border-[#e6eaee] hover:border-sub transition-all block"
              to="/crm/contracts"
            >
              <div className="text-[11px] font-bold text-[#64748b] flex items-center justify-between">
                <span>고객관리 &gt; 내 계약</span>
                <Icon name="file-check-2" className="w-3.5 h-3.5 text-sub" />
              </div>
              <span
                id="chipTextContracts"
                className="block text-sm sm:text-[15px] font-black text-[#121314] mt-1"
              >
                {vm.crmLabel("contracts", "계약 ", "건")}
              </span>
            </Link>

            <Link
              data-discover="true"
              className="p-3 rounded-xl bg-primary-soft/70 hover:bg-primary-soft border-2 border-primary transition-all block"
              to="/crm/tasks?scope=TODAY"
            >
              <div className="text-[11px] font-extrabold text-primary flex items-center justify-between">
                <span>할 일·방문 일정</span>
                <Icon name="sun" className="w-3.5 h-3.5 text-primary" />
              </div>
              <span
                id="chipTextToday"
                className="block text-sm sm:text-[15px] font-black text-primary mt-1"
              >
                {vm.crmLabel("today", "오늘 ", "건")}
              </span>
            </Link>

            <Link
              data-discover="true"
              className="p-3 rounded-xl bg-rose-50/60 hover:bg-rose-50 border border-rose-200 transition-all block"
              to="/crm/tasks?scope=OVERDUE"
            >
              <div className="text-[11px] font-extrabold text-[#f04452] flex items-center justify-between">
                <span>미처리 리터치</span>
                <Icon
                  name="alert-circle"
                  className="w-3.5 h-3.5 text-[#f04452]"
                />
              </div>
              <span
                id="chipTextOverdue"
                className="block text-sm sm:text-[15px] font-black text-[#f04452] mt-1"
              >
                {vm.crmLabel("overdue", "기한 초과 ", "건")}
              </span>
            </Link>
          </div>

          <div className="lg:col-span-5 p-3 rounded-xl bg-gradient-to-r from-[#ecfdf5] via-[#f8fafc] to-[#f5f3ff] border border-[#a7f3d0] space-y-2">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-black text-[#121314] flex items-center gap-1">
                <Icon name="bell-ring" className="w-3.5 h-3.5 text-primary" />
                <span>
                  오늘·이번 주 자동 감지 고객 이벤트 (내계약·내고객 연동)
                </span>
              </span>
              <Link
                className="font-extrabold text-primary hover:underline"
                to="/crm/tasks"
              >
                일정 관리 ↗
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-1.5 text-[11.5px]">
              {vm.events}
            </div>
          </div>
        </div>
      </div>

      <section className="home-ops-section" aria-labelledby="homeOpsTitle">
        <div className="home-ops-header">
          <div>
            <div className="home-ops-title-row">
              <h2 id="homeOpsTitle" className="home-ops-title">
                신규 · 자동화 업무 대시보드
              </h2>
              <span className="home-ops-header-badge">실시간 집계</span>
            </div>
            <p className="home-ops-subtitle">
              고객 포털(1:1 상담), 보험사 고객등록 자동화, 고객 문서함, 보험금 청구 팩스, 보조개 AI, 설계 트렌드, 세무자동화 현황을 한눈에 확인하세요.
            </p>
          </div>
          {!hasPoints && (
            <Link to="/my-coins" className="home-ops-lock-note">
              <Icon name="shield-check" className="w-3.5 h-3.5" />
              <span>꼬막 보유 시 실시간 집계 및 기능 이용 가능 →</span>
            </Link>
          )}
        </div>

        {/* 고객 포털 (1:1 상담) 대표 스포트라이트 카드 */}
        <article className="home-ops-portal-card">
          <div className="home-ops-portal-head">
            <div className="home-ops-title-wrap">
              <span className="home-ops-portal-icon">
                <Icon name="smartphone" className="w-5 h-5" />
              </span>
              <div>
                <div className="home-ops-title-row">
                  <p className="home-ops-portal-title">고객 포털 · 1:1 상담</p>
                  <span className="home-ops-portal-new">NEW</span>
                  {hasPoints && portal?.unreadChatCount > 0 && (
                    <span className="home-ops-alert-pill">
                      미읽은 톡 {portal.unreadChatCount}건
                    </span>
                  )}
                </div>
                <p className="home-ops-portal-sub">
                  내 얼굴 앱 아이콘(PWA) · 카톡형 실시간 1:1 채팅 · 디지털 명함 · 제안서 열람 레이더 · 모바일 청구 접수
                </p>
              </div>
            </div>
            <div className="home-ops-portal-actions">
              <Link to="/crm/portal?tab=chat" className="home-ops-portal-primary">
                <Icon name="message-circle" className="w-3.5 h-3.5" />
                <span>1:1 상담방 열기 →</span>
              </Link>
              <Link to="/crm/portal" className="home-ops-portal-secondary">
                포털 허브
              </Link>
              <Link to="/crm/portal?tab=settings" className="home-ops-portal-secondary">
                명함·사진 설정
              </Link>
              <a
                href="/crm/portal/preview"
                target="_blank"
                rel="noopener noreferrer"
                className="home-ops-portal-secondary"
              >
                고객 화면 미리보기 ↗
              </a>
              <a
                href="https://youtu.be/etYIP8ziCEc"
                target="_blank"
                rel="noopener noreferrer"
                className="home-ops-portal-secondary"
                style={{ borderColor: "#fca5a5", color: "#b91c1c" }}
              >
                ▶ 2분 소개 영상 ↗
              </a>
            </div>
          </div>

          <div className="home-ops-portal-kpis">
            <Link
              to="/crm/portal?tab=chat"
              className={`home-ops-portal-kpi ${hasPoints && portal?.unreadChatCount > 0 ? "is-alert" : ""}`}
            >
              <span className="home-ops-portal-kpi-label">미읽은 1:1 채팅</span>
              <strong className="home-ops-portal-kpi-val">
                {hasPoints && portal ? fmtCount(portal.unreadChatCount, "건") : "—"}
              </strong>
              <span className="home-ops-portal-kpi-sub">사진·파일 실시간 상담</span>
            </Link>

            <Link to="/crm/portal?tab=links" className="home-ops-portal-kpi">
              <span className="home-ops-portal-kpi-label">연결 고객 · 앱 설치</span>
              <strong className="home-ops-portal-kpi-val">
                {hasPoints && portal
                  ? `${portal.linkedCustomers.toLocaleString("ko-KR")}명 · PWA ${portal.pwaInstalled}명`
                  : "—"}
              </strong>
              <span className="home-ops-portal-kpi-sub">내 얼굴 홈 화면 아이콘</span>
            </Link>

            <Link to="/crm/portal?tab=claims" className="home-ops-portal-kpi">
              <span className="home-ops-portal-kpi-label">대기 청구 · AI 확인</span>
              <strong className="home-ops-portal-kpi-val">
                {hasPoints && portal
                  ? `청구 ${portal.pendingClaims} · 확인 ${portal.pendingChecks}`
                  : "—"}
              </strong>
              <span className="home-ops-portal-kpi-sub">연속촬영 서류·전자동의서</span>
            </Link>

            <Link to="/crm/portal?tab=radar" className="home-ops-portal-kpi">
              <span className="home-ops-portal-kpi-label">제안서 열람 · 예약</span>
              <strong className="home-ops-portal-kpi-val">
                {hasPoints && portal
                  ? `열람 ${portal.proposalViews} · 예약 ${portal.upcomingBookings}`
                  : "—"}
              </strong>
              <span className="home-ops-portal-kpi-sub">체류시간 감지·2단계 예약</span>
            </Link>
          </div>
        </article>

        <div className="home-ops-grid">
          {/* 1. 보험사 고객등록 자동화 */}
          <article className="home-ops-card is-blue">
            <div className="home-ops-card-top">
              <div className="home-ops-title-wrap">
                <span className="home-ops-icon">
                  <Icon name="bot" className="w-5 h-5" />
                </span>
                <div>
                  <p className="home-ops-name">보험사 고객등록 자동화</p>
                  <p className="home-ops-sublabel">손보·생보 19개사 · KB 보장분석</p>
                </div>
              </div>
              <span className="home-ops-badge">BETA</span>
            </div>
            <div className="home-ops-kpi">
              <strong className="home-ops-value">
                {hasPoints && insurer ? fmtCount(insurer.completedCount, "건 완료") : "—"}
              </strong>
              <span className="home-ops-meta">
                연동 계정{" "}
                {hasPoints && insurer
                  ? `${insurer.accountCount}개사 (정상 ${insurer.validAccountCount})`
                  : "—"}
              </span>
            </div>
            <div className="home-ops-pills">
              <span className="home-ops-pill is-info">
                진행 중 {hasPoints && insurer ? `${insurer.activeCount}건` : "—"}
              </span>
              <span className="home-ops-pill is-good">
                KB 보장분석 {hasPoints && insurer ? `${insurer.kbCoverageSavedCount}건` : "—"}
              </span>
              {hasPoints && insurer?.needsAttentionCount > 0 ? (
                <span className="home-ops-alert-pill">
                  <Icon name="clock" className="w-3 h-3" />
                  {insurer.otpWaitingCount > 0 ? `OTP ${insurer.otpWaitingCount}` : ""}
                  {insurer.otpWaitingCount > 0 && insurer.arsWaitingCount > 0 ? " · " : ""}
                  {insurer.arsWaitingCount > 0 ? `ARS ${insurer.arsWaitingCount}` : ""}
                  {" 대기"}
                </span>
              ) : hasPoints && insurer?.failedCount > 0 ? (
                <span className="home-ops-alert-pill is-warn">
                  실패 {insurer.failedCount}건
                </span>
              ) : null}
            </div>
            <div className="home-ops-footer">
              <div className="home-ops-links">
                <Link to="/insurer-registration/apply" className="home-ops-link">
                  신청 →
                </Link>
                <Link to="/insurer-registration/history" className="home-ops-link-muted">
                  이력
                </Link>
                <Link to="/insurer-registration/accounts" className="home-ops-link-muted">
                  계정 관리
                </Link>
              </div>
              <span className="home-ops-meta">
                최근 {hasPoints && insurer ? `${insurer.totalJobs}건` : "—"}
              </span>
            </div>
          </article>

          {/* 2. 고객 문서함 */}
          <article className="home-ops-card is-teal">
            <div className="home-ops-card-top">
              <div className="home-ops-title-wrap">
                <span className="home-ops-icon">
                  <Icon name="folder-open" className="w-5 h-5" />
                </span>
                <div>
                  <p className="home-ops-name">고객 문서함</p>
                  <p className="home-ops-sublabel">보장분석 PDF · 고객 서류 보관</p>
                </div>
              </div>
              <span className="home-ops-badge">NEW</span>
            </div>
            <div className="home-ops-kpi">
              <strong className="home-ops-value">
                {hasPoints && vault ? fmtCount(vault.total, "건") : "—"}
              </strong>
              <span className="home-ops-meta">고객별 통합 보관</span>
            </div>
            <div className="home-ops-pills">
              <span className="home-ops-pill is-info">
                자동수집 {hasPoints && vault ? `${vault.auto_count || 0}건` : "—"}
              </span>
              <span className="home-ops-pill">
                직접 업로드 {hasPoints && vault ? `${vault.manual_count || 0}건` : "—"}
              </span>
            </div>
            <div className="home-ops-footer">
              <Link to="/crm/documents" className="home-ops-link">
                문서함 열기 →
              </Link>
              <span className="home-ops-meta">PDF · 이미지 보관</span>
            </div>
          </article>

          {/* 3. 보험금 청구 · 모바일팩스 */}
          <article className="home-ops-card is-emerald">
            <div className="home-ops-card-top">
              <div className="home-ops-title-wrap">
                <span className="home-ops-icon">
                  <Icon name="receipt" className="w-5 h-5" />
                </span>
                <div>
                  <p className="home-ops-name">보험금 청구 · 모바일팩스</p>
                  <p className="home-ops-sublabel">청구서 자동작성 · 팩스 발송</p>
                </div>
              </div>
              <span className="home-ops-badge">0꼬막</span>
            </div>
            <div className="home-ops-kpi">
              <strong className="home-ops-value">
                {hasPoints && claims ? fmtCount(claims.all, "건") : "—"}
              </strong>
              <span className="home-ops-meta">
                파일 보관 {hasPoints && claims ? fmtCount(claims.saved, "건") : "—"}
              </span>
            </div>
            <div className="home-ops-pills">
              <span className="home-ops-pill is-good">
                발송 성공 {hasPoints && claims ? `${claims.success || 0}건` : "—"}
              </span>
              <span className="home-ops-pill is-info">
                진행 중 {hasPoints && claims ? `${claims.active1h || 0}건` : "—"}
              </span>
            </div>
            <div className="home-ops-footer">
              <div className="home-ops-links">
                <Link to="/claims/new" className="home-ops-link">
                  새 청구 →
                </Link>
                <Link to="/claims/history" className="home-ops-link-muted">
                  청구내역
                </Link>
              </div>
              <span className="home-ops-meta">모바일 공유 지원</span>
            </div>
          </article>

          {/* 4. 보조개 AI 어시스턴트 */}
          <article className="home-ops-card is-purple">
            <div className="home-ops-card-top">
              <div className="home-ops-title-wrap">
                <span className="home-ops-icon">
                  <Icon name="message-circle" className="w-5 h-5" />
                </span>
                <div>
                  <p className="home-ops-name">보조개 AI 어시스턴트</p>
                  <p className="home-ops-sublabel">병력 추천 · 주간문자 · 내 CRM</p>
                </div>
              </div>
              <span className="home-ops-badge">BETA</span>
            </div>
            <div className="home-ops-kpi">
              <strong className="home-ops-value">
                {hasPoints && assistant?.quota
                  ? `${Number(assistant.quota.daily_remaining ?? 0).toLocaleString("ko-KR")}회 남음`
                  : "—"}
              </strong>
              <span className="home-ops-meta">
                오늘{" "}
                {hasPoints && assistant?.quota
                  ? `${assistant.quota.daily_used ?? 0}/${assistant.quota.daily_limit ?? 0}회`
                  : "—"}
              </span>
            </div>
            <div className="home-ops-pills">
              <span className="home-ops-pill is-info">
                최근 대화 {hasPoints && assistant ? `${assistant.conversationCount}건` : "—"}
              </span>
              <span className="home-ops-pill">주간문자 10세트</span>
            </div>
            <div className="home-ops-footer">
              <Link to="/assistant" className="home-ops-link">
                AI 대화 열기 →
              </Link>
              <span className="home-ops-meta">유튜브 안부 문구</span>
            </div>
          </article>

          {/* 5. 설계 트렌드 */}
          <article className="home-ops-card is-indigo">
            <div className="home-ops-card-top">
              <div className="home-ops-title-wrap">
                <span className="home-ops-icon">
                  <Icon name="trending-up" className="w-5 h-5" />
                </span>
                <div>
                  <p className="home-ops-name">설계 트렌드</p>
                  <p className="home-ops-sublabel">최근 30일 GA 현장 시세 비교</p>
                </div>
              </div>
              <span className="home-ops-badge">NEW</span>
            </div>
            <div className="home-ops-kpi">
              <strong className="home-ops-value">
                {hasPoints && market?.ready ? fmtCount(market.snapshotCount, "건") : "—"}
              </strong>
              <span className="home-ops-meta">
                {hasPoints && market?.ready
                  ? `${market.insurerCount}개 보험사`
                  : "시장 집계"}
              </span>
            </div>
            <div className="home-ops-pills">
              {hasPoints && market?.ready && market.topTheme ? (
                <span className="home-ops-pill is-info">
                  {market.topTheme.label}
                </span>
              ) : (
                <span className="home-ops-pill">비통치 · 간병인 시세</span>
              )}
              {hasPoints && market?.ready && market.topProduct?.insurer_name && (
                <span className="home-ops-pill">
                  인기: {market.topProduct.insurer_name}
                </span>
              )}
            </div>
            <div className="home-ops-footer">
              <Link to="/proposal-trends" className="home-ops-link">
                실시간 시세 보기 →
              </Link>
              <span className="home-ops-meta">
                {hasPoints && market?.latestDate ? `기준 ${market.latestDate}` : "기준일 —"}
              </span>
            </div>
          </article>

          {/* 6. 설계사 세무자동화 */}
          <article className="home-ops-card is-amber">
            <div className="home-ops-card-top">
              <div className="home-ops-title-wrap">
                <span className="home-ops-icon">
                  <Icon name="calculator" className="w-5 h-5" />
                </span>
                <div>
                  <p className="home-ops-name">설계사 세무자동화</p>
                  <p className="home-ops-sublabel">
                    {taxYear}년 · {hasPoints && tax ? tax.bookkeepingLabel : "장부 · 원천징수"}
                  </p>
                </div>
              </div>
              <span className="home-ops-badge">BETA</span>
            </div>
            <div className="home-ops-kpi">
              <strong className="home-ops-value">
                {hasPoints && tax ? formatCompactKrw(tax.totalIncome) : "—"}
              </strong>
              <span className="home-ops-meta">
                {taxYear}년 총수입
              </span>
            </div>
            <div className="home-ops-pills">
              <span className="home-ops-pill">
                확정 경비 {hasPoints && tax ? formatCompactKrw(tax.confirmedExpense) : "—"}
              </span>
              <span className="home-ops-pill">
                원천세 {hasPoints && tax ? formatCompactKrw(tax.withheldTotal) : "—"}
              </span>
              {hasPoints && tax?.pendingCount > 0 && (
                <span className="home-ops-alert-pill is-warn">
                  미검토 {tax.pendingCount}건
                </span>
              )}
            </div>
            <div className="home-ops-footer">
              <Link to="/tax" className="home-ops-link">
                세무 장부 열기 →
              </Link>
              <span className="home-ops-meta">
                {hasPoints && tax?.expectedRefundOrPayable != null
                  ? tax.isRefund
                    ? `예상 환급 +${formatCompactKrw(tax.expectedRefundOrPayable)}`
                    : `추가 납부 ${formatCompactKrw(Math.abs(tax.expectedRefundOrPayable))}`
                  : "경조사비 증빙 보관"}
              </span>
            </div>
          </article>
        </div>

        <div className="home-quick-strip">
          <Link to="/crm/calendar-sync" className="home-quick-item">
            <span className="home-quick-icon">
              <Icon name="calendar-days" className="w-4 h-4 text-primary" />
            </span>
            <div className="home-quick-meta">
              <span className="home-quick-title">캘린더(달력) · 구글 연동</span>
              <span className="home-quick-desc">
                {hasPoints && calendar?.connected
                  ? `연동됨 · ${calendar.google_email || "Google 캘린더"}`
                  : "미연결 · 양방향 일정 동기화"}
              </span>
            </div>
          </Link>

          <Link to="/kakao-message-templates/absence-preset" className="home-quick-item">
            <span className="home-quick-icon">
              <Icon name="message-circle" className="w-4 h-4 text-amber-600" />
            </span>
            <div className="home-quick-meta">
              <span className="home-quick-title">부재카톡 · 상용구/서명</span>
              <span className="home-quick-desc">원클릭 부재 안내 · 사은품톡 설정</span>
            </div>
          </Link>

          <Link to="/crm/customers" className="home-quick-item">
            <span className="home-quick-icon">
              <Icon name="sparkles" className="w-4 h-4 text-sub" />
            </span>
            <div className="home-quick-meta">
              <span className="home-quick-title">고객 AI 간편등록</span>
              <span className="home-quick-desc">텍스트 · 이미지 20MB 자동 채우기</span>
            </div>
          </Link>

          {vm.isAndroidWebView ? (
            <Link to="/insurers" className="home-quick-item">
              <span className="home-quick-icon">
                <Icon name="landmark" className="w-4 h-4 text-sub" />
              </span>
              <div className="home-quick-meta">
                <span className="home-quick-title">보험사 정보·링크</span>
                <span className="home-quick-desc">고객센터 · 전산 · 카드납 링크</span>
              </div>
            </Link>
          ) : (
            <Link to="/talk/download" className="home-quick-item">
              <span className="home-quick-icon">
                <Icon name="download" className="w-4 h-4 text-primary" />
              </span>
              <div className="home-quick-meta">
                <span className="home-quick-title">보조개톡 다운로드</span>
                <span className="home-quick-desc">PC 카톡 자동 발송 도우미</span>
              </div>
            </Link>
          )}
        </div>

        {!vm.isAndroidWebView && (
          <div className="home-android-app-banner">
            <div className="home-android-app-info">
              <span className="home-android-app-icon">
                <GooglePlayIcon size={20} />
              </span>
              <div className="home-android-app-copy">
                <div className="home-android-app-title-row">
                  <span className="home-android-app-title">
                    보조개 Android 앱 출시 · 실시간 알림 받기
                  </span>
                  <span className="home-android-app-new">NEW</span>
                </div>
                <p className="home-android-app-desc">
                  앱을 설치하면 보험사 고객등록(OTP·완료), 보고서 완성, 팩스 전송 결과를 휴대폰 알림으로 바로 확인할 수 있습니다.
                </p>
              </div>
            </div>
            <a
              href={ANDROID_APP_PLAY_STORE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="home-android-app-cta"
              aria-label={ANDROID_APP_DOWNLOAD_LABEL}
            >
              <GooglePlayIcon size={17} />
              <span>Google Play에서 다운로드 ↗</span>
            </a>
          </div>
        )}
      </section>

      <section
        className="ns-card p-4 sm:p-5 bg-white space-y-3 home-knowledge-section"
        aria-label="현장 상담용 A4 보험 지식 자료실"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="home-knowledge-icon">
              <Icon name="book-open" className="w-4 h-4" />
            </span>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <p className="text-sm sm:text-base font-black text-[#121314]">
                  현장 상담용 A4 보험 지식 자료실
                </p>
                <span className="home-knowledge-badge">
                  21종 · 즉시 열람 / PDF 인쇄 / 고객 공유
                </span>
              </div>
              <p className="text-xs font-semibold text-[#64748b]">
                주제를 누르면 현재 화면을 벗어나지 않고 우측 상담자료 창에서 바로 열립니다.
              </p>
            </div>
          </div>
          <Link
            to="/boards/insurance-knowledge"
            className="home-knowledge-more"
          >
            자료실 전체 보기 →
          </Link>
        </div>

        <div className="home-knowledge-grid">
          {[
            { topic: "CORE", label: "실손·항암·연금·종신·달러", sub: "핵심 인쇄물 5편" },
            { topic: "DISEASE", label: "후유장해·수술·2대·치매", sub: "도표·장해% 4편" },
            { topic: "LIFE", label: "운전자·태아·치아·펫·청구", sub: "생활·청구 5편" },
            { topic: "FIRE", label: "화재·공장·영업장·승강기·약국", sub: "화재·배상 6편" },
            { topic: "CORP", label: "법인·CEO 보험", sub: "상속·퇴직 1편" },
            { topic: "ALL", label: "전체 21편 바로 검색", sub: "Alt+K 단축키" },
          ].map((item) => (
            <button
              key={item.topic}
              type="button"
              onClick={() => openKnowledgeDrawer({ topic: item.topic })}
              className="home-knowledge-card"
            >
              <span className="home-knowledge-card-title">
                {item.label}
              </span>
              <span className="home-knowledge-card-sub">
                {item.sub}
              </span>
            </button>
          ))}
        </div>
      </section>

      <div className="space-y-5">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="ns-card p-4 bg-white flex flex-col justify-center gap-2">
          <Link
            className="cursor-pointer flex flex-wrap gap-2 items-center justify-between group"
            to="/my-coins"
          >
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-[#fffbeb] border border-[#fde68a] flex items-center justify-center shrink-0">
                <img
                  src="/images/kkomak.svg"
                  width="28"
                  height="28"
                  alt=""
                  aria-hidden="true"
                />
              </div>
              <div className="">
                <span className="text-xs font-extrabold text-[#92400e] block">
                  보유 꼬막
                </span>
                <h6
                  id="homeKkomakCount"
                  style={{ color: vm.balanceAction === "topup" ? "#c62828" : undefined }}
                  className="text-2xl font-black text-[#121314]"
                >
                  {vm.number("total_points")}
                </h6>
              </div>
            </div>
            <span className="px-2 py-1 rounded-lg bg-[#fffbeb] text-[#b45309] text-[11px] font-black group-hover:bg-amber-500 group-hover:text-white transition-colors">
              내꼬막 내역 ↗
            </span>
          </Link>
          <BalanceAction action={vm.balanceAction} />
          </div>

          <a
            className="cursor-pointer ns-card p-4 bg-white hover:border-primary flex items-center justify-between group"
            href="#recentWorkSection"
          >
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-primary-soft text-primary flex items-center justify-center shrink-0">
                <Icon name="zap" className="w-6 h-6" />
              </div>
              <div className="">
                <span className="text-xs font-extrabold text-[#64748b] block">
                  진행 중
                </span>
                <h6
                  id="homeInProgressCount"
                  className="text-2xl font-black text-[#121314]"
                >
                  {vm.number("active_reports")}
                </h6>
              </div>
            </div>
            <span
              id="homeInProgressBadge"
              className="px-2 py-1 rounded-lg bg-[#f4f6f8] text-[#475569] text-[11px] font-extrabold group-hover:bg-primary-soft group-hover:text-primary transition-colors"
            >
              {"진행 상태 보기 ↓"}
            </span>
          </a>

          <a
            className="cursor-pointer ns-card p-4 bg-white hover:border-primary flex items-center justify-between group"
            href="#recentWorkSection"
          >
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-primary-soft text-primary flex items-center justify-center shrink-0">
                <Icon name="check-circle-2" className="w-6 h-6" />
              </div>
              <div className="">
                <span className="text-xs font-extrabold text-[#64748b] block">
                  완료한 보고서
                </span>
                <h6
                  id="homeCompletedCount"
                  className="text-2xl font-black text-[#121314]"
                >
                  {vm.number("completed_reports")}
                </h6>
              </div>
            </div>
            <span className="px-2 py-1 rounded-lg bg-primary-soft text-primary text-[11px] font-black">
              최근 작업 보기 ↓
            </span>
          </a>

          <a
            className="cursor-pointer ns-card p-4 bg-white hover:border-sub flex items-center justify-between group"
            href="#latestNewsSection"
          >
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-sub-soft text-sub flex items-center justify-center shrink-0">
                <Icon name="megaphone" className="w-6 h-6" />
              </div>
              <div className="">
                <span className="text-xs font-extrabold text-[#64748b] block">
                  새로운 소식
                </span>
                <h6 className="text-2xl font-black text-[#121314]">
                  {vm.newsCount}
                </h6>
              </div>
            </div>
            <span className="px-2 py-1 rounded-lg bg-sub-soft text-sub text-[11px] font-black">
              최신 소식 보기 ↓
            </span>
          </a>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
          <section className="ns-card p-5 bg-white space-y-3.5">
            <div className="flex items-center justify-between">
              <div className="">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded-md bg-primary text-white text-[10.5px] font-black">
                    NEW ARRIVAL
                  </span>
                  <h6 className="text-base sm:text-lg font-black text-[#121314]">
                    새로 나온 보고서
                  </h6>
                </div>
                <p className="text-xs font-semibold text-[#64748b] mt-0.5">
                  최근 새롭게 등록된 보고서입니다. 클릭 시 해당 프롬프트로
                  이동합니다.
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  aria-label="새로 나온 보고서 이전 보고서"
                  className="w-8 h-8 rounded-xl border border-[#e6eaee] hover:border-primary flex items-center justify-center"
                  style={{ minWidth: 36, minHeight: 36 }}
                  onClick={() => vm.slide("newReportsTrack", -1)}
                >
                  <Icon name="chevron-left" className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  aria-label="새로 나온 보고서 다음 보고서"
                  className="w-8 h-8 rounded-xl border border-[#e6eaee] hover:border-primary flex items-center justify-center"
                  style={{ minWidth: 36, minHeight: 36 }}
                  onClick={() => vm.slide("newReportsTrack", 1)}
                >
                  <Icon name="chevron-right" className="w-4 h-4" />
                </button>
                <Link
                  data-discover="true"
                  className="px-2.5 py-1.5 rounded-xl bg-[#f4f6f8] hover:bg-primary-soft hover:text-primary text-xs font-extrabold text-[#334155]"
                  to="/proposals?tab=all"
                >
                  전체 보기 ({vm.promptCount}종)
                </Link>
              </div>
            </div>

            <div className="relative">
              <div
                id="newReportsTrack"
                className="flex gap-3.5 overflow-x-auto no-scrollbar scroll-smooth pb-1"
              >
                {vm.latest}
              </div>
            </div>

            {vm.dots("latest")}
          </section>

          <section className="ns-card p-5 bg-white space-y-3.5">
            <div className="flex items-center justify-between">
              <div className="">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded-md bg-sub text-white text-[10.5px] font-black">
                    UPDATED
                  </span>
                  <h6 className="text-base sm:text-lg font-black text-[#121314]">
                    최근 업데이트된 보고서
                  </h6>
                </div>
                <p className="text-xs font-semibold text-[#64748b] mt-0.5">
                  최근 내용이 업데이트된 보고서입니다.
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  aria-label="최근 업데이트된 보고서 이전 보고서"
                  className="w-8 h-8 rounded-xl border border-[#e6eaee] hover:border-sub flex items-center justify-center"
                  style={{ minWidth: 36, minHeight: 36 }}
                  onClick={() => vm.slide("updatedReportsTrack", -1)}
                >
                  <Icon name="chevron-left" className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  aria-label="최근 업데이트된 보고서 다음 보고서"
                  className="w-8 h-8 rounded-xl border border-[#e6eaee] hover:border-sub flex items-center justify-center"
                  style={{ minWidth: 36, minHeight: 36 }}
                  onClick={() => vm.slide("updatedReportsTrack", 1)}
                >
                  <Icon name="chevron-right" className="w-4 h-4" />
                </button>
                <Link
                  data-discover="true"
                  className="px-2.5 py-1.5 rounded-xl bg-[#f4f6f8] hover:bg-sub-soft hover:text-sub text-xs font-extrabold text-[#334155]"
                  to="/proposals?tab=all"
                >
                  전체 보기 ({vm.promptCount}종)
                </Link>
              </div>
            </div>

            <div className="relative">
              <div
                id="updatedReportsTrack"
                className="flex gap-3.5 overflow-x-auto no-scrollbar scroll-smooth pb-1"
              >
                {vm.updated}
              </div>
            </div>

            {vm.dots("updated")}
          </section>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <section className="ns-card p-5 bg-white space-y-3.5">
            <div className="flex items-center justify-between border-b border-[#f1f5f9] pb-3">
              <div className="">
                <div className="flex items-center gap-2">
                  <Icon name="trophy" className="w-4 h-4 text-amber-500" />
                  <h6 className="text-base sm:text-lg font-black text-[#121314]">
                    요즘 많이 사용하는 보고서
                  </h6>
                </div>
                <p className="text-xs font-semibold text-[#64748b] mt-0.5">
                  최근 30일 동안 완성된 보고서를 기준으로 집계했습니다.
                </p>
              </div>
              <Link
                data-discover="true"
                className="px-2.5 py-1.5 rounded-xl bg-[#f4f6f8] hover:bg-primary-soft hover:text-primary text-xs font-extrabold text-[#334155]"
                to="/proposals?tab=all"
              >
                전체 보기
              </Link>
            </div>

            <div className="">
              <div id="popularRankingList" className="space-y-2">
                {vm.popular}
              </div>
            </div>
          </section>

          <section className="ns-card p-5 bg-white space-y-3.5">
            <div className="flex items-center justify-between border-b border-[#f1f5f9] pb-3">
              <div className="">
                <div className="flex items-center gap-2">
                  <Icon name="star" className="w-4 h-4 text-amber-500" />
                  <h6 className="text-base sm:text-lg font-black text-[#121314]">
                    내가 자주 만드는 보고서
                  </h6>
                </div>
                <p className="text-xs font-semibold text-[#64748b] mt-0.5">
                  내 완료 기록을 기준으로 빠르게 다시 시작할 수 있습니다.
                </p>
              </div>
              <Link
                data-discover="true"
                className="px-2.5 py-1.5 rounded-xl bg-[#f4f6f8] hover:bg-primary-soft hover:text-primary text-xs font-extrabold text-[#334155]"
                to="/proposals?tab=favorites"
              >
                즐겨찾기 보기
              </Link>
            </div>

            <div className="">
              <div id="myFrequentRankingList" className="space-y-2">
                {vm.personal}
              </div>
            </div>
          </section>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div
            id="recentWorkSection"
            className="lg:col-span-7 ns-card p-5 bg-white space-y-3.5"
          >
            <div className="flex items-center justify-between border-b border-[#f1f5f9] pb-3">
              <div className="flex items-center gap-2">
                <span className="w-7 h-7 rounded-xl bg-primary-soft text-primary flex items-center justify-center">
                  <Icon name="history" className="w-4 h-4" />
                </span>
                <div>
                  <h6 className="text-base sm:text-lg font-black text-[#121314]">
                    최근 작업
                  </h6>
                  <p className="text-[11.5px] font-semibold text-[#64748b]">
                    클릭하면 완성된 보고서를 다시 열람하거나 같은 양식
                    프롬프트로 재시작합니다.
                  </p>
                </div>
              </div>
              <Link
                data-discover="true"
                className="px-2.5 py-1.5 rounded-xl bg-[#f4f6f8] hover:bg-primary-soft hover:text-primary text-xs font-extrabold text-[#334155]"
                to="/proposals?tab=all"
              >
                전체 보기
              </Link>
            </div>

            <div
              id="recentWorksContainer"
              className="divide-y divide-[#f1f5f9]"
            >
              {vm.recent}
            </div>
          </div>

          <div
            id="latestNewsSection"
            className="lg:col-span-5 ns-card p-5 bg-white flex flex-col justify-between space-y-4"
          >
            <div className="space-y-3.5">
              <div className="flex items-center justify-between border-b border-[#f1f5f9] pb-3">
                <div className="flex items-center gap-2">
                  <span className="w-7 h-7 rounded-xl bg-rose-50 text-[#f04452] flex items-center justify-center">
                    <Icon name="flame" className="w-4 h-4" />
                  </span>
                  <div>
                    <h6 className="text-base sm:text-lg font-black text-[#121314]">
                      최신 소식
                    </h6>
                    <p className="text-[11.5px] font-semibold text-[#64748b]">
                      게시판 &gt; 공지사항 · 보험 지식 연동
                    </p>
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-rose-50 text-[#f04452] text-[10.5px] font-black">
                  BOARD
                </span>
              </div>

              <div id="latestNewsContainer" className="space-y-2.5">
                {vm.news}
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-[#f8fafc] border border-[#e6eaee] flex items-center justify-between gap-2 text-xs">
              <div>
                <div className="font-black text-[#121314]">
                  도움말 센터 · 카카오톡 1:1 문의
                </div>
                <div className="text-[11px] font-semibold text-[#64748b]">
                  사용법 영상(FAQ) 확인 및 실시간 상담
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <Link
                  className="px-2.5 py-1.5 rounded-xl bg-white border border-[#d1d6db] font-extrabold text-[#121314] hover:border-primary"
                  to="/help/faq"
                >
                  FAQ
                </Link>
                <a
                  href="https://pf.kakao.com/_xjaxjmX/chat"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-2.5 py-1.5 rounded-xl bg-[#fee500] text-[#191600] font-black"
                >
                  1:1 카톡문의 ↗
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
