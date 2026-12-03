'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { X } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { loginUrl } from '@/lib/navigation';

// Tells the user why they were signed out. The login page shows its own
// message, so the banner stays hidden there.
export default function SessionExpiredBanner() {
  const pathname = usePathname();
  const { sessionExpired, dismissSessionExpired } = useAuth();

  if (!sessionExpired || pathname?.startsWith('/auth')) return null;

  return (
    <div
      role="status"
      className="fixed top-3 left-1/2 -translate-x-1/2 z-[60] w-[calc(100%-1.5rem)] max-w-md flex items-center gap-3 rounded-xl border border-border bg-card px-4 py-3 shadow-elegant"
    >
      <p className="flex-1 text-sm text-foreground">Your session expired. Please log in again.</p>
      <Link
        href={loginUrl()}
        className="rounded-lg bg-secondary px-3 py-1.5 text-sm font-semibold text-secondary-foreground hover:opacity-90"
      >
        Log in
      </Link>
      <button
        type="button"
        onClick={dismissSessionExpired}
        aria-label="Dismiss"
        className="rounded-full p-1 text-muted-foreground hover:bg-muted"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
