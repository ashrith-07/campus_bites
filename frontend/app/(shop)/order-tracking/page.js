'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { AlertCircle, ChevronLeft, MapPin, Radio, RefreshCw } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { usePusher } from '@/contexts/PusherContext';
import { useToast } from '@/components/ui/toast';
import { useConfirm } from '@/components/ui/confirm';
import { Button, ButtonLink } from '@/components/ui/button';
import { Alert, EmptyState, PageLoader } from '@/components/ui/feedback';
import OrderItems from '@/components/orders/OrderItems';
import OrderProgress from '@/components/orders/OrderProgress';
import { api, describeError } from '@/lib/api';
import { formatDateTime, formatRelative } from '@/lib/format';
import { isActiveOrder, statusMeta } from '@/lib/orders';
import { loginUrl } from '@/lib/navigation';
import { cn } from '@/lib/utils';

const POLL_MS = 20000;

function TrackingContent() {
  const router = useRouter();
  const orderId = useSearchParams().get('orderId');
  const { token, loading: authLoading } = useAuth();
  const { getOrderUpdate, isConnected } = usePusher();
  const { success, error: toastError } = useToast();
  const confirm = useConfirm();
  const [order, setOrder] = useState(null);
  const [error, setError] = useState('');
  const [cancelling, setCancelling] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await api.getOrder(orderId);
      setOrder(data.order);
      setError('');
    } catch (err) {
      setError(describeError(err, 'We could not load this order.'));
    }
  }, [orderId]);

  useEffect(() => {
    if (authLoading) return;
    if (!orderId) router.replace('/profile');
    else if (!token) router.replace(loginUrl());
    else load();
  }, [orderId, token, authLoading, router, load]);

  // Real-time status pushes from the kitchen.
  const update = orderId ? getOrderUpdate(Number(orderId)) : null;
  useEffect(() => {
    if (update?.status) setOrder((prev) => (prev && prev.status !== update.status ? { ...prev, status: update.status } : prev));
  }, [update]);

  // Fallback when real-time isn't connected: refresh active orders periodically.
  const active = isActiveOrder(order);
  useEffect(() => {
    if (!active || isConnected) return undefined;
    const timer = setInterval(load, POLL_MS);
    return () => clearInterval(timer);
  }, [active, isConnected, load]);

  const cancel = async () => {
    const ok = await confirm({
      title: `Cancel order #${order.id}?`,
      description: 'The kitchen hasn’t started it yet, so you can cancel now. This can’t be undone.',
      confirmLabel: 'Cancel order',
      cancelLabel: 'Keep order',
      tone: 'destructive',
    });
    if (!ok) return;
    setCancelling(true);
    try {
      const data = await api.cancelOrder(order.id);
      setOrder(data.order);
      success('Order cancelled', `Order #${order.id} was cancelled.`);
    } catch (err) {
      toastError('Could not cancel the order', describeError(err));
      load();
    } finally {
      setCancelling(false);
    }
  };

  if (error && !order) {
    return (
      <div className="container max-w-2xl py-16">
        <EmptyState
          icon={AlertCircle}
          title="We couldn't find that order"
          description={error}
          action={<ButtonLink href="/profile">View your orders</ButtonLink>}
          className="rounded-xl border bg-card"
        />
      </div>
    );
  }
  if (!order) return <PageLoader label="Loading your order" />;

  const meta = statusMeta(order.status);
  const Icon = meta.icon;
  const cancelled = order.status === 'CANCELLED';

  return (
    <div className="container max-w-3xl py-8 sm:py-10">
      <Link
        href="/profile"
        className="inline-flex items-center gap-1 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
      >
        <ChevronLeft className="h-4 w-4" /> Your orders
      </Link>

      <h1 className="mt-3 text-2xl font-bold tracking-tight text-foreground">Track order #{order.id}</h1>
      <p className="mt-1 text-sm text-muted-foreground">Placed {formatDateTime(order.createdAt)}</p>

      <section className="mt-6 rounded-xl border bg-card p-5 shadow-card sm:p-6">
        <div className="flex items-start gap-4">
          <span
            className={cn(
              'flex h-11 w-11 shrink-0 items-center justify-center rounded-full',
              cancelled ? 'bg-destructive-soft text-destructive' : 'bg-primary-soft text-primary',
            )}
          >
            <Icon className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-lg font-semibold text-foreground" aria-live="polite">
              {meta.label}
            </p>
            <p className="text-sm text-muted-foreground">{meta.description}</p>
          </div>
          {active && (
            <span
              className="hidden items-center gap-1.5 text-xs font-medium text-muted-foreground sm:inline-flex"
              title={isConnected ? 'Updates arrive instantly' : `Refreshing every ${POLL_MS / 1000} seconds`}
            >
              {isConnected ? (
                <>
                  <Radio className="h-3.5 w-3.5 text-success" aria-hidden="true" /> Live
                </>
              ) : (
                <>
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" /> Auto-refresh
                </>
              )}
            </span>
          )}
        </div>

        {!cancelled && (
          <div className="mt-6 border-t pt-6">
            <OrderProgress status={order.status} />
          </div>
        )}

        {order.status === 'READY' && (
          <Alert tone="success" title="Head to the counter" className="mt-6">
            Show order number #{order.id} to collect your food.
          </Alert>
        )}

        {order.status === 'PENDING' && (
          <div className="mt-6 flex flex-col gap-3 border-t pt-5 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-muted-foreground">Changed your mind? You can cancel until the kitchen accepts it.</p>
            <Button variant="outline" onClick={cancel} loading={cancelling} className="text-destructive hover:bg-destructive-soft">
              Cancel order
            </Button>
          </div>
        )}
      </section>

      <div className="mt-6 grid gap-6 md:grid-cols-[minmax(0,1fr)_260px]">
        <section className="rounded-xl border bg-card p-5 shadow-card sm:p-6">
          <h2 className="mb-4 text-base font-semibold text-foreground">Items</h2>
          <OrderItems order={order} />
        </section>
        <section className="h-fit rounded-xl border bg-card p-5 shadow-card">
          <h2 className="flex items-center gap-2 text-base font-semibold text-foreground">
            <MapPin className="h-4 w-4 text-muted-foreground" aria-hidden="true" /> Pickup
          </h2>
          <p className="mt-3 text-sm font-medium text-foreground">Campus Bites counter</p>
          <p className="mt-1 text-sm text-muted-foreground">Show your order number when you collect.</p>
          <p className="mt-4 text-xs text-muted-foreground">Last updated {formatRelative(order.updatedAt)}</p>
        </section>
      </div>
    </div>
  );
}

export default function OrderTrackingPage() {
  return (
    <Suspense fallback={<PageLoader />}>
      <TrackingContent />
    </Suspense>
  );
}
