'use client';

import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { AlertCircle, ArrowRight, CheckCircle2 } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { ButtonLink } from '@/components/ui/button';
import { EmptyState, PageLoader } from '@/components/ui/feedback';
import OrderItems from '@/components/orders/OrderItems';
import { api, describeError } from '@/lib/api';
import { formatDateTime } from '@/lib/format';
import { loginUrl } from '@/lib/navigation';

function OrderSuccessContent() {
  const router = useRouter();
  const orderId = useSearchParams().get('orderId');
  const { token, loading: authLoading } = useAuth();
  const [order, setOrder] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (authLoading) return;
    if (!orderId) {
      router.replace('/');
      return;
    }
    if (!token) {
      router.replace(loginUrl());
      return;
    }
    let cancelled = false;
    api
      .getOrder(orderId)
      .then((data) => !cancelled && setOrder(data.order))
      .catch((err) => !cancelled && setError(describeError(err, 'We could not load this order.')));
    return () => {
      cancelled = true;
    };
  }, [orderId, token, authLoading, router]);

  if (error) {
    return (
      <div className="container max-w-xl py-16">
        <EmptyState
          icon={AlertCircle}
          title="Order details unavailable"
          description={error}
          action={<ButtonLink href="/profile">View your orders</ButtonLink>}
          className="rounded-xl border bg-card"
        />
      </div>
    );
  }
  if (!order) return <PageLoader label="Loading your order" />;

  return (
    <div className="container max-w-xl py-10 sm:py-14">
      <div className="text-center">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-success-soft">
          <CheckCircle2 className="h-7 w-7 text-success" aria-hidden="true" />
        </span>
        <h1 className="mt-5 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">Order placed</h1>
        <p className="mt-2 text-muted-foreground">
          Thanks! The kitchen has your order. We&apos;ll notify you as soon as it&apos;s ready.
        </p>
      </div>

      <div className="mt-8 rounded-xl border bg-card shadow-card">
        <div className="grid grid-cols-2 gap-4 border-b px-5 py-4 sm:px-6">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Order number</p>
            <p className="mt-1 text-xl font-bold tabular-nums text-foreground">#{order.id}</p>
          </div>
          <div className="text-right">
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Placed</p>
            <p className="mt-1 text-sm font-medium text-foreground">{formatDateTime(order.createdAt)}</p>
          </div>
        </div>
        <div className="px-5 py-5 sm:px-6">
          <OrderItems order={order} />
        </div>
      </div>

      <div className="mt-6 flex flex-col gap-3 sm:flex-row">
        <ButtonLink href={`/order-tracking?orderId=${order.id}`} size="lg" className="flex-1">
          Track your order <ArrowRight className="h-4 w-4" />
        </ButtonLink>
        <ButtonLink href="/" variant="outline" size="lg" className="flex-1">
          Back to menu
        </ButtonLink>
      </div>
    </div>
  );
}

export default function OrderSuccessPage() {
  return (
    <Suspense fallback={<PageLoader />}>
      <OrderSuccessContent />
    </Suspense>
  );
}
