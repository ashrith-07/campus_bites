'use client';

import { AuthProvider } from '@/contexts/AuthContext';
import { CartProvider } from '@/contexts/CartContext';
import { PusherProvider } from '@/contexts/PusherContext';
import { ToastProvider } from '@/components/ui/toast';
import { ConfirmProvider } from '@/components/ui/confirm';
import AppEvents from '@/components/AppEvents';

export default function Providers({ children }) {
  return (
    <AuthProvider>
      <CartProvider>
        <PusherProvider>
          <ToastProvider>
            <ConfirmProvider>
              <AppEvents />
              {children}
            </ConfirmProvider>
          </ToastProvider>
        </PusherProvider>
      </CartProvider>
    </AuthProvider>
  );
}
