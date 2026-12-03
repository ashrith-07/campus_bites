'use client';

import { useEffect, useMemo, useState } from 'react';
import { AlertCircle, ClipboardList, RefreshCw } from 'lucide-react';
import { usePusher } from '@/contexts/PusherContext';
import { useToast } from '@/components/ui/toast';
import { useConfirm } from '@/components/ui/confirm';
import { Badge, StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EmptyState, Skeleton } from '@/components/ui/feedback';
import { api, describeError } from '@/lib/api';
import { formatPrice, formatRelative, formatTime, isToday, pluralize } from '@/lib/format';
import { STATUS_META, VENDOR_NEXT_ACTION } from '@/lib/orders';
import { cn } from '@/lib/utils';

const COLUMNS = [
  { status: 'PENDING', title: 'New', empty: 'No new orders' },
  { status: 'PROCESSING', title: 'Preparing', empty: 'Nothing on the stove' },
  { status: 'READY', title: 'Ready for pickup', empty: 'No orders waiting' },
];

const COLUMN_DOT = { PENDING: 'bg-warning', PROCESSING: 'bg-info', READY: 'bg-success' };

const NEW_WINDOW_MS = 3 * 60 * 1000;
const LATE_AFTER_MIN = 15;

const formatWait = (ms) => {
  const mins = Math.floor(ms / 60000);
  if (mins < 60) return `${mins} min`;
  const hours = Math.floor(mins / 60);
  return hours < 24 ? `${hours} hr ${mins % 60 ? `${mins % 60} min` : ''}`.trim() : `${Math.floor(hours / 24)}d`;
};

// Re-render every 30s so "5 min ago" labels stay accurate.
function useNow(interval = 30000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), interval);
    return () => clearInterval(timer);
  }, [interval]);
  return now;
}

function OrderCard({ order, now, busy, onAdvance, onCancel }) {
  const next = VENDOR_NEXT_ACTION[order.status];
  const age = now - new Date(order.createdAt).getTime();
  const isNew = order.status === 'PENDING' && age < NEW_WINDOW_MS;
  const late = order.status !== 'READY' && age > LATE_AFTER_MIN * 60000;

  return (
    <article
      className={cn(
        'rounded-xl border bg-card shadow-xs transition-shadow hover:shadow-card',
        isNew && 'border-primary/40 ring-2 ring-primary/15',
      )}
      aria-label={`Order ${order.id}`}
    >
      <header className="flex items-start justify-between gap-3 px-4 pt-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <p className="text-base font-bold tabular-nums text-foreground">#{order.id}</p>
            {isNew && <Badge tone="primary">New</Badge>}
            {late && <Badge tone="warning">Waiting {formatWait(age)}</Badge>}
          </div>
          <p className="mt-0.5 truncate text-sm text-muted-foreground">{order.user?.name ?? 'Customer'}</p>
        </div>
        <time className="shrink-0 text-xs font-medium text-muted-foreground" dateTime={order.createdAt}>
          {formatTime(order.createdAt)}
        </time>
      </header>

      <ul className="mt-3 space-y-1 px-4 text-sm">
        {order.items.map((line) => (
          <li key={line.id} className="flex gap-2">
            <span className="w-6 shrink-0 font-semibold tabular-nums text-foreground">{line.quantity}×</span>
            <span className="min-w-0 flex-1 text-foreground">{line.menuItem?.name ?? 'Item'}</span>
          </li>
        ))}
      </ul>

      <div className="mt-3 flex items-center justify-between border-t px-4 py-2.5 text-sm">
        <span className="text-muted-foreground">{formatRelative(order.createdAt, now)}</span>
        <span className="font-semibold tabular-nums text-foreground">{formatPrice(order.total)}</span>
      </div>

      {next && (
        <div className="flex gap-2 border-t bg-muted/30 px-4 py-3">
          <Button
            size="sm"
            variant={order.status === 'READY' ? 'outline' : 'primary'}
            className="flex-1"
            onClick={() => onAdvance(order, next.status)}
            loading={busy}
          >
            {next.label}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className="text-muted-foreground hover:text-destructive"
            onClick={() => onCancel(order)}
            disabled={busy}
          >
            Cancel
          </Button>
        </div>
      )}
    </article>
  );
}

function BoardSkeleton() {
  return (
    <div className="grid gap-5 lg:grid-cols-3">
      {COLUMNS.map((c) => (
        <div key={c.status} className="space-y-3">
          <Skeleton className="h-5 w-28" />
          <Skeleton className="h-44 w-full rounded-xl" />
          <Skeleton className="h-44 w-full rounded-xl" />
        </div>
      ))}
    </div>
  );
}

