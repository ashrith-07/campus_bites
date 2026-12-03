import { CircleCheck, ChefHat, Clock3, PackageCheck, XCircle } from 'lucide-react';

export const TAX_RATE = 0.05;

// One source of truth for how each status looks and reads across the app.
export const STATUS_META = {
  PENDING: {
    label: 'Order placed',
    short: 'Pending',
    description: 'Waiting for the kitchen to accept your order.',
    tone: 'warning',
    icon: Clock3,
  },
  PROCESSING: {
    label: 'Preparing',
    short: 'Preparing',
    description: 'The kitchen is preparing your order.',
    tone: 'info',
    icon: ChefHat,
  },
  READY: {
    label: 'Ready for pickup',
    short: 'Ready',
    description: 'Your order is ready. Collect it at the counter.',
    tone: 'success',
    icon: PackageCheck,
  },
  COMPLETED: {
    label: 'Picked up',
    short: 'Completed',
    description: 'Order collected. Enjoy your meal!',
    tone: 'neutral',
    icon: CircleCheck,
  },
  CANCELLED: {
    label: 'Cancelled',
    short: 'Cancelled',
    description: 'This order was cancelled.',
    tone: 'destructive',
    icon: XCircle,
  },
};

// Customer-facing progress steps (cancelled orders are shown separately).
export const PROGRESS_STEPS = ['PENDING', 'PROCESSING', 'READY', 'COMPLETED'];

export const ACTIVE_STATUSES = ['PENDING', 'PROCESSING', 'READY'];

export const isActiveOrder = (order) => ACTIVE_STATUSES.includes(order?.status);

// The primary action a vendor takes for an order in each status.
export const VENDOR_NEXT_ACTION = {
  PENDING: { status: 'PROCESSING', label: 'Accept & start' },
  PROCESSING: { status: 'READY', label: 'Mark ready' },
  READY: { status: 'COMPLETED', label: 'Mark picked up' },
};

export const statusMeta = (status) => STATUS_META[status] ?? STATUS_META.PENDING;
