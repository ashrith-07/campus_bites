'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, CreditCard, Lock, MapPin, ShieldCheck } from 'lucide-react';
import { useCart } from '@/contexts/CartContext';
import { useAuth } from '@/contexts/AuthContext';
import { usePusher } from '@/contexts/PusherContext';
import { Logo } from '@/components/ui/logo';
import { Button } from '@/components/ui/button';
import { Alert, PageLoader } from '@/components/ui/feedback';
import FoodImage from '@/components/shop/FoodImage';
import { api, describeError } from '@/lib/api';
import { formatPrice, pluralize } from '@/lib/format';
import { TAX_RATE } from '@/lib/orders';
import { loginUrl } from '@/lib/navigation';

function Section({ icon: Icon, title, children }) {
  return (
    <section className="rounded-xl border bg-card p-5 shadow-card sm:p-6">
      <div className="flex items-center gap-3">
        <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-muted text-foreground">
          <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
        </span>
        <h2 className="text-base font-semibold text-foreground">{title}</h2>
      </div>
      <div className="mt-4">{children}</div>
    </section>
  );
}

export default function CheckoutPage() {
  const router = useRouter();
  const { cart, getCartTotal, getCartCount, clearCart, syncWithMenu, setShowCart, hydrated } = useCart();
  const { user, token, loading: authLoading } = useAuth();
  const { storeStatus } = usePusher();
  const [placing, setPlacing] = useState(false);
  const [error, setError] = useState('');
  const orderPlacedRef = useRef(false);

  useEffect(() => {
    if (authLoading || !hydrated) return;
    if (!token) router.replace(loginUrl());
    else if (cart.length === 0 && !orderPlacedRef.current) router.replace('/');
  }, [authLoading, hydrated, token, cart.length, router]);

  if (authLoading || !hydrated || !token || (cart.length === 0 && !orderPlacedRef.current)) {
    return <PageLoader label="Loading checkout" />;
  }

  const subtotal = getCartTotal();
  const tax = Math.round(subtotal * TAX_RATE * 100) / 100;
  const total = Math.round((subtotal + tax) * 100) / 100;
  const closed = storeStatus === false;

  const editCart = () => {
    router.push('/');
    setShowCart(true);
  };

  const placeOrder = async () => {
    if (placing) return;
    setPlacing(true);
    setError('');
    try {
      const items = cart.map((item) => ({ menuItemId: item.id, quantity: item.quantity }));
      // The server prices the order from the database; our total only lets it
      // tell us if prices changed since the menu loaded.
      const quote = await api.checkout(items, total);

      // Demo payment step: no real gateway is connected.
      await new Promise((resolve) => setTimeout(resolve, 900));
      const paymentId = `pay_demo_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;

      const { order } = await api.confirmOrder({
        items,
        totalAmount: quote.quote.total,
        paymentId,
        orderId: quote.orderId,
      });

      orderPlacedRef.current = true;
      clearCart();
      router.replace(`/order-success?orderId=${order.id}`);
    } catch (err) {
      if (err.details?.code === 'PRICE_CHANGED' || Array.isArray(err.details)) {
        try {
          syncWithMenu(await api.getMenuItems());
        } catch {
          /* keep the original error */
        }
      }
      setError(describeError(err, 'We could not place your order. Please try again.'));
      setPlacing(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card">
        <div className="container flex h-16 max-w-5xl items-center justify-between">
          <Logo />
          <p className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground">
            <Lock className="h-4 w-4" aria-hidden="true" /> Secure checkout
          </p>
        </div>
      </header>

      <main className="container max-w-5xl py-8 sm:py-10">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" /> Back to menu
        </Link>
        <h1 className="mt-3 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">Checkout</h1>

        <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start">
          <div className="space-y-5">
            {closed && (
              <Alert tone="warning" title="The kitchen is closed right now">
                You can place your order once it reopens. Your cart is saved.
              </Alert>
            )}

            <Section icon={MapPin} title="Pickup">
              <p className="text-sm font-medium text-foreground">Campus Bites counter</p>
              <p className="mt-1 text-sm text-muted-foreground">
                We&apos;ll let you know the moment your order is ready. Show your order number at the counter.
              </p>
              <div className="mt-4 rounded-lg bg-muted/60 px-4 py-3 text-sm">
                <span className="text-muted-foreground">Ordering as </span>
                <span className="font-medium text-foreground">{user?.name}</span>
                <span className="text-muted-foreground"> · {user?.email}</span>
              </div>
            </Section>

            <Section icon={CreditCard} title="Payment">
              <div className="flex items-start gap-3 rounded-lg border-2 border-primary bg-primary-soft/60 p-4">
                <span
                  className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-2 border-primary"
                  aria-hidden="true"
                >
                  <span className="h-2 w-2 rounded-full bg-primary" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-foreground">Demo payment</p>
                  <p className="mt-0.5 text-sm text-muted-foreground">
                    No card needed and nothing is charged. This project simulates the payment step.
                  </p>
                </div>
              </div>
            </Section>
          </div>

          <aside className="rounded-xl border bg-card shadow-card lg:sticky lg:top-6">
            <div className="flex items-center justify-between border-b px-5 py-4">
              <h2 className="text-base font-semibold text-foreground">Order summary</h2>
              <button type="button" onClick={editCart} className="text-sm font-semibold text-primary hover:underline">
                Edit
              </button>
            </div>
            <ul className="max-h-[320px] divide-y overflow-y-auto px-5">
              {cart.map((item) => (
                <li key={item.id} className="flex items-center gap-3 py-3">
                  <FoodImage src={item.imageUrl} alt="" className="h-12 w-12 shrink-0 rounded-lg" iconClassName="h-4 w-4" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-foreground">{item.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {item.quantity} × {formatPrice(item.price)}
                    </p>
                  </div>
                  <p className="text-sm font-medium tabular-nums text-foreground">
                    {formatPrice(Number(item.price) * item.quantity)}
                  </p>
                </li>
              ))}
            </ul>
            <div className="space-y-4 border-t px-5 py-4">
              <dl className="space-y-1.5 text-sm">
                <div className="flex justify-between text-muted-foreground">
                  <dt>Subtotal · {pluralize(getCartCount(), 'item')}</dt>
                  <dd className="tabular-nums">{formatPrice(subtotal)}</dd>
                </div>
                <div className="flex justify-between text-muted-foreground">
                  <dt>GST (5%)</dt>
                  <dd className="tabular-nums">{formatPrice(tax)}</dd>
                </div>
                <div className="flex justify-between border-t pt-3 text-base font-semibold text-foreground">
                  <dt>Total</dt>
                  <dd className="tabular-nums">{formatPrice(total)}</dd>
                </div>
              </dl>
              {error && <Alert tone="destructive">{error}</Alert>}
              <Button size="lg" className="w-full" onClick={placeOrder} loading={placing} disabled={closed}>
                {placing ? 'Placing your order' : `Place order · ${formatPrice(total)}`}
              </Button>
              <p className="flex items-center justify-center gap-1.5 text-center text-xs text-muted-foreground">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /> Prices are confirmed by the kitchen
                before your order is placed.
              </p>
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}
