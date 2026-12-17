import { isAndroidWebView } from "@/utils/android-webview";
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  InputAdornment,
  MenuItem,
  Paper,
  Stack,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Tabs,
  TextField,
  Typography,
  useMediaQuery,
} from "@mui/material";
import { useTheme } from "@mui/material/styles";
import AddRoundedIcon from "@mui/icons-material/AddRounded";
import ArrowBackRoundedIcon from "@mui/icons-material/ArrowBackRounded";
import GroupOutlinedIcon from "@mui/icons-material/GroupOutlined";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import { useCallback, useEffect, useState } from "react";
import { Link, Navigate, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useAuth } from "@/auth/AuthContext";
import SignupProfileFields from "@/components/signup/SignupProfileFields";
import GroupApplicationsPanel from "./GroupApplicationsPanel";
import PointBalanceDetails from "@/pages/components/PointBalanceDetails";
import {
  openGroup,
  addMember,
  bulkPoints,
  closeGroup,
  createGroup,
  decidePurchase,
  deleteMember,
  directPurchase,
  editMember,
  getGroup,
  groupErrorMessage,
  listGroups,
  requestPurchase,
  resetMemberPassword,
  setMonthlyPoints,
  setMaxMembers,
  setMemberStatus,
} from "@/services/group-service";
import {
  AdminEmptyState,
  AdminFilterBar,
  AdminPageContainer,
  AdminPageHeader,
  AdminStatCard,
  AdminStatGrid,
  AdminTableCard,
} from "@/pages/admin/components/AdminPageShell";

const time = (value) => new Date(value).toLocaleString("ko-KR");
const purchaseStatus = { PENDING: "결제 확인 대기", APPROVED: "지급 완료", REJECTED: "거절" };
const emptyMember = { employee_number: "", display_name: "", email: "" };
const optionalFields = (data) => ({ ...data, display_name: data.display_name?.trim() || null, email: data.email?.trim() || null });
const toMaxMembers = (value) => (value === "" || value === null || value === undefined ? null : Number(value));

