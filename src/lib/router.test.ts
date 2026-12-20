import { describe, expect, it } from 'vitest';
import { parseHash, href } from '../router';

describe('router', () => {
  it('round-trips every route', () => {
    expect(parseHash(href.container('abc'))).toEqual({ name: 'container', id: 'abc' });
    expect(parseHash(href.item('x1'))).toEqual({ name: 'item', id: 'x1' });
    expect(parseHash(href.move('container', 'q'))).toEqual({ name: 'move', kind: 'container', id: 'q' });
    expect(parseHash(href.labels(['a', 'b']))).toEqual({ name: 'labels', ids: ['a', 'b'] });
    expect(parseHash(href.labels())).toEqual({ name: 'labels', ids: [] });
    expect(parseHash('')).toEqual({ name: 'home' });
    expect(parseHash('#/nonsense')).toEqual({ name: 'home' });
  });
});
