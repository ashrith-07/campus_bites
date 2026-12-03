'use client';

import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { AlertCircle, Bell, CheckCircle2, Info, X } from 'lucide-react';
import { cn } from '@/lib/utils';

const ToastContext = createContext(null);

const TONES = {
  neutral: { icon: Bell, iconClass: 'text-foreground' },
  info: { icon: Info, iconClass: 'text-info' },
  success: { icon: CheckCircle2, iconClass: 'text-success' },
  destructive: { icon: AlertCircle, iconClass: 'text-destructive' },
};

let seq = 0;

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const timers = useRef(new Map());

  const dismiss = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
    clearTimeout(timers.current.get(id));
    timers.current.delete(id);
  }, []);

  // toast({ title, description, tone, action: { label, href | onClick }, duration })
  const toast = useCallback(
    ({ duration = 5000, ...options }) => {
      const id = ++seq;
      setToasts((prev) => [...prev.slice(-3), { id, tone: 'neutral', ...options }]);
      if (Number.isFinite(duration)) {
        timers.current.set(id, setTimeout(() => dismiss(id), duration));
      }
      return id;
    },
    [dismiss],
  );

  const api = useMemo(
    () => ({
      toast,
      dismiss,
      success: (title, description) => toast({ title, description, tone: 'success' }),
      error: (title, description) => toast({ title, description, tone: 'destructive', duration: 7000 }),
    }),
    [toast, dismiss],
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div
        aria-live="polite"
        aria-relevant="additions"
        className="pointer-events-none fixed inset-x-0 bottom-0 z-[70] flex flex-col items-center gap-2 p-4 sm:inset-x-auto sm:right-0 sm:items-end sm:p-6"
      >
        {toasts.map((t) => {
          const { icon: Icon, iconClass } = TONES[t.tone] ?? TONES.neutral;
          return (
            <div
              key={t.id}
              role={t.tone === 'destructive' ? 'alert' : 'status'}
              className="pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-xl border bg-card p-4 shadow-overlay animate-in fade-in-0 slide-in-from-bottom-2 duration-200"
            >
              <Icon className={cn('mt-0.5 h-5 w-5 shrink-0', iconClass)} aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-foreground">{t.title}</p>
                {t.description && <p className="mt-0.5 text-sm text-muted-foreground">{t.description}</p>}
                {t.action &&
                  (t.action.href ? (
                    <Link
                      href={t.action.href}
                      onClick={() => dismiss(t.id)}
                      className="mt-2 inline-block text-sm font-semibold text-primary hover:underline"
                    >
                      {t.action.label}
                    </Link>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        t.action.onClick?.();
                        dismiss(t.id);
                      }}
                      className="mt-2 text-sm font-semibold text-primary hover:underline"
                    >
                      {t.action.label}
                    </button>
                  ))}
              </div>
              <button
                type="button"
                onClick={() => dismiss(t.id)}
                className="-mr-1 -mt-1 rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                aria-label="Dismiss notification"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast must be used within ToastProvider');
  return context;
};
