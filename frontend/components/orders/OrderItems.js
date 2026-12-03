import FoodImage from '@/components/shop/FoodImage';
import { formatPrice } from '@/lib/format';

export default function OrderItems({ order }) {
  const items = order.items ?? [];
  return (
    <div>
      <ul className="divide-y">
        {items.map((line) => (
          <li key={line.id} className="flex items-center gap-3 py-3 first:pt-0">
            <FoodImage
              src={line.menuItem?.imageUrl}
              alt=""
              className="h-12 w-12 shrink-0 rounded-lg"
              iconClassName="h-4 w-4"
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-foreground">{line.menuItem?.name ?? 'Item'}</p>
              <p className="text-xs text-muted-foreground">
                {line.quantity} × {formatPrice(line.unitPrice)}
              </p>
            </div>
            <p className="text-sm font-medium tabular-nums text-foreground">{formatPrice(line.lineTotal)}</p>
          </li>
        ))}
      </ul>
      <dl className="mt-3 space-y-1.5 border-t pt-4 text-sm">
        <div className="flex justify-between text-muted-foreground">
          <dt>Subtotal</dt>
          <dd className="tabular-nums">{formatPrice(order.subtotal)}</dd>
        </div>
        <div className="flex justify-between text-muted-foreground">
          <dt>GST</dt>
          <dd className="tabular-nums">{formatPrice(order.tax)}</dd>
        </div>
        <div className="flex justify-between pt-1.5 text-base font-semibold text-foreground">
          <dt>Total paid</dt>
          <dd className="tabular-nums">{formatPrice(order.total)}</dd>
        </div>
      </dl>
    </div>
  );
}
