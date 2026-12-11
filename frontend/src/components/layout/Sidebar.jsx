import { useEffect } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useSelector } from 'react-redux';
import { NavLink } from 'react-router-dom';
import { selectTheme } from '../../features/ui/uiSlice.js';
import { cn } from '../../lib/utils.js';
import { Button } from '../ui/button.jsx';
import { ADMIN_SECTION, SIDEBAR_SECTIONS } from './navigationConfig.js';

function SidebarContent({ collapsed, isAdmin, onNavigate, onToggleCollapse, onCloseMobile }) {
  const sections = isAdmin ? [...SIDEBAR_SECTIONS, ADMIN_SECTION] : SIDEBAR_SECTIONS;
  const isDark = useSelector(selectTheme) === 'dark';

  return (
    <div className="flex h-full flex-col bg-[var(--sidebar)] text-[var(--sidebar-foreground)]">
      <div className="flex h-14 items-center justify-between border-b border-[var(--sidebar-border)] px-3">
        <NavLink
          to="/dashboard"
          onClick={onNavigate}
          className={cn(
            'flex items-center rounded-[8px] font-semibold tracking-tight text-[var(--sidebar-foreground)]',
            collapsed && 'mx-auto'
          )}
        >
          {collapsed ? (
            <img
              src={isDark ? '/nextofskill-icon-dark.png' : '/nextofskill-icon.png'}
              alt="NextOfSkill"
              className="h-7 w-7 shrink-0 object-contain"
            />
          ) : (
            <img
              src={isDark ? '/nextofskill-logo-dark.png' : '/nextofskill-logo-light.png'}
              alt="NextOfSkill — Your Skills. Your Future."
              className="h-7 w-auto shrink-0 object-contain"
            />
          )}
        </NavLink>

        {onCloseMobile ? (
          <Button
            variant="ghost"
            size="icon"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            className="lg:hidden"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </Button>
        ) : null}

        {onToggleCollapse && !onCloseMobile ? (
          <Button
            variant="ghost"
            size="icon"
            onClick={onToggleCollapse}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="hidden h-7 w-7 lg:inline-flex"
          >
            {collapsed ? (
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            ) : (
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            )}
          </Button>
        ) : null}
      </div>

      <nav aria-label="Primary navigation" className="flex-1 space-y-5 overflow-y-auto px-2.5 py-4">
        {sections.map((section) => (
          <div key={section.id} className="space-y-1">
            {!collapsed ? (
              <p className="px-2.5 pb-1 text-[11px] font-semibold tracking-wider text-[var(--text-muted)] uppercase">
                {section.label}
              </p>
            ) : null}

            <ul className="space-y-0.5">
              {section.items.map((item) => {
                const Icon = item.icon;
                return (
                  <li key={item.to}>
                    <NavLink
                      to={item.to}
                      onClick={onNavigate}
                      title={collapsed ? item.label : undefined}
                      aria-label={collapsed ? item.label : undefined}
                      className={({ isActive }) =>
                        cn(
                          'flex items-center gap-2.5 rounded-[8px] px-2.5 py-2 text-sm font-medium transition-colors',
                          collapsed && 'justify-center px-0',
                          isActive
                            ? 'bg-[var(--sidebar-accent)] font-semibold text-[var(--sidebar-accent-foreground)] shadow-2xs'
                            : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface)]/70 hover:text-[var(--text-primary)]'
                        )
                      }
                    >
                      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                      {!collapsed ? <span className="truncate">{item.label}</span> : null}
                    </NavLink>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
    </div>
  );
}

export function Sidebar({
  collapsed = false,
  mobileOpen = false,
  isAdmin = false,
  onToggleCollapse,
  onCloseMobile,
}) {
  useEffect(() => {
    if (!mobileOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        onCloseMobile?.();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileOpen, onCloseMobile]);

  return (
    <>
      <aside
        aria-label="Desktop sidebar"
        className={cn(
          'hidden shrink-0 border-r border-[var(--border-default)] lg:block transition-[width] duration-200',
          collapsed ? 'w-16' : 'w-[240px]'
        )}
      >
        <SidebarContent
          collapsed={collapsed}
          isAdmin={isAdmin}
          onToggleCollapse={onToggleCollapse}
        />
      </aside>

      {mobileOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true">
          <button
            type="button"
            aria-label="Close navigation backdrop"
            onClick={onCloseMobile}
            className="fixed inset-0 bg-black/50"
          />
          <aside className="relative z-10 h-full w-64 border-r border-[var(--border-default)] bg-[var(--bg-surface)]">
            <SidebarContent
              collapsed={false}
              isAdmin={isAdmin}
              onNavigate={onCloseMobile}
              onCloseMobile={onCloseMobile}
            />
          </aside>
        </div>
      ) : null}
    </>
  );
}
