// ซิงก์ขนาดจริงของจอกับแคนวาส/กล้อง Phaser (มือถือจริง: เบราว์เซอร์ในแอป Messenger/LINE/Facebook รายงาน innerWidth/innerHeight ผิดหรือไม่ยิง resize
// ทำให้แคนวาสเล็กกว่าจอ เห็นแมพครึ่งจอแต่ HUD เต็มจอ) · Phaser (โหมด RESIZE) วัดขนาดพาเรนต์เฉพาะตอนมี event resize
// วิธีแก้: ถือ "ขนาดของคอนเทนเนอร์จริง" (getBoundingClientRect ของ #game ที่ fixed inset 0) เป็นความจริง แล้วตรวจซ้ำจาก
//   resize / orientationchange (หน่วงหลายช่วง) / visualViewport resize+scroll / ResizeObserver / pageshow / visibilitychange / load / ตอนเข้าแมพ + นาฬิกาปลุกทุก 1 วินาที
// ไม่ตรง (แคนวาสหรือขนาดเกมต่างจากคอนเทนเนอร์เกิน 1px) = สั่ง Phaser วัดใหม่ทันที แล้ว GameScene.fitZoom คำนวณซูม/ขอบเขตกล้องใหม่ผ่านเหตุการณ์ resize ของ scale
import type Phaser from "phaser";
import { DPR_K, HIDPI, DPR } from "./hidpi";

/** ขนาดที่เกมควรมี (พิกเซลของแคนวาส) จากคอนเทนเนอร์จริง · hidpi = คูม DPR */
export function wantedSize(box: { width: number; height: number }, k: number): { w: number; h: number } {
  return { w: Math.max(1, Math.round(box.width * k)), h: Math.max(1, Math.round(box.height * k)) };
}
/** ต่างกันเกิน tol พิกเซลหรือไม่ */
export const sizeMismatch = (a: { w: number; h: number }, b: { w: number; h: number }, tol = 1): boolean => Math.abs(a.w - b.w) > tol || Math.abs(a.h - b.h) > tol;

export interface ViewportSync { kick(): void; destroy(): void; fixes: number; checks: number }

export function bindViewportSync(game: Phaser.Game, opts: { container?: HTMLElement | null; watchdogMs?: number } = {}): ViewportSync {
  const box = () => (opts.container ?? game.canvas?.parentElement ?? document.getElementById("game"))?.getBoundingClientRect();
  const st: ViewportSync = { kick: () => check(), destroy: () => {}, fixes: 0, checks: 0 };
  const timers = new Set<number>();
  function check() {
    st.checks++;
    const b = box(), cv = game.canvas;
    if (!b || !cv || b.width < 1 || b.height < 1) return;
    const want = wantedSize(b, HIDPI ? DPR : 1);
    const have = { w: game.scale.width, h: game.scale.height };
    const cssW = cv.getBoundingClientRect().width, cssH = cv.getBoundingClientRect().height;
    const canvasOff = Math.abs(cssW - b.width) > 1.5 || Math.abs(cssH - b.height) > 1.5;   // แคนวาสบนจอไม่เต็มคอนเทนเนอร์ (เช่นครึ่งจอ)
    if (!sizeMismatch(have, want) && !canvasOff) return;
    st.fixes++;
    if (HIDPI) game.scale.resize(want.w, want.h); else game.scale.refresh();
    // refresh ไม่ได้ผล (พาเรนต์รายงานขนาดผิด) → บังคับขนาดตรง ๆ
    const after = { w: game.scale.width, h: game.scale.height };
    if (sizeMismatch(after, want)) game.scale.resize(want.w, want.h);
  }
  const later = (ms: number) => { const id = window.setTimeout(() => { timers.delete(id); check(); }, ms); timers.add(id); };
  const burst = () => { check(); for (const ms of [60, 200, 500, 1200, 2500]) later(ms); };   // หมุนจอ/แถบ URL ยุบ: ขนาดนิ่งช้ากว่าเหตุการณ์
  const vv = window.visualViewport;
  const ro = typeof ResizeObserver === "function" ? new ResizeObserver(() => check()) : null;
  const el = opts.container ?? game.canvas?.parentElement ?? document.getElementById("game");
  if (ro && el) ro.observe(el);
  const on: [EventTarget, string][] = [[window, "resize"], [window, "orientationchange"], [window, "pageshow"], [window, "load"], [document, "visibilitychange"]];
  if (vv) on.push([vv, "resize"], [vv, "scroll"]);
  for (const [t, n] of on) t.addEventListener(n, burst);
  const dog = window.setInterval(check, opts.watchdogMs ?? 1000);
  burst();
  st.destroy = () => { for (const [t, n] of on) t.removeEventListener(n, burst); ro?.disconnect(); clearInterval(dog); for (const id of timers) clearTimeout(id); timers.clear(); };
  (window as unknown as { __vsync?: ViewportSync }).__vsync = st;
  void DPR_K;
  return st;
}
