// Prisma returns DECIMAL columns as Decimal objects, which JSON-encode as
// strings ("199.00"). The API returns plain numbers instead.
const toNumber = (value) => (value === null || value === undefined ? value : Number(value));
const round2 = (n) => Math.round(n * 100) / 100;

const serializeMenuItem = (item) =>
  item && {
    ...item,
    price: toNumber(item.price),
    soldOut: item.stock <= 0,
  };

const serializeOrder = (order) => {
  if (!order) return order;
  const items = (order.items || []).map((line) => {
    // Older orders were stored without a price snapshot; fall back to the
    // current menu price for those.
    const unitPrice = toNumber(line.unitPrice ?? line.menuItem?.price ?? 0);
    return {
      ...line,
      unitPrice,
      lineTotal: round2(unitPrice * line.quantity),
      menuItem: line.menuItem ? serializeMenuItem(line.menuItem) : line.menuItem,
    };
  });
  const total = toNumber(order.total);
  const subtotal = round2(items.reduce((sum, line) => sum + line.lineTotal, 0));
  return {
    ...order,
    total,
    subtotal,
    tax: round2(Math.max(0, total - subtotal)),
    items,
  };
};

module.exports = { toNumber, round2, serializeMenuItem, serializeOrder };
