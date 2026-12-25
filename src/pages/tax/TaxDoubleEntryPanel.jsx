/* eslint-disable react/prop-types */
import { useState } from "react";
import AccountBalanceOutlinedIcon from "@mui/icons-material/AccountBalanceOutlined";
import CheckCircleOutlineRoundedIcon from "@mui/icons-material/CheckCircleOutlineRounded";
import ContentCopyOutlinedIcon from "@mui/icons-material/ContentCopyOutlined";
import DescriptionOutlinedIcon from "@mui/icons-material/DescriptionOutlined";
import PictureAsPdfOutlinedIcon from "@mui/icons-material/PictureAsPdfOutlined";
import ReceiptLongOutlinedIcon from "@mui/icons-material/ReceiptLongOutlined";
import SavingsOutlinedIcon from "@mui/icons-material/SavingsOutlined";
import SendOutlinedIcon from "@mui/icons-material/SendOutlined";
import TableChartOutlinedIcon from "@mui/icons-material/TableChartOutlined";
import {
  Alert,
  Box,
  Button,
  Chip,
  Collapse,
  Grid,
  LinearProgress,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from "@mui/material";

import { AdminTableCard } from "@/pages/admin/components/AdminPageShell";
import TaxAccountingFormatGuide from "@/pages/tax/TaxAccountingFormatGuide";
import TaxHighIncomeStrategyPanel from "@/pages/tax/TaxHighIncomeStrategyPanel";
import { formatKrw } from "@/services/tax-service";

const TIER_CARDS = [
  {
    tier: "SIMPLE",
    range: "직전연도 7,500만 원 미만",
    title: "간편장부 대상자",
    strategy: "장부 요약을 참고해 홈택스 직접 신고 준비 (재무상태표 불필요)",
    cost: "셀프신고 시 기장료 절감 가능",
  },
  {
    tier: "DOUBLE_SELF",
    range: "7,500만 ~ 1억 5,000만 원 미만",
    title: "복식부기 · 자기조정",
    strategy: "참고용 표준재무제표로 홈택스 직접 신고 준비",
    cost: "셀프신고 시 기장료 절감 가능",
  },
  {
    tier: "DOUBLE_EXTERNAL",
    range: "1억 5,000만 원 이상",
    title: "복식부기 · 외부조정",
    strategy: "연중 장부 정리 → 5월 담당 세무사 외부조정 의뢰 준비",
    cost: "사전 장부 정리로 세무 작업 부담 완화",
  },
];

export default function TaxDoubleEntryPanel({
  taxYear,
  overview,
  doubleEntry,
  apiClient,
  partnerForm,
  setPartnerForm,
  partnerExports = [],
  onSendPartner,
  onNotify,
  busy = false,
}) {
  const [showPartnerForm, setShowPartnerForm] = useState(false);

  const filingTier = overview?.filing_tier || doubleEntry?.filing_tier || {};
  const isSimple = filingTier.tier === "SIMPLE";
  const isExternal = filingTier.tier === "DOUBLE_EXTERNAL";
  const inc = doubleEntry?.income_statement || { total_revenue: 0, expense_items: [], total_expenses: 0, net_income: 0 };
  const bs = doubleEntry?.balance_sheet || { assets: [], liabilities: [], equities: [], total_assets: 0, total_liabilities: 0, total_equity: 0 };
  const limits = doubleEntry?.limit_checks || [];
  const steps = doubleEntry?.hometax_self_filing_steps || [];

  const copyValue = async (label, value) => {
    try {
      if (!navigator.clipboard?.writeText) throw new Error("unavailable");
      await navigator.clipboard.writeText(String(value));
      onNotify("success", `${label}(${Number(value).toLocaleString("ko-KR")})을(를) 복사했습니다.`);
    } catch {
      onNotify("warning", "클립보드 복사를 지원하지 않는 환경입니다. 직접 선택해 복사해 주세요.");
    }
  };

  const runDownload = async (label, fn) => {
    try {
      await fn();
    } catch (err) {
      onNotify("error", err?.message || `${label} 다운로드에 실패했습니다.`);
    }
  };

  const renderLimitChecksCard = (title) => (
    <Paper variant="outlined" sx={{ p: 2.5, borderRadius: "16px", bgcolor: "#fff", height: "100%" }}>
      <Typography variant="subtitle1" fontWeight={800} mb={1.5}>
        {title}
      </Typography>
      <Stack spacing={2}>
        {limits.map((chk) => {
          const limitNum = Number(chk.limit_amount || 0);
          const ratio = limitNum > 0 ? Math.min(100, Math.round((Number(chk.used_amount || 0) / limitNum) * 100)) : 0;
          return (
            <Box key={chk.key}>
              <Stack direction="row" justifyContent="space-between" mb={0.5}>
                <Typography variant="body2" fontWeight={700}>{chk.label}</Typography>
                <Chip
                  size="small"
                  label={chk.exceeded ? "한도 초과" : "한도 내"}
                  color={chk.exceeded ? "warning" : "success"}
                />
              </Stack>
              <LinearProgress
                variant="determinate"
                value={ratio}
                color={chk.exceeded ? "warning" : "success"}
                sx={{ height: 8, borderRadius: 99, mb: 0.75 }}
              />
              <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>
                {`사용 ${formatKrw(chk.used_amount)} / 한도 ${formatKrw(chk.limit_amount)} · ${chk.note}`}
              </Typography>
            </Box>
          );
        })}
      </Stack>
    </Paper>
  );

  const renderHometaxGuideCard = () => (
    <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 3, bgcolor: "#fff", height: "100%" }}>
      <Stack direction="row" spacing={1} alignItems="center" mb={1.5}>
        <AccountBalanceOutlinedIcon color="success" />
        <Typography variant="subtitle1" fontWeight={800}>
          {isExternal ? "5월 1회 외부조정 의뢰 3단계 가이드" : "홈택스 셀프신고 4단계 입력 가이드"}
        </Typography>
      </Stack>
      {filingTier.tier === "DOUBLE_EXTERNAL" && (
        <Alert severity="warning" sx={{ mb: 1.5, borderRadius: 2 }}>
          현재 구간(1억 5,000만 원 이상)은 외부조정 대상입니다. 아래 통합 엑셀 1개를 받아
          5월에 1회만 세무사에게 신고대리를 의뢰하세요.
        </Alert>
      )}
      <Stack spacing={1.25}>
        {steps.map((st) => (
          <Paper key={st.step} variant="outlined" sx={{ p: 1.5, borderRadius: 2, bgcolor: "#F8FAFC" }}>
            <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={1}>
              <Box>
                <Typography variant="body2" fontWeight={800}>
                  {`Step ${st.step}. ${st.title}`}
                </Typography>
                <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 0.25 }}>
                  {st.detail}
                </Typography>
              </Box>
              <Button
                size="small"
                variant="outlined"
                startIcon={<ContentCopyOutlinedIcon sx={{ fontSize: 14 }} />}
                onClick={() => copyValue(st.copy_label, st.copy_value)}
                sx={{ flexShrink: 0, whiteSpace: "nowrap" }}
              >
                {`${st.copy_label} 복사`}
              </Button>
            </Stack>
          </Paper>
        ))}
      </Stack>
    </Paper>
  );

  const renderPartnerPackageFields = () => (
    <Stack spacing={1.5}>
      <TextField data-guide-field="name"
        size="small"
        label="담당 세무사/세무법인명 (직접 입력)"
        placeholder="예: ○○세무회계사무소"
        value={partnerForm.partner_name}
        onChange={(e) => setPartnerForm((p) => ({ ...p, partner_name: e.target.value }))}
      />
      <TextField data-guide-field="email"
        size="small"
        label="전달 받을 이메일"
        placeholder="tax@example.com"
        value={partnerForm.partner_email}
        onChange={(e) => setPartnerForm((p) => ({ ...p, partner_email: e.target.value }))}
      />
      <TextField
        size="small"
        label="전달 메모 (예: 정리 장부 기반 5월 외부조정 검토 요청)"
        value={partnerForm.memo}
        onChange={(e) => setPartnerForm((p) => ({ ...p, memo: e.target.value }))}
      />
      <Typography variant="caption" color="text.secondary">
        ※ 보조개는 특정 세무사를 알선·중개하지 않으며, 회원이 직접 지정한 담당 세무대리인에게 전달할 자료 기록용으로만 사용됩니다.
      </Typography>
      <Button
        variant="contained"
        startIcon={<SendOutlinedIcon />}
        onClick={onSendPartner}
        aria-busy={Boolean(busy)} data-disabled-reason={!partnerForm.partner_name.trim() ? '거래처 이름을 입력해 주세요.' : '거래처 이메일을 입력해 주세요.'} data-focus-field={!partnerForm.partner_name.trim()?'name':'email'}
        disabled={busy || !partnerForm.partner_name.trim() || !partnerForm.partner_email.trim()}
      >
        세무대리인 자료 전달 기록 ({partnerExports.length}건)
      </Button>
      {partnerExports.slice(0, 3).map((exp) => (
        <Box key={exp.id} sx={{ p: 1, borderRadius: 1.5, bgcolor: "#F8FAFC", fontSize: 12 }}>
          <ReceiptLongOutlinedIcon sx={{ fontSize: 14, mr: 0.5, verticalAlign: "middle" }} />
          {exp.tax_year}년 · {exp.partner_name} ({exp.partner_email}) · {exp.status}
        </Box>
      ))}
    </Stack>
  );

  return (
    <Stack spacing={2.5}>
      {/* 1. 수입금액별 장부 준비 가이드 (참고용) */}
      <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 }, borderRadius: 3, bgcolor: "#fff" }}>
        <Stack direction="row" spacing={1} alignItems="center" mb={1.5}>
          <SavingsOutlinedIcon color="success" />
          <Typography variant="subtitle1" fontWeight={800}>
            수입금액별 장부 준비 가이드 (참고용)
          </Typography>
        </Stack>
        <Grid container spacing={1.5}>
          {TIER_CARDS.map((card) => {
            const active = filingTier.tier === card.tier;
            return (
              <Grid item xs={12} md={4} key={card.tier}>
                <Paper
                  variant="outlined"
                  sx={{
                    p: 2,
                    borderRadius: 2.5,
                    height: "100%",
                    borderWidth: active ? 2 : 1,
                    borderColor: active ? "#03C75A" : "#E2E8F0",
                    bgcolor: active ? "#F0FDF4" : "#F8FAFC",
                  }}
                >
                  <Stack spacing={0.75}>
                    <Stack direction="row" justifyContent="space-between" alignItems="center">
                      <Typography variant="caption" fontWeight={700} color="text.secondary">
                        {card.range}
                      </Typography>
                      {active && <Chip size="small" label="내 현재 구간" color="success" />}
                    </Stack>
                    <Typography variant="subtitle2" fontWeight={800} color="#0F172A">
                      {card.title}
                    </Typography>
                    <Typography variant="body2" color="#334155">
                      {card.strategy}
                    </Typography>
                    <Typography variant="caption" fontWeight={800} color="#006E43">
                      {card.cost}
                    </Typography>
                  </Stack>
                </Paper>
              </Grid>
            );
          })}
        </Grid>
      </Paper>

      {isSimple ? (
        <>
          {/* 2-A. 간편장부 대상자: 간편장부 수입·경비 요약 + 홈택스 셀프신고 4단계 가이드 */}
          <Grid container spacing={2.5}>
            <Grid item xs={12} md={6}>
              <AdminTableCard>
                <Box sx={{ px: 2, py: 1.5, borderBottom: "1px solid #E2E8F0", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <Typography variant="subtitle2" fontWeight={800}>
                    간편장부 수입·필요경비 요약 ({taxYear}년 귀속)
                  </Typography>
                  <Chip size="small" label="간편장부 · 재무상태표 불필요" color="success" variant="outlined" />
                </Box>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>항목</TableCell>
                      <TableCell align="right">금액</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    <TableRow>
                      <TableCell sx={{ fontWeight: 700 }}>총수입금액</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 800, color: "#006E43" }}>
                        {formatKrw(inc.total_revenue)}
                      </TableCell>
                    </TableRow>
                    {inc.expense_items.map((item) => (
                      <TableRow key={item.code}>
                        <TableCell>{item.name}</TableCell>
                        <TableCell align="right">{formatKrw(item.amount)}</TableCell>
                      </TableRow>
                    ))}
                    <TableRow sx={{ bgcolor: "#F8FAFC" }}>
                      <TableCell sx={{ fontWeight: 700 }}>필요경비 합계</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 700 }}>{formatKrw(inc.total_expenses)}</TableCell>
                    </TableRow>
                    <TableRow sx={{ bgcolor: "#ECFDF5" }}>
                      <TableCell sx={{ fontWeight: 800 }}>소득금액 (총수입 - 필요경비)</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 800, color: "#006E43" }}>
                        {formatKrw(inc.net_income)}
                      </TableCell>
                    </TableRow>
                  </TableBody>
                </Table>
              </AdminTableCard>
            </Grid>

            <Grid item xs={12} md={6}>
              {renderHometaxGuideCard()}
            </Grid>
          </Grid>

          {/* 3-A. 경비 한도 참고 점검 + 장부 5년 보관용 백업 (선택) */}
          <Grid container spacing={2.5}>
            <Grid item xs={12} md={6}>
              {renderLimitChecksCard("경비 한도 참고 점검 (접대비·차량유지비)")}
            </Grid>

            <Grid item xs={12} md={6}>
              <Paper variant="outlined" sx={{ p: 3, borderRadius: "16px", bgcolor: "#fff", height: "100%" }}>
                <Stack spacing={2}>
                  <Typography variant="subtitle1" fontWeight={800}>
                    장부 5년 보관용 PC 백업 (권장)
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    국세기본법상 장부·증빙 5년 보관 의무는 사용자 본인에게 있으므로, 정리 완료 후 반드시 아래 파일로 PC에 별도 백업·검증하시기 바랍니다.
                  </Typography>
                  <Stack direction="row" spacing={1.25} flexWrap="wrap" useFlexGap>
                    <Button
                      variant="contained"
                      startIcon={<DescriptionOutlinedIcon />}
                      onClick={() => runDownload("간편장부 엑셀", () => apiClient.downloadLedgerXlsx(taxYear))}
                      sx={{ bgcolor: "#03C75A", "&:hover": { bgcolor: "#008A60" } }}
                    >
                      홈택스 제출용 간편장부 표준 (.xlsx)
                    </Button>
                    <Button
                      variant="outlined"
                      startIcon={<PictureAsPdfOutlinedIcon />}
                      onClick={() => runDownload("종합소득세 요약 PDF", () => apiClient.downloadSummaryPdf(taxYear))}
                    >
                      종합소득세 요약 (.pdf)
                    </Button>
                  </Stack>

                  <Box sx={{ pt: 0.5, borderTop: "1px dashed #E2E8F0" }}>
                    <Button
                      size="small"
                      variant="text"
                      color="inherit"
                      onClick={() => setShowPartnerForm((prev) => !prev)}
                      sx={{ color: "#475569", fontWeight: 700, px: 0 }}
                    >
                      {showPartnerForm
                        ? "담당 세무사 자료 전달 기록 접기"
                        : "담당 세무사에게 자료 전달 기록하기 (선택)"}
                    </Button>
                    <Collapse in={showPartnerForm}>
                      <Stack spacing={1.25} sx={{ mt: 1.5 }}>
                        <Button
                          size="small"
                          variant="outlined"
                          startIcon={<TableChartOutlinedIcon />}
                          onClick={() => runDownload("전표 업로드용 엑셀", () => apiClient.downloadAccountingVoucherXlsx(taxYear))}
                          sx={{ alignSelf: "flex-start" }}
                        >
                          더존·세무사랑 전표 업로드용 (.xlsx)
                        </Button>
                        {renderPartnerPackageFields()}
                      </Stack>
                    </Collapse>
                  </Box>
                </Stack>
              </Paper>
            </Grid>
          </Grid>

        </>
      ) : (
        <>
          {/* 2-B. 복식부기 의무자: 표준재무제표 (손익계산서 + 재무상태표) */}
          <Grid container spacing={2.5}>
            <Grid item xs={12} md={6}>
              <AdminTableCard>
                <Box sx={{ px: 2, py: 1.5, borderBottom: "1px solid #E2E8F0", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <Typography variant="subtitle2" fontWeight={800}>
                    표준손익계산서 ({taxYear}년 귀속)
                  </Typography>
                  <Chip size="small" label="복식부기 자동 산출" color="success" variant="outlined" />
                </Box>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>코드</TableCell>
                      <TableCell>계정과목</TableCell>
                      <TableCell align="right">금액</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    <TableRow>
                      <TableCell>401</TableCell>
                      <TableCell sx={{ fontWeight: 700 }}>사업수입금액 (총수입)</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 800, color: "#006E43" }}>
                        {formatKrw(inc.total_revenue)}
                      </TableCell>
                    </TableRow>
                    {inc.expense_items.map((item) => (
                      <TableRow key={item.code}>
                        <TableCell>{item.code}</TableCell>
                        <TableCell>{item.name}</TableCell>
                        <TableCell align="right">{formatKrw(item.amount)}</TableCell>
                      </TableRow>
                    ))}
                    <TableRow sx={{ bgcolor: "#F8FAFC" }}>
                      <TableCell>-</TableCell>
                      <TableCell sx={{ fontWeight: 700 }}>필요경비 합계</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 700 }}>{formatKrw(inc.total_expenses)}</TableCell>
                    </TableRow>
                    <TableRow sx={{ bgcolor: "#ECFDF5" }}>
                      <TableCell>375</TableCell>
                      <TableCell sx={{ fontWeight: 800 }}>당기순이익 (소득금액)</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 800, color: "#006E43" }}>
                        {formatKrw(inc.net_income)}
                      </TableCell>
                    </TableRow>
                  </TableBody>
                </Table>
              </AdminTableCard>
            </Grid>

            <Grid item xs={12} md={6}>
              <AdminTableCard>
                <Box sx={{ px: 2, py: 1.5, borderBottom: "1px solid #E2E8F0", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <Typography variant="subtitle2" fontWeight={800}>
                    표준재무상태표 ({taxYear}.12.31)
                  </Typography>
                  <Chip
                    size="small"
                    icon={<CheckCircleOutlineRoundedIcon />}
                    label={doubleEntry?.is_balanced ? "대차평균 일치" : "확인 필요"}
                    color={doubleEntry?.is_balanced ? "success" : "warning"}
                  />
                </Box>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>구분</TableCell>
                      <TableCell>계정과목</TableCell>
                      <TableCell align="right">금액</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {bs.assets.map((row) => (
                      <TableRow key={`a-${row.code}`}>
                        <TableCell>자산</TableCell>
                        <TableCell>{`${row.code} ${row.name}`}</TableCell>
                        <TableCell align="right">{formatKrw(row.amount)}</TableCell>
                      </TableRow>
                    ))}
                    <TableRow sx={{ bgcolor: "#F8FAFC" }}>
                      <TableCell sx={{ fontWeight: 800 }}>자산총계</TableCell>
                      <TableCell>-</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 800 }}>{formatKrw(bs.total_assets)}</TableCell>
                    </TableRow>
                    {bs.liabilities.map((row) => (
                      <TableRow key={`l-${row.code}`}>
                        <TableCell>부채</TableCell>
                        <TableCell>{`${row.code} ${row.name}`}</TableCell>
                        <TableCell align="right">{formatKrw(row.amount)}</TableCell>
                      </TableRow>
                    ))}
                    {bs.equities.map((row) => (
                      <TableRow key={`e-${row.code}`}>
                        <TableCell>자본</TableCell>
                        <TableCell>{`${row.code} ${row.name}`}</TableCell>
                        <TableCell align="right">{formatKrw(row.amount)}</TableCell>
                      </TableRow>
                    ))}
                    <TableRow sx={{ bgcolor: "#ECFDF5" }}>
                      <TableCell sx={{ fontWeight: 800 }}>부채+자본</TableCell>
                      <TableCell>-</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 800, color: "#006E43" }}>
                        {formatKrw(bs.total_liabilities + bs.total_equity)}
                      </TableCell>
                    </TableRow>
                  </TableBody>
                </Table>
              </AdminTableCard>
            </Grid>
          </Grid>

          {/* 3-B. 주요 경비 한도 참고 점검 + 홈택스/외부조정 가이드 */}
          <Grid container spacing={2.5}>
            <Grid item xs={12} md={5}>
              {renderLimitChecksCard(isExternal ? "주요 경비 한도 사전 참고 점검 (외부조정 참고용)" : "주요 경비 한도 참고 점검 (자기조정 참고용)")}
            </Grid>

            <Grid item xs={12} md={7}>
              {renderHometaxGuideCard()}
            </Grid>
          </Grid>

          {/* 4-B. 파일 다운로드 (복식부기 + 더존·세무사랑 통합 엑셀) & 담당 세무사 자료 전달 기록 */}
          <Grid container spacing={2.5}>
            <Grid item xs={12} md={6}>
              <Paper variant="outlined" sx={{ p: 3, borderRadius: 3, bgcolor: "#fff", height: "100%" }}>
                <Stack spacing={2}>
                  <Typography variant="subtitle1" fontWeight={800}>
                    {isExternal
                      ? "세무사 전달용 통합 엑셀 생성 (더존·세무사랑 전표 업로드 형식 지원)"
                      : "복식부기 · 더존·세무사랑 통합 엑셀 (5년 보관·참고용)"}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {isExternal
                      ? "복식부기 의무자(외부조정)는 간편장부를 사용할 수 없습니다. 통합 엑셀에는 전표 업로드용 시트와 참고용 재무제표·분개장 등이 포함되어 있으므로 원본 증빙과 함께 담당 세무사의 최종 검수를 거치고, 법정 5년 보관용으로 PC에도 백업하시기 바랍니다."
                      : "참고용 재무제표를 바탕으로 홈택스 자기조정 신고를 준비할 수 있습니다. 법정 5년 장부 보관을 위해 PC에 백업하고, 최종 신고 전 원본 증빙과 세법 요건을 반드시 재검증하시기 바랍니다."}
                  </Typography>
                  <Stack direction="row" spacing={1.25} flexWrap="wrap" useFlexGap>
                    <Button
                      variant="contained"
                      startIcon={<TableChartOutlinedIcon />}
                      onClick={() => apiClient.downloadDoubleEntryXlsx(taxYear)}
                      sx={{ bgcolor: "#03C75A", "&:hover": { bgcolor: "#008A60" } }}
                    >
                      더존·세무사랑 전표 + 복식부기 재무제표 통합 (.xlsx)
                    </Button>
                    <Button
                      variant="outlined"
                      startIcon={<PictureAsPdfOutlinedIcon />}
                      onClick={() => apiClient.downloadSummaryPdf(taxYear)}
                    >
                      종합소득세 요약 (.pdf)
                    </Button>
                  </Stack>
                </Stack>
              </Paper>
            </Grid>

            <Grid item xs={12} md={6}>
              <Paper variant="outlined" sx={{ p: 3, borderRadius: 3, bgcolor: "#fff" }}>
                <Stack spacing={1.5}>
                  <Typography variant="subtitle1" fontWeight={800}>
                    담당 세무사 자료 전달 기록 (회원 직접 지정)
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    회원이 직접 선임한 세무대리인에게 통합 엑셀 및 원본 증빙을 전달한 내역을 기록할 수 있습니다. (보조개는 특정 세무사를 알선·중개하지 않습니다.)
                  </Typography>
                  {renderPartnerPackageFields()}
                </Stack>
              </Paper>
            </Grid>
          </Grid>

        </>
      )}

      <TaxHighIncomeStrategyPanel
        key={filingTier.tier || "default"}
        overview={overview}
        doubleEntry={doubleEntry}
        defaultExpanded
      />

      <TaxAccountingFormatGuide compact={isSimple} />
    </Stack>
  );
}
