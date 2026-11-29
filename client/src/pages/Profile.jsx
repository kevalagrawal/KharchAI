import { Check, Globe2, KeyRound, Lock, LogOut, Mail, MonitorSmartphone, ShieldCheck, UserRound } from 'lucide-react';
import { Controller, useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import Avatar from '../components/common/Avatar';
import { Spinner } from '../components/common/LoadingSkeleton';
import PageHeader, { FieldError } from '../components/common/PageHeader';
import PasswordInput, { passwordRules } from '../components/common/PasswordInput';
import Select from '../components/common/Select';
import { ErrorState } from '../components/common/States';
import { useAuth } from '../hooks/useAuth';
import { profileService } from '../services';
import { CURRENCIES } from '../utils/constants';
import { formatCurrency, formatDate, formatDateTime } from '../utils/format';

/** Settings section: title + description on the left, form card on the right. */
function SettingsSection({ icon: Icon, title, description, children }) {
  return (
    <section className="grid gap-4 border-t border-slate-200 py-8 first:border-t-0 first:pt-0 lg:grid-cols-[280px_1fr] lg:gap-10">
      <div>
        <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
            <Icon className="h-4 w-4" />
          </span>
          {title}
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-500">{description}</p>
      </div>
      <div className="card overflow-hidden">{children}</div>
    </section>
  );
}

/** Footer bar for a settings form: helper text left, actions right. */
function FormFooter({ hint, children }) {
  return (
    <div className="flex flex-col gap-3 border-t border-slate-100 bg-slate-50/70 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
      <p className="text-xs text-slate-500">{hint}</p>
      <div className="flex justify-end gap-2">{children}</div>
    </div>
  );
}

function PersonalInfoForm() {
  const { profile, user, setProfile } = useAuth();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting, isDirty },
  } = useForm({ values: { fullName: profile?.fullName ?? '' } });

  async function onSubmit({ fullName }) {
    try {
      const { data } = await profileService.update({ fullName: fullName.trim() || null });
      setProfile(data);
      reset({ fullName: data.fullName ?? '' });
      toast.success('Personal information saved');
    } catch (err) {
      toast.error(err.message || 'Could not save your details');
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      <div className="grid gap-5 p-5 sm:grid-cols-2 sm:p-6">
        <div className="sm:col-span-2">
          <label htmlFor="fullName" className="label">
            Full name
          </label>
          <input
            id="fullName"
            autoComplete="name"
            placeholder="Your name"
            className={`input ${errors.fullName ? 'input-error' : ''}`}
            {...register('fullName', {
              maxLength: { value: 100, message: 'Name must be 100 characters or fewer' },
              validate: (v) => v.trim().length > 0 || 'Name cannot be empty',
            })}
          />
          <FieldError error={errors.fullName} />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="email" className="label">
            Email address
          </label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input id="email" className="input pl-9 pr-9" value={user?.email ?? ''} disabled readOnly />
            <Lock className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          </div>
          <p className="mt-1 text-xs text-slate-500">Your sign-in email can't be changed here.</p>
        </div>
      </div>
      <FormFooter hint={isDirty ? 'You have unsaved changes.' : 'Shown in the app header and greetings.'}>
        {isDirty && (
          <button type="button" className="btn-ghost" onClick={() => reset()} disabled={isSubmitting}>
            Cancel
          </button>
        )}
        <button type="submit" className="btn-primary" disabled={isSubmitting || !isDirty}>
          {isSubmitting && <Spinner />}
          Save changes
        </button>
      </FormFooter>
    </form>
  );
}

