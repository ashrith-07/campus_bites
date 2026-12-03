const express = require('express');
const {
  getAllMenuItems,
  getMenuItemById,
  createMenuItem,
  updateMenuItem,
  deleteMenuItem,
} = require('../controllers/menuController');
const { authenticateToken, optionalAuth, checkVendorRole } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { menuItemCreateSchema, menuItemUpdateSchema } = require('../validations/schemas');

const router = express.Router();

router.get('/items', optionalAuth, getAllMenuItems);
router.get('/items/:id', optionalAuth, getMenuItemById);

router.post('/items', authenticateToken, checkVendorRole, validate(menuItemCreateSchema), createMenuItem);
router.put('/items/:id', authenticateToken, checkVendorRole, validate(menuItemUpdateSchema), updateMenuItem);
router.patch('/items/:id', authenticateToken, checkVendorRole, validate(menuItemUpdateSchema), updateMenuItem);
router.delete('/items/:id', authenticateToken, checkVendorRole, deleteMenuItem);

module.exports = router;
