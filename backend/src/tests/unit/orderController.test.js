/**
 * Unit Tests – orderController.js
 *
 * Prisma and Pusher are mocked. $transaction runs its callback against the
 * same mock client, which is enough to check the business rules: server-side
 * pricing, stock checks, idempotency, status transitions and permissions.
 */

jest.mock('../../utils/prisma', () => {
  const client = {
    menuItem: { findMany: jest.fn(), updateMany: jest.fn(), update: jest.fn() },
    order: {
      create: jest.fn(),
      findMany: jest.fn(),
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      updateMany: jest.fn(),
    },
    storeSetting: { findUnique: jest.fn() },
  };
  client.$transaction = jest.fn((fn) => fn(client));
  return client;
});

jest.mock('../../utils/pusher', () => ({
  sendOrderUpdate: jest.fn().mockResolvedValue(true),
  sendVendorOrderAlert: jest.fn().mockResolvedValue(true),
}));

const prisma = require('../../utils/prisma');
const { sendOrderUpdate, sendVendorOrderAlert } = require('../../utils/pusher');
const {
  priceItems,
  createCheckout,
  confirmOrder,
  getAllOrders,
  getOrderById,
  updateOrderStatus,
  cancelOrder,
} = require('../../controllers/orderController');

const mockRes = () => {
  const res = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  return res;
};

const CUSTOMER = { id: 1, role: 'CUSTOMER', name: 'Alice', email: 'alice@test.com' };
const OTHER_CUSTOMER = { id: 2, role: 'CUSTOMER', name: 'Bob', email: 'bob@test.com' };
const VENDOR = { id: 99, role: 'VENDOR', name: 'Vendor', email: 'v@test.com' };

const SAMOSA = { id: 5, name: 'Samosa', price: '15.00', stock: 10, isAvailable: true };
const CHAI = { id: 6, name: 'Chai', price: '20.00', stock: 2, isAvailable: true };

const orderRecord = (overrides = {}) => ({
  id: 10,
  userId: 1,
  total: '52.50',
  status: 'PENDING',
  items: [{ id: 1, menuItemId: 5, quantity: 2, unitPrice: '15.00', menuItem: SAMOSA }],
  user: { id: 1, name: 'Alice', email: 'alice@test.com' },
  ...overrides,
});

beforeEach(() => {
  jest.clearAllMocks();
  prisma.storeSetting.findUnique.mockResolvedValue(null); // store open
  prisma.menuItem.findMany.mockResolvedValue([SAMOSA, CHAI]);
  prisma.menuItem.updateMany.mockResolvedValue({ count: 1 });
  prisma.order.findFirst.mockResolvedValue(null);
  prisma.order.updateMany.mockResolvedValue({ count: 1 });
});

// ══════════════════════════════════════════════════════════════════════════════
describe('priceItems (server-side pricing)', () => {
  test('uses database prices, merges duplicate lines and adds 5% GST', async () => {
    const quote = await priceItems(prisma, [
      { menuItemId: 5, quantity: 1 },
      { menuItemId: 5, quantity: 1 },
      { menuItemId: 6, quantity: 1 },
    ]);
    expect(quote.lines).toEqual([
      expect.objectContaining({ menuItemId: 5, quantity: 2, unitPrice: 15, lineTotal: 30 }),
      expect.objectContaining({ menuItemId: 6, quantity: 1, unitPrice: 20, lineTotal: 20 }),
    ]);
    expect(quote).toEqual(expect.objectContaining({ subtotal: 50, tax: 2.5, total: 52.5 }));
  });

  test('rejects unavailable and out-of-stock items with details', async () => {
    prisma.menuItem.findMany.mockResolvedValueOnce([{ ...SAMOSA, isAvailable: false }, CHAI]);
    await expect(
      priceItems(prisma, [{ menuItemId: 5, quantity: 1 }, { menuItemId: 6, quantity: 3 }, { menuItemId: 7, quantity: 1 }]),
    ).rejects.toMatchObject({
      status: 409,
      details: [
        expect.objectContaining({ menuItemId: 5, reason: 'UNAVAILABLE' }),
        expect.objectContaining({ menuItemId: 6, reason: 'INSUFFICIENT_STOCK', available: 2 }),
        expect.objectContaining({ menuItemId: 7, reason: 'UNAVAILABLE' }),
      ],
    });
  });
});

