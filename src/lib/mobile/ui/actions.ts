/** Things both the walkthrough and the phone panel do. */
import * as m from '$lib/paraglide/messages';
import { BackupError, createBackup, importWebExport, restoreBackup } from '../backend/backup';
import { native, toBase64 } from '../native';
import { phoneSettings } from '../settings';

export async function backUp(password: string): Promise<boolean> {
  const bytes = await createBackup(password || undefined);
  const day = new Date().toISOString().slice(0, 10);
  const PIECE = 512 * 1024;
  for (let at = 0; at < bytes.length; at += PIECE) {
    await native.stashWrite({ data: toBase64(bytes.subarray(at, at + PIECE)), first: at === 0 });
  }
  const { saved } = await native.saveDocument({
    name: `glovebox-backup-${day}.zip`,
    mime: 'application/zip'
  });
  if (saved) phoneSettings.lastBackup = Date.now();
  return saved;
}

export function problemText(error: unknown): string {
  if (error instanceof BackupError) {
    return {
      'not-a-backup': m.phone_err_not_backup,
      'newer-version': m.phone_err_newer,
      'needs-password': m.phone_err_password,
      'wrong-password': m.phone_err_wrong_password,
      damaged: m.phone_err_damaged
    }[error.problem]();
  }
  console.error(error);
  return m.phone_failed();
}

export async function restoreFrom(file: File, password: string): Promise<void> {
  await restoreBackup(new Uint8Array(await file.arrayBuffer()), password || undefined);
}

export async function importFrom(file: File, password: string): Promise<void> {
  await importWebExport(await file.text(), password || undefined);
}
