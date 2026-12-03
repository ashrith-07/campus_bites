'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Bell, BellRing } from 'lucide-react';
import { usePusher } from '@/contexts/PusherContext';
import { useAuth } from '@/contexts/AuthContext';
import { DropdownMenu, useMenuClose } from '@/components/ui/menu';
import { formatRelative } from '@/lib/format';
import { statusMeta } from '@/lib/orders';
import { cn } from '@/lib/utils';

export default function NotificationsMenu() {
  const { notifications, unreadCount, markAsRead, markAllAsRead } = usePusher();
  const { user } = useAuth();
  const [permission, setPermission] = useState('unsupported');

  useEffect(() => {
    if (typeof Notification !== 'undefined') setPermission(Notification.permission);
  }, []);

  const enableDesktop = async () => {
    if (typeof Notification === 'undefined') return;
    setPermission(await Notification.requestPermission());
  };

  const hrefFor = (n) =>
    n.type === 'new-order' ? '/vendor' : n.orderId ? `/order-tracking?orderId=${n.orderId}` : null;

  return (
    <DropdownMenu
      label={unreadCount ? `Notifications (${unreadCount} unread)` : 'Notifications'}
      className="w-[min(92vw,360px)] p-0"
      trigger={(props) => (
        <button
          type="button"
          className="relative flex h-10 w-10 items-center justify-center rounded-lg text-foreground transition-colors hover:bg-muted"
          {...props}
        >
          <Bell className="h-5 w-5" />
          {unreadCount > 0 && (
            <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-primary ring-2 ring-background" aria-hidden="true" />
          )}
        </button>
      )}
    >
      <div className="flex items-center justify-between border-b px-4 py-3">
        <p className="text-sm font-semibold text-foreground">Notifications</p>
        {unreadCount > 0 && (
          <button type="button" onClick={markAllAsRead} className="text-xs font-semibold text-primary hover:underline">
            Mark all as read
          </button>
        )}
      </div>

      <div className="max-h-80 overflow-y-auto">
        {notifications.length === 0 ? (
          <div className="px-4 py-10 text-center">
            <Bell className="mx-auto h-5 w-5 text-muted-foreground" />
            <p className="mt-2 text-sm font-medium text-foreground">You&apos;re all caught up</p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {user?.role === 'VENDOR' ? 'New orders will appear here.' : 'Order updates will appear here.'}
            </p>
          </div>
        ) : (
          <ul className="divide-y">
            {notifications.map((n) => (
              <NotificationRow key={n.id} notification={n} href={hrefFor(n)} onRead={() => markAsRead(n.id)} />
            ))}
          </ul>
        )}
      </div>

      {permission === 'default' && (
        <button
          type="button"
          onClick={enableDesktop}
          className="flex w-full items-center gap-2 border-t px-4 py-3 text-left text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <BellRing className="h-4 w-4" /> Get desktop alerts when this tab is in the background
        </button>
      )}
    </DropdownMenu>
  );
}

function NotificationRow({ notification: n, href, onRead }) {
  const close = useMenuClose();
  const title = n.type === 'order-update' ? `Order #${n.orderId} · ${statusMeta(n.status).label}` : n.message;
  const body = (
    <div className="flex gap-3 px-4 py-3">
      <span
        className={cn('mt-1.5 h-2 w-2 shrink-0 rounded-full', n.read ? 'bg-transparent' : 'bg-primary')}
        aria-hidden="true"
      />
      <div className="min-w-0 flex-1">
        <p className="text-sm text-foreground">{title}</p>
        <p className="mt-0.5 text-xs text-muted-foreground">{formatRelative(n.timestamp)}</p>
      </div>
    </div>
  );
  const rowClass = 'block w-full text-left outline-none transition-colors hover:bg-muted focus:bg-muted';
  return (
    <li>
      {href ? (
        <Link
          href={href}
          role="menuitem"
          className={rowClass}
          onClick={() => {
            onRead();
            close();
          }}
        >
          {body}
        </Link>
      ) : (
        <button type="button" role="menuitem" className={rowClass} onClick={onRead}>
          {body}
        </button>
      )}
    </li>
  );
}
