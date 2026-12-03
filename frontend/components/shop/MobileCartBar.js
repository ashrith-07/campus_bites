'use client';

import { ChevronRight, ShoppingBag } from 'lucide-react';
import { useCart } from '@/contexts/CartContext';
import { formatPrice, pluralize } from '@/lib/format';

// Sticky summary on small screens so the cart is always one tap away.
export default function MobileCartBar() {
  const { getCartCount, getCartTotal, showCart, setShowCart, hydrated } = useCart();
  const count = hydrated ? getCartCount() : 0;
  if (!count || showCart) return null;

  return (
    <div className="fixed inset-x-0 bottom-0 z-30 p-3 sm:hidden">
      <button
        type="button"
        onClick={() => setShowCart(true)}
        className="flex w-full items-center gap-3 rounded-xl bg-ink px-4 py-3 text-left text-ink-foreground shadow-overlay animate-in slide-in-from-bottom-4 duration-200"
      >
        <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/10">
          <ShoppingBag className="h-4 w-4" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-xs text-ink-foreground/70">{pluralize(count, 'item')}</span>
          <span className="block text-sm font-semibold tabular-nums">{formatPrice(getCartTotal())} + GST</span>
        </span>
        <span className="flex items-center gap-1 text-sm font-semibold">
          View cart <ChevronRight className="h-4 w-4" />
        </span>
      </button>
    </div>
  );
}
