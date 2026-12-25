/* eslint-disable react/prop-types */
import AutoAwesomeRoundedIcon from "@mui/icons-material/AutoAwesomeRounded";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import CompareArrowsRoundedIcon from "@mui/icons-material/CompareArrowsRounded";
import ContentCopyRoundedIcon from "@mui/icons-material/ContentCopyRounded";
import DescriptionOutlinedIcon from "@mui/icons-material/DescriptionOutlined";
import DownloadRoundedIcon from "@mui/icons-material/DownloadRounded";
import HelpOutlineRoundedIcon from "@mui/icons-material/HelpOutlineRounded";
import ShareOutlinedIcon from "@mui/icons-material/ShareOutlined";
import {
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
  useMediaQuery,
} from "@mui/material";
import { useEffect, useState } from "react";

import BojogaeTalkButton from "@/components/BojogaeTalkButton";
import { JARGON_GLOSSARY } from "./customer-profile-utils";

function _fmtWon(v) {
  if (v == null || !Number.isFinite(Number(v))) return "-";
  return `${Math.round(Number(v)).toLocaleString("ko-KR")}원`;
}

function _fmtMan(v) {
  if (v == null || !Number.isFinite(Number(v))) return "-";
  const n = Number(v);
  if (n >= 100_000_000) {
    const eok = n / 100_000_000;
    return `${Number.isInteger(eok) ? eok : eok.toFixed(1)}억`;
  }
  if (n >= 10_000) {
    return `${Math.round(n / 10_000).toLocaleString("ko-KR")}만`;
  }
  return `${Math.round(n).toLocaleString("ko-KR")}원`;
}

export function JargonTooltip({ termKey, children = null, size = 14 }) {
  const desc = JARGON_GLOSSARY[termKey];
  if (!desc) return children;
  return (
    <Tooltip title={desc} arrow placement="top" enterTouchDelay={0}>
      <Box
        component="span"
        sx={{
          display: "inline-flex",
          alignItems: "center",
          gap: 0.35,
          cursor: "help",
          borderBottom: children ? "1px dotted" : "none",
          borderColor: "text.disabled",
        }}
      >
        {children}
        <HelpOutlineRoundedIcon sx={{ fontSize: size, color: "text.secondary", opacity: 0.8 }} />
      </Box>
    </Tooltip>
  );
}

export function ExecutiveSummaryCard({
  headline,
  subLine,
  winnerBadges = [],
  riskLevel = "normal",
  onOpenShare,
  onSendTalk,
  talkLoading = false,
  onOpenAssistant,
  onOpenProposals,
}) {
  const isDanger = riskLevel === "danger";
  const isWarning = riskLevel === "warning";
  const palette = isDanger
    ? {
        border: "rgba(220, 38, 38, 0.5)",
        bg: "linear-gradient(135deg, #FEF2F2 0%, #FFF7ED 100%)",
        chipColor: "error",
        chipLabel: "인수 거절 주의 · 가심사 필수",
        textColor: "#7F1D1D",
      }
    : isWarning
      ? {
          border: "rgba(217, 119, 6, 0.5)",
          bg: "linear-gradient(135deg, #FFFBEB 0%, #FEF3C7 100%)",
          chipColor: "warning",
          chipLabel: "인수 주의 · 가심사 필수",
          textColor: "#78350F",
        }
      : {
          border: "rgba(5, 150, 105, 0.45)",
          bg: "linear-gradient(135deg, #ECFDF5 0%, #F0F9FF 100%)",
          chipColor: "success",
          chipLabel: "3초 상담 결론",
          textColor: "#064E3B",
        };

  return (
    <Paper
      variant="outlined"
      sx={{
        p: { xs: 1.75, md: 2.25 },
        borderRadius: 3,
        borderWidth: 1.5,
        borderColor: palette.border,
        background: palette.bg,
      }}
    >
      <Stack spacing={1.25}>
        <Stack direction={{ xs: "column", md: "row" }} justifyContent="space-between" alignItems={{ md: "flex-start" }} gap={1}>
          <Box sx={{ minWidth: 0 }}>
            <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" useFlexGap sx={{ mb: 0.5 }}>
              <Chip size="small" color={palette.chipColor} label={palette.chipLabel} sx={{ fontWeight: 850, height: 22 }} />
              {winnerBadges.map((b) => (
                <Chip
                  key={b.label}
                  size="small"
                  color={b.color || "default"}
                  variant="outlined"
                  label={b.label}
                  sx={{ height: 22, fontWeight: 700, bgcolor: "background.paper" }}
                />
              ))}
            </Stack>
            <Typography variant="subtitle1" fontWeight={850} sx={{ color: palette.textColor, wordBreak: "keep-all", lineHeight: 1.45 }}>
              {headline}
            </Typography>
            {subLine && (
              <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 0.35, wordBreak: "keep-all" }}>
                {subLine}
              </Typography>
            )}
          </Box>
        </Stack>

        <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap alignItems="center">
          <Button
            size="small"
            variant="contained"
            color="success"
            startIcon={<ShareOutlinedIcon />}
            onClick={onOpenShare}
            sx={{ fontWeight: 800, borderRadius: 2 }}
          >
            고객용 요약 공유 · 이미지
          </Button>
          <BojogaeTalkButton compact loading={talkLoading} onClick={onSendTalk}>
            보조개톡 발송
          </BojogaeTalkButton>
          <Button
            size="small"
            variant="outlined"
            color="primary"
            startIcon={<AutoAwesomeRoundedIcon />}
            onClick={onOpenAssistant}
            sx={{ fontWeight: 750, borderRadius: 2, bgcolor: "background.paper" }}
          >
            보조개 AI 멘트 생성
          </Button>
          <Button
            size="small"
            variant="outlined"
            color="inherit"
            startIcon={<DescriptionOutlinedIcon />}
            onClick={onOpenProposals}
            sx={{ fontWeight: 750, borderRadius: 2, bgcolor: "background.paper" }}
          >
            보고서 만들기
          </Button>
        </Stack>
      </Stack>
    </Paper>
  );
}