export default function OrdersBoard({ orders, error, onReload, onOrderChange }) {
  const now = useNow();
  const { clearNewVendorOrders } = usePusher();
  const { success, error: toastError } = useToast();
  const confirm = useConfirm();
  const [busy, setBusy] = useState(null);
  const [mobileColumn, setMobileColumn] = useState('PENDING');
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    clearNewVendorOrders();
  }, [clearNewVendorOrders]);

  const grouped = useMemo(() => {
    const map = { PENDING: [], PROCESSING: [], READY: [] };
    for (const order of orders ?? []) map[order.status]?.push(order);
    // Oldest first inside each column so the queue reads top-down.
    Object.values(map).forEach((list) => list.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt)));
    return map;
  }, [orders]);

  const history = useMemo(
    () => (orders ?? []).filter((o) => ['COMPLETED', 'CANCELLED'].includes(o.status) && isToday(o.updatedAt)).slice(0, 12),
    [orders],
  );

  const changeStatus = async (order, status) => {
    setBusy(order.id);
    try {
      const data = await api.updateOrderStatus(order.id, status);
      onOrderChange(data.order ?? { ...order, status });
      if (status === 'CANCELLED') success(`Order #${order.id} cancelled`, 'The customer has been notified.');
    } catch (err) {
      toastError(`Could not update order #${order.id}`, describeError(err));
      onReload();
    } finally {
      setBusy(null);
    }
  };

  const cancel = async (order) => {
    const ok = await confirm({
      title: `Cancel order #${order.id}?`,
      description: `${order.user?.name ?? 'The customer'} will be notified and the items go back into stock.`,
      confirmLabel: 'Cancel order',
      cancelLabel: 'Keep order',
      tone: 'destructive',
    });
    if (ok) changeStatus(order, 'CANCELLED');
  };

  const refresh = async () => {
    setRefreshing(true);
    await onReload();
    setRefreshing(false);
  };

  if (error && !orders) {
    return (
      <EmptyState
        icon={AlertCircle}
        title="Orders unavailable"
        description={error}
        action={<Button variant="outline" onClick={refresh} loading={refreshing}>Try again</Button>}
        className="rounded-xl border bg-card"
      />
    );
  }

  const activeCount = COLUMNS.reduce((sum, c) => sum + grouped[c.status].length, 0);

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Orders</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {orders ? `${pluralize(activeCount, 'active order')} · oldest first` : 'Loading the queue'}
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={refresh} loading={refreshing}>
          {!refreshing && <RefreshCw className="h-3.5 w-3.5" />} Refresh
        </Button>
      </div>

      {!orders ? (
        <div className="mt-6">
          <BoardSkeleton />
        </div>
      ) : (
        <>
          {/* Column switcher on small screens */}
          <div className="mt-5 grid grid-cols-3 gap-1 rounded-lg bg-muted p-1 lg:hidden" role="tablist" aria-label="Order status">
            {COLUMNS.map((c) => (
              <button
                key={c.status}
                type="button"
                role="tab"
                aria-selected={mobileColumn === c.status}
                onClick={() => setMobileColumn(c.status)}
                className={cn(
                  'rounded-md px-2 py-1.5 text-xs font-semibold transition-colors sm:text-sm',
                  mobileColumn === c.status ? 'bg-card text-foreground shadow-xs' : 'text-muted-foreground',
                )}
              >
                {STATUS_META[c.status].short} ({grouped[c.status].length})
              </button>
            ))}
          </div>

          <div className="mt-5 grid gap-5 lg:mt-6 lg:grid-cols-3">
            {COLUMNS.map((column) => {
              const list = grouped[column.status];
              return (
                <section
                  key={column.status}
                  aria-label={column.title}
                  className={cn('rounded-xl bg-muted/50 p-3', mobileColumn !== column.status && 'hidden lg:block')}
                >
                  <div className="mb-3 hidden items-center justify-between px-1 lg:flex">
                    <h2 className="flex items-center gap-2 text-sm font-semibold text-foreground">
                      <span className={cn('h-2 w-2 rounded-full', COLUMN_DOT[column.status])} aria-hidden="true" />
                      {column.title}
                    </h2>
                    <span className="text-xs font-semibold tabular-nums text-muted-foreground">{list.length}</span>
                  </div>
                  {list.length === 0 ? (
                    <p className="rounded-lg border border-dashed bg-card/60 px-4 py-10 text-center text-sm text-muted-foreground">
                      {column.empty}
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {list.map((order) => (
                        <OrderCard
                          key={order.id}
                          order={order}
                          now={now}
                          busy={busy === order.id}
                          onAdvance={changeStatus}
                          onCancel={cancel}
                        />
                      ))}
                    </div>
                  )}
                </section>
              );
            })}
          </div>

          <section className="mt-8 overflow-hidden rounded-xl border bg-card shadow-card">
            <div className="border-b px-5 py-4">
              <h2 className="text-base font-semibold text-foreground">Finished today</h2>
              <p className="text-sm text-muted-foreground">Picked up and cancelled orders from today.</p>
            </div>
            {history.length === 0 ? (
              <EmptyState icon={ClipboardList} title="Nothing finished yet today" className="py-10" />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-muted/50 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground">
                    <tr>
                      <th scope="col" className="px-5 py-2.5 font-medium">Order</th>
                      <th scope="col" className="px-5 py-2.5 font-medium">Customer</th>
                      <th scope="col" className="hidden px-5 py-2.5 font-medium sm:table-cell">Items</th>
                      <th scope="col" className="px-5 py-2.5 font-medium">Status</th>
                      <th scope="col" className="px-5 py-2.5 text-right font-medium">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {history.map((order) => (
                      <tr key={order.id}>
                        <td className="whitespace-nowrap px-5 py-3">
                          <span className="font-semibold tabular-nums text-foreground">#{order.id}</span>
                          <span className="ml-2 text-xs text-muted-foreground">{formatTime(order.updatedAt)}</span>
                        </td>
                        <td className="max-w-[160px] truncate px-5 py-3 text-foreground">{order.user?.name ?? 'Customer'}</td>
                        <td className="hidden px-5 py-3 text-muted-foreground sm:table-cell">
                          {pluralize(order.items.reduce((s, l) => s + l.quantity, 0), 'item')}
                        </td>
                        <td className="px-5 py-3">
                          <StatusBadge status={order.status} />
                        </td>
                        <td className="px-5 py-3 text-right font-medium tabular-nums text-foreground">{formatPrice(order.total)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
