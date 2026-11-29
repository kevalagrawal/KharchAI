import { KeyRound } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import { Link, useNavigate } from 'react-router-dom';
import { FullPageLoader, Spinner } from '../components/common/LoadingSkeleton';
import { FieldError } from '../components/common/PageHeader';
import PasswordInput, { passwordRules } from '../components/common/PasswordInput';
import { useAuth } from '../hooks/useAuth';

/**
 * Target of the password-reset email. Supabase exchanges the link's token
 * for a recovery session (detectSessionInUrl), then the user sets a new password.
 */
export default function ResetPassword() {
  const { session, initializing, updatePassword, clearPasswordRecovery } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm({ defaultValues: { password: '', confirmPassword: '' } });

  if (initializing) return <FullPageLoader />;

  if (!session) {
    return (
      <div className="text-center">
        <h1 className="text-xl font-semibold">Reset link invalid or expired</h1>
        <p className="mt-2 text-sm text-slate-500">Password reset links can only be used once and expire after a while. Request a new one.</p>
        <Link to="/forgot-password" className="btn-primary mt-6">
          Request new link
        </Link>
      </div>
    );
  }

  async function onSubmit({ password }) {
    setError('');
    try {
      await updatePassword(password);
      clearPasswordRecovery();
      toast.success('Password updated');
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(err.message || 'Could not update password.');
    }
  }

  return (
    <div>
      <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
        <KeyRound className="h-5 w-5" />
      </span>
      <h1 className="mt-4 text-2xl font-semibold tracking-tight">Choose a new password</h1>
      <p className="mt-1.5 text-sm text-slate-500">For {session.user.email}</p>
      <form onSubmit={handleSubmit(onSubmit)} className="mt-8 space-y-4" noValidate>
        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700" role="alert">
            {error}
          </div>
        )}
        <div>
          <label htmlFor="password" className="label">
            New password
          </label>
          <PasswordInput id="password" autoComplete="new-password" className={errors.password ? 'input-error' : ''} {...register('password', passwordRules)} />
          <FieldError error={errors.password} />
        </div>
        <div>
          <label htmlFor="confirmPassword" className="label">
            Confirm new password
          </label>
          <PasswordInput
            id="confirmPassword"
            autoComplete="new-password"
            className={errors.confirmPassword ? 'input-error' : ''}
            {...register('confirmPassword', { validate: (v) => v === watch('password') || 'Passwords do not match' })}
          />
          <FieldError error={errors.confirmPassword} />
        </div>
        <button type="submit" className="btn-primary w-full py-2.5" disabled={isSubmitting}>
          {isSubmitting && <Spinner />}
          Update password
        </button>
      </form>
    </div>
  );
}
