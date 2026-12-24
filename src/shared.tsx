import { ArrowDown, ArrowLeft, ArrowUp, ArrowUpDown, ChevronRight, Download, Eye, Pencil, RefreshCw, Trash2, TriangleAlert } from 'lucide-react';
import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import type { Sort } from './Performance';
import { dbShort, isDryrun, useProject } from './projects';
import { api, saveFile } from './api';
import type { Csv } from './csv';
import { projectUrl, scalpingFor } from '@/apps';

// ?sort in the URL cycles none → asc → desc → none. Returns the current order and its toggle button.
export function useSort(what: string) {
  const [params, setParams] = useSearchParams();
  const sort: Sort = params.get('sort') === 'asc' ? 'asc' : params.get('sort') === 'desc' ? 'desc' : null;
  const next = sort === null ? 'asc' : sort === 'asc' ? 'desc' : null;
  const Icon = sort === 'asc' ? ArrowUp : sort === 'desc' ? ArrowDown : ArrowUpDown;
  const button = (
    <button
      onClick={() => setParams((q) => (next ? q.set('sort', next) : q.delete('sort'), q), { replace: true })}
      title={sort ? `Sorted by ${what}, ${sort === 'asc' ? 'low to high' : 'high to low'}. Click to change.` : `Sort by ${what}`}
      aria-label={sort ? `Sorted by ${what} ${sort === 'asc' ? 'ascending' : 'descending'}. Click to change.` : `Sort by ${what}`}
      className={`inline-flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-sm ${sort ? 'border-blue-300 bg-blue-50 text-blue-700' : 'border-zinc-200 text-zinc-600 hover:border-zinc-400 hover:text-zinc-900'}`}
    >
      <Icon className="size-4" /> PnL
    </button>
  );
  return { sort, button };
}

// Project-scoped call: dbApi(db, '/api/get_users') → /api/projects/<db>/get_users.
// The project travels in the URL, so there's no server session to connect or lose.
export const dbApi = <T,>(db: string, path: string, init?: RequestInit) =>
  api<T>(`/api/projects/${encodeURIComponent(db)}/${path.replace(/^\/api\//, '')}`, init);

// Every project screen's root: Dashboard › <DB kind · name> (dashboard filtered to it) › project.
export const projectTrail = (p: { id: string; name: string; database: string }, current = false) => [
  { label: scalpingFor(p.database).name, to: scalpingFor(p.database).root },
  { label: `${isDryrun(p.database) ? 'Dry run' : 'Engine'} · ${dbShort(p.database)}`, to: `${scalpingFor(p.database).root}?db=${encodeURIComponent(p.database)}` },
  current ? { label: p.name } : { label: p.name, to: `${projectUrl(p.id)}` },
];

// `right` sits on the same line, pushed to the far end (e.g. a LiveReload).
// From md up the current page drops to its own line as the heading, under a smaller trail.
export function Crumbs({ items, right }: { items: { label: string; to?: string }[]; right?: ReactNode }) {
  const nav = (
    <nav aria-label="Breadcrumb" className={`flex flex-wrap items-center gap-x-1.5 gap-y-1 text-sm ${right ? 'min-w-0 flex-1 max-md:basis-full' : 'mb-4'}`}>
      {items.map((c, i) => (
        <Fragment key={c.label}>
          {i > 0 && <ChevronRight className={`size-4 shrink-0 text-zinc-300 md:size-3.5 ${c.to ? '' : 'md:hidden'}`} />}
          {c.to ? (
            <Link to={c.to} className="truncate text-zinc-500 transition-colors hover:text-blue-600 md:text-xs">
              {c.label}
            </Link>
          ) : (
            <span aria-current="page" className="truncate font-medium text-zinc-900 md:basis-full md:text-xl md:font-semibold md:tracking-tight">
              {c.label}
            </span>
          )}
        </Fragment>
      ))}
    </nav>
  );
  if (!right) return nav;
  return (
    <div className="mb-4 flex flex-wrap items-center gap-3 md:flex-nowrap">
      {nav}
      <div className="ml-auto shrink-0">{right}</div>
    </div>
  );
}


