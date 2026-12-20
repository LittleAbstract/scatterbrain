import { describe, expect, it } from 'vitest';
import { parseList, PHOTO_PROMPT } from './itemList';

const names = (t: string) => parseList(t).map((r) => r.name);

describe('parseList: spoken or typed on one line', () => {
  it('splits on commas and "and"', () => {
    expect(names('charger, passport and blue pens')).toEqual(['Charger', 'Passport', 'Blue pens']);
  });
  it('keeps "and" inside a word', () => {
    expect(names('sandals, handcream')).toEqual(['Sandals', 'Handcream']);
  });
  it('strips dictation full stops and drops blanks/duplicates', () => {
    expect(names('Charger. Passport. , pens, Pens')).toEqual(['Charger', 'Passport', 'Pens']);
  });
});

describe('parseList: pasted AI reply (one item per line)', () => {
  const reply = [
    'Here are the items I can see:',
    '',
    '- 2 x AA batteries',
    '* USB-C cable, black',
    '• Sunglasses (Ray-Ban)',
    '3. **Blue pens** ×4',
    'Passport (2)',
    '1x Wallet',
  ].join('\n');

  it('reads quantities in common formats', () => {
    expect(parseList(reply)).toEqual([
      { name: 'AA batteries', qty: 2 },
      { name: 'USB-C cable, black', qty: 1 },
      { name: 'Sunglasses (Ray-Ban)', qty: 1 },
      { name: 'Blue pens', qty: 4 },
      { name: 'Passport', qty: 2 },
      { name: 'Wallet', qty: 1 },
    ]);
  });

  it('keeps commas inside a line when the list is multi-line', () => {
    expect(names('USB-C cable, black\nKeys')).toEqual(['USB-C cable, black', 'Keys']);
  });

  it('merges duplicate lines by adding quantities', () => {
    expect(parseList('2 x pens\npens')).toEqual([{ name: 'Pens', qty: 3 }]);
  });

  it('does not mistake a model number for a quantity', () => {
    expect(parseList('iPhone 15 charger')).toEqual([{ name: 'iPhone 15 charger', qty: 1 }]);
  });
});

describe('PHOTO_PROMPT', () => {
  it('asks for the format parseList reads', () => {
    expect(PHOTO_PROMPT).toMatch(/one per line/i);
    expect(PHOTO_PROMPT).toMatch(/2 x/);
  });
});
