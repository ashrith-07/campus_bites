'use client';

import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { AlertCircle, ChefHat, PackageCheck, SearchX, Smartphone } from 'lucide-react';
import { useCart } from '@/contexts/CartContext';
import { useAuth } from '@/contexts/AuthContext';
import { usePusher } from '@/contexts/PusherContext';
import MenuCard from '@/components/shop/MenuCard';
import MobileCartBar from '@/components/shop/MobileCartBar';
import { Alert, EmptyState, Skeleton } from '@/components/ui/feedback';
import { Button, ButtonLink } from '@/components/ui/button';
import { api, describeError } from '@/lib/api';
import { pluralize } from '@/lib/format';
import { cn } from '@/lib/utils';

const POPULAR = 'Popular';

const STEPS = [
  { icon: Smartphone, title: 'Order ahead', text: 'Pick dishes and pay in a few taps.' },
  { icon: ChefHat, title: 'We prepare it', text: 'Follow every step live.' },
  { icon: PackageCheck, title: 'Pick it up', text: 'Collect at the counter, no queue.' },
];

function Hero() {
  return (
    <section className="border-b bg-gradient-to-b from-primary-soft/70 to-background">
      <div className="container grid gap-8 py-8 sm:py-12 lg:grid-cols-[1.15fr_1fr] lg:items-center">
        <div>
          <p className="text-sm font-semibold text-primary">Campus kitchen · Pickup only</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-foreground sm:text-4xl lg:text-[44px] lg:leading-[1.1]">
            Order ahead.
            <br />
            Skip the queue.
          </h1>
          <p className="mt-4 max-w-md text-base text-muted-foreground">
            Fresh food from the campus kitchen. Order from anywhere on campus and pick it up the moment it&apos;s ready.
          </p>
        </div>
        <ol className="hidden gap-3 sm:grid sm:grid-cols-3 lg:grid-cols-1">
          {STEPS.map(({ icon: Icon, title, text }, index) => (
            <li key={title} className="flex items-center gap-3 rounded-xl border bg-card/80 p-3.5 shadow-card lg:p-4">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
                <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
              </span>
              <div>
                <p className="text-sm font-semibold text-foreground">
                  <span className="sr-only">Step {index + 1}: </span>
                  {title}
                </p>
                <p className="text-sm text-muted-foreground">{text}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function MenuSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4" aria-busy="true" aria-label="Loading menu">
      {Array.from({ length: 8 }, (_, i) => (
        <div key={i} className="overflow-hidden rounded-xl border bg-card">
          <Skeleton className="aspect-[4/3] w-full rounded-none" />
          <div className="space-y-2 p-4">
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-4/5" />
            <div className="flex items-center justify-between pt-3">
              <Skeleton className="h-5 w-12" />
              <Skeleton className="h-9 w-20 rounded-lg" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

function MenuContent() {
  const searchParams = useSearchParams();
  const searchQuery = (searchParams.get('search') || '').trim();
  const { user } = useAuth();
  const { storeStatus } = usePusher();
  const { syncWithMenu, hydrated } = useCart();

  const [menuItems, setMenuItems] = useState([]);
  const [category, setCategory] = useState('All');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchMenu = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setMenuItems(await api.getMenuItems());
    } catch (err) {
      setError(describeError(err, 'The menu could not be loaded.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchMenu();
  }, [fetchMenu]);

  // Keep the saved cart honest: live prices, stock, and removed items.
  useEffect(() => {
    if (hydrated && menuItems.length) syncWithMenu(menuItems);
  }, [hydrated, menuItems, syncWithMenu]);

  const categories = useMemo(() => {
    const names = Array.from(new Set(menuItems.map((i) => i.category))).sort();
    return ['All', ...(menuItems.some((i) => i.popular) ? [POPULAR] : []), ...names];
  }, [menuItems]);

  const visible = useMemo(() => {
    const q = searchQuery.toLowerCase();
    return menuItems.filter((item) => {
      const inCategory =
        category === 'All' || (category === POPULAR ? item.popular : item.category === category);
      const matches =
        !q || item.name.toLowerCase().includes(q) || item.description?.toLowerCase().includes(q) || item.category.toLowerCase().includes(q);
      return inCategory && matches;
    });
  }, [menuItems, category, searchQuery]);

  const closed = storeStatus === false;
  const orderingDisabled = closed && user?.role !== 'VENDOR';

  return (
    <>
      {!searchQuery && <Hero />}

      <div className="sticky top-16 z-20 border-b bg-background/90 backdrop-blur supports-[backdrop-filter]:bg-background/80">
        <div className="container flex items-center gap-4 py-3">
          <div className="-mx-1 flex flex-1 gap-2 overflow-x-auto px-1 scrollbar-none" role="tablist" aria-label="Menu categories">
            {loading
              ? Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-9 w-20 shrink-0 rounded-full" />)
              : categories.map((name) => (
                  <button
                    key={name}
                    type="button"
                    role="tab"
                    aria-selected={category === name}
                    onClick={() => setCategory(name)}
                    className={cn(
                      'h-9 shrink-0 rounded-full px-4 text-sm font-medium transition-colors',
                      category === name
                        ? 'bg-ink text-ink-foreground'
                        : 'border bg-card text-foreground hover:bg-muted',
                    )}
                  >
                    {name}
                  </button>
                ))}
          </div>
          {!loading && !error && (
            <p className="hidden shrink-0 text-sm text-muted-foreground sm:block">{pluralize(visible.length, 'dish', 'dishes')}</p>
          )}
        </div>
      </div>

      <section className="container py-8 pb-28 sm:pb-12" aria-labelledby="menu-heading">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="menu-heading" className="text-xl font-semibold tracking-tight text-foreground">
              {searchQuery ? `Results for “${searchQuery}”` : category === 'All' ? 'Menu' : category}
            </h2>
            {searchQuery && !loading && (
              <p className="mt-1 text-sm text-muted-foreground">
                {pluralize(visible.length, 'dish', 'dishes')} found{category !== 'All' && ` in ${category}`}
              </p>
            )}
          </div>
          {searchQuery && (
            <ButtonLink href="/" variant="outline" size="sm">
              Clear search
            </ButtonLink>
          )}
        </div>

        {closed && (
          <Alert tone="warning" title="The kitchen is closed right now" className="mb-6">
            You can browse the menu. Ordering opens as soon as the kitchen does, and this page updates by itself.
          </Alert>
        )}

        {loading ? (
          <MenuSkeleton />
        ) : error ? (
          <EmptyState
            icon={AlertCircle}
            title="We couldn't load the menu"
            description={error}
            action={<Button onClick={fetchMenu}>Try again</Button>}
            className="rounded-xl border bg-card"
          />
        ) : visible.length === 0 ? (
          <EmptyState
            icon={SearchX}
            title={searchQuery ? 'No dishes match your search' : 'Nothing here yet'}
            description={
              searchQuery ? 'Try a different word, or browse all categories.' : 'Check back soon for new dishes.'
            }
            action={
              searchQuery || category !== 'All' ? (
                <Link
                  href="/"
                  onClick={() => setCategory('All')}
                  className="text-sm font-semibold text-primary hover:underline"
                >
                  View the full menu
                </Link>
              ) : null
            }
            className="rounded-xl border bg-card"
          />
        ) : (
          <div data-testid="menu-grid" className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {visible.map((item) => (
              <MenuCard key={item.id} item={item} orderingDisabled={orderingDisabled} />
            ))}
          </div>
        )}
      </section>

      <MobileCartBar />
    </>
  );
}

export default function MenuPage() {
  return (
    <Suspense fallback={<div className="container py-10"><MenuSkeleton /></div>}>
      <MenuContent />
    </Suspense>
  );
}
