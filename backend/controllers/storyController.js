import mongoose from 'mongoose';
import Story from '../models/Story.js';
import { uploadBuffer } from '../utils/uploads.js';
import {
  cleanString, normalizeTags, readTimeFor, parsePagination, escapeRegExp,
  publicVisibility, uniqueSlug, validatePostInput, slugify,
} from '../utils/content.js';

const isOwnerOrAdmin = (s, user) => user && (String(s.author?._id || s.author) === String(user._id) || user.role === 'admin');
const isPublic = (s) => s.published !== false && (!s.status || s.status === 'published'
  || (s.status === 'scheduled' && s.scheduledAt && new Date(s.scheduledAt) <= new Date()));

async function findStory(idOrSlug) {
  if (mongoose.isValidObjectId(idOrSlug)) {
    const byId = await Story.findById(idOrSlug);
    if (byId) return byId;
  }
  return Story.findOne({ slug: slugify(idOrSlug) });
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
  // Legacy `published` boolean still accepted and mapped onto status.
  let nextStatus = status || existing.status || 'published';
  if (body.published !== undefined && status === undefined) {
    nextStatus = (body.published === true || body.published === 'true') ? 'published' : 'draft';
  }
  data.status = nextStatus;
  data.published = nextStatus !== 'draft';
  data.scheduledAt = nextStatus === 'scheduled' ? (scheduledAt || existing.scheduledAt || null) : null;
  if (nextStatus === 'published' && !existing.publishedAt) data.publishedAt = new Date();
  return data;
}

async function applyCover(req, data) {
  if (req.files?.coverImage?.[0]) {
    // Memory storage has no .filename — upload to Cloudinary like posts do,
    // and fail loudly (503) when it is not configured instead of saving /uploads/undefined.
    const result = await uploadBuffer(req.files.coverImage[0], 'miniBlog/stories');
    data.coverImage = result.secure_url;
  }
}

export const createStory = async (req, res, next) => {
  try {
    const { errors } = validatePostInput(req.body || {});
    if (errors.length) return res.status(400).json({ message: errors.join('. ') });
    const data = buildData(req.body || {});
    data.author = req.user._id;
    data.slug = await uniqueSlug(Story, data.title);
    await applyCover(req, data);
    const story = await Story.create(data);
    return res.status(201).json(await Story.findById(story._id).populate('author', 'username'));
  } catch (error) { return next(error); }
};

export const getAllStories = async (req, res, next) => {
  try {
    const { page, limit, skip } = parsePagination(req.query);
    const filter = { ...publicVisibility(), published: { $ne: false } };
    if (req.query.tag) filter.tags = slugify(req.query.tag);
    if (req.query.q) {
      const rx = new RegExp(escapeRegExp(cleanString(req.query.q, 100)), 'i');
      filter.$and = [{ $or: [{ title: rx }, { description: rx }, { content: rx }, { tags: rx }] }];
    }
    const [stories, total] = await Promise.all([
      Story.find(filter).populate('author', 'username').sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      Story.countDocuments(filter),
    ]);
    res.set({ 'X-Total-Count': String(total), 'X-Page': String(page), 'X-Per-Page': String(limit) });
    return res.json(stories);
  } catch (error) { return next(error); }
};

export const getStoryById = async (req, res, next) => {
  try {
    const story = await findStory(req.params.id);
    if (!story || (!isPublic(story) && !isOwnerOrAdmin(story, req.user))) {
      return res.status(404).json({ message: 'Story not found' });
    }
    if (isPublic(story)) await Story.updateOne({ _id: story._id }, { $inc: { views: 1 } });
    return res.json(await Story.findById(story._id).populate('author', 'username').populate('likes', 'username'));
  } catch (error) { return next(error); }
};

export const getUserStories = async (req, res, next) => {
  try {
    return res.json(await Story.find({ author: req.user._id }).sort({ createdAt: -1 }).lean());
  } catch (error) { return next(error); }
};

export const updateStory = async (req, res, next) => {
  try {
    const story = await findStory(req.params.id);
    if (!story) return res.status(404).json({ message: 'Story not found' });
    if (!isOwnerOrAdmin(story, req.user)) return res.status(403).json({ message: 'Not authorized to update this story' });
    const { errors } = validatePostInput(req.body || {}, { partial: true });
    if (errors.length) return res.status(400).json({ message: errors.join('. ') });
    const data = buildData(req.body || {}, story);
    if (data.title && data.title !== story.title) data.slug = await uniqueSlug(Story, data.title, story._id);
    await applyCover(req, data);
    Object.assign(story, data);
    await story.save();
    return res.json(await Story.findById(story._id).populate('author', 'username'));
  } catch (error) { return next(error); }
};

export const deleteStory = async (req, res, next) => {
  try {
    const story = await findStory(req.params.id);
    if (!story) return res.status(404).json({ message: 'Story not found' });
    if (!isOwnerOrAdmin(story, req.user)) return res.status(403).json({ message: 'Not authorized to delete this story' });
    await story.deleteOne();
    return res.json({ message: 'Story deleted successfully', id: String(story._id) });
  } catch (error) { return next(error); }
};

export const likeStory = async (req, res, next) => {
  try {
    const story = await findStory(req.params.id);
    if (!story || !isPublic(story)) return res.status(404).json({ message: 'Story not found' });
    const liked = story.likes.some((id) => String(id) === String(req.user._id));
    const updated = await Story.findByIdAndUpdate(story._id,
      liked ? { $pull: { likes: req.user._id } } : { $addToSet: { likes: req.user._id } },
      { new: true }).populate('author', 'username').populate('likes', 'username');
    return res.json(updated);
  } catch (error) { return next(error); }
};
