import type { RequestHandler } from './$types';
import { json } from '@sveltejs/kit';
import * as userService from '$server/services/userService';
import { withRouteErrorHandling } from '$server/utils/route-handler';

export const PUT: RequestHandler = async (event) => {
  return withRouteErrorHandling('User PUT error:', async () => {
    const acting = userService.requireAccount(event.locals.user);
    const body = event.locals.requestBody || (await event.request.json());
    return json(await userService.updateUser(acting, event.params.userId, body));
  });
};

export const DELETE: RequestHandler = async (event) => {
  return withRouteErrorHandling('User DELETE error:', async () => {
    const acting = userService.requireAccount(event.locals.user);
    return json(await userService.removeUser(acting, event.params.userId));
  });
};
