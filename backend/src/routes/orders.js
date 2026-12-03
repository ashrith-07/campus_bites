const express = require('express');
const { authenticateToken, checkVendorRole } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const {
  checkoutSchema,
  confirmOrderSchema,
  updateOrderStatusSchema,
  idParamSchema,
} = require('../validations/schemas');
const {
  createCheckout,
  confirmOrder,
  getAllOrders,
  getOrderById,
  updateOrderStatus,
  cancelOrder,
} = require('../controllers/orderController');

const router = express.Router();
const validId = validate(idParamSchema, 'params');

router.use(authenticateToken);

router.post('/checkout', validate(checkoutSchema), createCheckout);
router.post('/confirm', validate(confirmOrderSchema), confirmOrder);

router.get('/', getAllOrders);
router.get('/:id', validId, getOrderById);
router.put('/:id', validId, checkVendorRole, validate(updateOrderStatusSchema), updateOrderStatus);
router.post('/:id/cancel', validId, cancelOrder);
// Kept for older clients: DELETE now cancels instead of destroying history.
router.delete('/:id', validId, cancelOrder);

module.exports = router;
