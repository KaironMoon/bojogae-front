import { signupDestination } from "@/auth/signup-destination";
import { Alert, Box, Button, CircularProgress, Container, Paper, Stack, Typography } from "@mui/material";
import MarkEmailReadOutlinedIcon from "@mui/icons-material/MarkEmailReadOutlined";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";

import { useAuth } from "@/auth/AuthContext";
import { verifySignupLink } from "@/services/auth-service";
import { referralErrors } from '@/services/referral-service';



function EmailVerificationPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token") || "";
  const navigate = useNavigate();
  const { refreshUser } = useAuth();
  const started = useRef(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    if (!token) {
      setError("인증 링크가 올바르지 않습니다.");
      return;
    }

    verifySignupLink(token)
      .then(async (user) => {
        await refreshUser();
        navigate(signupDestination(user), { replace: true });
      })
      .catch((requestError) => {
        const detail = requestError.response?.data?.detail;
        setError(
          referralErrors[detail] || (detail === "social_link_changed"
            ? "연결 정보가 변경되었습니다. 소셜 로그인을 다시 시작해 주세요."
            : detail === "social_account_already_linked"
            ? "선택한 소셜 계정은 다른 회원에게 연결되어 있습니다."
            : detail === "signup_profile_required"
            ? "가입 필수 정보가 추가되었습니다. 로그인 화면에서 가입을 다시 진행해 주세요."
            : detail === "verification_expired"
            ? "인증 링크가 만료되었거나 이미 사용되었습니다."
            : detail === "account_suspended"
            ? "이용이 제한된 계정 또는 연락처로는 가입·연동할 수 없습니다. 관리자에게 문의해 주세요."
            : detail === "vpn_signup_blocked"
            ? "VPN·프록시(비공개 릴레이 포함) 환경에서는 회원가입이 제한됩니다. 일반 인터넷 또는 모바일 데이터로 전환 후 다시 시도해 주세요."
            : "이메일 인증을 완료하지 못했습니다."),
        );
      });
  }, [navigate, refreshUser, token]);

  return (
    <Box component="main" sx={{ minHeight: "100vh", display: "grid", placeItems: "center", p: 2, backgroundColor: "var(--bojogae-canvas)" }}>
      <Container maxWidth="sm">
        <Paper elevation={0} sx={{ p: 5, border: "1px solid", borderColor: "divider", borderRadius: 4 }}>
          <Stack spacing={2.5} alignItems="center" textAlign="center">
            <MarkEmailReadOutlinedIcon color="primary" sx={{ fontSize: 48 }} />
            <Typography variant="h4" component="h1" fontWeight={800}>이메일 인증</Typography>
            {error ? (
              <>
                <Alert severity="error" sx={{ width: "100%" }}>{error}</Alert>
                <Button component={Link} to="/" variant="contained">로그인으로 돌아가기</Button>
              </>
            ) : (
              <>
                <CircularProgress size={30} />
                <Typography color="text.secondary">인증을 확인하고 있습니다.</Typography>
              </>
            )}
          </Stack>
        </Paper>
      </Container>
    </Box>
  );
}

export default EmailVerificationPage;
