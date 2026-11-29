import { BarChart3, ShieldCheck, Sparkles } from 'lucide-react';
import { Outlet } from 'react-router-dom';
import Logo, { SpinningLogoMark, Wordmark } from '../components/common/Logo';

const POINTS = [
  { icon: BarChart3, title: 'Every rupee, accounted for', text: 'Monthly and category summaries built from your real transactions.' },
  { icon: Sparkles, title: 'AI money-saving tips', text: 'KharchAI spots rising expenses and suggests practical ways to save.' },
  { icon: ShieldCheck, title: 'Private by design', text: 'Row-level security keeps your data visible only to you.' },
];

export default function AuthLayout() {
  return (
    <div className="grid min-h-screen bg-white lg:grid-cols-2">
      <div className="flex flex-col px-4 py-8 sm:px-10">
        <Logo />
        <div className="flex flex-1 items-center justify-center py-10">
          <div className="w-full max-w-sm">
            <Outlet />
          </div>
        </div>
        <p className="text-center text-xs text-slate-400">© {new Date().getFullYear()} KharchAI</p>
      </div>
      <div className="relative hidden overflow-hidden bg-brand-800 lg:flex lg:items-center lg:justify-center">
        <div className="absolute -right-32 -top-32 h-[28rem] w-[28rem] rounded-full bg-brand-600/50 blur-3xl" />
        <div className="absolute -bottom-40 -left-24 h-[26rem] w-[26rem] rounded-full bg-[#9be3c4]/15 blur-3xl" />
        <div className="relative max-w-md px-10 text-white">
          <div className="flex items-center gap-3">
            <SpinningLogoMark inverted className="h-12 w-12" />
            <Wordmark inverted className="text-3xl" />
          </div>
          <h2 className="mt-8 text-3xl font-bold leading-tight tracking-tight">Spend smarter. Save more. Know where it all goes.</h2>
          <ul className="mt-10 space-y-6">
            {POINTS.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex gap-4">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/10 ring-1 ring-white/15">
                  <Icon className="h-5 w-5 text-[#9be3c4]" />
                </span>
                <div>
                  <p className="font-semibold">{title}</p>
                  <p className="mt-0.5 text-sm text-brand-100/80">{text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
