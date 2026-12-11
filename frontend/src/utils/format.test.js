import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveImageUrl, postPath, excerpt, slugPreview } from './format.js';

test('absolute Cloudinary URLs are never prefixed', () => {
  assert.equal(resolveImageUrl('https://res.cloudinary.com/x/image.jpg', 'http://localhost:5000'),
    'https://res.cloudinary.com/x/image.jpg');
});
test('relative upload paths get the API origin', () => {
  assert.equal(resolveImageUrl('/uploads/a.jpg', 'http://localhost:5000'), 'http://localhost:5000/uploads/a.jpg');
  assert.equal(resolveImageUrl(null), null);
});
test('postPath prefers slug', () => {
  assert.equal(postPath({ _id: '123', slug: 'hello' }), '/posts/hello');
  assert.equal(postPath({ _id: '123' }), '/posts/123');
});
test('excerpt truncates and slug preview works', () => {
  assert.equal(excerpt({ description: 'a'.repeat(200) }).length, 160);
  assert.equal(slugPreview('Café Life!'), 'cafe-life');
});
