// src/app/api/admin/affiliates/route.js
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { query } from "@/lib/db";

export const dynamic = "force-dynamic";

async function requireSuperAdmin() {
  const cookieStore = await cookies();
  const token = cookieStore.get("session_token")?.value;
  if (!token) return false;

  const res = await query(
    `SELECT u.super
     FROM users u
     JOIN sessions s ON u.id = s.user_id
     WHERE s.session_token = $1
     LIMIT 1`,
    [token]
  );

  return Boolean(res.rows?.[0]?.super);
}

// GET: lista de afiliados con sus totales, desglose mensual, historial de transferencias y usuarios disponibles
export async function GET() {
  try {
    const isSuper = await requireSuperAdmin();
    if (!isSuper) {
      return NextResponse.json({ error: "No autorizado" }, { status: 403 });
    }

    const [affRes, monthlyRes, payoutsRes, usersRes] = await Promise.all([
      query(
        `SELECT
           a.id,
           a.user_id,
           u.name AS user_name,
           u.email AS user_email,
           a.code,
           a.discount_pct::float AS discount_pct,
           a.commission_pct::float AS commission_pct,
           a.stripe_promotion_code_id,
           a.is_active,
           a.created_at,
           COUNT(c.id)::int AS total_uses,
           COALESCE(SUM(c.amount_paid), 0)::float AS total_sales,
           COALESCE(SUM(c.commission_amount), 0)::float AS total_commission,
           COALESCE((
             SELECT SUM(p.amount)
             FROM affiliate_payouts p
             WHERE p.affiliate_id = a.id
           ), 0)::float AS total_transferred
         FROM affiliates a
         JOIN users u ON u.id = a.user_id
         LEFT JOIN affiliate_commissions c ON c.affiliate_id = a.id
         GROUP BY a.id, u.name, u.email
         ORDER BY a.created_at DESC`
      ),
      query(
        `SELECT
           affiliate_id,
           TO_CHAR(DATE_TRUNC('month', created_at), 'YYYY-MM') AS month,
           COUNT(*)::int AS uses,
           COALESCE(SUM(amount_paid), 0)::float AS sales_total,
           COALESCE(SUM(commission_amount), 0)::float AS commission_total,
           MAX(currency) AS currency
         FROM affiliate_commissions
         GROUP BY affiliate_id, DATE_TRUNC('month', created_at)
         ORDER BY DATE_TRUNC('month', created_at) DESC`
      ),
      query(
        `SELECT id, affiliate_id, amount::float AS amount, currency, note, paid_at
         FROM affiliate_payouts
         ORDER BY paid_at DESC, id DESC`
      ),
      query(
        `SELECT u.id, u.name, u.email
         FROM users u
         WHERE NOT EXISTS (
           SELECT 1 FROM affiliates a WHERE a.user_id = u.id
         )
         ORDER BY u.email ASC`
      ),
    ]);

    const monthlyByAff = {};
    for (const row of monthlyRes.rows || []) {
      if (!monthlyByAff[row.affiliate_id]) monthlyByAff[row.affiliate_id] = [];
      monthlyByAff[row.affiliate_id].push(row);
    }

    const payoutsByAff = {};
    for (const row of payoutsRes.rows || []) {
      if (!payoutsByAff[row.affiliate_id]) payoutsByAff[row.affiliate_id] = [];
      payoutsByAff[row.affiliate_id].push(row);
    }

    const affiliates = (affRes.rows || []).map((a) => {
      const totalCommission = Number(a.total_commission || 0);
      const totalTransferred = Number(a.total_transferred || 0);
      const pendingCommission = Math.max(0, totalCommission - totalTransferred);
      return {
        ...a,
        paid_commission: totalTransferred,
        pending_commission: pendingCommission,
        monthly: monthlyByAff[a.id] || [],
        payouts: payoutsByAff[a.id] || [],
      };
    });

    return NextResponse.json({
      affiliates,
      availableUsers: usersRes.rows || [],
    });
  } catch (error) {
    console.error("Error en GET /api/admin/affiliates:", error);
    return NextResponse.json(
      { error: "Error interno leyendo afiliados" },
      { status: 500 }
    );
  }
}

