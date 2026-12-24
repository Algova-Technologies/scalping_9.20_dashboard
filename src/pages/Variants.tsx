import { useParams, useSearchParams } from 'react-router';
import { appLabel, dailyCsv, fileName, todayIst, tradesCsv, weeklyCsv } from '../csv';
import { addDays, byPnl, daysOfWeek, parse, tradesOfDay, weeks, ymd } from '../metrics';
import { useCandles, useProject, useTrades } from '../projects';
import { Crumbs, ExitTag, LiveReload, MissingProject, projectTrail, useSort } from '../shared';
import { DailyPerformance, dayLabel, TradesPerformance, WeeklyPerformance, weekLabel } from '../Performance';
import { projectUrl } from '@/apps';

// The project toolbar lives in the app header (see ProjectHeader.tsx).

export function Component() {
  const { id } = useParams();
  const [params, setParams] = useSearchParams();
  const { project: p, userName } = useProject(id);
  // drilling down or switching tabs rebuilds the params, so each screen starts unsorted.
  const { sort, button: sortBtn } = useSort('PnL');
  // Active variant lives in the URL (?variant=<id>) so reload/share keeps it; defaults to the first.
  const active = p?.variants.find((v) => String(v.id) === params.get('variant')) ?? p?.variants[0];
  const trades = useTrades(id, active?.id);
  const candles = useCandles(id).data;

  if (!p) return <MissingProject />;

  // Drill-down lives in the URL: ?week=<monday YYYY-MM-DD> → daily, &day=<YYYY-MM-DD> → trades.
  // Switching tabs drops both. Bad values are ignored.
  const isDate = (v: string | null) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null);
  const week = isDate(params.get('week'));
  const day = week && isDate(params.get('day'));
  const base = active ? `${projectUrl(p.id)}/variants?variant=${active.id}` : '';

  // The table on screen, in its order.
  const csv = () => {
    const ts = trades.data!;
    // A single-variant app has nothing to tell apart, so its variant stays out of the name.
    const name = (what: string, date: string) => fileName(appLabel(p.database), p.name, !p.single && active!.name, what, userName, date);
    if (day) return { name: name('Trades', day), text: tradesCsv(active!.name, byPnl(tradesOfDay(ts, day), sort), candles) };
    if (week) return { name: name('Daily', `${week}-to-${ymd(addDays(parse(week), 4))}`), text: dailyCsv(active!.name, byPnl(daysOfWeek(ts, week), sort)) };
    return { name: name('Weekly', todayIst()), text: weeklyCsv(active!.name, byPnl(weeks(ts), sort), weekLabel) };
  };

  // Breadcrumb tail: every level but the last is a link back up.
  const levels = [
    { label: 'Weekly Performance', to: base },
    ...(week ? [{ label: `${weekLabel(week)} · Daily Performance`, to: `${base}&week=${week}` }] : []),
    ...(day ? [{ label: `${dayLabel(day)} · Individual Trades`, to: '' }] : []),
  ];

  return (
    <>
      <div role="tablist" className="-mx-4 -mt-4 flex flex-wrap gap-1.5 border-b border-zinc-200 bg-white px-4 py-3 sm:-mx-6 sm:-mt-6 sm:px-6">
        {p.variants.map((v) => {
          const on = v.id === active?.id;
          return (
            <button
              key={v.id}
              role="tab"
              aria-selected={on}
              onClick={() => setParams({ variant: String(v.id) }, { replace: true })}
              className={`inline-flex min-w-16 items-center justify-center gap-1 rounded-md border px-2.5 py-1 text-sm whitespace-nowrap tabular-nums transition-colors ${
                on
                  ? 'border-blue-600 bg-blue-50 font-semibold text-blue-700'
                  : 'border-zinc-200 text-zinc-600 hover:border-zinc-400 hover:text-zinc-900'
              }`}
            >
              {v.name} <ExitTag type={v.exit_type} title="Latest exit today" />
            </button>
          );
        })}
      </div>

      <div role="tabpanel" className="mt-4">
        {active ? (
          <>
            <Crumbs
              items={[...projectTrail(p), { label: active.name, to: base }, ...levels.map((l, i) => (i < levels.length - 1 ? l : { label: l.label }))]}
              right={
                <div className="flex items-center gap-3">
                  {sortBtn}
                  <LiveReload isFetching={trades.isFetching} dataUpdatedAt={trades.dataUpdatedAt} onReload={() => trades.refetch()} csv={trades.data?.length ? csv : null} />
                </div>
              }
            />
            {!trades.data ? (
              <p className="rounded-xl border border-zinc-200 bg-white py-10 text-center text-sm text-zinc-400">
                {trades.error ? <span className="text-red-600">{trades.error.message}</span> : 'Loading…'}
              </p>
            ) : day ? (
              <TradesPerformance key={active.id + day} trades={trades.data} candles={candles} day={day} sort={sort} />
            ) : week ? (
              <DailyPerformance
                key={active.id + week}
                trades={trades.data}
                weekKey={week}
                sort={sort}
                onViewTrades={(d) => setParams({ variant: String(active.id), week, day: d })}
              />
            ) : (
              <WeeklyPerformance
                key={active.id}
                trades={trades.data}
                sort={sort}
                onViewDaily={(w) => setParams({ variant: String(active.id), week: w })}
              />
            )}
          </>
        ) : (
          <p className="text-sm text-zinc-500">No variants in this project yet.</p>
        )}
      </div>
    </>
  );
}
