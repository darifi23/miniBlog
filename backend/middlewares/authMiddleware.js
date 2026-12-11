import jwt from 'jsonwebtoken';
import User from '../models/User.js';

const verify = (req) => {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ') || !process.env.JWT_SECRET) return null;
  return jwt.verify(header.slice(7), process.env.JWT_SECRET, { issuer: 'miniblog', audience: 'miniblog-web' });
};

export const protect = async (req, res, next) => {
  if (!(req.headers.authorization || '').startsWith('Bearer ')) {
    return res.status(401).json({ message: 'Not authorized, no token' });
  }
  if (!process.env.JWT_SECRET) return res.status(503).json({ message: 'Authentication is not configured' });
  try {
    const decoded = verify(req);
    req.user = await User.findById(decoded.id).select('-password');
    if (!req.user) return res.status(401).json({ message: 'Not authorized, user no longer exists' });
    return next();
  } catch {
    return res.status(401).json({ message: 'Not authorized, token failed' });
  }
};

// Attaches req.user when a valid token is present; never rejects. Lets owners
// preview their own drafts through the public detail endpoint.
export const optionalAuth = async (req, res, next) => {
  try {
    const decoded = verify(req);
    if (decoded) req.user = await User.findById(decoded.id).select('-password');
  } catch { req.user = null; }
  next();
};

export const requireAdmin = (req, res, next) =>
  (req.user?.role === 'admin' ? next() : res.status(403).json({ message: 'Admin access required' }));
