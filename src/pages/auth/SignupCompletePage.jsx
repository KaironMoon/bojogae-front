import { isAndroidWebView } from "@/utils/android-webview";
import { signupDestination } from "@/auth/signup-destination";
import {
  Alert,
  Box,
  Button,
  ButtonBase,
  Checkbox,
  Container,
  FormControlLabel,
  Link as MuiLink,
  Paper,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import EmailOutlinedIcon from "@mui/icons-material/EmailOutlined";
import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";

import { useAuth } from "@/auth/AuthContext";
import { completeSocialConnection, checkConnectionEmail, socialProviderNames, getSignupProfile, sendSignupEmail, verifySignupCode } from "@/services/auth-service";
import { PLAN_COCKLE_NOTE, PLAN_INFO, SIGNUP_PLAN_CODES, isSignupPlan, planCockleAllowance } from "@/constants/plans";

import SignupProfileFields from "@/components/signup/SignupProfileFields";
import { referralErrors } from '@/services/referral-service';

function PlanOption({ code, selected, disabled, onSelect }) { // eslint-disable-line react/prop-types
  const plan = PLAN_INFO[code];
  const unavailable = plan.comingSoon;
  return (
    <ButtonBase
      onClick={() => onSelect(code)}
      data-disabled-reason={unavailable ? '아직 출시되지 않은 요금제입니다.' : '인증 절차를 시작한 후에는 입력 정보 수정 버튼을 눌러 요금제를 변경해 주세요.'} disabled={disabled || unavailable}
      aria-pressed={selected}
      sx={{
        display: "block",
        textAlign: "left",
        p: 1.75,
        borderRadius: 3,
        border: "1.5px solid",
        borderColor: selected ? "primary.main" : "divider",
        bgcolor: selected ? "primary.light" : "background.paper",
        opacity: unavailable ? 0.55 : 1,
        transition: "border-color .15s, background-color .15s",
      }}
    >
      <Stack direction="row" justifyContent="space-between" alignItems="baseline" spacing={1}>
        <Typography fontWeight={800} color={selected ? "primary.dark" : "text.primary"}>{plan.name}</Typography>
        <Typography variant="caption" color="text.secondary" noWrap>
          {plan.price}{code === "FREE" ? "" : ` / ${plan.priceUnit}`}
        </Typography>
      </Stack>
      <Typography variant="body2" fontWeight={700}>{planCockleAllowance(code)}</Typography>
      <Typography variant="caption" color="text.secondary">{plan.summary}</Typography>
    </ButtonBase>
  );
}

const errorMessages = {
  recent_login_required: "보안을 위해 다시 로그인한 뒤 내정보에서 연결을 시작해 주세요.",
  social_link_changed: "연결 정보가 변경되었습니다. 소셜 로그인을 다시 시작해 주세요.",
  social_account_already_linked: "선택한 소셜 계정은 다른 회원에게 연결되어 있습니다.",
  signup_expired: "가입 요청이 만료되었습니다. 소셜 로그인을 다시 진행해 주세요.",
  email_resend_too_soon: "인증메일은 60초 후에 다시 보낼 수 있습니다.",
  email_delivery_failed: "인증메일을 보내지 못했습니다. 잠시 후 다시 시도해 주세요.",
  invalid_verification_code: "인증번호가 올바르지 않습니다.",
  verification_locked: "인증번호 입력 횟수를 초과했습니다. 인증메일을 다시 받아 주세요.",
  verification_expired: "인증번호가 만료되었습니다. 인증메일을 다시 받아 주세요.",
  terms_agreement_required: "서비스이용약관 및 개인정보처리방침에 동의해 주세요.",
  invalid_signup_input: "이메일·전화번호 형식과 필수 입력 항목을 확인해 주세요.",
  signup_profile_required: "GA 소속·이름·전화번호를 입력한 뒤 인증메일을 다시 받아 주세요.",
  invalid_plan: "선택할 수 없는 요금제입니다.",
  account_suspended: "이용이 제한된 계정 또는 연락처로는 가입·연동할 수 없습니다. 관리자에게 문의해 주세요.",
  vpn_signup_blocked: "VPN·프록시(비공개 릴레이 포함) 환경에서는 회원가입이 제한됩니다. 일반 인터넷 또는 모바일 데이터로 전환 후 다시 시도해 주세요.",
};



function errorCode(error) {
  const detail = error.response?.data?.detail;
  return Array.isArray(detail) ? "invalid_signup_input" : detail || "unknown";
}

function SignupCompletePage() {
  const [searchParams] = useSearchParams();
  const signupToken = searchParams.get("token") || "";
  const urlPlan = searchParams.get("plan");
  const navigate = useNavigate();
  const { refreshUser } = useAuth();
  const [profile, setProfile] = useState({ name: "", nickname: "", phone: "", affiliation: "", branch_name: "" });
  const [email, setEmail] = useState(searchParams.get("email") || "");
  const [provider, setProvider] = useState("");
  const [directLink, setDirectLink] = useState(false);
  const [managed, setManaged] = useState(false);
  const [check, setCheck] = useState(null);
  const signupForm = provider === "LOCAL" || check?.action === "signup";
  const [referrer, setReferrer] = useState('');
  const [referralWarning, setReferralWarning] = useState(false);
  const [termsAgreed, setTermsAgreed] = useState(false);
  const [planCode, setPlanCode] = useState(isAndroidWebView ? "FREE" : isSignupPlan(urlPlan) ? urlPlan : "");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const [profileLoading, setProfileLoading] = useState(Boolean(signupToken));
  const [profileLoadFailed, setProfileLoadFailed] = useState(false);

  useEffect(() => {
    if (!signupToken) return undefined;
    let active = true;
    setProfileLoading(true);
    setProfileLoadFailed(false);
    getSignupProfile(signupToken).then(async (defaults) => {
      if (!active) return;
      setProvider(defaults.provider);
      setManaged(defaults.managed);
      setDirectLink(Boolean(defaults.direct_link));
      if (defaults.direct_link) {
        await completeSocialConnection(signupToken);
        if (active) navigate("/profile?social=connected", { replace: true });
        return;
      }
      setProfile((current) => ({ ...current, name: defaults.name || "", nickname: defaults.nickname || "" }));
      setEmail((current) => defaults.email || current);
    }).catch((requestError) => {
      if (!active) return;
      setProfileLoadFailed(true);
      setError(errorCode(requestError));
    }).finally(() => { if (active) setProfileLoading(false); });
    return () => { active = false; };
  }, [signupToken, navigate]);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const timer = window.setInterval(() => {
      setCooldown((value) => Math.max(0, value - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  const requestEmail = async () => {
    setLoading(true);
    setError("");
    try {
      if (!signupForm) {
        const result = await checkConnectionEmail(signupToken, email, check?.confirmation);
        if (result.action === "sent") {
          setSent(true);
          setCooldown(60);
        } else {
          setCheck(result);
        }
        return;
      }
      const result = await sendSignupEmail(signupToken, email, termsAgreed, planCode, profile, referrer);
      setReferralWarning(result?.referral_warning === "referrer_not_registered");
      setSent(true);
      setCooldown(60);
    } catch (requestError) {
      setError(errorCode(requestError));
    } finally {
      setLoading(false);
    }
  };

  const verifyCode = async () => {
    setLoading(true);
    setError("");
    try {
      const user = await verifySignupCode(signupToken, code);
      await refreshUser();
      navigate(signupDestination(user), { replace: true });
    } catch (requestError) {
      setError(errorCode(requestError));
    } finally {
      setLoading(false);
    }
  };

  if (directLink || profileLoading) {
    return (
      <Container maxWidth="sm" sx={{ py: 8 }}>
        {error ? (
          <Stack spacing={2}>
            <Alert severity="error">{errorMessages[error] || "소셜 연결을 완료하지 못했습니다."}</Alert>
            <Button component={Link} to="/profile">내정보로 돌아가기</Button>
          </Stack>
        ) : <Typography role="status">{directLink ? "내 계정에 연결하고 있습니다." : "소셜 로그인 정보를 확인하고 있습니다."}</Typography>}
      </Container>
    );
  }

  if (!signupToken) {
    return (
      <Container maxWidth="sm" sx={{ py: 10 }}>
        <Alert severity="error">유효하지 않은 가입 요청입니다.</Alert>
        <Button component={Link} to="/" sx={{ mt: 2 }}>로그인으로 돌아가기</Button>
      </Container>
    );
  }

  function emailRequestIssue() {
    if (profileLoadFailed) return { message: '계정 정보를 불러오지 못했습니다. 다시 로그인해 주세요.' };
    if (cooldown > 0) return { message: `${cooldown}초 후 인증메일을 다시 보낼 수 있습니다.` };
    if (!email) return { field: 'email', message: '이메일을 입력해 주세요.' };
    if (!signupForm) return null;
    if (!planCode) return { field: 'plan', message: '요금제를 선택해 주세요.' };
    if (!profile.affiliation.trim()) return { field: 'affiliation', message: 'GA 소속을 입력해 주세요.' };
    if (!profile.name.trim()) return { field: 'name', message: '이름을 입력해 주세요.' };
    if (!/^\+?[\d\s()-]{8,30}$/.test(profile.phone.trim())) return { field: 'phone', message: '전화번호를 확인해 주세요.' };
    if (!termsAgreed) return { field: 'terms', message: '필수 약관에 동의해 주세요.' };
    return null;
  }

  const issue = emailRequestIssue();
  return (
    <Box component="main" sx={{ minHeight: "100vh", display: "grid", placeItems: "center", p: 2, backgroundColor: "var(--bojogae-canvas)" }}>
      <Container maxWidth="sm">
        <Paper elevation={0} sx={{ p: { xs: 3, sm: 5 }, border: "1px solid", borderColor: "divider", borderRadius: 4 }}>
          <Stack spacing={3}>
            <Stack spacing={1} alignItems="center" textAlign="center">
              <EmailOutlinedIcon color="primary" sx={{ fontSize: 42 }} />
              <Typography variant="h4" component="h1" fontWeight={800}>{signupForm ? "개인 회원 가입" : "소셜 로그인 연결"}</Typography>
              <Typography color="text.secondary">
                소셜 계정과 연결할 이메일을 입력해 주세요. 같은 이메일로 인증하면 기존 계정에 연결됩니다.
              </Typography>
            </Stack>

            <TextField data-guide-field="email"
              label="이메일"
              type="email"
              value={email}
              onChange={(event) => { setEmail(event.target.value); setCheck(null); setCode(""); }}
              disabled={managed || profileLoading || loading || sent}
              required
              fullWidth
              autoFocus
            />
            {check?.action === "replace" && <Alert severity="warning">이미 다른 {socialProviderNames[provider]} 계정으로 연결되어 있습니다. 기존 연결을 끊고 새로 연결하시려면 이메일 인증을 하셔야 합니다.</Alert>}
            {check?.action === "connect" && <Alert severity="info">등록된 이메일을 인증하면 이 회원 정보에 {socialProviderNames[provider]} 계정을 연결합니다.</Alert>}
            {signupForm && <>
              {isAndroidWebView ? <Alert severity="info">무료체험으로 가입합니다.</Alert> : <Stack spacing={1.25}>
                <Typography variant="subtitle2" fontWeight={800}>요금제 선택 (필수)</Typography>
                <Box data-guide-field="plan" sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" }, gap: 1.25 }}>
                  {SIGNUP_PLAN_CODES.map((code) => (
                    <PlanOption key={code} code={code} selected={planCode === code} disabled={loading || sent} onSelect={setPlanCode} />
                  ))}
                </Box>
                <Typography variant="body2" color="text.secondary">{PLAN_COCKLE_NOTE}</Typography>
                {planCode && (
                  <Alert severity={planCode === "FREE" ? "success" : "info"}>
                    {planCode === "FREE"
                      ? "무료체험 가입입니다. 카드 등록 없이 30일간 서비스를 체험할 수 있습니다."
                      : `${PLAN_INFO[planCode].name} 월간 구독권 가입 신청입니다. 가입 완료 후 내정보에서 결제를 진행하면 구독이 시작됩니다.`}
                  </Alert>
                )}
              </Stack>}

              <Typography variant="body2" color="text.secondary">소셜 계정에서 제공된 이름·닉네임·이메일을 기본으로 입력합니다. 수정할 수 있으며, 이메일 인증 후 가입이 완료됩니다.</Typography>

              <SignupProfileFields value={profile} onChange={setProfile} disabled={profileLoading || loading || sent} />
              <TextField label="닉네임 (선택)" value={profile.nickname}
                onChange={(event) => setProfile((current) => ({ ...current, nickname: event.target.value }))}
                disabled={profileLoading || loading || sent} inputProps={{ maxLength: 50 }} fullWidth />
              <TextField label="추천인 이메일 (선택)" type="email" value={referrer}
                onChange={event => setReferrer(event.target.value)} disabled={loading || sent} inputProps={{ maxLength: 254 }}
                helperText="가입 완료 시 내 계정에 50꼬막이 추가 지급되며 30일간 사용할 수 있습니다. 가입 후 내정보에서도 한 번 등록할 수 있습니다. 등록 후에는 추천인을 변경할 수 없습니다." />
              <FormControlLabel
                control={
                  <Checkbox data-guide-field="terms"
                    checked={termsAgreed}
                    onChange={(event) => setTermsAgreed(event.target.checked)}
                    disabled={loading}
                  />
                }
                label={
                  <Typography variant="body2" color="text.secondary">
                    <MuiLink component={Link} to="/terms" target="_blank" rel="noopener">서비스이용약관</MuiLink>
                    {" 및 "}
                    <MuiLink component={Link} to="/privacy" target="_blank" rel="noopener">개인정보처리방침</MuiLink>
                    에 동의합니다. (필수)
                  </Typography>
                }
                sx={{ alignItems: "flex-start", mx: 0, "& .MuiCheckbox-root": { mt: -0.75, ml: -1.25 } }}
              />
            </>}
            {sent && referralWarning && <Alert severity="warning">입력한 추천인을 등록할 수 없어 추천인 없이 인증메일을 보냈습니다. 가입 후 내정보에서 추천인을 등록할 수 있습니다.</Alert>}
            {error && <Alert severity="error">{referralErrors[error] || errorMessages[error] || "요청을 처리하지 못했습니다."}</Alert>}

            {profileLoading && <Typography role="status">소셜 계정 정보를 불러오는 중입니다.</Typography>}
            <Button
              variant="contained"
              size="large"
              onClick={requestEmail}
              aria-busy={profileLoading || loading}
              data-disabled-reason={issue?.message}
              data-focus-field={issue?.field}
              disabled={profileLoading || loading || Boolean(issue)}
            >
              {sent && cooldown > 0 ? `${cooldown}초 후 재발송` : sent ? "인증메일 다시 보내기" : signupForm ? "인증메일 보내기" : check ? "이메일 인증 계속하기" : "이메일 확인"}
            </Button>

            {sent && <Button aria-busy={loading} disabled={loading} onClick={() => { setSent(false); setCode(""); setCheck(null); }}>입력 정보 수정</Button>}
            {sent && (
              <Stack spacing={2}>
                <Alert severity="info">
                  메일의 인증 버튼을 누르거나 아래에 6자리 인증번호를 입력하세요.
                </Alert>
                <TextField data-guide-field="code"
                  label="6자리 인증번호"
                  value={code}
                  onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
                  inputProps={{ inputMode: "numeric", maxLength: 6 }}
                  disabled={loading}
                  fullWidth
                />
                <Button variant="outlined" size="large" onClick={verifyCode} aria-busy={Boolean(loading)} data-disabled-reason="인증번호 6자리를 입력해 주세요." data-focus-field="code" disabled={loading || code.length !== 6}>
                  인증번호 확인
                </Button>
              </Stack>
            )}

            {!managed && !isAndroidWebView && <Button component={Link} to="/signup/group">단체 가입 신청</Button>}
            <Button component={Link} to={managed ? "/profile" : "/"} color="inherit">{managed ? "내 계정으로 돌아가기" : "로그인으로 돌아가기"}</Button>
          </Stack>
        </Paper>
      </Container>
    </Box>
  );
}

export default SignupCompletePage;