// ══════════════════════════════════════════════════════════════════════════════
describe('createCheckout', () => {
  test('returns a quote computed by the server', async () => {
    const req = { user: CUSTOMER, body: { items: [{ menuItemId: 5, quantity: 2 }] } };
    const res = mockRes();
    await createCheckout(req, res);
    const payload = res.json.mock.calls[0][0];
    expect(payload.success).toBe(true);
    expect(payload.orderId).toMatch(/^order_/);
    expect(payload.quote.total).toBe(31.5);
    expect(payload.amount).toBe(3150);
  });

  test('returns 409 PRICE_CHANGED when the client total does not match', async () => {
    const req = { user: CUSTOMER, body: { items: [{ menuItemId: 5, quantity: 2 }], totalAmount: 1 } };
    const res = mockRes();
    await createCheckout(req, res);
    expect(res.status).toHaveBeenCalledWith(409);
    expect(res.json.mock.calls[0][0].details.code).toBe('PRICE_CHANGED');
  });

  test('returns 409 when the store is closed', async () => {
    prisma.storeSetting.findUnique.mockResolvedValueOnce({ key: 'isOpen', value: 'false' });
    const req = { user: CUSTOMER, body: { items: [{ menuItemId: 5, quantity: 1 }] } };
    const res = mockRes();
    await createCheckout(req, res);
    expect(res.status).toHaveBeenCalledWith(409);
  });
});

// ══════════════════════════════════════════════════════════════════════════════
describe('confirmOrder', () => {
  test('creates the order at server prices, decrements stock and notifies', async () => {
    prisma.order.create.mockResolvedValueOnce(orderRecord());
    const req = { user: CUSTOMER, body: { items: [{ menuItemId: 5, quantity: 2 }], totalAmount: 31.5, paymentId: 'pay_1' } };
    const res = mockRes();

    await confirmOrder(req, res);

    expect(prisma.menuItem.updateMany).toHaveBeenCalledWith({
      where: { id: 5, isAvailable: true, stock: { gte: 2 } },
      data: { stock: { decrement: 2 } },
    });
    const created = prisma.order.create.mock.calls[0][0].data;
    expect(created.total).toBe(31.5);
    expect(created.items.create).toEqual([{ menuItemId: 5, quantity: 2, unitPrice: 15 }]);
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json.mock.calls[0][0].order.total).toBe(52.5);
    expect(sendOrderUpdate).toHaveBeenCalledWith(1, expect.objectContaining({ status: 'PENDING' }));
    expect(sendVendorOrderAlert).toHaveBeenCalled();
  });

  test('ignores a tampered client price and rejects with 409', async () => {
    const req = { user: CUSTOMER, body: { items: [{ menuItemId: 5, quantity: 2 }], totalAmount: 0.01 } };
    const res = mockRes();
    await confirmOrder(req, res);
    expect(res.status).toHaveBeenCalledWith(409);
    expect(prisma.order.create).not.toHaveBeenCalled();
  });

  test('returns 409 when stock runs out between check and decrement (race)', async () => {
    prisma.menuItem.updateMany.mockResolvedValueOnce({ count: 0 });
    const req = { user: CUSTOMER, body: { items: [{ menuItemId: 5, quantity: 1 }] } };
    const res = mockRes();
    await confirmOrder(req, res);
    expect(res.status).toHaveBeenCalledWith(409);
    expect(prisma.order.create).not.toHaveBeenCalled();
  });

  test('is idempotent: the same payment returns the existing order', async () => {
    prisma.order.findFirst.mockResolvedValueOnce(orderRecord());
    const req = { user: CUSTOMER, body: { items: [{ menuItemId: 5, quantity: 2 }], paymentId: 'pay_1' } };
    const res = mockRes();
    await confirmOrder(req, res);
    expect(prisma.order.create).not.toHaveBeenCalled();
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ duplicate: true }));
  });
});

