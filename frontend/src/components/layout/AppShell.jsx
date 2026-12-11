import { MotionConfig } from 'framer-motion';
import { useDispatch, useSelector } from 'react-redux';
import { Outlet } from 'react-router-dom';
import { selectCurrentUser } from '../../features/auth/authSlice.js';
import {
  selectMobileSidebarOpen,
  selectSidebarCollapsed,
  setMobileSidebarOpen,
  toggleSidebarCollapsed,
} from '../../features/ui/uiSlice.js';
import { ErrorBoundary } from '../common/ErrorBoundary.jsx';
import { Sidebar } from './Sidebar.jsx';
import { TopNavbar } from './TopNavbar.jsx';

export function AppShell() {
  const dispatch = useDispatch();
  const user = useSelector(selectCurrentUser);
  const collapsed = useSelector(selectSidebarCollapsed);
  const mobileOpen = useSelector(selectMobileSidebarOpen);

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:rounded-[8px] focus:bg-[var(--primary)] focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:text-[var(--primary-foreground)]"
        >
          Skip to main content
        </a>

        <Sidebar
          collapsed={collapsed}
          mobileOpen={mobileOpen}
          isAdmin={user?.role === 'admin'}
          onToggleCollapse={() => dispatch(toggleSidebarCollapsed())}
          onCloseMobile={() => dispatch(setMobileSidebarOpen(false))}
        />

        <div className="flex min-w-0 flex-1 flex-col">
          <TopNavbar onOpenMobileMenu={() => dispatch(setMobileSidebarOpen(true))} />

          <main id="main-content" tabIndex={-1} className="flex-1 p-4 sm:p-6">
            <div className="mx-auto w-full max-w-[1360px]">
              <ErrorBoundary>
                <Outlet />
              </ErrorBoundary>
            </div>
          </main>
        </div>
      </div>
    </MotionConfig>
  );
}
