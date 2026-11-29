import { MailCheck } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import { Link, useNavigate } from 'react-router-dom';
import { Spinner } from '../components/common/LoadingSkeleton';
import { FieldError } from '../components/common/PageHeader';
import PasswordInput, { emailRules, passwordRules } from '../components/common/PasswordInput';
import { useAuth } from '../hooks/useAuth';
import { hasDemo } from '../utils/demo';

export default function Register() {
  const { signUp } = useAuth();
  const navigate = useNavigate();
  const [authError, setAuthError] = useState('');
  const [sentTo, setSentTo] = useState('');
  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm({ defaultValues: { fullName: '', email: '', password: '', confirmPassword: '' } });

  async function onSubmit({ fullName, email, password }) {
    setAuthError('');
    try {
      const { needsConfirmation } = await signUp({ fullName: fullName.trim(), email: email.trim(), password });
      if (needsConfirmation) {
        setSentTo(email.trim());
      } else {
        toast.success('Account created. Welcome!');
        navigate('/dashboard', { replace: true });
      }
    } catch (err) {
      setAuthError(/already registered/i.test(err.message) ? 'An account with this email already exists. Try signing in.' : err.message || 'Could not create account.');
    }
  }

  if (sentTo) {
    return (
      <div className="text-center">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
          <MailCheck className="h-6 w-6" />
        </span>
        <h1 className="mt-4 text-xl font-semibold">Check your email</h1>
        <p className="mt-2 text-sm text-slate-500">
          We sent a confirmation link to <span className="font-medium text-slate-700">{sentTo}</span>. Click it to activate your account, then sign in.
        </p>
        <Link to="/login" className="btn-secondary mt-6">
          Back to sign in
        </Link>
      </div>
    );
  }

  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight">Create your account</h1>
      <p className="mt-1.5 text-sm text-slate-500">Start tracking your money in under a minute.</p>

      <form onSubmit={handleSubmit(onSubmit)} className="mt-8 space-y-4" noValidate>
        {authError && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700" role="alert">
            {authError}
          </div>
        )}
        <div>
          <label htmlFor="fullName" className="label">
            Full name
          </label>
          <input
            id="fullName"
            autoComplete="name"
            className={`input ${errors.fullName ? 'input-error' : ''}`}
            {...register('fullName', {
              required: 'Name is required',
              maxLength: { value: 100, message: 'Name must be 100 characters or fewer' },
              validate: (v) => v.trim().length > 0 || 'Name is required',
            })}
          />
          <FieldError error={errors.fullName} />
        </div>
        <div>
          <label htmlFor="email" className="label">
            Email
          </label>
          <input id="email" type="email" autoComplete="email" className={`input ${errors.email ? 'input-error' : ''}`} {...register('email', emailRules)} />
          <FieldError error={errors.email} />
        </div>
        <div>
          <label htmlFor="password" className="label">
            Password
          </label>
          <PasswordInput id="password" autoComplete="new-password" className={errors.password ? 'input-error' : ''} {...register('password', passwordRules)} />
          <FieldError error={errors.password} />
        </div>
        <div>
          <label htmlFor="confirmPassword" className="label">
            Confirm password
          </label>
          <PasswordInput
            id="confirmPassword"
            autoComplete="new-password"
            className={errors.confirmPassword ? 'input-error' : ''}
            {...register('confirmPassword', {
              required: 'Please confirm your password',
              validate: (v) => v === watch('password') || 'Passwords do not match',
            })}
          />
          <FieldError error={errors.confirmPassword} />
        </div>
        <button type="submit" className="btn-primary w-full py-2.5" disabled={isSubmitting}>
          {isSubmitting && <Spinner />}
          {isSubmitting ? 'Creating account…' : 'Create account'}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-slate-500">
        Already have an account?{' '}
        <Link to="/login" className="font-medium text-brand-600 hover:text-brand-700">
          Sign in
        </Link>
      </p>
      {hasDemo && (
        <p className="mt-3 rounded-xl bg-brand-50/70 px-3 py-2.5 text-center text-[13px] text-brand-900">
          Just evaluating?{' '}
          <Link to="/login" className="font-semibold underline-offset-2 hover:underline">
            Sign in with the demo account
          </Link>{' '}
          instead.
        </p>
      )}
    </div>
  );
}
