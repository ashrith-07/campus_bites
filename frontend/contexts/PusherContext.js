'use client';
import { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import Pusher from 'pusher-js';
import { useAuth } from '@/contexts/AuthContext';
import { api, API_URL, getToken } from '@/lib/api';

const PusherContext = createContext();

const PUSHER_KEY = process.env.NEXT_PUBLIC_PUSHER_KEY;
const PUSHER_CLUSTER = process.env.NEXT_PUBLIC_PUSHER_CLUSTER;

// Short two-tone chime generated in the browser (no audio file needed).
const playChime = () => {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    [880, 1320].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = freq;
      osc.type = 'sine';
      const start = ctx.currentTime + i * 0.15;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.25, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.3);
      osc.connect(gain).connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.32);
    });
    setTimeout(() => ctx.close(), 1000);
  } catch {
    /* autoplay blocked or unsupported */
  }
};

let notificationSeq = 0;
const makeNotification = (fields) => ({
  id: `${Date.now()}-${++notificationSeq}`,
  timestamp: new Date().toISOString(),
  read: false,
  ...fields,
});

export function PusherProvider({ children }) {
  const { user, token } = useAuth();
  const [pusher, setPusher] = useState(null);
  const [isConnected, setIsConnected] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [storeStatus, setStoreStatus] = useState(null);
  const [storeStatusLoading, setStoreStatusLoading] = useState(true);
  const [orderUpdates, setOrderUpdates] = useState({});
  const [newVendorOrders, setNewVendorOrders] = useState([]);
  const [vendorOrdersRefreshTrigger, setVendorOrdersRefreshTrigger] = useState(0);
  const userRef = useRef(user);
  userRef.current = user;

  const pushNotification = useCallback((notification) => {
    setNotifications((prev) => [notification, ...prev].slice(0, 50));
    window.dispatchEvent(new CustomEvent('show-notification', { detail: notification }));
  }, []);

  const refreshStoreStatus = useCallback(async () => {
    try {
      const data = await api.getStoreStatus();
      setStoreStatus(data.isOpen);
    } catch {
      // Unknown status: don't block ordering on the client; the server still
      // refuses orders while the store is closed.
      setStoreStatus((prev) => (prev === null ? true : prev));
    } finally {
      setStoreStatusLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshStoreStatus();
  }, [refreshStoreStatus]);

  // One connection per signed-in identity. Private channels are authorised
  // by our backend (/pusher/auth) using the current JWT.
  useEffect(() => {
    if (!PUSHER_KEY || !PUSHER_CLUSTER) return undefined;

    const client = new Pusher(PUSHER_KEY, {
      cluster: PUSHER_CLUSTER,
      forceTLS: true,
      channelAuthorization: {
        customHandler: async ({ socketId, channelName }, callback) => {
          try {
            const res = await fetch(`${API_URL}/pusher/auth`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${getToken()}` },
              body: JSON.stringify({ socket_id: socketId, channel_name: channelName }),
            });
            if (res.status === 401) window.dispatchEvent(new CustomEvent('auth:expired'));
            if (!res.ok) throw new Error(`Channel authorization failed (${res.status})`);
            callback(null, await res.json());
          } catch (error) {
            callback(error, null);
          }
        },
      },
    });

    client.connection.bind('state_change', ({ current }) => setIsConnected(current === 'connected'));
    // When the connection comes back, re-sync anything we may have missed.
    client.connection.bind('connected', () => {
      refreshStoreStatus();
      setVendorOrdersRefreshTrigger(Date.now());
    });
    setPusher(client);

    return () => {
      client.disconnect();
      setPusher(null);
      setIsConnected(false);
    };
  }, [token, refreshStoreStatus]);

  // Customer order updates
  useEffect(() => {
    if (!pusher || !user) return undefined;
    const channelName = `private-user-${user.id}`;
    const channel = pusher.subscribe(channelName);

    channel.bind('order-update', (data) => {
      setOrderUpdates((prev) => ({ ...prev, [data.orderId]: data }));
      pushNotification(
        makeNotification({
          orderId: data.orderId,
          status: data.status,
          message: data.message,
          timestamp: data.timestamp || new Date().toISOString(),
          type: 'order-update',
        }),
      );
    });

    return () => pusher.unsubscribe(channelName);
  }, [pusher, user, pushNotification]);

  // Vendor: new order alerts
  useEffect(() => {
    if (!pusher || user?.role !== 'VENDOR') return undefined;
    const channelName = 'private-vendor-orders';
    const channel = pusher.subscribe(channelName);

    channel.bind('new-order', (data) => {
      setNewVendorOrders((prev) => [data, ...prev]);
      setVendorOrdersRefreshTrigger(Date.now());
      pushNotification(
        makeNotification({
          orderId: data.orderId,
          status: 'PENDING',
          message: data.message || `New order #${data.orderId}`,
          timestamp: data.timestamp || new Date().toISOString(),
          type: 'new-order',
        }),
      );
      playChime();
    });

    return () => pusher.unsubscribe(channelName);
  }, [pusher, user, pushNotification]);

  // Store open / closed (public)
  useEffect(() => {
    if (!pusher) return undefined;
    const channel = pusher.subscribe('store-channel');

    channel.bind('status-change', (data) => {
      setStoreStatus(data.isOpen);
      if (userRef.current?.role !== 'VENDOR') {
        pushNotification(
          makeNotification({
            message: data.isOpen ? 'We are open! Start ordering.' : 'The store just closed. See you soon!',
            type: 'store-status',
          }),
        );
      }
    });

    return () => pusher.unsubscribe('store-channel');
  }, [pusher, pushNotification]);

  // Clear per-user state on sign-out / account switch.
  useEffect(() => {
    if (!user) {
      setNotifications([]);
      setOrderUpdates({});
      setNewVendorOrders([]);
    }
  }, [user]);

  const markAsRead = useCallback((notificationId) => {
    setNotifications((prev) => prev.map((n) => (n.id === notificationId ? { ...n, read: true } : n)));
  }, []);

  const markAllAsRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }, []);

  const getOrderUpdate = useCallback((orderId) => orderUpdates[orderId] || null, [orderUpdates]);

  const updateStoreStatus = useCallback((isOpen) => setStoreStatus(isOpen), []);
  const clearNewVendorOrders = useCallback(() => setNewVendorOrders([]), []);

  const value = {
    isConnected,
    notifications,
    unreadCount: notifications.filter((n) => !n.read).length,
    storeStatus,
    storeStatusLoading,
    newVendorOrders,
    vendorOrdersRefreshTrigger,
    orderUpdates,
    markAsRead,
    markAllAsRead,
    getOrderUpdate,
    updateStoreStatus,
    refreshStoreStatus,
    clearNewVendorOrders,
  };

  return <PusherContext.Provider value={value}>{children}</PusherContext.Provider>;
}

export const usePusher = () => {
  const context = useContext(PusherContext);
  if (!context) {
    throw new Error('usePusher must be used within PusherProvider');
  }
  return context;
};

export const useSocket = usePusher;
