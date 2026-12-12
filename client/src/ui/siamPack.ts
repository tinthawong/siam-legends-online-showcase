export interface SiamPackState { enabled: boolean; bought: boolean; thb: number; full: number; pending?: { ref: string; pkg: string } | null }
export interface SpkPp { qr: string; thb: number; pkg?: string; to: string; name: string; expiresIn?: number }
export interface SiamPackDeps {
  getToken: () => Promise<string | null>;
  toast: (s: string) => void;
  myClass: () => string | null | undefined;
  pay: (ref: string, pp: SpkPp, onPaid: () => void) => void;
  onState?: (s: SiamPackState | null) => void;
}

export function mountSiamPack(deps: SiamPackDeps) {
  deps.onState?.(null);
  return { open(): void { deps.toast("ระบบนี้ไม่มีในฉบับเผยแพร่"); } };
}
