'use client';

import { AuthProvider } from '@/contexts/AuthContext';
import { CartProvider } from '@/contexts/CartContext';
import { PusherProvider } from '@/contexts/PusherContext';
import ConditionalLayout from '@/components/ConditionalLayout';

export default function Providers({ children }) {
  return (
    <AuthProvider>
      <CartProvider>
        <PusherProvider>
          <ConditionalLayout>{children}</ConditionalLayout>
        </PusherProvider>
      </CartProvider>
    </AuthProvider>
  );
}
