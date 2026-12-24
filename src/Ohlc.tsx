import { tone } from './projects';

const n2 = (n: number | null) => (n === null ? '—' : n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
const colour = ([o, , , c]: (number | null)[]) => (o === null || c === null ? '' : tone(c - o));

/** One candle as "O H L C" for table cells: two by two, stacked below 1440px so the trades table still fits. */
export function Ohlc({ v }: { v: (number | null)[] | undefined }) {
  if (!v || v[0] === null) return <>—</>;
  return (
    <span className="inline-grid gap-x-2 min-[1440px]:grid-cols-[auto_auto] text-xs whitespace-nowrap">
      {['O', 'H', 'L', 'C'].map((k, i) => (
        <span key={k} className={k === 'C' ? `font-semibold ${colour(v)}` : ''}>
          <span className="font-normal text-zinc-400">{k}</span> {n2(v[i])}
        </span>
      ))}
    </span>
  );
}
