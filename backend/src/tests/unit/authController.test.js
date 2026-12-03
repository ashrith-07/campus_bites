/**
 * Unit Tests – authController.js
 * Mocks PrismaClient and bcryptjs so no real DB is needed.
 */

const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

// ── Mock Prisma ────────────────────────────────────────────────────────────────
jest.mock('@prisma/client', () => {
  const mUser = {
    findUnique: jest.fn(),
    create: jest.fn(),
  };
  return { PrismaClient: jest.fn(() => ({ user: mUser })) };
});

// ── Mock bcryptjs ──────────────────────────────────────────────────────────────
jest.mock('bcryptjs', () => ({
  hash: jest.fn(),
  compare: jest.fn(),
}));

// ── Pull in controller AFTER mocks are set up ──────────────────────────────────
const { signup, login } = require('../../controllers/authController');
const { PrismaClient } = require('@prisma/client');

// Helper: create minimal Express-style req/res mocks
const mockRes = () => {
  const res = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  return res;
};

process.env.JWT_SECRET = 'test-secret';

// ══════════════════════════════════════════════════════════════════════════════
describe('Auth Controller – signup', () => {
  let prisma;

  beforeEach(() => {
    prisma = new PrismaClient();
    jest.clearAllMocks();
  });

  // Input validation now happens in the validate() middleware before the
  // controller runs, so these check the schema directly.
  test('schema rejects a missing email', () => {
    const { signupSchema } = require('../../validations/schemas');
    expect(signupSchema.safeParse({ name: 'Al', password: 'password123' }).success).toBe(false);
  });

  test('schema rejects a short password and normalises email', () => {
    const { signupSchema } = require('../../validations/schemas');
    expect(signupSchema.safeParse({ name: 'Al', email: 'a@b.com', password: 'short' }).success).toBe(false);
    const ok = signupSchema.safeParse({ name: ' Al ', email: ' A@B.com ', password: 'password123' });
    expect(ok.success).toBe(true);
    expect(ok.data.email).toBe('a@b.com');
    expect(ok.data.name).toBe('Al');
  });

  test('returns 409 when user already exists', async () => {
    prisma.user.findUnique.mockResolvedValueOnce({ id: 1, email: 'dup@test.com' });

    const req = { body: { name: 'Dup', email: 'dup@test.com', password: 'pass' } };
    const res = mockRes();

    await signup(req, res);

    expect(res.status).toHaveBeenCalledWith(409);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ error: 'An account with this email already exists' }),
    );
  });

  test('creates user and returns token on success', async () => {
    prisma.user.findUnique.mockResolvedValueOnce(null);
    bcrypt.hash.mockResolvedValueOnce('hashed_password');
    prisma.user.create.mockResolvedValueOnce({
      id: 1,
      name: 'Alice',
      email: 'alice@test.com',
      role: 'CUSTOMER',
    });

    const req = { body: { name: 'Alice', email: 'alice@test.com', password: 'secret' } };
    const res = mockRes();

    await signup(req, res);

    expect(res.status).toHaveBeenCalledWith(201);
    const payload = res.json.mock.calls[0][0];
    expect(payload).toHaveProperty('token');
    expect(payload.user.email).toBe('alice@test.com');
  });

  test('returns 500 on unexpected Prisma error', async () => {
    prisma.user.findUnique.mockRejectedValueOnce(new Error('DB down'));

    const req = { body: { name: 'X', email: 'x@test.com', password: 'pass' } };
    const res = mockRes();

    await signup(req, res);

    expect(res.status).toHaveBeenCalledWith(500);
  });
});

// ══════════════════════════════════════════════════════════════════════════════
describe('Auth Controller – login', () => {
  let prisma;

  beforeEach(() => {
    prisma = new PrismaClient();
    jest.clearAllMocks();
  });

  test('schema rejects missing credentials', () => {
    const { loginSchema } = require('../../validations/schemas');
    expect(loginSchema.safeParse({}).success).toBe(false);
  });

  test('returns 401 when user not found', async () => {
    prisma.user.findUnique.mockResolvedValueOnce(null);

    const req = { body: { email: 'nobody@test.com', password: 'pass' } };
    const res = mockRes();

    await login(req, res);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ error: 'Invalid email or password' }),
    );
  });

  test('returns 401 when password is wrong', async () => {
    prisma.user.findUnique.mockResolvedValueOnce({
      id: 2,
      email: 'bob@test.com',
      passwordHash: 'hashed',
      role: 'CUSTOMER',
      name: 'Bob',
    });
    bcrypt.compare.mockResolvedValueOnce(false);

    const req = { body: { email: 'bob@test.com', password: 'wrong' } };
    const res = mockRes();

    await login(req, res);

    expect(res.status).toHaveBeenCalledWith(401);
  });

  test('returns token and user on successful login', async () => {
    prisma.user.findUnique.mockResolvedValueOnce({
      id: 3,
      email: 'carol@test.com',
      passwordHash: 'hashed',
      role: 'CUSTOMER',
      name: 'Carol',
    });
    bcrypt.compare.mockResolvedValueOnce(true);

    const req = { body: { email: 'carol@test.com', password: 'correct' } };
    const res = mockRes();

    await login(req, res);

    // status() should NOT have been called (defaults to 200)
    expect(res.status).not.toHaveBeenCalledWith(401);
    const payload = res.json.mock.calls[0][0];
    expect(payload).toHaveProperty('token');
    expect(payload.user.email).toBe('carol@test.com');

    // Verify JWT is valid
    const decoded = jwt.verify(payload.token, 'test-secret');
    expect(decoded.id).toBe(3);
    expect(decoded.role).toBe('CUSTOMER');
  });
});
