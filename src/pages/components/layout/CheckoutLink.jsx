import CreditCardRoundedIcon from "@mui/icons-material/CreditCardRounded";
import { Box, Button } from "@mui/material";
import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { isAndroidWebView } from "@/utils/android-webview";
import { useAuth } from "@/auth/AuthContext";
import { getPointBalance } from "@/services/proposal-service";
import { useMembership, membershipAction } from "@/pages/profile/useMembership";

function HeaderBalance() {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const [balance, setBalance] = useState(null);

  useEffect(() => {
    let active = true;
    getPointBalance().then(value => {
      if (active) setBalance(value);
    }).catch(() => { if (active) setBalance(null); });
    return () => { active = false; };
  }, [user, pathname]);

  const amount = balance?.total_points ?? user.total_points;
  return <Box component={Link} to="/my-coins" title="내꼬막 이용 내역"
    sx={{ display: "inline-flex", alignItems: "center", gap: 0.5, whiteSpace: "nowrap",
      fontWeight: 800, fontSize: { xs: 12, sm: 14 }, textDecoration: "none",
      color: balance?.low_balance ? "#c62828" : "#92400e", "&:hover": { textDecoration: "underline" } }}>
    <Box component="img" src="/images/kkomak.svg" alt="" sx={{ width: 20, display: { xs: "none", sm: "block" } }} />
    <Box component="span" sx={{ display: { xs: "none", lg: "inline" } }}>잔여</Box>
    {Number.isFinite(amount) ? amount.toLocaleString("ko-KR") : "—"}꼬막
  </Box>;
}

export default function CheckoutLink() {
  const { user } = useAuth();
  // A completed subscription or top-up refreshes the authenticated user.
  const { data } = useMembership({ revision: user });
  const action = membershipAction(data, { allowRefundNotice: true });
  if (isAndroidWebView || user?.role !== "USER" || user.group_id || !action) return null;
  const topup = action === "topup";
  return <Box sx={{ display: "flex", alignItems: "center", gap: 1, lineHeight: 1.2,
    "@media (max-width:379px), (min-width:600px) and (max-width:679px)": {
      flexDirection: "column", gap: 0.25,
      "& .MuiButton-root": { py: 0.55, fontSize: 12 },
    } }}>
    {topup && <HeaderBalance key={user.id} />}
    <Button component={Link} to={topup ? "/profile?topup=1" : "/profile?checkout=1#plan"}
      startIcon={topup ? undefined : <CreditCardRoundedIcon />}
      sx={{
        borderRadius: "11px", fontWeight: 800, whiteSpace: "nowrap", lineHeight: 1.4,
        bgcolor: "#087949", color: "white", px: { xs: 1, sm: 1.5 }, py: 1.15,
        fontSize: { xs: 12, sm: 14 }, "&:hover": { bgcolor: "#05643d" },
        "& .MuiButton-startIcon": { display: { xs: "none", sm: "inline-flex" } },
      }}>{topup ? "+ 추가결제" : "요금제 · 결제"}</Button>
  </Box>;
}
