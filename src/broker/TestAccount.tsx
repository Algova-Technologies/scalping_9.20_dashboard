import { useMutation } from '@tanstack/react-query';
import { ArrowRight, FlaskConical, Loader, Wallet, X } from 'lucide-react';
import { useState } from 'react';
import { btn, card } from '@/shared';
import { bapi, inr, json } from './api';

type Res = { success: boolean; message: string; balance?: { available_balance: number } };
const fields = [
  ['api_key', 'API key', 'e.g. AbCdEfGh'],
  ['client_id', 'Client code', 'e.g. A123456'],
  ['password', 'MPIN / password', 'e.g. 4-digit MPIN'],
  ['totp', 'TOTP code or secret', 'secret recommended: codes expire in 30s'],
] as const;
const input = 'h-10 w-full rounded-md border border-zinc-300 bg-white px-3 text-sm focus:ring-2 focus:ring-blue-100 focus:outline-none';

// Dashboard "Test account": Angel login + wallet in one call, credentials never stored.
export default function TestAccount() {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ api_key: '', client_id: '', password: '', totp: '' });
  const test = useMutation({ mutationFn: () => bapi<Res>('angel/test-account', json('POST', form)) });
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
              <h2 className="font-semibold">Test Angel One account</h2>
              <button type="button" aria-label="Close" className="ml-auto text-zinc-400 hover:text-zinc-900" onClick={close}>
                <X className="size-4" />
              </button>
            </div>
            {fields.map(([k, label, hint]) => (
              <label key={k} className="block text-sm">
                {label}
                <input
                  required
                  className={`${input} mt-1`}
                  type={k === 'password' ? 'password' : 'text'}
                  placeholder={hint}
                  autoComplete="off"
                  value={form[k]}
                  onChange={(e) => setForm({ ...form, [k]: e.target.value })}
                />
              </label>
            ))}
            <div className="flex justify-end">
              <button className={btn.primary} disabled={test.isPending}>
                {test.isPending ? <Loader className="size-4 animate-spin" /> : <Wallet className="size-4" />} Check balance
              </button>
            </div>
            {test.error && <p className="text-sm text-red-600">{test.error.message}</p>}
            {test.data &&
              (test.data.success ? (
                <p className="text-sm text-emerald-700">
                  Login OK · Wallet: <b className="tabular-nums">{inr(test.data.balance!.available_balance)}</b>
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
