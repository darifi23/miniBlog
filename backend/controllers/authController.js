import User from '../models/User.js';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { isValidEmail, cleanString } from '../utils/content.js';

const generateToken = (id) => jwt.sign({ id }, process.env.JWT_SECRET, {
  expiresIn: process.env.JWT_EXPIRES_IN || '7d', issuer: 'miniblog', audience: 'miniblog-web',
});
const publicUser = (user) => ({ _id: user._id, username: user.username, email: user.email, role: user.role || 'user' });
// Compared against when the account does not exist, so login timing does not reveal registered emails.
const DUMMY_HASH = '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy';

export const registerUser = async (req, res, next) => {
  try {
    const username = cleanString(req.body?.username, 30).toLowerCase();
    const email = cleanString(req.body?.email, 254).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!username || !email || !password) return res.status(400).json({ message: 'Please add all fields' });
    if (!/^[a-z0-9_.-]{3,30}$/.test(username)) return res.status(400).json({ message: 'Username must be 3-30 characters: letters, numbers, dot, dash or underscore' });
    if (!isValidEmail(email)) return res.status(400).json({ message: 'Please provide a valid email address' });
    if (password.length < 8) return res.status(400).json({ message: 'Password must be at least 8 characters' });
    if (password.length > 128) return res.status(400).json({ message: 'Password is too long' });
    if (!process.env.JWT_SECRET) return res.status(503).json({ message: 'Authentication is not configured' });
    const exists = await User.findOne({ $or: [{ email }, { username }] }).select('email username').lean();
    if (exists) return res.status(409).json({ message: exists.email === email ? 'Email already registered' : 'Username already taken' });
    const user = await User.create({ username, email, password: await bcrypt.hash(password, 12) });
    return res.status(201).json({ ...publicUser(user), token: generateToken(user._id) });
  } catch (error) { return next(error); }
};

export const loginUser = async (req, res, next) => {
  try {
    const email = cleanString(req.body?.email, 254).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!email || !password) return res.status(400).json({ message: 'Please provide email and password' });
    if (!process.env.JWT_SECRET) return res.status(503).json({ message: 'Authentication is not configured' });
    const user = await User.findOne({ email });
    const ok = await bcrypt.compare(password, user?.password || DUMMY_HASH);
    if (!user || !ok) return res.status(401).json({ message: 'Invalid email or password' });
    return res.json({ ...publicUser(user), token: generateToken(user._id) });
  } catch (error) { return next(error); }
};

export const getMe = async (req, res) => res.json(publicUser(req.user));

export const updateMe = async (req, res, next) => {
  try {
    const username = cleanString(req.body?.username, 30).toLowerCase();
    if (!/^[a-z0-9_.-]{3,30}$/.test(username)) return res.status(400).json({ message: 'Invalid username' });
    const clash = await User.findOne({ username, _id: { $ne: req.user._id } }).select('_id').lean();
    if (clash) return res.status(409).json({ message: 'Username already taken' });
    req.user.username = username;
    await req.user.save();
    return res.json(publicUser(req.user));
  } catch (error) { return next(error); }
};

export const listUsers = async (req, res, next) => {
  try {
    const users = await User.find().select('-password -bookmarks').sort({ createdAt: -1 }).limit(200).lean();
    return res.json(users);
  } catch (error) { return next(error); }
};

export const updateUserRole = async (req, res, next) => {
  try {
    const { role } = req.body || {};
    if (!['user', 'admin'].includes(role)) return res.status(400).json({ message: 'Invalid role' });
    if (String(req.params.id) === String(req.user._id)) return res.status(400).json({ message: 'You cannot change your own role' });
    const user = await User.findByIdAndUpdate(req.params.id, { role }, { new: true, runValidators: true }).select('-password -bookmarks');
    if (!user) return res.status(404).json({ message: 'User not found' });
    return res.json(user);
  } catch (error) { return next(error); }
};
