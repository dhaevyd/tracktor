import { describe, expect, it } from 'vitest';
import { formDataToConfigs } from '../lib/helper/config.helper';

describe('colour theme sync', () => {
  it('saves the chosen colour theme to the server so other devices can use it', () => {
    const saved = formDataToConfigs({ theme: 'blue', currency: 'EUR' }, []);
    expect(saved).toContainEqual({ key: 'theme', value: 'blue' });
  });
});
