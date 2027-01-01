// src/app/api/user/affiliate/route.js
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { query } from "@/lib/db";

export const dynamic = "force-dynamic";

function maskEmail(email, fallbackIdx) {
  if (!email || typeof email !== "string" || !email.includes("@")) {
    return `ref-${fallbackIdx}@hidden`;
  }
  const [localRaw, domainRaw] = email.trim().toLowerCase().split("@");
  const local = localRaw || "";
  const domain = domainRaw || "";

  let maskedLocal = "***";
  if (local.length <= 2) {
    maskedLocal = `${local[0] || "*"}***`;
  } else if (local.length <= 4) {
    maskedLocal = `${local.slice(0, 2)}***${local.slice(-1)}`;
  } else {
    maskedLocal = `${local.slice(0, 2)}***${local.slice(-2)}`;
  }

  return `${maskedLocal}@${domain}`;
}

export async function GET() {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get("session_token")?.value;
    if (!token) {
      return NextResponse.json(
        { error: "No authenticated session" },
        { status: 401 }
      );
    }

    // 1. Obtener el user_id de la sesión activa
    const sessionRes = await query(
      `SELECT u.id
       FROM users u
       JOIN sessions s ON u.id = s.user_id
       WHERE s.session_token = $1
       LIMIT 1`,
      [token]
    );
    const userId = sessionRes.rows?.[0]?.id;
    if (!userId) {
      return NextResponse.json(
        { error: "Session not found" },
        { status: 401 }
      );
    }

    // 2. Comprobar si el usuario tiene perfil de afiliado activo
    const affRes = await query(
      `SELECT id, code, discount_pct, commission_pct, is_active, created_at
       FROM affiliates
       WHERE user_id = $1 AND is_active = true
       LIMIT 1`,
      [userId]
    );
    const affiliate = affRes.rows?.[0];
    if (!affiliate) {
      return NextResponse.json({ isAffiliate: false }, { status: 200 });
    }

    // 3. Consultas en paralelo: totales, transferencias, desglose mensual y referidos
    const [totalsRes, payoutsRes, monthlyRes, referralsRes] = await Promise.all([
      query(
        `SELECT
           COUNT(*)::int AS total_uses,
           COUNT(DISTINCT referred_user_id)::int AS unique_users,
           COALESCE(SUM(amount_paid), 0)::float AS total_sales,
           COALESCE(SUM(commission_amount), 0)::float AS total_commission
         FROM affiliate_commissions
         WHERE affiliate_id = $1`,
        [affiliate.id]
      ),
      query(
        `SELECT id, amount::float AS amount, currency, note, paid_at
         FROM affiliate_payouts
         WHERE affiliate_id = $1
         ORDER BY paid_at DESC, id DESC`,
        [affiliate.id]
      ),
      query(
        `SELECT
           TO_CHAR(DATE_TRUNC('month', created_at), 'YYYY-MM') AS month,
           COUNT(*)::int AS uses,
           COALESCE(SUM(amount_paid), 0)::float AS sales_total,
           COALESCE(SUM(commission_amount), 0)::float AS commission_total,
           MAX(currency) AS currency
         FROM affiliate_commissions
         WHERE affiliate_id = $1
         GROUP BY DATE_TRUNC('month', created_at)
         ORDER BY DATE_TRUNC('month', created_at) DESC`,
        [affiliate.id]
      ),
      query(
        `SELECT
           u.email,
           u.country,
           MIN(ac.created_at) AS first_purchase_at,
           MAX(ac.created_at) AS last_purchase_at,
           COUNT(*)::int AS payments_count,
           COALESCE(SUM(ac.amount_paid), 0)::float AS sales_total,
           COALESCE(SUM(ac.commission_amount), 0)::float AS commission_total,
           MAX(ac.currency) AS currency
         FROM affiliate_commissions ac
         LEFT JOIN users u ON u.id = ac.referred_user_id
         WHERE ac.affiliate_id = $1
         GROUP BY ac.referred_user_id, u.email, u.country
         ORDER BY MIN(ac.created_at) ASC`,
        [affiliate.id]
      ),
    ]);

    const tRow = totalsRes.rows?.[0] || {};
    const payouts = payoutsRes.rows || [];
    const monthly = monthlyRes.rows || [];
    const totalUses = Number(tRow.total_uses || 0);
    const totalSales = Number(tRow.total_sales || 0);
    const totalCommission = Number(tRow.total_commission || 0);
    const paidCommission = payouts.reduce(
      (sum, p) => sum + Number(p.amount || 0),
      0
    );
    const pendingCommission = Math.max(0, totalCommission - paidCommission);
    const avgTicket = totalUses > 0 ? totalSales / totalUses : 0;

    // Variación mes actual vs anterior (usando el desglose mensual ordenado DESC)
    const currentMonthSales = Number(monthly[0]?.sales_total || 0);
    const prevMonthSales = Number(monthly[1]?.sales_total || 0);
    const momChangePct =
      prevMonthSales > 0
        ? ((currentMonthSales - prevMonthSales) / prevMonthSales) * 100
        : null;

    // Código secuencial privado solo para los referidos de este afiliado (sin exponer users.id)
    const referrals = (referralsRes.rows || [])
      .map((r, idx) => ({
        ref_id: `REF-${String(idx + 1).padStart(2, "0")}`,
        email_masked: maskEmail(r.email, idx + 1),
        country: r.country || null,
        first_purchase_at: r.first_purchase_at,
        last_purchase_at: r.last_purchase_at,
        payments_count: Number(r.payments_count || 0),
        sales_total: Number(r.sales_total || 0),
        commission_total: Number(r.commission_total || 0),
        currency: r.currency || "USD",
      }))
      .reverse();

    return NextResponse.json({
      isAffiliate: true,
      affiliate: {
        id: affiliate.id,
        code: affiliate.code,
        discountPct: Number(affiliate.discount_pct || 0),
        commissionPct: Number(affiliate.commission_pct || 0),
      },
      totals: {
        total_uses: totalUses,
        unique_users: Number(tRow.unique_users || referrals.length),
        avg_ticket: avgTicket,
        total_sales: totalSales,
        total_commission: totalCommission,
        pending_commission: pendingCommission,
        paid_commission: paidCommission,
        mom_change_pct: momChangePct,
      },
      monthly,
      referrals,
      payouts,
    });
  } catch (error) {
    console.error("Error en GET /api/user/affiliate:", error);
    return NextResponse.json(
      { error: "Internal server error fetching affiliate data" },
      { status: 500 }
    );
  }
}