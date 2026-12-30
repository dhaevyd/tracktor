/** Same file format as `$server/services/crypto.service`, using what a WebView has. */
import { scryptAsync } from '@noble/hashes/scrypt.js';

const hex = (bytes: Uint8Array) =>
  Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
const unhex = (text: string) =>
  new Uint8Array((text.match(/../g) ?? []).map((pair) => parseInt(pair, 16)));

async function keyFor(password: string, salt: Uint8Array, usage: 'encrypt' | 'decrypt') {
  const raw = await scryptAsync(password, salt, { N: 16384, r: 8, p: 1, dkLen: 32 });
  return crypto.subtle.importKey('raw', raw as BufferSource, 'AES-GCM', false, [usage]);
}

export async function encrypt(text: string, password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(16));
  const sealed = new Uint8Array(
    await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv },
      await keyFor(password, salt, 'encrypt'),
      new TextEncoder().encode(text)
    )
  );
  const data = `${hex(sealed.slice(0, -16))}:${hex(sealed.slice(-16))}`;
  return JSON.stringify({ iv: hex(iv), salt: hex(salt), data });
}

export async function decrypt(encryptedText: string, password: string): Promise<string> {
  try {
    const { iv, salt, data } = JSON.parse(encryptedText);
    const [body, tag] = String(data).split(':');
    const plain = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: unhex(iv) },
      await keyFor(password, unhex(salt), 'decrypt'),
      unhex(body! + tag!)
    );
    return new TextDecoder().decode(plain);
  } catch {
    throw new Error('Decryption failed: Invalid password or corrupted data');
  }
}

/** Phone backups are sealed as bytes (salt, iv, ciphertext): text forms would not fit large ones. */
export async function sealBytes(bytes: Uint8Array, password: string): Promise<Uint8Array> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(16));
  const key = await keyFor(password, salt, 'encrypt');
  const sealed = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, bytes as BufferSource);
  const out = new Uint8Array(32 + sealed.byteLength);
  out.set(salt);
  out.set(iv, 16);
  out.set(new Uint8Array(sealed), 32);
  return out;
}

export async function openBytes(sealed: Uint8Array, password: string): Promise<Uint8Array> {
  const key = await keyFor(password, sealed.slice(0, 16), 'decrypt');
  const plain = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: sealed.slice(16, 32) },
    key,
    sealed.slice(32)
  );
  return new Uint8Array(plain);
}
