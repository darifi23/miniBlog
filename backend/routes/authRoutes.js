import express from 'express';
import { registerUser, loginUser, getMe, updateMe, listUsers, updateUserRole } from '../controllers/authController.js';
import { protect, requireAdmin } from '../middlewares/authMiddleware.js';
import { rateLimit } from '../middlewares/security.js';

const router = express.Router();
const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 30, message: 'Too many authentication attempts, please try again later' });

router.post('/register', authLimiter, registerUser);
router.post('/login', authLimiter, loginUser);
router.get('/me', protect, getMe);
router.patch('/me', protect, updateMe);
router.get('/users', protect, requireAdmin, listUsers);
router.patch('/users/:id/role', protect, requireAdmin, updateUserRole);

export default router;
