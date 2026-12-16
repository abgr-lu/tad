// src/app/api/admin/bulk-insert/route.js
import { NextResponse } from "next/server";
import { query } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function POST(request) {
  try {
    const body = await request.json();
    const { table, data } = body || {};

    if (!table || !Array.isArray(data) || data.length === 0) {
      return NextResponse.json(
        { error: "Tabla o datos inválidos o vacíos" },
        { status: 400 }
      );
    }

    // =========================================================================
    // 1. TABLA: shipping_company_financials
    //    ACTUALIZACIÓN POR TICKER (mantiene los registros y actualiza sus valores)
    // =========================================================================
    if (table === "shipping_company_financials") {
      await query("BEGIN");
      try {
        for (const row of data) {
          const ticker = String(row.ticker || "").trim().toUpperCase();
          if (!ticker) continue;

          const showNavValue =
            row.show_nav !== undefined && String(row.show_nav).trim() !== ""
              ? Number(row.show_nav) === 0
                ? 0
                : 1
              : 1;

          await query(
            `INSERT INTO shipping_company_financials (
              ticker, name, currency, segment, share_price, diluted_shares,
              other_revenues, general_expenses_q, da_q, interest_q, taxes_q,
              dividend_q0, dividend_q1, dividend_q2, dividend_q3, dividend_q4,
              dividend_policy, dividend_payout_ratio,
              capex_q1, capex_q2, capex_q3, capex_q4,
              debt_repaid_q1, debt_repaid_q2, debt_repaid_q3, debt_repaid_q4,
              fleet_value, fleet_value_q1, fleet_value_q2, fleet_value_q3, fleet_value_q4,
              fleet_adj_coefficient, total_debt, cash_and_equivalents,
              working_capital, scrubbers_value, show_nav
            ) VALUES (
              $1, $2, $3, $4, $5, $6,
              $7, $8, $9, $10, $11,
              $12, $13, $14, $15, $16,
              $17, $18,
              $19, $20, $21, $22,
              $23, $24, $25, $26,
              $27, $28, $29, $30, $31,
              $32, $33, $34,
              $35, $36, $37
            )
            ON CONFLICT (ticker) DO UPDATE SET
              name = EXCLUDED.name,
              currency = EXCLUDED.currency,
              segment = EXCLUDED.segment,
              share_price = EXCLUDED.share_price,
              diluted_shares = EXCLUDED.diluted_shares,
              other_revenues = EXCLUDED.other_revenues,
              general_expenses_q = EXCLUDED.general_expenses_q,
              da_q = EXCLUDED.da_q,
              interest_q = EXCLUDED.interest_q,
              taxes_q = EXCLUDED.taxes_q,
              dividend_q0 = EXCLUDED.dividend_q0,
              dividend_q1 = EXCLUDED.dividend_q1,
              dividend_q2 = EXCLUDED.dividend_q2,
              dividend_q3 = EXCLUDED.dividend_q3,
              dividend_q4 = EXCLUDED.dividend_q4,
              dividend_policy = EXCLUDED.dividend_policy,
              dividend_payout_ratio = EXCLUDED.dividend_payout_ratio,
              capex_q1 = EXCLUDED.capex_q1,
              capex_q2 = EXCLUDED.capex_q2,
              capex_q3 = EXCLUDED.capex_q3,
              capex_q4 = EXCLUDED.capex_q4,
              debt_repaid_q1 = EXCLUDED.debt_repaid_q1,
              debt_repaid_q2 = EXCLUDED.debt_repaid_q2,
              debt_repaid_q3 = EXCLUDED.debt_repaid_q3,
              debt_repaid_q4 = EXCLUDED.debt_repaid_q4,
              fleet_value = EXCLUDED.fleet_value,
              fleet_value_q1 = EXCLUDED.fleet_value_q1,
              fleet_value_q2 = EXCLUDED.fleet_value_q2,
              fleet_value_q3 = EXCLUDED.fleet_value_q3,
              fleet_value_q4 = EXCLUDED.fleet_value_q4,
              fleet_adj_coefficient = EXCLUDED.fleet_adj_coefficient,
              total_debt = EXCLUDED.total_debt,
              cash_and_equivalents = EXCLUDED.cash_and_equivalents,
              working_capital = EXCLUDED.working_capital,
              scrubbers_value = EXCLUDED.scrubbers_value,
              show_nav = EXCLUDED.show_nav`,
            [
              ticker,
              row.name,
              row.currency || "USD",
              row.segment || "Shipping",
              Number(row.share_price) || 0,
              Number(row.diluted_shares) || 0,
              Number(row.other_revenues) || 0,
              Number(row.general_expenses_q) || 0,
              Number(row.da_q) || 0,
              Number(row.interest_q) || 0,
              Number(row.taxes_q) || 0,
              Number(row.dividend_q0) || 0,
              Number(row.dividend_q1) || 0,
              Number(row.dividend_q2) || 0,
              Number(row.dividend_q3) || 0,
              Number(row.dividend_q4) || 0,
              row.dividend_policy || "fixed",
              Number(row.dividend_payout_ratio) || 0.5,
              Number(row.capex_q1) || 0,
              Number(row.capex_q2) || 0,
              Number(row.capex_q3) || 0,
              Number(row.capex_q4) || 0,
              Number(row.debt_repaid_q1) || 0,
              Number(row.debt_repaid_q2) || 0,
              Number(row.debt_repaid_q3) || 0,
              Number(row.debt_repaid_q4) || 0,
              Number(row.fleet_value) || 0,
              Number(row.fleet_value_q1) || 0,
              Number(row.fleet_value_q2) || 0,
              Number(row.fleet_value_q3) || 0,
              Number(row.fleet_value_q4) || 0,
              Number(row.fleet_adj_coefficient) || 0.995,
              Number(row.total_debt) || 0,
              Number(row.cash_and_equivalents) || 0,
              Number(row.working_capital) || 0,
              Number(row.scrubbers_value) || 0,
              showNavValue,
            ]
          );
        }
        await query("COMMIT");
        return NextResponse.json({ ok: true, count: data.length });
      } catch (txErr) {
        await query("ROLLBACK");
        throw txErr;
      }
    }

    // =========================================================================
    // 2. TABLA: shipping_quarterly_fleet
    //    REEMPLAZO COMPLETO ATÓMICO: borra todas las filas de la tabla e inserta
    //    desde cero las nuevas filas del CSV maestro (incluyendo pricing_unit)
    // =========================================================================
    if (table === "shipping_quarterly_fleet") {
      await query("BEGIN");
      try {
        await query(`DELETE FROM shipping_quarterly_fleet`);

        let insertedCount = 0;
        for (const row of data) {
          const compTicker = String(row.company_ticker || "").trim().toUpperCase();
          if (!compTicker || !row.quarter || !row.vessel_type) continue;

          const rawUnit = String(row.pricing_unit || "day").trim().toLowerCase();
          const pricingUnit = ["teu", "ffe", "cbm", "cbt"].includes(rawUnit)
            ? rawUnit
            : "day";

          await query(
            `INSERT INTO shipping_quarterly_fleet (
              company_ticker,
              quarter,
              quarter_order,
              vessel_type,
              vessel_count,
              operating_days,
              default_tce,
              pricing_unit,
              is_visible
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
            [
              compTicker,
              String(row.quarter).trim(),
              parseInt(row.quarter_order, 10) || 1,
              String(row.vessel_type).trim(),
              Number(row.vessel_count) || 0,
              Number(row.operating_days) || 0,
              Number(row.default_tce) || 0,
              pricingUnit,
              row.is_visible === undefined ? true : Boolean(row.is_visible),
            ]
          );
          insertedCount += 1;
        }

        await query("COMMIT");
        return NextResponse.json({
          ok: true,
          mode: "full_replace",
          insertedCount,
        });
      } catch (txErr) {
        await query("ROLLBACK");
        throw txErr;
      }
    }

    // =========================================================================
    // 3. TABLA: vv (Vessel Values)
    //    Columnas: sector, type, nb, "5", "10", "15", "20", scrap, year, week, resale
    // =========================================================================
    if (table === "vv") {
      await query("BEGIN");
      try {
        await query(`DELETE FROM vv`);

        const toNum = (val, fallback = 0) => {
          if (val === undefined || val === null) return fallback;
          const cleaned = String(val).trim().replace(",", ".");
          if (cleaned === "" || cleaned === "-") return fallback;
          const parsed = Number(cleaned);
          return Number.isFinite(parsed) ? parsed : fallback;
        };

        // Calcular semana ISO actual por si el CSV no trae year/week explícitos
        const now = new Date();
        const defaultYear = now.getFullYear();
        const startOfYear = new Date(Date.UTC(defaultYear, 0, 1));
        const defaultWeek = Math.max(
          1,
          Math.ceil(((now - startOfYear) / 86400000 + startOfYear.getUTCDay() + 1) / 7)
        );

        let insertedCount = 0;
        for (const row of data) {
          const sector = String(row.sector ?? row.SECTOR ?? "").trim();
          const type = String(row.type ?? row.TYPE ?? "").trim();
          if (!sector && !type) continue;

          const nb = toNum(row.nb ?? row.NB, 0);
          const y5 = toNum(row["5"] ?? row["5y"] ?? row["5Y"] ?? row.y5, 0);
          const y10 = toNum(row["10"] ?? row["10y"] ?? row["10Y"] ?? row.y10, 0);
          const y15 = toNum(row["15"] ?? row["15y"] ?? row["15Y"] ?? row.y15, 0);
          const y20 = toNum(row["20"] ?? row["20y"] ?? row["20Y"] ?? row.y20, 0);
          const scrap = toNum(row.scrap ?? row.SCRAP, 0);
          const year = parseInt(row.year ?? row.YEAR, 10) || defaultYear;
          const week = parseInt(row.week ?? row.WEEK, 10) || defaultWeek;
          // resale admite NULL en la tabla (YES en is_nullable)
          const resale = toNum(row.resale ?? row.RESALE, null);

          await query(
            `INSERT INTO vv (sector, type, nb, "5", "10", "15", "20", scrap, year, week, resale)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
            [sector, type, nb, y5, y10, y15, y20, scrap, year, week, resale]
          );
          insertedCount += 1;
        }

        await query("COMMIT");
        return NextResponse.json({
          ok: true,
          mode: "full_replace",
          insertedCount,
        });
      } catch (txErr) {
        await query("ROLLBACK");
        throw txErr;
      }
    }

    return NextResponse.json(
      { error: `Tabla no soportada en bulk-insert: ${table}` },
      { status: 400 }
    );
  } catch (error) {
    console.error("Error en POST /api/admin/bulk-insert:", error);
    return NextResponse.json(
      { error: "Error interno al insertar registros", details: error.message },
      { status: 500 }
    );
  }
}