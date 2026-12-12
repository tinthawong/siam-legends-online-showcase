// ให้หน้าต่าง UI พอดีจอเกมเสมอ (แพ็ก referral_ui "แก้หลังเอาเข้าเกม: หน้าต่างล้นจอ" · ผู้ใช้สั่ง 2026-11-03 ใช้วิธีเดียวกันทุกหน้าต่าง)
// ความสูงจริงของพื้นที่เกม = #game (fixed inset 0 · viewportSync.ts ถือเป็นความจริง) ไม่เชื่อ 100vh/100dvh ของเบราว์เซอร์
//   (แอปในมือถือ/แถบ URL ยุบ/ตัวติดตั้ง PC รายงาน vh ไม่ตรงกับจอเกม → หน้าต่างสูงเกินจอ ป้ายชื่อโดนตัด ขอบล่างหาย)
// ใช้สองทาง:
//   1) ตัวแปร CSS --game-vh บน <html> (px) · CSS ของหน้าต่างใช้ var(--game-vh, 100dvh) แทน 100dvh ได้ทันที (ขนาดเดิมทุกอย่าง แค่เปลี่ยนแหล่งความสูง)
//   2) fitWindow(win, {margin}) ตั้ง win.style.maxHeight = ความสูงเกม / scale ของ UI - margin (+ --fit-h · คลาส fit-short เมื่อเตี้ยกว่า short)
// คำนวณใหม่ทุก resize / หมุนจอ (หน่วงหลายช่วง) / visualViewport resize / ขนาด #game เปลี่ยน
type Sub = () => void;
const subs = new Set<Sub>();
let bound = false, raf = 0;

export const gameRoot = (): HTMLElement => document.getElementById("game") ?? document.documentElement;
/** ความสูงพื้นที่เกม (CSS px) · #game ยังไม่มี/ซ่อน = ขนาดหน้าต่าง · ไม่เกินพื้นที่ที่มองเห็นจริง (visualViewport ไม่นับซูมนิ้ว) */
export function gameAreaH(): number {
  const r = gameRoot();
  let h = r.clientHeight > 0 ? r.clientHeight : document.documentElement.clientHeight || innerHeight;
  if (innerHeight > 0) h = Math.min(h, innerHeight);
  const vv = window.visualViewport;
  if (vv && vv.height > 0 && (vv.scale ?? 1) <= 1.001) h = Math.min(h, vv.height);
  return Math.max(1, Math.round(h));
}

function update() {
  raf = 0;
  document.documentElement.style.setProperty("--game-vh", `${gameAreaH()}px`);
  for (const f of subs) f();
}
const kick = () => { if (!raf) raf = requestAnimationFrame(update); };
/** เริ่มเฝ้าขนาดจอเกม (เรียกซ้ำได้) · ตั้ง --game-vh ทันที */
export function bindGameVh(): void {
  if (bound) { kick(); return; }
  bound = true;
  addEventListener("resize", kick);
  addEventListener("orientationchange", () => { kick(); for (const ms of [120, 400, 1000]) setTimeout(kick, ms); });   // หมุนจอ: ขนาดนิ่งช้ากว่าเหตุการณ์
  window.visualViewport?.addEventListener("resize", kick);
  if (typeof ResizeObserver === "function") {
    const ro = new ResizeObserver(kick);
    ro.observe(document.documentElement);
    const g = document.getElementById("game"); if (g) ro.observe(g);
    else addEventListener("load", () => { const g2 = document.getElementById("game"); if (g2) ro.observe(g2); }, { once: true });
  }
  update();
}

export interface FitOpts {
  /** ระยะที่หักจากความสูงเกม (px · รวมส่วนป้ายชื่อ/ปุ่มปิดที่ยื่นเหนือกรอบ) · ค่าเริ่มต้น 40 */
  margin?: number | (() => number);
  /** ค่า scale ที่เกมขยาย UI หน้าต่างนี้ (ไม่มี = 1) */
  scale?: () => number;
  /** ความสูงที่ใช้ได้ต่ำกว่านี้ = ใส่คลาส fit-short (จอเตี้ย) */
  short?: number;
  onFit?: (avail: number) => void;
  /** false = เลย์เอาต์นี้ไม่จำกัดความสูง (เช่น ภาชนะเลื่อนทั้งหน้าบนมือถือแนวตั้ง) → ล้าง max-height */
  when?: () => boolean;
}
/** ตั้ง max-height ของหน้าต่างจากความสูงจอเกมจริง · คืนฟังก์ชันเลิกเฝ้า */
export function fitWindow(win: HTMLElement, o: FitOpts = {}): () => void {
  const f = () => {
    if (o.when && !o.when()) { win.style.maxHeight = ""; win.style.removeProperty("--fit-h"); win.classList.remove("fit-short"); return; }
    const s = Math.max(0.1, o.scale?.() || 1);
    const m = typeof o.margin === "function" ? o.margin() : o.margin ?? 40;
    const avail = Math.max(160, Math.floor(gameAreaH() / s - m));
    win.style.maxHeight = `${avail}px`;
    win.style.setProperty("--fit-h", `${avail}px`);
    if (o.short) win.classList.toggle("fit-short", avail < o.short);
    o.onFit?.(avail);
  };
  bindGameVh();
  subs.add(f); f();
  return () => { subs.delete(f); };
}
