// CSV exports, one builder per screen (pure, no React), tested by csv.test.ts.
// Numbers are plain (no ₹, commas or %; the unit is in the header) with money, prices and % at 2 decimals, like the screens.
// Dates are YYYY-MM-DD and times 24-hour HH:MM:SS, which Excel, LibreOffice and Sheets all read as real dates/times.
import { addDays, days, type Exits, pct, type Stats, type Trade, weeks, ymd } from './metrics';
import { type Candle, type Candles, gap, isOfficial, ohlc915, ohlc920 } from './candles';
import type { Project, VariantToday } from './projects';

type Cell = string | number | null | undefined;
export type Col<T> = [head: string, cell: (row: T) => Cell];
export type Csv = { name: string; text: string };

/** Always 2 decimals: 1128.4 → "1128.40". Never "-0.00"; blank when there is no number. */
export const num2 = (n: number | null | undefined) => (n == null || !Number.isFinite(n) ? '' : n.toFixed(2).replace(/^-(0\.00)$/, '$1'));
/** Averaged counts: at most 2 decimals, none when whole. */
const count = (n: number) => +n.toFixed(2);
const pad = (n: number) => String(n).padStart(2, '0');
export const hms = (sec: number) => {
  const t = Math.round(sec);
  return `${pad(Math.floor(t / 3600))}:${pad(Math.floor(t / 60) % 60)}:${pad(t % 60)}`;
};
// Naive IST "YYYY-MM-DDTHH:MM:SS[.ffffff]"
export const datePart = (s: string | null) => s?.slice(0, 10) ?? '';
export const timePart = (s: string | null) => s?.slice(11, 19) ?? '';
/** Variants are named "5/10" (SL/TP), which spreadsheets turn into 5 October: spelled out like the single-variant engines' name. */
export const variantLabel = (name: string) => name.replace(/^(\d+)\/(\d+)$/, 'SL $1 / TP $2');
const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
/** 29DEC2026 → 2026-12-29; anything else as is. */
export const expiryDate = (e: string | null) =>
  (e ?? '').replace(/^(\d{2})([A-Z]{3})(\d{4})$/, (all, d, m, y) => (MONTHS.includes(m) ? `${y}-${pad(MONTHS.indexOf(m) + 1)}-${d}` : all));

