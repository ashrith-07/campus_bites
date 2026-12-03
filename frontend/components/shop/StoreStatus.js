'use client';

import { usePusher } from '@/contexts/PusherContext';
import { cn } from '@/lib/utils';

// Live open/closed indicator, driven by the store status the vendor sets.
export default function StoreStatus({ className }) {
  const { storeStatus, storeStatusLoading } = usePusher();

  if (storeStatusLoading) {
    return <span className={cn('inline-block h-6 w-28 animate-pulse rounded-full bg-muted', className)} />;
  }

  const open = storeStatus !== false;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-2 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset',
        open ? 'bg-success-soft text-success ring-success/20' : 'bg-secondary text-muted-foreground ring-border',
        className,
      )}
    >
      <span className="relative flex h-2 w-2" aria-hidden="true">
        {open && <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success opacity-60" />}
        <span className={cn('relative inline-flex h-2 w-2 rounded-full', open ? 'bg-success' : 'bg-muted-foreground')} />
      </span>
      {open ? 'Open for orders' : 'Kitchen closed'}
    </span>
  );
}
