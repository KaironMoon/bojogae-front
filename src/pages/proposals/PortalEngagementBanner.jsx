/* eslint-disable react/prop-types */
import { useEffect, useState } from "react";
import { Chip, CircularProgress } from "@mui/material";
import { crmPortalListEngagements } from "@/services/customer-portal-service";
import { formatDwellDuration } from "@/utils/portal-pwa";

export default function PortalEngagementBanner({ generationId }) {
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!generationId) return undefined;
    let active = true;
    setLoading(true);
    crmPortalListEngagements(generationId, 50)
      .then((res) => {
        if (!active) return;
        setSummary(res?.summary_by_generation?.[String(generationId)] || null);
      })
      .catch(() => {
        if (active) setSummary(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [generationId]);

  if (loading) {
    return <CircularProgress size={14} />;
  }
  if (!summary) return null;

  return (
    <Chip
      size="small"
      color="primary"
      variant="outlined"
      label={`열람 레이더: ${summary.open_count}회 · 총 ${formatDwellDuration(summary.total_dwell_seconds)}${summary.latest_reaction_label ? ` · "${summary.latest_reaction_label}"` : ""}`}
      sx={{ fontWeight: 700, alignSelf: "flex-start" }}
    />
  );
}
