/* eslint-disable react/prop-types */
import { useEffect, useState } from "react";
import {
  Alert,
  Button,
  Checkbox,
  Dialog,
  FormControlLabel,
  Stack,
  Typography,
} from "@mui/material";
import { crmError, crmGet, crmPost } from "@/services/crm-service";
import { CustomerPopupHeader } from "./CustomerReference";
import PortalConsentReceiptDialog from "./PortalConsentReceiptDialog";

export const RRN_FULL_REGEX =
  /(?<![0-9])([0-9]{6})[ \t]*[-‐‑–—]?[ \t]*[0-9]{7}(?![0-9])/g;

export function hasFullResidentNumber(text) {
  if (!text || typeof text !== "string") return false;
  RRN_FULL_REGEX.lastIndex = 0;
  return RRN_FULL_REGEX.test(text);
}

export function maskResidentNumbers(text) {
  if (!text || typeof text !== "string") return text || "";
  return text.replace(RRN_FULL_REGEX, "$1-*******");
}

export const CONSENT_STATUS_META = {
  NONE: { label: "민감정보 미동의", tone: "muted" },
  VERBAL: { label: "구두 동의", tone: "amber" },
  WRITTEN: { label: "서면 동의", tone: "green" },
  ELECTRONIC: { label: "전자동의 완료", tone: "emerald" },
};

const CONSENT_SELECT_OPTIONS = [
  { value: "NONE", label: "미동의" },
  { value: "VERBAL", label: "구두 동의" },
  { value: "WRITTEN", label: "서면 동의" },
  { value: "ELECTRONIC", label: "전자동의 완료" },
];

