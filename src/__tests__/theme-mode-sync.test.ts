// @vitest-environment jsdom

import { afterEach, describe, expect, it } from 'vitest';

import { applyThemeColors } from '../lib/utils/theme';

const light = {
  primary: 'oklch(0.356 0.011 252.894)',
  primaryForeground: 'oklch(0.985 0 0)',
  ring: 'oklch(0.356 0.011 252.894)'
};

const dark = {
  primary: 'oklch(0.876 0.015 252.894)',
  primaryForeground: 'oklch(0.145 0.001 247.858)',
  ring: 'oklch(0.876 0.015 252.894)'
};

afterEach(() => {
  document.documentElement.className = '';
  document.documentElement.removeAttribute('style');
});

describe('theme mode palette synchronisation', () => {
  it('applies the light palette even when a stale dark class remains', () => {
    document.documentElement.classList.add('dark');

    applyThemeColors(light, dark, 'light');

    expect(document.documentElement.style.getPropertyValue('--primary')).toBe(light.primary);
    expect(document.documentElement.style.getPropertyValue('--primary-foreground')).toBe(
      light.primaryForeground
    );
  });

  it('applies the dark palette even before the dark class is present', () => {
    applyThemeColors(light, dark, 'dark');

    expect(document.documentElement.style.getPropertyValue('--primary')).toBe(dark.primary);
    expect(document.documentElement.style.getPropertyValue('--ring')).toBe(dark.ring);
  });
});
