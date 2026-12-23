import { useEffect, useState } from "react";
import { Alert, CircularProgress } from "@mui/material";
import ProfileIcon from "./design/ProfileIcon";
import { KoneSetupDialog } from "@/pages/crm/KoneDialogs";
import {
  deleteKoneCredentials,
  ensureKoneSession,
  getKoneStatus,
  koneError,
} from "@/services/kone-service";

export default function KoneConnectionSection() {
  const [status, setStatus] = useState(null);
  const [setupOpen, setSetupOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    getKoneStatus()
      .then((data) => {
        if (!active) return;
        setStatus(data);
        if (data?.configured && !data?.session_active && data?.last_error !== "kone_invalid_credentials") {
          ensureKoneSession()
            .then((res) => {
              if (active && res?.connection) setStatus(res.connection);
            })
            .catch(() => {});
        }
      })
      .catch((err) => {
        if (active) setError(koneError(err));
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
      const next = await deleteKoneCredentials();
      setStatus(next);
      setNotice("K-one 계정 연동을 해제했습니다.");
    } catch (err) {
      setError(koneError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="ns-card profile-account-section" aria-labelledby="kone-connection-title">
      <header className="profile-account-heading">
        <span className="profile-account-icon">
          <ProfileIcon name="id-card" />
        </span>
        <h2 id="kone-connection-title">현대홈쇼핑 강대한사업단 K-one 연동</h2>
      </header>
      {notice && <Alert severity="success">{notice}</Alert>}
      {error && <Alert severity="error">{error}</Alert>}
      {!status && !error && <CircularProgress size={24} aria-label="K-one 연동 상태 조회 중" />}
      {status && (
        <ul className="profile-account-panel profile-social-list">
          <li className="profile-social-row" aria-label="K-one 계정">
            <div className="profile-panel-heading">
              <h3>
                K-one 영업지원 플랫폼
                {status.login_id ? ` (${status.login_id})` : ""}
              </h3>
              <span className="profile-account-badge" data-connected={status.configured && status.session_active}>
                {status.configured
                  ? status.session_active
                    ? "연동 활성"
                    : "계정 저장됨 (재연결 필요)"
                  : "미연동"}
              </span>
            </div>
            <div className="profile-social-actions">
              <button
                type="button"
                className="profile-account-button profile-account-secondary"
                aria-busy={busy}
                disabled={busy}
                onClick={() => setSetupOpen(true)}
              >
                {status.configured ? "계정 변경 · 재연결" : "계정 설정하기"}
              </button>
              {status.configured && (
                <button
                  type="button"
                  className="profile-account-button profile-account-danger-outline"
                  aria-busy={busy}
                  disabled={busy}
                  onClick={handleDisconnect}
                >
                  연동 해제
                </button>
              )}
            </div>
          </li>
        </ul>
      )}
      <KoneSetupDialog
        open={setupOpen}
        status={status}
        onClose={() => setSetupOpen(false)}
        onStatusChange={setStatus}
      />
    </section>
  );
}
