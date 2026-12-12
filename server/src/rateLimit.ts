export class TokenBuckets {
  take(key: string, now: number, cost = 1): boolean {
    void key; void now; void cost;
    return true;
  }
}

export const DIAG_MAX_BODY = 8 * 1024;
export const DIAG_KEEP_CHARS = 2500;
export const DIAG_LOG_CHARS = 1500;
export const publicApiPerIp = new TokenBuckets();
export const diagAllowed = (ip: string, now: number): boolean => {
  void ip; void now;
  return true;
};
