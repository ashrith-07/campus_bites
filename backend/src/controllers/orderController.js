const prisma = require('../utils/prisma');
const { HttpError } = require('../middleware/errors');
const { round2, serializeOrder } = require('../utils/serialize');
const { sendOrderUpdate, sendVendorOrderAlert } = require('../utils/pusher');

const TAX_RATE = 0.05; // 5% GST, shown to the customer at checkout

// Allowed status changes. COMPLETED and CANCELLED are final.
const TRANSITIONS = {
  PENDING: ['PROCESSING', 'CANCELLED'],
  PROCESSING: ['READY', 'CANCELLED'],
  READY: ['COMPLETED', 'CANCELLED'],
  COMPLETED: [],
  CANCELLED: [],
};

const STATUS_MESSAGES = {
  PENDING: (id) => `Your order #${id} has been placed and is awaiting confirmation`,
  PROCESSING: (id) => `Your order #${id} is being prepared`,
  READY: (id) => `Your order #${id} is ready for pickup`,
  COMPLETED: (id) => `Your order #${id} has been completed. Enjoy your meal!`,
  CANCELLED: (id) => `Your order #${id} has been cancelled`,
};

const ORDER_INCLUDE = {
  items: { include: { menuItem: true } },
  user: { select: { id: true, name: true, email: true } },
};

const handleError = (res, error, fallback) => {
  if (error instanceof HttpError) {
    return res.status(error.status).json({ error: error.message, ...(error.details && { details: error.details }) });
  }
  console.error(`[Orders] ${fallback}:`, error);
  return res.status(500).json({ error: fallback });
};

// Prices a cart from the database. Merges duplicate lines, and rejects items
// that are missing, switched off, or don't have enough stock.
async function priceItems(db, items) {
  const quantities = new Map();
  for (const { menuItemId, quantity } of items) {
    quantities.set(menuItemId, (quantities.get(menuItemId) || 0) + quantity);
  }

  const menuItems = await db.menuItem.findMany({ where: { id: { in: [...quantities.keys()] } } });
  const byId = new Map(menuItems.map((m) => [m.id, m]));

  const problems = [];
  const lines = [];
  for (const [menuItemId, quantity] of quantities) {
    const item = byId.get(menuItemId);
    if (!item || !item.isAvailable) {
      problems.push({ menuItemId, name: item?.name, reason: 'UNAVAILABLE' });
    } else if (item.stock < quantity) {
      problems.push({ menuItemId, name: item.name, reason: 'INSUFFICIENT_STOCK', available: item.stock });
    } else {
      const unitPrice = Number(item.price);
      lines.push({ menuItemId, name: item.name, quantity, unitPrice, lineTotal: round2(unitPrice * quantity) });
    }
  }

  if (problems.length) {
    throw new HttpError(409, 'Some items in your cart are no longer available', problems);
  }

  const subtotal = round2(lines.reduce((sum, l) => sum + l.lineTotal, 0));
  const tax = round2(subtotal * TAX_RATE);
  return { lines, subtotal, tax, total: round2(subtotal + tax) };
}

async function assertStoreOpen(db) {
  const setting = await db.storeSetting.findUnique({ where: { key: 'isOpen' } });
  if (setting && setting.value === 'false') {
    throw new HttpError(409, 'The store is currently closed. Please try again later.');
  }
}

function assertExpectedTotal(expected, quote) {
  if (expected !== undefined && Math.abs(expected - quote.total) > 0.01) {
    throw new HttpError(409, 'Prices have changed since you added these items. Please review your cart.', {
      code: 'PRICE_CHANGED',
      quote,
    });
  }
}

const createCheckout = async (req, res) => {
  try {
    await assertStoreOpen(prisma);
    const quote = await priceItems(prisma, req.body.items);
    assertExpectedTotal(req.body.totalAmount, quote);

    // Payments are simulated (no real gateway is wired up yet).
    const checkoutId = `order_${Date.now()}_${Math.random().toString(36).slice(2, 11)}`;
    res.json({
      success: true,
      orderId: checkoutId,
      amount: Math.round(quote.total * 100),
      currency: 'INR',
      quote,
    });
  } catch (error) {
    handleError(res, error, 'Failed to create checkout');
  }
};

