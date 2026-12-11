import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff } from 'lucide-react';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '../../components/ui/button.jsx';
import { Input } from '../../components/ui/input.jsx';
import { Label } from '../../components/ui/label.jsx';
import { cn } from '../../lib/utils.js';
import { extractApiErrorMessage, registerUser } from './authApi.js';
import { AuthLayout } from './AuthLayout.jsx';
import { registerFormSchema } from './authSchemas.js';

const PROFILE_TYPES = [
  { value: 'student', label: 'Student', hint: 'Seeking internships & campus readiness' },
  { value: 'job_seeker', label: 'Job Seeker', hint: 'Fresh grad or career transition' },
  { value: 'professional', label: 'Professional', hint: 'Advancing into mid/senior roles' },
];

export function RegisterPage() {
  const navigate = useNavigate();
  const [serverError, setServerError] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    control,
    setValue,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(registerFormSchema),
    defaultValues: {
      fullName: '',
      email: '',
      password: '',
      careerProfileType: 'student',
    },
  });

  const selectedType = useWatch({ control, name: 'careerProfileType' });

  const onSubmit = async (values) => {
    setServerError('');
    try {
      await registerUser(values);
      navigate(`/verify-email?email=${encodeURIComponent(values.email)}`, { replace: true });
    } catch (error) {
      setServerError(extractApiErrorMessage(error, 'Unable to create account'));
    }
  };

  return (
    <AuthLayout
      title="Create your NextOfSkill account"
      description="Analyse your resume, close skill gaps, and track job applications in one workspace."
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" className="font-medium text-[var(--primary-text)] hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        {serverError ? (
          <div
            role="alert"
            className="rounded-[8px] border border-[var(--danger-text)]/30 bg-[var(--danger-bg)]/50 px-3 py-2 text-sm text-[var(--danger-text)]"
          >
            {serverError}
          </div>
        ) : null}

        <div className="space-y-1.5">
          <Label htmlFor="register-fullName">Full name</Label>
          <Input
            id="register-fullName"
            placeholder="Aarav Sharma"
            autoComplete="name"
            error={errors.fullName}
            aria-describedby={errors.fullName ? 'register-fullName-error' : undefined}
            {...register('fullName')}
          />
          {errors.fullName ? (
            <p id="register-fullName-error" className="text-xs text-[var(--danger-text)]">
              {errors.fullName.message}
            </p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="register-email">Email</Label>
          <Input
            id="register-email"
            type="email"
            placeholder="aarav@example.com"
            autoComplete="email"
            error={errors.email}
            aria-describedby={errors.email ? 'register-email-error' : undefined}
            {...register('email')}
          />
          {errors.email ? (
            <p id="register-email-error" className="text-xs text-[var(--danger-text)]">
              {errors.email.message}
            </p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="register-password">Password</Label>
          <div className="relative">
            <Input
              id="register-password"
              type={showPassword ? 'text' : 'password'}
              placeholder="Min 8 chars, upper, lower, number, symbol"
              autoComplete="new-password"
              className="pr-10"
              error={errors.password}
              aria-describedby={errors.password ? 'register-password-error' : undefined}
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
            <p id="register-password-error" className="text-xs text-[var(--danger-text)]">
              {errors.password.message}
            </p>
          ) : null}
        </div>

        <fieldset className="space-y-2">
          <legend className="text-sm font-medium text-[var(--text-primary)]">Career profile</legend>
          <div className="grid gap-2">
            {PROFILE_TYPES.map((item) => {
              const active = selectedType === item.value;
              return (
                <button
                  key={item.value}
                  type="button"
                  onClick={() =>
                    setValue('careerProfileType', item.value, { shouldValidate: true })
                  }
                  aria-pressed={active}
                  className={cn(
                    'flex flex-col rounded-[8px] border px-3 py-2 text-left transition-colors cursor-pointer',
                    active
                      ? 'border-[var(--primary)] bg-[var(--accent-soft)]'
                      : 'border-[var(--border-default)] bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)]'
                  )}
                >
                  <span className="text-sm font-medium text-[var(--text-primary)]">
                    {item.label}
                  </span>
                  <span className="text-xs text-[var(--text-secondary)]">{item.hint}</span>
                </button>
              );
            })}
          </div>
          {errors.careerProfileType ? (
            <p className="text-xs text-[var(--danger-text)]">{errors.careerProfileType.message}</p>
          ) : null}
        </fieldset>

        <Button type="submit" className="w-full" isLoading={isSubmitting}>
          Create account
        </Button>
      </form>
    </AuthLayout>
  );
}

export default RegisterPage;
