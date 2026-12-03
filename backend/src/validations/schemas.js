const { z } = require('zod');

const ORDER_STATUSES = ['PENDING', 'PROCESSING', 'READY', 'COMPLETED', 'CANCELLED'];

const email = z.string().trim().toLowerCase().email('Invalid email address').max(191);

const signupSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
  email,
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
});

const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Password is required').max(128),
});

const imageUrl = z
  .union([z.string().trim().url('Invalid image URL').max(500), z.literal(''), z.null()])
  .optional()
  .transform((v) => (v ? v : null));

const menuItemFields = {
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
  description: z.string().trim().max(1000).optional().nullable(),
  price: z.coerce.number().positive('Price must be positive').max(9999),
  category: z.string().trim().min(1, 'Category is required').max(50),
  imageUrl,
  stock: z.coerce.number().int().min(0, 'Stock cannot be negative').max(100000),
  isAvailable: z.boolean(),
  popular: z.boolean(),
};

const menuItemCreateSchema = z.object({
  ...menuItemFields,
  stock: menuItemFields.stock.default(50),
  isAvailable: menuItemFields.isAvailable.default(true),
  popular: menuItemFields.popular.default(false),
});

// Updates are partial and carry NO defaults, so omitted fields stay untouched
// (previously every edit silently reset stock/availability).
const menuItemUpdateSchema = z
  .object(menuItemFields)
  .partial()
  .refine((data) => Object.keys(data).length > 0, 'Provide at least one field to update');

const orderItemsSchema = z
  .array(z.object({
    menuItemId: z.coerce.number().int().positive(),
    quantity: z.coerce.number().int().min(1, 'Quantity must be at least 1').max(20, 'Max 20 per item'),
  }))
  .min(1, 'At least one item is required')
  .max(50, 'Too many items in one order');

// totalAmount is optional and only used to detect that prices changed since
// the customer loaded the menu. The server always computes the real total.
const checkoutSchema = z.object({
  items: orderItemsSchema,
  totalAmount: z.coerce.number().nonnegative().optional(),
});

const confirmOrderSchema = checkoutSchema.extend({
  paymentId: z.string().max(100).optional(),
  orderId: z.string().max(100).optional(),
});

const updateOrderStatusSchema = z.object({
  status: z.enum(ORDER_STATUSES, { message: 'Invalid order status' }),
});

const storeStatusSchema = z.object({
  isOpen: z.boolean({ message: 'isOpen must be a boolean' }),
});

const profileSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
});

const idParamSchema = z.object({
  id: z.coerce.number().int().positive('Invalid id'),
});

module.exports = {
  ORDER_STATUSES,
  signupSchema,
  loginSchema,
  menuItemCreateSchema,
  menuItemUpdateSchema,
  // Backwards-compatible alias used by existing tests/imports
  menuItemSchema: menuItemCreateSchema,
  checkoutSchema,
  confirmOrderSchema,
  updateOrderStatusSchema,
  storeStatusSchema,
  profileSchema,
  idParamSchema,
};
