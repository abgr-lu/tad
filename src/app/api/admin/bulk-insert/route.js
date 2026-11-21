// src/app/api/admin/bulk-insert/route.js
import { NextResponse } from "next/server";
import { query } from "@/lib/db";

export async function POST(request) {
  try {
    const { table, data } = await request.json();

    if (!table || !Array.isArray(data) || data.length === 0) {
      return NextResponse.json({ error: "Datos inválidos o vacíos" }, { status: 400 });
    }

    // 1. FILTRO DE SEGURIDAD SEGÚN LA TABLA
    const cleanData = data.filter((item) => {
      if (table === "shorts") {
        return item.symbol && String(item.symbol).trim() !== "";
      }
      if (table === "shipping_company_financials" || table === "mining_companies") {
        return item.ticker && String(item.ticker).trim() !== "";
      }
      if (table === "shipping_quarterly_fleet") {
        return item.company_ticker && item.quarter && item.vessel_type;
      }
      if (table === "mining_projects") {
        return item.company_ticker && item.project_name;
      }
      if (table === "mining_project_forecasts") {
        return item.company_ticker && item.project_name && item.forecast_year;
      }
      return item.sector && String(item.sector).trim() !== "";
    });

    if (cleanData.length === 0) {
      return NextResponse.json(
        { error: "No hay registros válidos. Revisa las columnas del CSV." },
        { status: 400 }
      );
    }

    let columns = "";
    let conflictTarget = "";
    let updateSet = "";
    let placeholdersPerRow = 0;

    // 2. DEFINICIÓN DE COLUMNAS POR TABLA
    if (table === "shorts") {
      columns = "company, symbol, market, current_short, previous_short, outstanding, float, av_vol, date";
      conflictTarget = "(symbol, date)";
      updateSet =
        "current_short=EXCLUDED.current_short, previous_short=EXCLUDED.previous_short, outstanding=EXCLUDED.outstanding, float=EXCLUDED.float, av_vol=EXCLUDED.av_vol, company=EXCLUDED.company, market=EXCLUDED.market";
      placeholdersPerRow = 9;
    } else if (table === "vv") {
      columns = 'sector, type, nb, "5", "10", "15", "20", scrap, year, week, resale';
      conflictTarget = "(type, year, week)";
      updateSet =
        'nb=EXCLUDED.nb, "5"=EXCLUDED."5", "10"=EXCLUDED."10", "15"=EXCLUDED."15", "20"=EXCLUDED."20", scrap=EXCLUDED.scrap, sector=EXCLUDED.sector, resale=EXCLUDED.resale';
      placeholdersPerRow = 11;
    } else if (table === "ob") {
      columns = 'sector, type, "2025", "2026", "2027", "2028", beyond';
      conflictTarget = "(sector, type)";
      updateSet =
        '"2025"=EXCLUDED."2025", "2026"=EXCLUDED."2026", "2027"=EXCLUDED."2027", "2028"=EXCLUDED."2028", beyond=EXCLUDED.beyond';
      placeholdersPerRow = 7;
    } else if (table === "vsales") {
      columns =
        "sector, type, name, dwt, year_b, yard, country, buyer, price, scrubber, comments, year_r, week, status";
      conflictTarget = "(name, year_r, week)";
      updateSet =
        "sector=EXCLUDED.sector, type=EXCLUDED.type, dwt=EXCLUDED.dwt, year_b=EXCLUDED.year_b, yard=EXCLUDED.yard, country=EXCLUDED.country, buyer=EXCLUDED.buyer, price=EXCLUDED.price, scrubber=EXCLUDED.scrubber, comments=EXCLUDED.comments, status=EXCLUDED.status";
      placeholdersPerRow = 14;
    }
    // --- TABLAS DE SHIPPING INTERACTIVO (36 COLUMNAS CON CURRENCY, OTHER_REVENUES Y FLEET_VALUE_Q1..Q4) ---
    else if (table === "shipping_company_financials") {
      columns =
        "ticker, name, currency, segment, share_price, diluted_shares, other_revenues, general_expenses_q, da_q, interest_q, taxes_q, dividend_q0, dividend_q1, dividend_q2, dividend_q3, dividend_q4, dividend_policy, dividend_payout_ratio, capex_q1, capex_q2, capex_q3, capex_q4, debt_repaid_q1, debt_repaid_q2, debt_repaid_q3, debt_repaid_q4, fleet_value, fleet_value_q1, fleet_value_q2, fleet_value_q3, fleet_value_q4, fleet_adj_coefficient, total_debt, cash_and_equivalents, working_capital, scrubbers_value";
      conflictTarget = "(ticker)";
      updateSet =
        "name=EXCLUDED.name, currency=EXCLUDED.currency, segment=EXCLUDED.segment, share_price=EXCLUDED.share_price, diluted_shares=EXCLUDED.diluted_shares, other_revenues=EXCLUDED.other_revenues, general_expenses_q=EXCLUDED.general_expenses_q, da_q=EXCLUDED.da_q, interest_q=EXCLUDED.interest_q, taxes_q=EXCLUDED.taxes_q, dividend_q0=EXCLUDED.dividend_q0, dividend_q1=EXCLUDED.dividend_q1, dividend_q2=EXCLUDED.dividend_q2, dividend_q3=EXCLUDED.dividend_q3, dividend_q4=EXCLUDED.dividend_q4, dividend_policy=EXCLUDED.dividend_policy, dividend_payout_ratio=EXCLUDED.dividend_payout_ratio, capex_q1=EXCLUDED.capex_q1, capex_q2=EXCLUDED.capex_q2, capex_q3=EXCLUDED.capex_q3, capex_q4=EXCLUDED.capex_q4, debt_repaid_q1=EXCLUDED.debt_repaid_q1, debt_repaid_q2=EXCLUDED.debt_repaid_q2, debt_repaid_q3=EXCLUDED.debt_repaid_q3, debt_repaid_q4=EXCLUDED.debt_repaid_q4, fleet_value=EXCLUDED.fleet_value, fleet_value_q1=EXCLUDED.fleet_value_q1, fleet_value_q2=EXCLUDED.fleet_value_q2, fleet_value_q3=EXCLUDED.fleet_value_q3, fleet_value_q4=EXCLUDED.fleet_value_q4, fleet_adj_coefficient=EXCLUDED.fleet_adj_coefficient, total_debt=EXCLUDED.total_debt, cash_and_equivalents=EXCLUDED.cash_and_equivalents, working_capital=EXCLUDED.working_capital, scrubbers_value=EXCLUDED.scrubbers_value, updated_at=NOW()";
      placeholdersPerRow = 36;
    } else if (table === "shipping_quarterly_fleet") {
      columns =
        "company_ticker, quarter, quarter_order, vessel_type, vessel_count, operating_days, default_tce, is_visible";
      conflictTarget = "(company_ticker, quarter, vessel_type)";
      updateSet =
        "quarter_order=EXCLUDED.quarter_order, vessel_count=EXCLUDED.vessel_count, operating_days=EXCLUDED.operating_days, default_tce=EXCLUDED.default_tce, is_visible=EXCLUDED.is_visible";
      placeholdersPerRow = 8;
    }
    // --- TABLAS DE MINERAS INTERACTIVO ---
    else if (table === "mining_companies") {
      columns =
        "ticker, exchange, name, country, currency, share_price, shares_outstanding, cash_and_equivalents, total_debt, gold_default, silver_default, tax_rate_default";
      conflictTarget = "(ticker)";
      updateSet =
        "exchange=EXCLUDED.exchange, name=EXCLUDED.name, country=EXCLUDED.country, currency=EXCLUDED.currency, share_price=EXCLUDED.share_price, shares_outstanding=EXCLUDED.shares_outstanding, cash_and_equivalents=EXCLUDED.cash_and_equivalents, total_debt=EXCLUDED.total_debt, gold_default=EXCLUDED.gold_default, silver_default=EXCLUDED.silver_default, tax_rate_default=EXCLUDED.tax_rate_default, updated_at=NOW()";
      placeholdersPerRow = 12;
    } else if (table === "mining_projects") {
      columns =
        "company_ticker, project_name, country, operating_status, main_mineral, ownership_pct, display_order, gold_ounces, silver_ounces, other_metals_usd";
      conflictTarget = "(company_ticker, project_name)";
      updateSet =
        "country=EXCLUDED.country, operating_status=EXCLUDED.operating_status, main_mineral=EXCLUDED.main_mineral, ownership_pct=EXCLUDED.ownership_pct, display_order=EXCLUDED.display_order, gold_ounces=EXCLUDED.gold_ounces, silver_ounces=EXCLUDED.silver_ounces, other_metals_usd=EXCLUDED.other_metals_usd";
      placeholdersPerRow = 10;
    } else if (table === "mining_project_forecasts") {
      columns =
        "company_ticker, project_name, forecast_year, production_oz, is_already_aueq, aisc_usd, growth_capex_usd";
      conflictTarget = "(company_ticker, project_name, forecast_year)";
      updateSet =
        "production_oz=EXCLUDED.production_oz, is_already_aueq=EXCLUDED.is_already_aueq, aisc_usd=EXCLUDED.aisc_usd, growth_capex_usd=EXCLUDED.growth_capex_usd";
      placeholdersPerRow = 7;
    } else {
      return NextResponse.json({ error: "Tabla no permitida" }, { status: 403 });
    }

    // 3. ARMADO DE VALORES SQL
    const values = [];
    const rowsSql = cleanData
      .map((item, rowIndex) => {
        const offset = rowIndex * placeholdersPerRow;
        if (table === "shorts") {
          values.push(
            item.company,
            item.symbol,
            item.market,
            item.current_short,
            item.previous_short,
            item.outstanding,
            item.float,
            item.av_vol,
            item.date
          );
        } else if (table === "vv") {
          values.push(
            item.sector,
            item.type,
            item.nb,
            item["5"],
            item["10"],
            item["15"],
            item["20"],
            item.scrap,
            item.year,
            item.week,
            item.resale
          );
        } else if (table === "ob") {
          values.push(
            item.sector,
            item.type,
            item["2025"],
            item["2026"],
            item["2027"],
            item["2028"],
            item.beyond
          );
        } else if (table === "vsales") {
          values.push(
            item.sector,
            item.type,
            item.name,
            item.dwt,
            item.year_b,
            item.yard,
            item.country,
            item.buyer,
            item.price,
            item.scrubber,
            item.comments,
            item.year_r,
            item.week,
            item.status
          );
        } else if (table === "shipping_company_financials") {
          const fallbackFv = Number(item.fleet_value) || 0;
          const fvQ1 = item.fleet_value_q1 !== undefined ? Number(item.fleet_value_q1) : fallbackFv;
          const fvQ2 = item.fleet_value_q2 !== undefined ? Number(item.fleet_value_q2) : fvQ1;
          const fvQ3 = item.fleet_value_q3 !== undefined ? Number(item.fleet_value_q3) : fvQ2;
          const fvQ4 = item.fleet_value_q4 !== undefined ? Number(item.fleet_value_q4) : fvQ3;

          values.push(
            item.ticker,
            item.name,
            item.currency || "USD",
            item.segment,
            item.share_price,
            item.diluted_shares,
            Number(item.other_revenues) || 0,
            item.general_expenses_q,
            item.da_q,
            item.interest_q,
            item.taxes_q,
            item.dividend_q0,
            item.dividend_q1,
            item.dividend_q2,
            item.dividend_q3,
            item.dividend_q4,
            item.dividend_policy || "fixed",
            item.dividend_payout_ratio ?? 0.5,
            item.capex_q1,
            item.capex_q2,
            item.capex_q3,
            item.capex_q4,
            item.debt_repaid_q1,
            item.debt_repaid_q2,
            item.debt_repaid_q3,
            item.debt_repaid_q4,
            fvQ1,
            fvQ1,
            fvQ2,
            fvQ3,
            fvQ4,
            item.fleet_adj_coefficient,
            item.total_debt,
            item.cash_and_equivalents,
            item.working_capital,
            item.scrubbers_value
          );
        } else if (table === "shipping_quarterly_fleet") {
          values.push(
            item.company_ticker,
            item.quarter,
            item.quarter_order,
            item.vessel_type,
            item.vessel_count,
            item.operating_days,
            item.default_tce,
            item.is_visible
          );
        } else if (table === "mining_companies") {
          values.push(
            item.ticker,
            item.exchange,
            item.name,
            item.country,
            item.currency,
            item.share_price,
            item.shares_outstanding,
            item.cash_and_equivalents,
            item.total_debt,
            item.gold_default,
            item.silver_default,
            item.tax_rate_default
          );
        } else if (table === "mining_projects") {
          values.push(
            item.company_ticker,
            item.project_name,
            item.country,
            item.operating_status,
            item.main_mineral,
            item.ownership_pct,
            item.display_order,
            item.gold_ounces,
            item.silver_ounces,
            item.other_metals_usd
          );
        } else if (table === "mining_project_forecasts") {
          values.push(
            item.company_ticker,
            item.project_name,
            item.forecast_year,
            item.production_oz,
            item.is_already_aueq,
            item.aisc_usd,
            item.growth_capex_usd
          );
        }

        const placeholders = Array.from(
          { length: placeholdersPerRow },
          (_, i) => `$${offset + i + 1}`
        ).join(", ");
        return `(${placeholders})`;
      })
      .join(", ");

    const sql = `INSERT INTO ${table} (${columns}) VALUES ${rowsSql} ON CONFLICT ${conflictTarget} DO UPDATE SET ${updateSet};`;
    await query(sql, values);

    return NextResponse.json({
      success: true,
      message: `Procesados ${cleanData.length} registros en ${table}`,
    });
  } catch (error) {
    console.error("Error en bulk-insert:", error);
    return NextResponse.json(
      { error: "Error de servidor", details: error.message },
      { status: 500 }
    );
  }
}