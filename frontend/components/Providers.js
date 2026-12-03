'use client';

import { AuthProvider } from '@/contexts/AuthContext';
import { CartProvider } from '@/contexts/CartContext';
import { PusherProvider } from '@/contexts/PusherContext';
import ConditionalLayout from '@/components/ConditionalLayout';
import SessionExpiredBanner from '@/components/SessionExpiredBanner';

export default function Providers({ children }) {
  return (
    <AuthProvider>
      <CartProvider>
        <PusherProvider>
          <SessionExpiredBanner />
          <ConditionalLayout>{children}</ConditionalLayout>
        </PusherProvider>
      </CartProvider>
    </AuthProvider>
  );
}
