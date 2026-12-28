// src/app/dashboard/mining/page.jsx
import Link from "next/link";
import { query } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function MiningIndexPage() {
  const companiesRes = await query(
    `SELECT
       c.ticker,
       c.exchange,
       c.name,
       c.country,
       c.currency,
       c.share_price,
       c.shares_outstanding,
       c.cash_and_equivalents,
       c.total_debt,
       c.rsi_14,
       COALESCE(SUM(p.gold_ounces), 0) AS total_gold_oz,
       COUNT(p.id) AS project_count
     FROM mining_companies c
     LEFT JOIN mining_projects p
       ON UPPER(p.company_ticker) = UPPER(c.ticker)
     WHERE c.is_published = TRUE
     GROUP BY c.id
     ORDER BY c.name ASC`
  );

  const companies = companiesRes.rows || [];

  const formatMillions = (val) => {
    const n = Number(val || 0);
    return `$${(n / 1e6).toFixed(1)}M`;
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto animate-fade-in pb-10">
      {/* CABECERA */}
      <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-blue-600 dark:text-blue-400 block mb-1">
            Mining Module
          </span>
          <h1 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900 dark:text-white uppercase italic">
            Mining Companies Directory
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Select a company to explore 10-year production forecasts, AISC sensitivity, and Free Cash Flow valuation.
          </p>
        </div>
        <Link
          href="/dashboard"
          className="text-xs font-bold text-slate-500 dark:text-slate-400 hover:text-blue-600 dark:hover:text-white uppercase tracking-wider transition-colors self-start sm:self-center"
        >
          ← Back to Dashboard
        </Link>
      </div>

      {/* TABLA / DIRECTORIO */}
      <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-100 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 font-black uppercase text-[10px] sm:text-[11px]">
                <th className="py-3.5 px-4">Company</th>
                <th className="py-3.5 px-4">Ticker</th>
                <th className="py-3.5 px-4 text-right">Price</th>
                <th className="py-3.5 px-4 text-right">Market Cap</th>
                <th className="py-3.5 px-4 text-right">EV</th>
                <th className="py-3.5 px-4 text-right">Projects</th>
                <th className="py-3.5 px-4 text-right">RSI-14</th>
                <th className="py-3.5 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800/60 font-mono tabular-nums">
              {companies.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="py-10 px-4 text-center text-sm text-slate-500 dark:text-slate-400 font-sans"
                  >
                    No published mining companies yet.
                  </td>
                </tr>
              ) : (
                companies.map((c) => {
                  const price = Number(c.share_price || 0);
                  const shares = Number(c.shares_outstanding || 0);
                  const debt = Number(c.total_debt || 0);
                  const cash = Number(c.cash_and_equivalents || 0);
                  const marketCap = price * shares;
                  const ev = marketCap + debt - cash;
                  const rsi = c.rsi_14 !== null && c.rsi_14 !== undefined ? Number(c.rsi_14) : null;

                  return (
                    <tr
                      key={c.ticker}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-3.5 px-4 font-sans font-bold text-slate-900 dark:text-white">
                        {c.name}
                        {c.country ? (
                          <span className="block text-[10px] font-medium text-slate-500 dark:text-slate-400">
                            {c.country}
                          </span>
                        ) : null}
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="font-bold text-blue-600 dark:text-blue-400">
                          {c.ticker}
                        </span>
                        {c.exchange ? (
                          <span className="ml-1.5 text-[10px] text-slate-400">
                            {c.exchange}
                          </span>
                        ) : null}
                      </td>
                      <td className="py-3.5 px-4 text-right font-bold text-slate-900 dark:text-white">
                        ${price.toFixed(2)}
                      </td>
                      <td className="py-3.5 px-4 text-right text-slate-700 dark:text-slate-300">
                        {formatMillions(marketCap)}
                      </td>
                      <td className="py-3.5 px-4 text-right text-slate-700 dark:text-slate-300">
                        {formatMillions(ev)}
                      </td>
                      <td className="py-3.5 px-4 text-right text-slate-600 dark:text-slate-400">
                        {c.project_count}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        {rsi !== null ? (
                          <span
                            className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                              rsi <= 30
                                ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                                : rsi >= 70
                                ? "bg-rose-500/15 text-rose-600 dark:text-rose-400"
                                : "text-slate-600 dark:text-slate-300"
                            }`}
                          >
                            {rsi.toFixed(1)}
                          </span>
                        ) : (
                          <span className="text-slate-400">-</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right font-sans">
                        <Link
                          href={`/dashboard/mining/${encodeURIComponent(c.ticker)}`}
                          className="inline-flex items-center px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold transition-colors"
                        >
                          Open Model →
                        </Link>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}