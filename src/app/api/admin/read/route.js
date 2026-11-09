// src/app/api/admin/read/route.js
import { query } from '@/lib/db';
import { NextResponse } from 'next/server';

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  let table = searchParams.get('table');
  
  const limit = parseInt(searchParams.get('limit')) || 50;
  const offset = parseInt(searchParams.get('offset')) || 0;
  const search = searchParams.get('search') || "";

  if (table === 'vvalues') table = 'vv';

  try {
    let sql = "";
    let values = [];
    const searchTerm = `%${search}%`;

    // 1. SPECIFIC LOGIC FOR VSALES
    if (table === 'vsales') {
      sql = `
        SELECT * FROM "vsales" 
        WHERE (
          name ILIKE $1 OR 
          type ILIKE $1 OR 
          buyer ILIKE $1 OR 
          yard ILIKE $1 OR 
          country ILIKE $1 OR 
          sector::text ILIKE $1
        )
        ORDER BY year_r DESC, week DESC, id DESC
        LIMIT $2 OFFSET $3
      `;
      values = [searchTerm, limit, offset];
    } 
    // 2. SEARCH LOGIC FOR SHORTS
    else if (table === 'shorts') {
      sql = `
        SELECT * FROM "shorts"
        WHERE (symbol ILIKE $1 OR company ILIKE $1)
        ORDER BY id DESC
        LIMIT $2 OFFSET $3
      `;
      values = [searchTerm, limit, offset];
    }
    // 3. SEARCH LOGIC FOR VV AND OB
    else if (table === 'vv' || table === 'ob') {
      sql = `
        SELECT * FROM "${table}"
        WHERE (type ILIKE $1 OR sector::text ILIKE $1)
        ORDER BY id DESC
        LIMIT $2 OFFSET $3
      `;
      values = [searchTerm, limit, offset];
    }
    // 4. ORDENACIÓN PARA TABLAS DE SHIPPING Y MINERÍA INTERACTIVAS
    else if (table === 'shipping_quarterly_fleet') {
      sql = `SELECT * FROM "shipping_quarterly_fleet" ORDER BY company_ticker ASC, quarter_order ASC, vessel_type ASC LIMIT $1 OFFSET $2`;
      values = [limit, offset];
    }
    else if (table === 'mining_project_forecasts') {
      sql = `SELECT * FROM "mining_project_forecasts" ORDER BY company_ticker ASC, project_name ASC, forecast_year ASC LIMIT $1 OFFSET $2`;
      values = [limit, offset];
    }
    // 5. FALLBACK FOR ANY OTHER TABLE
    else {
      sql = `SELECT * FROM "${table}" ORDER BY id DESC LIMIT $1 OFFSET $2`;
      values = [limit, offset];
    }

    const res = await query(sql, values);
    return NextResponse.json(res.rows);
  } catch (e) {
    console.error("READ API ERROR:", e);
    return NextResponse.json([]); 
  }
}