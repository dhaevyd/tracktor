/** The attached photos and documents, as a backup carries them: base64 by file name. */
import { readdir, readFile, unlink, writeFile } from 'fs/promises';
import { AppError, Status } from '$server/exceptions/AppError';
import { assertSafeUploadFilename, resolveUploadFilePath } from '$server/utils/file-route';

export type UploadFiles = Record<string, string>;

async function listUploads(): Promise<string[]> {
  try {
    // Names with a leading dot are caches, which are made again when needed.
    return (await readdir(resolveUploadFilePath(''))).filter((name) => !name.startsWith('.'));
  } catch (error) {
    // No folder yet: nothing was ever attached.
    if ((error as { code?: string }).code === 'ENOENT') return [];
    throw error;
  }
}

export async function readUploads(): Promise<UploadFiles> {
  const files: UploadFiles = {};
  for (const name of await listUploads()) {
    files[name] = Buffer.from(await readFile(resolveUploadFilePath(name))).toString('base64');
  }
  return files;
}

export const countUploads = async (): Promise<number> => (await listUploads()).length;

/** Throws on anything that is not a plain file name with content. */
export function assertUploadFiles(files: unknown): asserts files is UploadFiles {
  if (!files || typeof files !== 'object' || Array.isArray(files)) {
    throw new AppError('Invalid data structure', Status.BAD_REQUEST);
  }
  for (const [name, content] of Object.entries(files)) {
    assertSafeUploadFilename(name);
    if (name.startsWith('.') || typeof content !== 'string') {
      throw new AppError('Invalid filename', Status.BAD_REQUEST);
    }
  }
}

/**
 * Puts back the files that are missing here. Names are unique, so one that is already here is the same
 * file and is left alone. Returns a way to take the added ones out again.
 */
export async function restoreUploads(files: UploadFiles): Promise<() => Promise<void>> {
  const present = new Set(await listUploads());
  const added: string[] = [];
  const undo = async () => {
    for (const name of added) await unlink(resolveUploadFilePath(name));
  };
  try {
    for (const [name, content] of Object.entries(files)) {
      if (present.has(name)) continue;
      added.push(name);
      await writeFile(resolveUploadFilePath(name), Buffer.from(content, 'base64'));
    }
  } catch (error) {
    await undo().catch(() => {});
    throw error;
  }
  return undo;
}
