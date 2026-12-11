import mongoose from 'mongoose';

const commentSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  text: { type: String, required: true, trim: true, maxlength: 1000 },
}, { timestamps: true });

const fileSchema = new mongoose.Schema({
  filename: { type: String, maxlength: 255 },
  url: String,
  fileType: String,
  size: Number,
}, { timestamps: true });

const postSchema = new mongoose.Schema({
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

  files: [fileSchema],
  comments: [commentSchema],
}, { timestamps: true });

postSchema.index({ status: 1, createdAt: -1 });
postSchema.index({ tags: 1, createdAt: -1 });
postSchema.index({ title: 'text', description: 'text', content: 'text', tags: 'text' });

export default mongoose.model('Post', postSchema);
