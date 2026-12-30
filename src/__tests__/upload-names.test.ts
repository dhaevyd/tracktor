import { describe, expect, it } from 'vitest';
import { assertSafeUploadFilename, sanitizeUploadFilename } from '$server/utils/file-route';

describe('upload names', () => {
  it.each(['scan..pdf', '../../etc/passwd', 'a...b.png'])('can be read back: %s', (name) => {
    expect(() => assertSafeUploadFilename(sanitizeUploadFilename(name))).not.toThrow();
  });
});