const confirmOrder = async (req, res) => {
  try {
    const userId = req.user.id;
    const { items, totalAmount, paymentId, orderId: checkoutId } = req.body;
    const paymentRef = paymentId || checkoutId || null;

    // Idempotency: a retried/double-clicked confirmation returns the order
    // that was already created for this payment instead of a duplicate.
    if (paymentRef) {
      const existing = await prisma.order.findFirst({
        where: { userId, paymentIntentId: paymentRef },
        include: ORDER_INCLUDE,
      });
      if (existing) {
        return res.status(200).json({ success: true, order: serializeOrder(existing), duplicate: true });
      }
    }

    const order = await prisma.$transaction(async (tx) => {
      await assertStoreOpen(tx);
      const quote = await priceItems(tx, items);
      assertExpectedTotal(totalAmount, quote);

      // Conditional decrement: only succeeds if enough stock is still there,
      // so two customers can never buy the last item at the same time.
      for (const line of quote.lines) {
        const result = await tx.menuItem.updateMany({
          where: { id: line.menuItemId, isAvailable: true, stock: { gte: line.quantity } },
          data: { stock: { decrement: line.quantity } },
        });
        if (result.count !== 1) {
          throw new HttpError(409, `${line.name} just sold out. Please update your cart.`, [
            { menuItemId: line.menuItemId, name: line.name, reason: 'INSUFFICIENT_STOCK' },
          ]);
        }
      }

      return tx.order.create({
        data: {
          userId,
          total: quote.total,
          status: 'PENDING',
          paymentIntentId: paymentRef,
          items: {
            create: quote.lines.map((l) => ({
              menuItemId: l.menuItemId,
              quantity: l.quantity,
              unitPrice: l.unitPrice,
            })),
          },
        },
        include: ORDER_INCLUDE,
      });
    });

    const payload = serializeOrder(order);
    const timestamp = new Date().toISOString();

    await Promise.all([
      sendOrderUpdate(userId, {
        orderId: order.id,
        status: 'PENDING',
        message: `Your order #${order.id} has been placed successfully!`,
        timestamp,
      }),
      sendVendorOrderAlert({
        orderId: order.id,
        customerName: order.user.name,
        total: payload.total,
        itemCount: payload.items.length,
        items: payload.items.map((l) => ({ name: l.menuItem?.name, quantity: l.quantity, price: l.unitPrice })),
        message: `New order #${order.id} from ${order.user.name || 'a customer'}`,
        timestamp,
      }),
    ]);

    res.status(201).json({ success: true, order: payload });
  } catch (error) {
    handleError(res, error, 'Failed to place order');
  }
};

const getAllOrders = async (req, res) => {
  try {
    const { status, limit } = req.query || {};
    const take = Math.min(Math.max(parseInt(limit, 10) || 100, 1), 200);

    const where = req.user.role === 'VENDOR' ? {} : { userId: req.user.id };
    if (status && TRANSITIONS[status]) where.status = status;

    const orders = await prisma.order.findMany({
      where,
      include: ORDER_INCLUDE,
      orderBy: { createdAt: 'desc' },
      take,
    });

    res.json({ orders: orders.map(serializeOrder) });
  } catch (error) {
    handleError(res, error, 'Failed to fetch orders');
  }
};

const getOrderById = async (req, res) => {
  try {
    const order = await prisma.order.findUnique({ where: { id: req.params.id }, include: ORDER_INCLUDE });

    // Same 404 whether it doesn't exist or belongs to someone else, so order
    // ids can't be probed.
    if (!order || (req.user.role !== 'VENDOR' && order.userId !== req.user.id)) {
      return res.status(404).json({ error: 'Order not found' });
    }

    res.json({ order: serializeOrder(order) });
  } catch (error) {
    handleError(res, error, 'Failed to fetch order');
  }
};

// Moves an order to a new status atomically. Cancelling puts the stock back.
async function changeStatus(orderId, nextStatus, actor) {
  const updated = await prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({ where: { id: orderId }, include: { items: true } });

    if (!order || (actor.role !== 'VENDOR' && order.userId !== actor.id)) {
      throw new HttpError(404, 'Order not found');
    }
    if (order.status === nextStatus) {
      throw new HttpError(409, `Order is already ${nextStatus.toLowerCase()}`);
    }
    if (!TRANSITIONS[order.status].includes(nextStatus)) {
      throw new HttpError(409, `Cannot change an order from ${order.status} to ${nextStatus}`, {
        allowed: TRANSITIONS[order.status],
      });
    }
    if (actor.role !== 'VENDOR' && !(nextStatus === 'CANCELLED' && order.status === 'PENDING')) {
      throw new HttpError(403, 'You can only cancel an order before the kitchen starts preparing it');
    }

    // Guard against two staff members changing the same order at once.
    const result = await tx.order.updateMany({
      where: { id: orderId, status: order.status },
      data: { status: nextStatus },
    });
    if (result.count !== 1) {
      throw new HttpError(409, 'This order was just updated by someone else. Please refresh.');
    }

    if (nextStatus === 'CANCELLED') {
      for (const line of order.items) {
        await tx.menuItem.update({
          where: { id: line.menuItemId },
          data: { stock: { increment: line.quantity } },
        });
      }
    }

    return tx.order.findUnique({ where: { id: orderId }, include: ORDER_INCLUDE });
  });

  const byVendor = actor.role === 'VENDOR';
  await sendOrderUpdate(updated.userId, {
    orderId,
    status: nextStatus,
    message:
      nextStatus === 'CANCELLED' && byVendor
        ? `Your order #${orderId} was cancelled by the restaurant`
        : STATUS_MESSAGES[nextStatus](orderId),
    timestamp: new Date().toISOString(),
  });

  return serializeOrder(updated);
}

const updateOrderStatus = async (req, res) => {
  try {
    const order = await changeStatus(req.params.id, req.body.status, req.user);
    res.json({ success: true, order });
  } catch (error) {
    handleError(res, error, 'Failed to update order');
  }
};

// Orders are never hard-deleted (that destroyed sales history). "Deleting"
// an order cancels it.
const cancelOrder = async (req, res) => {
  try {
    const order = await changeStatus(req.params.id, 'CANCELLED', req.user);
    res.json({ success: true, order, message: 'Order cancelled' });
  } catch (error) {
    handleError(res, error, 'Failed to cancel order');
  }
};

module.exports = {
  TAX_RATE,
  TRANSITIONS,
  priceItems,
  createCheckout,
  confirmOrder,
  getAllOrders,
  getOrderById,
  updateOrderStatus,
  cancelOrder,
  // Backwards-compatible name for the DELETE route
  deleteOrder: cancelOrder,
};
