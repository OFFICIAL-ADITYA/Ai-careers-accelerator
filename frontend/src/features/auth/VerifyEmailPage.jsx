import { CheckCircle2, Mail } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Button } from '../../components/ui/button.jsx';
import { Input } from '../../components/ui/input.jsx';
import { Label } from '../../components/ui/label.jsx';
import { extractApiErrorMessage, resendVerificationEmail, verifyEmailToken } from './authApi.js';
import { AuthLayout } from './AuthLayout.jsx';

const verificationPromisesByToken = new Map();

function verifyOnce(token) {
  if (!verificationPromisesByToken.has(token)) {
    verificationPromisesByToken.set(token, verifyEmailToken(token));
  }
  return verificationPromisesByToken.get(token);
}

export function VerifyEmailPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');
  const initialEmail = searchParams.get('email') || '';

  const [status, setStatus] = useState(token ? 'verifying' : 'pending');
  const [errorMessage, setErrorMessage] = useState('');
  const [email, setEmail] = useState(initialEmail);
  const [resendInfo, setResendInfo] = useState('');

  useEffect(() => {
    if (!token) return;
    let active = true;

    verifyOnce(token)
      .then(() => {
        if (active) setStatus('verified');
      })
      .catch((err) => {
        if (active) {
          setStatus('error');
          setErrorMessage(extractApiErrorMessage(err, 'Verification link is invalid or expired.'));
        }
      });

    return () => {
      active = false;
    };
  }, [token]);

  const handleResend = async (e) => {
    e.preventDefault();
    setResendInfo('');
    if (!email.trim()) return;
    await resendVerificationEmail(email.trim());
    setResendInfo('If an unverified account exists for that email, a fresh link has been sent.');
  };

  return (
    <AuthLayout
      title="Email verification"
      description="Verified accounts keep your resume and career profile protected."
    >
      {status === 'verifying' ? (
        <p className="text-sm text-[var(--text-secondary)]">Verifying your email address...</p>
      ) : status === 'verified' ? (
        <div className="space-y-4 text-center">
          <CheckCircle2
            className="mx-auto h-10 w-10 text-[var(--success-text)]"
            aria-hidden="true"
          />
          <p className="text-sm font-medium text-[var(--text-primary)]">
            Your email address has been verified!
          </p>
          <Button asChild className="w-full">
            <Link to="/login">Proceed to Sign In</Link>
          </Button>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-start gap-3 rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-elevated)] p-3 text-sm text-[var(--text-secondary)]">
            <Mail
              className="mt-0.5 h-4 w-4 shrink-0 text-[var(--primary-text)]"
              aria-hidden="true"
            />
            <p>
              {status === 'error'
                ? errorMessage
                : 'Check your inbox for a verification link before signing in.'}
            </p>
          </div>

          <form onSubmit={handleResend} className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="verify-resend-email">Resend verification link</Label>
              <Input
                id="verify-resend-email"
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
            <Button type="submit" variant="secondary" className="w-full">
              Resend email
            </Button>
          </form>

          {resendInfo ? (
            <p role="status" className="text-xs text-[var(--success-text)]">
              {resendInfo}
            </p>
          ) : null}

          <div className="text-center">
            <Link
              to="/login"
              className="text-xs font-medium text-[var(--primary-text)] hover:underline"
            >
              Back to Sign In
            </Link>
          </div>
        </div>
      )}
    </AuthLayout>
  );
}

export default VerifyEmailPage;
