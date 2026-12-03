const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const prisma = require('../utils/prisma');

// Compared against when the email does not exist, so a missing account and a
// wrong password take the same time (prevents account enumeration by timing).
let dummyHash;
const getDummyHash = async () => {
  dummyHash = dummyHash || (await bcrypt.hash('campus-bites-timing-guard', 10));
  return dummyHash;
};

const issueToken = (user) =>
  jwt.sign(
    { id: user.id, email: user.email, role: user.role, name: user.name },
    process.env.JWT_SECRET,
    { expiresIn: '7d' },
  );

const publicUser = (user) => ({ id: user.id, name: user.name, email: user.email, role: user.role });

const signup = async (req, res) => {
  try {
    const { name, email, password } = req.body;

    const existingUser = await prisma.user.findUnique({ where: { email } });
    if (existingUser) {
      return res.status(409).json({ error: 'An account with this email already exists' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await prisma.user.create({
      data: { name, email, passwordHash, role: 'CUSTOMER' },
    });

    res.status(201).json({ token: issueToken(user), user: publicUser(user) });
  } catch (error) {
    if (error.code === 'P2002') {
      return res.status(409).json({ error: 'An account with this email already exists' });
    }
    console.error('[Auth] Signup error:', error);
    res.status(500).json({ error: 'Failed to sign up' });
  }
};

const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    const user = await prisma.user.findUnique({ where: { email } });
    const isPasswordValid = await bcrypt.compare(password, user ? user.passwordHash : await getDummyHash());

    if (!user || !isPasswordValid) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    res.json({ token: issueToken(user), user: publicUser(user) });
  } catch (error) {
    console.error('[Auth] Login error:', error);
    res.status(500).json({ error: 'Failed to log in' });
  }
};

module.exports = { signup, login };
