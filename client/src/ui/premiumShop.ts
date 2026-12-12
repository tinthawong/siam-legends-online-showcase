export interface PayHook { title?: string; doneStep?: string; doneToast: string; onPaid: () => void }

export function mountPremiumShop(deps: { getToken: () => Promise<string | null>; toast: (s: string) => void; onGold?: (gold: number) => void; getMoney?: () => number; playerName?: () => string }) {
  const open = (tab?: string): void => { void tab; deps.toast("ระบบนี้ไม่มีในฉบับเผยแพร่"); };
  const sync = (): void => {};
  const afterCheckout = (ok: boolean, ref?: string): void => { void ok; void ref; };
  const payOrder = (ref: string, pp: unknown, hook: PayHook): void => { void ref; void pp; void hook; open(); };
  return { open, openShop: () => open("shop"), afterCheckout, payOrder, sync, setGold(g: number) { deps.onGold?.(g); } };
}
