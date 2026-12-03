const jwt = require('jsonwebtoken');

const readToken = (req) => {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  return scheme === 'Bearer' && token ? token : null;
};

const decode = (token) => {
  const decoded = jwt.verify(token, process.env.JWT_SECRET);
  return {
    id: Number(decoded.id ?? decoded.userId),
    email: decoded.email,
    role: decoded.role,
    name: decoded.name,
  };
};

const authenticateToken = (req, res, next) => {
  const token = readToken(req);
  if (!token) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  try {
    req.user = decode(token);
    if (!req.user.id) throw new Error('Token has no user id');
    next();
  } catch (error) {
    const expired = error.name === 'TokenExpiredError';
    return res.status(401).json({ error: expired ? 'Session expired. Please log in again.' : 'Invalid token' });
  }
};

// Attaches req.user when a valid token is present, but never rejects.
const optionalAuth = (req, res, next) => {
  const token = readToken(req);
  if (token) {
    try {
      req.user = decode(token);
    } catch {
      req.user = undefined;
    }
  }
  next();
};

const checkVendorRole = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  if (req.user.role !== 'VENDOR') {
    return res.status(403).json({ error: 'Forbidden. Access requires Vendor role' });
  }
  next();
};

module.exports = {
  authenticateToken,
  optionalAuth,
  checkVendorRole,
};
