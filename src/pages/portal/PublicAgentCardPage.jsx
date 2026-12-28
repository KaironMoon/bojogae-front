import { useEffect, useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import AddToHomeScreenRoundedIcon from "@mui/icons-material/AddToHomeScreenRounded";
import CallRoundedIcon from "@mui/icons-material/CallRounded";
import ChatRoundedIcon from "@mui/icons-material/ChatRounded";
import ShareRoundedIcon from "@mui/icons-material/ShareRounded";
import ShieldRoundedIcon from "@mui/icons-material/ShieldRounded";
import {
  Alert,
  Avatar,
  Box,
  Chip,
  CircularProgress,
  Stack,
  Typography,
} from "@mui/material";
import {
  portalAssetUrl,
  portalError,
  portalManifestUrl,
  publicPortalAgentCard,
  publicPortalCreateBooking,
} from "@/services/customer-portal-service";
import { isStandalonePwa, useDynamicPortalManifest } from "@/utils/portal-pwa";
import PortalBookingPanel from "./PortalBookingPanel";
import PortalInstallCard from "./PortalInstallCard";
import PortalInstallPrompt from "./PortalInstallPrompt";
import "./portal.css";

export default function PublicAgentCardPage() {
  const { slug } = useParams();
  const [searchParams] = useSearchParams();
  const refCode = searchParams.get("ref") || "";

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [installSignal, setInstallSignal] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    publicPortalAgentCard(slug, refCode)
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) setError(portalError(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug, refCode]);

  const agent = data?.agent;
  const themeColor = agent?.theme_color || "#1565c0";

  useDynamicPortalManifest({
    manifestUrl: slug ? portalManifestUrl("m", slug, agent?.avatar_version || "") : null,
    title: agent ? `${agent.display_name} 설계사 · 내 보험비서` : "담당 설계사 디지털 명함",
    themeColor,
    iconUrl: agent?.avatar_icon_urls?.["64"] ? portalAssetUrl(agent.avatar_icon_urls["64"]) : null,
    appleTouchIconUrl: agent?.avatar_icon_urls?.["180"] ? portalAssetUrl(agent.avatar_icon_urls["180"]) : null,
  });

  const handleShareCard = async () => {
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${agent?.display_name || "담당 설계사"} 디지털 명함`,
          text: `${agent?.display_name || "담당 설계사"}에게 보험 상담·청구 도움을 받아보세요.`,
          url,
        });
        return;
      } catch {
        // fallback to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  if (loading) {
    return (
      <Box sx={{ minHeight: "100dvh", display: "grid", placeItems: "center", bgcolor: "#f4f7fb" }}>
        <CircularProgress size={30} />
      </Box>
    );
  }

  if (error || !agent) {
    return (
      <Box className="bj-portal-shell">
        <Box className="bj-portal-container" sx={{ pt: 8 }}>
          <Alert severity="warning">{error || "명함 정보를 찾을 수 없습니다."}</Alert>
        </Box>
      </Box>
    );
  }

  return (
    <Box className="bj-portal-shell" style={{ "--portal-theme": themeColor }}>
      <Box className="bj-portal-container">
        {data.referral && (
          <Alert severity="success" sx={{ mb: 1.5, borderRadius: 3, fontWeight: 700 }}>
            {data.referral.referrer_name} 님이 추천하신 담당 설계사입니다. 편하게 상담을 예약해 보세요!
          </Alert>
        )}

        <Box
          className="bj-portal-hero"
          sx={{ background: `linear-gradient(135deg, ${themeColor} 0%, #0f172a 130%)` }}
        >
          <Stack direction="row" spacing={1} alignItems="center" justifyContent="space-between" mb={1}>
            <Chip
              size="small"
              icon={<ShieldRoundedIcon sx={{ color: "#fff !important", fontSize: 16 }} />}
              label={agent.title_badge || "담당 보험설계사"}
              sx={{ bgcolor: "rgba(255,255,255,0.18)", color: "#fff", fontWeight: 700 }}
            />
            {!isStandalonePwa() && (
              <Chip
                size="small"
                clickable
                icon={<AddToHomeScreenRoundedIcon sx={{ color: "#fff !important", fontSize: 15 }} />}
                label="앱 설치·홈 추가"
                onClick={() => setInstallSignal((n) => n + 1)}
                sx={{ bgcolor: "rgba(255,255,255,0.22)", color: "#fff", fontWeight: 700 }}
              />
            )}
          </Stack>
          <Stack direction="row" spacing={1.5} alignItems="center" sx={{ mt: 0.5 }}>
            <Avatar
              src={agent.avatar_url ? portalAssetUrl(agent.avatar_url) : undefined}
              alt={agent.display_name}
              sx={{
                width: 60,
                height: 60,
                bgcolor: "rgba(255,255,255,0.22)",
                border: "2px solid rgba(255,255,255,0.5)",
                fontWeight: 900,
                fontSize: 22,
                flexShrink: 0,
              }}
            >
              {(agent.display_name || "보").slice(0, 1)}
            </Avatar>
            <Box sx={{ minWidth: 0 }}>
              <Typography variant="h5" fontWeight={900}>
                {agent.display_name}
              </Typography>
              {agent.affiliation && (
                <Typography variant="body2" sx={{ opacity: 0.9, mt: 0.25 }}>
                  {agent.affiliation}
                </Typography>
              )}
            </Box>
          </Stack>
          {agent.bio && (
            <Typography variant="body2" sx={{ opacity: 0.92, mt: 1.5, lineHeight: 1.55, whiteSpace: "pre-line" }}>
              {agent.bio}
            </Typography>
          )}

          <Stack direction="row" spacing={1} mt={1.5}>
            <Chip
              size="small"
              label={`누적 청구 지원 ${data.stats?.claims_helped_count || 0}건`}
              sx={{ bgcolor: "rgba(255,255,255,0.16)", color: "#fff", fontWeight: 700 }}
            />
            <Chip
              size="small"
              label={`관리 고객 ${data.stats?.active_clients_count || 0}명`}
              sx={{ bgcolor: "rgba(255,255,255,0.16)", color: "#fff", fontWeight: 700 }}
            />
          </Stack>

          <div className="bj-portal-action-grid">
            {agent.phone ? (
              <a className="bj-portal-hero-btn" href={`tel:${agent.phone}`}>
                <CallRoundedIcon fontSize="small" />
                전화하기
              </a>
            ) : (
              <div className="bj-portal-hero-btn" style={{ opacity: 0.55 }}>
                <CallRoundedIcon fontSize="small" />
                전화
              </div>
            )}
            {agent.kakao_open_chat_url ? (
              <a
                className="bj-portal-hero-btn"
                href={agent.kakao_open_chat_url}
                target="_blank"
                rel="noopener noreferrer"
              >
                <ChatRoundedIcon fontSize="small" sx={{ color: "#fee500" }} />
                카톡 상담
              </a>
            ) : (
              <button
                type="button"
                className="bj-portal-hero-btn"
                onClick={() => {
                  const el = document.getElementById("portal-public-booking");
                  el?.scrollIntoView({ behavior: "smooth", block: "start" });
                }}
              >
                <ChatRoundedIcon fontSize="small" sx={{ color: "#fee500" }} />
                1:1 상담 예약
              </button>
            )}
            <button type="button" className="bj-portal-hero-btn" onClick={handleShareCard}>
              <ShareRoundedIcon fontSize="small" />
              {copied ? "복사됨!" : "명함 공유"}
            </button>
          </div>
        </Box>

        <Box className="bj-portal-chat-home-card" sx={{ cursor: "default" }}>
          <Stack spacing={0.5}>
            <Typography variant="subtitle2" fontWeight={900} sx={{ color: "#191919" }}>
              담당 설계사와 1:1 채팅 · 보험금 청구 · 보장 확인
            </Typography>
            <Typography variant="caption" sx={{ color: "#475569", lineHeight: 1.5 }}>
              기존 고객님은 설계사님이 보내드린 <strong>전용 포털 링크(/c/...)</strong>로 접속하시면 카톡처럼 1:1 채팅(사진·파일 전송)과 내 보험·청구를 바로 이용하실 수 있어요. 신규 상담은 아래에서 바로 예약해 주세요.
            </Typography>
          </Stack>
        </Box>

        <PortalInstallCard
          agentName={agent.display_name}
          appShortName={agent.app_short_name || ""}
          agentAvatarUrl={agent.avatar_url ? portalAssetUrl(agent.avatar_url) : ""}
          themeColor={themeColor}
          storageKey={`bj-install-m-${agent.slug}`}
          onOpenInstall={() => setInstallSignal((n) => n + 1)}
        />

        {agent.booking_enabled && (
          <Box id="portal-public-booking">
            <PortalBookingPanel
              slug={agent.slug}
              themeColor={themeColor}
              referralCode={data.referral?.code || ""}
              onSubmitBooking={(payload) => publicPortalCreateBooking(agent.slug, payload)}
            />
          </Box>
        )}

        <Box className="bj-portal-card">
          <Typography variant="subtitle1" fontWeight={800} sx={{ mb: 1.25 }}>
            알아두면 돈이 되는 보험 상식
          </Typography>
          <Stack spacing={1.25}>
            {(data.knowledge_cards || []).map((card) => (
              <Box
                key={card.id}
                sx={{
                  p: 1.5,
                  borderRadius: 2.5,
                  bgcolor: "#f8fafc",
                  border: "1px solid #e2e8f0",
                }}
              >
                <Chip size="small" label={card.tag} sx={{ mb: 0.5, fontWeight: 700, height: 20, fontSize: 11 }} />
                <Typography variant="body2" fontWeight={800}>{card.title}</Typography>
                <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 0.35, lineHeight: 1.45 }}>
                  {card.summary}
                </Typography>
              </Box>
            ))}
          </Stack>
        </Box>

        <Box className="bj-portal-sos-card">
          <Typography variant="subtitle2" fontWeight={800} color="error.dark" sx={{ mb: 0.75 }}>
            주요 보험사 24시간 긴급출동
          </Typography>
          <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
            {(data.emergency_contacts || []).slice(0, 6).map((item) => (
              <Chip
                key={item.insurer}
                component="a"
                href={`tel:${item.phone}`}
                clickable
                size="small"
                color="error"
                variant="outlined"
                label={`${item.insurer} ${item.phone}`}
                sx={{ bgcolor: "#fff", fontWeight: 700 }}
              />
            ))}
          </Stack>
        </Box>
      </Box>

      <PortalInstallPrompt
        agentName={agent.display_name}
        appShortName={agent.app_short_name || ""}
        agentAvatarUrl={agent.avatar_url ? portalAssetUrl(agent.avatar_url) : ""}
        themeColor={themeColor}
        storageKey={`bj-install-m-${agent.slug}`}
        openSignal={installSignal}
      />
    </Box>
  );
}
