// src/app/api/user/rsi-alert/route.js
import { NextResponse } from "next/server";
import { query } from "@/lib/db";

export const dynamic = "force-dynamic";

// Sustituye esta función por la forma en que obtienes al usuario logueado en tu proyecto
async function getCurrentUserEmail(request) {
  // Ejemplo si lo pasas por cabecera, cookie o helper de sesión:
  // const session = await getServerSession(authOptions);
  // return session?.user?.email || null;
  const { searchParams } = new URL(request.url);
  return searchParams.get("email") || request.headers.get("x-user-email") || null;
}

export async function GET(request) {
  try {
    const email = await getCurrentUserEmail(request);
    if (!email) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }

    const res = await query(
      `SELECT rsi_alerts_enabled FROM users WHERE LOWER(email) = LOWER($1) LIMIT 1`,
      [email]
    );
    if (!res.rows?.length) {
      return NextResponse.json({ error: "Usuario no encontrado" }, { status: 404 });
    }

    return NextResponse.json({
      ok: true,
      enabled: Boolean(res.rows[0].rsi_alerts_enabled),
    });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const body = await request.json().catch(() => ({}));
    const email = body.email || (await getCurrentUserEmail(request));
    if (!email) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }

    const enabled = Boolean(body.enabled);

    const res = await query(
      `UPDATE users
       SET rsi_alerts_enabled = $1
       WHERE LOWER(email) = LOWER($2)
       RETURNING id, email, rsi_alerts_enabled`,
      [enabled, email]
    );

    if (!res.rows?.length) {
      return NextResponse.json({ error: "Usuario no encontrado" }, { status: 404 });
    }

    return NextResponse.json({
      ok: true,
      enabled: Boolean(res.rows[0].rsi_alerts_enabled),
    });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}