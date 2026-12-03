'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { usePusher } from '@/contexts/PusherContext';
import { PageLoader } from '@/components/ui/feedback';
import VendorHeader from '@/components/vendor/VendorHeader';
import OrdersBoard from '@/components/vendor/OrdersBoard';
import MenuManager from '@/components/vendor/MenuManager';
import Overview from '@/components/vendor/Overview';
import { api, describeError } from '@/lib/api';
import { loginUrl } from '@/lib/navigation';

const TABS = ['orders', 'menu', 'overview'];
const POLL_MS = 15000;

function Dashboard() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const tab = TABS.includes(params.get('tab')) ? params.get('tab') : 'orders';
  const { user, token, loading: authLoading } = useAuth();
  const { vendorOrdersRefreshTrigger, isConnected } = usePusher();
  const [orders, setOrders] = useState(null);
  const [ordersError, setOrdersError] = useState('');

  const isVendor = user?.role === 'VENDOR';

  useEffect(() => {
    if (authLoading) return;
    if (!token) router.replace(loginUrl());
    else if (user && !isVendor) router.replace('/');
  }, [authLoading, token, user, isVendor, router]);

  // One order feed shared by the board and the overview.
  const loadOrders = useCallback(async () => {
    try {
      const data = await api.getOrders({ limit: 200 });
      setOrders(data.orders ?? []);
      setOrdersError('');
    } catch (err) {
      setOrdersError(describeError(err, 'We could not load orders.'));
    }
  }, []);

  useEffect(() => {
    if (token && isVendor) loadOrders();
  }, [token, isVendor, loadOrders, vendorOrdersRefreshTrigger]);

  // Without a real-time connection, fall back to polling.
  useEffect(() => {
    if (!token || !isVendor || isConnected) return undefined;
    const timer = setInterval(loadOrders, POLL_MS);
    return () => clearInterval(timer);
  }, [token, isVendor, isConnected, loadOrders]);

  const setTab = (next) => {
    const query = next === 'orders' ? '' : `?tab=${next}`;
    router.replace(`${pathname}${query}`, { scroll: false });
  };

  const replaceOrder = useCallback((updated) => {
    setOrders((prev) => prev?.map((o) => (o.id === updated.id ? { ...o, ...updated } : o)) ?? prev);
  }, []);

  if (authLoading || !user || !isVendor) return <PageLoader label="Loading dashboard" />;

  const pendingCount = orders?.filter((o) => o.status === 'PENDING').length ?? 0;

  return (
    <div className="min-h-screen bg-background">
      <VendorHeader tab={tab} onTabChange={setTab} pendingCount={pendingCount} />
      <main id="main" className="container py-6 sm:py-8">
        {tab === 'orders' && (
          <OrdersBoard
            orders={orders}
            error={ordersError}
            onReload={loadOrders}
            onOrderChange={replaceOrder}
          />
        )}
        {tab === 'menu' && <MenuManager />}
        {tab === 'overview' && (
          <Overview orders={orders} error={ordersError} onReload={loadOrders} onOpenOrders={() => setTab('orders')} />
        )}
      </main>
    </div>
  );
}

export default function VendorPage() {
  return (
    <Suspense fallback={<PageLoader label="Loading dashboard" />}>
      <Dashboard />
    </Suspense>
  );
}
