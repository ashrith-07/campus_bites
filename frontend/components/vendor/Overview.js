'use client';

import { useMemo } from 'react';
import { AlertCircle, ArrowRight, Clock3, IndianRupee, ReceiptText, ShoppingBag, TrendingUp } from 'lucide-react';
import { StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EmptyState, Skeleton } from '@/components/ui/feedback';
import { formatPrice, formatRelative, isToday, pluralize, summarizeItems } from '@/lib/format';
import { isActiveOrder } from '@/lib/orders';

function Stat({ icon: Icon, label, value, hint }) {
  return (
    <div className="rounded-xl border bg-card p-5 shadow-card">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-muted-foreground">{label}</p>
        <Icon className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
      </div>
      <p className="mt-2 text-2xl font-bold tabular-nums tracking-tight text-foreground">{value}</p>
      {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

function HourlyChart({ orders }) {
  // Orders per hour for today, across the hours that had any activity
  // (padded to at least an 8-hour window so a single order still reads well).
  const { buckets, max } = useMemo(() => {
    const counts = new Map();
    for (const o of orders) {
      const h = new Date(o.createdAt).getHours();
      counts.set(h, (counts.get(h) ?? 0) + 1);
    }
    const hours = [...counts.keys()];
    const now = new Date().getHours();
    let start = Math.min(now, ...hours);
    let end = Math.max(now, ...hours);
    if (end - start < 7) {
      start = Math.max(0, end - 7);
      end = Math.min(23, start + 7);
    }
    const list = [];
    for (let h = start; h <= end; h += 1) list.push({ hour: h, count: counts.get(h) ?? 0 });
    return { buckets: list, max: Math.max(1, ...list.map((b) => b.count)) };
  }, [orders]);

  const label = (h) => `${h % 12 || 12}${h < 12 ? 'a' : 'p'}`;

  return (
    <div>
      <div className="flex h-40 gap-1.5" role="img" aria-label="Orders per hour today">
        {buckets.map((b) => (
          <div key={b.hour} className="group flex flex-1 flex-col items-center justify-end gap-1.5">
            <span className="text-[11px] font-medium tabular-nums text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100">
              {b.count}
            </span>
            <div
              className="w-full max-w-[36px] rounded-t-md bg-primary/80 transition-colors group-hover:bg-primary"
              style={{ height: `${Math.max(b.count ? 6 : 2, (b.count / max) * 85)}%`, opacity: b.count ? 1 : 0.25 }}
            />
          </div>
        ))}
      </div>
      <div className="mt-2 flex gap-1.5 border-t pt-2">
        {buckets.map((b) => (
          <span key={b.hour} className="flex-1 text-center text-[11px] tabular-nums text-muted-foreground">
            {label(b.hour)}
          </span>
        ))}
      </div>
    </div>
  );
}

export default function Overview({ orders, error, onReload, onOpenOrders }) {
  const stats = useMemo(() => {
    if (!orders) return null;
    const today = orders.filter((o) => isToday(o.createdAt));
    const billable = today.filter((o) => o.status !== 'CANCELLED');
    const revenue = billable.reduce((sum, o) => sum + Number(o.total), 0);
    const active = orders.filter(isActiveOrder);

    const tally = new Map();
    for (const o of orders.filter((x) => x.status !== 'CANCELLED')) {
      for (const line of o.items) {
        const name = line.menuItem?.name ?? 'Item';
        const entry = tally.get(name) ?? { name, qty: 0, revenue: 0 };
        entry.qty += line.quantity;
        entry.revenue += Number(line.lineTotal);
        tally.set(name, entry);
      }
    }
    const top = [...tally.values()].sort((a, b) => b.qty - a.qty).slice(0, 5);

    return {
      today,
      billable,
      revenue,
      active,
      cancelled: today.length - billable.length,
      average: billable.length ? revenue / billable.length : 0,
      top,
      topMax: top[0]?.qty ?? 1,
      sample: orders.length,
    };
  }, [orders]);

  if (error && !orders) {
    return (
      <EmptyState
        icon={AlertCircle}
        title="Overview unavailable"
        description={error}
        action={<Button variant="outline" onClick={onReload}>Try again</Button>}
        className="rounded-xl border bg-card"
      />
    );
  }

  return (
    <div>
      <h1 className="text-2xl font-bold tracking-tight text-foreground">Overview</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        {new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}
      </p>

      {!stats ? (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-[118px] rounded-xl" />
          ))}
        </div>
      ) : (
        <>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Stat icon={IndianRupee} label="Revenue today" value={formatPrice(stats.revenue)} hint="Excludes cancelled orders" />
            <Stat
              icon={ReceiptText}
              label="Orders today"
              value={stats.today.length}
              hint={stats.cancelled ? `${stats.cancelled} cancelled` : 'None cancelled'}
            />
            <Stat icon={Clock3} label="In progress" value={stats.active.length} hint="Pending, preparing or ready" />
            <Stat icon={TrendingUp} label="Average order" value={formatPrice(stats.average)} hint="Today" />
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
            <section className="rounded-xl border bg-card p-5 shadow-card sm:p-6">
              <h2 className="text-base font-semibold text-foreground">Orders by hour</h2>
              <p className="text-sm text-muted-foreground">Today</p>
              <div className="mt-5">
                {stats.today.length ? (
                  <HourlyChart orders={stats.today} />
                ) : (
                  <EmptyState icon={ShoppingBag} title="No orders yet today" description="The chart fills in as orders arrive." className="py-10" />
                )}
              </div>
            </section>

            <section className="rounded-xl border bg-card p-5 shadow-card sm:p-6">
              <h2 className="text-base font-semibold text-foreground">Best sellers</h2>
              <p className="text-sm text-muted-foreground">Across the last {pluralize(stats.sample, 'order')}</p>
              {stats.top.length === 0 ? (
                <p className="mt-6 text-sm text-muted-foreground">Sales will show up here once orders come in.</p>
              ) : (
                <ol className="mt-5 space-y-4">
                  {stats.top.map((item, index) => (
                    <li key={item.name}>
                      <div className="flex items-baseline justify-between gap-3 text-sm">
                        <span className="min-w-0 truncate font-medium text-foreground">
                          <span className="mr-2 tabular-nums text-muted-foreground">{index + 1}</span>
                          {item.name}
                        </span>
                        <span className="shrink-0 tabular-nums text-muted-foreground">{item.qty} sold</span>
                      </div>
                      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted">
                        <div className="h-full rounded-full bg-primary" style={{ width: `${(item.qty / stats.topMax) * 100}%` }} />
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </section>
          </div>

          <section className="mt-6 overflow-hidden rounded-xl border bg-card shadow-card">
            <div className="flex items-center justify-between gap-3 border-b px-5 py-4 sm:px-6">
              <div>
                <h2 className="text-base font-semibold text-foreground">Needs attention</h2>
                <p className="text-sm text-muted-foreground">Active orders, oldest first</p>
              </div>
              <Button variant="outline" size="sm" onClick={onOpenOrders}>
                Open board <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </div>
            {stats.active.length === 0 ? (
              <EmptyState icon={ReceiptText} title="All caught up" description="No orders are waiting on the kitchen." className="py-10" />
            ) : (
              <ul className="divide-y">
                {[...stats.active]
                  .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt))
                  .slice(0, 6)
                  .map((order) => (
                    <li key={order.id} className="flex items-center gap-4 px-5 py-3 sm:px-6">
                      <span className="w-14 shrink-0 text-sm font-semibold tabular-nums text-foreground">#{order.id}</span>
                      <span className="min-w-0 flex-1 truncate text-sm text-muted-foreground">{summarizeItems(order.items, 2)}</span>
                      <span className="hidden text-xs text-muted-foreground sm:inline">{formatRelative(order.createdAt)}</span>
                      <StatusBadge status={order.status} />
                    </li>
                  ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}
