'use client';

import { useRouter } from 'next/navigation';
import { Flame, Plus } from 'lucide-react';
import { useCart } from '@/contexts/CartContext';
import { useAuth } from '@/contexts/AuthContext';
import { Badge } from '@/components/ui/badge';
import { QuantityStepper } from '@/components/ui/quantity-stepper';
import FoodImage from '@/components/shop/FoodImage';
import { formatPrice } from '@/lib/format';
import { loginUrl } from '@/lib/navigation';
import { cn } from '@/lib/utils';

const MAX_PER_ITEM = 20;
const LOW_STOCK = 5;

export default function MenuCard({ item, orderingDisabled = false }) {
  const { cart, addToCart, updateQuantity } = useCart();
  const { user } = useAuth();
  const router = useRouter();

  const quantity = cart.find((line) => line.id === item.id)?.quantity ?? 0;
  const stock = Number.isFinite(item.stock) ? item.stock : MAX_PER_ITEM;
  const soldOut = item.soldOut || stock <= 0;
  const max = Math.min(MAX_PER_ITEM, stock);
  const lowStock = !soldOut && stock <= LOW_STOCK;

  const requireUser = () => {
    if (user) return true;
    router.push(loginUrl());
    return false;
  };

  const handleAdd = () => {
    if (soldOut || orderingDisabled || !requireUser()) return;
    addToCart(item);
  };

  const handleChange = (next) => {
    if (!requireUser()) return;
    updateQuantity(item.id, Math.min(next, max));
  };

  return (
    <article
      className={cn(
        'group flex flex-col overflow-hidden rounded-xl border bg-card shadow-card transition-shadow hover:shadow-raised',
        soldOut && 'opacity-75',
      )}
    >
      <div className="relative">
        <FoodImage
          src={item.imageUrl}
          alt={item.name}
          className="aspect-[4/3] w-full [&_img]:transition-transform [&_img]:duration-500 group-hover:[&_img]:scale-[1.03]"
        />
        <div className="absolute left-3 top-3 flex gap-1.5">
          {item.popular && !soldOut && (
            <Badge tone="ink" className="bg-ink/85 backdrop-blur-sm">
              <Flame className="h-3 w-3" aria-hidden="true" /> Popular
            </Badge>
          )}
          {soldOut && <Badge className="bg-card/95 text-foreground">Sold out</Badge>}
        </div>
      </div>

      <div className="flex flex-1 flex-col p-4">
        <h3 className="line-clamp-1 text-[15px] font-semibold text-foreground">{item.name}</h3>
        <p className="mt-1 line-clamp-2 min-h-[2.5rem] text-sm leading-5 text-muted-foreground">{item.description}</p>

        <div className="mt-4 flex items-end justify-between gap-3">
          <div>
            <p className="text-base font-semibold tabular-nums text-foreground">{formatPrice(item.price)}</p>
            {lowStock && <p className="text-xs font-medium text-warning">Only {stock} left</p>}
          </div>

          {quantity > 0 ? (
            <QuantityStepper value={quantity} max={max} onChange={handleChange} itemName={item.name} />
          ) : (
            <button
              type="button"
              onClick={handleAdd}
              disabled={soldOut || orderingDisabled}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-primary/30 bg-primary-soft px-3.5 text-sm font-semibold text-primary transition-colors hover:border-primary hover:bg-primary hover:text-primary-foreground disabled:cursor-not-allowed disabled:border-border disabled:bg-muted disabled:text-muted-foreground"
            >
              {!soldOut && !orderingDisabled && <Plus className="h-4 w-4" aria-hidden="true" />}
              {soldOut ? 'Sold out' : orderingDisabled ? 'Closed' : 'Add'}
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
