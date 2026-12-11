// Local end-to-end smoke check against an in-memory MongoDB.
// Usage: npm run smoke   (no real credentials or database needed)
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';

process.env.JWT_SECRET = process.env.JWT_SECRET || 'local-smoke-secret';
const mongo = await MongoMemoryServer.create();
process.env.MONGO_URI = mongo.getUri();
await mongoose.connect(process.env.MONGO_URI);
const { default: app } = await import('../app.js');
const server = app.listen(0);
const base = `http://127.0.0.1:${server.address().port}`;
let failures = 0;
const check = (name, ok) => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`); if (!ok) failures += 1; };

try {
  check('health', (await fetch(`${base}/api/health`)).ok);
  const reg = await fetch(`${base}/api/auth/register`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'smoke', email: 'smoke@example.com', password: 'password123' }),
  });
  const { token } = await reg.json();
  check('register', reg.status === 201 && Boolean(token));
  const auth = { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };
  const created = await fetch(`${base}/api/posts`, {
    method: 'POST', headers: auth,
    body: JSON.stringify({ title: 'Smoke Story', content: 'A story created by the local smoke check to verify the stack.', tags: 'smoke' }),
  });
  const post = await created.json();
  check('create post with slug', created.status === 201 && post.slug === 'smoke-story');
  const list = await (await fetch(`${base}/api/posts?q=smoke`)).json();
  check('search finds post', list.length === 1);
  check('detail by slug', (await fetch(`${base}/api/posts/smoke-story`)).ok);
  check('newsletter', (await fetch(`${base}/api/newsletter`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'reader@example.com' }),
  })).status === 201);
  const sitemap = await (await fetch(`${base}/sitemap.xml`)).text();
  check('sitemap contains story', sitemap.includes('/posts/smoke-story'));
  check('robots', (await fetch(`${base}/robots.txt`)).ok);
} finally {
  server.close();
  await mongoose.disconnect();
  await mongo.stop();
}
process.exit(failures ? 1 : 0);
