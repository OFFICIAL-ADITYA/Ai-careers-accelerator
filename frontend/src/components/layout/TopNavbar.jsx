import { useQueryClient } from '@tanstack/react-query';
import { Bot, ChevronRight, LogOut, Menu, Moon, Settings, Sun, User } from 'lucide-react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { logoutUser } from '../../features/auth/authApi.js';
import {
  clearAuth,
  selectCurrentUser,
  selectIsAuthenticated,
} from '../../features/auth/authSlice.js';
import { NotificationBell } from '../../features/notifications/NotificationBell.jsx';
import { setAiDrawerOpen } from '../../features/ui/uiSlice.js';
import { useTheme } from '../../hooks/useTheme.js';
import { Button } from '../ui/button.jsx';
import { ADMIN_SECTION, SIDEBAR_SECTIONS } from './navigationConfig.js';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../ui/dropdown-menu.jsx';

function resolveBreadcrumb(pathname) {
  const allSections = [...SIDEBAR_SECTIONS, ADMIN_SECTION];
  for (const section of allSections) {
    for (const item of section.items) {
      if (pathname === item.to || (item.to !== '/admin' && pathname.startsWith(`${item.to}/`))) {
        return { section: section.label, page: item.label };
      }
    }
  }
  if (pathname.startsWith('/notifications')) {
    return { section: 'Account', page: 'Notifications' };
  }
  return { section: 'Workspace', page: 'NextOfSkill Workbench' };
}

export function TopNavbar({ onOpenMobileMenu }) {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const user = useSelector(selectCurrentUser);
  const isAuthenticated = useSelector(selectIsAuthenticated);
  const { isDark, toggleTheme } = useTheme();
  const crumb = resolveBreadcrumb(location.pathname);

  const initials = (user?.fullName || user?.email || 'CP')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');

  const handleLogout = async () => {
    try {
      await logoutUser();
    } catch {
      // Clear local session even if server cookie was already invalidated.
    }
    queryClient.clear();
    dispatch(clearAuth());
    navigate('/login');
  };

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-[var(--border-default)] bg-[var(--bg-surface)] px-4 sm:px-6">
      <div className="flex min-w-0 items-center gap-3">
        <Button
          variant="ghost"
          size="icon"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="lg:hidden"
        >
          <Menu className="h-5 w-5" aria-hidden="true" />
        </Button>
        <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 text-sm">
          <Link
            to="/dashboard"
            className="hidden font-medium text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)] sm:inline"
          >
            Workspace
          </Link>
          <ChevronRight
            className="hidden h-3.5 w-3.5 shrink-0 text-[var(--text-muted)] sm:inline"
            aria-hidden="true"
          />
          <span className="truncate font-semibold text-[var(--text-primary)]">{crumb.page}</span>
        </nav>
      </div>

      <div className="flex items-center gap-1.5 sm:gap-2">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            dispatch(setAiDrawerOpen(true));
            navigate('/assistant');
          }}
          className="hidden sm:inline-flex"
        >
          <Bot className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
          <span>AI Assistant</span>
        </Button>

        <Button
          variant="ghost"
          size="icon"
          onClick={toggleTheme}
          aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
        >
          {isDark ? (
            <Sun className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Moon className="h-4 w-4" aria-hidden="true" />
          )}
        </Button>

        <NotificationBell enabled={isAuthenticated} />

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="sm" className="gap-2 pl-1.5 pr-2">
              <span
                aria-hidden="true"
                className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--accent-soft)] text-xs font-semibold text-[var(--primary-text)]"
              >
                {initials || 'U'}
              </span>
              <span className="sr-only md:not-sr-only md:max-w-[120px] md:truncate md:text-xs md:font-medium md:text-[var(--text-primary)]">
                {user?.fullName || 'Account'}
              </span>
              <span className="sr-only"> account menu</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuLabel>
              <div className="truncate text-xs font-semibold text-[var(--text-primary)]">
                {user?.fullName || 'NextOfSkill User'}
              </div>
              {user?.email ? (
                <div className="truncate text-[11px] font-normal text-[var(--text-secondary)]">
                  {user.email}
                </div>
              ) : null}
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => navigate('/settings')}>
              <User className="h-4 w-4" aria-hidden="true" />
              Profile & Settings
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => navigate('/settings')}>
              <Settings className="h-4 w-4" aria-hidden="true" />
              Preferences
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={handleLogout} className="text-[var(--danger-text)]">
              <LogOut className="h-4 w-4" aria-hidden="true" />
              Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
