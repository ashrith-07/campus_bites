import { Minus, Plus, Trash2 } from 'lucide-react';
import { cn } from '@/lib/utils';

// − 2 + control. Shows a trash icon instead of − when the next step removes the item.
export function QuantityStepper({ value, onChange, max = 20, size = 'md', itemName, className, disabled = false }) {
  const atMax = value >= max;
  const small = size === 'sm';
  const btn = cn(
    'flex items-center justify-center rounded-md text-primary transition-colors hover:bg-primary/10 disabled:cursor-not-allowed disabled:opacity-40',
    small ? 'h-7 w-7' : 'h-9 w-9',
  );
  return (
    <div
      className={cn(
        'inline-flex items-center rounded-lg border border-primary/25 bg-primary-soft',
        small ? 'p-0.5' : 'p-0.5',
        className,
      )}
    >
      <button
        type="button"
        className={btn}
        onClick={() => onChange(value - 1)}
        disabled={disabled}
        aria-label={value <= 1 ? `Remove ${itemName ?? 'item'}` : `Decrease ${itemName ?? 'quantity'}`}
      >
        {value <= 1 ? <Trash2 className="h-3.5 w-3.5" /> : <Minus className="h-3.5 w-3.5" />}
      </button>
      <span
        className={cn('min-w-[2rem] text-center font-semibold tabular-nums text-foreground', small ? 'text-sm' : 'text-sm')}
        aria-live="polite"
      >
        {value}
      </span>
      <button
        type="button"
        className={btn}
        onClick={() => onChange(value + 1)}
        disabled={disabled || atMax}
        aria-label={`Increase ${itemName ?? 'quantity'}`}
        title={atMax ? 'Maximum quantity reached' : undefined}
      >
        <Plus className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
