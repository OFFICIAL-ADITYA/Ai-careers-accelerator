import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { Button } from '../../components/ui/button.jsx';
import { Input } from '../../components/ui/input.jsx';
import { Label } from '../../components/ui/label.jsx';
import { extractApiErrorMessage, forgotPasswordRequest } from './authApi.js';
import { AuthLayout } from './AuthLayout.jsx';
import { forgotPasswordFormSchema } from './authSchemas.js';

export function ForgotPasswordPage() {
  const [submitted, setSubmitted] = useState(false);
  const [serverError, setServerError] = useState('');

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(forgotPasswordFormSchema),
    defaultValues: { email: '' },
  });

  const onSubmit = async (values) => {
    setServerError('');
    try {
      await forgotPasswordRequest(values.email);
      setSubmitted(true);
    } catch (error) {
      setServerError(extractApiErrorMessage(error));
    }
  };

  return (
    <AuthLayout
      title="Forgot your password?"
      description="Enter your email address and we will send a single-use password reset link."
      footer={
        <Link to="/login" className="font-medium text-[var(--primary-text)] hover:underline">
          Return to Sign In
        </Link>
      }
    >
      {submitted ? (
        <div
          role="status"
          className="rounded-[8px] border border-[var(--success-text)]/30 bg-[var(--success-bg)]/50 p-3 text-sm text-[var(--success-text)]"
        >
          If an account exists for that email address, a password reset link has been sent.
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          {serverError ? (
            <p role="alert" className="text-sm text-[var(--danger-text)]">
              {serverError}
            </p>
          ) : null}

          <div className="space-y-1.5">
            <Label htmlFor="forgot-email">Email address</Label>
            <Input
              id="forgot-email"
              type="email"
              placeholder="you@example.com"
              error={errors.email}
              {...register('email')}
            />
            {errors.email ? (
              <p className="text-xs text-[var(--danger-text)]">{errors.email.message}</p>
            ) : null}
          </div>

          <Button type="submit" className="w-full" isLoading={isSubmitting}>
            Send reset link
          </Button>
        </form>
      )}
    </AuthLayout>
  );
}

export default ForgotPasswordPage;
