const Pusher = require('pusher');

// Order updates and vendor alerts contain personal data (names, emails,
// order contents), so they go over PRIVATE channels. Pusher only lets a
// browser join a private channel after our /api/pusher/auth endpoint signs
// the subscription. Store open/closed status is public information.
const CHANNELS = {
  user: (userId) => `private-user-${userId}`,
  vendorOrders: 'private-vendor-orders',
  store: 'store-channel',
};

const configured = Boolean(
  process.env.PUSHER_APP_ID && process.env.PUSHER_KEY && process.env.PUSHER_SECRET && process.env.PUSHER_CLUSTER,
);

const pusher = configured
  ? new Pusher({
    appId: process.env.PUSHER_APP_ID,
    key: process.env.PUSHER_KEY,
    secret: process.env.PUSHER_SECRET,
    cluster: process.env.PUSHER_CLUSTER,
    useTLS: true,
  })
  : null;

if (!configured && process.env.NODE_ENV !== 'test') {
  console.warn('[Pusher] Not configured: real-time updates are disabled.');
}

const trigger = async (channel, event, data) => {
  if (!pusher) return false;
  try {
    await pusher.trigger(channel, event, data);
    return true;
  } catch (error) {
    // Real-time delivery is best-effort; never fail the request because of it.
    console.error(`[Pusher] Failed to send ${event} on ${channel}:`, error.message);
    return false;
  }
};

const sendOrderUpdate = (userId, data) => trigger(CHANNELS.user(userId), 'order-update', data);
const sendVendorOrderAlert = (data) => trigger(CHANNELS.vendorOrders, 'new-order', data);
const broadcastStoreStatus = (isOpen) => trigger(CHANNELS.store, 'status-change', { isOpen });

// Returns the signed auth payload, or null when the user may not join.
const authorizeChannel = (socketId, channelName, user) => {
  if (!pusher) return null;
  const allowed =
    channelName === CHANNELS.user(user.id) ||
    (channelName === CHANNELS.vendorOrders && user.role === 'VENDOR');
  return allowed ? pusher.authorizeChannel(socketId, channelName) : null;
};

module.exports = {
  isConfigured: () => configured,
  CHANNELS,
  sendOrderUpdate,
  sendVendorOrderAlert,
  broadcastStoreStatus,
  authorizeChannel,
};
