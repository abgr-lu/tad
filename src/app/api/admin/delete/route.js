// src/app/api/admin/delete/route.js
import { query } from '@/lib/db';
import { NextResponse } from 'next/server';

async function handleDeleteRequest(request) {
  try {
    const { table, id } = await request.json();

    if (!table || id === undefined || id === null || id === "") {
      return NextResponse.json(
        { error: "Faltan parámetros (table o id)" },
        { status: 400 }
      );
    }

    const targetTable = table === "vvalues" ? "vv" : table;

    const ALLOWED_TABLES = [
      "vv",
      "shorts",
      "ob",
      "vsales",
      "companies",
      "users",
      "shipping_company_financials",
      "shipping_quarterly_fleet",
      "mining_companies",
      "mining_projects",
      "mining_project_forecasts",
      "download_logs",
    ];

    if (!ALLOWED_TABLES.includes(targetTable)) {
      return NextResponse.json(
        { error: `Tabla no permitida: ${targetTable}` },
        { status: 403 }
      );
    }

    let sql = "";
    const isNumericId = !isNaN(Number(id));

    if (
      (targetTable === "shipping_company_financials" || targetTable === "mining_companies") &&
      !isNumericId
    ) {
      sql = `DELETE FROM "${targetTable}" WHERE UPPER(ticker) = UPPER($1) RETURNING *`;
    } else {
      sql = `DELETE FROM "${targetTable}" WHERE id = $1 RETURNING *`;
    }

    const res = await query(sql, [id]);

    if (res.rowCount === 0) {
      return NextResponse.json(
        { error: "No se encontró el registro" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Registro eliminado correctamente",
    });
  } catch (error) {
    console.error("DELETE API ERROR:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(request) {
  return handleDeleteRequest(request);
}

export async function DELETE(request) {
  return handleDeleteRequest(request);
}