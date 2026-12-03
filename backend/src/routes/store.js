const express = require('express');
const { getStoreStatus, updateStoreStatus } = require('../controllers/storeController');
const { authenticateToken, checkVendorRole } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { storeStatusSchema } = require('../validations/schemas');

const router = express.Router();

router.get('/status', getStoreStatus);
router.post('/status', authenticateToken, checkVendorRole, validate(storeStatusSchema), updateStoreStatus);

module.exports = router;
