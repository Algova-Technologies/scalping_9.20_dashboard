import { useQuery } from '@tanstack/react-query';
import { Activity, Building2, FileText, Layers, Radio, Trophy } from 'lucide-react';
import { Link, NavLink, Outlet, useLocation, useMatch, useNavigate } from 'react-router';
import { api, saveFile } from './api';
import { appGroups, appOf, apps } from './apps';
import { allTradesCsv, appLabel, fileName, todayIst } from './csv';
import type { Candle } from './candles';
import { type ApiTrade, fromApi } from './metrics';
import { btn, dbApi, ExportButton } from './shared';
import TestAccount from './broker/TestAccount';
import Clock from './Clock';
import ProjectHeader from './ProjectHeader';
import ThemeToggle from './ThemeToggle';
import { byDate, isDryrun, type Project, useProject } from './projects';

type Health = { status: string; version: string };

// Outline icon per tab kind, from the app id: multi variant, paper or live.
function TabIcon({ id }: { id: string }) {
  const Icon = id.endsWith('-multi-variant') ? Layers : id.endsWith('-paper') ? FileText : Radio;
  return <Icon aria-hidden className="size-3.5 shrink-0" />;
}

// Every closed trade of all six apps, for every user, in one CSV. Dry runs are simulations, so they stay out.
// Fetched fresh on click; any failed request fails the export rather than leaving a gap.
async function exportAll() {
  const projects = (await api<Project[]>('/api/projects')).filter((p) => !isDryrun(p.database));
  const rows = await Promise.all(
    projects.map(async (p) => {
      const [trades, candles] = await Promise.all([dbApi<ApiTrade[]>(p.id, 'trades'), dbApi<Candle[]>(p.id, 'signal_candles')]);
      return { p, trades: trades.map(fromApi), candles: byDate(candles) };
    }),
  );
  const text = allTradesCsv(rows, apps.map((a) => appLabel(a.db)));
  saveFile(new Blob([text], { type: 'text/csv;charset=utf-8' }), fileName('All-Apps', 'All-Variants', 'Trades', todayIst()));
}

export default function Layout() {
  const { data, isPending, isError } = useQuery({
    queryKey: ['health'],
    queryFn: () => api<Health>('/api/health'),
  });

  const match = useMatch('/:app/projects/:id/*') // a multi variant app's project screens;
  const { project } = useProject(match?.params.id);
  const { pathname } = useLocation();
  const app = appOf(pathname);
  const global = pathname === '/best-today'; // not tied to any app: no tab selected
  const navigate = useNavigate();

  const status = isPending ? 'Checking…' : isError ? 'Offline' : `Online · v${data.version}`;
  const dot = isPending ? 'bg-zinc-300' : isError ? 'bg-red-500' : 'bg-emerald-500';

  return (
    <div className="flex min-h-screen flex-col">
      {/* Header: logo | clock (centred) | controls; on phones logo + clock, then the controls in one row. Subheader: Dashboard + the app switcher (grouped in pairs, appGroups). */}
      <header className="flex min-h-14 flex-wrap items-center justify-between gap-x-3 gap-y-2 md:grid md:grid-cols-[1fr_auto_1fr] border-b border-zinc-200 bg-white px-4 py-2 sm:px-6">
        <div className="flex items-center gap-2 sm:gap-6">
          <div className="flex items-center gap-2 font-semibold">
            <Activity className="size-5 text-emerald-600" /> Algova
          </div>
          <nav className="flex gap-1 text-sm">
            <NavLink
              to={app.root}
              end
              className={({ isActive }) =>
                `rounded-md px-2 py-1.5 sm:px-3 ${isActive ? 'bg-emerald-50 font-medium text-emerald-700' : 'text-zinc-500 hover:text-zinc-900'}`
              }
            >
              Dashboard
            </NavLink>
          </nav>
        </div>
        <Clock className="text-base sm:text-xl" />
        <div className="flex w-full flex-wrap items-center justify-end gap-1.5 sm:gap-2 md:w-auto">
          {project && <ProjectHeader p={project} />}
          {app.broker && !global && (
            <Link
              to={`${app.root}/broker`}
              title="Broker portal"
              aria-label="Broker portal"
              className="inline-flex size-8 items-center justify-center rounded-md border border-zinc-200 text-zinc-600 hover:border-zinc-400 hover:text-zinc-900"
            >
              <Building2 className="size-4" />
            </Link>
          )}
          {!project && (
            <Link to="/best-today" className={btn.header}>
              <Trophy className="size-4" /> Today's best
            </Link>
          )}
          {!project && <ExportButton all onExport={exportAll} />}
          {!project && <TestAccount />}
          <ThemeToggle />
        </div>
      </header>
      <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 border-b border-zinc-200 bg-white px-4 py-2 sm:px-6">
        <div role="radiogroup" aria-label="Project" className="flex max-w-full flex-wrap items-center justify-center gap-x-6 gap-y-2">
          {appGroups.map((group) => (
            <div key={group[0].id} className="flex flex-wrap items-center gap-0.5 rounded-lg border border-zinc-200 bg-zinc-50 p-0.5 sm:gap-1 sm:p-1">
              {group.map((a) => (
                <button
                  key={a.id}
                  role="radio"
                  aria-checked={!global && a.id === app.id}
                  onClick={() => navigate(a.root)}
                  className={`inline-flex h-7 items-center gap-1.5 rounded-md px-2 text-xs whitespace-nowrap transition sm:px-3 sm:text-sm ${
                    !global && a.id === app.id ? 'bg-emerald-50 font-medium text-emerald-700 shadow-xs ring-1 ring-emerald-500/40' : 'text-zinc-600 hover:bg-white hover:text-zinc-900'
                  }`}
                >
                  {a.id.endsWith('-live') && <span aria-label="Live" className="size-2 animate-pulse rounded-full bg-emerald-500" />}
                  <TabIcon id={a.id} />
                  {a.label}
                </button>
              ))}
            </div>
          ))}
        </div>
      </div>
      {/* flex column so a page can claim the leftover height with flex-1 (project home fits one screen) */}
      <main className="flex flex-1 flex-col bg-zinc-50 p-4 sm:p-6">
        <Outlet />
      </main>
      <footer className="flex h-10 bg-white items-center justify-end gap-2 border-t border-zinc-200 px-4 sm:px-6 text-xs text-zinc-500">
        <span className={`size-2 rounded-full ${dot}`} /> {status}
      </footer>
    </div>
  );
}
