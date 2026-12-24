// The day's 09:15 and 09:20 index candles behind each trade (GET /signal_candles): one row per project and day,
// shared by every variant. Pure helpers, tested by csv.test.ts.
export type Candle = {
  trade_date: string; // YYYY-MM-DD
  index_symbol: string;
  // official OHLC, stored after the close (15:35)
  o915: number | null;
  h915: number | null;
  l915: number | null;
  c915: number | null;
  o920: number | null;
  h920: number | null;
  l920: number | null;
  c920: number | null;
  // what the engine decided on at 09:20; null on days filled in later
  used_o915: number | null;
  used_c915: number | null;
  used_o920: number | null;
  source: string | null; // stream | candle_api
  rule: number | null; // 1..4, 0 = no trade
  option_type: string | null;
};
export type Candles = Map<string, Candle>; // by trade_date

/** [open, high, low, close] of each candle: official when stored, else the prices used at 09:20 (no high/low yet). */
export const ohlc915 = (c: Candle) => (c.o915 === null ? [c.used_o915, null, null, c.used_c915] : [c.o915, c.h915, c.l915, c.c915]);
export const ohlc920 = (c: Candle) => (c.o920 === null ? [c.used_o920, null, null, null] : [c.o920, c.h920, c.l920, c.c920]);
/** 9:20 open minus 9:15 close, in points: positive = opened higher. Null when either is missing. */
export const gap = (c: Candle) => {
  const close = ohlc915(c)[3];
  const open = ohlc920(c)[0];
  return close === null || open === null ? null : Math.round((open - close) * 100) / 100;
};
export const isOfficial = (c: Candle) => c.o920 !== null;
