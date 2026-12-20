import { describe, expect, it } from 'vitest';
import { parseLabel } from './qr';

describe('parseLabel', () => {
  it('extracts the id from a full label URL', () => {
    expect(parseLabel('https://example.com/scatterbrain/#/c/abc123xyz')).toBe('abc123xyz');
    expect(parseLabel('http://localhost:5173/#/c/k7m2p')).toBe('k7m2p');
  });

  it('decodes an encoded id and ignores trailing query/path', () => {
    expect(parseLabel('https://example.com/#/c/my%20box%2F1')).toBe('my box/1');
    expect(parseLabel('https://example.com/#/c/abc?x=1')).toBe('abc');
    expect(parseLabel('https://example.com/#/c/%E0%A4%A')).toBeNull();
  });

  it('rejects unrelated URLs', () => {
    expect(parseLabel('https://example.com/products/42')).toBeNull();
    expect(parseLabel('https://example.com/#/i/abc')).toBeNull();
    expect(parseLabel('https://example.com/#/c/')).toBeNull();
  });

  it('rejects plain text', () => {
    expect(parseLabel('hello world')).toBeNull();
    expect(parseLabel('')).toBeNull();
  });
});
