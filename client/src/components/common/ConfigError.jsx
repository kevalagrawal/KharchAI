import { Settings } from 'lucide-react';

/** Shown when the client .env is missing the Supabase settings. */
export default function ConfigError() {
  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <div className="card max-w-lg p-8">
        <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
          <Settings className="h-5 w-5" />
        </span>
        <h1 className="mt-4 text-lg font-semibold">Configuration required</h1>
        <p className="mt-2 text-sm text-slate-600">
          The app can't connect to Supabase because <code className="rounded bg-slate-100 px-1">VITE_SUPABASE_URL</code> and/or{' '}
          <code className="rounded bg-slate-100 px-1">VITE_SUPABASE_ANON_KEY</code> are not set.
        </p>
        <ol className="mt-4 list-decimal space-y-1 pl-5 text-sm text-slate-600">
          <li>
            Copy <code className="rounded bg-slate-100 px-1">client/.env.example</code> to <code className="rounded bg-slate-100 px-1">client/.env</code>.
          </li>
          <li>Fill in your Supabase project URL and anon/publishable key.</li>
          <li>Restart the dev server (<code className="rounded bg-slate-100 px-1">npm run dev</code>).</li>
        </ol>
        <p className="mt-4 text-xs text-slate-500">See README.md → "Supabase project setup" for where to find these values.</p>
      </div>
    </div>
  );
}
