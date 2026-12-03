'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ClipboardList, ExternalLink, LayoutGrid, LogOut, Receipt, UtensilsCrossed } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { usePusher } from '@/contexts/PusherContext';
import { useToast } from '@/components/ui/toast';
import { useConfirm } from '@/components/ui/confirm';
import { Logo } from '@/components/ui/logo';
import { Avatar } from '@/components/ui/avatar';
import { Switch } from '@/components/ui/switch';
import { DropdownMenu, MenuItem, MenuLabel, MenuSeparator } from '@/components/ui/menu';
import NotificationsMenu from '@/components/shop/NotificationsMenu';
import { api, describeError } from '@/lib/api';
import { cn } from '@/lib/utils';

const NAV = [
  { id: 'orders', label: 'Orders', icon: ClipboardList },
  { id: 'menu', label: 'Menu', icon: UtensilsCrossed },
  { id: 'overview', label: 'Overview', icon: LayoutGrid },
];

function StoreToggle() {
  const { storeStatus, storeStatusLoading, updateStoreStatus } = usePusher();
  const { error, success } = useToast();
  const confirm = useConfirm();
  const [saving, setSaving] = useState(false);
  const open = storeStatus === true;

  const change = async (next) => {
    if (!next) {
      const ok = await confirm({
        title: 'Close the kitchen?',
        description: 'Customers won’t be able to place new orders until you reopen. Orders already placed stay on the board.',
        confirmLabel: 'Close kitchen',
        tone: 'destructive',
      });
      if (!ok) return;
    }
    setSaving(true);
    updateStoreStatus(next);
    try {
      const data = await api.setStoreStatus(next);
      updateStoreStatus(data.isOpen);
      success(data.isOpen ? 'Kitchen is open' : 'Kitchen is closed', data.isOpen ? 'Customers can order now.' : 'New orders are paused.');
    } catch (err) {
      updateStoreStatus(!next);
      if (err.status !== 401) error('Could not change store status', describeError(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex items-center gap-2.5 rounded-full border bg-card py-1 pl-3 pr-1.5">
      <span className="flex items-center gap-1.5 text-sm font-medium text-foreground">
        <span
          className={cn('h-2 w-2 rounded-full', open ? 'bg-success' : 'bg-muted-foreground/50')}
          aria-hidden="true"
        />
        <span className="hidden sm:inline">{storeStatusLoading ? 'Checking…' : open ? 'Open' : 'Closed'}</span>
      </span>
      <Switch
        checked={open}
        onCheckedChange={change}
        disabled={saving || storeStatusLoading}
        tone="success"
        label={open ? 'Kitchen open. Switch to close.' : 'Kitchen closed. Switch to open.'}
      />
    </div>
  );
}

export default function VendorHeader({ tab, onTabChange, pendingCount }) {
  const { user, logout } = useAuth();
  const { isConnected } = usePusher();
  const router = useRouter();

  return (
    <header className="sticky top-0 z-40 border-b bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/80">
      <div className="container flex h-16 items-center gap-3">
        <Logo href="/vendor" label="Campus Bites" />
        <span className="hidden rounded-md bg-ink px-1.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-ink-foreground sm:inline">
          Kitchen
        </span>

        <nav aria-label="Dashboard" className="ml-6 hidden h-16 items-stretch gap-1 md:flex">
          {NAV.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => onTabChange(id)}
              aria-current={tab === id ? 'page' : undefined}
              className={cn(
                'relative flex items-center gap-2 px-3 text-sm font-medium transition-colors',
                tab === id ? 'text-foreground' : 'text-muted-foreground hover:text-foreground',
              )}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              {label}
              {id === 'orders' && pendingCount > 0 && (
                <span className="rounded-full bg-primary px-1.5 text-xs font-semibold tabular-nums text-primary-foreground">
                  {pendingCount}
                </span>
              )}
              {tab === id && <span className="absolute inset-x-3 bottom-0 h-0.5 rounded-full bg-foreground" />}
            </button>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2 sm:gap-3">
          <span
            className="hidden items-center gap-1.5 text-xs font-medium text-muted-foreground lg:flex"
            title={isConnected ? 'New orders appear instantly' : 'Refreshing every 15 seconds'}
          >
            <span className="relative flex h-2 w-2">
              {isConnected && <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success opacity-60" />}
              <span className={cn('relative inline-flex h-2 w-2 rounded-full', isConnected ? 'bg-success' : 'bg-warning')} />
            </span>
            {isConnected ? 'Live' : 'Auto-refresh'}
          </span>
          <StoreToggle />
          <NotificationsMenu />
          <DropdownMenu
            label="Account menu"
            trigger={(props) => (
              <button type="button" className="rounded-full p-0.5 transition-colors hover:bg-muted" {...props}>
                <Avatar name={user.name} className="h-8 w-8" />
              </button>
            )}
          >
            <MenuLabel>
              <p className="truncate text-sm font-semibold text-foreground">{user.name}</p>
              <p className="truncate text-xs text-muted-foreground">{user.email}</p>
            </MenuLabel>
            <MenuSeparator />
            <MenuItem href="/">
              <ExternalLink /> View storefront
            </MenuItem>
            <MenuItem href="/profile">
              <Receipt /> Account
            </MenuItem>
            <MenuSeparator />
            <MenuItem
              destructive
              onSelect={() => {
                logout();
                router.push('/');
              }}
            >
              <LogOut /> Log out
            </MenuItem>
          </DropdownMenu>
        </div>
      </div>

      {/* Mobile tabs */}
      <nav aria-label="Dashboard" className="flex border-t md:hidden">
        {NAV.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => onTabChange(id)}
            aria-current={tab === id ? 'page' : undefined}
            className={cn(
              'relative flex flex-1 items-center justify-center gap-1.5 py-2.5 text-sm font-medium',
              tab === id ? 'text-foreground' : 'text-muted-foreground',
            )}
          >
            <Icon className="h-4 w-4" aria-hidden="true" />
            {label}
            {id === 'orders' && pendingCount > 0 && (
              <span className="rounded-full bg-primary px-1.5 text-xs font-semibold tabular-nums text-primary-foreground">
                {pendingCount}
              </span>
            )}
            {tab === id && <span className="absolute inset-x-4 bottom-0 h-0.5 rounded-full bg-foreground" />}
          </button>
        ))}
      </nav>
    </header>
  );
}
