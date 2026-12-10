// src/app/api/admin/price-status/route.js
import { NextResponse } from "next/server";
import { query } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const res = await query(`
      SELECT
        ticker,
        currency,
        share_price,
        price_updated_at
      FROM shipping_company_financials
      ORDER BY price_updated_at DESC NULLS LAST, ticker ASC
    `);

    return NextResponse.json({
      ok: true,
      serverTime: new Date().toISOString(),
      rows: res.rows || [],
    });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error.message },
      { status: 500 }
    );
  }
}