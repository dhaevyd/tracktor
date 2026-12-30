/** Counts login attempts per key and refuses further ones once the limit is reached. */
export class LoginThrottle {
  private entries = new Map<string, { count: number; resetAt: number }>();

  constructor(
    private readonly limit = 10,
    private readonly windowMs = 15 * 60 * 1000
  ) {}

  attempt(key: string, now = Date.now()): boolean {
    for (const [name, entry] of this.entries) {
      if (now >= entry.resetAt) this.entries.delete(name);
    }
    const entry = this.entries.get(key) ?? { count: 0, resetAt: now + this.windowMs };
    this.entries.set(key, entry);
    if (entry.count >= this.limit) return false;
    entry.count++;
    return true;
  }

  succeeded(key: string): void {
    this.entries.delete(key);
  }
}
