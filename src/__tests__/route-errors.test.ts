import { error } from '@sveltejs/kit';
import { describe, expect, it } from 'vitest';
import { rethrowRouteError } from '$server/utils/route-handler';

describe('route error handling', () => {
  it('keeps the status and message a handler chose', () => {
    let thrown: unknown;
    try {
      try {
        error(400, 'Date and cost are required');
      } catch (inner) {
        rethrowRouteError(inner);
      }
    } catch (outer) {
      thrown = outer;
    }
    expect(thrown).toMatchObject({ status: 400, body: { message: 'Date and cost are required' } });
  });
});
