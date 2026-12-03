/** After 5 failed unlocks, wait 2^(failures-5) seconds (max 60) before the next attempt. */
export class UnlockLimiter {
  private failures = 0;
  private nextAllowedAt = 0;

  constructor(private readonly now: () => number = Date.now) {}

  /** Seconds the caller must still wait, or 0. */
  retryAfterSec(): number {
    const ms = this.nextAllowedAt - this.now();
    return ms > 0 ? Math.ceil(ms / 1000) : 0;
  }

  fail(): void {
    this.failures += 1;
    if (this.failures >= 5) {
      const delay = Math.min(2 ** (this.failures - 5), 60);
      this.nextAllowedAt = this.now() + delay * 1000;
    }
  }

  success(): void {
    this.failures = 0;
    this.nextAllowedAt = 0;
  }
}