// ══════════════════════════════════════════════════════════════════════════════
describe('getAllOrders / getOrderById', () => {
  test('customer sees only their own orders', async () => {
    prisma.order.findMany.mockResolvedValueOnce([orderRecord()]);
    const res = mockRes();
    await getAllOrders({ user: CUSTOMER, query: {} }, res);
    expect(prisma.order.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { userId: 1 } }));
    expect(res.json.mock.calls[0][0].orders[0]).toEqual(
      expect.objectContaining({ total: 52.5, subtotal: 30, tax: 22.5 }),
    );
  });

  test('vendor sees all orders and can filter by status', async () => {
    prisma.order.findMany.mockResolvedValueOnce([]);
    await getAllOrders({ user: VENDOR, query: { status: 'READY' } }, mockRes());
    expect(prisma.order.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { status: 'READY' } }));
  });

  test("returns 404 (not 403) for another customer's order", async () => {
    prisma.order.findUnique.mockResolvedValueOnce(orderRecord());
    const res = mockRes();
    await getOrderById({ user: OTHER_CUSTOMER, params: { id: 10 } }, res);
    expect(res.status).toHaveBeenCalledWith(404);
  });
});

// ══════════════════════════════════════════════════════════════════════════════
describe('updateOrderStatus / cancelOrder', () => {
  test('vendor can move PENDING -> PROCESSING', async () => {
    prisma.order.findUnique
      .mockResolvedValueOnce(orderRecord())
      .mockResolvedValueOnce(orderRecord({ status: 'PROCESSING' }));
    const res = mockRes();
    await updateOrderStatus({ user: VENDOR, params: { id: 10 }, body: { status: 'PROCESSING' } }, res);
    expect(prisma.order.updateMany).toHaveBeenCalledWith({
      where: { id: 10, status: 'PENDING' },
      data: { status: 'PROCESSING' },
    });
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ success: true }));
  });

  test('rejects skipping steps (PENDING -> COMPLETED)', async () => {
    prisma.order.findUnique.mockResolvedValueOnce(orderRecord());
    const res = mockRes();
    await updateOrderStatus({ user: VENDOR, params: { id: 10 }, body: { status: 'COMPLETED' } }, res);
    expect(res.status).toHaveBeenCalledWith(409);
  });

  test('returns 404 when the order does not exist', async () => {
    prisma.order.findUnique.mockResolvedValueOnce(null);
    const res = mockRes();
    await updateOrderStatus({ user: VENDOR, params: { id: 404 }, body: { status: 'PROCESSING' } }, res);
    expect(res.status).toHaveBeenCalledWith(404);
  });

  test('cancelling restores stock', async () => {
    prisma.order.findUnique
      .mockResolvedValueOnce(orderRecord())
      .mockResolvedValueOnce(orderRecord({ status: 'CANCELLED' }));
    const res = mockRes();
    await cancelOrder({ user: CUSTOMER, params: { id: 10 } }, res);
    expect(prisma.menuItem.update).toHaveBeenCalledWith({ where: { id: 5 }, data: { stock: { increment: 2 } } });
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ success: true }));
  });

  test('customer cannot cancel once the kitchen started preparing', async () => {
    prisma.order.findUnique.mockResolvedValueOnce(orderRecord({ status: 'PROCESSING' }));
    const res = mockRes();
    await cancelOrder({ user: CUSTOMER, params: { id: 10 } }, res);
    expect(res.status).toHaveBeenCalledWith(403);
    expect(prisma.menuItem.update).not.toHaveBeenCalled();
  });

  test('returns 409 when another request changed the order first', async () => {
    prisma.order.findUnique.mockResolvedValueOnce(orderRecord());
    prisma.order.updateMany.mockResolvedValueOnce({ count: 0 });
    const res = mockRes();
    await updateOrderStatus({ user: VENDOR, params: { id: 10 }, body: { status: 'PROCESSING' } }, res);
    expect(res.status).toHaveBeenCalledWith(409);
  });
});
