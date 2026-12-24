import request from 'supertest';
import mongoose from 'mongoose';

// The frontend Vercel project serves /sitemap.xml from this backend code
// without a MONGO_URI, only VITE_API_URL pointing at the backend project.
// These tests pin the API fallback: post URLs must be on the requesting
// (frontend) domain, and an API failure must still yield a valid sitemap.
const savedEnv = { MONGO_URI: process.env.MONGO_URI, VITE_API_URL: process.env.VITE_API_URL, API_URL: process.env.API_URL };
const realFetch = global.fetch;

const { default: app } = await import('../app.js');

beforeAll(() => {
  delete process.env.MONGO_URI;
  delete process.env.API_URL;
  process.env.VITE_API_URL = 'https://api.example.test';
});

afterAll(() => {
  global.fetch = realFetch;
  for (const [key, value] of Object.entries(savedEnv)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

describe('sitemap API fallback (no database on this deployment)', () => {
  it('lists posts from the API with URLs on the requesting domain', async () => {
    expect(mongoose.connection.readyState).not.toBe(1);
    const calls = [];
    global.fetch = async (url) => {
      calls.push(String(url));
      return {
        ok: true,
        status: 200,
        headers: { get: (name) => (name.toLowerCase() === 'x-total-count' ? '2' : null) },
        json: async () => ([
          { _id: '6979fda9308cd4ae93fbb78f', updatedAt: '2026-01-28T12:14:33.988Z' },
          { _id: 'abc123', slug: 'hello-world', updatedAt: '2026-02-01T00:00:00.000Z' },
        ]),
      };
    };
    const res = await request(app).get('/sitemap.xml').set('Host', 'mini-blog-frontend-rho.vercel.app');
    expect(res.status).toBe(200);
    expect(calls).toEqual(['https://api.example.test/api/posts?limit=50&page=1']);
    expect(res.text).toContain('<loc>http://mini-blog-frontend-rho.vercel.app/posts/6979fda9308cd4ae93fbb78f</loc>');
    expect(res.text).toContain('<loc>http://mini-blog-frontend-rho.vercel.app/posts/hello-world</loc>');
    expect(res.text).toContain('<lastmod>2026-01-28T12:14:33.988Z</lastmod>');
    expect(res.text).not.toContain('api.example.test/posts');
  });

  it('serves static entries instead of failing when the API is unreachable', async () => {
    global.fetch = async () => { throw new Error('network down'); };
    const res = await request(app).get('/sitemap.xml').set('Host', 'mini-blog-frontend-rho.vercel.app');
    expect(res.status).toBe(200);
    expect(res.text).toContain('<urlset');
    expect(res.text).toContain('<loc>http://mini-blog-frontend-rho.vercel.app/posts</loc>');
  });
});
