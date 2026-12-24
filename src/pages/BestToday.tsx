import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Maximize2, Minimize2 } from 'lucide-react';
import logo from '../assets/logo.png';
import { api } from '../api';
import { fromApi, type ApiTrade } from '../metrics';
import { bestCsv, fileName } from '../csv';
import { inr } from '../Performance';
import { LiveReload } from '../shared';
import { fmt, tone } from '../projects';

type Best = { trade: ApiTrade; pct: number; project: string; project_name: string; database: string; variant_name: string | null };

// Older Safari (incl. iPad) only has the webkit-prefixed Fullscreen API.
type WebkitDoc = Document & { webkitFullscreenElement?: Element | null; webkitExitFullscreen?: () => void };
type WebkitEl = HTMLElement & { webkitRequestFullscreen?: () => void };
const fsElement = () => document.fullscreenElement ?? (document as WebkitDoc).webkitFullscreenElement ?? null;

const dur = (sec: number) => {
  const s = Math.round(sec), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
  return `${h ? `${h} hr ` : ''}${s >= 60 ? `${m} min ` : ''}${s % 60} sec`;
};

const heroTone = (n: number) => (n > 0 ? 'text-emerald-300' : n < 0 ? 'text-red-300' : 'text-[#fff]');

// Today's single best closed trade (highest return %) across every live and paper engine, as one
// vertical table sized for a phone screenshot. No user details on it: it is meant to be shared.
export function Component() {
  const q = useQuery({ queryKey: ['best-trade-today'], queryFn: () => api<Best | null>('/api/best-trade-today'), refetchInterval: 30_000 }); // scans every database: not every second
  const b = q.data;
  // Fixed overlay works everywhere (iPhone Safari has no element fullscreen); the Fullscreen API also hides browser chrome where supported.
  const [full, setFull] = useState(false);
  useEffect(() => {
    const off = () => !fsElement() && setFull(false);
    document.addEventListener('fullscreenchange', off);
    document.addEventListener('webkitfullscreenchange', off);
    return () => {
      document.removeEventListener('fullscreenchange', off);
      document.removeEventListener('webkitfullscreenchange', off);
    };
  }, []);
  const toggle = () => {
    const d = document as WebkitDoc;
    if (full) {
      if (fsElement()) (d.exitFullscreen?.() ?? d.webkitExitFullscreen?.())?.catch?.(() => {});
      setFull(false);
    } else {
      const el = d.documentElement as WebkitEl;
      (el.requestFullscreen?.() ?? el.webkitRequestFullscreen?.())?.catch?.(() => {});
      setFull(true);
    }
  };
  const t = b && fromApi(b.trade);
  const rows: [string, string][] = b && t
    ? [
        ['Net PnL', inr(b.trade.pnl)],
        ['Return', fmt(b.pct)],
        ['Index', b.project_name],
        ['Exit type', (b.trade.exit_type ?? '—').toUpperCase()],
        ['Quantity', String(b.trade.qty)],
        ['Trade duration', dur(t.durSec)],
        ['Entry price', inr(b.trade.entry_price)],
        ['Exit price', inr(b.trade.exit_price)],
        ['Invested', inr(b.trade.invested)],
        ['Charges', inr(b.trade.charges)],
      ]
    : [];
  const day = new Date().toLocaleDateString('en-GB', { timeZone: 'Asia/Kolkata', weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

  return (
    <>
    {/* Outside the card, which is made to be screenshotted. */}
    {!full && (
      <div className="mx-auto mb-4 flex w-full max-w-sm justify-end">
        <LiveReload
          isFetching={q.isFetching}
          dataUpdatedAt={q.dataUpdatedAt}
          onReload={() => q.refetch()}
          csv={b && t ? () => ({ name: fileName('Best-Trade', t.date), text: bestCsv(b, t) }) : null}
        />
      </div>
    )}
    <div className={full ? 'fixed inset-0 z-50 flex overflow-auto bg-zinc-50 px-3 pt-[calc(env(safe-area-inset-top)+12px)] pb-[calc(env(safe-area-inset-bottom)+12px)]' : ''}>
      <section className={`m-auto w-full max-w-sm overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-xl shadow-emerald-500/10 ${full ? 'max-sm:min-h-full max-sm:max-w-none' : ''}`}>
        {/* Brand hero: same navy/emerald in both themes, so fixed colours only (zinc, white and the 50/100/600/700 shades are remapped in dark mode). */}
        <div className="bg-[radial-gradient(120%_90%_at_50%_110%,#0b7a5c_0%,#0d3f4d_45%,#0b2340_100%)] px-5 pt-4 pb-5 text-center">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-3 text-left">
              <img src={logo} alt="" className="size-12" />
              <div className="leading-tight">
                <div className="text-2xl font-bold text-[#fff]">Algova<span className="text-[22px] font-medium">.in</span></div>
                <div className="text-xs font-medium text-lime-300">Connect. Invest. Relax.</div>
              </div>
            </div>
            <button type="button" onClick={toggle} aria-label={full ? 'Exit full screen' : 'Full screen'} title={full ? 'Exit full screen' : 'Full screen'} className="rounded-md p-1.5 text-slate-300 hover:bg-[#fff]/10 hover:text-[#fff]">
              {full ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}
            </button>
          </div>
          <div className="text-base font-semibold text-[#fff]">
            Today's Trade
          </div>
          <div className="mt-0.5 text-xs text-slate-300">{day}</div>
          {b && (
            <>
              <div className="mt-4 grid grid-cols-2 divide-x divide-[#fff]/15 rounded-xl border border-[#fff]/15 bg-[#fff]/8 py-3">
                <div>
                  <div className={`text-[26px] leading-9 font-bold tabular-nums ${heroTone(b.pct)}`}>{fmt(b.pct)}</div>
                  <div className="text-xs text-slate-300">Return</div>
                </div>
                <div>
                  <div className={`text-[26px] leading-9 font-bold tabular-nums ${heroTone(b.trade.pnl)}`}>{inr(b.trade.pnl)}</div>
                  <div className="text-xs text-slate-300">Net PnL</div>
                </div>
              </div>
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
                <tr key={k} className="border-t border-zinc-100 first:border-t-0 even:bg-zinc-50/60">
                  <th scope="row" className="px-5 py-2.5 text-left font-normal whitespace-nowrap text-zinc-500">{k}</th>
                  <td className={`px-5 py-2.5 text-right font-semibold whitespace-nowrap tabular-nums ${k === 'Net PnL' ? tone(b.trade.pnl) : k === 'Return' ? tone(b.pct) : k === 'Exit type' ? (b.trade.exit_type === 'tp' ? 'text-emerald-600' : b.trade.exit_type === 'sl' ? 'text-red-600' : '') : ''}`}>{k === 'Exit type' ? <span className={`rounded-full px-2.5 py-0.5 text-xs ${b.trade.exit_type === 'tp' ? 'bg-emerald-50' : b.trade.exit_type === 'sl' ? 'bg-red-50' : 'bg-zinc-100'}`}>{v}</span> : v}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
    </>
  );
}
