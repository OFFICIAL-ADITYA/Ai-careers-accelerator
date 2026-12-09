import { zodResolver } from '@hookform/resolvers/zod';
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
            <Input
              id="reset-password"
              type="password"
              error={errors.newPassword}
              {...register('newPassword')}
            />
            {errors.newPassword ? (
              <p className="text-xs text-[var(--danger-text)]">{errors.newPassword.message}</p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="reset-confirm">Confirm new password</Label>
            <Input
              id="reset-confirm"
              type="password"
              error={errors.confirmPassword}
              {...register('confirmPassword')}
            />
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
