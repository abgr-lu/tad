// src/app/api/user/route.js
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { query } from "@/lib/db";
import { getUserPermissions } from "@/lib/permissions";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get("session_token")?.value;

    if (!token) {
      return NextResponse.json({ error: "No authenticated session" }, { status: 401 });
    }

    // 1. AUTO-LIMPIEZA EN BASE DE DATOS:
    // Si la fecha de expiración ya venció (<= NOW()), desactivamos el check automáticamente
    await query(
      `UPDATE users u
       SET
         shipping_access = CASE
           WHEN u.shipping_expires_at IS NOT NULL AND u.shipping_expires_at <= NOW() THEN false
           ELSE u.shipping_access
         END,
         mining_access = CASE
           WHEN u.mining_expires_at IS NOT NULL AND u.mining_expires_at <= NOW() THEN false
           ELSE u.mining_access
         END,
         excel_access = CASE
           WHEN u.excel_expires_at IS NOT NULL AND u.excel_expires_at <= NOW() THEN false
           ELSE u.excel_access
         END
       FROM sessions s
       WHERE u.id = s.user_id AND s.session_token = $1`,
      [token]
    );

    // 2. Consulta con los nombres reales de las columnas de expiración (*_expires_at)
    const sql = `
      SELECT 
        u.id,
        u.name,
        u.email,
        u.image,
        u.country,
        u.super,
        u.premium,
        u.subscription_ends_at,
        u.trial_starts_at,
        u.trial_ends_at,
        u.has_used_trial,
        u.shipping_access,
        u.shipping_expires_at,
        u.mining_access,
        u.mining_expires_at,
        u.excel_access,
        u.excel_expires_at
      FROM users u
      JOIN sessions s ON u.id = s.user_id
      WHERE s.session_token = $1
      LIMIT 1
    `;

    const res = await query(sql, [token]);
    const user = res.rows?.[0];

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    // 3. Evaluamos permisos con la lógica centralizada de doble condición
    const perms = getUserPermissions(user);

    return NextResponse.json({
      id: user.id,
      name: user.name,
      email: user.email,
      image: user.image,
      country: user.country,
      super: Boolean(user.super),
      trial_ends_at: user.trial_ends_at,
      // Booleanos calculados en el servidor listos para el menú lateral y candados
      hasShipping: perms.canAccessShipping,
      hasMining: perms.canAccessMining,
      hasExcel: perms.canDownloadExcel,
      isTrialActive: perms.isTrialActive,
    });
  } catch (error) {
    console.error("Error en GET /api/user:", error);
    return NextResponse.json(
      { error: "Internal server error fetching user data", details: error.message },
      { status: 500 }
    );
  }
}