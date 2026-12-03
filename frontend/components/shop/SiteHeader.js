'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { LayoutDashboard, LogOut, Receipt, Search, ShoppingBag, X } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useCart } from '@/contexts/CartContext';
import { Logo } from '@/components/ui/logo';
import { Avatar } from '@/components/ui/avatar';
import { Button, ButtonLink } from '@/components/ui/button';
import { DropdownMenu, MenuItem, MenuLabel, MenuSeparator } from '@/components/ui/menu';
import StoreStatus from '@/components/shop/StoreStatus';
import NotificationsMenu from '@/components/shop/NotificationsMenu';
import { loginUrl } from '@/lib/navigation';
import { cn } from '@/lib/utils';

function SearchBox({ className, autoFocus, onDone }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const urlQuery = searchParams.get('search') || '';
  const [query, setQuery] = useState(urlQuery);

  useEffect(() => setQuery(urlQuery), [urlQuery]);

  // On the menu page, results filter as you type.
  const update = (value) => {
    setQuery(value);
    if (pathname === '/') {
      const qs = value.trim() ? `?search=${encodeURIComponent(value.trim())}` : '';
      router.replace(`/${qs}`, { scroll: false });
    }
  };

  const submit = (event) => {
    event.preventDefault();
    const q = query.trim();
    router.push(q ? `/?search=${encodeURIComponent(q)}` : '/');
    onDone?.();
  };

  return (
    <form role="search" onSubmit={submit} className={cn('relative', className)}>
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
      <input
        type="search"
        value={query}
        onChange={(e) => update(e.target.value)}
        placeholder="Search the menu"
        aria-label="Search the menu"
        autoFocus={autoFocus}
        className="h-10 w-full rounded-lg border border-transparent bg-muted pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:bg-card focus:outline-none focus:ring-4 focus:ring-primary/10 [&::-webkit-search-cancel-button]:hidden"
      />
    </form>
  );
}

function AccountMenu() {
  const { user, logout } = useAuth();
  const router = useRouter();
  return (
    <DropdownMenu
      label="Account menu"
      trigger={(props) => (
        <button
          type="button"
          className="flex items-center gap-2 rounded-full p-0.5 pr-0.5 transition-colors hover:bg-muted sm:pr-3"
          {...props}
        >
          <Avatar name={user.name} className="h-8 w-8" />
          <span className="hidden max-w-[120px] truncate text-sm font-medium text-foreground sm:block">
            {user.name?.split(' ')[0]}
          </span>
        </button>
      )}
    >
      <MenuLabel>
        <p className="truncate text-sm font-semibold text-foreground">{user.name}</p>
        <p className="truncate text-xs text-muted-foreground">{user.email}</p>
      </MenuLabel>
      <MenuSeparator />
      {user.role === 'VENDOR' && (
        <MenuItem href="/vendor">
          <LayoutDashboard /> Vendor dashboard
        </MenuItem>
      )}
      <MenuItem href="/profile">
        <Receipt /> Orders &amp; account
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
  );
}

export default function SiteHeader() {
  const { user, loading } = useAuth();
  const { getCartCount, setShowCart, hydrated } = useCart();
  const [mobileSearch, setMobileSearch] = useState(false);
  const count = hydrated ? getCartCount() : 0;

  return (
    <header className="sticky top-0 z-40 border-b bg-background/85 backdrop-blur supports-[backdrop-filter]:bg-background/75">
      <div className="container flex h-16 items-center gap-3">
        <Logo />
        <div className="ml-2 hidden md:block">
          <StoreStatus />
        </div>

        <div className="ml-auto flex items-center gap-1 sm:gap-2">
          <Suspense fallback={<div className="hidden w-72 lg:block" />}>
            <SearchBox className="hidden w-72 lg:block" />
          </Suspense>
          <Button
            variant="ghost"
            size="icon"
            className="lg:hidden"
            onClick={() => setMobileSearch((v) => !v)}
            aria-label={mobileSearch ? 'Close search' : 'Search the menu'}
            aria-expanded={mobileSearch}
          >
            {mobileSearch ? <X className="h-5 w-5" /> : <Search className="h-5 w-5" />}
          </Button>

          {user && <NotificationsMenu />}

          <Button
            variant="ghost"
            size="icon"
            className="relative"
            onClick={() => setShowCart(true)}
            aria-label={`Cart (${count} ${count === 1 ? 'item' : 'items'})`}
          >
            <ShoppingBag className="h-5 w-5" />
            {count > 0 && (
              <span
                data-testid="cart-count"
                className="absolute right-0.5 top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-primary px-1 text-[11px] font-bold leading-none text-primary-foreground ring-2 ring-background"
              >
                {count > 99 ? '99+' : count}
              </span>
            )}
          </Button>

          {loading ? (
            <div className="h-9 w-9 animate-pulse rounded-full bg-muted" />
          ) : user ? (
            <AccountMenu />
          ) : (
            <ButtonLink href={loginUrl()} size="md" className="ml-1">
              Sign in
            </ButtonLink>
          )}
        </div>
      </div>

      {mobileSearch && (
        <div className="container pb-3 lg:hidden">
          <Suspense fallback={null}>
            <SearchBox autoFocus onDone={() => setMobileSearch(false)} />
          </Suspense>
          <div className="mt-2 md:hidden">
            <StoreStatus />
          </div>
        </div>
      )}
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="mt-16 border-t">
      <div className="container flex flex-col gap-3 py-8 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
        <p>
          <span className="font-semibold text-foreground">Campus Bites</span> · Order ahead, skip the line.
        </p>
        <nav className="flex gap-5" aria-label="Footer">
          <Link href="/" className="hover:text-foreground">
            Menu
          </Link>
          <Link href="/profile" className="hover:text-foreground">
            Your orders
          </Link>
          <Link href="/vendor" className="hover:text-foreground">
            Kitchen dashboard
          </Link>
        </nav>
      </div>
    </footer>
  );
}
