// src/app/api/user/rsi-alert/route.js
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { query } from "@/lib/db";

export const dynamic = "force-dynamic";

async function getAuthenticatedUser() {
  const cookieStore = await cookies();
  const token = cookieStore.get("session_token")?.value;
  if (!token) return null;

  const res = await query(
    `SELECT u.id, u.email, COALESCE(u.rsi_alerts_enabled, FALSE) AS rsi_alerts_enabled
     FROM users u
     JOIN sessions s ON u.id = s.user_id
     WHERE s.session_token = $1
     LIMIT 1`,
    [token]
  );
  return res.rows?.[0] || null;
}

export async function GET() {
  try {
    const user = await getAuthenticatedUser();
    if (!user) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }
    return NextResponse.json({
      ok: true,
      enabled: Boolean(user.rsi_alerts_enabled),
    });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const user = await getAuthenticatedUser();
    if (!user) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const enabled = Boolean(body.enabled);

    await query(
      `UPDATE users SET rsi_alerts_enabled = $1 WHERE id = $2`,
      [enabled, user.id]
    );

    return NextResponse.json({ ok: true, enabled });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}