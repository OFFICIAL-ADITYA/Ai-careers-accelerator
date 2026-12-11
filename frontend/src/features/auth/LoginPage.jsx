import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useDispatch } from 'react-redux';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Button } from '../../components/ui/button.jsx';
import { Input } from '../../components/ui/input.jsx';
import { Label } from '../../components/ui/label.jsx';
import { extractApiErrorMessage, loginUser, resendVerificationEmail } from './authApi.js';
import { AuthLayout } from './AuthLayout.jsx';
import { loginFormSchema } from './authSchemas.js';
import { setCredentials } from './authSlice.js';

export function LoginPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [serverError, setServerError] = useState('');
  const [needsVerificationEmail, setNeedsVerificationEmail] = useState('');
  const [resendMessage, setResendMessage] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(loginFormSchema),
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = async (values) => {
    setServerError('');
    setResendMessage('');
    setNeedsVerificationEmail('');

    try {
      const data = await loginUser(values);
      dispatch(setCredentials({ accessToken: data.accessToken, user: data.user }));

      if (data.user?.onboardingCompleted === false) {
        navigate('/onboarding', { replace: true });
        return;
      }

      const redirectTo = searchParams.get('redirect');
      const safeRedirect =
        redirectTo && redirectTo.startsWith('/') && !redirectTo.startsWith('//')
          ? redirectTo
          : '/dashboard';
      navigate(safeRedirect, { replace: true });
    } catch (error) {
      const code = error?.response?.data?.error?.code;
      if (code === 'EMAIL_NOT_VERIFIED') {
        setNeedsVerificationEmail(values.email);
      }
      setServerError(extractApiErrorMessage(error, 'Invalid email or password'));
    }
  };

  const handleResendVerification = async () => {
    if (!needsVerificationEmail) return;
    await resendVerificationEmail(needsVerificationEmail);
    setResendMessage('Verification email requested. Please check your inbox.');
  };

  return (
    <AuthLayout
      title="Sign in to NextOfSkill"
      description="Continue your ATS analysis, skill gaps, and interview preparation."
      footer={
        <>
          Don&apos;t have an account?{' '}
          <Link to="/register" className="font-medium text-[var(--primary-text)] hover:underline">
            Create one
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        {serverError ? (
          <div
            role="alert"
            className="rounded-[8px] border border-[var(--danger-text)]/30 bg-[var(--danger-bg)]/50 px-3 py-2.5 text-sm text-[var(--danger-text)]"
          >
            <p>{serverError}</p>
            {needsVerificationEmail ? (
              <button
                type="button"
                onClick={handleResendVerification}
                className="mt-1.5 text-xs font-semibold underline"
              >
                Resend verification email
              </button>
            ) : null}
          </div>
        ) : null}

        {resendMessage ? (
          <div
            role="status"
            className="rounded-[8px] border border-[var(--success-text)]/30 bg-[var(--success-bg)]/50 px-3 py-2 text-sm text-[var(--success-text)]"
          >
            {resendMessage}
          </div>
        ) : null}

        <div className="space-y-1.5">
          <Label htmlFor="login-email">Email</Label>
          <Input
            id="login-email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            error={errors.email}
            aria-describedby={errors.email ? 'login-email-error' : undefined}
            {...register('email')}
          />
          {errors.email ? (
            <p id="login-email-error" className="text-xs text-[var(--danger-text)]">
              {errors.email.message}
            </p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label htmlFor="login-password">Password</Label>
            <Link
              to="/forgot-password"
              className="text-xs font-medium text-[var(--primary-text)] hover:underline"
            >
              Forgot password?
            </Link>
          </div>
          <div className="relative">
            <Input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="••••••••"
              className="pr-10"
              error={errors.password}
              aria-describedby={errors.password ? 'login-password-error' : undefined}
              {...register('password')}
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute inset-y-0 right-0 flex items-center px-3 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Eye className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
          {errors.password ? (
            <p id="login-password-error" className="text-xs text-[var(--danger-text)]">
              {errors.password.message}
            </p>
          ) : null}
        </div>

        <Button type="submit" className="w-full" isLoading={isSubmitting}>
          Sign in
        </Button>
      </form>
    </AuthLayout>
  );
}

export default LoginPage;
