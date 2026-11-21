// src/app/api/auth/verify-subscription/route.js
import { query } from '@/lib/db';
import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';

export async function POST(request) {
  try {
    const cookieStore = await cookies();
    const tokenCookie = cookieStore.get('session_token');
    
    if (!tokenCookie || !tokenCookie.value) {
      return NextResponse.json({ error: "No session token found in context" }, { status: 401 });
    }
    
    const tokenValue = tokenCookie.value;

    const sessionRes = await query(
      `SELECT 
        s.expires, 
        u.id,
        u.email,
        u.super, 
        u.trial_ends_at,
        u.shipping_access,
        u.shipping_expires_at,
        u.mining_access,
        u.mining_expires_at,
        u.excel_access,
        u.excel_expires_at
       FROM sessions s
       INNER JOIN users u ON s.user_id = u.id
       WHERE s.session_token = $1`,
      [tokenValue]
    );

    if (sessionRes.rows.length === 0) {
      return NextResponse.json({ error: "Active session ledger not found" }, { status: 401 });
    }

    const user = sessionRes.rows[0];
    const now = new Date();

    if (now > new Date(user.expires)) {
      return NextResponse.json({ error: "Session lifetime expired" }, { status: 401 });
    }

    const isFutureDate = (dateVal) => (dateVal ? now < new Date(dateVal) : false);
    const isSuper = Boolean(user.super);
    const isTrialActive = isFutureDate(user.trial_ends_at);

    // Shipping y Mining: permiten Free Trial o su permiso correspondiente
    const canAccessShipping =
      isSuper ||
      isTrialActive ||
      (Boolean(user.shipping_access) && isFutureDate(user.shipping_expires_at));

    const canAccessMining =
      isSuper ||
      isTrialActive ||
      (Boolean(user.mining_access) && isFutureDate(user.mining_expires_at));

    // Excel Platform: ESTRICTAMENTE Super Admin O (excel_access activo Y fecha posterior)
    const canAccessExcel =
      isSuper ||
      (Boolean(user.excel_access) && isFutureDate(user.excel_expires_at));

    return NextResponse.json(
      {
        super: isSuper,
        trial: isTrialActive,
        valid: canAccessShipping || canAccessMining || canAccessExcel,
        modules: {
          shipping: canAccessShipping,
          mining: canAccessMining,
          excel: canAccessExcel,
          trial: isTrialActive,
        },
        canAccessShipping,
        canAccessMining,
        canAccessExcel,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Critical error inside verify-subscription sentinel:", error);
    return NextResponse.json({ error: "Internal operational failure" }, { status: 500 });
  }
}