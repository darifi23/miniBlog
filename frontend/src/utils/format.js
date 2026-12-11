export const apiBase = () => (import.meta.env?.VITE_API_URL || '').replace(/\/$/, '').replace(/\/api$/, '');

// Absolute URLs (Cloudinary) must never be prefixed with the API origin — that
// was breaking every uploaded cover image. Only relative /uploads paths are.
export const resolveImageUrl = (url, base = apiBase()) => {
  if (!url) return null;
  if (/^(https?:)?\/\//i.test(url) || url.startsWith('data:') || url.startsWith('blob:')) return url;
  return `${base}${url.startsWith('/') ? '' : '/'}${url}`;
};

export const postPath = (post) => `/posts/${post?.slug || post?._id}`;

export const formatDate = (value) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
};

export const excerpt = (post, max = 160) => {
  const text = (post?.description || post?.content || '').replace(/\s+/g, ' ').trim();
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
};

export const slugPreview = (title = '') => title.normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
  .toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'your-story';
