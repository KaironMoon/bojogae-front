import { useEffect, useState } from "react";
import { Alert, Button, FormControlLabel, Paper, Stack, Switch, Typography } from "@mui/material";
import apiCaller from "@/services/api-caller";

const ENDPOINT = "/api/v1/admin/ai-collection-policy";

export default function AiCollectionPolicySettings() {
  const [settings, setSettings] = useState(null);
  const [disallowed, setDisallowed] = useState(true);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;
    apiCaller.get(ENDPOINT).then(({ data }) => {
      if (active) {
        setSettings(data);
        setDisallowed(data.ai_collection_disallowed);
      }
    }).catch(() => {
      if (active) setError("AI 수집 금지 설정을 불러오지 못했습니다. 페이지를 새로고침해 주세요.");
    });
    return () => { active = false; };
  }, []);

  const save = async () => {
    setWorking(true);
    setError("");
    setMessage("");
    try {
      const { data } = await apiCaller.put(ENDPOINT, { ai_collection_disallowed: disallowed });
      setSettings(data);
      setDisallowed(data.ai_collection_disallowed);
      setMessage(data.ai_collection_disallowed
        ? "AI 수집 금지 안내를 켰습니다."
        : "AI 수집 금지 안내를 껐습니다. 점검 후 다시 켜 주세요.");
    } catch (failure) {
      setError(failure.response?.data?.detail === "ai_collection_policy_schema_required"
        ? "AI 수집 금지 설정용 DB 준비가 필요합니다."
        : "설정을 저장하지 못했습니다. 현재 적용 상태를 새로고침해 확인해 주세요.");
    } finally {
      setWorking(false);
    }
  };

  return (
    <Paper variant="outlined" sx={{ p: 3, borderRadius: 3 }}>
      <Stack spacing={2}>
        <Typography variant="h6" fontWeight={800}>AI 수집 금지 안내</Typography>
        <Typography variant="body2" color="text.secondary">
          켜면 AI 봇에 사이트 수집 금지를 안내합니다. AI로 사이트를 점검할 때는 잠시 끄고, 점검 후 다시 켜 주세요.
          공유 링크 열람과 카카오톡 미리보기는 그대로 유지되며, 보고서의 검색·보관 금지 표시도 유지됩니다.
        </Typography>
        {error && <Alert severity="error">{error}</Alert>}
        {message && <Alert severity="success">{message}</Alert>}
        {!settings && !error && <Typography color="text.secondary">설정을 불러오는 중...</Typography>}
        {settings && <>
          {!settings.schema_ready && <Alert severity="warning">설정용 DB 준비 후 변경할 수 있습니다. 현재는 수집 금지 안내를 유지합니다.</Alert>}
          <Typography variant="body2">현재 적용: {settings.ai_collection_disallowed ? "켜짐" : "꺼짐"}</Typography>
          <FormControlLabel label="AI 수집 금지 안내 사용" control={
            <Switch checked={disallowed} disabled={working || !settings.schema_ready}
              onChange={(event) => { setDisallowed(event.target.checked); setMessage(""); }} />
          } />
          <Alert severity="info">변경 후 저장을 눌러야 적용됩니다. AI 쪽 캐시나 정책에 따라 해제가 바로 반영되지 않을 수 있습니다. 수집 금지를 강제로 차단하는 기능은 아닙니다.</Alert>
          {!settings.ai_collection_disallowed && <Alert severity="warning">현재 AI 수집 금지 안내가 꺼져 있습니다. 점검을 마쳤다면 다시 켜 주세요.</Alert>}
          <Button variant="contained" onClick={save}
            aria-busy={Boolean(working)} data-disabled-reason={!settings.schema_ready ? '수집 정책을 저장할 서버 설정이 준비되지 않았습니다.' : '변경된 수집 정책이 없습니다.'}
            disabled={working || !settings.schema_ready || disallowed === settings.ai_collection_disallowed}
            sx={{ alignSelf: "flex-start" }}>
            {working ? "저장 중..." : "AI 수집 금지 설정 저장"}
          </Button>
        </>}
      </Stack>
    </Paper>
  );
}
