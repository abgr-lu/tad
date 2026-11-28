// src/app/api/admin/update-price/route.js
import { NextResponse } from "next/server";
import { query } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function POST(request) {
  try {
    const body = await request.json();
    const ticker = String(body?.ticker || "").trim().toUpperCase();
    const rawPrice = Number(body?.share_price);

    if (!ticker) {
      return NextResponse.json(
        { error: "Falta el ticker de la empresa" },
        { status: 400 }
      );
    }

    if (isNaN(rawPrice) || rawPrice <= 0) {
      return NextResponse.json(
        { error: "El precio debe ser un número mayor que 0" },
        { status: 400 }
      );
    }

    const res = await query(
      `UPDATE shipping_company_financials
       SET share_price = $1
       WHERE UPPER(ticker) = $2
       RETURNING ticker, name, currency, share_price`,
      [rawPrice, ticker]
    );

    if (!res.rows || res.rows.length === 0) {
      return NextResponse.json(
        { error: `No se encontró el ticker ${ticker} en la base de datos` },
        { status: 404 }
      );
    }

    return NextResponse.json({
      ok: true,
      updated: res.rows[0],
    });
  } catch (error) {
    console.error("Error en POST /api/admin/update-price:", error);
    return NextResponse.json(
      { error: "Error interno al actualizar el precio", details: error.message },
      { status: 500 }
    );
  }
}