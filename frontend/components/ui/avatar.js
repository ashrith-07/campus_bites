import { cn } from '@/lib/utils';
import { initials } from '@/lib/format';

export function Avatar({ name, className }) {
  return (
    <span
      className={cn(
        'inline-flex h-9 w-9 shrink-0 select-none items-center justify-center rounded-full bg-ink text-xs font-semibold text-ink-foreground',
        className,
      )}
      aria-hidden="true"
    >
      {initials(name)}
    </span>
  );
}
