import { slugify, normalizeTags, escapeRegExp, parsePagination, validatePostInput } from '../utils/content.js';
import { verifyFileSignature } from '../utils/uploads.js';

describe('content utils', () => {
  it('slugifies accents and punctuation', () => {
    expect(slugify('Café — Déjà Vu!')).toBe('cafe-deja-vu');
    expect(slugify('!!!')).toBe('story');
  });
  it('normalizes tags from string, array and JSON', () => {
    expect(normalizeTags('Tea, Morocco, tea')).toEqual(['tea', 'morocco']);
    expect(normalizeTags(['Web Dev', 'web-dev'])).toEqual(['web-dev']);
    expect(normalizeTags('["a","b"]')).toEqual(['a', 'b']);
  });
  it('escapes regex input', () => {
    expect(escapeRegExp('a.*b')).toBe('a\\.\\*b');
  });
  it('clamps pagination', () => {
    expect(parsePagination({ page: '-3', limit: '9999' })).toEqual({ page: 1, limit: 50, skip: 0 });
  });
  it('validates post input', () => {
    expect(validatePostInput({ title: 'Hi', content: 'short' }).errors.length).toBe(2);
    expect(validatePostInput({ title: 'Good title', content: 'x'.repeat(30), status: 'scheduled' }).errors).toContain('A valid scheduled date is required');
  });
  it('verifies image signatures', () => {
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    expect(verifyFileSignature({ mimetype: 'image/png', buffer: png })).toBe(true);
    expect(verifyFileSignature({ mimetype: 'image/png', buffer: Buffer.from('not a png') })).toBe(false);
  });
});