async function copyClipboardText(text) {
  if (navigator?.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed";
  textarea.style.opacity = "0";
  document.body.appendChild(textarea);
  textarea.select();
  document.execCommand("copy");
  document.body.removeChild(textarea);
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function openPrintableConsentForm(customer) {
  const popup = window.open("", "_blank", "width=760,height=900");
  if (!popup) return false;
  const name = escapeHtml(customer?.name || "______________");
  const phone = escapeHtml(customer?.phone || "미입력");
  const rrn = escapeHtml(customer?.resident_number || customer?.birth_raw || "앞 7자리만 기재");
  const todayStr = escapeHtml(new Date().toISOString().slice(0, 10));
  const htmlDoc = `<!doctype html>
<html lang="ko">
<head>
  <meta charset="utf-8" />
  <title>개인(신용)·민감정보 수집·이용 및 처리위탁 동의서</title>
  <style>
    body { font-family: "Malgun Gothic", "Pretendard", sans-serif; color: #111827; padding: 28px; line-height: 1.6; max-width: 720px; margin: 0 auto; }
    h1 { font-size: 20px; margin: 0 0 6px; border-bottom: 2px solid #111827; padding-bottom: 10px; }
    .meta { font-size: 12px; color: #4b5563; margin-bottom: 16px; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 16px; font-size: 13px; }
    th, td { border: 1px solid #d1d5db; padding: 8px 10px; text-align: left; }
    th { width: 140px; background: #f3f4f6; }
    .box { border: 1px solid #d1d5db; border-radius: 8px; padding: 12px 14px; margin-bottom: 12px; font-size: 12.5px; }
    .box h2 { font-size: 14px; margin: 0 0 6px; }
    .sign { margin-top: 24px; display: flex; justify-content: space-between; align-items: flex-end; font-size: 14px; }
    .noprint { margin-bottom: 14px; text-align: right; }
    @media print { .noprint { display: none; } }
  </style>
</head>
<body>
  <div class="noprint"><button onclick="window.print()">인쇄 / PDF 저장</button></div>
  <h1>개인(신용)·민감정보 수집·이용 및 처리위탁 동의서</h1>
  <div class="meta">보조개(BOJOGAE) 보험설계사 CRM · 고객 상담 및 설계 의뢰용</div>
  <table>
    <tr><th>고객 성명</th><td>${name}</td><th>연락처</th><td>${phone}</td></tr>
    <tr><th>식별번호</th><td colspan="3">${rrn} (주민등록번호 뒤 6자리는 수집하지 않음)</td></tr>
  </table>
  <div class="box">
    <h2>1. 개인정보 수집·이용 동의 [ □ 동의  □ 미동의 ]</h2>
    <p>수집 항목: 성명, 생년월일/주민번호 앞 7자리, 연락처, 주소, 직업, 상담 이력<br/>
    이용 목적: 보험 상담, 보장 분석, 계약·청구 관리 및 설계 의뢰 지원<br/>
    보유 기간: 위탁 종료 또는 고객 삭제 요청 시 지체 없이 파기(관계 법령 보존 대상 제외)</p>
  </div>
  <div class="box">
    <h2>2. 민감정보(질병·상해·복약) 별도 동의 (개인정보보호법 제23조) [ □ 동의  □ 미동의 ]</h2>
    <p>수집 항목: 고혈압·고지혈증·당뇨 등 복약 여부, 과거 진단·입원·수술·통원 등 병력 및 고지사항<br/>
    이용 목적: 보험 상품 사전 인수심사(설계 의뢰) 및 청약 고지사항 확인<br/>
    보안 조치: DB 필드 암호화 저장 및 접근기록(접속로그) 관리</p>
  </div>
  <div class="box">
    <h2>3. 개인정보 처리위탁 및 AI 자동 파싱(국외이전) 안내 [ □ 동의  □ 미동의 ]</h2>
    <p>수탁자: 보조개(BOJOGAE) CRM 운영사(고객·상담·병력 관리 시스템 제공)<br/>
    AI 자동 파싱 활용 시: OpenAI(미국)로 텍스트·이미지를 일시 전송할 수 있으며 모델 학습에 사용되지 않습니다(주민번호 뒤 7자리 자동 마스킹).</p>
  </div>
  <div class="sign">
    <div>작성일: ${todayStr}</div>
    <div>동의자 성명: _____________________ (서명 또는 인)</div>
  </div>
</body>
</html>`;
  popup.document.open();
  popup.document.write(htmlDoc);
  popup.document.close();
  return true;
}

export function SensitiveInfoNotice({
  compact = false,
  hasRrnWarning = false,
  onMaskRrn,
}) {
  return (
    <div className={`crm-privacy-notice${compact ? " compact" : ""}`}>
      <p>
        <strong>민감정보 안내:</strong> 병력·복약 이력은 고객의 사전 동의를 받은 내용만 입력해 주세요.
        주민등록번호 13자리가 포함되면 뒤 7자리는 <code>-*******</code>로 자동 마스킹됩니다.
      </p>
      {hasRrnWarning && (
        <div className="crm-privacy-rrn-warn" role="alert">
          <span>주민등록번호 전체(13자리)가 감지되었습니다. 뒤 7자리는 마스킹 후 저장됩니다.</span>
          {onMaskRrn && (
            <button type="button" onClick={onMaskRrn}>
              뒤 7자리 즉시 마스킹
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export function CustomerConsentPanel({
  customer,
  status = "NONE",
  consentAt = null,
  consentNote = "",
  editable = false,
  onChange,
  onConsentLinkCreated,
}) {
  const [creatingLink, setCreatingLink] = useState(false);
  const [linkResult, setLinkResult] = useState(null);
  const [linkError, setLinkError] = useState("");
  const [copied, setCopied] = useState(false);
  const [receiptOpen, setReceiptOpen] = useState(false);

  const meta = CONSENT_STATUS_META[status] || CONSENT_STATUS_META.NONE;
  const customerId = customer?.id;

  async function handleCreateConsentLink() {
    if (!customerId || creatingLink) return;
    setCreatingLink(true);
    setLinkError("");
    setCopied(false);
    try {
      const res = await crmPost(`/customers/${customerId}/consent-links`, {});
      setLinkResult(res);
      if (res?.consent_url) {
        await copyClipboardText(res.consent_url).catch(() => {});
        setCopied(true);
      }
      onConsentLinkCreated?.(res);
    } catch (e) {
      setLinkError(crmError(e));
    } finally {
      setCreatingLink(false);
    }
  }

  return (
    <div className="crm-consent-panel">
      <div className="crm-consent-head">
        <div>
          <span className={`crm-consent-badge crm-consent-badge--${meta.tone}`}>
            {meta.label}
          </span>
          {consentAt && (
            <small className="crm-consent-date">
              {String(consentAt).slice(0, 10)}
            </small>
          )}
        </div>
        <div className="crm-consent-actions">
          {customerId && (
            <button
              type="button"
              className="crm-quick-chip"
              aria-busy={Boolean(creatingLink)} disabled={creatingLink}
              onClick={handleCreateConsentLink}
            >
              {creatingLink ? "링크 생성 중…" : copied ? "✓ 전자동의 링크 복사됨" : "📱 모바일 전자동의 링크"}
            </button>
          )}
          <button
            type="button"
            className="crm-quick-chip"
            onClick={() => openPrintableConsentForm(customer)}
          >
            🖨️ 동의서 인쇄·PDF
          </button>
          {customerId && status === "ELECTRONIC" && (
            <button
              type="button"
              className="crm-quick-chip"
              onClick={() => setReceiptOpen(true)}
            >
              📄 전자동의 증빙
            </button>
          )}
        </div>
      </div>

      {editable && onChange && (
        <div className="crm-consent-editor">
          <label>
            <span>동의 상태</span>
            <select
              value={status}
              onChange={(e) => {
                const nextStatus = e.target.value;
                onChange({
                  sensitive_consent_status: nextStatus,
                  sensitive_consent_at:
                    nextStatus === "NONE"
                      ? null
                      : consentAt || new Date().toISOString(),
                });
              }}
            >
              {CONSENT_SELECT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>동의 확인 메모</span>
            <input
              type="text"
              maxLength={300}
              placeholder="예: 12/04 통화 구두동의 또는 서면동의 수령"
              value={consentNote || ""}
              onChange={(e) =>
                onChange({ sensitive_consent_note: e.target.value })
              }
            />
          </label>
        </div>
      )}

      {!editable && consentNote && (
        <p className="crm-consent-note">{consentNote}</p>
      )}

      {linkResult?.consent_url && (
        <div className="crm-consent-link-box">
          <span>고객 전달용 링크 (7일간 유효):</span>
          <code>{linkResult.consent_url}</code>
          <button
            type="button"
            className="crm-quick-chip"
            onClick={() => {
              void copyClipboardText(linkResult.consent_url).then(() => setCopied(true));
            }}
          >
            복사
          </button>
        </div>
      )}

      {linkError && <p className="crm-consent-error">{linkError}</p>}

      {customerId && (
        <PortalConsentReceiptDialog
          open={receiptOpen}
          customerId={customerId}
          customerName={customer?.name || ""}
          onClose={() => setReceiptOpen(false)}
        />
      )}
    </div>
  );
}

export function CrmPrivacyAgreementDialog({ open, status, onAgreed }) {
  const [agreeConsignment, setAgreeConsignment] = useState(false);
  const [agreeCustomerConsent, setAgreeCustomerConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (!open) return null;

  async function handleSubmit() {
    if (!agreeConsignment || !agreeCustomerConsent || busy) return;
    setBusy(true);
    setError("");
    try {
      const updated = await crmPost("/privacy/agree", {});
      onAgreed?.(updated);
    } catch (e) {
      setError(crmError(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open
      fullWidth
      maxWidth="sm"
      aria-labelledby="crm-privacy-agreement-title"
      slotProps={{ paper: { className: "crm-customer-dialog" } }}
    >
      <CustomerPopupHeader
        id="crm-privacy-agreement-title"
        title="고객 개인·민감정보 처리위탁 및 보안 고지"
        icon="shield"
        description={`고객 정보·병력·상담 이력을 안전하게 관리하기 위해 최초 1회 확인이 필요합니다. (${status?.required_version || ""})`}
      />
      <div className="customer-ref-modal-body">
        <section className="crm-customer-form-section">
          <div className="crm-privacy-terms-box">
            <strong>1. 개인정보 처리위탁 구조 (위탁자: 설계사 · 수탁자: 보조개)</strong>
            <p>
              설계사님이 입력하는 고객 정보·상담 이력·병력/복약 정보 및 설계 의뢰 내역은 설계사님의
              업무를 보조하기 위한 위탁 저장 데이터입니다.
            </p>
            <strong>2. 민감정보 사전동의 및 주민번호 뒤 7자리 보호</strong>
            <p>
              질병·상해·복약 등 민감정보(개인정보보호법 제23조)는 고객 본인의 적법한 사전 동의를 받은
              범위에서만 입력해야 합니다. 보조개는 주민번호 앞 7자리 외 뒤 6자리 입력·전송을 차단·마스킹합니다.
            </p>
            <strong>3. 암호화 · 접속기록 · 국외 AI 처리위탁 · 자동 파기</strong>
            <p>
              병력·복약·상담 내용은 DB 암호화 저장되며 조회·수정 접속기록을 보관합니다. AI 자동 파싱
              사용 시 OpenAI(미국, 학습 미사용)로 일시 전송될 수 있고, 삭제한 고객 데이터는 유예기간
              ({status?.soft_delete_retention_days || 30}일) 경과 후 물리 파기할 수 있습니다.
            </p>
          </div>
          <FormControlLabel
            control={
              <Checkbox data-guide-field="consignment"
                checked={agreeConsignment}
                onChange={(e) => setAgreeConsignment(e.target.checked)}
              />
            }
            label="보조개 CRM 개인정보 처리위탁 및 AI 국외이전·보안 정책을 확인했습니다."
          />
          <FormControlLabel
            control={
              <Checkbox data-guide-field="customerConsent"
                checked={agreeCustomerConsent}
                onChange={(e) => setAgreeCustomerConsent(e.target.checked)}
              />
            }
            label="고객 민감정보(병력·복약)는 고객 본인의 사전 동의를 확보한 내용만 입력하겠습니다."
          />
          {error && <Alert severity="error">{error}</Alert>}
        </section>
      </div>
      <footer className="customer-ref-modal-footer">
        <span>동의 내역과 일시는 보안 감사 로그에 기록됩니다.</span>
        <button
          type="button"
          className="customer-ref-primary"
          aria-busy={Boolean(busy)} data-disabled-reason="위탁 및 고객 동의 확인 항목을 모두 체크해 주세요." data-focus-field={!agreeConsignment?'consignment':'customerConsent'}
          disabled={busy || !agreeConsignment || !agreeCustomerConsent}
          onClick={handleSubmit}
        >
          {busy ? "저장 중…" : "확인 및 동의 후 내고객 사용"}
        </button>
      </footer>
    </Dialog>
  );
}

export function CrmPrivacyDashboardDialog({ open, status, onClose, onStatusChange }) {
  const [logs, setLogs] = useState([]);
  const [loadingLogs, setLoadingLogs] = useState(false);
  const [purging, setPurging] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    let active = true;
    setLoadingLogs(true);
    setNotice("");
    setError("");
    Promise.all([crmGet("/privacy/status"), crmGet("/privacy/audit-logs", { limit: 30 })])
      .then(([nextStatus, logsRes]) => {
        if (!active) return;
        onStatusChange?.(nextStatus);
        setLogs(logsRes?.items || []);
      })
      .catch((e) => {
        if (active) setError(crmError(e));
      })
      .finally(() => {
        if (active) setLoadingLogs(false);
      });
    return () => {
      active = false;
    };
  }, [open, onStatusChange]);

  if (!open) return null;

  async function handlePurge(includeRecent) {
    if (purging) return;
    setPurging(true);
    setError("");
    setNotice("");
    try {
      const res = await crmPost("/privacy/purge-deleted", {
        include_recent: includeRecent,
        confirmed: true,
      });
      if (res?.status) onStatusChange?.(res.status);
      setNotice(`삭제 고객 ${res?.purged_count || 0}건의 DB 데이터를 완전 파기했습니다.`);
      const logsRes = await crmGet("/privacy/audit-logs", { limit: 30 });
      setLogs(logsRes?.items || []);
    } catch (e) {
      setError(crmError(e));
    } finally {
      setPurging(false);
    }
  }

  return (
    <Dialog
      open
      onClose={purging ? undefined : onClose}
      fullWidth
      maxWidth="sm"
      aria-labelledby="crm-privacy-dashboard-title"
      slotProps={{ paper: { className: "crm-customer-dialog" } }}
    >
      <CustomerPopupHeader
        id="crm-privacy-dashboard-title"
        title="개인정보 · 민감정보 보안 관리"
        icon="shield"
        description="DB 암호화, 삭제 고객 완전 파기, 민감정보 접속기록을 한눈에 관리합니다."
        onClose={onClose}
        busy={purging}
      />
      <div className="customer-ref-modal-body">
        <section className="crm-customer-form-section">
          <div className="crm-privacy-stats">
            <div>
              <small>민감정보 DB 암호화</small>
              <strong>{status?.encryption_active ? "적용 중 (Fernet AES)" : "미설정"}</strong>
            </div>
            <div>
              <small>위탁·보안 약관 동의</small>
              <strong>{status?.agreed ? String(status.agreed_at || "").slice(0, 10) : "미동의"}</strong>
            </div>
            <div>
              <small>삭제 대기 고객 (완전 파기 가능)</small>
              <strong>
                {status?.soft_deleted_count ?? 0}건 (30일 경과 {status?.expired_deleted_count ?? 0}건)
              </strong>
            </div>
          </div>
          <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
            <Button
              size="small"
              variant="outlined"
              aria-busy={Boolean(purging)} data-disabled-reason="삭제할 대상이 없습니다."
              disabled={purging || !(status?.expired_deleted_count > 0)}
              onClick={() => handlePurge(false)}
            >
              30일 경과 삭제고객 파기
            </Button>
            <Button
              size="small"
              color="error"
              variant="outlined"
              aria-busy={Boolean(purging)} data-disabled-reason="삭제할 대상이 없습니다."
              disabled={purging || !(status?.soft_deleted_count > 0)}
              onClick={() => handlePurge(true)}
            >
              삭제 대기 고객 즉시 완전 파기
            </Button>
          </Stack>
          {notice && <Alert severity="success">{notice}</Alert>}
          {error && <Alert severity="error">{error}</Alert>}
        </section>

        <section className="crm-customer-form-section">
          <div className="crm-quick-section-head">
            <h3>민감정보 접속·처리 감사 로그</h3>
            <Typography variant="caption" color="text.secondary">
              최대 {status?.audit_retention_days || 730}일 보관 정책
            </Typography>
          </div>
          {loadingLogs ? (
            <p className="crm-quick-history-empty">감사 로그를 불러오는 중입니다…</p>
          ) : !logs.length ? (
            <p className="crm-quick-history-empty">기록된 감사 로그가 없습니다.</p>
          ) : (
            <ul className="crm-audit-list">
              {logs.map((log) => (
                <li key={log.id}>
                  <span className="crm-quick-history-pill crm-quick-history-pill--blue">
                    {log.action}
                  </span>
                  <strong>{log.detail || "-"}</strong>
                  <time>{String(log.created_at || "").slice(0, 16).replace("T", " ")}</time>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
      <footer className="customer-ref-modal-footer">
        <span>계약/첨부와 연결된 삭제 고객은 법정 증빙 보호를 위해 파기에서 제외됩니다.</span>
        <button type="button" onClick={onClose}>
          닫기
        </button>
      </footer>
    </Dialog>
  );
}
