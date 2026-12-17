import { useEffect, useState } from "react";
import { Alert, CircularProgress } from "@mui/material";
import ProfileIcon from "./design/ProfileIcon";
import { PlanHgaBetaBadge, PlanHgaSetupDialog } from "@/pages/crm/PlanHgaDialogs";
import {
  deletePlanHgaCredentials,
  ensurePlanHgaSession,
  getPlanHgaStatus,
  planhgaError,
} from "@/services/planhga-service";

export default function PlanHgaConnectionSection() {
  const [status, setStatus] = useState(null);
  const [setupOpen, setSetupOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    getPlanHgaStatus()
      .then((data) => {
        if (!active) return;
        setStatus(data);
        if (data?.configured && !data?.session_active && data?.last_error !== "planhga_invalid_credentials") {
          ensurePlanHgaSession()
            .then((res) => {
              if (active && res?.connection) setStatus(res.connection);
            })
            .catch(() => {});
        }
      })
      .catch((err) => {
        if (active) setError(planhgaError(err));
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleDisconnect() {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const next = await deletePlanHgaCredentials();
      setStatus(next);
      setNotice("PlanHGA 계정 연동을 해제했습니다.");
    } catch (err) {
      setError(planhgaError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="ns-card profile-account-section" aria-labelledby="planhga-connection-title">
      <header className="profile-account-heading">
        <span className="profile-account-icon">
          <ProfileIcon name="id-card" />
        </span>
        <h2 id="planhga-connection-title" style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
          현대홈쇼핑 PlanHGA 연동
          <PlanHgaBetaBadge />
        </h2>
      </header>
      {notice && <Alert severity="success">{notice}</Alert>}
      {error && <Alert severity="error">{error}</Alert>}
      {!status && !error && <CircularProgress size={24} aria-label="PlanHGA 연동 상태 조회 중" />}
      {status && (
        <ul className="profile-account-panel profile-social-list">
          <li className="profile-social-row" aria-label="PlanHGA 계정">
            <div className="profile-panel-heading">
              <h3>
                PlanHGA 업무지원시스템
                {status.login_id ? ` (${status.login_id})` : ""}
              </h3>
              <span className="profile-account-badge" data-connected={status.configured}>
                {status.configured
                  ? status.session_active
                    ? "인증 활성"
                    : "계정 저장됨 (재인증 필요)"
                  : "미연동"}
              </span>
            </div>
            <div className="profile-social-actions">
              <button
                type="button"
                className="profile-account-button profile-account-secondary"
                aria-busy={busy} disabled={busy}
                onClick={() => setSetupOpen(true)}
              >
                {status.configured ? "계정 변경 · 알림톡 인증" : "계정 설정하기"}
              </button>
              {status.configured && (
                <button
                  type="button"
                  className="profile-account-button profile-account-danger-outline"
                  aria-busy={busy} disabled={busy}
                  onClick={handleDisconnect}
                >
                  연동 해제
                </button>
              )}
            </div>
          </li>
        </ul>
      )}
      <PlanHgaSetupDialog
        open={setupOpen}
        status={status}
        onClose={() => setSetupOpen(false)}
        onStatusChange={setStatus}
      />
    </section>
  );
}
