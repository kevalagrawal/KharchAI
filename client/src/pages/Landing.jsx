import {
  ArrowRight,
  BarChart3,
  Bell,
  Check,
  ChevronDown,
  Globe2,
  Lock,
  Mic,
  PieChart,
  PiggyBank,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Wallet,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import Logo, { SpinningLogoMark, Wordmark } from '../components/common/Logo';
import { useAuth } from '../hooks/useAuth';

const EASE = [0.32, 0.72, 0, 1];
const reveal = {
  initial: { opacity: 0, y: 18 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: '-60px' },
  transition: { duration: 0.5, ease: EASE },
};

const FEATURES = [
  { icon: Wallet, title: 'Every transaction in one place', text: 'Record income and expenses in seconds with amount, category, date, payment method and a note.' },
  { icon: PieChart, title: 'Monthly & category summaries', text: 'See this month’s total, any past month, spending by category and your overall spending, automatically.' },
  { icon: PiggyBank, title: 'Budgets that warn you early', text: 'Set an overall or per-category monthly limit and get alerts at 70%, 90% and when you go over.' },
  { icon: BarChart3, title: 'Clear, interactive charts', text: 'Category pie, monthly bars, daily trends and month-over-month comparisons that update as you go.' },
  { icon: Sparkles, title: 'AI money-saving tips', text: 'KharchAI reads your own records to find your top category, rising expenses and practical ways to save.' },
  { icon: Mic, title: 'Ask out loud', text: 'Talk to the KharchAI assistant: “How much did I spend on food this month?” and get a structured answer.' },
];

const STEPS = [
  { n: '01', title: 'Create your free account', text: 'Sign up with your email. Your currency defaults to INR; change it any time.' },
  { n: '02', title: 'Add your money in & out', text: 'Log expenses and income as they happen, from your phone or computer.' },
  { n: '03', title: 'Understand & improve', text: 'Watch summaries, budgets and AI tips turn your records into better habits.' },
];

const FAQS = [
  { q: 'Is KharchAI free to use?', a: 'Yes. Create an account and start tracking your income, expenses and budgets right away.' },
  { q: 'Does KharchAI connect to my bank account?', a: 'No. You add transactions yourself, so you stay in control of exactly what is recorded. KharchAI never asks for bank credentials.' },
  { q: 'Who can see my financial data?', a: 'Only you. Every record is tied to your account and protected by database row-level security, so other users can never read it.' },
  { q: 'What does the AI see?', a: 'Only summarised figures computed from your own records, such as category totals and monthly trends. It never sees your password and cannot change your data.' },
  { q: 'Can I use it on my phone?', a: 'Yes. KharchAI works like an app on mobile, with a bottom tab bar and quick actions, and you can add it to your home screen.' },
];

function Nav() {
  const { isAuthenticated } = useAuth();
  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/60 bg-white/75 pt-[env(safe-area-inset-top)] backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Logo to="/" />
        <nav className="hidden items-center gap-7 text-sm font-medium text-slate-600 md:flex" aria-label="Landing">
          <a href="#features" className="hover:text-slate-900">Features</a>
          <a href="#how" className="hover:text-slate-900">How it works</a>
          <a href="#security" className="hover:text-slate-900">Security</a>
          <a href="#faq" className="hover:text-slate-900">FAQ</a>
        </nav>
        <div className="flex items-center gap-2">
          {isAuthenticated ? (
            <Link to="/dashboard" className="btn-primary rounded-full px-5">
              Open dashboard <ArrowRight className="h-4 w-4" />
            </Link>
          ) : (
            <>
              <Link to="/login" className="btn-ghost rounded-full px-3 sm:px-4">
                Log in
              </Link>
              <Link to="/register" className="btn-primary rounded-full px-4 sm:px-5">
                Sign up
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

/** Illustrative product preview built in HTML (sample figures, clearly labelled). */
function HeroPreview() {
  const bars = [38, 52, 44, 70, 48, 62, 86];
  return (
    <div className="relative mx-auto w-full max-w-md lg:max-w-none">
      <div className="absolute -inset-6 -z-10 rounded-[40px] bg-linear-to-br from-brand-200/60 via-brand-100/40 to-transparent blur-2xl" />
      <motion.div
        className="rounded-[28px] border border-slate-200/80 bg-white p-5 shadow-2xl shadow-brand-900/10"
        initial={{ opacity: 0, y: 24, rotate: -1 }}
        animate={{ opacity: 1, y: 0, rotate: 0 }}
        transition={{ duration: 0.7, ease: EASE, delay: 0.15 }}
      >
        <div className="flex items-center justify-between">
          <p className="text-sm font-semibold text-slate-800">November overview</p>
          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-slate-500">Sample data</span>
        </div>
        <div className="mt-4 rounded-2xl bg-linear-to-br from-brand-600 via-brand-700 to-brand-900 p-4 text-white">
          <p className="text-xs text-brand-100/80">Spent this month</p>
          <p className="tabular mt-1 text-3xl font-bold tracking-tight">₹18,540</p>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/15">
            <div className="h-full w-[62%] rounded-full bg-[#9be3c4]" />
          </div>
          <p className="mt-1.5 text-[11px] text-brand-100/80">62% of ₹30,000 budget · on track</p>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3">
          <div className="rounded-2xl border border-slate-100 p-3">
            <p className="text-[11px] text-slate-500">Income</p>
            <p className="tabular text-lg font-bold text-series-income">₹65,000</p>
          </div>
          <div className="rounded-2xl border border-slate-100 p-3">
            <p className="text-[11px] text-slate-500">Saved</p>
            <p className="tabular text-lg font-bold text-slate-900">71.5%</p>
          </div>
        </div>
        <div className="mt-4 flex h-24 items-end gap-2 rounded-2xl bg-slate-50 px-3 pb-3 pt-4">
          {bars.map((h, i) => (
            <motion.span
              key={i}
              className={`flex-1 rounded-t-md ${i === bars.length - 1 ? 'bg-brand-800' : 'bg-brand-200'}`}
              initial={{ height: 0 }}
              animate={{ height: `${h}%` }}
              transition={{ duration: 0.6, ease: EASE, delay: 0.35 + i * 0.05 }}
            />
          ))}
        </div>
      </motion.div>

      {/* Floating AI tip */}
      <motion.div
        className="absolute -bottom-6 -left-3 max-w-[250px] rounded-2xl border border-slate-200 bg-white p-3 shadow-xl sm:-left-8"
        initial={{ opacity: 0, x: -16 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.55, ease: EASE, delay: 0.7 }}
      >
        <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-brand-700">
          <Sparkles className="h-3.5 w-3.5" /> KharchAI tip
        </p>
        <p className="mt-1 text-xs leading-relaxed text-slate-600">Food & Dining is 32% of your spending. Cooking twice more a week could save about ₹1,500.</p>
      </motion.div>
      {/* Floating alert */}
      <motion.div
        className="absolute -right-2 -top-5 flex items-center gap-2 rounded-full border border-amber-200 bg-white py-1.5 pl-2 pr-3 text-xs font-medium text-slate-700 shadow-lg sm:-right-6"
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: EASE, delay: 0.9 }}
      >
        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-amber-100 text-amber-700">
          <Bell className="h-3.5 w-3.5" />
        </span>
        Shopping budget 90% used
      </motion.div>
    </div>
  );
}

function FaqItem({ q, a }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="border-b border-slate-200 py-1">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex w-full items-center justify-between gap-4 py-4 text-left">
        <span className="text-[15px] font-semibold text-slate-900">{q}</span>
        <ChevronDown className={`h-5 w-5 shrink-0 text-slate-500 transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />
      </button>
      <motion.div initial={false} animate={{ height: open ? 'auto' : 0, opacity: open ? 1 : 0 }} transition={{ duration: 0.22, ease: EASE }} className="overflow-hidden">
        <p className="pb-4 text-sm leading-relaxed text-slate-600">{a}</p>
      </motion.div>
    </div>
  );
}

export default function Landing() {
  const { isAuthenticated } = useAuth();
  const primaryCta = isAuthenticated ? { to: '/dashboard', label: 'Open dashboard' } : { to: '/register', label: 'Create free account' };

  return (
    <div className="min-h-screen overflow-x-clip bg-white text-slate-900">
      <Nav />

      {/* Hero */}
      <section className="relative">
        <div className="absolute inset-x-0 top-0 -z-10 h-[620px] bg-linear-to-b from-brand-50 via-white to-white" />
        <div className="mx-auto grid max-w-6xl items-center gap-14 px-4 pb-20 pt-12 sm:px-6 lg:grid-cols-2 lg:gap-10 lg:pb-28 lg:pt-20">
          <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: EASE }}>
            <span className="inline-flex items-center gap-2 rounded-full border border-brand-200 bg-white px-3 py-1.5 text-xs font-semibold text-brand-800 shadow-sm">
              <Sparkles className="h-3.5 w-3.5" /> Smart expense tracking with AI
            </span>
            <h1 className="mt-5 text-4xl font-extrabold leading-[1.08] tracking-tight text-slate-900 sm:text-5xl lg:text-[56px]">
              Know where every <span className="text-brand-700">rupee</span> goes.
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
              KharchAI brings your income, expenses and budgets together, shows you clear monthly and category summaries, and gives you AI tips to spend smarter and save more.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link to={primaryCta.to} className="btn-primary h-12 rounded-full px-7 text-base">
                {primaryCta.label} <ArrowRight className="h-4 w-4" />
              </Link>
              {!isAuthenticated && (
                <Link to="/login" className="btn-secondary h-12 rounded-full px-7 text-base">
                  Log in
                </Link>
              )}
            </div>
            <ul className="mt-8 grid gap-2.5 text-sm text-slate-600 sm:grid-cols-2">
              {['Free to get started', 'No bank login required', 'Private to your account', 'Works on phone & desktop'].map((t) => (
                <li key={t} className="flex items-center gap-2">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-brand-100 text-brand-800">
                    <Check className="h-3 w-3" />
                  </span>
                  {t}
                </li>
              ))}
            </ul>
          </motion.div>
          <HeroPreview />
        </div>
      </section>

      {/* Built for */}
      <section className="border-y border-slate-100 bg-slate-50/60">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-x-8 gap-y-3 px-4 py-6 text-sm font-medium text-slate-500 sm:px-6">
          <span className="text-slate-400">Built for</span>
          {['Students', 'Salaried professionals', 'Freelancers', 'Families', 'First-time budgeters'].map((t) => (
            <span key={t} className="text-slate-700">{t}</span>
          ))}
        </div>
      </section>

      {/* Features */}
      <section id="features" className="scroll-mt-20">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:py-28">
          <motion.div {...reveal} className="mx-auto max-w-2xl text-center">
            <p className="text-sm font-semibold uppercase tracking-wider text-brand-700">Features</p>
            <h2 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">Everything you need to take charge of your spending</h2>
            <p className="mt-4 text-slate-600">From the first expense you log to a month of insights, KharchAI keeps your money organised.</p>
          </motion.div>
          <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(({ icon: Icon, title, text }, i) => (
              <motion.div key={title} {...reveal} transition={{ ...reveal.transition, delay: (i % 3) * 0.06 }} className="group rounded-3xl border border-slate-200/80 bg-white p-6 transition hover:-translate-y-0.5 hover:shadow-xl hover:shadow-brand-900/5">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-700 transition group-hover:bg-brand-800 group-hover:text-white">
                  <Icon className="h-6 w-6" />
                </span>
                <h3 className="mt-5 text-lg font-bold">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{text}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="scroll-mt-20 bg-brand-900 text-white">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:py-24">
          <motion.div {...reveal} className="max-w-2xl">
            <p className="text-sm font-semibold uppercase tracking-wider text-[#9be3c4]">How it works</p>
            <h2 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">Start in minutes. See results in a month.</h2>
          </motion.div>
          <div className="mt-12 grid gap-5 md:grid-cols-3">
            {STEPS.map((s, i) => (
              <motion.div key={s.n} {...reveal} transition={{ ...reveal.transition, delay: i * 0.08 }} className="rounded-3xl border border-white/10 bg-white/[0.04] p-6">
                <p className="text-sm font-bold text-[#9be3c4]">{s.n}</p>
                <h3 className="mt-3 text-xl font-bold">{s.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-brand-100/80">{s.text}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* AI spotlight */}
      <section className="overflow-hidden">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-20 sm:px-6 lg:grid-cols-2 lg:py-28">
          <motion.div {...reveal}>
            <p className="text-sm font-semibold uppercase tracking-wider text-brand-700">Meet KharchAI</p>
            <h2 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">Your personal money assistant</h2>
            <p className="mt-4 text-slate-600">
              Ask questions in plain language, by typing or speaking. KharchAI answers with clear figures from your own records, spots expenses that are creeping up, and suggests realistic ways to save.
            </p>
            <ul className="mt-6 space-y-3 text-sm text-slate-700">
              {['Spending summaries with your highest category', 'Alerts on unusual or increasing expenses', 'A quick saving tip every time you add a transaction', 'Voice questions on supported browsers'].map((t) => (
                <li key={t} className="flex gap-2.5">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-brand-700" />
                  {t}
                </li>
              ))}
            </ul>
          </motion.div>
          <motion.div {...reveal} className="rounded-[28px] border border-slate-200 bg-slate-50 p-4 shadow-xl shadow-brand-900/5 sm:p-5">
            <div className="flex items-center gap-2.5 border-b border-slate-200 pb-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white shadow-sm">
                <SpinningLogoMark className="h-6 w-6" />
              </span>
              <div>
                <p className="text-sm font-bold">KharchAI</p>
                <p className="text-[11px] text-slate-500">Example conversation</p>
              </div>
            </div>
            <div className="space-y-3 pt-4">
              <div className="ml-auto max-w-[80%] rounded-2xl rounded-tr-md bg-brand-800 px-4 py-2.5 text-sm text-white">How much did I spend on food this month?</div>
              <div className="max-w-[88%] rounded-2xl rounded-tl-md border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700 shadow-sm">
                <p>
                  You spent <span className="rounded-md bg-brand-50 px-1 font-semibold text-brand-800">₹5,920</span> on Food & Dining this month.
                </p>
                <p className="mt-2 text-[12px] font-bold uppercase tracking-wide text-brand-800">Key figures</p>
                <ul className="mt-1 space-y-1 text-[13px]">
                  <li>• 32% of your total spending</li>
                  <li>• <span className="font-semibold text-series-expense">+18%</span> vs last month</li>
                </ul>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Security */}
      <section id="security" className="scroll-mt-20 bg-slate-50">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:py-24">
          <motion.div {...reveal} className="mx-auto max-w-2xl text-center">
            <p className="text-sm font-semibold uppercase tracking-wider text-brand-700">Security & privacy</p>
            <h2 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">Your money data stays yours</h2>
          </motion.div>
          <div className="mt-12 grid gap-5 md:grid-cols-3">
            {[
              { icon: ShieldCheck, title: 'Private by design', text: 'Every record is tied to your account and protected with row-level security, so no other user can access it.' },
              { icon: Lock, title: 'Secure sign-in', text: 'Email and password accounts with email verification and password reset. We never ask for your bank login.' },
              { icon: Sparkles, title: 'Careful with AI', text: 'The assistant only receives summarised figures from your records. It can’t see your password or change your data.' },
            ].map(({ icon: Icon, title, text }, i) => (
              <motion.div key={title} {...reveal} transition={{ ...reveal.transition, delay: i * 0.06 }} className="rounded-3xl border border-slate-200 bg-white p-6">
                <Icon className="h-7 w-7 text-brand-700" />
                <h3 className="mt-4 text-lg font-bold">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{text}</p>
              </motion.div>
            ))}
          </div>
          <div className="mt-10 flex flex-wrap justify-center gap-x-8 gap-y-3 text-sm text-slate-600">
            <span className="flex items-center gap-2"><Smartphone className="h-4 w-4 text-brand-700" /> App-like on mobile</span>
            <span className="flex items-center gap-2"><Globe2 className="h-4 w-4 text-brand-700" /> INR by default, 12 currencies</span>
            <span className="flex items-center gap-2"><Bell className="h-4 w-4 text-brand-700" /> Budget alerts at 70% / 90% / 100%</span>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="scroll-mt-20">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-20 sm:px-6 lg:grid-cols-[1fr_1.4fr] lg:py-24">
          <motion.div {...reveal}>
            <p className="text-sm font-semibold uppercase tracking-wider text-brand-700">FAQ</p>
            <h2 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">Questions, answered</h2>
            <p className="mt-4 text-slate-600">Everything you need to know before you start.</p>
          </motion.div>
          <motion.div {...reveal}>
            {FAQS.map((f) => (
              <FaqItem key={f.q} {...f} />
            ))}
          </motion.div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="px-4 pb-20 sm:px-6">
        <motion.div {...reveal} className="relative mx-auto max-w-6xl overflow-hidden rounded-[32px] bg-linear-to-br from-brand-700 via-brand-800 to-brand-900 px-6 py-14 text-center text-white sm:px-12">
          <div className="absolute -right-24 -top-24 h-72 w-72 rounded-full bg-brand-500/30 blur-3xl" />
          <h2 className="relative text-3xl font-extrabold tracking-tight sm:text-4xl">Take control of your spending today</h2>
          <p className="relative mx-auto mt-3 max-w-xl text-brand-100/85">Join KharchAI and turn everyday expenses into clear insights and real savings.</p>
          <div className="relative mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <Link to={primaryCta.to} className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-white px-7 text-base font-semibold text-brand-900 transition hover:bg-brand-50">
              {primaryCta.label} <ArrowRight className="h-4 w-4" />
            </Link>
            {!isAuthenticated && (
              <Link to="/login" className="inline-flex h-12 items-center justify-center rounded-full border border-white/30 px-7 text-base font-semibold text-white transition hover:bg-white/10">
                I already have an account
              </Link>
            )}
          </div>
        </motion.div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200 pb-[env(safe-area-inset-bottom)]">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-8 text-sm text-slate-500 sm:flex-row sm:px-6">
          <div className="flex items-center gap-1.5">
            <SpinningLogoMark className="h-6 w-6" />
            <Wordmark className="text-base" />
          </div>
          <nav className="flex gap-6" aria-label="Footer">
            <a href="#features" className="hover:text-slate-800">Features</a>
            <a href="#security" className="hover:text-slate-800">Security</a>
            {isAuthenticated ? (
              <Link to="/dashboard" className="hover:text-slate-800">Dashboard</Link>
            ) : (
              <>
                <Link to="/login" className="hover:text-slate-800">Log in</Link>
                <Link to="/register" className="hover:text-slate-800">Sign up</Link>
              </>
            )}
          </nav>
          <p>© {new Date().getFullYear()} KharchAI</p>
        </div>
      </footer>
    </div>
  );
}
