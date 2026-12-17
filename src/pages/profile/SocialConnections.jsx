import { useEffect, useState } from "react";
import { Alert, CircularProgress, Dialog } from "@mui/material";
import ProfileIcon from "./design/ProfileIcon";
import { useAuth } from "@/auth/AuthContext";
import api from "@/services/api-caller";
import { socialProviderNames } from "@/services/auth-service";

export default function SocialConnections() {
  const { logout } = useAuth();
  const [reauth, setReauth] = useState(false);
  const [linked, setLinked] = useState(null);
  const [selected, setSelected] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(new URLSearchParams(window.location.search).get("error") === "social_account_already_linked"
    ? "선택한 소셜 계정은 다른 회원에게 연결되어 있습니다." : "");
  useEffect(() => {
    let active = true;
    api.get("/api/v1/auth/connections").then(({ data }) => { if (active) setLinked(data); })
      .catch(() => { if (active) setError("소셜 연결 상태를 불러오지 못했습니다."); });
    return () => { active = false; };
  }, []);

  async function connect(provider) {
    setBusy(true);
    setError("");
    try {
      const path = provider.toLowerCase();
      const { data } = await api.post(`/api/v1/auth/connections/${path}/start`);
      window.location.assign(`${api.baseUrl}/api/v1/auth/${path}/connect?intent=${encodeURIComponent(data.intent)}`);
    } catch (requestError) {
      if (requestError.response?.data?.detail === "recent_login_required") {
        setReauth(true);
        setError("소셜 연결을 변경하려면 기존 로그인 수단으로 다시 로그인해 주세요.");
        return;
      }
      setError("연결을 시작하지 못했습니다. 다시 시도해 주세요.");
    } finally { setBusy(false); }
  }

  async function disconnect() {
    setBusy(true);
    setError("");
    try {
      await api.delete(`/api/v1/auth/connections/${selected.toLowerCase()}`);
      setLinked(current => current.filter(provider => provider !== selected));
      setSelected("");
    } catch {
      setError("연결을 끊지 못했습니다. 다시 시도해 주세요.");
      setSelected("");
    } finally { setBusy(false); }
  }

  const closeDialog = () => { if (!busy) setSelected(""); };

  return <section className="ns-card profile-account-section" aria-labelledby="social-connections-title">
    <header className="profile-account-heading">
      <span className="profile-account-icon"><ProfileIcon name="id-card" /></span>
      <h2 id="social-connections-title">소셜 로그인 관리</h2>
    </header>
    {new URLSearchParams(window.location.search).get("social") === "connected" && <Alert severity="success">소셜 로그인 연결을 완료했습니다.</Alert>}
    {error && <Alert severity="error">{error}</Alert>}
    {reauth && <button type="button" className="profile-account-button profile-account-secondary" onClick={async () => {
      try {
        await logout();
        window.location.assign("/login");
      } catch { setError("다시 로그인을 시작하지 못했습니다."); }
    }}>다시 로그인</button>}
    {!linked && !error && <CircularProgress size={24} aria-label="소셜 연결 상태 조회 중" />}
    {linked && <ul className="profile-account-panel profile-social-list">
      {Object.entries(socialProviderNames).map(([provider, name]) => {
        const connected = linked.includes(provider);
        return <li key={provider} className="profile-social-row" aria-label={name}>
          <div className="profile-panel-heading">
            <h3>{name}</h3>
            <span className="profile-account-badge" data-connected={connected}>{connected ? "연결됨" : "미연결"}</span>
          </div>
          <div className="profile-social-actions">
            <button type="button" className="profile-account-button profile-account-secondary" aria-busy={busy} disabled={busy}
              onClick={() => connect(provider)}>{connected ? "계정 변경" : "새로 연결"}</button>
            {connected && <button type="button" className="profile-account-button profile-account-danger-outline"
              aria-busy={busy} disabled={busy} onClick={() => setSelected(provider)}>연결 끊기</button>}
          </div>
        </li>;
      })}
    </ul>}
    <Dialog open={Boolean(selected)} onClose={closeDialog} aria-labelledby="social-disconnect-title"
      maxWidth={false} slotProps={{ paper: { className: "profile-design profile-modal" } }}>
      <div className="profile-dialog-shell">
        <header>
          <div><ProfileIcon name="id-card" /><h2 id="social-disconnect-title">{socialProviderNames[selected]} 로그인 연결 끊기</h2></div>
          <button type="button" aria-label="닫기" aria-busy={busy} disabled={busy} onClick={closeDialog}><ProfileIcon name="x" /></button>
        </header>
        <div className="profile-dialog-body profile-account-dialog-body">
          <p className="profile-account-description">회원 정보는 유지됩니다. 로그아웃한 뒤 다시 연결하려면 보조개에 등록한 이메일로 인증해 주세요.</p>
          <div className="profile-dialog-actions">
            <button type="button" aria-busy={busy} disabled={busy} onClick={closeDialog}>취소</button>
            <button type="button" className="profile-danger" aria-busy={busy} disabled={busy} onClick={disconnect}>연결 끊기</button>
          </div>
        </div>
      </div>
    </Dialog>
  </section>;
}
