// Run: npm test
import assert from 'node:assert/strict';
import { allTradesCsv, appLabel, compareCsv, dailyCsv, dashboardCsv, expiryDate, fileName, hms, num2, toCsv, tradesCsv, variantLabel, weeklyCsv } from './csv';
import { type ApiTrade, byPnl, daysOfWeek, fromApi, stats, tradesOfDay, weeks } from './metrics';
import type { Candle } from './candles';
import type { Project } from './projects';

const lines = (s: string) => s.replace(/^\ufeff/, '').trimEnd().split('\r\n');

assert.deepEqual([1128.4, 0, -0.001, -5.006, 1234567.891, NaN, null].map(num2), ['1128.40', '0.00', '0.00', '-5.01', '1234567.89', '', '']);
assert.equal(hms(3626.427), '01:00:26');
assert.deepEqual(['5/10', 'SL 5 / TP 5', 'my 5/10'].map(variantLabel), ['SL 5 / TP 10', 'SL 5 / TP 5', 'my 5/10']); // never a bare 5/10: that is a date to Excel
assert.deepEqual(['29DEC2026', 'junk', null].map(expiryDate), ['2026-12-29', 'junk', '']);
assert.equal(fileName('No Delta Multi', 'Nifty 50', '5/10', 'Trades', undefined, '2026-12-24'), 'No-Delta-Multi_Nifty-50_SL5-TP10_Trades_24-Dec-2026.csv');
assert.equal(fileName('Daily', '2026-12-28-to-2027-01-01'), 'Daily_28-Dec-2026-to-01-Jan-2027.csv');
assert.deepEqual(
  ['scalping_9.20_multi_variant_no_delta_paper', 'scalping_9.20_multi_variant_with_delta_paper_dryrun', 'scalping_9.20_no_delta_paper', 'scalping_9.20_no_delta_live_clone', 'scalping_9.20_with_delta_live'].map(appLabel),
  ['No Delta Multi', 'With Delta Multi Dry Run', 'No Delta Paper', 'No Delta Live', 'With Delta Live'],
);

// Quoting, formula text neutralised, signed numbers left alone.
assert.equal(
  toCsv<string>([['A,"b"', (r) => r], ['n', () => 1]], ['x\ny', '=1+1', '-0.80', ' pad']),
  '\ufeff"A,""b""",n\r\n"x\ny",1\r\n\'=1+1,1\r\n-0.80,1\r\n" pad",1\r\n',
);

const base: ApiTrade = {
  id: 1, variant_id: 1, user_id: 1, symbol: 'NIFTY29DEC2625450PE', option_type: 'PE', strike: '25450', qty: 65, exit_qty: 65,
  entry_price: 122.15, exit_price: 183.3, entry_at: '2026-12-24T09:20:00.577000', exit_at: '2026-12-24T10:20:27.004000',
  pnl: 3901.0927, charges: 73.6573, invested: 7939.75, exit_type: 'tp',
};
const ts = [base, { ...base, id: 2, pnl: -100, exit_type: 'sl', entry_at: '2026-12-24T11:00:00', exit_at: '2026-12-24T11:00:10' }].map(fromApi);
assert.equal(ts[0].exitSec, 10 * 3600 + 20 * 60 + 27); // the real exit second, not truncated entry + duration (…:26)

const t = lines(tradesCsv('5/10', byPnl(tradesOfDay(ts, '2026-12-24'), 'desc')));
assert.equal(t[1], 'SL 5 / TP 10,NIFTY29DEC2625450PE,PE,25450,2026-12-24,09:20:00,65,122.15,2026-12-24,10:20:27,65,183.30,TP,7939.75,73.66,3901.09,49.13,01:00:26,,,,,,,,,,,'); // no candles stored for the day: blank
assert.equal(t.length, 3);
assert.equal(lines(dailyCsv('5/5', daysOfWeek(ts, '2026-12-21')))[1], 'SL 5 / TP 5,2026-12-24,2,25450,130,25450,130,3801.09,15879.50,23.94,1,1,0,00:30:18');
assert.equal(lines(weeklyCsv('5/5', weeks(ts), () => 'Week 52'))[1], 'SL 5 / TP 5,Week 52,2026-12-21,2026-12-25,3801.09,3801.09,15879.50,23.94,2,1,1,0,00:30:18');
assert.match(lines(compareCsv([{ name: '5/5', s: stats(ts, 'daily') }], 'day'))[0], /Avg PnL per day \(₹\).*Avg Trades per day/);

