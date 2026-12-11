import express from 'express';
import {
  getAllPosts, getMyPosts, getBookmarks, createPost, getPostById, updatePost,
  deletePost, likePost, bookmarkPost, commentOnPost, deleteComment,
} from '../controllers/postController.js';
import { protect, optionalAuth } from '../middlewares/authMiddleware.js';
import upload from '../middlewares/uploadMiddleware.js';
import { rateLimit } from '../middlewares/security.js';

const router = express.Router();
const writeLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 120 });
const fields = upload.fields([{ name: 'coverImage', maxCount: 1 }, { name: 'files', maxCount: 10 }]);

router.get('/', getAllPosts);
router.get('/mine', protect, getMyPosts);
router.get('/bookmarks', protect, getBookmarks);
router.post('/', protect, writeLimiter, fields, createPost);
router.get('/:id', optionalAuth, getPostById);
router.put('/:id', protect, writeLimiter, fields, updatePost);
router.patch('/:id', protect, writeLimiter, fields, updatePost);
router.delete('/:id', protect, deletePost);
router.put('/:id/like', protect, writeLimiter, likePost);
router.post('/:id/bookmark', protect, writeLimiter, bookmarkPost);
router.post('/:id/comment', protect, writeLimiter, commentOnPost);
router.delete('/:id/comment/:commentId', protect, deleteComment);

export default router;
