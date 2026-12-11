import mongoose from 'mongoose';
import Post from '../models/Post.js';
import User from '../models/User.js';
import { uploadBuffer } from '../utils/uploads.js';
import {
  cleanString, normalizeTags, readTimeFor, parsePagination, escapeRegExp,
  publicVisibility, uniqueSlug, validatePostInput, slugify,
} from '../utils/content.js';

const isOwnerOrAdmin = (post, user) => user && (String(post.author?._id || post.author) === String(user._id) || user.role === 'admin');
const isPublic = (post) => !post.status || post.status === 'published'
  || (post.status === 'scheduled' && post.scheduledAt && new Date(post.scheduledAt) <= new Date());

async function findPost(idOrSlug) {
  if (mongoose.isValidObjectId(idOrSlug)) {
    const byId = await Post.findById(idOrSlug);
    if (byId) return byId;
  }
  return Post.findOne({ slug: slugify(idOrSlug) });
}

function buildData(body, existing = {}) {
  const { title, content, status, scheduledAt } = validatePostInput(body, { partial: Boolean(existing._id) });
  const data = {};
  if (body.title !== undefined || !existing._id) data.title = title;
  if (body.content !== undefined || !existing._id) { data.content = content; data.readTime = readTimeFor(content); }
  if (body.description !== undefined || !existing._id) data.description = cleanString(body.description, 300);
  if (body.category !== undefined || !existing._id) data.category = cleanString(body.category, 60) || 'General';
  if (body.tags !== undefined || !existing._id) data.tags = normalizeTags(body.tags);
  if (body.seoTitle !== undefined) data.seoTitle = cleanString(body.seoTitle, 70);
  if (body.seoDescription !== undefined) data.seoDescription = cleanString(body.seoDescription, 170);
  const nextStatus = status || existing.status || 'published';
  data.status = nextStatus;
  data.scheduledAt = nextStatus === 'scheduled' ? (scheduledAt || existing.scheduledAt || null) : null;
  if (nextStatus === 'published' && !existing.publishedAt) data.publishedAt = new Date();
  return data;
}

async function applyUploads(req, data) {
  if (req.files?.coverImage?.[0]) {
    const result = await uploadBuffer(req.files.coverImage[0], 'miniBlog/cover');
    data.coverImage = result.secure_url;
  }
  if (req.files?.files?.length) {
    data.files = [];
    for (const file of req.files.files) {
      const result = await uploadBuffer(file, 'miniBlog/files');
      data.files.push({ filename: file.originalname.slice(0, 255), url: result.secure_url, fileType: file.mimetype, size: file.size });
    }
  }
}

export const getAllPosts = async (req, res, next) => {
  try {
    const { page, limit, skip } = parsePagination(req.query);
    const filter = { ...publicVisibility() };
    if (req.query.tag) filter.tags = slugify(req.query.tag);
    if (req.query.category) filter.category = new RegExp(`^${escapeRegExp(cleanString(req.query.category, 60))}$`, 'i');
    if (req.query.author && mongoose.isValidObjectId(req.query.author)) filter.author = req.query.author;
    if (req.query.q) {
      const rx = new RegExp(escapeRegExp(cleanString(req.query.q, 100)), 'i');
      filter.$and = [{ $or: [{ title: rx }, { description: rx }, { content: rx }, { tags: rx }, { category: rx }] }];
    }
    const sort = req.query.sort === 'oldest' ? { createdAt: 1 }
      : req.query.sort === 'popular' ? { views: -1, createdAt: -1 } : { createdAt: -1 };
    const [posts, total] = await Promise.all([
      Post.find(filter).select('-comments').populate('author', 'username').sort(sort).skip(skip).limit(limit).lean(),
      Post.countDocuments(filter),
    ]);
    res.set({ 'X-Total-Count': String(total), 'X-Page': String(page), 'X-Per-Page': String(limit) });
    return res.json(posts);
  } catch (error) { return next(error); }
};

export const getMyPosts = async (req, res, next) => {
  try {
    const posts = await Post.find({ author: req.user._id }).populate('author', 'username').sort({ createdAt: -1 }).lean();
    return res.json(posts);
  } catch (error) { return next(error); }
};

export const getBookmarks = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id).select('bookmarks').lean();
    const posts = await Post.find({ _id: { $in: user.bookmarks || [] }, ...publicVisibility() })
      .select('-comments').populate('author', 'username').sort({ createdAt: -1 }).lean();
    return res.json(posts);
  } catch (error) { return next(error); }
};

