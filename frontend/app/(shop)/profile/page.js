'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertCircle, ChevronRight, LogOut, Pencil, ReceiptText, Store } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { usePusher } from '@/contexts/PusherContext';
import { useToast } from '@/components/ui/toast';
import { Avatar } from '@/components/ui/avatar';
import { Badge, StatusBadge } from '@/components/ui/badge';
import { Button, ButtonLink } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/field';
import { EmptyState, PageLoader, Skeleton } from '@/components/ui/feedback';
import { api, describeError } from '@/lib/api';
import { formatPrice, formatRelative, pluralize, summarizeItems } from '@/lib/format';
import { isActiveOrder } from '@/lib/orders';
import { loginUrl } from '@/lib/navigation';
import { cn } from '@/lib/utils';

function ProfileCard({ user }) {
  const { updateUser } = useAuth();
  const { success } = useToast();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(user.name);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const startEditing = () => {
    setName(user.name);
    setError('');
    setEditing(true);
  };

  const save = async (event) => {
    event.preventDefault();
    const trimmed = name.trim();
    if (trimmed.length < 2) {
      setError('Enter at least 2 characters.');
      return;
    }
    if (trimmed === user.name) {
      setEditing(false);
      return;
    }
    setSaving(true);
    try {
      const data = await api.updateProfile(trimmed);
      updateUser({ name: data.user?.name ?? trimmed });
      success('Name updated');
      setEditing(false);
    } catch (err) {
      setError(describeError(err, 'We could not update your name.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="rounded-xl border bg-card p-5 shadow-card sm:p-6">
      <div className="flex items-center gap-4">
        <Avatar name={user.name} className="h-14 w-14 text-base" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-lg font-semibold text-foreground">{user.name}</p>
          <p className="break-all text-sm text-muted-foreground">{user.email}</p>
          <Badge tone={user.role === 'VENDOR' ? 'ink' : 'neutral'} className="mt-2">
            {user.role === 'VENDOR' ? 'Kitchen staff' : 'Customer'}
          </Badge>
        </div>
      </div>

      {editing ? (
        <form onSubmit={save} className="mt-5 space-y-3 border-t pt-5" noValidate>
          <Field label="Full name" error={error}>
            {(props) => (
              <Input
                {...props}
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoComplete="name"
                maxLength={60}
                autoFocus
              />
            )}
          </Field>
          <div className="flex gap-2">
            <Button type="submit" size="sm" loading={saving}>
              Save
            </Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => setEditing(false)} disabled={saving}>
              Cancel
            </Button>
          </div>
        </form>
      ) : (
        <div className="mt-5 flex flex-wrap gap-2 border-t pt-5">
          <Button variant="outline" size="sm" onClick={startEditing}>
            <Pencil className="h-3.5 w-3.5" /> Edit name
          </Button>
          {user.role === 'VENDOR' && (
            <ButtonLink href="/vendor" variant="outline" size="sm">
              <Store className="h-3.5 w-3.5" /> Vendor dashboard
            </ButtonLink>
          )}
        </div>
      )}
    </section>
  );
}

function OrderRow({ order }) {
  const { getOrderUpdate } = usePusher();
  const status = getOrderUpdate(order.id)?.status ?? order.status;
  const count = order.items.reduce((sum, line) => sum + line.quantity, 0);

  return (
    <li>
      <Link
        href={`/order-tracking?orderId=${order.id}`}
        className="group flex items-center gap-4 px-5 py-4 transition-colors hover:bg-muted/50 focus-visible:bg-muted/50 sm:px-6"
      >
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <p className="text-sm font-semibold text-foreground">Order #{order.id}</p>
            <StatusBadge status={status} />
          </div>
          <p className="mt-1 truncate text-sm text-muted-foreground">{summarizeItems(order.items)}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {formatRelative(order.createdAt)} · {pluralize(count, 'item')}
          </p>
        </div>
        <p className="text-sm font-semibold tabular-nums text-foreground">{formatPrice(order.total)}</p>
        <ChevronRight
          className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5"
          aria-hidden="true"
        />
      </Link>
    </li>
  );
}

function OrdersSkeleton() {
  return (
    <ul className="divide-y" aria-hidden="true">
      {[0, 1, 2].map((i) => (
        <li key={i} className="space-y-2 px-5 py-4 sm:px-6">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-3.5 w-64" />
          <Skeleton className="h-3 w-24" />
        </li>
      ))}
    </ul>
  );
}

export default function ProfilePage() {
  const router = useRouter();
  const { user, token, logout, loading: authLoading } = useAuth();
  const { orderUpdates } = usePusher();
  const [orders, setOrders] = useState(null);
  const [error, setError] = useState('');
  const [tab, setTab] = useState('active');

  const load = useCallback(async () => {
    try {
      const data = await api.getOrders();
      setOrders(data.orders ?? []);
      setError('');
    } catch (err) {
      setError(describeError(err, 'We could not load your orders.'));
    }
  }, []);

  useEffect(() => {
    if (authLoading) return;
    if (!token) router.replace(loginUrl());
    else load();
  }, [authLoading, token, router, load]);

  const { active, past, spent } = useMemo(() => {
    const list = (orders ?? []).map((o) => ({ ...o, status: orderUpdates?.[o.id]?.status ?? o.status }));
    return {
      active: list.filter(isActiveOrder),
      past: list.filter((o) => !isActiveOrder(o)),
      spent: list.filter((o) => o.status === 'COMPLETED').reduce((sum, o) => sum + Number(o.total), 0),
    };
  }, [orders, orderUpdates]);

  // Default to past orders when nothing is in progress.
  useEffect(() => {
    if (orders && active.length === 0) setTab('past');
  }, [orders, active.length]);

  if (authLoading || !user) return <PageLoader label="Loading your account" />;

  const visible = tab === 'active' ? active : past;

  const handleLogout = () => {
    logout();
    router.push('/');
  };

  return (
    <div className="container max-w-5xl py-8 sm:py-10">
      <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">Orders &amp; account</h1>

      <div className="mt-6 grid gap-6 lg:grid-cols-[340px_minmax(0,1fr)] lg:items-start">
        <div className="space-y-6">
          <ProfileCard user={user} />

          <section className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border bg-border shadow-card">
            <div className="bg-card p-4">
              <p className="text-xs font-medium text-muted-foreground">Orders placed</p>
              <p className="mt-1 text-xl font-bold tabular-nums text-foreground">{orders ? orders.length : '–'}</p>
            </div>
            <div className="bg-card p-4">
              <p className="text-xs font-medium text-muted-foreground">Total spent</p>
              <p className="mt-1 text-xl font-bold tabular-nums text-foreground">{orders ? formatPrice(spent) : '–'}</p>
            </div>
          </section>

          <Button variant="ghost" onClick={handleLogout} className="w-full justify-start text-muted-foreground">
            <LogOut className="h-4 w-4" /> Log out
          </Button>
        </div>

        <section className="overflow-hidden rounded-xl border bg-card shadow-card">
          <div className="flex items-center justify-between gap-3 border-b px-5 pt-4 sm:px-6">
            <div role="tablist" aria-label="Orders" className="-mb-px flex gap-6">
              {[
                { id: 'active', label: 'In progress', count: active.length },
                { id: 'past', label: 'Past orders', count: past.length },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={tab === t.id}
                  onClick={() => setTab(t.id)}
                  className={cn(
                    'flex items-center gap-2 border-b-2 pb-3 text-sm font-semibold transition-colors',
                    tab === t.id
                      ? 'border-primary text-foreground'
                      : 'border-transparent text-muted-foreground hover:text-foreground',
                  )}
                >
                  {t.label}
                  {orders && (
                    <span
                      className={cn(
                        'rounded-full px-1.5 py-px text-xs tabular-nums',
                        tab === t.id ? 'bg-primary-soft text-primary' : 'bg-muted text-muted-foreground',
                      )}
                    >
                      {t.count}
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>

          <div role="tabpanel">
            {error ? (
              <EmptyState
                icon={AlertCircle}
                title="Orders unavailable"
                description={error}
                action={
                  <Button variant="outline" onClick={load}>
                    Try again
                  </Button>
                }
              />
            ) : !orders ? (
              <OrdersSkeleton />
            ) : visible.length === 0 ? (
              <EmptyState
                icon={ReceiptText}
                title={tab === 'active' ? 'Nothing in progress' : 'No past orders yet'}
                description={
                  tab === 'active'
                    ? 'Orders you place will show up here until you pick them up.'
                    : 'Completed and cancelled orders will appear here.'
                }
                action={<ButtonLink href="/">Browse the menu</ButtonLink>}
              />
            ) : (
              <ul className="divide-y">
                {visible.map((order) => (
                  <OrderRow key={order.id} order={order} />
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
