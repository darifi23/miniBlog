import express from 'express';
import mongoose from 'mongoose';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import authRoutes from './routes/authRoutes.js';
import postRoutes from './routes/postRoutes.js';
import storyRoutes from './routes/storyRoutes.js';
import { subscribe } from './controllers/newsletterController.js';
import Post from './models/Post.js';
import { securityHeaders, rateLimit } from './middlewares/security.js';
import { publicVisibility } from './utils/content.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
app.disable('x-powered-by');
// Vercel terminates TLS at its edge and forwards the original protocol/IP;
// trusting one proxy hop there keeps req.protocol https (correct sitemap/
// robots URLs) and rate-limit client IPs accurate.
if (process.env.TRUST_PROXY === 'true' || process.env.VERCEL) app.set('trust proxy', 1);

let mongoConnection = null;
export async function connectMongo() {
  if (mongoose.connection.readyState === 1) return;
  if (!process.env.MONGO_URI) throw new Error('MONGO_URI is not configured');
  if (!mongoConnection) {
    mongoConnection = mongoose.connect(process.env.MONGO_URI, {
      serverSelectionTimeoutMS: 15000, connectTimeoutMS: 15000, socketTimeoutMS: 45000,
    }).catch((err) => { mongoConnection = null; throw err; });
  }
  await mongoConnection;
}

const defaultOrigins = [
  'https://mini-blog-frontend-rho.vercel.app',
  'http://localhost:5173', 'http://127.0.0.1:5173',
  'http://localhost:3000', 'http://127.0.0.1:3000',
];
const allowedOrigins = new Set([
  ...defaultOrigins,
  ...(process.env.CLIENT_URLS || '').split(',').map((s) => s.trim()).filter(Boolean),
]);

app.use(securityHeaders);
app.use(cors({
  origin(origin, callback) {
    // Same-origin / non-browser requests have no Origin header.
    if (!origin || allowedOrigins.has(origin)) return callback(null, true);
    return callback(null, false);
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  exposedHeaders: ['X-Total-Count', 'X-Page', 'X-Per-Page'],
}));
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ limit: '1mb', extended: true }));

app.get('/api/health', async (req, res) => {
  // Attempt a real connection when one is configured so cold serverless
  // instances report true DB status instead of a misleading "disconnected".
  // Error details are never exposed.
  let db = 'disconnected';
  if (process.env.MONGO_URI) {
    try { await connectMongo(); } catch { /* reported below */ }
    db = mongoose.connection.readyState === 1 ? 'connected' : 'disconnected';
    if (db !== 'connected') {
      return res.status(503).json({ ok: false, timestamp: new Date().toISOString(), db });
    }
  }
  return res.json({ ok: true, timestamp: new Date().toISOString(), db });
});

const siteBase = (req) => (process.env.SITE_URL || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
const xmlEscape = (s) => String(s).replace(/[<>&'"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' }[c]));

app.get('/robots.txt', (req, res) => {
  res.type('text/plain').send(`User-agent: *\nAllow: /\nDisallow: /dashboard\nDisallow: /create-post\nDisallow: /login\nDisallow: /register\nSitemap: ${siteBase(req)}/sitemap.xml\n`);
});

// The frontend Vercel project runs this same backend code for /sitemap.xml
// but has no MONGO_URI (only VITE_API_URL pointing at the backend project),
// so it cannot query posts directly. Fall back to the public posts API and
// still emit URLs on THIS domain — cross-domain sitemap entries are useless.
const apiOrigin = () => {
  const raw = (process.env.API_URL || process.env.VITE_API_URL || '').trim()
    .replace(/\/$/, '').replace(/\/api$/, '');
  if (!raw) return null;
  try {
    const url = new URL(raw);
    if (!['http:', 'https:'].includes(url.protocol)) return null;
    return url.href.replace(/\/$/, '');
  } catch { return null; }
};

