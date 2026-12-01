import { useEffect, useState } from "react";
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, Stack, Typography } from "@mui/material";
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

  return <Stack component="section" spacing={1.5} sx={{ py: 2 }}>
    <Typography component="h2" variant="h6">소셜 로그인 관리</Typography>
    {new URLSearchParams(window.location.search).get("social") === "connected" && <Alert severity="success">소셜 로그인 연결을 완료했습니다.</Alert>}
    {error && <Alert severity="error">{error}</Alert>}
    {reauth && <Button onClick={async () => {
      try {
        await logout();
        window.location.assign("/login");
      } catch { setError("다시 로그인을 시작하지 못했습니다."); }
    }}>다시 로그인</Button>}
    {linked && Object.entries(socialProviderNames).map(([provider, name]) => (
      <Stack key={provider} direction="row" alignItems="center" spacing={1} flexWrap="wrap">
        <Typography sx={{ flex: 1 }}>{name} · {linked.includes(provider) ? "연결됨" : "미연결"}</Typography>
        <Button disabled={busy} onClick={() => connect(provider)}>{linked.includes(provider) ? "계정 변경" : "새로 연결"}</Button>
        {linked.includes(provider) && <Button color="error" disabled={busy} onClick={() => setSelected(provider)}>연결 끊기</Button>}
      </Stack>
    ))}
    <Dialog open={Boolean(selected)} onClose={() => !busy && setSelected("")}>
      <DialogTitle>{socialProviderNames[selected]} 로그인 연결을 끊을까요?</DialogTitle>
      <DialogContent>회원 정보는 유지됩니다. 로그아웃한 뒤 다시 연결하려면 보조개에 등록한 이메일로 인증해 주세요.</DialogContent>
      <DialogActions><Button disabled={busy} onClick={() => setSelected("")}>취소</Button><Button disabled={busy} color="error" onClick={disconnect}>연결 끊기</Button></DialogActions>
    </Dialog>
  </Stack>;
}
