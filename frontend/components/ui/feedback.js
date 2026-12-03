import { AlertCircle, CheckCircle2, Info, TriangleAlert, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

const ALERT_TONES = {
  info: { box: 'bg-info-soft border-info/20 text-foreground', icon: Info, iconClass: 'text-info' },
  success: { box: 'bg-success-soft border-success/20 text-foreground', icon: CheckCircle2, iconClass: 'text-success' },
  warning: { box: 'bg-warning-soft border-warning/25 text-foreground', icon: TriangleAlert, iconClass: 'text-warning' },
  destructive: {
    box: 'bg-destructive-soft border-destructive/20 text-foreground',
    icon: AlertCircle,
    iconClass: 'text-destructive',
  },
};

export function Alert({ tone = 'info', title, children, action, className, role }) {
  const { box, icon: Icon, iconClass } = ALERT_TONES[tone];
  return (
    <div
      role={role ?? (tone === 'destructive' ? 'alert' : 'status')}
      className={cn('flex gap-3 rounded-lg border p-3.5 text-sm', box, className)}
    >
      <Icon className={cn('mt-0.5 h-4 w-4 shrink-0', iconClass)} aria-hidden="true" />
      <div className="min-w-0 flex-1">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className={cn('text-foreground/80', title && 'mt-0.5')}>{children}</div>}
      </div>
      {action && <div className="shrink-0 self-center">{action}</div>}
    </div>
  );
}

export function Spinner({ className, label = 'Loading' }) {
  return (
    <span role="status" className="inline-flex items-center">
      <Loader2 className={cn('h-5 w-5 animate-spin text-muted-foreground', className)} aria-hidden="true" />
      <span className="sr-only">{label}</span>
    </span>
  );
}

export function Skeleton({ className }) {
  return <div className={cn('animate-pulse rounded-md bg-muted', className)} aria-hidden="true" />;
}

export function EmptyState({ icon: Icon, title, description, action, className }) {
  return (
    <div className={cn('flex flex-col items-center px-6 py-14 text-center', className)}>
      {Icon && (
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-muted">
          <Icon className="h-6 w-6 text-muted-foreground" aria-hidden="true" />
        </div>
      )}
      <h3 className="text-base font-semibold text-foreground">{title}</h3>
      {description && <p className="mt-1 max-w-sm text-sm text-muted-foreground">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function PageLoader({ label = 'Loading' }) {
  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <Spinner className="h-6 w-6" label={label} />
    </div>
  );
}
