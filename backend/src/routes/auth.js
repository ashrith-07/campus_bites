const express = require('express');
const rateLimit = require('express-rate-limit');
const { signup, login } = require('../controllers/authController');
const { validate } = require('../middleware/validate');
const { signupSchema, loginSchema } = require('../validations/schemas');

const router = express.Router();

// Slows down password guessing: 20 attempts per 15 minutes per IP.
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === 'test',
  message: { error: 'Too many attempts. Please wait a few minutes and try again.' },
});

router.post('/signup', authLimiter, validate(signupSchema), signup);
router.post('/login', authLimiter, validate(loginSchema), login);

module.exports = router;
