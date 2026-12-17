/* eslint-disable react/prop-types */
import { useEffect, useState } from "react";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";
import SearchOutlinedIcon from "@mui/icons-material/SearchOutlined";
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Collapse,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  List,
  ListItemButton,
  ListItemText,
  MenuItem,
  Stack,
  TextField,
  Typography,
  useMediaQuery,
} from "@mui/material";

import {
  extractAutomationError,
  getOccupationGradeColor,
  insurerAutomationApi,
} from "@/services/insurer-automation-service";
import InsurerLogoBadge from "./InsurerLogoBadge";

export default function InsurerOccupationSearchDialog({
  open,
  insurer,
  directoryLogo,
  initialQuery = "",
  selectedCode = "",
  onClose,
  onSelect,
}) {
  const isMobile = useMediaQuery((theme) => theme.breakpoints.down("sm"));
  const [queryText, setQueryText] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [grade, setGrade] = useState("");
  const [category, setCategory] = useState("");
  const [data, setData] = useState({
    source: "CATALOG",
    total: 0,
    grades: [],
    categories: [],
    items: [],
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [manualOpen, setManualOpen] = useState(false);
  const [manualName, setManualName] = useState("");
  const [manualCode, setManualCode] = useState("");
  const [manualKeyword, setManualKeyword] = useState("");

  useEffect(() => {
    if (!open) return;
    const init = String(initialQuery || "").trim();
    setQueryText(init);
    setDebouncedQuery(init);
    setGrade("");
    setCategory("");
    setManualOpen(false);
    setManualName(init);
    setManualCode("");
    setManualKeyword("");
    setError("");
  }, [open, insurer?.code, initialQuery]);

  useEffect(() => {
    if (!open) return undefined;
    const timer = setTimeout(() => {
      setDebouncedQuery(queryText.trim());
    }, 200);
    return () => clearTimeout(timer);
  }, [open, queryText]);

  useEffect(() => {
    if (!open || !insurer?.code) return undefined;
    let cancelled = false;
    setLoading(true);
    setError("");
    insurerAutomationApi
      .searchOccupations(insurer.code, {
        q: debouncedQuery || undefined,
        grade: grade || undefined,
        category: category || undefined,
        limit: 100,
      })
      .then((res) => {
        if (!cancelled) {
          setData({
            source: res?.source || "CATALOG",
            total: Number(res?.total || 0),
            grades: res?.grades || [],
            categories: res?.categories || [],
            items: res?.items || [],
          });
        }
      })
      .catch((err) => {
        if (!cancelled) setError(extractAutomationError(err));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, insurer?.code, debouncedQuery, grade, category]);

  const handleManualApply = () => {
    const cleanName = manualName.trim();
    const cleanCode = manualCode.trim();
    if (!cleanName || !cleanCode) return;
    onSelect({
      job_code: cleanCode,
      job_name: cleanName,
      search_keyword: (manualKeyword || cleanName || cleanCode).trim(),
      injury_grade: "",
      category_major: "직접 입력",
      preset_key: null,
    });
  };

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="md" fullScreen={isMobile}>
      <DialogTitle sx={{ fontWeight: 850 }}>
        <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={1.5} flexWrap="wrap" useFlexGap>
          <Stack direction="row" spacing={1.25} alignItems="center">
            <InsurerLogoBadge logo={directoryLogo} insurer={insurer} size="sm" />
            <span>{insurer?.name || insurer?.code} 피보험자 직업 조회</span>
          </Stack>
          <Chip
            size="small"
            color={data.source === "PORTAL_SYNC" ? "primary" : "default"}
            variant="outlined"
            label={data.source === "PORTAL_SYNC" ? "전산 실시간 동기화" : "보험사 기준표"}
          />
        </Stack>
      </DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2}>
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: { xs: "1fr", sm: "2fr 1fr" },
              gap: 1.5,
              alignItems: "center",
            }}
          >
            <TextField
              autoFocus
              fullWidth
              size="small"
              label="직업명 · 키워드 · 직업코드 검색"
              placeholder="예: 건물청소, 사무직, 간호사, 음식점, 화물, B616"
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              InputProps={{
                startAdornment: <SearchOutlinedIcon fontSize="small" color="action" sx={{ mr: 1 }} />,
              }}
            />
            <TextField
              select
              fullWidth
              size="small"
              label="대분류"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              <MenuItem value="">전체 분류</MenuItem>
              {data.categories.map((cat) => (
                <MenuItem key={cat} value={cat}>
                  {cat}
                </MenuItem>
              ))}
            </TextField>
          </Box>

          <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
            <Chip
              clickable
              size="small"
              label="전체 급수"
              color={!grade ? "primary" : "default"}
              variant={!grade ? "filled" : "outlined"}
              onClick={() => setGrade("")}
            />
            {data.grades.map((g) => (
              <Chip
                key={g}
                clickable
                size="small"
                label={g}
                color={grade === g ? getOccupationGradeColor(g) : "default"}
                variant={grade === g ? "filled" : "outlined"}
                onClick={() => setGrade((prev) => (prev === g ? "" : g))}
              />
            ))}
            <Typography variant="caption" color="text.secondary" sx={{ ml: "auto" }}>
              검색 결과 {data.total}건
            </Typography>
          </Stack>

          {error && <Alert severity="error">{error}</Alert>}

          <Box
            sx={{
              border: "1px solid",
              borderColor: "divider",
              borderRadius: 2,
              maxHeight: 340,
              overflowY: "auto",
            }}
          >
            {loading ? (
              <Stack alignItems="center" sx={{ py: 5 }}>
                <CircularProgress size={26} />
              </Stack>
            ) : data.items.length === 0 ? (
              <Box sx={{ p: 4, textAlign: "center" }}>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
                  조건에 맞는 직업이 없습니다. 다른 검색어나 상해급수를 선택하거나 아래에서 직접 입력해 주세요.
                </Typography>
                <Button size="small" variant="outlined" onClick={() => setManualOpen(true)}>
                  직접 입력 열기
                </Button>
              </Box>
            ) : (
              <List disablePadding>
                {data.items.map((item) => {
                  const isCurrent = Boolean(selectedCode && item.job_code === selectedCode);
                  return (
                    <ListItemButton
                      key={item.job_code}
                      divider
                      selected={isCurrent}
                      onClick={() => onSelect(item)}
                      sx={{ py: 1.25 }}
                    >
                      <ListItemText
                        primary={
                          <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                            <Chip
                              size="small"
                              label={item.job_code}
                              variant="outlined"
                              sx={{ fontFamily: "monospace", fontWeight: 700, height: 22 }}
                            />
                            <Typography variant="subtitle2" fontWeight={800}>
                              {item.job_name}
                            </Typography>
                            {item.injury_grade && (
                              <Chip
                                size="small"
                                label={item.injury_grade}
                                color={getOccupationGradeColor(item.injury_grade)}
                                sx={{ height: 22, fontWeight: 700 }}
                              />
                            )}
                            {item.category_major && (
                              <Typography variant="caption" color="text.secondary">
                                {item.category_major}
                              </Typography>
                            )}
                            {isCurrent && <CheckCircleOutlineIcon color="primary" fontSize="small" />}
                          </Stack>
                        }
                        secondary={
                          item.description
                            ? `${item.description}${item.search_keyword ? ` (전산 검색어: "${item.search_keyword}")` : ""}`
                            : item.search_keyword
                              ? `전산 검색어: "${item.search_keyword}"`
                              : null
                        }
                      />
                    </ListItemButton>
                  );
                })}
              </List>
            )}
          </Box>

          <Divider />
          <Box>
            <Button size="small" onClick={() => setManualOpen((prev) => !prev)}>
              {manualOpen ? "직접 입력 접기 ▲" : "목록에 없는 직업 직접 입력 ▼"}
            </Button>
            <Collapse in={manualOpen}>
              <Stack spacing={1.5} sx={{ mt: 1.5, p: 2, borderRadius: 2, bgcolor: "#F8FAFC" }}>
                <Typography variant="caption" color="text.secondary">
                  전산에 특수 직업명을 직접 입력해야 할 경우 보험사 직업명과 정확한 직업 코드를 모두 입력하세요.
                </Typography>
                <Box
                  sx={{
                    display: "grid",
                    gridTemplateColumns: { xs: "1fr", sm: "4fr 3fr 3fr 2fr" },
                    gap: 1.5,
                    alignItems: "center",
                  }}
                >
                  <TextField data-guide-field="name"
                    fullWidth
                    size="small"
                    label="보험사 직업명 (필수)"
                    placeholder="예: 소프트웨어 개발자"
                    value={manualName}
                    onChange={(e) => setManualName(e.target.value)}
                    sx={{ bgcolor: "#fff" }}
                  />
                  <TextField data-guide-field="code"
                    fullWidth
                    size="small"
                    label="직업 코드 (필수)"
                    placeholder="예: C101"
                    value={manualCode}
                    onChange={(e) => setManualCode(e.target.value)}
                    sx={{ bgcolor: "#fff" }}
                  />
                  <TextField
                    fullWidth
                    size="small"
                    label="포털 검색어 (선택)"
                    placeholder="예: 개발자"
                    value={manualKeyword}
                    onChange={(e) => setManualKeyword(e.target.value)}
                    sx={{ bgcolor: "#fff" }}
                  />
                  <Button
                    fullWidth
                    variant="contained"
                    data-disabled-reason={!manualName.trim() ? '직업명을 입력해 주세요.' : '직업 코드를 입력해 주세요.'} data-focus-field={!manualName.trim()?'name':'code'}
                    disabled={!manualName.trim() || !manualCode.trim()}
                    onClick={handleManualApply}
                  >
                    적용
                  </Button>
                </Box>
              </Stack>
            </Collapse>
          </Box>
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>닫기</Button>
      </DialogActions>
    </Dialog>
  );
}
