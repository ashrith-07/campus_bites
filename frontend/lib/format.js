const rupees = (digits) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
const whole = rupees(0);
const exact = rupees(2);

// ₹250 for whole amounts, ₹262.50 otherwise.
export const formatPrice = (value) => {
  const n = Number(value) || 0;
  return Number.isInteger(Math.round(n * 100) / 100) ? whole.format(n) : exact.format(n);
};

export const formatDateTime = (value) =>
  new Date(value).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });

export const formatTime = (value) =>
  new Date(value).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });

export const formatRelative = (value, now = Date.now()) => {
  const diff = Math.max(0, now - new Date(value).getTime());
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} hr ago`;
  const days = Math.floor(hours / 24);
  return days === 1 ? 'Yesterday' : formatDateTime(value);
};

export const isToday = (value) => new Date(value).toDateString() === new Date().toDateString();

export const initials = (name = '') =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('') || '?';

export const pluralize = (count, word, plural = `${word}s`) => `${count} ${count === 1 ? word : plural}`;

// "2× Margherita Pizza, 1× Cold Coffee"
export const summarizeItems = (items = [], max = 3) => {
  const parts = items.map((line) => `${line.quantity}× ${line.menuItem?.name ?? line.name ?? 'Item'}`);
  return parts.length > max ? `${parts.slice(0, max).join(', ')} +${parts.length - max} more` : parts.join(', ');
};
