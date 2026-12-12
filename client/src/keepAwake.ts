// ไม่ให้หน้าจอดับระหว่างเล่น (Screen Wake Lock) · เปิดเป็นค่าเริ่มต้น ปิดได้ในหน้าตั้งค่า (เก็บใน localStorage)
// ผู้เล่นแจ้ง: ตั้งหน้าจอดับ 15 วิ มือถือดับระหว่างเล่น · ไม่รองรับ/ปฏิเสธ = เงียบ ไม่ error · ระบบปล่อย lock เองตอนแท็บถูกซ่อน → ขอใหม่ตอนกลับมาเห็น
const KEY = "keepAwake";
type Lock = { release?: () => Promise<void> | void; addEventListener?: (e: string, f: () => void) => void };
let lock: Lock | null = null, wanted = true, busy = false;

export const keepAwakePref = (): boolean => { try { return localStorage.getItem(KEY) !== "0"; } catch { return true; } };

async function acquire(): Promise<void> {
  if (!wanted || lock || busy || document.visibilityState !== "visible") return;
  const wl = (navigator as unknown as { wakeLock?: { request(t: "screen"): Promise<Lock> } }).wakeLock;
  if (!wl) return;
  busy = true;
  try {
    const l = await wl.request("screen");
    if (!wanted) { try { await l.release?.(); } catch { /* ignore */ } return; }
    lock = l; l.addEventListener?.("release", () => { lock = null; });
  } catch { /* ไม่รองรับ/ปฏิเสธ */ } finally { busy = false; }
}

function release(): void { const l = lock; lock = null; try { void l?.release?.(); } catch { /* ignore */ } }

/** เริ่มทำงาน: ผูกกับช่องติ๊กในหน้าตั้งค่า · ขอ lock ทันที และซ้ำเมื่อกลับมาเห็นแท็บ/แตะจอ (บางเบราว์เซอร์ต้องมีการแตะก่อน) */
export function initKeepAwake(box: HTMLInputElement | null): void {
  wanted = keepAwakePref();
  if (box) {
    box.checked = wanted;
    box.onchange = () => { wanted = box.checked; try { localStorage.setItem(KEY, wanted ? "1" : "0"); } catch { /* ignore */ } if (wanted) void acquire(); else release(); };
  }
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") void acquire(); });
  document.addEventListener("pointerdown", () => { if (!lock) void acquire(); }, { passive: true });
  void acquire();
}
