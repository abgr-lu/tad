// src/app/api/shipping/route.js
import { NextResponse } from "next/server";
import { query } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    // Consultamos todas las navieras publicadas (o todas si no se ha usado el filtro)
    const sql = `
      SELECT ticker, name, exchange, segment, share_price, is_published 
      FROM shipping_company_financials 
      WHERE is_published = true OR is_published IS NULL
      ORDER BY name ASC
    `;

    const res = await query(sql);

    return NextResponse.json(res.rows || []);
  } catch (error) {
    console.error("Error al obtener navieras:", error);
    return NextResponse.json(
      { error: "Error interno al consultar navieras", details: error.message },
      { status: 500 }
    );
  }
}