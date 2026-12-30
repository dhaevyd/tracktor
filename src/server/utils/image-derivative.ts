import { createReadStream } from 'node:fs';
import { mkdir, rename, rm, stat } from 'node:fs/promises';
import path from 'node:path';
import { Readable } from 'node:stream';

import sharp from 'sharp';

import { serverEnv } from '$lib/config/env.server';
import { resolveUploadFilePath } from '$server/utils/file-route';

export type DerivativeFormat = 'webp' | 'avif' | 'jpeg' | 'png';

const DEFAULT_UPLOADS_DIR = './uploads';
const CACHE_DIR_NAME = '.cache';
const ALLOWED_WIDTHS = [160, 240, 320, 480, 640, 800, 1024, 1280, 1600, 2048] as const;
const DEFAULT_FORMAT: DerivativeFormat = 'webp';

const CONTENT_TYPE: Record<DerivativeFormat, string> = {
  webp: 'image/webp',
  avif: 'image/avif',
  jpeg: 'image/jpeg',
  png: 'image/png'
};

export interface ImageDerivative {
  filePath: string;
  contentType: string;
  size: number;
}

/** Returns a supported width, or null when the request should fall back to the original file. */
export function parseDerivativeWidth(raw: string | null): number | null {
  if (!raw) return null;

  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed)) return null;

  const match = ALLOWED_WIDTHS.find((width) => width >= parsed);
  if (match) return match;

  return ALLOWED_WIDTHS[ALLOWED_WIDTHS.length - 1] ?? null;
}

export function parseDerivativeFormat(raw: string | null): DerivativeFormat {
  if (!raw) return DEFAULT_FORMAT;

  const normalized = raw.toLowerCase();
  if (
    normalized === 'webp' ||
    normalized === 'avif' ||
    normalized === 'jpeg' ||
    normalized === 'png'
  ) {
    return normalized;
  }

  if (normalized === 'jpg') return 'jpeg';

  return DEFAULT_FORMAT;
}

function uploadsDir(): string {
  return serverEnv.UPLOADS_DIR || DEFAULT_UPLOADS_DIR;
}

function derivativeCachePath(filename: string, width: number, format: DerivativeFormat): string {
  return path.join(uploadsDir(), CACHE_DIR_NAME, `${filename}.w${width}.${format}`);
}

async function readExisting(
  filePath: string,
  format: DerivativeFormat
): Promise<ImageDerivative | null> {
  try {
    const stats = await stat(filePath);
    if (!stats.isFile() || stats.size === 0) return null;

    return { filePath, contentType: CONTENT_TYPE[format], size: stats.size };
  } catch {
    return null;
  }
}

/**
 * Builds (and caches on disk) a resized version of an uploaded image.
 * Returns null when the source cannot be processed so callers can fall back to the original.
 */
export async function getOrCreateDerivative(
  filename: string,
  width: number,
  format: DerivativeFormat
): Promise<ImageDerivative | null> {
  const cachePath = derivativeCachePath(filename, width, format);

  const cached = await readExisting(cachePath, format);
  if (cached) return cached;

  await mkdir(path.dirname(cachePath), { recursive: true });

  const tempPath = `${cachePath}.${process.pid}-${Date.now()}.tmp`;

  try {
    const resized = sharp(resolveUploadFilePath(filename), { failOn: 'none' })
      .rotate()
      .resize({ width, withoutEnlargement: true });

    switch (format) {
      case 'avif':
        await resized.avif({ quality: 58, effort: 4 }).toFile(tempPath);
        break;
      case 'png':
        await resized.png({ compressionLevel: 9, palette: true }).toFile(tempPath);
        break;
      case 'jpeg':
        await resized.jpeg({ quality: 80, mozjpeg: true }).toFile(tempPath);
        break;
      default:
        await resized.webp({ quality: 78, effort: 4 }).toFile(tempPath);
    }

    await rename(tempPath, cachePath);
  } catch (error) {
    await rm(tempPath, { force: true });
    console.warn(`Unable to build image derivative for ${filename}:`, error);
    return null;
  }

  return readExisting(cachePath, format);
}

/** Streams a derivative file without buffering it fully in memory. */
export function streamDerivative(derivative: ImageDerivative): Response {
  const body = Readable.toWeb(createReadStream(derivative.filePath)) as ReadableStream<Uint8Array>;

  return new Response(body, {
    status: 200,
    headers: {
      'Content-Type': derivative.contentType,
      'Content-Length': String(derivative.size),
      'Cache-Control': 'private, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff'
    }
  });
}
