import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useSearchParams } from 'react-router-dom';
import { Button } from '../../components/ui/button.jsx';
import { Input } from '../../components/ui/input.jsx';
import { Label } from '../../components/ui/label.jsx';
import { extractApiErrorMessage, resetPasswordConfirm } from './authApi.js';
import { AuthLayout } from './AuthLayout.jsx';
import { resetPasswordFormSchema } from './authSchemas.js';

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';
  const [done, setDone] = useState(false);
  const [serverError, setServerError] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(resetPasswordFormSchema),
    defaultValues: { newPassword: '', confirmPassword: '' },
  });

  const onSubmit = async (values) => {
    setServerError('');
    if (!token) {
      setServerError('Reset token is missing from the URL.');
      return;
    }

    try {
      await resetPasswordConfirm({ token, newPassword: values.newPassword });
      setDone(true);
    } catch (error) {
      setServerError(extractApiErrorMessage(error, 'Reset link is invalid or expired.'));
    }
  };

  return (
    <AuthLayout
      title="Set a new password"
      description="All existing sessions will be signed out once your password changes."
    >
      {done ? (
        <div className="space-y-4">
          <p
            role="status"
            className="rounded-[8px] border border-[var(--success-text)]/30 bg-[var(--success-bg)]/50 p-3 text-sm text-[var(--success-text)]"
          >
            Password reset complete. You can now sign in with your new password.
          </p>
          <Button asChild className="w-full">
            <Link to="/login">Sign in</Link>
          </Button>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          {serverError ? (
            <p role="alert" className="text-sm text-[var(--danger-text)]">
              {serverError}
            </p>
          ) : null}

          <div className="space-y-1.5">
            <Label htmlFor="reset-password">New password</Label>
            <div className="relative">
              <Input
                id="reset-password"
                type={showNewPassword ? 'text' : 'password'}
                className="pr-10"
                error={errors.newPassword}
                {...register('newPassword')}
              />
              <button
                type="button"
                onClick={() => setShowNewPassword((prev) => !prev)}
                aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                className="absolute inset-y-0 right-0 flex items-center px-3 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                {showNewPassword ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
            {errors.newPassword ? (
              <p className="text-xs text-[var(--danger-text)]">{errors.newPassword.message}</p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="reset-confirm">Confirm new password</Label>
            <div className="relative">
              <Input
                id="reset-confirm"
                type={showConfirmPassword ? 'text' : 'password'}
                className="pr-10"
                error={errors.confirmPassword}
                {...register('confirmPassword')}
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword((prev) => !prev)}
                aria-label={
                  showConfirmPassword ? 'Hide confirmation password' : 'Show confirmation password'
                }
                className="absolute inset-y-0 right-0 flex items-center px-3 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                {showConfirmPassword ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
            {errors.confirmPassword ? (
              <p className="text-xs text-[var(--danger-text)]">{errors.confirmPassword.message}</p>
            ) : null}
          </div>

          <Button type="submit" className="w-full" isLoading={isSubmitting}>
            Update password
          </Button>
        </form>
      )}
    </AuthLayout>
  );
}

export default ResetPasswordPage;
