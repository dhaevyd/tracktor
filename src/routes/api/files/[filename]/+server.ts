import type { RequestHandler } from './$types';
import { error } from '@sveltejs/kit';
import {
  assertSafeUploadFilename,
  getContentTypeForFilename,
  resolveUploadFilePath
} from '$server/utils/file-route';
import {
  getOrCreateDerivative,
  parseDerivativeFormat,
  parseDerivativeWidth,
  streamDerivative
} from '$server/utils/image-derivative';
import { canReadFile } from '$server/services/accessService';
import { withRouteErrorHandling } from '$server/utils/route-handler';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { Readable } from 'node:stream';

export const GET: RequestHandler = async (event) => {
  return withRouteErrorHandling('File download error:', async () => {
    const { filename } = event.params;
    const preview = event.url.searchParams.get('preview') === 'true';

    assertSafeUploadFilename(filename);
    if (!(await canReadFile(event.locals.user, filename))) {
      throw error(404, 'File not found');
    }

    const width = parseDerivativeWidth(event.url.searchParams.get('w'));

    if (width) {
      const derivative = await getOrCreateDerivative(
        filename,
        width,
        parseDerivativeFormat(event.url.searchParams.get('format'))
      );

      if (derivative) return streamDerivative(derivative);
    }

    const filePath = resolveUploadFilePath(filename);
    const contentType = getContentTypeForFilename(filename);

    try {
      const fileStat = await stat(filePath);
      const etag = `W/"${fileStat.size.toString(16)}-${Math.floor(fileStat.mtimeMs).toString(16)}"`;

      const headers: Record<string, string> = {
        'Content-Type': contentType,
        'Content-Disposition': `${preview ? 'inline' : 'attachment'}; filename="${filename}"`,
        'Content-Length': String(fileStat.size),
        'Cache-Control': 'private, max-age=31536000, immutable',
        ETag: etag,
        'Last-Modified': fileStat.mtime.toUTCString()
      };

      if (event.request.headers.get('if-none-match') === etag) {
        const { 'Content-Length': _omit, ...validators } = headers;
        return new Response(null, { status: 304, headers: validators });
      }

      const body = Readable.toWeb(createReadStream(filePath)) as ReadableStream<Uint8Array>;
      return new Response(body, { status: 200, headers });
    } catch (fileErr) {
      console.warn(`File not found: ${filePath}`, fileErr);
      throw error(404, 'File not found');
    }
  });
};
