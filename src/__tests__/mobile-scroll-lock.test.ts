import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync('src/styles/app.css', 'utf8');

describe('page overflow rules', () => {
  // If <html> has its own overflow, the scroll lock that menus put on <body> no longer reaches
  // the viewport: the sticky header jumps off-screen with the menu attached to it.
  it('leaves overflow on html alone so an open menu stays on screen after scrolling', () => {
    const offenders = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(
      ([, selector, body]) =>
        /(^|,)\s*html\s*(,|$)/.test(selector!.replace(/\/\*[\s\S]*?\*\//g, '').trim()) &&
        /(^|;)\s*overflow(-[xy])?\s*:/.test(body!)
    );
    expect(offenders.map((match) => match[1]!.trim())).toEqual([]);
  });
});
