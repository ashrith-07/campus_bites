import Link from 'next/link';
import { cn } from '@/lib/utils';

export function LogoMark({ className }) {
  return (
    <svg viewBox="0 0 32 32" className={cn('h-8 w-8', className)} aria-hidden="true">
      <rect width="32" height="32" rx="9" className="fill-primary" />
      <path d="M7 15.5h18a9 9 0 0 1-18 0Z" fill="#fff" />
      <path
        d="M12.5 11.5c0-1.5 1.5-1.8 1.5-3.3M18 11.5c0-1.5 1.5-1.8 1.5-3.3"
        fill="none"
        stroke="#fff"
        strokeWidth="1.8"
        strokeLinecap="round"
        opacity="0.85"
      />
    </svg>
  );
}

export function Logo({ href = '/', className, inverted = false, label = 'Campus Bites' }) {
  return (
    <Link href={href} className={cn('inline-flex items-center gap-2.5 rounded-md', className)} aria-label={`${label} home`}>
      <LogoMark />
      <span className={cn('text-[17px] font-bold tracking-tight', inverted ? 'text-ink-foreground' : 'text-foreground')}>
        {label}
      </span>
    </Link>
  );
}
