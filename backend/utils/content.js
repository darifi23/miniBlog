export const slugify = (value = '') =>
  String(value).normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 90) || 'story';

export const escapeRegExp = (value = '') => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const cleanString = (value, max) => typeof value === 'string' ? value.trim().slice(0, max) : '';

export const normalizeTags = (input) => {
  let values = [];
  if (Array.isArray(input)) values = input.flatMap((v) => String(v).split(','));
  else if (typeof input === 'string') {
    const trimmed = input.trim();
    if (trimmed.startsWith('[')) { try { values = JSON.parse(trimmed); } catch { values = trimmed.split(','); } }
    else values = trimmed.split(',');
  }
  return [...new Set(values.map((t) => slugify(t)).filter((t) => t && t !== 'story'))].slice(0, 10);
};

export const readTimeFor = (content = '') => Math.max(1, Math.ceil(String(content).trim().split(/\s+/).filter(Boolean).length / 200));

export const parsePagination = (query = {}) => {
  const page = Math.max(1, Math.min(10000, parseInt(query.page, 10) || 1));
  const limit = Math.max(1, Math.min(50, parseInt(query.limit, 10) || 12));
  return { page, limit, skip: (page - 1) * limit };
};

export const isValidEmail = (email) => typeof email === 'string' && email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());

export const publicVisibility = (now = new Date()) => ({
  $or: [
    { status: 'published' },
    { status: { $exists: false } },
    { status: 'scheduled', scheduledAt: { $lte: now } },
  ],
});

export async function uniqueSlug(Model, title, excludeId) {
  const base = slugify(title);
  let slug = base;
  for (let i = 2; ; i += 1) {
    const found = await Model.findOne({ slug, ...(excludeId ? { _id: { $ne: excludeId } } : {}) }).select('_id').lean();
    if (!found) return slug;
    slug = `${base}-${i}`;
  }
}

export const validatePostInput = (body = {}, { partial = false } = {}) => {
  const errors = [];
  const title = cleanString(body.title, 160);
  const content = typeof body.content === 'string' ? body.content.trim() : '';
  if (!partial || body.title !== undefined) {
    if (title.length < 3) errors.push('Title must be at least 3 characters');
  }
  if (!partial || body.content !== undefined) {
    if (content.length < 20) errors.push('Content must be at least 20 characters');
    if (content.length > 100000) errors.push('Content is too long');
  }
  const status = body.status === undefined ? undefined : String(body.status);
  if (status !== undefined && !['draft', 'published', 'scheduled'].includes(status)) errors.push('Invalid status');
  let scheduledAt;
  if (status === 'scheduled') {
    scheduledAt = new Date(body.scheduledAt);
    if (Number.isNaN(scheduledAt.getTime())) errors.push('A valid scheduled date is required');
  }
  return { errors, title, content, status, scheduledAt };
};
