import mongoose from 'mongoose';

const storySchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, maxlength: 160 },
  slug: { type: String, unique: true, sparse: true, lowercase: true, trim: true, maxlength: 100 },
  content: { type: String, required: true, maxlength: 100000 },
  description: { type: String, default: '', trim: true, maxlength: 300 },
  category: { type: String, default: 'General', trim: true, maxlength: 60 },
  author: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  coverImage: { type: String, default: null },
  tags: [{ type: String, lowercase: true, trim: true, maxlength: 40 }],
  likes: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  readTime: { type: Number, default: 1, min: 1 },
  views: { type: Number, default: 0, min: 0 },
  status: { type: String, enum: ['draft', 'published', 'scheduled'], default: 'published', index: true },
  scheduledAt: { type: Date, default: null },
  publishedAt: { type: Date, default: null },
  seoTitle: { type: String, default: '', trim: true, maxlength: 70 },
  seoDescription: { type: String, default: '', trim: true, maxlength: 170 },

  // Legacy field kept for backward compatibility with existing data/API clients.
  published: { type: Boolean, default: true },
}, { timestamps: true });

storySchema.index({ status: 1, createdAt: -1 });
storySchema.index({ title: 'text', description: 'text', content: 'text', tags: 'text' });

export default mongoose.model('Story', storySchema);
