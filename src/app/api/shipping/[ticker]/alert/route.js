// src/app/api/shipping/[ticker]/alert/route.js
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { query } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function POST(request, { params }) {
  try {
    const resolvedParams = await params;
    const ticker = String(resolvedParams?.ticker || "").trim().toUpperCase();

    if (!ticker) {
      return NextResponse.json({ error: "Ticker requerido" }, { status: 400 });
    }

    // 1. Verificar sesión en cookies
    const cookieStore = await cookies();
    const token = cookieStore.get("session_token")?.value;

    if (!token) {
      return NextResponse.json(
        { error: "Authentication required" },
        { status: 401 }
      );
    }

    const sessionRes = await query(
      `SELECT u.id, u.super, u.premium, u.subscription_ends_at,
              u.shipping_access, u.has_shipping, u.shipping_ends_at, u.shipping_expires_at,
              u.trial_ends_at
       FROM users u
       JOIN sessions s ON u.id = s.user_id
       WHERE s.session_token = $1
       LIMIT 1`,
      [token]
    );

    const user = sessionRes.rows?.[0];
    if (!user) {
      return NextResponse.json(
        { error: "Session invalid or expired" },
        { status: 401 }
      );
    }

    // 2. Comprobar que el usuario tenga acceso activo o Free Trial vigente
    const now = new Date();
    const isFuture = (d) => (d ? new Date(d) > now : false);
    const hasActiveShipping =
      Boolean(user.shipping_access || user.has_shipping) &&
      (!user.shipping_ends_at || isFuture(user.shipping_ends_at)) &&
      (!user.shipping_expires_at || isFuture(user.shipping_expires_at));

    const canSubscribe =
      Boolean(user.super) ||
      Boolean(user.premium) ||
      isFuture(user.subscription_ends_at) ||
      hasActiveShipping ||
      isFuture(user.trial_ends_at);

    if (!canSubscribe) {
      return NextResponse.json(
        { error: "Active subscription or valid free trial required" },
        { status: 403 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const enabled = Boolean(body.enabled);
    const onlyImportant =
      body.onlyImportant === undefined ? true : Boolean(body.onlyImportant);

    // 3. Activar/actualizar o eliminar alerta
    if (!enabled) {
      await query(
        `DELETE FROM user_company_alerts
         WHERE user_id = $1 AND UPPER(ticker) = $2`,
        [user.id, ticker]
      );

      return NextResponse.json({
        ok: true,
        ticker,
        subscribed: false,
        onlyImportant: true,
      });
    }

    await query(
      `INSERT INTO user_company_alerts (user_id, ticker, only_important, updated_at)
       VALUES ($1, $2, $3, NOW())
       ON CONFLICT (user_id, ticker) DO UPDATE SET
         only_important = EXCLUDED.only_important,
         updated_at = NOW()`,
      [user.id, ticker, onlyImportant]
    );

    return NextResponse.json({
      ok: true,
      ticker,
      subscribed: true,
      onlyImportant,
    });
  } catch (error) {
    console.error("Error en POST /api/shipping/[ticker]/alert:", error);
    return NextResponse.json(
      { error: "Error actualizando alerta", details: error.message },
      { status: 500 }
    );
  }
}