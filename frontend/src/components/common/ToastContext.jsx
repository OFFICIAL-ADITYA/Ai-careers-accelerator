import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { cn } from '../../lib/utils.js';

const ToastContext = createContext({
  toast: () => {},
});

let nextToastId = 1;

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const dismiss = useCallback((id) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const toast = useCallback(
    ({ title, description, variant = 'info', duration = 4000 }) => {
      const id = nextToastId++;
      setToasts((prev) => [...prev.slice(-3), { id, title, description, variant }]);
      if (variant !== 'error' && duration > 0) {
        setTimeout(() => dismiss(id), duration);
      }
      return id;
    },
    [dismiss]
  );

  const value = useMemo(() => ({ toast }), [toast]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        role="region"
        aria-live="polite"
        aria-label="Notifications"
        className="pointer-events-none fixed right-4 bottom-4 z-[60] flex w-[calc(100vw-2rem)] max-w-sm flex-col gap-2 sm:top-16 sm:bottom-auto"
      >
        {toasts.map((item) => {
          const Icon =
            item.variant === 'success'
              ? CheckCircle2
              : item.variant === 'error'
                ? AlertCircle
                : Info;
          const toneClasses =
            item.variant === 'success'
              ? 'border-[var(--success-text)]/30 bg-[var(--bg-surface)] text-[var(--success-text)]'
              : item.variant === 'error'
                ? 'border-[var(--danger-text)]/35 bg-[var(--bg-surface)] text-[var(--danger-text)]'
                : 'border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--primary-text)]';

          return (
            <div
              key={item.id}
              role="status"
              className={cn(
                'pointer-events-auto flex items-start gap-3 rounded-[12px] border p-3.5 shadow-[var(--shadow-overlay)]',
                toneClasses
              )}
            >
              <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <div className="min-w-0 flex-1 text-left">
                {item.title ? (
                  <p className="text-sm font-medium text-[var(--text-primary)]">{item.title}</p>
                ) : null}
                {item.description ? (
                  <p className="mt-0.5 text-xs text-[var(--text-secondary)]">{item.description}</p>
                ) : null}
              </div>
              <button
                type="button"
                aria-label="Dismiss notification"
                onClick={() => dismiss(item.id)}
                className="rounded-[6px] p-1 text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}
