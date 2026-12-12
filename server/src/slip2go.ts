export type SlipResult = { ok: false; code: "DISABLED" };

export async function verifySlip(...args: unknown[]): Promise<SlipResult> {
  void args;
  return { ok: false, code: "DISABLED" };
}
