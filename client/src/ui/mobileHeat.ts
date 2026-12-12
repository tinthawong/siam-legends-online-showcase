// มือถือร้อนเร็ว (ผู้ใช้สั่ง 2026-10-30 "2 3 เลย"):
//   2) ไม่ได้แตะจอเกิน IDLE_MS (เช่นเปิดบอทฟาร์มทิ้งไว้) → จำกัด IDLE_FPS · แตะ/กดปุ่ม = กลับค่าเดิมทันที
//   3) เอฟเฟกต์ที่ค้างบนตัวนาน (ออร่าบัฟ/ผีลอย/ยันต์) วาด canvas ใหม่ทุก 2 เฟรมแทนทุกเฟรม (ตำแหน่งยังตามตัวทุกเฟรม)
// เฉพาะจอสัมผัส · PC ไม่เปลี่ยน
import { isPc } from "./liteMode";

export const IDLE_MS = 30_000, IDLE_FPS = 30;
/** ลด FPS ตอนไม่ได้แตะจอ: ปิด (ผู้ใช้สั่ง 2026-10-30 "ปรับให้มือถือเริ่มต้น 60 เฟรมเหมือนเดิม") · เปิด = true */
export const IDLE_FPS_ENABLED = false;
export const MOBILE = !isPc();

type Loop = { fpsLimit: number; hasFpsLimit: boolean; _limitRate: number };
let game: Phaser.Game | null = null, base = 0, idle = false, last = performance.now(), started = false;

function apply() {
  if (!game) return;
  const lp = game.loop as unknown as Loop;
  const lim = idle ? (base > 0 ? Math.min(base, IDLE_FPS) : IDLE_FPS) : base;
  lp.fpsLimit = lim; lp.hasFpsLimit = lim > 0; lp._limitRate = lim > 0 ? 1000 / lim : 0;
}

/** FPS ที่ฉากต้องการ (0 = ไม่จำกัด) · ตอนไม่ได้แตะจอจะจำกัดต่ำกว่านี้อีก */
export function setBaseFps(g: Phaser.Game, lim: number) { game = g; base = lim; apply(); }

/** เริ่มนับเวลาไม่ได้แตะจอ (เรียกครั้งเดียวตอนสร้างเกม) */
export function initIdleFps(g: Phaser.Game) {
  game = g;
  if (!MOBILE || !IDLE_FPS_ENABLED || started) return;
  started = true;
  const wake = () => { last = performance.now(); if (idle) { idle = false; apply(); } };
  for (const ev of ["pointerdown", "touchstart", "keydown", "wheel"]) window.addEventListener(ev, wake, { capture: true, passive: true });
  window.setInterval(() => { if (!idle && performance.now() - last > IDLE_MS) { idle = true; apply(); } }, 1000);
}
export const idleFpsOn = (): boolean => idle;

let frame = 0, lowFps = false, lowUntil = 0;
/** นับเฟรม (เรียกต้น update ของเอฟเฟกต์ทุกเฟรม) · ทุก 32 เฟรมเช็ก FPS จริง: ต่ำกว่า 45 = โหมดเฟรมต่ำ (ค้างอย่างน้อย 10 วิ กันสลับไปมา) · พ้นแล้ว FPS เกิน 55 = กลับปกติ */
export function heatTick() {
  frame++;
  if ((frame & 31) !== 0 || !game) return;
  const f = game.loop.actualFps, now = performance.now();
  if (f < 45) { lowFps = true; lowUntil = now + 10_000; }
  else if (lowFps && now > lowUntil && f > 55) lowFps = false;
}
/** โหมดเฟรมต่ำ (FPS จริงต่ำกว่า 45 · ตรวจ FPS ตก 2026-11-15) */
export const lowFpsOn = (): boolean => lowFps;
/** เอฟเฟกต์ที่วาดผืนผ้าใบใหม่ทุกเฟรม (ท่าสกิลของเรา): โหมดเฟรมต่ำ = วาดเว้นเฟรม ทุกเครื่อง · ปกติ = ทุกเฟรม */
export const lowDraw = (n = 0): boolean => !lowFps || ((frame + n) & 1) === 0;
/** เฟรมนี้วาดเอฟเฟกต์ค้างตัวใหม่ไหม · มือถือ = เว้นเฟรม (n สลับกันให้แต่ละชิ้นไม่ตรงเฟรมเดียวกันหมด) */
export const heatDraw = (n = 0): boolean => (!MOBILE && !lowFps) || ((frame + n) & 1) === 0;   // PC: เว้นเฟรมเฉพาะโหมดเฟรมต่ำ
