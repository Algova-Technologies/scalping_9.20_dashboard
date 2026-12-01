import { useQuery } from '@tanstack/react-query';
import { Trophy } from 'lucide-react';
import { api } from '../api';
import { scalpingFor } from '@/apps';
import { fromApi, type ApiTrade } from '../metrics';
import { hms, inr } from '../Performance';
import { fmt, tone } from '../projects';
import { LiveReload } from '../shared';

type Best = { trade: ApiTrade; pct: number; project: string; project_name: string; database: string; variant_name: string | null };

// Today's single best closed trade (highest return %) across every live and paper engine, as one
// vertical table sized for a phone screenshot. No user details on it: it is meant to be shared.
export function Component() {
  const q = useQuery({ queryKey: ['best-trade-today'], queryFn: () => api<Best | null>('/api/best-trade-today'), refetchInterval: 30_000 }); // scans every database: not every second
  const b = q.data;
  const t = b && fromApi(b.trade);
  const time = (s: string | null) => s?.slice(11, 19) ?? '—';
  const rows: [string, string][] = b && t
    ? [
        ['Strategy', scalpingFor(b.database).name],
        ['Index', b.project_name],
        ...(b.variant_name ? [['Variant (points)', b.variant_name] as [string, string]] : []),
        ['Instrument', [b.trade.symbol, b.trade.strike, b.trade.option_type].filter(Boolean).join(' ')],
        ['Quantity', String(b.trade.qty)],
        ['Entry time', time(b.trade.entry_at)],
        ['Exit time', time(b.trade.exit_at)],
        ['Duration', hms(t.durSec)],
        ['Entry price', inr(b.trade.entry_price)],
        ['Exit price', inr(b.trade.exit_price)],
        ['Invested', inr(b.trade.invested)],
        ['Charges', inr(b.trade.charges)],
        ['Net PnL', inr(b.trade.pnl)],
        ['Return', fmt(b.pct)],
      ]
    : [];
  const day = new Date().toLocaleDateString('en-GB', { timeZone: 'Asia/Kolkata', weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

  return (
    <div className="mx-auto w-full max-w-sm">
      <div className="mb-3 flex justify-end">
        <LiveReload isFetching={q.isFetching} dataUpdatedAt={q.dataUpdatedAt} onReload={() => q.refetch()} />
      </div>
      <section className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm">
        <div className="bg-emerald-50 px-5 py-5 text-center">
          <div className="flex items-center justify-center gap-2 text-sm font-semibold text-emerald-700">
            <Trophy className="size-4" /> Today's Best Trade
          </div>
          <div className="mt-0.5 text-xs text-zinc-500">{day}</div>
          {b && (
            <>
              <div className={`mt-3 text-4xl font-bold tabular-nums ${tone(b.pct)}`}>{fmt(b.pct)}</div>
              <div className={`mt-1 text-lg font-semibold tabular-nums ${tone(b.trade.pnl)}`}>{inr(b.trade.pnl)}</div>
            </>
          )}
        </div>
        {q.error ? (
          <p className="px-5 py-10 text-center text-sm text-red-600">{q.error.message}</p>
        ) : q.isPending ? (
          <p className="px-5 py-10 text-center text-sm text-zinc-400">Loading…</p>
        ) : !b ? (
          <p className="px-5 py-10 text-center text-sm text-zinc-500">No closed trades yet today.</p>
        ) : (
          <table className="w-full text-sm">
            <tbody>
              {rows.map(([k, v]) => (
                <tr key={k} className="border-t border-zinc-100">
                  <th scope="row" className="px-5 py-2.5 text-left font-normal text-zinc-500">{k}</th>
                  <td className={`px-5 py-2.5 text-right font-semibold tabular-nums ${k === 'Net PnL' ? tone(b.trade.pnl) : k === 'Return' ? tone(b.pct) : ''}`}>{v}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