function PreferencesForm() {
  const { profile, setProfile } = useAuth();
  const {
    control,
    handleSubmit,
    reset,
    watch,
    formState: { isSubmitting, isDirty },
  } = useForm({ values: { currency: profile?.currency ?? 'INR' } });
  const currency = watch('currency');

  async function onSubmit(values) {
    try {
      const { data } = await profileService.update({ currency: values.currency });
      setProfile(data);
      reset({ currency: data.currency });
      toast.success('Preferences saved');
    } catch (err) {
      toast.error(err.message || 'Could not save preferences');
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      <div className="grid gap-5 p-5 sm:grid-cols-2 sm:p-6">
        <div>
          <label htmlFor="currency" className="label">
            Reporting currency
          </label>
          <Controller
            name="currency"
            control={control}
            render={({ field }) => (
              <Select id="currency" ref={field.ref} value={field.value} onChange={field.onChange} onBlur={field.onBlur} options={CURRENCIES} menuWidth={260} />
            )}
          />
        </div>
        <div>
          <p className="label">Preview</p>
          <div className="flex h-[42px] items-center rounded-xl border border-dashed border-slate-300 bg-slate-50 px-3 text-sm">
            <span className="tabular font-semibold text-slate-900">{formatCurrency(18500, currency)}</span>
            <span className="ml-2 text-xs text-slate-400">example amount</span>
          </div>
        </div>
        <p className="text-xs leading-relaxed text-slate-500 sm:col-span-2">
          Changes how amounts are displayed. Existing amounts are <span className="font-medium text-slate-700">not converted</span>, so keep one currency for all your records.
        </p>
      </div>
      <FormFooter hint={isDirty ? 'You have unsaved changes.' : 'Applies everywhere in the app.'}>
        {isDirty && (
          <button type="button" className="btn-ghost" onClick={() => reset()} disabled={isSubmitting}>
            Cancel
          </button>
        )}
        <button type="submit" className="btn-primary" disabled={isSubmitting || !isDirty}>
          {isSubmitting && <Spinner />}
          Save preferences
        </button>
      </FormFooter>
    </form>
  );
}

const PASSWORD_CHECKS = [
  { label: 'At least 8 characters', test: (v) => v.length >= 8 },
  { label: 'Contains a letter', test: (v) => /[A-Za-z]/.test(v) },
  { label: 'Contains a number', test: (v) => /\d/.test(v) },
  { label: 'Contains a symbol (recommended)', test: (v) => /[^A-Za-z0-9]/.test(v) },
];

function strength(v) {
  if (!v) return { score: 0, label: '', color: 'bg-slate-200' };
  const passed = PASSWORD_CHECKS.filter((c) => c.test(v)).length + (v.length >= 12 ? 1 : 0);
  if (passed <= 2) return { score: 1, label: 'Weak', color: 'bg-red-500' };
  if (passed === 3) return { score: 2, label: 'Fair', color: 'bg-amber-500' };
  if (passed === 4) return { score: 3, label: 'Good', color: 'bg-brand-500' };
  return { score: 4, label: 'Strong', color: 'bg-brand-700' };
}

function PasswordForm() {
  const { updatePassword } = useAuth();
  const {
    register,
    handleSubmit,
    watch,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({ defaultValues: { password: '', confirmPassword: '' } });
  const password = watch('password');
  const s = strength(password);

  async function onSubmit({ password: next }) {
    try {
      await updatePassword(next);
      reset();
      toast.success('Password updated');
    } catch (err) {
      toast.error(err.message || 'Could not change password');
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      <div className="grid gap-5 p-5 sm:grid-cols-2 sm:p-6">
        <div>
          <label htmlFor="new-password" className="label">
            New password
          </label>
          <PasswordInput id="new-password" autoComplete="new-password" className={errors.password ? 'input-error' : ''} {...register('password', passwordRules)} />
          <FieldError error={errors.password} />
        </div>
        <div>
          <label htmlFor="confirm-password" className="label">
            Confirm new password
          </label>
          <PasswordInput
            id="confirm-password"
            autoComplete="new-password"
            className={errors.confirmPassword ? 'input-error' : ''}
            {...register('confirmPassword', { validate: (v) => v === watch('password') || 'Passwords do not match' })}
          />
          <FieldError error={errors.confirmPassword} />
        </div>
        <div className="sm:col-span-2">
          <div className="flex items-center gap-3">
            <div className="grid flex-1 grid-cols-4 gap-1.5" aria-hidden="true">
              {[1, 2, 3, 4].map((i) => (
                <span key={i} className={`h-1.5 rounded-full transition-colors ${i <= s.score ? s.color : 'bg-slate-200'}`} />
              ))}
            </div>
            <span className="w-14 text-right text-xs font-semibold text-slate-600" aria-live="polite">
              {s.label}
            </span>
          </div>
          <ul className="mt-3 grid gap-1.5 sm:grid-cols-2">
            {PASSWORD_CHECKS.map((c) => {
              const ok = c.test(password);
              return (
                <li key={c.label} className={`flex items-center gap-2 text-xs ${ok ? 'text-brand-700' : 'text-slate-500'}`}>
                  <span className={`flex h-4 w-4 items-center justify-center rounded-full ${ok ? 'bg-brand-100' : 'bg-slate-100'}`}>
                    {ok && <Check className="h-3 w-3" />}
                  </span>
                  {c.label}
                </li>
              );
            })}
          </ul>
        </div>
      </div>
      <FormFooter hint="You'll stay signed in on this device after changing it.">
        <button type="submit" className="btn-primary" disabled={isSubmitting || !password}>
          {isSubmitting && <Spinner />}
          Update password
        </button>
      </FormFooter>
    </form>
  );
}

export default function Profile() {
  const { profile, user, profileError, reloadProfile, signOut } = useAuth();
  const name = profile?.fullName || user?.email?.split('@')[0] || 'Your account';
  const verified = Boolean(user?.email_confirmed_at || user?.confirmed_at);

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader title="Settings" description="Manage your profile, preferences and account security." />

      {/* Profile header */}
      <div className="card mb-8 flex items-start gap-4 p-5 sm:items-center sm:gap-5 sm:p-6">
        <Avatar size="lg" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-lg font-bold text-slate-900">{name}</p>
          <p className="truncate text-sm text-slate-500">{user?.email}</p>
          <div className="mt-2.5 flex flex-wrap gap-2 text-xs">
            <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-medium ${verified ? 'bg-brand-50 text-brand-800' : 'bg-amber-50 text-amber-800'}`}>
              <ShieldCheck className="h-3.5 w-3.5" /> {verified ? 'Email verified' : 'Email not verified'}
            </span>
            {profile?.currency && (
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 font-medium text-slate-700">
                <Globe2 className="h-3.5 w-3.5" /> {profile.currency}
              </span>
            )}
            {profile?.createdAt && <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-1 font-medium text-slate-700">Member since {formatDate(profile.createdAt)}</span>}
          </div>
        </div>
      </div>

      {profileError ? (
        <div className="card">
          <ErrorState error={profileError} title="Couldn't load your profile" onRetry={reloadProfile} />
        </div>
      ) : (
        <>
          <SettingsSection icon={UserRound} title="Personal information" description="Your name as it appears across KharchAI.">
            <PersonalInfoForm />
          </SettingsSection>
          <SettingsSection icon={Globe2} title="Preferences" description="Choose the currency used to display your income, expenses and budgets.">
            <PreferencesForm />
          </SettingsSection>
        </>
      )}

      <SettingsSection icon={KeyRound} title="Security" description="Use a strong, unique password to keep your financial data safe.">
        <PasswordForm />
      </SettingsSection>

      <SettingsSection icon={MonitorSmartphone} title="Session" description="Manage your sign-in on this device.">
        <div className="grid gap-4 p-5 sm:grid-cols-2 sm:p-6">
          <div>
            <p className="text-xs font-medium text-slate-500">Signed in as</p>
            <p className="mt-0.5 truncate text-sm font-semibold text-slate-900">{user?.email}</p>
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Last sign-in</p>
            <p className="mt-0.5 text-sm font-semibold text-slate-900">{user?.last_sign_in_at ? formatDateTime(user.last_sign_in_at) : '—'}</p>
          </div>
        </div>
        <FormFooter hint="You'll need your email and password to sign in again.">
          <button
            type="button"
            className="btn-secondary border-red-200 text-red-600 hover:bg-red-50"
            onClick={() => signOut().catch((err) => toast.error(err.message || 'Could not sign out'))}
          >
            <LogOut className="h-4 w-4" /> Sign out
          </button>
        </FormFooter>
      </SettingsSection>
    </div>
  );
}