export function ClientShareDialog({
  open,
  onClose,
  initialText = "",
  onCopy,
  onDownloadPng,
  onSendTalk,
  talkLoading = false,
  customerName = "",
}) {
  const isMobile = useMediaQuery((theme) => theme.breakpoints.down("sm"));
  const [text, setText] = useState(initialText);

  useEffect(() => {
    if (open) setText(initialText);
  }, [open, initialText]);

  return (
    <Dialog open={open} fullWidth maxWidth="sm" fullScreen={isMobile} onClose={onClose}>
      <DialogTitle fontWeight={850}>
        고객용 1장 요약 공유{customerName ? ` · ${customerName}님` : ""}
      </DialogTitle>
      <DialogContent>
        <Stack spacing={1.5} sx={{ pt: 0.75 }}>
          <Typography variant="body2" color="text.secondary" sx={{ wordBreak: "keep-all" }}>
            설계사 내부 용어를 고객이 이해하기 쉽게 정리한 문구입니다. 필요하면 내용을 다듬어 복사·카톡 발송·이미지 저장할 수 있습니다.
          </Typography>
          <TextField
            multiline
            minRows={9}
            maxRows={16}
            fullWidth
            value={text}
            onChange={(e) => setText(e.target.value)}
            sx={{
              "& .MuiInputBase-input": {
                fontSize: "0.875rem",
                lineHeight: 1.6,
              },
            }}
          />
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.25, flexWrap: "wrap", gap: 0.75 }}>
        <Button onClick={onClose} color="inherit" sx={{ mr: "auto" }}>
          닫기
        </Button>
        <Button
          variant="outlined"
          startIcon={<DownloadRoundedIcon />}
          onClick={() => onDownloadPng()}
          sx={{ fontWeight: 700 }}
        >
          요약 카드 이미지 저장
        </Button>
        <BojogaeTalkButton compact loading={talkLoading} onClick={() => onSendTalk(text)}>
          보조개톡 발송
        </BojogaeTalkButton>
        <Button
          variant="contained"
          startIcon={<ContentCopyRoundedIcon />}
          onClick={() => onCopy(text)}
          sx={{ fontWeight: 800 }}
        >
          문구 복사
        </Button>
      </DialogActions>
    </Dialog>
  );
}

export function PinnedCompareBar({ items = [], onOpenCompare, onRemove, onClear }) {
  if (!items.length) return null;
  return (
    <Paper
      elevation={6}
      sx={{
        position: "fixed",
        bottom: { xs: "calc(72px + env(safe-area-inset-bottom, 0px))", md: 20 },
        left: "50%",
        transform: "translateX(-50%)",
        zIndex: 1200,
        px: 2,
        py: 1.1,
        borderRadius: { xs: "16px", md: "999px" },
        border: "1.5px solid",
        borderColor: "primary.main",
        bgcolor: "background.paper",
        maxWidth: "calc(100vw - 24px)",
      }}
    >
      <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
        <CompareArrowsRoundedIcon color="primary" fontSize="small" />
        <Typography variant="caption" fontWeight={850} sx={{ whiteSpace: "nowrap" }}>
          나란히 비교 ({items.length}/3)
        </Typography>
        {items.map((it) => (
          <Chip
            key={it.pinId}
            size="small"
            color="primary"
            variant="outlined"
            label={it.insurerName}
            onDelete={() => onRemove(it.pinId)}
            sx={{ fontWeight: 750 }}
          />
        ))}
        <Button
          size="small"
          variant="contained"
          disabled={items.length < 2}
          onClick={onOpenCompare}
          sx={{ borderRadius: 999, fontWeight: 800, whiteSpace: "nowrap" }}
        >
          {items.length < 2 ? "1개 더 담기" : "비교표 열기"}
        </Button>
        <Button size="small" color="inherit" onClick={onClear} sx={{ minWidth: 0, px: 0.75 }}>
          <CloseRoundedIcon fontSize="small" />
        </Button>
      </Stack>
    </Paper>
  );
}