async function fetchPostsViaApi(req) {
  const origin = apiOrigin();
  if (!origin) return [];
  // Never fetch ourselves: that would loop back into this same handler.
  if (new URL(origin).host === req.get('host')) return [];
  const posts = [];
  const perPage = 50; // API pagination cap
  for (let page = 1; page <= 100 && posts.length < 5000; page += 1) {
    // eslint-disable-next-line no-await-in-loop
    const response = await fetch(`${origin}/api/posts?limit=${perPage}&page=${page}`, {
      headers: { accept: 'application/json' },
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw new Error(`posts API responded ${response.status}`);
    // eslint-disable-next-line no-await-in-loop
    const body = await response.json();
    const batch = Array.isArray(body) ? body : (body?.posts || []);
    posts.push(...batch);
    const total = parseInt(response.headers.get('x-total-count'), 10);
    if (batch.length < perPage || (Number.isFinite(total) && posts.length >= total)) break;
  }
  return posts.slice(0, 5000);
}

app.get('/sitemap.xml', async (req, res, next) => {
  try {
    const base = siteBase(req);
    const urls = [
      { loc: `${base}/`, changefreq: 'daily', priority: '1.0' },
      { loc: `${base}/posts`, changefreq: 'daily', priority: '0.9' },
    ];
    let posts = null;
    if (mongoose.connection.readyState === 1 || process.env.MONGO_URI) {
      try {
        await connectMongo();
        posts = await Post.find(publicVisibility()).select('slug updatedAt').sort({ createdAt: -1 }).limit(5000).lean();
      } catch { posts = null; /* fall through to API/static below */ }
    }
    if (!posts) {
      // No database on this deployment (frontend project) or DB unreachable:
      // ask the backend project's public API. On any failure serve the
      // static entries rather than a 500 — a partial sitemap beats none.
      try { posts = await fetchPostsViaApi(req); } catch { posts = []; }
    }
    for (const post of posts) {
      // Legacy posts may have no slug; their ID URL still resolves.
      const key = post.slug || post._id;
      if (!key) continue;
      const updated = post.updatedAt ? new Date(post.updatedAt) : null;
      urls.push({
        loc: `${base}/posts/${encodeURIComponent(key)}`,
        lastmod: updated && !Number.isNaN(updated.getTime()) ? updated.toISOString() : undefined,
        changefreq: 'weekly',
        priority: '0.8',
      });
    }
    const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${xmlEscape(u.loc)}</loc>${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ''}<changefreq>${u.changefreq}</changefreq><priority>${u.priority}</priority></url>`).join('\n')}\n</urlset>\n`;
    res.type('application/xml').set('Cache-Control', 'public, max-age=3600').send(body);
  } catch (error) { next(error); }
});

// Database gate for API routes (health excluded above).
app.use('/api/', async (req, res, next) => {
  try { await connectMongo(); return next(); } catch {
    return res.status(503).json({ message: 'Database connection error' });
  }
});

app.use('/uploads', express.static(path.join(__dirname, 'uploads'), {
  index: false, dotfiles: 'deny', maxAge: '7d',
  setHeaders: (res) => res.setHeader('X-Content-Type-Options', 'nosniff'),
}));

app.use('/api/auth', authRoutes);
app.use('/api/posts', postRoutes);
app.use('/api/stories', storyRoutes);
app.post('/api/newsletter', rateLimit({ windowMs: 60 * 60 * 1000, max: 10 }), subscribe);

app.use((req, res) => res.status(404).json({ message: 'Route not found' }));

// Central error handler: never leaks stack traces or internal error text in production.
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err?.name === 'MulterError') return res.status(400).json({ message: err.code === 'LIMIT_FILE_SIZE' ? 'File is too large (max 10 MB)' : 'Upload error' });
  if (err?.name === 'ValidationError') return res.status(400).json({ message: Object.values(err.errors).map((e) => e.message).join('. ') });
  if (err?.code === 11000) return res.status(409).json({ message: 'A record with that unique value already exists' });
  if (err?.type === 'entity.too.large') return res.status(413).json({ message: 'Request body too large' });
  if (err?.type === 'entity.parse.failed') return res.status(400).json({ message: 'Invalid JSON body' });
  const status = err.status || 500;
  if (status >= 500) console.error('Request error:', req.method, req.path, err.message);
  return res.status(status).json({ message: status < 500 || err.expose ? err.message : 'Server error' });
});

export default app;
