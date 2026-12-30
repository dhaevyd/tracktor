/** Runs the web app's own `/api` route handlers inside the WebView. */
import { fileStore } from './files';

type Handler = (event: unknown) => Response | Promise<Response>;
type RouteModule = Partial<Record<string, Handler>>;

// Only these: accounts, server-side messaging and the server's scheduler have no place on a phone,
// and uploads are read back through `readUpload` below.
const modules = import.meta.glob(
  [
    '../../../routes/api/autocomplete/+server.ts',
    '../../../routes/api/config/**/+server.ts',
    '../../../routes/api/data/**/+server.ts',
    '../../../routes/api/files/+server.ts',
    '../../../routes/api/vehicles/**/+server.ts'
  ],
  { eager: true }
) as Record<string, RouteModule>;

const routes = Object.entries(modules)
  .map(([file, module]) => ({
    module,
    segments: file
      .replace(/^.*\/routes\/api\//, '')
      .replace(/\/?\+server\.ts$/, '')
      .split('/')
  }))
  // Fixed segments win over parameters, as in SvelteKit.
  .sort((a, b) => a.segments.join('/').split('[').length - b.segments.join('/').split('[').length);

function match(path: string[]) {
  for (const route of routes) {
    if (route.segments.length !== path.length) continue;
    const params: Record<string, string> = {};
    const ok = route.segments.every((segment, i) => {
      const name = segment.match(/^\[(.+)\]$/)?.[1];
      if (name) params[name] = decodeURIComponent(path[i]!);
      return name ? true : segment === path[i];
    });
    if (ok) return { module: route.module, params };
  }
}

const reply = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' }
  });

const CONTENT_TYPES: Record<string, string> = {
  gif: 'image/gif',
  jpeg: 'image/jpeg',
  jpg: 'image/jpeg',
  pdf: 'application/pdf',
  png: 'image/png',
  txt: 'text/plain',
  webp: 'image/webp'
};

export const contentTypeFor = (name: string) =>
  CONTENT_TYPES[name.split('.').pop()!.toLowerCase()] ?? 'application/octet-stream';

async function readUpload(name: string): Promise<Response> {
  if (name.includes('..') || name.includes('/') || name.includes('\\')) {
    return reply(400, { message: 'Invalid filename' });
  }
  try {
    return new Response((await fileStore().read(name)) as BodyInit, {
      headers: { 'Content-Type': contentTypeFor(name) }
    });
  } catch {
    return reply(404, { message: 'File not found' });
  }
}

async function dispatch(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const path = url.pathname
    .replace(/^\/api\//, '')
    .split('/')
    .filter(Boolean);

  // Phone records have no accounts: the screens are told sign-in is switched off.
  if (path[0] === 'auth') {
    return reply(200, { success: true, data: { isAuthDisabled: true, hasUsers: true } });
  }
  if (path[0] === 'cron') return reply(200, { success: true });
  if (path[0] === 'notification-providers') return reply(200, { success: true, data: [] });
  if (path[0] === 'files' && path.length === 2 && request.method === 'GET') {
    return readUpload(decodeURIComponent(path[1]!));
  }

  const found = match(path);
  if (!found) return reply(404, { message: 'Not found' });
  const handler = found.module[request.method];
  if (!handler) return reply(405, { message: 'Method not allowed' });

  try {
    return await handler({
      request,
      url,
      params: found.params,
      locals: {},
      cookies: { get: () => undefined, set: () => {}, delete: () => {} }
    });
  } catch (error) {
    const failure = error as { status?: number; body?: unknown };
    if (failure?.status && failure.body) return reply(failure.status, failure.body);
    console.error(`${request.method} ${url.pathname} failed`, error);
    return reply(500, { message: 'Something went wrong' });
  }
}

let queue: Promise<unknown> = Promise.resolve();

/** One request at a time: there is a single database connection, and some requests use transactions. */
export function handleApiRequest(request: Request): Promise<Response> {
  return exclusive(() => dispatch(request));
}

export function exclusive<T>(work: () => Promise<T>): Promise<T> {
  const result = queue.then(work, work);
  queue = result.catch(() => {});
  return result;
}
