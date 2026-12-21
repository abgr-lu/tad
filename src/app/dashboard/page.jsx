// src/app/dashboard/page.jsx
import { cookies } from "next/headers";
import { query } from "@/lib/db";
import DashboardHubClient from "./DashboardHubClient";

export default async function DashboardHubPage() {
  const cookieStore = await cookies();
  const token = cookieStore.get("session_token")?.value;

  const userRes = await query(
    `SELECT u.* FROM users u JOIN sessions s ON u.id = s.user_id WHERE s.session_token = $1 LIMIT 1`,
    [token]
  );

  const user = userRes.rows[0] || {};
  const userEmail = user.email || "";

  const now = new Date();
  const isFutureDate = (dateVal) => (dateVal ? new Date(dateVal) > now : false);

  const isSuper = Boolean(user.super);
  const isTrialActive = isFutureDate(user.trial_ends_at);

  const hasPaidShipping =
    isSuper ||
    (Boolean(user.shipping_access) && isFutureDate(user.shipping_expires_at));
  const isTrialOnlyShipping = !hasPaidShipping && isTrialActive;
  const hasShipping = hasPaidShipping || isTrialActive;

  const hasExcel =
    isSuper ||
    (Boolean(user.excel_access) && isFutureDate(user.excel_expires_at));

  const hasMining =
    isSuper ||
    (Boolean(user.mining_access) && isFutureDate(user.mining_expires_at));

  const activeModulesCount =
    (hasShipping ? 1 : 0) + (hasExcel ? 1 : 0) + (hasMining ? 1 : 0);

  return (
    <DashboardHubClient
      userEmail={userEmail}
      isTrialActive={isTrialActive}
      trialEndsAtIso={user.trial_ends_at ? new Date(user.trial_ends_at).toISOString() : null}
      hasPaidShipping={hasPaidShipping}
      isTrialOnlyShipping={isTrialOnlyShipping}
      hasExcel={hasExcel}
      hasMining={hasMining}
      activeModulesCount={activeModulesCount}
    />
  );
}