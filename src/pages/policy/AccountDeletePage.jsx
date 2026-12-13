import { useEffect } from "react";
import { Alert, Box, Button, Container, Divider, Link, Paper, Stack, Typography } from "@mui/material";
import { Link as RouterLink } from "react-router-dom";

const email = "tangeedad@gmail.com";
const subject = "보조개 계정 및 관련 데이터 삭제 요청";
const retention = [
  ["계약·청약철회, 결제·환불 및 서비스 제공 기록", "5년"],
  ["소비자 불만 및 분쟁 처리 기록", "3년"],
  ["CRM 민감정보 접속·처리 감사 기록", "최대 2년"],
  ["웹사이트 접속 기록", "3개월"],
];

export default function AccountDeletePage() {
  useEffect(() => {
    const previous = document.title;
    document.title = "계정 및 데이터 삭제 | 보조개";
    return () => { document.title = previous; };
  }, []);

  return (
    <Container component="main" maxWidth="sm" sx={{ py: { xs: 3, sm: 6 }, wordBreak: "keep-all", overflowWrap: "anywhere" }}>
      <Stack spacing={3}>
        <Box>
          <Link component={RouterLink} to="/" underline="hover" fontWeight={800}>보조개</Link>
          <Typography component="h1" variant="h4" fontWeight={800} sx={{ my: 1 }}>계정 및 데이터 삭제</Typography>
          <Typography>앱을 설치하거나 로그인하지 않아도 이메일로 회원 탈퇴와 관련 데이터 삭제를 요청할 수 있습니다.</Typography>
        </Box>
        <Paper variant="outlined" sx={{ p: 3 }}>
          <Stack spacing={2}>
            <Typography component="h2" variant="h6">이메일로 삭제 요청하기</Typography>
            <Typography>가입한 이메일 주소에서 {email}으로 ‘{subject}’을 보내 주세요. 단체 계정이거나 가입 이메일을 사용할 수 없다면 그 사유를 적어 주세요.</Typography>
            <Typography color="text.secondary">본인 확인이 필요할 수 있습니다. 비밀번호, 인증번호, 고객 자료는 보내지 마세요.</Typography>
            <Button variant="contained" size="large" href={`mailto:${email}?subject=${encodeURIComponent(subject)}`}>삭제 요청 메일 작성</Button>
          </Stack>
        </Paper>
        <Stack spacing={1}>
          <Typography component="h2" variant="h6">개인 회원이 직접 탈퇴하는 방법</Typography>
          <Typography>보조개에 로그인한 뒤 <Link component={RouterLink} to="/profile">내 정보</Link> 하단에서 ‘회원 탈퇴’를 선택하세요. 안내를 읽고 확인 창에서 ‘회원 탈퇴’를 다시 누르면 탈퇴가 완료됩니다.</Typography>
          <Alert severity="warning">탈퇴하면 로그인과 자동 갱신이 중단되고 삭제한 자료는 복구할 수 없습니다. 필요한 자료는 먼저 백업하세요.</Alert>
        </Stack>
        <Divider />
        <Stack spacing={1}>
          <Typography component="h2" variant="h6">삭제되는 데이터</Typography>
          <Typography>탈퇴 즉시 접근을 차단하고 회원 정보, 업로드 원본, 생성 보고서, AI 응답 원문, 공유 이미지, 첨부파일 및 세무 자료를 지체 없이 파기합니다. Google 연락처·캘린더 연동을 해제하고 인증 토큰과 연결 정보도 삭제합니다.</Typography>
        </Stack>
        <Stack spacing={1}>
          <Typography component="h2" variant="h6">별도로 보관하는 기록</Typography>
          <Typography>정산과 분쟁 처리에 필요한 최소한의 회원 식별 정보와 증빙은 분리 보관하고 기간이 끝나면 파기합니다.</Typography>
          <Box component="dl" sx={{ m: 0 }}>
            {retention.map(([record, period]) => (
              <Stack key={record} direction="row" justifyContent="space-between" spacing={2} sx={{ py: 1, borderBottom: 1, borderColor: "divider" }}>
                <Box component="dt">{record}</Box>
                <Box component="dd" sx={{ whiteSpace: "nowrap", fontWeight: 700 }}>{period}</Box>
              </Stack>
            ))}
          </Box>
          <Typography variant="body2">CRM에서 삭제한 고객 자료는 30일의 유예기간 후 파기하며, ‘보안·동의 관리’에서 즉시 파기할 수도 있습니다. 계약 증빙이나 진행 중인 소송 등 별도 보존 근거가 있는 자료는 해당 사유가 끝날 때까지 필요한 범위에서 보관합니다.</Typography>
          <Link component={RouterLink} to="/privacy">보조개 개인정보처리방침 보기</Link>
        </Stack>
      </Stack>
    </Container>
  );
}
