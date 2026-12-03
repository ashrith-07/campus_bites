import { cn } from '@/lib/utils';
import { statusMeta } from '@/lib/orders';

const TONES = {
  neutral: 'bg-secondary text-secondary-foreground ring-border',
  primary: 'bg-primary-soft text-primary ring-primary/20',
  success: 'bg-success-soft text-success ring-success/20',
  warning: 'bg-warning-soft text-warning ring-warning/25',
  info: 'bg-info-soft text-info ring-info/20',
  destructive: 'bg-destructive-soft text-destructive ring-destructive/20',
  ink: 'bg-ink text-ink-foreground ring-ink',
};

export function Badge({ tone = 'neutral', className, children, ...props }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset',
        TONES[tone],
        className,
      )}
      {...props}
    >
      {children}
    </span>
  );
}

export function StatusBadge({ status, className, long = false }) {
  const meta = statusMeta(status);
  return (
    <Badge tone={meta.tone} className={className}>
      <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />
      {long ? meta.label : meta.short}
    </Badge>
  );
}