export const Notice = ({ children }: { children: ReactNode }) => (
  <p className="rounded-xl border border-zinc-200 bg-white px-4 py-8 text-center text-sm text-zinc-500">{children}</p>
);
export const card = 'rounded-xl border border-zinc-200 bg-white p-5 shadow-sm';
export const btn = {
  primary:
    'inline-flex h-9 items-center gap-2 rounded-md whitespace-nowrap bg-blue-600 px-4 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-zinc-400',
  secondary:
    'inline-flex h-9 items-center gap-2 rounded-md whitespace-nowrap border border-zinc-300 bg-white px-4 text-sm font-medium text-zinc-700 hover:border-zinc-500',
  // secondary, one size smaller on phones so the header controls fit one row
  header:
    'inline-flex h-8 items-center gap-1.5 rounded-md whitespace-nowrap border border-zinc-300 bg-white px-2.5 text-xs font-medium text-zinc-700 hover:border-zinc-500 sm:h-9 sm:gap-2 sm:px-4 sm:text-sm',
  success:
    'inline-flex h-9 items-center gap-2 rounded-md whitespace-nowrap bg-emerald-600 px-4 text-sm font-medium text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-zinc-400',
  danger:
    'inline-flex h-9 items-center gap-2 rounded-md whitespace-nowrap bg-red-600 px-4 text-sm font-medium text-white hover:bg-red-700 disabled:bg-zinc-400',
};

// Card title row: small back button far left, title centred, optional actions far right.
export function CardHeader({ back, title, children }: { back: string; title: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-3 sm:grid sm:grid-cols-[1fr_auto_1fr]">
      <Link to={back} className="inline-flex h-8 items-center gap-1.5 justify-self-start rounded-md border border-zinc-300 bg-transparent px-3 text-sm font-medium text-zinc-400 hover:border-zinc-400 hover:text-zinc-600">
        <ArrowLeft className="size-4" /> Back
      </Link>
      <h2 className="text-center text-base font-semibold">{title}</h2>
      <div className="ml-auto flex flex-wrap items-center justify-end gap-2">{children}</div>
    </div>
  );
}

// List-row actions: solid blue view (optional), orange edit, red delete, white icons, 36px targets.
const act = 'inline-flex size-9 items-center justify-center rounded-md text-white shadow-sm transition focus:outline-none focus:ring-2 focus:ring-offset-1';
// Icon-only action buttons, same colours everywhere: view blue, edit orange, delete red.
export const actionBtn = {
  view: `${act} bg-blue-600 hover:bg-blue-700 focus:ring-blue-300`,
  edit: `${act} bg-orange-500 hover:bg-orange-600 focus:ring-orange-300`,
  delete: `${act} bg-red-600 hover:bg-red-700 focus:ring-red-300`,
};
export function RowActions({ name, view, edit, onDelete }: { name: string; view?: string; edit: string; onDelete?: () => void }) {
  return (
    <span className="inline-flex items-center gap-2">
      {view && (
        <Link to={view} title="View" aria-label={`View ${name}`} className={actionBtn.view}>
          <Eye className="size-4" />
        </Link>
      )}
      <Link to={edit} title="Edit" aria-label={`Edit ${name}`} className={actionBtn.edit}>
        <Pencil className="size-4" />
      </Link>
      {onDelete && (
        <button onClick={onDelete} title="Delete" aria-label={`Delete ${name}`} className={actionBtn.delete}>
          <Trash2 className="size-4" />
        </button>
      )}
    </span>
  );
}

// Delete confirmation. Open while `name` is set. Native <dialog>: backdrop, focus trap, Esc-to-close.
export function ConfirmDelete(props: { noun: string; name: string | null; pending: boolean; error?: Error | null; onConfirm: () => void; onCancel: () => void }) {
  const { noun, name, pending, error, onConfirm, onCancel } = props;
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (name) ref.current?.showModal();
    else ref.current?.close();
  }, [name]);
  return (
    <dialog
      ref={ref}
      onClose={onCancel}
      aria-labelledby="del-title"
      className="m-auto w-[min(26rem,calc(100%-2rem))] rounded-xl p-6 shadow-xl backdrop:bg-black/40"
    >
      <div className="flex gap-4">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-red-50 text-red-600">
          <TriangleAlert className="size-5" />
        </span>
        <div>
          <h3 id="del-title" className="text-base font-semibold">
            Delete {noun}?
          </h3>
          <p className="mt-1 text-sm text-zinc-600">
            <span className="font-medium text-zinc-900">{name}</span> will be permanently deleted. This cannot be undone.
          </p>
        </div>
      </div>
      {error && <p className="mt-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error.message}</p>}
      <div className="mt-6 flex justify-between gap-3">
        <button autoFocus onClick={onCancel} className={btn.secondary}>
          Cancel
        </button>
        <button onClick={onConfirm} disabled={pending} className={btn.danger}>
          <Trash2 className="size-4" /> {pending ? 'Deleting…' : 'Delete'}
        </button>
      </div>
    </dialog>
  );
}