function field(v: Cell) {
  let s = String(v ?? '');
  // Text a spreadsheet would run as a formula (a user or variant named "=..."): neutralised. Signed numbers stay numbers.
  if (/^[=+\-@\t\r]/.test(s) && !/^[+-]?\d+(\.\d+)?$/.test(s)) s = `'${s}`;
  return /[",\r\n]|^\s|\s$/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
}
/** BOM so Excel reads UTF-8 (₹); CRLF rows per RFC 4180. */
export const toCsv = <T>(cols: Col<T>[], rows: T[]) =>
  '\ufeff' + [cols.map(([h]) => h), ...rows.map((r) => cols.map(([, cell]) => cell(r)))].map((r) => r.map(field).join(',') + '\r\n').join('');

/** Short app name read off the database's own name, so a renamed copy is never filed under another app: "No Delta Multi", "With Delta Live Dry Run". */
export const appLabel = (db: string) =>
  [db.includes('with_delta') ? 'With Delta' : 'No Delta', db.includes('multi_variant') ? 'Multi' : /_live(_|$)/.test(db) ? 'Live' : 'Paper', /_dry_?run$/.test(db) && 'Dry Run']
    .filter(Boolean)
    .join(' ');
// Dates in file names are always DD-Mmm-YYYY (user decision); inside the files they stay YYYY-MM-DD.
const nameDate = (s: string) =>
  s.replace(/(\d{4})-(\d{2})-(\d{2})/g, (_, y, m, d) => `${d}-${MONTHS[+m - 1][0]}${MONTHS[+m - 1].slice(1).toLowerCase()}-${y}`);
/** Parts joined by "_", spaces as "-": No-Delta-Multi_Nifty-50_SL20-TP60_Trades_24-Dec-2026.csv. A variant's 20/60 reads SL20-TP60. */
export const fileName = (...parts: (string | null | undefined | false)[]) =>
  `${parts
    .filter(Boolean)
    .map((p) => nameDate((p as string).trim()).replace(/^(\d+)\/(\d+)$/, 'SL$1-TP$2').replace(/[^\w.-]+/g, '-'))
    .join('_')}.csv`;
export const todayIst = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

// One column per exit type: TP, SL and FE always, then any other type the rows have.
const exitCols = <T>(rows: T[], get: (r: T) => Exits, head: (type: string) => string): Col<T>[] =>
  [...new Set(['tp', 'sl', 'fe', ...rows.flatMap((r) => Object.keys(get(r))).sort()])].map((k) => [head(k.toUpperCase()), (r) => count(get(r)[k] ?? 0)]);

// ---- screens ----
/** Dashboard: a row per project and variant. A variant without trades today has blank results, as its card shows a dash. */
export const dashboardCsv = (rows: { p: Project; v: VariantToday | null; isToday: boolean }[], date: string) => {
  type R = (typeof rows)[number];
  const traded = (f: (v: VariantToday) => Cell) => ({ v, isToday }: R) => (v && isToday && v.today_trades ? f(v) : '');
  return toCsv<R>(
    [
      ['Date', () => date],
      ['Database', ({ p }) => p.database],
      ['Project', ({ p }) => p.name],
      ['Expiry', ({ p }) => expiryDate(p.expiry)],
      ['Project Status', ({ p }) => (p.active ? 'Enabled' : 'Disabled')],
      ['Admin', ({ p }) => p.admin],
      ['Project Open Positions', ({ p }) => p.open_positions],
      ['Variant', ({ v }) => v && variantLabel(v.name)],
      ['Variant Status', ({ v }) => v && (v.is_active ? 'Enabled' : 'Disabled')],
      ['Trades Today', ({ v, isToday }) => v && (isToday ? v.today_trades : 0)],
      ['PnL Today (₹)', traded((v) => num2(v.today_pnl))],
      ['Invested Today (₹)', traded((v) => num2(v.today_invested))],
      ['PnL Today (%)', traded((v) => num2(v.today_pct))],
      ['Latest Exit', traded((v) => v.exit_type?.toUpperCase())],
    ],
    rows,
  );
};

/** Project home: a row per variant card. */
export const projectCsv = (rows: { v: VariantToday; s: Stats }[], sessionDate: string) => {
  type R = (typeof rows)[number];
  return toCsv<R>(
    [
      ['Variant', ({ v }) => variantLabel(v.name)],
      ['Status', ({ v }) => (v.is_active ? 'Enabled' : 'Disabled')],
      ['Session Date', () => sessionDate],
      ['Session Trades', ({ v }) => v.today_trades],
      ['Session PnL (₹)', ({ v }) => num2(v.today_pnl)],
      ['Session Invested (₹)', ({ v }) => num2(v.today_invested)],
      ['Session PnL (%)', ({ v }) => num2(v.today_pct)],
      ['Latest Exit', ({ v }) => v.exit_type?.toUpperCase()],
      ['Total PnL (₹)', ({ s }) => num2(s.totalPnl)],
      ['Avg PnL per Trade (₹)', ({ s }) => num2(s.avgPnl)],
      ['Avg PnL per Trade (%)', ({ s }) => num2(s.avgPct)],
      ['Avg Trade Duration', ({ s }) => hms(s.avgSec)],
      ['Avg Invested (₹)', ({ s }) => num2(s.avgInvested)],
      ['Total Trades', ({ s }) => s.total],
      ['Won', ({ s }) => s.profitable],
      ['Lost', ({ s }) => s.losing],
      ['Win Rate (%)', ({ s }) => num2(pct(s.profitable, s.total))],
      ...exitCols(rows, (r) => r.s.exits, (t) => `${t} Exits`),
    ],
    rows,
  );
};

type Week = ReturnType<typeof weeks>[number];
export const weeklyCsv = (variant: string, rows: Week[], weekLabel: (key: string) => string) =>
  toCsv<Week>(
    [
      ['Variant', () => variantLabel(variant)],
      ['Week', (r) => weekLabel(r.key)],
      ['Week Start', (r) => r.key],
      ['Week End', (r) => ymd(addDays(r.start, 4))],
      ['PnL (₹)', (r) => num2(r.pnl)],
      ['Running Total PnL (₹)', (r) => num2(r.total)],
      ['Investment (₹)', (r) => num2(r.invested)],
      ['PnL (%)', (r) => num2(r.pct)],
      ['No. of Trades', (r) => r.trades],
      ...exitCols(rows, (r) => r.exits, (t) => `${t} Exits`),
      ['Avg Trade Duration', (r) => hms(r.avgSec)],
    ],
    rows,
  );

// The day's index candles: used-at-09:20 prices stand in until the official OHLC is stored (Candle Data says which).
const candleCols = <T>(get: (r: T) => Candle | undefined): Col<T>[] => [
  ...([['9:15', ohlc915], ['9:20', ohlc920]] as const).flatMap(([at, ohlc]) =>
    ['Open', 'High', 'Low', 'Close'].map((k, i): Col<T> => [
      `${at} ${k}`,
      (r) => {
        const c = get(r);
        return c && num2(ohlc(c)[i]);
      },
    ]),
  ),
  [
    'Gap',
    (r) => {
      const c = get(r);
      return c && num2(gap(c));
    },
  ],
  [
    'Candle Data',
    (r) => {
      const c = get(r);
      return c && (isOfficial(c) ? 'Official' : 'Used at 9:20');
    },
  ],
  ['Signal Rule', (r) => get(r)?.rule],
];

type Day = ReturnType<typeof days>[number];
export const dailyCsv = (variant: string, rows: Day[]) =>
  toCsv<Day>(
    [
      ['Variant', () => variantLabel(variant)],
      ['Date', (r) => r.date],
      ['No. of Trades', (r) => r.trades],
      ['Entry Strike', (r) => r.entryStrike],
      ['Entry Qty', (r) => r.entryQty],
      ['Exit Strike', (r) => r.exitStrike],
      ['Exit Qty', (r) => r.exitQty],
      ['PnL (₹)', (r) => num2(r.pnl)],
      ['Invested (₹)', (r) => num2(r.invested)],
      ['PnL (%)', (r) => num2(pct(r.pnl, r.invested))],
      ...exitCols(rows, (r) => r.exits, (t) => `${t} Exits`),
      ['Avg Trade Duration', (r) => hms(r.avgSec)],
    ],
    rows,
  );

const tradeCols: Col<Trade>[] = [
  ['Symbol', (t) => t.symbol],
  ['Option Type', (t) => t.type],
  ['Strike', (t) => t.strike],
  ['Entry Date', (t) => datePart(t.entryAt)],
  ['Entry Time', (t) => timePart(t.entryAt)],
  ['Entry Qty', (t) => t.qty],
  ['Entry Price (₹)', (t) => num2(t.entryPrice)],
  ['Exit Date', (t) => datePart(t.exitAt)],
  ['Exit Time', (t) => timePart(t.exitAt)],
  ['Exit Qty', (t) => t.exitQty],
  ['Exit Price (₹)', (t) => (t.exitAt ? num2(t.exitPrice) : '')],
  ['Exit Type', (t) => t.exitType?.toUpperCase()],
  ['Invested (₹)', (t) => num2(t.invested)],
  ['Charges (₹)', (t) => num2(t.charges)],
  ['Net PnL (₹)', (t) => num2(t.pnl)],
  ['Net PnL (%)', (t) => num2(pct(t.pnl, t.invested))],
  ['Duration', (t) => (t.exitAt ? hms(t.durSec) : '')],
];
/** The day a trade was entered: the day whose candles gave its signal. */
const entryDay = (t: Trade) => datePart(t.entryAt);
export const tradesCsv = (variant: string, rows: Trade[], candles?: Candles) =>
  toCsv<Trade>([['Variant', () => variantLabel(variant)], ...tradeCols, ...candleCols<Trade>((t) => candles?.get(entryDay(t)))], rows);
/** Every app, index and variant in one file: a row per closed trade, in dashboard order. Throws rather than leave out an app in `expected`. */
export const allTradesCsv = (rows: { p: Project; trades: Trade[]; candles?: Candles }[], expected: string[]) => {
  const missing = expected.filter((a) => !rows.some(({ p }) => appLabel(p.database) === a));
  if (missing.length) throw new Error(`no data from ${missing.join(', ')}, so the file would be incomplete`);
  type R = { p: Project; v?: VariantToday; t: Trade; candles?: Candles };
  return toCsv<R>(
    [
      ['App', ({ p }) => appLabel(p.database)],
      ['Mode', ({ p }) => (appLabel(p.database).includes('Live') ? 'Live' : 'Paper')],
      ['Index', ({ p }) => (p.name === 'NIFTY' ? 'Nifty 50' : p.name)], // the single-variant engines' name for it: one index, one name to filter on
      ['Variant', ({ v, t }) => (v ? variantLabel(v.name) : `Deleted variant ${t.variantId ?? ''}`.trim())],
      ['Variant Status', ({ p, v }) => (!v ? 'Deleted' : p.active && v.is_active ? 'Enabled' : 'Disabled')],
      ['User ID', ({ t }) => t.userId],
      ...tradeCols.map(([head, cell]): Col<R> => [head, ({ t }) => cell(t)]),
      ...candleCols<R>(({ t, candles }) => candles?.get(entryDay(t))),
    ],
    rows.flatMap(({ p, trades, candles }) =>
      p.variants
        .map((v) => ({ v: v as VariantToday | undefined, ts: trades.filter((t) => t.variantId === v.id) }))
        .concat({ v: undefined, ts: trades.filter((t) => !p.variants.some((v) => v.id === t.variantId)) })
        .flatMap(({ v, ts }) => ts.map((t) => ({ p, v, t, candles }))),
    ),
  );
};
/** Today's best trade: one row. */
export const bestCsv = (b: { project_name: string; database: string; variant_name: string | null }, t: Trade) =>
  toCsv<Trade>([['Index', () => b.project_name], ['Database', () => b.database], ['Variant', () => variantLabel(b.variant_name ?? '')], ...tradeCols], [t]);

/** per: the unit counts are averaged over ("day"), or undefined for plain totals. */
export const compareCsv = (rows: { name: string; s: Stats }[], per: string | undefined) => {
  const n = (what: string) => (per ? `Avg ${what} per ${per}` : what);
  const unit = per ?? 'trade';
  return toCsv<(typeof rows)[number]>(
    [
      ['Variant', (r) => variantLabel(r.name)],
      [`Avg PnL per ${unit} (₹)`, ({ s }) => num2(s.avgPnl)],
      [`Avg PnL per ${unit} (%)`, ({ s }) => num2(s.avgPct)],
      ['Avg Trade Duration', ({ s }) => hms(s.avgSec)],
      [`Avg Invested per ${unit} (₹)`, ({ s }) => num2(s.avgInvested)],
      [n('Trades'), ({ s }) => count(s.tradesPer)],
      [n('Losing Trades'), ({ s }) => count(s.losingTradesPer)],
      [n('Profitable Trades'), ({ s }) => count(s.profitableTradesPer)],
      ...exitCols(rows, (r) => r.s.exits, (t) => n(`${t} Exits`)),
    ],
    rows,
  );
};
