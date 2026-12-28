import { useEffect, useState } from "react";
import { useAuth } from "@/auth/AuthContext";
import { isAndroidWebView } from "@/utils/android-webview";
import { getMyPlan } from "@/services/profile-service";
import { getPaymentConfig, getPayments, getPaymentMethods } from "@/services/payment-service";

// The header and the page can mount together. Share only in-flight reads
// for the same authenticated user object, never a previous payment result.
const pendingMemberships = new WeakMap();

function loadMembership(user) {
  if (!pendingMemberships.has(user)) {
    const request = Promise.all([getPaymentConfig(), getMyPlan()])
      .then(async ([config, plan]) => ({
        config, plan,
        billing: config.enabled && config.eligible ? await getPayments() : null,
      }))
      .finally(() => pendingMemberships.delete(user));
    pendingMemberships.set(user, request);
  }
  return pendingMemberships.get(user);
}

export function useMembership({ includeCards = false, revision = 0 } = {}) {
  const { user } = useAuth();
  const enabled = !isAndroidWebView && user?.role === "USER" && !user.group_id;
  const [result, setResult] = useState({});
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    async function load() {
      const { config, plan, billing } = await loadMembership(user);
      const eligible = config.enabled && config.eligible;
      const methods = eligible && includeCards ? await getPaymentMethods().catch(() => null) : null;
      return { config, plan, billing, methods, cardError: eligible && includeCards && !methods };
    }
    const key = { id: user.id, revision };
    load().then(data => {
      if (active) setResult({ ...key, data });
    }).catch(() => {
      if (active) setResult({ ...key, error: "구독 정보를 불러오지 못했습니다. 새로고침해 주세요." });
    });
    return () => { active = false; };
  }, [enabled, user, includeCards, revision]);
  return enabled && result.id === user.id && result.revision === revision ? result : {};
}

export function membershipAction(data, { allowRefundNotice = false } = {}) {
  if (!data) return null;
  const { config, plan, billing, methods } = data;
  if (!config.enabled || !config.eligible || !billing?.enabled || plan.is_manual_subscription) return null;
  const sub = billing.subscription;
  const pending = billing.termination_jobs?.filter(job => ["PENDING", "REVIEW"].includes(job.status));
  if (methods?.termination_pending || pending?.length) {
    // The header can open the status notice. Checkout stays blocked until settlement.
    return allowRefundNotice && sub?.status === "CANCELED" && !sub.is_active &&
      pending?.every(job => job.scope !== "WITHDRAWAL") ? "subscribe" : null;
  }
  if (sub?.is_active) return config.products?.TOPUP ? "topup" : null;
  if (["PENDING", "REVIEW"].includes(sub?.status) || plan.plan_code !== "FREE") return null;
  return "subscribe";
}

export function balanceAction(data, balance) {
  if (!Number.isFinite(balance?.total_points)) return null;
  const action = membershipAction(data);
  return action === "topup" && !balance.low_balance ? null : action;
}
