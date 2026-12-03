import { Check } from 'lucide-react';
import { PROGRESS_STEPS, STATUS_META } from '@/lib/orders';
import { cn } from '@/lib/utils';

// Placed → Preparing → Ready → Picked up. Vertical on phones, horizontal above.
export default function OrderProgress({ status }) {
  const current = PROGRESS_STEPS.indexOf(status);

  return (
    <ol className="flex flex-col gap-0 sm:flex-row" aria-label="Order progress">
      {PROGRESS_STEPS.map((step, index) => {
        const meta = STATUS_META[step];
        const Icon = meta.icon;
        const done = index < current || (index === current && step === 'COMPLETED');
        const active = index === current && !done;
        const last = index === PROGRESS_STEPS.length - 1;

        return (
          <li
            key={step}
            className="relative flex flex-1 gap-3 pb-6 last:pb-0 sm:flex-col sm:items-center sm:gap-2 sm:pb-0 sm:text-center"
            aria-current={active ? 'step' : undefined}
          >
            {!last && (
              <span
                aria-hidden="true"
                className={cn(
                  'absolute left-[15px] top-8 h-[calc(100%-2rem)] w-0.5 sm:left-[calc(50%+20px)] sm:top-[15px] sm:h-0.5 sm:w-[calc(100%-40px)]',
                  index < current ? 'bg-primary' : 'bg-border',
                )}
              />
            )}
            <span
              className={cn(
                'relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ring-4 ring-card',
                done && 'bg-primary text-primary-foreground',
                active && 'bg-primary-soft text-primary ring-primary/15',
                !done && !active && 'bg-muted text-muted-foreground',
              )}
            >
              {done ? <Check className="h-4 w-4" aria-hidden="true" /> : <Icon className="h-4 w-4" aria-hidden="true" />}
            </span>
            <div className="pt-1 sm:pt-0">
              <p className={cn('text-sm font-semibold', done || active ? 'text-foreground' : 'text-muted-foreground')}>
                {meta.label}
              </p>
              {active && <p className="text-xs font-medium text-primary">In progress</p>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
