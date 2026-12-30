import type { RequestHandler } from './$types';
import { json } from '@sveltejs/kit';
import * as userService from '$server/services/userService';
import { withRouteErrorHandling } from '$server/utils/route-handler';

export const GET: RequestHandler = async (event) => {
  return withRouteErrorHandling('Users GET error:', async () => {
    userService.requireAccount(event.locals.user);
    return json(await userService.listUsers());
  });
};

export const POST: RequestHandler = async (event) => {
  return withRouteErrorHandling('Users POST error:', async () => {
    userService.requireAccount(event.locals.user);
    const body = event.locals.requestBody || (await event.request.json());
    return json(await userService.addUser(body), { status: 201 });
  });
};
