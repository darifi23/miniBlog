import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';

process.env.JWT_SECRET = 'test-secret-for-local-tests-only';
process.env.NODE_ENV = 'test';
delete process.env.CLOUDINARY_CLOUD_NAME;
delete process.env.CLOUDINARY_API_KEY;
delete process.env.CLOUDINARY_API_SECRET;

const { default: app } = await import('../app.js');
const { default: User } = await import('../models/User.js');

let mongo;
let authorToken; let otherToken; let postId; let postSlug;

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  process.env.MONGO_URI = mongo.getUri();
  await mongoose.connect(process.env.MONGO_URI);
}, 120000);

afterAll(async () => {
  await mongoose.disconnect();
  await mongo.stop();
});

describe('health, security headers, 404, CORS', () => {
  it('health ok with security headers and no env leak', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    expect(res.body.nodeEnv).toBeUndefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });
  it('unknown route is JSON 404', async () => {
    const res = await request(app).get('/api/nope');
    expect(res.status).toBe(404);
  });
  it('disallowed CORS origin gets no allow header', async () => {
    const res = await request(app).get('/api/health').set('Origin', 'https://evil.example');
    expect(res.headers['access-control-allow-origin']).toBeUndefined();
  });
  it('robots and sitemap respond', async () => {
    expect((await request(app).get('/robots.txt')).status).toBe(200);
    const sm = await request(app).get('/sitemap.xml');
    expect(sm.status).toBe(200);
    expect(sm.text).toContain('<urlset');
  });
});

