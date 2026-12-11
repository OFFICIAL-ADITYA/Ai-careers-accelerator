import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Menu, Moon, Sun, X } from 'lucide-react';
import { cn } from '../../lib/utils.js';

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lp-primary)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--lp-bg)]';

/**
 * Floating responsive SaaS navbar adapted from 21st.dev component #2046 (`preetsuthar17/navbar-1`),
 * wired to NextOfSkill routes, explicit `--lp-*` light/dark tokens, and Escape focus control.
 */
export function Navbar1({ navItems, isDark, toggleTheme, isAuthenticated }) {
  const [isOpen, setIsOpen] = useState(false);
  const [activeHref, setActiveHref] = useState('');
  const menuButtonRef = useRef(null);

  const toggleMenu = () => setIsOpen((prev) => !prev);
  const closeMenu = () => setIsOpen(false);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof IntersectionObserver === 'undefined') {
      return undefined;
    }

    const targets = navItems
      .map((item) => document.querySelector(item.href))
      .filter(Boolean);
    if (!targets.length) return undefined;

    const visibleMap = new Map();
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          visibleMap.set(`#${entry.target.id}`, entry.isIntersecting);
        });

        if (window.scrollY < 260) {
          setActiveHref('');
          return;
        }

        const firstVisible = navItems.find((item) => visibleMap.get(item.href));
        if (firstVisible) {
          setActiveHref(firstVisible.href);
        }
      },
      { rootMargin: '-22% 0px -55% 0px', threshold: 0.05 }
    );

    targets.forEach((el) => observer.observe(el));

    const handleScroll = () => {
      if (window.scrollY < 220) {
        setActiveHref('');
      }
    };
    window.addEventListener('scroll', handleScroll, { passive: true });

    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', handleScroll);
    };
  }, [navItems]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
        menuButtonRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  return (
    <header className="sticky top-0 z-40 w-full px-3 pt-4 sm:px-6">
      <div
        style={{ backgroundColor: 'var(--lp-surface-blur)' }}
        className="mx-auto flex w-full max-w-5xl items-center justify-between gap-2 rounded-full border border-[var(--lp-border)] px-3.5 py-2.5 shadow-[0_8px_30px_rgba(15,23,42,0.08)] backdrop-blur-md dark:shadow-[0_8px_30px_rgba(0,0,0,0.45)] sm:gap-3 sm:px-5 lg:px-6"
      >
        {/* Brand Identity */}
        <Link
          to="/"
          onClick={() => {
            setActiveHref('');
            closeMenu();
          }}
          className={cn(
            'inline-flex shrink-0 items-center rounded-[10px] px-1 py-0.5',
            FOCUS_RING
          )}
        >
          <img
            src={isDark ? '/nextofskill-logo-dark.png' : '/nextofskill-logo-light.png'}
            alt="NextOfSkill — Your Skills. Your Future."
            className="h-8 w-auto shrink-0 object-contain sm:h-9"
          />
        </Link>

        {/* Desktop Navigation */}
        <nav aria-label="Primary navigation" className="hidden items-center gap-1 md:flex lg:gap-1.5">
          {navItems.map((item) => {
            const isActive = activeHref === item.href;
            return (
              <a
                key={item.href}
                href={item.href}
                aria-current={isActive ? 'location' : undefined}
                onClick={() => setActiveHref(item.href)}
                className={cn(
                  'whitespace-nowrap rounded-full px-3 py-1.5 text-[13px] font-medium transition-colors duration-150 lg:text-sm',
                  isActive
                    ? 'bg-[var(--lp-primary-soft)] text-[var(--lp-primary-ink)]'
                    : 'text-[var(--lp-body)] hover:bg-[var(--lp-subtle)] hover:text-[var(--lp-ink)]',
                  FOCUS_RING
                )}
              >
                {item.label}
              </a>
            );
          })}
        </nav>

        {/* Right Controls */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
            className={cn(
              'inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-[10px] bg-transparent text-[var(--lp-body)] transition-colors duration-150 hover:text-[var(--lp-ink)]',
              FOCUS_RING
            )}
          >
            {isDark ? (
              <Sun className="h-[18px] w-[18px]" strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <Moon className="h-[18px] w-[18px]" strokeWidth={1.75} aria-hidden="true" />
            )}
          </button>

          {isAuthenticated ? (
            <Link
              to="/dashboard"
              className={cn(
                'hidden h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-[var(--lp-primary)] px-3.5 text-[13px] font-medium text-[var(--lp-primary-fg)] transition-opacity duration-150 hover:opacity-90 sm:inline-flex lg:px-4 lg:text-sm',
                FOCUS_RING
              )}
            >
              Workspace
              <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            </Link>
          ) : (
            <div className="hidden items-center gap-1.5 sm:flex">
              <Link
                to="/login"
                className={cn(
                  'inline-flex h-9 shrink-0 items-center whitespace-nowrap rounded-full px-2.5 text-[13px] font-medium text-[var(--lp-body)] transition-colors duration-150 hover:bg-[var(--lp-subtle)] hover:text-[var(--lp-ink)] lg:px-3 lg:text-sm',
                  FOCUS_RING
                )}
              >
                Sign in
              </Link>
              <Link
                to="/register"
                className={cn(
                  'inline-flex h-9 shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-[var(--lp-primary)] px-3 text-[13px] font-medium text-[var(--lp-primary-fg)] transition-opacity duration-150 hover:opacity-90 lg:gap-1.5 lg:px-4 lg:text-sm',
                  FOCUS_RING
                )}
              >
                Get Started
                <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              </Link>
            </div>
          )}

          <button
            ref={menuButtonRef}
            type="button"
            onClick={toggleMenu}
            aria-label={isOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={isOpen}
            aria-controls="navbar1-mobile-overlay"
            className={cn(
              'inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-[10px] bg-transparent text-[var(--lp-body)] transition-colors duration-150 hover:text-[var(--lp-ink)] md:hidden',
              FOCUS_RING
            )}
          >
            {isOpen ? (
              <X className="h-[18px] w-[18px]" strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <Menu className="h-[18px] w-[18px]" strokeWidth={1.75} aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile Full-Screen Slide-In Overlay */}
      <AnimatePresence>
        {isOpen ? (
          <motion.div
            id="navbar1-mobile-overlay"
            className="fixed inset-0 z-50 bg-[var(--lp-bg)] px-6 pt-20 text-[var(--lp-ink)] md:hidden"
            initial={{ opacity: 0, x: '100%' }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: '100%' }}
            transition={{ duration: 0.15, ease: [0.22, 1, 0.36, 1] }}
          >
            <button
              type="button"
              onClick={closeMenu}
              aria-label="Close navigation menu"
              className={cn(
                'absolute right-5 top-5 inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-[10px] bg-transparent text-[var(--lp-body)] transition-colors duration-150 hover:text-[var(--lp-ink)]',
                FOCUS_RING
              )}
            >
              <X className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
            </button>

            <nav aria-label="Mobile navigation" className="flex flex-col space-y-3">
              {navItems.map((item, i) => {
                const isActive = activeHref === item.href;
                return (
                  <motion.a
                    key={item.href}
                    href={item.href}
                    aria-current={isActive ? 'location' : undefined}
                    onClick={() => {
                      setActiveHref(item.href);
                      closeMenu();
                    }}
                    initial={{ opacity: 0, x: 14 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 14 }}
                    transition={{ delay: i * 0.03, duration: 0.14 }}
                    className={cn(
                      'flex min-h-[44px] items-center justify-between rounded-xl border px-4 text-base font-medium transition-colors duration-150',
                      isActive
                        ? 'border-[var(--lp-primary)] bg-[var(--lp-primary-soft)] text-[var(--lp-primary-ink)]'
                        : 'border-[var(--lp-border)] bg-[var(--lp-surface)] text-[var(--lp-ink)]',
                      FOCUS_RING
                    )}
                  >
                    <span>{item.label}</span>
                    <ArrowRight className="h-4 w-4 opacity-60" strokeWidth={1.5} aria-hidden="true" />
                  </motion.a>
                );
              })}

              <div className="pt-4">
                {isAuthenticated ? (
                  <Link
                    to="/dashboard"
                    onClick={closeMenu}
                    className={cn(
                      'inline-flex min-h-[48px] w-full items-center justify-center rounded-full bg-[var(--lp-primary)] px-5 text-base font-medium text-[var(--lp-primary-fg)] hover:opacity-90',
                      FOCUS_RING
                    )}
                  >
                    Open Workspace
                  </Link>
                ) : (
                  <div className="grid grid-cols-2 gap-3">
                    <Link
                      to="/login"
                      onClick={closeMenu}
                      className={cn(
                        'inline-flex min-h-[48px] items-center justify-center rounded-full border border-[var(--lp-border)] bg-[var(--lp-surface)] px-4 text-base font-medium text-[var(--lp-ink)]',
                        FOCUS_RING
                      )}
                    >
                      Sign in
                    </Link>
                    <Link
                      to="/register"
                      onClick={closeMenu}
                      className={cn(
                        'inline-flex min-h-[48px] items-center justify-center rounded-full bg-[var(--lp-primary)] px-4 text-base font-medium text-[var(--lp-primary-fg)] hover:opacity-90',
                        FOCUS_RING
                      )}
                    >
                      Get Started
                    </Link>
                  </div>
                )}
              </div>
            </nav>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </header>
  );
}

export default Navbar1;
