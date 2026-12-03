'use client';

import { useRouter } from 'next/navigation';
import { ArrowRight, ShoppingBag } from 'lucide-react';
import { useCart } from '@/contexts/CartContext';
import { useAuth } from '@/contexts/AuthContext';
import { usePusher } from '@/contexts/PusherContext';
import { Sheet } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Alert, EmptyState } from '@/components/ui/feedback';
import { QuantityStepper } from '@/components/ui/quantity-stepper';
import FoodImage from '@/components/shop/FoodImage';
import { formatPrice, pluralize } from '@/lib/format';
import { TAX_RATE } from '@/lib/orders';
import { loginUrl } from '@/lib/navigation';

const MAX_PER_ITEM = 20;

export default function CartSheet() {
  const router = useRouter();
  const { user } = useAuth();
  const { storeStatus } = usePusher();
  const { cart, showCart, setShowCart, updateQuantity, getCartTotal, getCartCount, cartNotices, dismissCartNotices } =
    useCart();

  const subtotal = getCartTotal();
  const tax = Math.round(subtotal * TAX_RATE * 100) / 100;
  const total = subtotal + tax;
  const closed = storeStatus === false;
  const close = () => setShowCart(false);

  const checkout = () => {
    close();
    router.push(user ? '/checkout' : loginUrl('/checkout'));
  };

  return (
    <Sheet
      open={showCart}
      onClose={close}
      title="Your cart"
      description={cart.length ? pluralize(getCartCount(), 'item') : undefined}
      footer={
        cart.length > 0 && (
          <div className="space-y-4">
            <dl className="space-y-1.5 text-sm">
              <div className="flex justify-between text-muted-foreground">
                <dt>Subtotal</dt>
                <dd className="tabular-nums">{formatPrice(subtotal)}</dd>
              </div>
              <div className="flex justify-between text-muted-foreground">
                <dt>GST (5%)</dt>
                <dd className="tabular-nums">{formatPrice(tax)}</dd>
              </div>
              <div className="flex justify-between pt-1.5 text-base font-semibold text-foreground">
                <dt>Total</dt>
                <dd className="tabular-nums">{formatPrice(total)}</dd>
              </div>
            </dl>
            {closed && (
              <p className="text-xs text-muted-foreground">The kitchen is closed. You can check out once it reopens.</p>
            )}
            <Button size="lg" className="w-full" onClick={checkout} disabled={closed}>
              Go to checkout <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        )
      }
    >
      {cart.length === 0 ? (
        <EmptyState
          icon={ShoppingBag}
          title="Your cart is empty"
          description="Add dishes from the menu and they will show up here."
          action={
            <Button variant="outline" onClick={close}>
              Browse the menu
            </Button>
          }
        />
      ) : (
        <div className="px-5 py-4">
          {cartNotices.length > 0 && (
            <Alert
              tone="warning"
              title="Your cart was updated"
              className="mb-4"
              action={
                <button type="button" onClick={dismissCartNotices} className="text-xs font-semibold text-foreground underline">
                  Dismiss
                </button>
              }
            >
              <ul className="space-y-0.5">
                {cartNotices.map((notice) => (
                  <li key={notice}>{notice}</li>
                ))}
              </ul>
            </Alert>
          )}
          <ul className="divide-y">
            {cart.map((item) => (
              <li key={item.id} className="flex gap-3 py-4 first:pt-0">
                <FoodImage src={item.imageUrl} alt={item.name} className="h-16 w-16 shrink-0 rounded-lg" iconClassName="h-5 w-5" />
                <div className="flex min-w-0 flex-1 flex-col justify-between gap-2">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-foreground">{item.name}</p>
                      <p className="text-xs text-muted-foreground">{formatPrice(item.price)} each</p>
                    </div>
                    <p className="text-sm font-semibold tabular-nums text-foreground">
                      {formatPrice(Number(item.price) * item.quantity)}
                    </p>
                  </div>
                  <QuantityStepper
                    size="sm"
                    value={item.quantity}
                    max={Math.min(MAX_PER_ITEM, Number.isFinite(item.stock) ? item.stock : MAX_PER_ITEM)}
                    onChange={(q) => updateQuantity(item.id, q)}
                    itemName={item.name}
                    className="self-start"
                  />
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Sheet>
  );
}
