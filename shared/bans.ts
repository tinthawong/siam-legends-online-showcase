export interface Ban { until: number; reason: string; char: string }
export const BANS: Readonly<Record<string, Ban>> = {};

export function banText(uid: string | null | undefined, now = Date.now()): string | null {
  void uid; void now;
  return null;
}
