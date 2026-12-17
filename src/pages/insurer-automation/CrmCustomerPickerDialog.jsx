/* eslint-disable react/prop-types */
import { useEffect, useRef, useState } from "react";
import SearchOutlinedIcon from "@mui/icons-material/SearchOutlined";
import {
  Alert,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  List,
  ListItem,
  ListItemText,
  Pagination,
  Stack,
  TextField,
  Typography,
  useMediaQuery,
} from "@mui/material";
import { crmError, crmGet } from "@/services/crm-service";
import { formatKoreanPhone } from "@/services/insurer-automation-service";

export default function CrmCustomerPickerDialog({ open, onClose, onSelect }) {
  const isMobile = useMediaQuery((theme) => theme.breakpoints.down("sm"));
  const [text, setText] = useState("");
  const [search, setSearch] = useState({ q: "", page: 1 });
  const [result, setResult] = useState({ items: [], total: 0 });
  const [loading, setLoading] = useState(true);
  const [selecting, setSelecting] = useState(false);
  const [error, setError] = useState("");
  const detailReqRef = useRef(null);

  useEffect(() => () => detailReqRef.current?.abort(), []);

  useEffect(() => {
    if (!open) return undefined;
    const controller = new AbortController();
    setLoading(true);
    setError("");
    crmGet(
      "/customers",
      { ...search, archived: false, page_size: 10 },
      { signal: controller.signal }
    )
      .then((data) => {
        if (!controller.signal.aborted) {
          setResult({ items: data?.items || [], total: Number(data?.total || 0) });
        }
      })
      .catch((err) => {
        if (!controller.signal.aborted) setError(crmError(err));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [open, search]);

  const handleSearch = () => {
    const query = text.trim();
    const q = /^[0-9\s()-]+$/.test(query) ? query.replace(/\D/g, "") : query;
    setSearch({ q, page: 1 });
  };

  const handlePick = async (customer) => {
    detailReqRef.current?.abort();
    const controller = new AbortController();
    detailReqRef.current = controller;
    setSelecting(true);
    setError("");
    try {
      const detail = await crmGet(
        `/customers/${customer.id}`,
        {},
        { signal: controller.signal }
      );
      if (!controller.signal.aborted) {
        onSelect(detail);
      }
    } catch (err) {
      if (!controller.signal.aborted) setError(crmError(err));
    } finally {
      if (!controller.signal.aborted) setSelecting(false);
    }
  };

  return (
    <Dialog open={open} fullWidth maxWidth="sm" fullScreen={isMobile} onClose={() => !selecting && onClose()}>
      <DialogTitle fontWeight={800}>등록된 내 고객 불러오기</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <Typography variant="body2" color="text.secondary">
            CRM에 등록된 고객의 이름·연락처·주소·직업을 자동으로 불러옵니다. 주민등록번호 뒷자리가 비어 있으면 직접 보완해 주세요.
          </Typography>
          <Stack direction="row" spacing={1}>
            <TextField
              autoFocus
              fullWidth
              size="small"
              label="고객 이름 또는 연락처 검색"
              value={text}
              disabled={selecting}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleSearch();
                }
              }}
            />
            <Button
              variant="contained"
              onClick={handleSearch}
              aria-busy={Boolean(selecting)} disabled={selecting}
              startIcon={<SearchOutlinedIcon />}
              sx={{ whiteSpace: "nowrap" }}
            >
              검색
            </Button>
          </Stack>

          {error && (
            <Alert severity="error">
              {error}
            </Alert>
          )}

          {loading ? (
            <Stack alignItems="center" sx={{ py: 3 }}>
              <CircularProgress size={26} />
            </Stack>
          ) : (
            <>
              {result.items.length === 0 ? (
                <Typography color="text.secondary" sx={{ py: 2, textAlign: "center" }}>
                  검색된 등록 고객이 없습니다.
                </Typography>
              ) : (
                <List disablePadding>
                  {result.items.map((customer) => {
                    const phoneText = formatKoreanPhone(customer.phone) || "연락처 미등록";
                    const birthText = customer.resident_number || customer.birth_display || "";
                    const addrText = customer.location?.address || customer.region || "";
                    const meta = [phoneText, birthText, customer.occupation, addrText]
                      .filter(Boolean)
                      .join(" · ");

                    return (
                      <ListItem
                        key={customer.id}
                        divider
                        disableGutters
                        secondaryAction={
                          <Button
                            size="small"
                            variant="outlined"
                            aria-busy={Boolean(selecting)} disabled={selecting}
                            onClick={() => handlePick(customer)}
                          >
                            불러오기
                          </Button>
                        }
                      >
                        <ListItemText
                          sx={{ pr: 2 }}
                          primary={
                            <Typography variant="subtitle2" fontWeight={700}>
                              {customer.name}
                            </Typography>
                          }
                          secondary={meta}
                        />
                      </ListItem>
                    );
                  })}
                </List>
              )}

              {result.total > 10 && (
                <Stack alignItems="center" sx={{ pt: 1 }}>
                  <Pagination data-disabled-reason={selecting ? "처리가 끝난 후 페이지를 이동할 수 있습니다." : undefined}
                    size="small"
                    count={Math.ceil(result.total / 10)}
                    page={search.page}
                    disabled={selecting}
                    onChange={(_e, page) => setSearch((prev) => ({ ...prev, page }))}
                  />
                </Stack>
              )}
            </>
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} aria-busy={Boolean(selecting)} disabled={selecting}>
          닫기
        </Button>
      </DialogActions>
    </Dialog>
  );
}
