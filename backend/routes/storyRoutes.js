import express from 'express';
import {
  createStory, getAllStories, getStoryById, getUserStories, updateStory, deleteStory, likeStory,
} from '../controllers/storyController.js';
import { protect, optionalAuth } from '../middlewares/authMiddleware.js';
import upload from '../middlewares/uploadMiddleware.js';
import { rateLimit } from '../middlewares/security.js';

const router = express.Router();
const writeLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 120 });
const fields = upload.fields([{ name: 'coverImage', maxCount: 1 }, { name: 'files', maxCount: 5 }]);

router.get('/user/stories', protect, getUserStories);
router.post('/', protect, writeLimiter, fields, createStory);
router.get('/', getAllStories);
router.get('/:id', optionalAuth, getStoryById);
router.put('/:id', protect, writeLimiter, fields, updateStory);
router.patch('/:id', protect, writeLimiter, fields, updateStory);
router.delete('/:id', protect, deleteStory);
router.post('/:id/like', protect, writeLimiter, likeStory);

export default router;
