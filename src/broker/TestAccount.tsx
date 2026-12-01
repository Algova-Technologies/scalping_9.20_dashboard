import { useMutation } from '@tanstack/react-query';
import { ArrowRight, FlaskConical, Loader, Wallet, X } from 'lucide-react';
import { useState } from 'react';
import { btn, card } from '@/shared';
import { bapi, inr, json } from './api';

type Res = { success: boolean; message: string; balance?: { available_balance: number } };
const fields = {
  angel: [
    ['api_key', 'API key', 'e.g. AbCdEfGh'],
    ['client_id', 'Client code', 'e.g. A123456'],
    ['password', 'MPIN / password', 'e.g. 4-digit MPIN'],
    ['totp', 'TOTP code or secret', 'secret recommended: codes expire in 30s'],
  ],
  upstox: [
    ['api_key', 'API key', 'from the Upstox developer app'],
    ['api_secret', 'API secret', 'from the Upstox developer app'],
    ['redirect_uri', 'Redirect URI', 'exactly as set in the app'],
    ['code', 'Authorization code', '?code=... after login (single use)'],
  ],
} as const;
type Broker = keyof typeof fields;
const empty = { api_key: '', client_id: '', password: '', totp: '', api_secret: '', redirect_uri: '', code: '' };
const input = 'h-10 w-full rounded-md border border-zinc-300 bg-white px-3 text-sm focus:ring-2 focus:ring-blue-100 focus:outline-none';

// Dashboard "Test account": broker login + wallet in one call, credentials never stored.
export default function TestAccount() {
  const [open, setOpen] = useState(false);
  const [broker, setBroker] = useState<Broker>('angel');
  const [form, setForm] = useState(empty);
  const test = useMutation({ mutationFn: () => bapi<Res>(`${broker}/test-account`, json('POST', form)) });
  const authUrl = `https://api.upstox.com/v2/login/authorization/dialog?${new URLSearchParams({ response_type: 'code', client_id: form.api_key, redirect_uri: form.redirect_uri })}`;
  const close = () => (setOpen(false), test.reset());
  return (
    <>
      <button className={btn.header} onClick={() => setOpen(true)}>
        <FlaskConical className="size-4" /> Test account <ArrowRight className="hidden size-4 sm:block" />
      </button>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4" onClick={close}>
          <form
            className={`${card} w-full max-w-sm space-y-3`}
            onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => (e.preventDefault(), test.mutate())}
          >
            <div className="flex items-center">
              <h2 className="font-semibold">Test account</h2>
              <select
                aria-label="Broker"
                className="ml-3 h-8 rounded-md border border-zinc-300 bg-white px-2 text-sm"
                value={broker}
                onChange={(e) => (setBroker(e.target.value as Broker), test.reset())}
              >
                <option value="angel">Angel One</option>
                <option value="upstox">Upstox</option>
              </select>
              <button type="button" aria-label="Close" className="ml-auto text-zinc-400 hover:text-zinc-900" onClick={close}>
                <X className="size-4" />
              </button>
            </div>
            {fields[broker].map(([k, label, hint]) => (
              <label key={k} className="block text-sm">
                {label}
                <input
                  required
                  className={`${input} mt-1`}
                  type={k === 'password' || k === 'api_secret' ? 'password' : 'text'}
                  placeholder={hint}
                  autoComplete="off"
                  value={form[k]}
                  onChange={(e) => setForm({ ...form, [k]: e.target.value })}
                />
              </label>
            ))}
            {broker === 'upstox' && form.api_key && form.redirect_uri && (
              <a className="block text-sm text-blue-600 hover:underline" href={authUrl} target="_blank" rel="noreferrer">
                Get authorization code: log in, then copy <code>code</code> from the redirected URL
              </a>
            )}
            <div className="flex justify-end">
              <button className={btn.primary} disabled={test.isPending}>
                {test.isPending ? <Loader className="size-4 animate-spin" /> : <Wallet className="size-4" />} Check balance
              </button>
            </div>
            {test.error && <p className="text-sm text-red-600">{test.error.message}</p>}
            {test.data &&
              (test.data.success ? (
                <p className="text-sm text-emerald-700">
                  Login OK · Wallet:{' '}
                  <b className={`tabular-nums ${test.data.balance!.available_balance < 0 ? 'text-red-600' : ''}`}>
                    {inr(test.data.balance!.available_balance)}
                  </b>
                </p>
              ) : (
                <p className="text-sm text-red-600">{test.data.message}</p>
              ))}
          </form>
        </div>
      )}
    </>
  );
}
