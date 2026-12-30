/** The app's own Android plugin (`mobile/android/.../GloveboxPlugin.java`). */
import { registerPlugin } from '@capacitor/core';

export interface GloveboxPlugin {
  dbRun(options: { sql: string; params: unknown[] }): Promise<void>;
  dbQuery(options: { sql: string; params: unknown[] }): Promise<{ rows: unknown[][] }>;
  fileWrite(options: { name: string; data: string }): Promise<void>;
  fileRead(options: { name: string }): Promise<{ data: string }>;
  fileRemove(options: { name: string }): Promise<void>;
  fileList(): Promise<{ names: string[] }>;
  /** Rolls back a transaction left open by a page that was reloaded. */
  dbReset(): Promise<void>;
  /** Collects, piece by piece, the file that `saveDocument` will write. */
  stashWrite(options: { data: string; first: boolean }): Promise<void>;
  /** Lets the user pick where to save. */
  saveDocument(options: { name: string; mime: string }): Promise<{ saved: boolean }>;
  openFile(options: { name: string }): Promise<{ opened: boolean }>;
  /** Colour of the strips behind the status and navigation bars. */
  setBarColor(options: { color: string }): Promise<void>;
  /** Hides the screen from screenshots and the recent-apps preview. */
  setSecure(options: { on: boolean }): Promise<void>;
  lockAvailable(): Promise<{ available: boolean }>;
  unlock(options: { title: string }): Promise<{ ok: boolean }>;
  /** Resolves when the server screen closes. */
  openServer(options: {
    url: string;
  }): Promise<{ action: 'change' | 'unreachable' | 'exit' | 'reopen' }>;
}

export const native = registerPlugin<GloveboxPlugin>('Glovebox');

export const toBase64 = (bytes: Uint8Array) => {
  let text = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(text);
};
export const fromBase64 = (text: string) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