export function InsurerSideBySideDialog({ open, onClose, items = [], onCopy }) {
  const isMobile = useMediaQuery((theme) => theme.breakpoints.down("sm"));
  if (!open) return null;

  const copySummary = () => {
    const lines = ["[보험사 나란히 비교 요약]"];
    items.forEach((it, idx) => {
      lines.push(
        `${idx + 1}. ${it.insurerName}: ${it.price != null ? `월 ${_fmtWon(it.price)}` : "-"} | 최대 ${_fmtMan(it.maxCoverage)} | 표본 ${it.sampleCount}건${it.featureLabels?.length ? ` | ${it.featureLabels.join(", ")}` : ""}`,
      );
    });
    onCopy(lines.join("\n"));
  };

  return (
    <Dialog open={open} fullWidth maxWidth="md" fullScreen={isMobile} onClose={onClose}>
      <DialogTitle fontWeight={850}>선택 보험사 나란히 비교 ({items.length}개사)</DialogTitle>
      <DialogContent>
        <Box sx={{ overflowX: "auto", pt: 0.5 }}>
          <Table size="small" sx={{ minWidth: 480 }}>
            <TableHead>
              <TableRow>
                <TableCell sx={{ fontWeight: 800, width: 130, whiteSpace: "nowrap" }}>비교 항목</TableCell>
                {items.map((it) => (
                  <TableCell key={it.pinId} align="center" sx={{ fontWeight: 850, fontSize: "0.9rem" }}>
                    {it.insurerName}
                    {it.productName && (
                      <Typography variant="caption" color="text.secondary" sx={{ display: "block", fontWeight: 500 }} noWrap title={it.productName}>
                        {it.productName}
                      </Typography>
                    )}
                  </TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              <TableRow>
                <TableCell sx={{ fontWeight: 700, whiteSpace: "nowrap" }}>대표 월보험료</TableCell>
                {items.map((it) => (
                  <TableCell key={it.pinId} align="center">
                    <Typography fontWeight={850} color="primary.main">
                      {it.price != null ? `월 ${_fmtWon(it.price)}` : "-"}
                    </Typography>
                  </TableCell>
                ))}
              </TableRow>
              <TableRow>
                <TableCell sx={{ fontWeight: 700, whiteSpace: "nowrap" }}>보통 구간(25~75%)</TableCell>
                {items.map((it) => (
                  <TableCell key={it.pinId} align="center">
                    {it.p25 != null && it.p75 != null ? `${_fmtWon(it.p25)} ~ ${_fmtWon(it.p75)}` : "-"}
                  </TableCell>
                ))}
              </TableRow>
              <TableRow>
                <TableCell sx={{ fontWeight: 700, whiteSpace: "nowrap" }}>최대 보장한도</TableCell>
                {items.map((it) => (
                  <TableCell key={it.pinId} align="center">
                    <Typography fontWeight={750}>
                      {it.maxCoverage != null ? `최대 ${_fmtMan(it.maxCoverage)}${it.coverageNote ? ` (${it.coverageNote})` : ""}` : "-"}
                    </Typography>
                  </TableCell>
                ))}
              </TableRow>
              <TableRow>
                <TableCell sx={{ fontWeight: 700, whiteSpace: "nowrap" }}>표본 · 연령대</TableCell>
                {items.map((it) => (
                  <TableCell key={it.pinId} align="center">
                    {it.sampleCount}건{it.ageText ? ` · ${it.ageText}` : ""}
                  </TableCell>
                ))}
              </TableRow>
              <TableRow>
                <TableCell sx={{ fontWeight: 700, whiteSpace: "nowrap" }}>심사 · 인수 포인트</TableCell>
                {items.map((it) => (
                  <TableCell key={it.pinId} align="center">
                    {it.uwBadge || "-"}
                  </TableCell>
                ))}
              </TableRow>
              <TableRow>
                <TableCell sx={{ fontWeight: 700, whiteSpace: "nowrap" }}>주요 약관 조건</TableCell>
                {items.map((it) => (
                  <TableCell key={it.pinId} align="center">
                    <Stack direction="row" spacing={0.4} justifyContent="center" flexWrap="wrap" useFlexGap>
                      {(it.featureLabels || []).length > 0
                        ? it.featureLabels.slice(0, 4).map((fl) => (
                            <Chip key={fl} size="small" label={fl} variant="outlined" sx={{ height: 21, fontSize: "0.68rem" }} />
                          ))
                        : "-"}
                    </Stack>
                  </TableCell>
                ))}
              </TableRow>
              <TableRow>
                <TableCell sx={{ fontWeight: 700, whiteSpace: "nowrap" }}>비교 메모</TableCell>
                {items.map((it) => (
                  <TableCell key={it.pinId} align="center" sx={{ fontSize: "0.74rem", color: "text.secondary", wordBreak: "keep-all" }}>
                    {it.comparisonNote || "-"}
                  </TableCell>
                ))}
              </TableRow>
            </TableBody>
          </Table>
        </Box>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose} color="inherit">닫기</Button>
        <Button variant="contained" startIcon={<ContentCopyRoundedIcon />} onClick={copySummary} sx={{ fontWeight: 800 }}>
          비교표 텍스트 복사
        </Button>
      </DialogActions>
    </Dialog>
  );
}