export const createPost = async (req, res, next) => {
  try {
    const { errors } = validatePostInput(req.body || {});
    if (errors.length) return res.status(400).json({ message: errors.join('. ') });
    const data = buildData(req.body || {});
    data.author = req.user._id;
    data.slug = await uniqueSlug(Post, data.title);
    await applyUploads(req, data); // throws 503 if Cloudinary is not configured — never silently drops files
    const post = await Post.create(data);
    return res.status(201).json(await Post.findById(post._id).populate('author', 'username'));
  } catch (error) { return next(error); }
};

export const getPostById = async (req, res, next) => {
  try {
    const post = await findPost(req.params.id);
    if (!post || (!isPublic(post) && !isOwnerOrAdmin(post, req.user))) {
      return res.status(404).json({ message: 'Post not found' });
    }
    if (isPublic(post)) await Post.updateOne({ _id: post._id }, { $inc: { views: 1 } });
    const fresh = await Post.findById(post._id).populate('author', 'username').populate('comments.user', 'username');
    return res.json(fresh);
  } catch (error) { return next(error); }
};

export const updatePost = async (req, res, next) => {
  try {
    const post = await findPost(req.params.id);
    if (!post) return res.status(404).json({ message: 'Post not found' });
    if (!isOwnerOrAdmin(post, req.user)) return res.status(403).json({ message: 'User not authorized' });
    const { errors } = validatePostInput(req.body || {}, { partial: true });
    if (errors.length) return res.status(400).json({ message: errors.join('. ') });
    // Allowlist only — author/likes/views/comments can never be mass-assigned.
    const data = buildData(req.body || {}, post);
    if (data.title && data.title !== post.title) data.slug = await uniqueSlug(Post, data.title, post._id);
    await applyUploads(req, data);
    Object.assign(post, data);
    await post.save();
    return res.json(await Post.findById(post._id).populate('author', 'username').populate('comments.user', 'username'));
  } catch (error) { return next(error); }
};

export const deletePost = async (req, res, next) => {
  try {
    const post = await findPost(req.params.id);
    if (!post) return res.status(404).json({ message: 'Post not found' });
    if (!isOwnerOrAdmin(post, req.user)) return res.status(403).json({ message: 'User not authorized' });
    await post.deleteOne();
    await User.updateMany({ bookmarks: post._id }, { $pull: { bookmarks: post._id } });
    return res.json({ id: String(post._id), message: 'Post deleted' });
  } catch (error) { return next(error); }
};

export const likePost = async (req, res, next) => {
  try {
    const post = await findPost(req.params.id);
    if (!post || !isPublic(post)) return res.status(404).json({ message: 'Post not found' });
    const liked = post.likes.some((id) => String(id) === String(req.user._id));
    const updated = await Post.findByIdAndUpdate(post._id,
      liked ? { $pull: { likes: req.user._id } } : { $addToSet: { likes: req.user._id } },
      { new: true }).select('likes');
    return res.json(updated.likes);
  } catch (error) { return next(error); }
};

export const bookmarkPost = async (req, res, next) => {
  try {
    const post = await findPost(req.params.id);
    if (!post || !isPublic(post)) return res.status(404).json({ message: 'Post not found' });
    const user = await User.findById(req.user._id).select('bookmarks');
    const saved = user.bookmarks.some((id) => String(id) === String(post._id));
    await User.updateOne({ _id: user._id }, saved ? { $pull: { bookmarks: post._id } } : { $addToSet: { bookmarks: post._id } });
    return res.json({ bookmarked: !saved, postId: String(post._id) });
  } catch (error) { return next(error); }
};

export const commentOnPost = async (req, res, next) => {
  try {
    const text = cleanString(req.body?.text, 1000);
    if (!text) return res.status(400).json({ message: 'Comment text is required' });
    const post = await findPost(req.params.id);
    if (!post || !isPublic(post)) return res.status(404).json({ message: 'Post not found' });
    post.comments.unshift({ text, user: req.user._id });
    await post.save();
    const updated = await Post.findById(post._id).populate('comments.user', 'username');
    return res.status(201).json(updated.comments);
  } catch (error) { return next(error); }
};

export const deleteComment = async (req, res, next) => {
  try {
    const post = await findPost(req.params.id);
    if (!post) return res.status(404).json({ message: 'Post not found' });
    const comment = post.comments.id(req.params.commentId);
    if (!comment) return res.status(404).json({ message: 'Comment not found' });
    const allowed = String(comment.user) === String(req.user._id) || isOwnerOrAdmin(post, req.user);
    if (!allowed) return res.status(403).json({ message: 'User not authorized' });
    comment.deleteOne();
    await post.save();
    const updated = await Post.findById(post._id).populate('comments.user', 'username');
    return res.json(updated.comments);
  } catch (error) { return next(error); }
};
