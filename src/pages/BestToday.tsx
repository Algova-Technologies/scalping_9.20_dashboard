import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Maximize2, Minimize2 } from 'lucide-react';
import logo from '../assets/logo.png';
import { api } from '../api';
import { fromApi, type ApiTrade } from '../metrics';
import { inr } from '../Performance';
import { fmt, tone } from '../projects';

type Best = { trade: ApiTrade; pct: number; project: string; project_name: string; database: string; variant_name: string | null };

// Older Safari (incl. iPad) only has the webkit-prefixed Fullscreen API.
type WebkitDoc = Document & { webkitFullscreenElement?: Element | null; webkitExitFullscreen?: () => void };
type WebkitEl = HTMLElement & { webkitRequestFullscreen?: () => void };
const fsElement = () => document.fullscreenElement ?? (document as WebkitDoc).webkitFullscreenElement ?? null;

const dur = (sec: number) => (sec < 60 ? `${Math.round(sec)} sec` : `${Math.floor(sec / 60)} min ${Math.round(sec % 60)} sec`);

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
    <div className={full ? 'fixed inset-0 z-50 flex items-center justify-center overflow-auto bg-white pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] sm:bg-zinc-50 sm:p-4' : ''}>
      <section className={`mx-auto w-full max-w-sm overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm ${full ? 'max-sm:min-h-full max-sm:max-w-none max-sm:rounded-none max-sm:border-0 max-sm:shadow-none' : ''}`}>
        <div className="bg-emerald-50 px-5 pt-3 pb-5 text-center">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-3 text-left">
              <img src={logo} alt="" className="size-12" />
              <div className="leading-tight">
                <div className="text-2xl font-bold text-zinc-900">Algova<span className="text-[22px] font-medium">.in</span></div>
                <div className="text-xs font-medium text-purple-600">Connect. Invest. Relax.</div>
              </div>
            </div>
            <button type="button" onClick={toggle} aria-label={full ? 'Exit full screen' : 'Full screen'} title={full ? 'Exit full screen' : 'Full screen'} className="rounded-md p-1.5 text-zinc-500 hover:bg-emerald-100 hover:text-zinc-900">
              {full ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}
            </button>
          </div>
          <div className="flex items-center justify-center gap-2 text-sm font-semibold text-emerald-700">
            Today's Trade
          </div>
          <div className="mt-0.5 text-xs text-zinc-500">{day}</div>
          {b && (
            <>
              <div className="mt-3 grid grid-cols-2 divide-x divide-emerald-200">
                <div>
                  <div className={`text-3xl font-bold tabular-nums ${tone(b.pct)}`}>{fmt(b.pct)}</div>
                  <div className="text-xs text-zinc-500">Return</div>
                </div>
                <div>
                  <div className={`text-3xl font-bold tabular-nums ${tone(b.trade.pnl)}`}>{inr(b.trade.pnl)}</div>
                  <div className="text-xs text-zinc-500">Net PnL</div>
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
                <tr key={k} className="border-t border-zinc-100">
                  <th scope="row" className="px-5 py-2.5 text-left font-normal whitespace-nowrap text-zinc-500">{k}</th>
                  <td className={`px-5 py-2.5 text-right font-semibold whitespace-nowrap tabular-nums ${k === 'Net PnL' ? tone(b.trade.pnl) : k === 'Return' ? tone(b.pct) : k === 'Exit type' ? (b.trade.exit_type === 'tp' ? 'text-emerald-600' : b.trade.exit_type === 'sl' ? 'text-red-600' : '') : ''}`}>{v}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
