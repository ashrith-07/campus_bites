'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/components/ui/toast';
import { statusMeta } from '@/lib/orders';
import { loginUrl } from '@/lib/navigation';

const toastFor = (n) => {
  if (n.type === 'new-order') {
    return {
      title: `New order #${n.orderId}`,
      description: n.message?.replace(/^New order #\d+:?\s*/i, '') || 'A new order is waiting.',
      tone: 'info',
      action: { label: 'Open orders', href: '/vendor' },
      duration: 8000,
    };
  }
  if (n.type === 'order-update' && n.orderId) {
    const meta = statusMeta(n.status);
    return {
      title: `Order #${n.orderId} · ${meta.label}`,
      description: meta.description,
      tone: n.status === 'CANCELLED' ? 'destructive' : n.status === 'READY' ? 'success' : 'info',
      action: { label: 'View order', href: `/order-tracking?orderId=${n.orderId}` },
      duration: 8000,
    };
  }
  return { title: n.message || 'Update', tone: 'neutral' };
};

// Bridges app-wide events (real-time updates, session expiry) to toasts.
export default function AppEvents() {
  const { toast, dismiss } = useToast();
  const { sessionExpired } = useAuth();
  const pathname = usePathname();
  const expiredToast = useRef(null);

  useEffect(() => {
    const onNotification = (event) => {
      const notification = event.detail;
      const options = toastFor(notification);
      toast(options);
      // Desktop notification only when the tab is in the background and the
      // user has already granted permission (we never prompt automatically).
      if (
        document.hidden &&
        typeof Notification !== 'undefined' &&
        Notification.permission === 'granted'
      ) {
        try {
          new Notification(options.title, { body: options.description, icon: '/icon.svg', tag: `cb-${notification.orderId ?? notification.type}` });
        } catch {
          /* unsupported on this platform */
        }
      }
    };
    window.addEventListener('show-notification', onNotification);
    return () => window.removeEventListener('show-notification', onNotification);
  }, [toast]);

  useEffect(() => {
    const onAuthPage = pathname?.startsWith('/auth');
    if (sessionExpired && !onAuthPage && !expiredToast.current) {
      expiredToast.current = toast({
        title: 'Your session expired',
        description: 'Log in again to keep ordering.',
        tone: 'info',
        action: { label: 'Log in', href: loginUrl() },
        duration: Infinity,
      });
    }
    if ((!sessionExpired || onAuthPage) && expiredToast.current) {
      dismiss(expiredToast.current);
      expiredToast.current = null;
    }
  }, [sessionExpired, pathname, toast, dismiss]);

  return null;
}