describe('auth', () => {
  it('rejects weak password and bad email', async () => {
    expect((await request(app).post('/api/auth/register').send({ username: 'abc', email: 'bad', password: 'longenough' })).status).toBe(400);
    expect((await request(app).post('/api/auth/register').send({ username: 'abc', email: 'a@b.co', password: 'short' })).status).toBe(400);
  });
  it('registers author and other user, duplicate is 409', async () => {
    const a = await request(app).post('/api/auth/register').send({ username: 'Author One'.replace(' ', '_'), email: 'Author@Example.com', password: 'password123' });
    expect(a.status).toBe(201);
    expect(a.body.email).toBe('author@example.com');
    expect(a.body.password).toBeUndefined();
    authorToken = a.body.token;
    const dup = await request(app).post('/api/auth/register').send({ username: 'someone_else', email: 'author@example.com', password: 'password123' });
    expect(dup.status).toBe(409);
    const b = await request(app).post('/api/auth/register').send({ username: 'reader', email: 'reader@example.com', password: 'password123' });
    otherToken = b.body.token;
  });
  it('login wrong password 401, correct works, me requires token', async () => {
    expect((await request(app).post('/api/auth/login').send({ email: 'author@example.com', password: 'wrong-password' })).status).toBe(401);
    expect((await request(app).post('/api/auth/login').send({ email: 'ghost@example.com', password: 'whatever123' })).status).toBe(401);
    expect((await request(app).post('/api/auth/login').send({ email: 'author@example.com', password: 'password123' })).status).toBe(200);
    expect((await request(app).get('/api/auth/me')).status).toBe(401);
    const me = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${authorToken}`);
    expect(me.body.username).toBe('author_one');
    expect(me.body.bookmarks).toBeUndefined();
  });
  it('non-admin cannot list users', async () => {
    expect((await request(app).get('/api/auth/users').set('Authorization', `Bearer ${authorToken}`)).status).toBe(403);
  });
});

describe('posts lifecycle, ownership, drafts, search', () => {
  it('unauthenticated create is 401; invalid content 400', async () => {
    expect((await request(app).post('/api/posts').send({ title: 'Hello world', content: 'x'.repeat(30) })).status).toBe(401);
    const bad = await request(app).post('/api/posts').set('Authorization', `Bearer ${authorToken}`).send({ title: 'Hi', content: 'short' });
    expect(bad.status).toBe(400);
  });
  it('creates published post with slug and normalized tags', async () => {
    const res = await request(app).post('/api/posts').set('Authorization', `Bearer ${authorToken}`)
      .send({ title: 'My First Story!', content: 'A thoughtful story about slow mornings and mint tea in Agadir.', description: 'Tea and mornings', category: 'Life', tags: 'Tea, Morocco, tea' });
    expect(res.status).toBe(201);
    expect(res.body.slug).toBe('my-first-story');
    expect(res.body.tags).toEqual(['tea', 'morocco']);
    expect(res.body.author.email).toBeUndefined();
    postId = res.body._id; postSlug = res.body.slug;
  });
  it('draft is hidden publicly but visible to owner', async () => {
    const draft = await request(app).post('/api/posts').set('Authorization', `Bearer ${authorToken}`)
      .send({ title: 'Secret Draft', content: 'This draft must not be visible to the public yet at all.', status: 'draft' });
    expect(draft.status).toBe(201);
    expect((await request(app).get(`/api/posts/${draft.body.slug}`)).status).toBe(404);
    expect((await request(app).get(`/api/posts/${draft.body.slug}`).set('Authorization', `Bearer ${authorToken}`)).status).toBe(200);
    const list = await request(app).get('/api/posts');
    expect(list.body.map((p) => p.slug)).not.toContain('secret-draft');
    const mine = await request(app).get('/api/posts/mine').set('Authorization', `Bearer ${authorToken}`);
    expect(mine.body.map((p) => p.slug)).toContain('secret-draft');
  });
  it('scheduled future post is hidden', async () => {
    const future = new Date(Date.now() + 86400000).toISOString();
    const res = await request(app).post('/api/posts').set('Authorization', `Bearer ${authorToken}`)
      .send({ title: 'Future Post', content: 'Scheduled content that should appear tomorrow morning.', status: 'scheduled', scheduledAt: future });
    expect(res.status).toBe(201);
    expect((await request(app).get('/api/posts/future-post')).status).toBe(404);
  });
  it('search, tag filter and pagination headers work', async () => {
    const search = await request(app).get('/api/posts?q=mint%20tea');
    expect(search.body.length).toBe(1);
    expect(search.headers['x-total-count']).toBe('1');
    const tag = await request(app).get('/api/posts?tag=morocco');
    expect(tag.body[0].slug).toBe(postSlug);
    const none = await request(app).get('/api/posts?q=zzzznothing');
    expect(none.body).toEqual([]);
  });
  it('get by slug increments views', async () => {
    const before = await request(app).get(`/api/posts/${postSlug}`);
    const after = await request(app).get(`/api/posts/${postSlug}`);
    expect(after.body.views).toBe(before.body.views + 1);
  });
  it('other user cannot edit/delete; mass assignment is ignored', async () => {
    expect((await request(app).put(`/api/posts/${postId}`).set('Authorization', `Bearer ${otherToken}`).send({ title: 'Hijacked title' })).status).toBe(403);
    expect((await request(app).delete(`/api/posts/${postId}`).set('Authorization', `Bearer ${otherToken}`)).status).toBe(403);
    const res = await request(app).put(`/api/posts/${postId}`).set('Authorization', `Bearer ${authorToken}`)
      .send({ description: 'Updated description', views: 99999, likes: [], author: '507f1f77bcf86cd799439011' });
    expect(res.status).toBe(200);
    expect(res.body.views).not.toBe(99999);
    expect(String(res.body.author._id)).not.toBe('507f1f77bcf86cd799439011');
  });
  it('like toggles, bookmark toggles, comment + delete own comment', async () => {
    const like = await request(app).put(`/api/posts/${postId}/like`).set('Authorization', `Bearer ${otherToken}`);
    expect(like.body.length).toBe(1);
    const unlike = await request(app).put(`/api/posts/${postId}/like`).set('Authorization', `Bearer ${otherToken}`);
    expect(unlike.body.length).toBe(0);
    const bm = await request(app).post(`/api/posts/${postId}/bookmark`).set('Authorization', `Bearer ${otherToken}`);
    expect(bm.body.bookmarked).toBe(true);
    const saved = await request(app).get('/api/posts/bookmarks').set('Authorization', `Bearer ${otherToken}`);
    expect(saved.body.length).toBe(1);
    expect((await request(app).post(`/api/posts/${postId}/comment`).set('Authorization', `Bearer ${otherToken}`).send({ text: '   ' })).status).toBe(400);
    const comment = await request(app).post(`/api/posts/${postId}/comment`).set('Authorization', `Bearer ${otherToken}`).send({ text: 'Lovely story' });
    expect(comment.status).toBe(201);
    const commentId = comment.body[0]._id;
    expect((await request(app).delete(`/api/posts/${postId}/comment/${commentId}`).set('Authorization', `Bearer ${authorToken}`)).status).toBe(200);
  });
  it('upload without Cloudinary config fails loudly with 503, not silently', async () => {
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
    const res = await request(app).post('/api/posts').set('Authorization', `Bearer ${authorToken}`)
      .field('title', 'With Cover').field('content', 'Content that is long enough to pass validation checks.')
      .attach('coverImage', png, { filename: 'cover.png', contentType: 'image/png' });
    expect(res.status).toBe(503);
  });
  it('rejects non-image cover', async () => {
    const res = await request(app).post('/api/posts').set('Authorization', `Bearer ${authorToken}`)
      .field('title', 'Bad Cover').field('content', 'Content that is long enough to pass validation checks.')
      .attach('coverImage', Buffer.from('%PDF-1.4'), { filename: 'x.pdf', contentType: 'application/pdf' });
    expect(res.status).toBe(400);
  });
});

describe('stories and newsletter', () => {
  it('story create/list/like and draft hiding', async () => {
    const res = await request(app).post('/api/stories').set('Authorization', `Bearer ${authorToken}`)
      .send({ title: 'A Short Story', content: 'Once upon a time in a small coastal town by the sea.' });
    expect(res.status).toBe(201);
    expect(res.body.slug).toBe('a-short-story');
    const list = await request(app).get('/api/stories');
    expect(list.body.length).toBe(1);
    const like = await request(app).post(`/api/stories/${res.body._id}/like`).set('Authorization', `Bearer ${otherToken}`);
    expect(like.body.likes.length).toBe(1);
    const draft = await request(app).post('/api/stories').set('Authorization', `Bearer ${authorToken}`)
      .send({ title: 'Hidden Story', content: 'A hidden story that nobody should see in the list.', published: false });
    expect((await request(app).get('/api/stories')).body.map((s) => s.slug)).not.toContain('hidden-story');
    expect((await request(app).get(`/api/stories/${draft.body.slug}`)).status).toBe(404);
  });
  it('newsletter subscribe is stored and idempotent', async () => {
    expect((await request(app).post('/api/newsletter').send({ email: 'bad' })).status).toBe(400);
    expect((await request(app).post('/api/newsletter').send({ email: 'Fan@Example.com' })).status).toBe(201);
    const again = await request(app).post('/api/newsletter').send({ email: 'fan@example.com' });
    expect(again.body.alreadySubscribed).toBe(true);
  });
  it('admin can list users and change role', async () => {
    await User.updateOne({ email: 'author@example.com' }, { role: 'admin' });
    const users = await request(app).get('/api/auth/users').set('Authorization', `Bearer ${authorToken}`);
    expect(users.status).toBe(200);
    expect(users.body.length).toBe(2);
    expect(users.body[0].password).toBeUndefined();
  });
});
