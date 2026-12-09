import { Suspense, lazy } from 'react';
import { ShieldAlert } from 'lucide-react';
import { useSelector } from 'react-redux';
import { Link, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { SkeletonCard } from '../components/common/SkeletonCard.jsx';
import { AppShell } from '../components/layout/AppShell.jsx';
import { Button } from '../components/ui/button.jsx';
import { selectAuth } from '../features/auth/authSlice.js';

const LandingPage = lazy(() => import('../pages/LandingPage.jsx'));
const NotFoundPage = lazy(() => import('../pages/NotFoundPage.jsx'));
const NotificationsPage = lazy(() => import('../features/notifications/NotificationsPage.jsx'));
const LoginPage = lazy(() => import('../features/auth/LoginPage.jsx'));
const RegisterPage = lazy(() => import('../features/auth/RegisterPage.jsx'));
const VerifyEmailPage = lazy(() => import('../features/auth/VerifyEmailPage.jsx'));
const ForgotPasswordPage = lazy(() => import('../features/auth/ForgotPasswordPage.jsx'));
const ResetPasswordPage = lazy(() => import('../features/auth/ResetPasswordPage.jsx'));
const OnboardingPage = lazy(() => import('../features/onboarding/OnboardingPage.jsx'));
const ProfileSettingsPage = lazy(() => import('../features/profile/ProfileSettingsPage.jsx'));
const ResumesPage = lazy(() => import('../features/resumes/ResumesPage.jsx'));
const SkillsPage = lazy(() => import('../features/skills/SkillsPage.jsx'));
const JobsPage = lazy(() => import('../features/jobs/JobsPage.jsx'));
const InterviewsPage = lazy(() => import('../features/interviews/InterviewsPage.jsx'));
const AssessmentsPage = lazy(() => import('../features/assessments/AssessmentsPage.jsx'));
const RoadmapPage = lazy(() => import('../features/roadmaps/RoadmapPage.jsx'));
const ReadinessPage = lazy(() => import('../features/dashboard/ReadinessPage.jsx'));
const DashboardPage = lazy(() => import('../features/dashboard/DashboardPage.jsx'));
const ApplicationsPage = lazy(() => import('../features/applications/ApplicationsPage.jsx'));
const ChatPage = lazy(() => import('../features/chat/ChatPage.jsx'));
const AdminDashboardPage = lazy(() => import('../features/admin/AdminDashboardPage.jsx'));

function RouteLoaderFallback() {
  return (
    <div className="mx-auto max-w-4xl p-6">
      <SkeletonCard lines={4} />
    </div>
  );
}

export function PublicOnlyRoute() {
  const { isAuthenticated, user } = useSelector(selectAuth);
  if (!isAuthenticated) {
    return <Outlet />;
  }
  if (user && user.onboardingCompleted === false) {
    return <Navigate to="/onboarding" replace />;
  }
  return <Navigate to="/dashboard" replace />;
}

export function ProtectedRoute() {
  const { isAuthenticated } = useSelector(selectAuth);
  const location = useLocation();

  if (!isAuthenticated) {
    const redirectTarget = encodeURIComponent(`${location.pathname}${location.search}`);
    return <Navigate to={`/login?redirect=${redirectTarget}`} replace />;
  }

  return <Outlet />;
}

export function VerifiedRoute({ allowIncompleteOnboarding = false }) {
  const { user } = useSelector(selectAuth);

  if (user && user.isEmailVerified === false) {
    return <Navigate to="/verify-email" replace />;
  }

  if (!allowIncompleteOnboarding && user && user.onboardingCompleted === false) {
    return <Navigate to="/onboarding" replace />;
  }

  return <Outlet />;
}

export function AdminRoute() {
  const { user } = useSelector(selectAuth);

  if (user?.role !== 'admin') {
    return (
      <div className="flex flex-col items-center justify-center rounded-[12px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-6 py-12 text-center">
        <ShieldAlert className="mb-3 h-8 w-8 text-[var(--danger-text)]" aria-hidden="true" />
        <h1 className="text-xl font-semibold text-[var(--text-primary)]">403 — Access Denied</h1>
        <p className="mt-1 max-w-md text-sm text-[var(--text-secondary)]">
          Administrator privileges are required to view this area.
        </p>
        <Button asChild className="mt-5" size="sm">
          <Link to="/dashboard">Return to Dashboard</Link>
        </Button>
      </div>
    );
  }

  return <Outlet />;
}

export function AppRoutes() {
  return (
    <Suspense fallback={<RouteLoaderFallback />}>
      <Routes>
        <Route path="/" element={<LandingPage />} />

        <Route element={<PublicOnlyRoute />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
        </Route>

        <Route path="/verify-email" element={<VerifyEmailPage />} />

        <Route element={<ProtectedRoute />}>
          <Route element={<VerifiedRoute allowIncompleteOnboarding />}>
            <Route path="/onboarding" element={<OnboardingPage />} />
          </Route>

          <Route element={<VerifiedRoute />}>
            <Route element={<AppShell />}>
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/readiness" element={<ReadinessPage />} />
              <Route path="/resumes" element={<ResumesPage />} />
              <Route path="/skills" element={<SkillsPage />} />
              <Route path="/jobs" element={<JobsPage />} />
              <Route path="/interviews" element={<InterviewsPage />} />
              <Route path="/assessments" element={<AssessmentsPage />} />
              <Route path="/roadmap" element={<RoadmapPage />} />
              <Route path="/assistant" element={<ChatPage />} />
              <Route path="/applications" element={<ApplicationsPage />} />
              <Route path="/settings" element={<ProfileSettingsPage />} />
              <Route path="/notifications" element={<NotificationsPage />} />

              <Route element={<AdminRoute />}>
                <Route path="/admin/*" element={<AdminDashboardPage />} />
              </Route>
            </Route>
          </Route>
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Suspense>
  );
}
