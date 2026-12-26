import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Alert, Box, Button, Chip, Paper, Stack, TextField, Typography } from "@mui/material";
import AutoAwesomeRounded from "@mui/icons-material/AutoAwesomeRounded";
import SendRounded from "@mui/icons-material/SendRounded";
import { helpInquiryError, supportChat } from "@/services/help-inquiry-service";

const examples = ["고객 등록은 어떻게 하나요?", "팩스 발송 이력을 보고 싶어요", "보고서 만드는 방법이 궁금해요"];

export default function HelpContactPage() {
  const [chat, setChat] = useState(null);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState("current");
  const [error, setError] = useState("");
  const log = useRef(null);
  const pending = chat?.status === "THINKING";
  const closed = ["RESOLVED", "REFERRED", "CLOSED"].includes(chat?.status);
  const interrupted = chat?.status === "INTERRUPTED";

  useEffect(() => {
    let active = true;
    let timer;
    async function load() {
      try {
        const data = await supportChat("current");
        if (!active) return;
        setChat(data);
        if (data?.status === "THINKING") timer = setTimeout(load, 2500);
      } catch (err) {
        if (active) setError(helpInquiryError(err));
      } finally {
        if (active) setBusy("");
      }
    }
    load();
    return () => { active = false; clearTimeout(timer); };
  }, []);

  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [chat, busy]);

  async function submit(action, value = draft.trim()) {
    if (busy || pending || (action === "ask" && !value)) return;
    setBusy(action);
    setError("");
    if (action === "ask") setDraft(value);
    try {
      setChat(await supportChat(action, chat?.id, value));
      setDraft("");
    } catch (err) {
      setError(helpInquiryError(err));
    } finally {
      setBusy("");
    }
  }

  const messages = [...(chat?.messages || [])];
  if (busy === "ask") messages.push(draft);
  return (
    <Box sx={{ maxWidth: 820, mx: "auto", p: { xs: 2, md: 4 } }}>
      <Stack direction="row" justifyContent="space-between" alignItems="center" mb={2}>
        <Typography variant="h5" component="h1" fontWeight={800}>AI 고객센터</Typography>
        <Button component={Link} to="/help/qna">내 문의 · 답변</Button>
      </Stack>
      <Paper variant="outlined" sx={{ borderRadius: 4, overflow: "hidden" }}>
        <Stack direction="row" alignItems="center" spacing={1} sx={{ px: 2.5, py: 2 }}>
          <AutoAwesomeRounded color="primary" />
          <Typography fontWeight={800}>GPT 루나</Typography>
          <Chip size="small" color="success" variant="outlined" label="무료 · 꼬막 차감 없음" />
        </Stack>
        <Stack ref={log} role="log" aria-label="상담 대화" spacing={2}
          sx={{ bgcolor: "action.hover", p: { xs: 2, sm: 3 }, minHeight: 250, maxHeight: "50dvh", overflowY: "auto" }}>
          <Box>
            <Typography fontWeight={800} mb={0.5}>무엇을 도와드릴까요?</Typography>
            <Typography variant="body2">이용 중인 메뉴와 궁금한 점을 알려주세요. 해결이 어려우면 운영자에게 전달할게요.</Typography>
          </Box>
          {!chat && !busy && <Stack spacing={1} alignItems="flex-start">
            {examples.map(q => <Button key={q} variant="outlined" sx={{ borderRadius: 3, bgcolor: "background.paper" }}
              onClick={() => submit("ask", q)}>{q}</Button>)}
          </Stack>}
          {messages.map((msg, i) => (
            <Box key={i} sx={{ alignSelf: i % 2 ? "flex-start" : "flex-end", borderRadius: 3, maxWidth: "90%",
              px: 2, py: 1.5, whiteSpace: "pre-wrap", overflowWrap: "anywhere",
              bgcolor: i % 2 ? "background.paper" : "primary.main", color: i % 2 ? "text.primary" : "primary.contrastText" }}>
              <Typography variant="caption" display="block" fontWeight={800}>{i % 2 ? "루나" : "나"}</Typography>
              {msg}
            </Box>
          ))}
          {(pending || busy === "ask") && <Typography role="status">루나가 이용 안내를 확인하고 있어요…</Typography>}
          {interrupted && <Alert severity="warning">답변이 중단되었습니다. 운영자에게 문의를 전달할 수 있어요.</Alert>}
          {closed && <Alert severity="success">{chat.inquiry_id
            ? <>운영자에게 문의 #{chat.inquiry_id}번을 접수했습니다. <Link to="/help/qna">내 문의에서 답변 확인</Link></>
            : "상담이 종료되었습니다."}</Alert>}
        </Stack>
        <Stack spacing={1.5} p={2}>
          {error && <Alert severity="warning">{error} <Link to="/help/qna">비공개 문의</Link></Alert>}
          {closed ? <Button variant="contained" onClick={() => setChat(null)}>새 상담 시작</Button> : <>
            {chat && !pending && <Stack direction="row" flexWrap="wrap" gap={1}>
              {!interrupted && <Button disabled={!!busy} onClick={() => submit("RESOLVED")}>해결됐어요</Button>}
              <Button disabled={!!busy} variant="outlined" onClick={() => submit("REFERRED")}>운영자에게 문의하기</Button>
            </Stack>}
            {!interrupted && <Stack direction="row" spacing={1} alignItems="center">
              <TextField fullWidth multiline maxRows={5} size="small" disabled={!!busy || pending}
                placeholder="보조개 이용 방법을 물어보세요" value={draft}
                inputProps={{ maxLength: 800, "aria-label": "상담 메시지" }}
                onChange={e => setDraft(e.target.value)}
                onKeyDown={e => {
                  if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    submit("ask");
                  }
                }} />
              <Button variant="contained" aria-label="질문 보내기" disabled={!draft.trim() || !!busy || pending}
                onClick={() => submit("ask")}><SendRounded /></Button>
            </Stack>}
            <Typography color="text.secondary" variant="caption">
              질문은 OpenAI로 전송되며 상담 내역은 운영자가 확인할 수 있습니다. 개인정보와 인증번호는 입력하지 마세요.
              AI 답변이 어렵거나 상담이 반복되면 대화가 운영자에게 자동 접수됩니다.
            </Typography>
          </>}
        </Stack>
      </Paper>
      <Stack alignItems="center" spacing={1.5} mt={2}>
        <Button component={Link} to="/help/faq">자주 묻는 질문</Button>
        <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} sx={{ width: { xs: "100%", sm: "auto" } }}>
          <Button
            component="a"
            href="https://pf.kakao.com/_xjaxjmX/chat"
            target="_blank"
            rel="noopener noreferrer"
            variant="contained"
            size="large"
            sx={{
              bgcolor: "#FEE500",
              color: "#191919",
              fontWeight: 800,
              boxShadow: "none",
              "&:hover": { bgcolor: "#f3d900" },
            }}
          >
            카카오톡 1:1 문의하기
          </Button>
          <Button
            component="a"
            href="https://pf.kakao.com/_xjaxjmX"
            target="_blank"
            rel="noopener noreferrer"
            variant="outlined"
            size="large"
          >
            보조개 카카오톡 채널 보기
          </Button>
        </Stack>
        <Typography variant="caption" color="text.secondary">카카오톡 상담 가능 시간과 답변은 채널에서 확인해 주세요.</Typography>
      </Stack>
    </Box>
  );
}
