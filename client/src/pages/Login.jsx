import { useState } from 'react';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Spinner } from '../components/common/LoadingSkeleton';
import { FieldError } from '../components/common/PageHeader';
import PasswordInput, { emailRules } from '../components/common/PasswordInput';
import { useAuth } from '../hooks/useAuth';
import { DEMO, hasDemo } from '../utils/demo';


export default function Login() {
  const { signIn } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [authError, setAuthError] = useState('');
  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm({ defaultValues: { email: DEMO.email, password: DEMO.password } });

  function signInWithDemo() {
    setValue('email', DEMO.email, { shouldValidate: true });
    setValue('password', DEMO.password, { shouldValidate: true });
    handleSubmit(onSubmit)();
  }

  async function onSubmit({ email, password }) {
    setAuthError('');
    try {
      await signIn(email.trim(), password);
      toast.success('Welcome back!');
      navigate(location.state?.from?.pathname || '/dashboard', { replace: true });
    } catch (err) {
      setAuthError(
        /email not confirmed/i.test(err.message)
          ? 'Please confirm your email address first. Check your inbox for the confirmation link.'
          : /invalid login credentials/i.test(err.message)
            ? 'Incorrect email or password.'
            : err.message || 'Could not sign in. Please try again.',
      );
    }
  }

  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight">Sign in</h1>
      <p className="mt-1.5 text-sm text-slate-500">Welcome back. Enter your details to continue.</p>

      {hasDemo && (
        <div className="mt-6 rounded-2xl border border-brand-100 bg-brand-50/70 p-4">
          <p className="text-sm font-semibold text-brand-900">Evaluating KharchAI? Use the demo account</p>
          <dl className="mt-2 space-y-1 text-[13px] text-slate-700">
            <div className="flex gap-2">
              <dt className="w-16 text-slate-500">Email</dt>
              <dd className="min-w-0 truncate font-medium">{DEMO.email}</dd>
            </div>
            <div className="flex gap-2">
              <dt className="w-16 text-slate-500">Password</dt>
              <dd className="font-medium">{DEMO.password}</dd>
            </div>
          </dl>
          <button type="button" onClick={signInWithDemo} disabled={isSubmitting} className="btn-primary mt-3 w-full rounded-full">
            {isSubmitting ? <Spinner /> : null}
            Use demo account
          </button>
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="mt-8 space-y-4" noValidate>
        {authError && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700" role="alert">
            {authError}
          </div>
        )}
        <div>
          <label htmlFor="email" className="label">
            Email
          </label>
          <input id="email" type="email" autoComplete="email" className={`input ${errors.email ? 'input-error' : ''}`} {...register('email', emailRules)} />
          <FieldError error={errors.email} />
        </div>
        <div>
          <div className="flex items-center justify-between">
            <label htmlFor="password" className="label">
              Password
            </label>
            <Link to="/forgot-password" className="mb-1.5 text-xs font-medium text-brand-600 hover:text-brand-700">
              Forgot password?
            </Link>
          </div>
          <PasswordInput
            id="password"
            autoComplete="current-password"
            className={errors.password ? 'input-error' : ''}
            {...register('password', { required: 'Password is required' })}
          />
          <FieldError error={errors.password} />
        </div>
        <button type="submit" className="btn-primary w-full py-2.5" disabled={isSubmitting}>
          {isSubmitting && <Spinner />}
          {isSubmitting ? 'Signing in…' : 'Sign in'}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-slate-500">
        New here?{' '}
        <Link to="/register" className="font-medium text-brand-600 hover:text-brand-700">
          Create an account
        </Link>
      </p>
    </div>
  );
}