export default function GroupsPage() {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("sm"));
  const { user, loading } = useAuth();
  const admin = user?.role === "ADMIN";
  const [listRevision, setListRevision] = useState(0);
  const [groups, setGroups] = useState([]);
  const [listLoading, setListLoading] = useState(true);
  const [query, setQuery] = useState("");
  const navigate = useNavigate();
  const { groupId: routeGroupId } = useParams();
  const [searchParams] = useSearchParams();
  const highlightedPurchase = searchParams.get("purchaseId");
  const groupId = routeGroupId && /^[1-9]\d*$/.test(routeGroupId) ? Number(routeGroupId) : "";
  const listPath = admin ? "/admin/groups" : "/group";
  const allowedGroup = admin || groupId === user?.group_id;
  const [detail, setDetail] = useState(null);
  const [detailTab, setDetailTab] = useState(() => (highlightedPurchase ? "purchases" : "members"));
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [modal, setModal] = useState(null);
  const [groupCheckStatus, setGroupCheckStatus] = useState("idle");
  const [form, setForm] = useState({});
  const [requestKey, setRequestKey] = useState("");
  const [selectedIds, setSelectedIds] = useState([]);
  const canManage = admin || user?.group_role === "LEADER";

  const refresh = useCallback(async () => {
    if (!groupId) { setDetail(null); return; }
    const data = await getGroup(groupId);
    setDetail(data);
  }, [groupId]);

  useEffect(() => {
    let active = true;
    setDetail(null);
    setSelectedIds([]);
    setError("");
    setNotice("");
    setModal(null);
    if (groupId && canManage && allowedGroup) {
      getGroup(groupId)
        .then((data) => { if (active) setDetail(data); })
        .catch((e) => { if (active) setError(groupErrorMessage(e)); });
    }
    return () => { active = false; };
  }, [groupId, canManage, allowedGroup, user?.id]);

  useEffect(() => {
    if (!admin || groupId) return;
    let active = true;
    setGroups([]);
    setListLoading(true);
    const timer = setTimeout(() => listGroups(query)
      .then((rows) => { if (active) setGroups(rows); })
      .catch((e) => { if (active) setError(groupErrorMessage(e)); })
      .finally(() => { if (active) setListLoading(false); }), 300);
    return () => { active = false; clearTimeout(timer); };
  }, [admin, query, groupId, listRevision]);

  useEffect(() => {
    if (highlightedPurchase) setDetailTab("purchases");
  }, [highlightedPurchase]);

  useEffect(() => {
    if (!detail || !/^[1-9]\d*$/.test(highlightedPurchase || "") || detailTab !== "purchases") return;
    document.getElementById(`purchase-${highlightedPurchase}`)?.scrollIntoView({ block: "center" });
  }, [detail, detailTab, highlightedPurchase]);

  if (loading) return <Typography sx={{ p: 4 }}>불러오는 중…</Typography>;
  if (!canManage) return <Navigate to="/home" replace />;
  if (!admin && !routeGroupId && user?.group_id) return <Navigate to={`/group/${user.group_id}`} replace />;
  if (routeGroupId && (!groupId || !allowedGroup)) return <Navigate to={listPath} replace />;

  const open = (type, item = null) => {
    setError("");
    setNotice("");
    setGroupCheckStatus("idle");
    setRequestKey(crypto.randomUUID());
    setModal({ type, item, member_ids: [...selectedIds] });
    setForm(type === "create" ? { ...emptyMember, affiliation: "", branch_name: "", phone: "", monthly_basic_points: "", max_members: "", activate_immediately: false, payment_reference: "" }
      : type === "open" ? { payment_reference: "", note: "" }
      : type === "monthly" ? { monthly_basic_points: detail.group.monthly_basic_points }
      : type === "members-limit" ? { max_members: detail.group.max_members ?? "" }
      : type === "add" ? { ...emptyMember }
      : type === "edit" ? { employee_number: item.employee_number || "", display_name: item.display_name || "", email: item.email || "" }
      : ["give", "reclaim"].includes(type) ? { amount: "" }
      : type === "direct" ? { amount: "", payment_reference: "" }
      : type === "purchase" ? { amount: "" }
      : type === "decision" ? { action: "APPROVE", payment_reference: "" } : {});
  };

  const run = async (operation, success) => {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await operation();
      if (result !== false) setNotice(success);
    } catch (e) {
      setError(groupErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const submit = async (event) => {
    event.preventDefault();
    await run(async () => {
      const { type, item } = modal;
      if (type === "create") {
        const saved = await createGroup({ ...optionalFields(form), monthly_basic_points: Number(form.monthly_basic_points), max_members: toMaxMembers(form.max_members) });
        setModal(null);
        navigate(`${listPath}/${saved.group.id}`);
      } else if (type === "open") {
        await openGroup(groupId, form);
        setModal(null);
      } else if (type === "close") {
        await closeGroup(groupId, form);
        setSelectedIds([]);
      } else if (type === "add") await addMember(groupId, optionalFields(form));
      else if (type === "monthly") await setMonthlyPoints(groupId, Number(form.monthly_basic_points));
      else if (type === "members-limit") await setMaxMembers(groupId, toMaxMembers(form.max_members));
      else if (type === "edit") await editMember(groupId, item.id, optionalFields(form));
      else if (type === "reset") await resetMemberPassword(groupId, item.id);
      else if (type === "status") await setMemberStatus(groupId, item.id, item.status !== "ACTIVE");
      else if (type === "delete") await deleteMember(groupId, item.id);
      else if (["give", "reclaim"].includes(type)) {
        const result = await bulkPoints(groupId, { member_ids: modal.member_ids, action: type === "give" ? "DISTRIBUTE" : "RECLAIM", amount: Number(form.amount), idempotency_key: requestKey });
        setSelectedIds([]);
        setForm({});
        setModal(null);
        setNotice(`${result.results.length}명 ${type === "give" ? "지급" : "회수"} · 합계 ${result.total_amount}꼬막 처리했습니다.`);
        await refresh();
        return false;
      } else if (type === "direct") await directPurchase(groupId, { amount: Number(form.amount), payment_reference: form.payment_reference.trim(), idempotency_key: requestKey });
      else if (type === "purchase") await requestPurchase(groupId, { amount: Number(form.amount), idempotency_key: requestKey });
      else if (type === "decision") await decidePurchase(groupId, item.id, { ...form, payment_reference: form.action === "APPROVE" ? form.payment_reference : null });
      setModal(null);
      if (type !== "create") await refresh();
    }, modal.type === "close" ? "단체 이용을 종료했습니다." : "처리했습니다.");
  };

  const field = (key, label, props = {}) => (
    <TextField
      key={key}
      size="small"
      label={label}
      value={form[key] ?? ""}
      onChange={(e) => setForm((prev) => ({ ...prev, [key]: e.target.value }))}
      fullWidth
      {...props}
    />
  );

  const selectableMembers = detail?.members.filter((item) => item.group_role === "MEMBER") || [];
  const activeMemberCount = detail?.members.filter((item) => item.status === "ACTIVE").length || 0;
  const memberLimitReached = Boolean(detail?.group.max_members) && activeMemberCount >= detail.group.max_members;
  const selectedMembers = selectableMembers.filter((item) => selectedIds.includes(item.id));
  const allSelected = selectableMembers.length > 0 && selectedMembers.length === selectableMembers.length;
  const leader = detail?.members.find((item) => item.group_role === "LEADER");
  const closed = detail?.group.onboarding_status === "CLOSED";
  const pendingPurchases = detail?.purchases.some((item) => item.status === "PENDING");
  const pendingPurchaseCount = (detail?.purchases || []).filter((item) => item.status === "PENDING").length;

  return (
    <AdminPageContainer maxWidth={1440}>
      <AdminPageHeader
        icon={GroupOutlinedIcon}
        badge={detail ? (closed ? "이용 종료" : detail.group.onboarding_status === "PENDING" ? "개통 대기" : "운영 중") : undefined}
        title={groupId ? (detail?.group.name || (error ? "조직 조회 오류" : "조직 상세")) : "조직 관리"}
        description={groupId ? "구성원 등록·꼬막 배분 및 추가 구매 내역을 관리합니다." : "단체 가입 신청을 검토·개통하고 조직별 이용 현황을 관리합니다."}
        actions={(
          <>
            {groupId && admin && (
              <Button component={Link} to={listPath} size="small" variant="outlined" startIcon={<ArrowBackRoundedIcon />} aria-busy={busy} disabled={busy}>
                조직 목록
              </Button>
            )}
            {groupId && admin && detail?.group.onboarding_status === "ACTIVE" && (
              <Button size="small" color="error" variant="outlined" aria-busy={Boolean(busy)} data-disabled-reason="진행 중인 구매가 있습니다." disabled={busy || pendingPurchases} onClick={() => open("close")}>
                단체 이용 종료
              </Button>
            )}
            {admin && (
              <Button variant="contained" size="small" startIcon={<AddRoundedIcon />} aria-busy={busy} disabled={busy} onClick={() => open("create")}>
                조직·리더 등록
              </Button>
            )}
          </>
        )}
      />

      {!modal && error && <Alert severity="error" sx={{ mb: 2, borderRadius: 2.5 }}>{error}</Alert>}
      {notice && <Alert severity="success" onClose={() => setNotice("")} sx={{ mb: 2, borderRadius: 2.5 }}>{notice}</Alert>}

      {admin && !groupId && (
        <Stack spacing={2.5}>
          <GroupApplicationsPanel onOpened={() => setListRevision((value) => value + 1)} />

          <AdminFilterBar sx={{ mb: 0 }}>
            <Stack direction={{ xs: "column", sm: "row" }} justifyContent="space-between" alignItems={{ xs: "stretch", sm: "center" }} gap={1.5}>
              <TextField
                size="small"
                label="조직명 검색"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                InputProps={{ startAdornment: <InputAdornment position="start"><SearchRoundedIcon fontSize="small" /></InputAdornment> }}
                sx={{ maxWidth: { sm: 420 }, width: "100%" }}
              />
              <Typography variant="body2" color="text.secondary" fontWeight={700}>
                총 {groups.length}개 조직
              </Typography>
            </Stack>
          </AdminFilterBar>

          {!groups.length ? (
            <AdminEmptyState
              icon={GroupOutlinedIcon}
              title={listLoading ? "조직 목록을 불러오는 중…" : error ? "조직 목록을 불러오지 못했습니다." : query ? "검색 결과가 없습니다." : "등록된 조직이 없습니다."}
            />
          ) : (
            <AdminTableCard>
              <Table aria-label="조직 목록">
                <TableHead>
                  <TableRow>
                    <TableCell>조직명</TableCell>
                    <TableCell>상태</TableCell>
                    <TableCell align="right">관리</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {groups.map((group) => (
                    <TableRow key={group.id} hover onClick={() => navigate(`${listPath}/${group.id}`)} sx={{ cursor: "pointer" }}>
                      <TableCell>
                        <Button component={Link} to={`${listPath}/${group.id}`} onClick={(event) => event.stopPropagation()} sx={{ textAlign: "left", justifyContent: "flex-start", fontWeight: 800 }}>
                          {group.name}
                        </Button>
                      </TableCell>
                      <TableCell>
                        {group.onboarding_status === "PENDING" ? (
                          <Chip label="개통 대기 · 관리자 생성" size="small" color="warning" />
                        ) : group.onboarding_status === "CLOSED" ? (
                          <Chip label="이용 종료" size="small" />
                        ) : (
                          <Chip label="활성 운영 중" size="small" color="success" />
                        )}
                      </TableCell>
                      <TableCell align="right">
                        <Button size="small" variant="outlined" component={Link} to={`${listPath}/${group.id}`} onClick={(event) => event.stopPropagation()}>
                          관리하기
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </AdminTableCard>
          )}
        </Stack>
      )}

      {detail && (
        <Stack spacing={2.5}>
          {detail.group.onboarding_status === "PENDING" && (
            <Alert severity="info" action={admin && <Button variant="contained" size="small" onClick={() => open("open")}>결제 확인·개통</Button>}>
              관리자가 생성한 조직입니다. 결제 확인과 개통 전에는 로그인·구성원 등록·꼬막 지급이 제한됩니다.
            </Alert>
          )}
          {admin && !closed && pendingPurchases && (
            <Alert severity="info">단체를 종료하려면 대기 중인 꼬막 구매 요청을 먼저 처리해 주세요.</Alert>
          )}
          {closed && (
            <Alert severity="info">
              단체 이용이 종료되었습니다. 기존 내역을 조회할 수 있습니다.
              {detail.group.closure && (
                <Typography variant="body2" sx={{ mt: 0.5, overflowWrap: "anywhere" }}>
                  {time(detail.group.closure.created_at)} · 관리자 #{detail.group.closure.actor_id} · {detail.group.closure.note}
                </Typography>
              )}
            </Alert>
          )}

          {(detail.group.affiliation || detail.group.contact_name || detail.group.opening_payment_reference) && (
            <Paper variant="outlined" sx={{ p: 1.75, borderRadius: 3, bgcolor: "#FFFFFF" }}>
              <Stack direction={{ xs: "column", md: "row" }} justifyContent="space-between" gap={1}>
                <Typography variant="body2">
                  <strong>소속/담당:</strong> GA {detail.group.affiliation || "—"} · 지점 {detail.group.branch_name || "—"} · 담당자 {detail.group.contact_name || "—"} · 전화 {detail.group.contact_phone || "—"}
                </Typography>
                {detail.group.opening_payment_reference && (
                  <Typography variant="body2" color="text.secondary">
                    개통 결제 확인 번호: {detail.group.opening_payment_reference}
                  </Typography>
                )}
              </Stack>
            </Paper>
          )}

          <AdminStatGrid>
            <AdminStatCard
              label="활성 구성원"
              value={detail.group.max_members ? `${activeMemberCount}/${detail.group.max_members}명` : `${activeMemberCount}명`}
              subtext={detail.group.max_members ? "인원 제한 설정됨" : "인원 제한 없음"}
              color="#059669"
              bg="#ECFDF5"
            />
            <AdminStatCard
              label="월 기본 지급 꼬막"
              value={closed ? "종료" : `${(detail.group.monthly_basic_points ?? 0).toLocaleString()}꼬막`}
              subtext="1인당 매월 지급"
              color="#2563EB"
              bg="#EFF6FF"
            />
            <AdminStatCard
              label="리더 잔여 꼬막"
              value={`${leader?.balance.total_points?.toLocaleString() ?? "조회 불가"}${leader ? "꼬막" : ""}`}
              subtext="구매 꼬막 배분 가능"
              color="#7C3AED"
              bg="#F5F3FF"
            />
            <AdminStatCard
              label="추가 구매 요청"
              value={`${detail.purchases.length}건`}
              subtext={pendingPurchaseCount ? `승인 대기 ${pendingPurchaseCount}건` : "대기 건 없음"}
              color={pendingPurchaseCount ? "#D97706" : "#64748B"}
              bg={pendingPurchaseCount ? "#FFFBEB" : "#F1F5F9"}
            />
          </AdminStatGrid>

          <Paper variant="outlined" sx={{ p: 2, borderRadius: 3, bgcolor: "#FFFFFF" }}>
            <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} justifyContent="space-between" alignItems={{ xs: "flex-start", sm: "center" }}>
              <Box>
                <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                  <Typography variant="subtitle2" fontWeight={800}>
                    리더 꼬막 상세 및 조직 설정
                  </Typography>
                  {leader && <PointBalanceDetails balance={leader.balance} label="리더 잔여 꼬막 상세" />}
                </Stack>
                <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 0.25 }}>
                  지급 꼬막은 분배·회수 대상에서 제외됩니다. 구매 꼬막만 일괄 분배·회수할 수 있습니다.
                </Typography>
              </Box>
              <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                {admin && !closed && <Button size="small" variant="outlined" aria-busy={busy} disabled={busy} onClick={() => open("monthly")}>월 지급량 설정</Button>}
                {admin && !closed && <Button size="small" variant="outlined" aria-busy={busy} disabled={busy} onClick={() => open("members-limit")}>인원 제한 설정</Button>}
                {!admin && !isAndroidWebView && <Button size="small" variant="outlined" aria-busy={busy} disabled={busy} onClick={() => open("purchase")}>추가 꼬막 구매 요청</Button>}
              </Stack>
            </Stack>
          </Paper>

          <Paper variant="outlined" sx={{ borderRadius: 3, px: 1.5, bgcolor: "#FFFFFF" }}>
            <Tabs value={detailTab} onChange={(_e, next) => setDetailTab(next)} variant="scrollable" scrollButtons="auto">
              <Tab value="members" label={`구성원 관리 (${detail.members.length})`} sx={{ fontWeight: 750 }} />
              <Tab value="purchases" label={`추가 꼬막 구매 내역 (${detail.purchases.length})`} sx={{ fontWeight: 750 }} />
              <Tab value="transfers" label={`지급·회수 내역 (${detail.transfers.length})`} sx={{ fontWeight: 750 }} />
            </Tabs>
          </Paper>

          {detailTab === "members" && (
            <Paper variant="outlined" sx={{ p: { xs: 1.75, sm: 2.5 }, borderRadius: 3, bgcolor: "#FFFFFF" }}>
              <Stack spacing={2}>
                <Stack direction={{ xs: "column", sm: "row" }} justifyContent="space-between" alignItems={{ xs: "stretch", sm: "center" }} gap={1}>
                  <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                    <Typography variant="h6" fontWeight={850}>구성원 ({selectedMembers.length}명 선택)</Typography>
                    {!closed && (
                      <>
                        <Button size="small" variant="contained" aria-busy={Boolean(busy)} data-disabled-reason={!selectedMembers.length ? '회원을 선택해 주세요.' : '활성 상태인 회원만 선택해 주세요.'} disabled={busy || !selectedMembers.length || selectedMembers.some((item) => item.status !== "ACTIVE")} onClick={() => open("give")}>일괄 지급</Button>
                        <Button size="small" variant="outlined" aria-busy={Boolean(busy)} data-disabled-reason="회원을 선택해 주세요." disabled={busy || !selectedMembers.length} onClick={() => open("reclaim")}>일괄 회수</Button>
                      </>
                    )}
                  </Stack>
                  {!closed && (
                    <Button size="small" variant="contained" startIcon={<AddRoundedIcon />} aria-busy={Boolean(busy)} data-disabled-reason={memberLimitReached ? '단체 회원 수 한도에 도달했습니다.' : '단체 승인 후 회원을 추가할 수 있습니다.'} disabled={busy || memberLimitReached || detail.group.onboarding_status === "PENDING"} onClick={() => open("add")} sx={{ alignSelf: { xs: "flex-start", sm: "center" } }}>
                      구성원 등록
                    </Button>
                  )}
                </Stack>
                {!closed && memberLimitReached && (
                  <Alert severity="warning">인원수 제한({detail.group.max_members}명)에 도달했습니다. 새 구성원을 등록하려면 인원 제한을 늘리거나 기존 구성원을 정리해 주세요.</Alert>
                )}
                <AdminTableCard>
                  <Table size="small" sx={{ minWidth: 860 }}>
                    <TableHead>
                      <TableRow>
                        <TableCell padding="checkbox">
                          {!closed && (
                            <Checkbox
                              inputProps={{ "aria-label": "구성원 전체 선택" }}
                              disabled={busy || !selectableMembers.length}
                              checked={allSelected}
                              indeterminate={selectedMembers.length > 0 && !allSelected}
                              onChange={(e) => setSelectedIds(e.target.checked ? selectableMembers.map((item) => item.id) : [])}
                            />
                          )}
                        </TableCell>
                        {["사번", "구분명", "이메일", "상태", "잔여 꼬막", "관리"].map((label) => (
                          <TableCell key={label} sx={{ whiteSpace: "nowrap" }}>{label}</TableCell>
                        ))}
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {detail.members.map((item) => (
                        <TableRow key={item.id} hover selected={selectedIds.includes(item.id)}>
                          <TableCell padding="checkbox">
                            {!closed && item.group_role === "MEMBER" && (
                              <Checkbox
                                inputProps={{ "aria-label": `${item.employee_number} 선택` }}
                                disabled={busy}
                                checked={selectedIds.includes(item.id)}
                                onChange={(e) => setSelectedIds((prev) => (e.target.checked ? [...prev, item.id] : prev.filter((id) => id !== item.id)))}
                              />
                            )}
                          </TableCell>
                          <TableCell>
                            <Stack direction="row" spacing={0.75} alignItems="center">
                              <Typography variant="body2" fontWeight={750}>{item.employee_number}</Typography>
                              {item.group_role === "LEADER" && <Chip label="리더" size="small" color="primary" />}
                            </Stack>
                          </TableCell>
                          <TableCell>{item.display_name === item.employee_number ? "—" : item.display_name}</TableCell>
                          <TableCell>{item.email || "—"}</TableCell>
                          <TableCell>
                            <Chip
                              size="small"
                              label={closed ? "이용 종료" : item.status === "PENDING" ? "개통 대기" : item.status === "ACTIVE" ? "활성" : "비활성"}
                              color={!closed && item.status === "ACTIVE" ? "success" : "default"}
                            />
                            {!closed && item.must_change_password && <Typography variant="caption" display="block">비밀번호 변경 필요</Typography>}
                          </TableCell>
                          <TableCell sx={{ whiteSpace: "nowrap" }}>
                            {item.balance.total_points.toLocaleString()}꼬막 <PointBalanceDetails balance={item.balance} label={`${item.employee_number} 잔여 꼬막 상세`} />
                          </TableCell>
                          <TableCell>
                            {!closed && (
                              <Stack direction="row" flexWrap="wrap" gap={0.5}>
                                <Button size="small" aria-busy={busy} disabled={busy} onClick={() => open("edit", item)}>수정</Button>
                                {(admin || item.group_role !== "LEADER") && <Button size="small" aria-busy={busy} disabled={busy} onClick={() => open("reset", item)}>비번 초기화</Button>}
                                {item.group_role === "MEMBER" && (
                                  <Button size="small" color={item.status === "ACTIVE" ? "error" : "primary"} aria-busy={busy} disabled={busy} onClick={() => open("status", item)}>
                                    {item.status === "ACTIVE" ? "비활성화" : "활성화"}
                                  </Button>
                                )}
                                {item.group_role === "MEMBER" && !item.employee_number.startsWith("d_") && (
                                  <Button size="small" color="error" aria-busy={busy} disabled={busy} onClick={() => open("delete", item)}>삭제</Button>
                                )}
                              </Stack>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </AdminTableCard>
              </Stack>
            </Paper>
          )}

          {detailTab === "purchases" && (
            <Paper variant="outlined" sx={{ p: { xs: 1.75, sm: 2.5 }, borderRadius: 3, bgcolor: "#FFFFFF" }}>
              <Stack direction={{ xs: "column", sm: "row" }} justifyContent="space-between" alignItems={{ xs: "flex-start", sm: "center" }} gap={1} sx={{ mb: 2 }}>
                <Typography variant="h6" fontWeight={850}>추가 꼬막 구매 내역</Typography>
                {admin && !closed && (
                  <Button size="small" variant="contained" aria-busy={Boolean(busy)} data-disabled-reason="활성 상태인 단체장을 선택해 주세요." disabled={busy || !leader || leader.status !== "ACTIVE"} onClick={() => open("direct")}>
                    추가 꼬막 직접 지급
                  </Button>
                )}
              </Stack>
              <AdminTableCard>
                <Table size="small" sx={{ minWidth: 680 }}>
                  <TableHead>
                    <TableRow>
                      {["요청일", "수량", "상태", "결제 확인 번호", "처리"].map((label) => (
                        <TableCell key={label} sx={{ whiteSpace: "nowrap" }}>{label}</TableCell>
                      ))}
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {detail.purchases.map((item) => (
                      <TableRow key={item.id} id={`purchase-${item.id}`} selected={String(item.id) === highlightedPurchase}>
                        <TableCell>{time(item.created_at)}</TableCell>
                        <TableCell fontWeight={750}>{item.amount}꼬막</TableCell>
                        <TableCell>
                          {purchaseStatus[item.status]}
                          {item.is_direct && <Typography variant="caption" display="block">관리자 직접 지급</Typography>}
                        </TableCell>
                        <TableCell>{item.payment_reference || "—"}</TableCell>
                        <TableCell>
                          {admin && item.status === "PENDING" && (
                            <Button size="small" variant="contained" aria-busy={busy} disabled={busy} onClick={() => open("decision", item)}>결제 확인·처리</Button>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                    {!detail.purchases.length && <TableRow><TableCell colSpan={5} align="center" sx={{ py: 4, color: "text.secondary" }}>구매 요청이 없습니다.</TableCell></TableRow>}
                  </TableBody>
                </Table>
              </AdminTableCard>
            </Paper>
          )}

          {detailTab === "transfers" && (
            <Paper variant="outlined" sx={{ p: { xs: 1.75, sm: 2.5 }, borderRadius: 3, bgcolor: "#FFFFFF" }}>
              <Typography variant="h6" fontWeight={850} sx={{ mb: 2 }}>지급·회수 내역</Typography>
              <AdminTableCard>
                <Table size="small" sx={{ minWidth: 620 }}>
                  <TableHead>
                    <TableRow>
                      {["일시", "종류", "보낸 사번", "받은 사번", "수량"].map((label) => (
                        <TableCell key={label} sx={{ whiteSpace: "nowrap" }}>{label}</TableCell>
                      ))}
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {detail.transfers.map((item) => (
                      <TableRow key={item.id}>
                        <TableCell>{time(item.created_at)}</TableCell>
                        <TableCell>
                          <Chip size="small" label={item.action === "DISTRIBUTE" ? "지급" : "회수"} color={item.action === "DISTRIBUTE" ? "success" : "warning"} variant="outlined" />
                        </TableCell>
                        <TableCell>{item.sender_number}</TableCell>
                        <TableCell>{item.recipient_number}</TableCell>
                        <TableCell>{item.amount}꼬막</TableCell>
                      </TableRow>
                    ))}
                    {!detail.transfers.length && <TableRow><TableCell colSpan={5} align="center" sx={{ py: 4, color: "text.secondary" }}>지급·회수 내역이 없습니다.</TableCell></TableRow>}
                  </TableBody>
                </Table>
              </AdminTableCard>
            </Paper>
          )}
        </Stack>
      )}

      <Dialog open={!!modal} onClose={() => { if (!busy) setModal(null); }} fullWidth maxWidth="sm" fullScreen={isMobile}>
        <Stack component="form" onSubmit={submit}>
          <DialogTitle fontWeight={850}>
            {{
              open: "결제 확인 후 조직 개통",
              close: "단체 이용 종료",
              direct: "추가 꼬막 직접 지급",
              monthly: "조직 월 기본 지급 꼬막 설정",
              "members-limit": "인원 제한 설정",
              create: "조직·리더 등록",
              add: "구성원 등록",
              edit: "계정 정보 수정",
              give: "일괄 지급",
              reclaim: "일괄 회수",
              purchase: "추가 꼬막 구매 요청",
              decision: "구매 요청 처리",
              reset: "비밀번호 초기화",
              status: "구성원 상태 변경",
              delete: "구성원 삭제",
            }[modal?.type]}
          </DialogTitle>
          <DialogContent dividers>
            <Stack spacing={2}>
              {error && <Alert severity="error">{error}</Alert>}
              {modal?.type === "create" && field("monthly_basic_points", "조직 기본 지급 꼬막 (1인당 월 지급량)", { required: true, type: "number", inputProps: { min: 1, max: 10000000 }, helperText: "리더 포함 활성 구성원에게 매월 지급되는 무료 꼬막입니다. 개통일 기준으로 매월 지급되며 다음 지급일에 만료됩니다." })}
              {modal?.type === "create" && (
                <>
                  <SignupProfileFields branchRequired onGroupCheckChange={setGroupCheckStatus} value={form} onChange={setForm} disabled={busy} nameKey="display_name" nameLabel="담당자 이름" />
                  <FormControlLabel control={<Checkbox checked={form.activate_immediately} onChange={(event) => setForm({ ...form, activate_immediately: event.target.checked })} />} label="결제를 확인했으며 생성과 동시에 개통합니다." />
                  {form.activate_immediately && field("payment_reference", "결제 확인 번호", { required: true, inputProps: { maxLength: 100 } })}
                  {!form.activate_immediately && <Typography variant="body2">개통 대기 상태로 생성합니다. 결제 확인 후 조직 상세에서 개통해 주세요.</Typography>}
                </>
              )}
              {modal?.type === "open" && (
                <>
                  {field("payment_reference", "결제 확인 번호", { required: true, inputProps: { maxLength: 100 } })}
                  {field("note", "결제 확인 메모", { multiline: true, inputProps: { maxLength: 3000 } })}
                  <Typography variant="body2">실제 결제를 확인한 뒤 개통하세요. 조직 관리자 계정이 활성화되고 개통일 기준으로 월 기본 꼬막이 지급됩니다.</Typography>
                </>
              )}
              {modal?.type === "close" && (
                <>
                  <Alert severity="warning">{detail.group.name}의 리더와 구성원 전체(활성 계정 {activeMemberCount}명)의 이용을 즉시 종료합니다. 기존 보고서, 구매 내역과 잔여 꼬막은 보존됩니다.</Alert>
                  {field("group_name", "조직명 확인", { required: true, helperText: "종료할 조직명을 그대로 입력해 주세요.", inputProps: { maxLength: 150 } })}
                  {field("reason", "종료 사유", { required: true, multiline: true, inputProps: { maxLength: 500 } })}
                </>
              )}
              {modal?.type === "create" && field("max_members", "인원수 제한 (리더 포함, 선택)", { type: "number", inputProps: { min: 1, max: 10000 }, helperText: "비워두면 인원수 제한이 없습니다." })}
              {modal?.type === "members-limit" && field("max_members", "인원수 제한 (리더 포함, 선택)", { type: "number", inputProps: { min: 1, max: 10000 }, helperText: "비워두면 인원수 제한이 없습니다. 기존 인원은 유지되며, 초과 상태에서는 새 구성원만 등록할 수 없습니다." })}
              {["create", "add"].includes(modal?.type) && field("employee_number", modal?.type === "create" ? "리더 사번" : "사번", { required: true, inputProps: { maxLength: 50 }, helperText: "기본 비밀번호는 사번과 동일하게 생성되며 첫 로그인 시 변경해야 합니다." })}
              {modal?.type === "edit" && field("employee_number", "사번", { required: true, inputProps: { maxLength: 50 }, helperText: "조직 내에서 중복될 수 없습니다." })}
              {["add", "edit"].includes(modal?.type) && field("display_name", "구분명 (선택)", { inputProps: { maxLength: 100 } })}
              {["create", "add", "edit"].includes(modal?.type) && field("email", "이메일 (선택)", { type: "email" })}
              {modal?.type === "monthly" && field("monthly_basic_points", "1인당 월 기본 지급 꼬막", { type: "number", required: true, inputProps: { min: 0, max: 10000000 }, helperText: "현재 주기에 이미 지급받은 구성원은 다음 지급일부터 변경 수량이 적용됩니다. 0이면 신규 지급을 중지합니다." })}
              {["give", "reclaim"].includes(modal?.type) && (
                <>
                  <Typography>{modal.member_ids.length}명 선택 · 구매 꼬막만 처리합니다.</Typography>
                  {field("amount", "1인당 꼬막 수량", { type: "number", required: true, inputProps: { min: 1, max: 10000000 } })}
                  <Typography color="text.secondary">
                    {modal.type === "give"
                      ? `각 구성원에게 입력 수량을 지급합니다. 총 지급량: ${Number(form.amount || 0) * modal.member_ids.length}꼬막`
                      : "각 구성원에게서 입력 수량만큼 회수합니다. 잔액이 부족하면 남은 구매 꼬막만 회수합니다."}
                  </Typography>
                </>
              )}
              {modal?.type === "direct" && (
                <>
                  <Typography>{detail?.group.name}의 리더 {leader?.employee_number}에게 구매 꼬막을 지급합니다.</Typography>
                  {field("amount", "구매 꼬막 수량", { type: "number", required: true, inputProps: { min: 1, max: 10000000, step: 1 } })}
                  {field("payment_reference", "결제 확인 번호", { required: true, inputProps: { maxLength: 100 } })}
                  <Typography color="text.secondary">실제 결제를 확인한 후 지급하세요. 구매 요청 없이 바로 지급되며 구매 내역에 기록됩니다.</Typography>
                </>
              )}
              {modal?.type === "purchase" && field("amount", "꼬막 수량", { type: "number", required: true, inputProps: { min: 1, max: 10000000 } })}
              {modal?.type === "purchase" && <Typography color="text.secondary">결제 확인 후 리더 계정에 구매 꼬막이 지급됩니다.</Typography>}
              {modal?.type === "decision" && (
                <>
                  {field("action", "처리", { select: true, children: [<MenuItem key="approve" value="APPROVE">결제 확인 후 지급</MenuItem>, <MenuItem key="reject" value="REJECT">거절</MenuItem>] })}
                  {form.action === "APPROVE" && field("payment_reference", "결제 확인 번호", { required: true, inputProps: { maxLength: 100 } })}
                  <Typography>{modal.item.amount}꼬막 요청입니다. 실제 결제를 확인한 후 지급하세요.</Typography>
                </>
              )}
              {modal?.type === "reset" && <Typography>{modal.item.employee_number} 계정을 기본 비밀번호(사번과 동일)로 초기화합니다. 기존 로그인은 종료되며 다음 로그인 시 변경해야 합니다.</Typography>}
              {modal?.type === "delete" && <Typography>{modal.item.employee_number} 계정을 삭제합니다. 비활성화되어 로그인할 수 없게 되고, 미사용 구매 꼬막은 리더에게 자동 회수되며 기존 로그인은 종료됩니다. 해당 회원의 보고서·업로드 원본·공유 이미지·관련 첨부파일은 파기되며 복구할 수 없습니다. 결제·환불에 필요한 최소 식별 정보와 거래 기록만 법정 기간 동안 보관합니다. 사번 {modal.item.employee_number}와 등록된 이메일은 이후 다른 구성원 등록에 다시 사용할 수 있습니다.</Typography>}
              {modal?.type === "status" && <Typography>{modal.item.employee_number} 계정을 {modal.item.status === "ACTIVE" ? "비활성화합니다. 미사용 구매 꼬막만 리더에게 자동 회수되고 기존 로그인은 종료됩니다." : "활성화합니다."}</Typography>}
            </Stack>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2.5 }}>
            <Button aria-busy={busy} disabled={busy} onClick={() => setModal(null)}>취소</Button>
            <Button
              type="submit"
              variant="contained"
              color={modal?.type === "close" ? "error" : "primary"}
              aria-busy={Boolean(busy)} data-disabled-reason={modal?.type === 'create' ? (groupCheckStatus === 'checking' ? '그룹명 중복 여부를 확인하고 있습니다.' : '이미 등록된 그룹명입니다.') : form.group_name?.trim() !== detail?.group?.name?.trim() ? '해지할 그룹명을 정확히 입력해 주세요.' : '해지 사유를 입력해 주세요.'}
              disabled={busy || (modal?.type === "create" && ["checking", "duplicate"].includes(groupCheckStatus)) || (modal?.type === "close" && (form.group_name?.trim() !== detail.group.name.trim() || !form.reason?.trim()))}
            >
              {busy ? "처리 중…" : modal?.type === "close" ? "즉시 종료" : "확인"}
            </Button>
          </DialogActions>
        </Stack>
      </Dialog>
    </AdminPageContainer>
  );
}