// POST: dar de alta un nuevo afiliado
export async function POST(req) {
  try {
    const isSuper = await requireSuperAdmin();
    if (!isSuper) {
      return NextResponse.json({ error: "No autorizado" }, { status: 403 });
    }

    const { userId, code, discountPct = 10, commissionPct = 15, isActive = true } =
      await req.json();

    const cleanCode = String(code || "").trim().toUpperCase();
    if (!userId || !cleanCode) {
      return NextResponse.json(
        { error: "Se requiere usuario y código promocional" },
        { status: 400 }
      );
    }

    const res = await query(
      `INSERT INTO affiliates (user_id, code, discount_pct, commission_pct, is_active)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [
        Number(userId),
        cleanCode,
        Number(discountPct),
        Number(commissionPct),
        Boolean(isActive),
      ]
    );

    return NextResponse.json({ ok: true, affiliate: res.rows[0] }, { status: 201 });
  } catch (error) {
    if (error.code === "23505") {
      return NextResponse.json(
        { error: "Ese usuario ya es afiliado o el código ya existe." },
        { status: 409 }
      );
    }
    console.error("Error en POST /api/admin/affiliates:", error);
    return NextResponse.json(
      { error: "Error interno creando afiliado" },
      { status: 500 }
    );
  }
}

// PATCH: registrar transferencia manual, borrar transferencia o editar datos del afiliado
export async function PATCH(req) {
  try {
    const isSuper = await requireSuperAdmin();
    if (!isSuper) {
      return NextResponse.json({ error: "No autorizado" }, { status: 403 });
    }

    const body = await req.json();

    // Acción 1: registrar una transferencia manual
    if (body.action === "record_payout") {
      const { affiliateId, amount, currency = "USD", note = "" } = body;
      const numericAmount = Number(amount);
      if (!affiliateId || !Number.isFinite(numericAmount) || numericAmount <= 0) {
        return NextResponse.json(
          { error: "Introduce un importe válido mayor que 0" },
          { status: 400 }
        );
      }

      const res = await query(
        `INSERT INTO affiliate_payouts (affiliate_id, amount, currency, note)
         VALUES ($1, $2, $3, $4)
         RETURNING *`,
        [
          Number(affiliateId),
          numericAmount,
          String(currency || "USD").trim().toUpperCase(),
          String(note || "").trim() || null,
        ]
      );

      return NextResponse.json({ ok: true, payout: res.rows[0] });
    }

    // Acción 2: eliminar una transferencia manual
    if (body.action === "delete_payout") {
      const { payoutId } = body;
      if (!payoutId) {
        return NextResponse.json({ error: "Se requiere payoutId" }, { status: 400 });
      }
      await query("DELETE FROM affiliate_payouts WHERE id = $1", [Number(payoutId)]);
      return NextResponse.json({ ok: true });
    }

    // Acción 3: editar datos del afiliado (código, % descuento, % comisión, activo/inactivo)
    const { id, code, discountPct, commissionPct, isActive } = body;
    if (!id) {
      return NextResponse.json({ error: "Se requiere el ID del afiliado" }, { status: 400 });
    }

    const cleanCode = String(code || "").trim().toUpperCase();
    if (!cleanCode) {
      return NextResponse.json({ error: "El código no puede estar vacío" }, { status: 400 });
    }

    const res = await query(
      `UPDATE affiliates
       SET code = $1,
           discount_pct = $2,
           commission_pct = $3,
           is_active = $4
       WHERE id = $5
       RETURNING *`,
      [
        cleanCode,
        Number(discountPct),
        Number(commissionPct),
        Boolean(isActive),
        Number(id),
      ]
    );

    if (!res.rows[0]) {
      return NextResponse.json({ error: "Afiliado no encontrado" }, { status: 404 });
    }

    return NextResponse.json({ ok: true, affiliate: res.rows[0] });
  } catch (error) {
    if (error.code === "23505") {
      return NextResponse.json(
        { error: "Ese código promocional ya está en uso por otro afiliado." },
        { status: 409 }
      );
    }
    console.error("Error en PATCH /api/admin/affiliates:", error);
    return NextResponse.json(
      { error: "Error interno actualizando afiliado" },
      { status: 500 }
    );
  }
}

// DELETE: eliminar un afiliado (sus comisiones y transferencias se eliminan por ON DELETE CASCADE)
export async function DELETE(req) {
  try {
    const isSuper = await requireSuperAdmin();
    if (!isSuper) {
      return NextResponse.json({ error: "No autorizado" }, { status: 403 });
    }

    const { id } = await req.json();
    if (!id) {
      return NextResponse.json({ error: "Se requiere el ID del afiliado" }, { status: 400 });
    }

    await query("DELETE FROM affiliates WHERE id = $1", [Number(id)]);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Error en DELETE /api/admin/affiliates:", error);
    return NextResponse.json(
      { error: "Error interno eliminando afiliado" },
      { status: 500 }
    );
  }
}