// On/off switch. Green = on.
export function Toggle({ on, label, disabled, onChange }: { on: boolean; label: string; disabled?: boolean; onChange: () => void }) {
  return (
    <button
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={disabled}
      onClick={onChange}
      className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition disabled:opacity-50 ${on ? 'bg-emerald-500' : 'bg-zinc-300'}`}
    >
      <span className={`size-4 rounded-full bg-white shadow transition ${on ? 'translate-x-4.5' : 'translate-x-0.5'}`} />
    </button>
  );
}

// "Export CSV", beside Reload on every data screen. Disabled until there is something to export.
// all: the header's one-file export of every app, styled like its neighbours.
export function ExportButton({ onExport, disabled, all }: { onExport: () => void | Promise<void>; disabled?: boolean; all?: boolean }) {
  const [busy, setBusy] = useState(false);
  const run = async () => {
    setBusy(true);
    try {
      await onExport();
    } catch (e) {
      alert(`Export failed: ${e instanceof Error ? e.message : e}`);
    } finally {
      setBusy(false);
    }
  };
  return (
    <button
      onClick={run}
      disabled={busy || disabled}
      title={all ? 'Download every trade of every app, index and variant (paper and live) as one CSV file' : 'Download what this screen shows as a CSV file'}
      className={all ? `${btn.header} disabled:cursor-not-allowed disabled:opacity-50` : "inline-flex h-8 items-center gap-2 rounded-md border border-zinc-200 bg-white px-3 text-sm whitespace-nowrap text-zinc-700 hover:border-zinc-400 disabled:cursor-not-allowed disabled:opacity-50"}
    >
      <Download className="size-4" /> {busy ? 'Exporting…' : all ? <span><span className="max-sm:hidden">Export all</span><span className="sm:hidden">CSV</span></span> : <span><span className="max-sm:hidden">Export </span>CSV</span>}
    </button>
  );
}
// csv: builds the file from the data on screen when clicked; null while that data is loading or empty.
export const ExportCsv = ({ csv }: { csv: (() => Csv) | null }) => (
  <ExportButton
    disabled={!csv}
    onExport={() => {
      const { name, text } = csv!();
      saveFile(new Blob([text], { type: 'text/csv;charset=utf-8' }), name);
    }}
  />
);

// Live-data control: green dot blinks once per refresh, icon turns once per refresh
// (and spins while a fetch is slow). Both replay by re-keying on dataUpdatedAt.
export function LiveReload({ isFetching, dataUpdatedAt, onReload, csv, className = '' }: { isFetching: boolean; dataUpdatedAt: number; onReload: () => void; csv?: (() => Csv) | null; className?: string }) {
  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <span key={dataUpdatedAt} title="Live" className="size-2 animate-blink rounded-full bg-emerald-500" />
      <button
        onClick={onReload}
        className="inline-flex h-8 items-center gap-2 rounded-md border border-zinc-200 bg-white px-3 text-sm text-zinc-700 hover:border-zinc-400"
      >
        <RefreshCw key={dataUpdatedAt} className={`size-4 ${isFetching ? 'animate-spin' : 'animate-turn'}`} />
        Reload
      </button>
      {csv !== undefined && <ExportCsv csv={csv} />}
    </div>
  );
}

// Shown while the project list loads, or when the URL names a project that doesn't exist.
export function MissingProject() {
  const { id } = useParams();
  const { isPending, notFound } = useProject(id);
  return <Notice>{notFound || !isPending ? 'Project not found.' : 'Loading…'}</Notice>;
}

// Exit type (tp | sl | fe): light coloured text, no box. size: Tailwind text size for where it sits.
const EXIT_TONE: Record<string, string> = { tp: 'text-emerald-500', sl: 'text-red-500' };
export const ExitTag = ({ type, size = 'text-[8px] leading-[10px]', title = 'Exit type' }: { type: string | null | undefined; size?: string; title?: string }) =>
  type ? <span title={title} className={`shrink-0 font-medium uppercase ${size} ${EXIT_TONE[type] ?? 'text-zinc-400'}`}>{type}</span> : null;

// Exit counts, e.g. "12 TP · 8 SL · 1 FE"; TP, SL, then any other type. fmtN formats averaged counts.
export function ExitCounts({ c, fmtN = String, size = 'text-xs' }: { c: Record<string, number>; fmtN?: (n: number) => string; size?: string }) {
  const keys = Object.keys(c).sort((a, b) => ['tp', 'sl'].indexOf(b) - ['tp', 'sl'].indexOf(a) || a.localeCompare(b));
  if (!keys.length) return <span className="text-zinc-400">—</span>;
  return (
    <span className="inline-flex flex-wrap items-baseline justify-center gap-x-1.5">
      {keys.map((k, i) => (
        <Fragment key={k}>
          {i > 0 && <span className="text-zinc-300">·</span>}
          <span className="whitespace-nowrap tabular-nums">
            {fmtN(c[k])} <ExitTag type={k} size={size} />
          </span>
        </Fragment>
      ))}
    </span>
  );
}