const v = { id: 1, name: '5/10', is_active: true, today_pnl: -10.5, today_invested: 100, today_pct: -10.5, today_trades: 1, exit_type: 'sl' };
const p = { database: 'db', name: 'Nifty 50', expiry: '29DEC2026', active: true, admin: 'A B', open_positions: 0 } as Project;
const d = lines(dashboardCsv([{ p, v, isToday: true }, { p, v, isToday: false }], '2026-12-24'));
assert.equal(d[1], '2026-12-24,db,Nifty 50,2026-12-29,Enabled,A B,0,SL 5 / TP 10,Enabled,1,-10.50,100.00,-10.50,SL');
assert.equal(d[2], '2026-12-24,db,Nifty 50,2026-12-29,Enabled,A B,0,SL 5 / TP 10,Enabled,0,,,,'); // an older session's result is never shown as today's

const noDelta = { ...p, database: 'scalping_9.20_multi_variant_no_delta_paper', variants: [v] } as Project;
const live = { ...p, database: 'scalping_9.20_with_delta_live', name: 'NIFTY', variants: [{ ...v, name: 'SL 10 / TP 10' }] } as Project;
const allRows = [{ p: noDelta, trades: [ts[0], { ...ts[1], variantId: 9 }] }, { p: live, trades: [ts[0]] }];
const a = lines(allTradesCsv(allRows, ['No Delta Multi', 'With Delta Live']));
assert.equal(a.length, 4); // every trade once, a deleted variant's included
assert.equal(a[1], `No Delta Multi,Paper,Nifty 50,SL 5 / TP 10,Enabled,1,${t[1].slice('SL 5 / TP 10,'.length)}`);
assert.match(a[2], /^No Delta Multi,Paper,Nifty 50,Deleted variant 9,Deleted,1,/);
assert.match(a[3], /^With Delta Live,Live,Nifty 50,SL 10 \/ TP 10,Enabled,1,/);
assert.throws(() => allTradesCsv(allRows, ['No Delta Live']), /No Delta Live/); // an unreachable server is never a silent gap

// The day's index candles beside each trade: official OHLC, or the prices used at 9:20 until that is stored.
const used: Candle = {
  trade_date: '2026-12-24', index_symbol: 'Nifty 50', o915: null, h915: null, l915: null, c915: null, o920: null, h920: null, l920: null, c920: null,
  used_o915: 100, used_c915: 90.5, used_o920: 88, source: 'stream', rule: 4, option_type: 'PE',
};
const official: Candle = { ...used, o915: 100, h915: 101, l915: 90, c915: 90.75, o920: 88, h920: 95, l920: 87, c920: 94 };
const withCandle = (c: Candle) => new Map([[c.trade_date, c]]);
const tail = (row: string) => row.split(',').slice(-11).join(',');
assert.equal(tail(lines(tradesCsv('5/5', ts, withCandle(used)))[1]), '100.00,,,90.50,88.00,,,,-2.50,Used at 9:20,4');
assert.equal(tail(lines(tradesCsv('5/5', ts, withCandle(official)))[1]), '100.00,101.00,90.00,90.75,88.00,95.00,87.00,94.00,-2.75,Official,4');
// each project's own candles, never another's
const mixed = lines(allTradesCsv([{ ...allRows[0], candles: withCandle(used) }, { ...allRows[1], candles: withCandle(official) }], []));
assert.deepEqual([tail(mixed[1]), tail(mixed[3])].map((r) => r.split(',')[9]), ['Used at 9:20', 'Official']);
console.log('csv ok');
