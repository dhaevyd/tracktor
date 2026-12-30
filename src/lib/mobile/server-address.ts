export type ParsedAddress =
  | { ok: true; url: string; insecure: boolean }
  | { ok: false; reason: 'empty' | 'invalid' | 'insecure-public' };

/** Hosts on a home network or Tailscale, where plain http is accepted. */
function isHomeHost(host: string): boolean {
  if (host === 'localhost' || host.endsWith('.local')) return true;
  const ipv4 = host.match(/^(\d+)\.(\d+)\.(\d+)\.(\d+)$/);
  if (ipv4) {
    const [a, b] = [Number(ipv4[1]), Number(ipv4[2])];
    return (
      a === 10 ||
      a === 127 ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 100 && b >= 64 && b <= 127)
    );
  }
  return !host.includes('.') && !host.startsWith('[');
}

export function parseServerAddress(input: string): ParsedAddress {
  const text = input.trim();
  if (!text) return { ok: false, reason: 'empty' };

  const hasScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(text);
  let url: URL;
  try {
    url = new URL(hasScheme ? text : `https://${text}`);
  } catch {
    return { ok: false, reason: 'invalid' };
  }
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) {
    return { ok: false, reason: 'invalid' };
  }
  // Without a scheme, home-network hosts are almost always plain http.
  if (!hasScheme && isHomeHost(url.hostname)) url.protocol = 'http:';

  const insecure = url.protocol === 'http:';
  if (insecure && !isHomeHost(url.hostname)) return { ok: false, reason: 'insecure-public' };

  return { ok: true, url: url.origin + url.pathname.replace(/\/+$/, ''), insecure };
}

export const healthUrl = (url: string) => `${url}/api/health`;

export function isHealthReply(status: number, body: unknown): boolean {
  if (status !== 200) return false;
  let data = body;
  if (typeof data === 'string') {
    try {
      data = JSON.parse(data);
    } catch {
      return false;
    }
  }
  return (
    typeof data === 'object' && data !== null && (data as { status?: unknown }).status === 'ok'
  );
}
