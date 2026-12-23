// src/app/api/user/affiliate/route.js
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { query } from "@/lib/db";

export const dynamic = "force-dynamic";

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

    // 3. Resumen total acumulado, desglose mensual e historial de transferencias
    const [totalsRes, payoutsRes, monthlyRes] = await Promise.all([
      query(
        `SELECT
           COUNT(*)::int AS total_uses,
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
    ]);

    const tRow = totalsRes.rows?.[0] || {};
    const payouts = payoutsRes.rows || [];
    const totalCommission = Number(tRow.total_commission || 0);
    const paidCommission = payouts.reduce(
      (sum, p) => sum + Number(p.amount || 0),
      0
    );
    const pendingCommission = Math.max(0, totalCommission - paidCommission);

    return NextResponse.json({
      isAffiliate: true,
      affiliate: {
        id: affiliate.id,
        code: affiliate.code,
        discountPct: Number(affiliate.discount_pct || 0),
        commissionPct: Number(affiliate.commission_pct || 0),
      },
      totals: {
        total_uses: Number(tRow.total_uses || 0),
        total_sales: Number(tRow.total_sales || 0),
        total_commission: totalCommission,
        pending_commission: pendingCommission,
        paid_commission: paidCommission,
      },
      monthly: monthlyRes.rows || [],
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