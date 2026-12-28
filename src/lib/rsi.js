// src/lib/rsi.js

/**
 * Calcula el RSI (14) usando el método de Wilder (RMA).
 * @param {number[]} closes - Array de precios de cierre ordenados del más antiguo al más reciente.
 * @param {number} period - Periodo estándar: 14.
 * @returns {number|null} RSI redondeado a 2 decimales, o null si no hay suficientes datos.
 */
export function calculateWilderRSI(closes, period = 14) {
  if (!Array.isArray(closes) || closes.length < period + 1) {
    return null;
  }

  let gains = 0;
  let losses = 0;

  // Media simple inicial de los primeros `period` cambios
  for (let i = 1; i <= period; i++) {
    const diff = Number(closes[i]) - Number(closes[i - 1]);
    if (diff >= 0) {
      gains += diff;
    } else {
      losses += Math.abs(diff);
    }
  }

  let avgGain = gains / period;
  let avgLoss = losses / period;

  // Suavizado de Wilder para el resto del histórico
  for (let i = period + 1; i < closes.length; i++) {
    const diff = Number(closes[i]) - Number(closes[i - 1]);
    const gain = diff > 0 ? diff : 0;
    const loss = diff < 0 ? Math.abs(diff) : 0;

    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;
  }

  if (avgLoss === 0) {
    return avgGain === 0 ? 50 : 100;
  }

  const rs = avgGain / avgLoss;
  const rsi = 100 - 100 / (1 + rs);
  return Math.round(rsi * 100) / 100;
}