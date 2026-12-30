import type { ApiResponse } from '$lib';
import { env } from '$lib/config/env.server';
import { BaseMiddleware, type MiddlewareResult } from './base';
import type { RequestEvent } from '@sveltejs/kit';
import { CorsMiddleware } from './cors';
import { AppError, Status } from '$server/exceptions/AppError';
import { validateSession, getUsersCount } from '$server/services/authService';
import { isAllowed } from '$server/services/accessService';
import { isManager } from '$lib/domain/roles';

// Matched against route ids, never the raw URL: the URL can be percent-encoded, locale-prefixed
// or under a base path and still reach the same handler.
const PUBLIC_ROUTES = new Set([
  '/api/auth',
  '/api/auth/register',
  '/api/health',
  '/api/config/branding'
]);

export class AuthMiddleware extends BaseMiddleware {
  protected async process(event: RequestEvent): Promise<MiddlewareResult> {
    if (!this.requiresAuth(event.route.id)) {
      return { continue: true };
    }
    return await this.handleAuthentication(event);
  }

  private async handleAuthentication(event: RequestEvent): Promise<MiddlewareResult> {
    // Check if any users exist in the system
    const usersStatus = await getUsersCount();
    if (!usersStatus.data.hasUsers) {
      return {
        response: this.createAuthErrorResponse(
          'No users found. Please create a user account first.',
          Status.BAD_REQUEST,
          event.request
        ),
        continue: false
      };
    }

    // Check for session token in Authorization header or cookie
    const authHeader = event.request.headers.get('Authorization');
    const sessionToken = authHeader?.replace('Bearer ', '') || event.cookies.get('session');

    if (!sessionToken) {
      return {
        response: this.createAuthErrorResponse(
          'Session token is required. Please login first.',
          Status.UNAUTHORIZED,
          event.request
        ),
        continue: false
      };
    }

    try {
      const { user } = await validateSession(sessionToken);

      if (!user) {
        return {
          response: this.createAuthErrorResponse(
            'Invalid or expired session. Please login again.',
            Status.UNAUTHORIZED,
            event.request
          ),
          continue: false
        };
      }

      const method = event.request.method;
      // Admins may do everything, whatever it says; a backup being restored is large to read twice.
      const body =
        !isManager(user.role) && (method === 'POST' || method === 'PUT' || method === 'PATCH')
          ? await event.request
              .clone()
              .json()
              .catch(() => undefined) // uploads are not JSON
          : undefined;
      const allowed = await isAllowed(user, {
        method,
        routeId: event.route.id!,
        params: event.params,
        body
      });
      if (!allowed) {
        return {
          response: this.createAuthErrorResponse(
            'You do not have permission to do that.',
            Status.FORBIDDEN,
            event.request
          ),
          continue: false
        };
      }

      // Add user to locals for use in route handlers
      event.locals.user = user;
      return { continue: true };
    } catch (error) {
      let statusCode = Status.INTERNAL_SERVER_ERROR;
      let message = 'Authentication failed';

      if (error instanceof AppError) {
        statusCode = error.status;
        message = error.message;
      }

      return {
        response: this.createAuthErrorResponse(message, statusCode, event.request, error as Error),
        continue: false
      };
    }
  }

  private requiresAuth(routeId: string | null): boolean {
    if (env.DISABLE_AUTH) return false;
    if (!routeId?.startsWith('/api')) return false;
    return !PUBLIC_ROUTES.has(routeId);
  }

  private createAuthErrorResponse(
    message: string,
    status: number,
    request: Request,
    error?: Error
  ): Response {
    const errorResponse: ApiResponse = {
      success: false,
      message,
      errors: error ? [error] : []
    };

    return new Response(JSON.stringify(errorResponse), {
      status,
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': CorsMiddleware.getCorsOrigin(request),
        'Access-Control-Allow-Credentials': 'true'
      }
    });
  }
}
