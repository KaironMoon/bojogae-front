/* eslint-disable react/prop-types */
import { useEffect, useRef, useState } from 'react';
import CloseIcon from '@mui/icons-material/Close';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import LocationOnOutlinedIcon from '@mui/icons-material/LocationOnOutlined';
import PersonOutlineIcon from '@mui/icons-material/PersonOutline';
import PhoneOutlinedIcon from '@mui/icons-material/PhoneOutlined';
import SearchOutlinedIcon from '@mui/icons-material/SearchOutlined';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  List,
  ListItem,
  Pagination,
  Stack,
  Typography,
  useMediaQuery,
} from '@mui/material';
import { crmError, crmGet } from '@/services/crm-service';
import { formatClaimInput } from '@/services/claim-validation';

function resolveCustomerAddress(customer) {
  const base = String(
    customer?.location?.address || customer?.address || customer?.region || '',
  ).trim();
  const detail = String(customer?.address_detail || '').trim();
  if (base && detail) {
    return base.includes(detail) ? base : `${base} ${detail}`;
  }
  return base || detail || '';
}

function formatCustomerBirth(customer) {
  return String(customer?.birth_display || customer?.birth_date || '').trim();
}

export default function ClaimCustomerDialog({ label, onClose, onSelect }) {
  const isMobile = useMediaQuery((theme) => theme.breakpoints.down('sm'));
  const [text, setText] = useState('');
  const [search, setSearch] = useState({ q: '', page: 1 });
  const [result, setResult] = useState({ items: [], total: 0 });
  const [loading, setLoading] = useState(true);
  const [selectingId, setSelectingId] = useState(null);
  const [error, setError] = useState('');
  const detailRequest = useRef(null);
  const selecting = selectingId !== null;

  useEffect(() => () => detailRequest.current?.abort(), []);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    crmGet('/customers', { ...search, archived: false, page_size: 10 }, { signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) {
          setResult({ items: data?.items || [], total: Number(data?.total || 0) });
        }
      })
      .catch((e) => {
        if (!controller.signal.aborted) setError(crmError(e));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [search]);

  function find() {
    const query = text.trim();
    const q = /^[0-9\s()-]+$/.test(query) ? query.replace(/\D/g, '') : query;
    setLoading(true);
    setSearch({ q, page: 1 });
  }

  function resetSearch() {
    setText('');
    setLoading(true);
    setSearch({ q: '', page: 1 });
  }

  async function select(customer) {
    detailRequest.current?.abort();
    const controller = new AbortController();
    detailRequest.current = controller;
    setSelectingId(customer.id);
    setError('');
    try {
      const details = await crmGet(
        `/customers/${customer.id}/contract-party`,
        {},
        { signal: controller.signal },
      );
      if (!controller.signal.aborted) {
        onSelect({
          ...details,
          address: resolveCustomerAddress(details) || resolveCustomerAddress(customer),
          occupation: String(details?.occupation || customer?.occupation || '').trim(),
        });
      }
    } catch (e) {
      if (!controller.signal.aborted) setError(crmError(e));
    } finally {
      if (!controller.signal.aborted) setSelectingId(null);
    }
  }

  return (
    <Dialog
      slotProps={{
        paper: {
          className: 'claim-design claim-dialog',
          sx: { overflow: 'hidden', borderRadius: isMobile ? 0 : '24px' },
        },
      }}
      open
      fullWidth
      fullScreen={isMobile}
      maxWidth="sm"
      onClose={selecting ? undefined : onClose}
      aria-labelledby="claim-customer-title"
    >
      <DialogTitle
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 2,
          px: { xs: 2.5, sm: 3 },
          py: 2.25,
        }}
      >
        <Box sx={{ minWidth: 0 }}>
          <Stack
            id="claim-customer-title"
            direction="row"
            alignItems="center"
            spacing={1}
            flexWrap="wrap"
            useFlexGap
          >
            <Box
              component="span"
              sx={{
                display: 'inline-flex',
                alignItems: 'center',
                px: 1.1,
                py: 0.3,
                borderRadius: '9999px',
                bgcolor: 'rgba(3, 199, 90, 0.18)',
                border: '1px solid rgba(52, 211, 153, 0.45)',
                color: '#6ee7b7',
                fontSize: 11,
                fontWeight: 800,
                lineHeight: 1.2,
              }}
            >
              {label}
            </Box>
            <Typography
              component="span"
              sx={{ fontSize: 17, fontWeight: 900, color: '#ffffff', lineHeight: 1.3 }}
            >
              내 고객 불러오기
            </Typography>
          </Stack>
          <Typography sx={{ fontSize: 12, fontWeight: 500, color: '#cbd5e1', mt: 0.6 }}>
            이름·연락처로 검색하면 주소와 기본정보가 자동 입력됩니다.
          </Typography>
        </Box>
        <IconButton
          aria-label="모달 닫기"
          onClick={onClose}
          disabled={selecting}
          size="small"
          sx={{
            color: '#cbd5e1',
            bgcolor: 'rgba(255, 255, 255, 0.08)',
            flexShrink: 0,
            '&:hover': { bgcolor: 'rgba(255, 255, 255, 0.16)', color: '#ffffff' },
          }}
        >
          <CloseIcon fontSize="small" />
        </IconButton>
      </DialogTitle>

      <DialogContent sx={{ px: { xs: 2.5, sm: 3 }, py: 2.5 }}>
        <Stack spacing={2}>
          <Box
            sx={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: 1,
              px: 1.75,
              py: 1.25,
              borderRadius: '12px',
              bgcolor: '#f8fafc',
              border: '1px solid #e6eaee',
            }}
          >
            <InfoOutlinedIcon sx={{ fontSize: 16, color: '#00b04e', mt: '2px', flexShrink: 0 }} />
            <Typography sx={{ fontSize: 12, fontWeight: 600, color: '#4e5968', lineHeight: 1.5 }}>
              이름·연락처로 검색해 주세요. 주민등록번호 나머지 자리와 서명은 직접 입력해야 합니다.
            </Typography>
          </Box>

          <Box>
            <Box
              component="label"
              htmlFor="claim-customer-search"
              sx={{
                position: 'absolute',
                width: '1px',
                height: '1px',
                p: 0,
                m: '-1px',
                overflow: 'hidden',
                clip: 'rect(0, 0, 0, 0)',
                whiteSpace: 'nowrap',
                border: 0,
              }}
            >
              고객 이름·연락처
            </Box>
            <Box sx={{ display: 'flex', gap: 1, alignItems: 'stretch' }}>
              <Box
                sx={{
                  flex: 1,
                  minWidth: 0,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 1,
                  height: 44,
                  px: 1.5,
                  borderRadius: '12px',
                  border: '1.5px solid #d1d6db',
                  bgcolor: '#ffffff',
                  transition: 'border-color 0.15s, box-shadow 0.15s',
                  '&:focus-within': {
                    borderColor: '#03c75a',
                    boxShadow: '0 0 0 3px #d1fae5',
                  },
                }}
              >
                <SearchOutlinedIcon sx={{ fontSize: 18, color: '#8b95a1', flexShrink: 0 }} />
                <Box
                  component="input"
                  id="claim-customer-search"
                  type="text"
                  autoFocus
                  maxLength={200}
                  value={text}
                  disabled={selecting}
                  placeholder="고객 이름 또는 연락처 입력"
                  onChange={(e) => setText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      find();
                    }
                  }}
                  sx={{
                    flex: 1,
                    minWidth: 0,
                    width: '100%',
                    height: '100%',
                    border: 0,
                    outline: 'none',
                    bgcolor: 'transparent',
                    fontSize: 13.5,
                    fontWeight: 600,
                    color: '#121314',
                    '&::placeholder': { color: '#8b95a1', fontWeight: 500 },
                  }}
                />
                {text && !selecting && (
                  <IconButton
                    aria-label="검색어 지우기"
                    size="small"
                    onClick={() => {
                      setText('');
                      if (search.q) {
                        setLoading(true);
                        setSearch({ q: '', page: 1 });
                      }
                    }}
                    sx={{ p: 0.4, color: '#8b95a1', '&:hover': { color: '#121314' } }}
                  >
                    <CloseIcon sx={{ fontSize: 16 }} />
                  </IconButton>
                )}
              </Box>
              <Button
                variant="contained"
                onClick={find}
                aria-busy={Boolean(selecting)}
                disabled={selecting}
                sx={{
                  '&&': {
                    height: 44,
                    px: 2.5,
                    borderRadius: '12px',
                    bgcolor: '#03c75a',
                    color: '#ffffff',
                    fontSize: 13,
                    fontWeight: 800,
                    whiteSpace: 'nowrap',
                    flexShrink: 0,
                    boxShadow: 'none',
                  },
                  '&&:hover': { bgcolor: '#00b04e', boxShadow: 'none' },
                }}
              >
                검색
              </Button>
            </Box>
          </Box>

          {error && (
            <Alert
              severity="error"
              action={
                <Button
                  variant="outlined"
                  color="error"
                  size="small"
                  aria-busy={Boolean(selecting)}
                  disabled={selecting}
                  onClick={() => {
                    setLoading(true);
                    setSearch((previous) => ({ ...previous }));
                  }}
                  sx={{ '&&': { whiteSpace: 'nowrap', minHeight: 30, px: 1.25 } }}
                >
                  목록 다시 불러오기
                </Button>
              }
            >
              {error}
            </Alert>
          )}

          {loading ? (
            <Stack alignItems="center" justifyContent="center" spacing={1.25} sx={{ py: 6 }}>
              <CircularProgress size={28} sx={{ color: '#03c75a' }} aria-label="내 고객 검색 중" />
              <Typography sx={{ fontSize: 12.5, fontWeight: 600, color: '#4e5968' }}>
                고객 목록을 불러오는 중입니다...
              </Typography>
            </Stack>
          ) : (
            !error && (
              <>
                {!result.items.length ? (
                  <Box
                    sx={{
                      py: 5,
                      px: 2.5,
                      textAlign: 'center',
                      borderRadius: '16px',
                      bgcolor: '#f8fafc',
                      border: '1px dashed #cbd5e1',
                    }}
                  >
                    <Box
                      sx={{
                        width: 44,
                        height: 44,
                        mx: 'auto',
                        mb: 1.25,
                        borderRadius: '9999px',
                        bgcolor: '#ffffff',
                        border: '1px solid #e2e8f0',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: '#94a3b8',
                      }}
                    >
                      <PersonOutlineIcon sx={{ fontSize: 22 }} />
                    </Box>
                    <Typography sx={{ fontSize: 13.5, fontWeight: 800, color: '#121314' }}>
                      검색된 고객이 없습니다.
                    </Typography>
                    <Typography sx={{ fontSize: 12, fontWeight: 500, color: '#8b95a1', mt: 0.5 }}>
                      다른 이름이나 연락처 뒷자리로 다시 검색해 보세요.
                    </Typography>
                  </Box>
                ) : (
                  <Stack spacing={1.25}>
                    <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={1}>
                      <Typography sx={{ fontSize: 12, fontWeight: 700, color: '#4e5968' }}>
                        {search.q ? `'${search.q}' 검색 결과 ${result.total}명` : `총 ${result.total}명`}
                      </Typography>
                      {search.q && (
                        <Button
                          size="small"
                          disabled={selecting}
                          onClick={resetSearch}
                          sx={{
                            '&&': {
                              minHeight: 26,
                              px: 1,
                              fontSize: 11.5,
                              fontWeight: 700,
                              color: '#00883e',
                            },
                            '&&:hover': { bgcolor: '#ecfdf5' },
                          }}
                        >
                          전체 보기
                        </Button>
                      )}
                    </Stack>

                    <List
                      disablePadding
                      aria-label="내 고객 검색 결과"
                      sx={{
                        maxHeight: { xs: 'none', sm: 360 },
                        overflowY: 'auto',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 1,
                        pr: { sm: 0.5 },
                      }}
                    >
                      {result.items.map((customer) => {
                        const addressText = resolveCustomerAddress(customer);
                        const birthText = formatCustomerBirth(customer);
                        const occupationText = String(customer?.occupation || '').trim();
                        const aliasText = String(customer?.alias || '').trim();
                        const showAlias = aliasText && aliasText !== String(customer?.name || '').trim();
                        const phoneText = formatClaimInput('insured_phone', customer.phone);
                        const initial = (String(customer?.name || '?').trim() || '?').slice(0, 1);

                        return (
                          <ListItem
                            key={customer.id}
                            disableGutters
                            sx={{
                              p: 1.75,
                              borderRadius: '14px',
                              border: '1px solid #e6eaee',
                              bgcolor: '#ffffff',
                              display: 'flex',
                              alignItems: { xs: 'flex-start', sm: 'center' },
                              justifyContent: 'space-between',
                              gap: 1.5,
                              transition: 'border-color 0.15s, background-color 0.15s, box-shadow 0.15s',
                              '&:hover': {
                                borderColor: '#03c75a',
                                bgcolor: '#f8fffb',
                                boxShadow: '0 2px 10px rgba(3, 199, 90, 0.08)',
                              },
                            }}
                          >
                            <Box
                              sx={{
                                display: 'flex',
                                alignItems: 'flex-start',
                                gap: 1.5,
                                minWidth: 0,
                                flex: 1,
                              }}
                            >
                              <Box
                                sx={{
                                  width: 38,
                                  height: 38,
                                  borderRadius: '9999px',
                                  bgcolor: '#ecfdf5',
                                  color: '#00913f',
                                  border: '1px solid #a7f3d0',
                                  fontWeight: 900,
                                  fontSize: 14,
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  flexShrink: 0,
                                }}
                              >
                                {initial}
                              </Box>

                              <Box
                                sx={{
                                  minWidth: 0,
                                  flex: 1,
                                  display: 'flex',
                                  flexDirection: 'column',
                                  gap: 0.5,
                                }}
                              >
                                <Box
                                  sx={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    flexWrap: 'wrap',
                                    gap: 0.75,
                                  }}
                                >
                                  <Typography
                                    sx={{
                                      fontSize: 14,
                                      fontWeight: 800,
                                      color: '#121314',
                                      overflowWrap: 'anywhere',
                                      lineHeight: 1.3,
                                    }}
                                  >
                                    {customer.name}
                                  </Typography>
                                  {showAlias && (
                                    <Box
                                      component="span"
                                      sx={{
                                        bgcolor: '#f1f5f9',
                                        color: '#475569',
                                        px: 0.85,
                                        py: 0.15,
                                        borderRadius: '6px',
                                        fontSize: 11,
                                        fontWeight: 700,
                                        lineHeight: 1.4,
                                      }}
                                    >
                                      {aliasText}
                                    </Box>
                                  )}
                                  {birthText && (
                                    <Box
                                      component="span"
                                      sx={{
                                        bgcolor: '#f8fafc',
                                        border: '1px solid #e2e8f0',
                                        color: '#4e5968',
                                        px: 0.85,
                                        py: 0.15,
                                        borderRadius: '6px',
                                        fontSize: 11,
                                        fontWeight: 700,
                                        lineHeight: 1.4,
                                      }}
                                    >
                                      {birthText}
                                    </Box>
                                  )}
                                  {occupationText && (
                                    <Box
                                      component="span"
                                      sx={{
                                        bgcolor: '#f5f3ff',
                                        color: '#5b21b6',
                                        px: 0.85,
                                        py: 0.15,
                                        borderRadius: '6px',
                                        fontSize: 11,
                                        fontWeight: 700,
                                        lineHeight: 1.4,
                                      }}
                                    >
                                      {occupationText}
                                    </Box>
                                  )}
                                </Box>

                                <Box
                                  sx={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: 0.6,
                                    fontSize: 12.5,
                                    fontWeight: 600,
                                    color: phoneText ? '#334155' : '#94a3b8',
                                  }}
                                >
                                  <PhoneOutlinedIcon sx={{ fontSize: 14, flexShrink: 0 }} />
                                  <Box component="span">{phoneText || '연락처 미등록'}</Box>
                                </Box>

                                <Box
                                  sx={{
                                    display: 'flex',
                                    alignItems: 'flex-start',
                                    gap: 0.6,
                                    fontSize: 12,
                                    fontWeight: 500,
                                    color: addressText ? '#4e5968' : '#94a3b8',
                                  }}
                                >
                                  <LocationOnOutlinedIcon
                                    sx={{
                                      fontSize: 14,
                                      mt: '2px',
                                      flexShrink: 0,
                                      color: addressText ? '#00b04e' : '#cbd5e1',
                                    }}
                                  />
                                  <Box component="span" sx={{ overflowWrap: 'anywhere', lineHeight: 1.4 }}>
                                    {addressText || '주소 미등록'}
                                  </Box>
                                </Box>
                              </Box>
                            </Box>

                            <Button
                              variant="contained"
                              size="small"
                              aria-busy={Boolean(selecting)}
                              disabled={selecting}
                              onClick={() => select(customer)}
                              aria-label={`${customer.name} 고객 불러오기`}
                              sx={{
                                '&&': {
                                  flexShrink: 0,
                                  minWidth: 74,
                                  height: 34,
                                  px: 1.75,
                                  borderRadius: '10px',
                                  bgcolor: '#ecfdf5',
                                  color: '#00883e',
                                  border: '1px solid #a7f3d0',
                                  fontSize: 12,
                                  fontWeight: 800,
                                  boxShadow: 'none',
                                  whiteSpace: 'nowrap',
                                },
                                '&&:hover': {
                                  bgcolor: '#03c75a',
                                  color: '#ffffff',
                                  borderColor: '#03c75a',
                                  boxShadow: 'none',
                                },
                              }}
                            >
                              {selectingId === customer.id ? (
                                <CircularProgress size={14} color="inherit" />
                              ) : (
                                '불러오기'
                              )}
                            </Button>
                          </ListItem>
                        );
                      })}
                    </List>
                  </Stack>
                )}

                {result.total > 10 && (
                  <Box sx={{ display: 'flex', justifyContent: 'center', pt: 0.5 }}>
                    <Pagination
                      data-disabled-reason={
                        selecting ? '처리가 끝난 후 페이지를 이동할 수 있습니다.' : undefined
                      }
                      count={Math.ceil(result.total / 10)}
                      page={search.page}
                      disabled={selecting}
                      size="small"
                      onChange={(_, page) => {
                        setLoading(true);
                        setSearch((previous) => ({ ...previous, page }));
                      }}
                      sx={{
                        '& .Mui-selected': {
                          bgcolor: '#03c75a !important',
                          color: '#ffffff',
                        },
                      }}
                    />
                  </Box>
                )}
              </>
            )
          )}
        </Stack>
      </DialogContent>

      <DialogActions
        sx={{
          justifyContent: 'space-between',
          alignItems: 'center',
          px: { xs: 2.5, sm: 3 },
          py: 1.75,
        }}
      >
        {selecting ? (
          <Stack direction="row" alignItems="center" spacing={1} role="status">
            <CircularProgress size={14} sx={{ color: '#03c75a' }} />
            <Typography sx={{ fontSize: 12, fontWeight: 700, color: '#00883e' }}>
              고객 정보를 불러오는 중입니다.
            </Typography>
          </Stack>
        ) : (
          <Box />
        )}
        <Button
          variant="outlined"
          onClick={onClose}
          disabled={selecting}
          sx={{
            '&&': {
              px: 2.5,
              height: 38,
              borderRadius: '10px',
              border: '1px solid #d1d6db',
              color: '#4e5968',
              fontWeight: 800,
            },
            '&&:hover': {
              bgcolor: '#f4f6f8',
              borderColor: '#94a3b8',
            },
          }}
        >
          닫기
        </Button>
      </DialogActions>
    </Dialog>
  );
}

