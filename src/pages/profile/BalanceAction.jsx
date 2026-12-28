/* eslint-disable react/prop-types */
import { isAndroidWebView } from "@/utils/android-webview";
import { Button } from "@mui/material";
import { Link } from "react-router-dom";

export default function BalanceAction({ action }) {
  if (isAndroidWebView || !action) return null;
  const topup = action === "topup";
  return <Button component={Link} to={topup ? "/profile?topup=1" : "/profile?checkout=1#plan"}
    sx={{ "&&": { bgcolor: "#087949", color: "white", borderRadius: "12px", px: 1.5,
      py: 1.2, fontSize: 13, fontWeight: 800, whiteSpace: "nowrap", "&:hover": { bgcolor: "#05643d" } } }}>
    {topup ? "꼬막 추가결제" : "멤버십 등록하기"}
  </Button>;
}
