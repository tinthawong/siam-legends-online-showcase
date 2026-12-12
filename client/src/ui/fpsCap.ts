// จำกัด FPS บนจอรีเฟรชสูง (PC 120–240 Hz · ผู้ใช้สั่ง 2026-10-25 "อยากให้ลื่นเหมือนในมือถือ")
// เดิมเกมวาดทุกรอบรีเฟรช (165 Hz = 165 ภาพ/วิ) งานต่อวินาทีเกือบ 3 เท่าของมือถือ 60 Hz → เฟรมหลุดเป็นช่วง ๆ เห็นกระตุก
// เปิดอยู่: จอ ≥ 100 Hz วาดเว้นรอบ (ครึ่งหนึ่งของรีเฟรช เช่น 144 → 72 · 165 → ~83) สม่ำเสมอทุกเฟรม ไม่สะดุด · จอ 60 Hz ไม่เปลี่ยน
// ผู้เล่นปิดได้ในตั้งค่า (มีผลหลังรีเฟรชหน้า) · โหมดประหยัดเครื่อง 30 FPS ยังชนะเสมอ
// ค่าเริ่มต้น: มือถือเปิด · PC ปิด (ผู้ใช้สั่ง 2026-10-25) · ผู้เล่นตั้งเอง = "1"/"0"
import { isPc } from "./liteMode";
const KEY = "fpsCap";

export const fpsCapOn = (): boolean => { try { const v = localStorage.getItem(KEY); return v === "1" ? true : v === "0" ? false : !isPc(); } catch { return !isPc(); } };
export function setFpsCapOn(on: boolean): void { try { localStorage.setItem(KEY, on ? "1" : "0"); } catch { /* ไม่มีที่เก็บ */ } }

/** อัตรารีเฟรชจอโดยประมาณ (ภาพ/วิ) จากช่วงห่าง requestAnimationFrame 24 รอบ (ค่ากลาง) · วัดไม่ได้ภายใน 1.2 วิ = 60 */
export function measureRefresh(): Promise<number> {
  return new Promise((done) => {
    const ts: number[] = [];
    const timer = window.setTimeout(() => done(60), 1200);
    const f = (t: number) => {
      ts.push(t);
      if (ts.length < 25) { requestAnimationFrame(f); return; }
      window.clearTimeout(timer);
      const d = ts.slice(1).map((x, i) => x - ts[i]).sort((a, b) => a - b);
      done(1000 / (d[d.length >> 1] || 1000 / 60));
    };
    requestAnimationFrame(f);
  });
}

/** ค่า fps.limit ของ Phaser (undefined = ไม่จำกัด) · ตั้งสูงกว่าครึ่งรีเฟรชเล็กน้อย ให้ Phaser วาดทุก 2 รอบพอดี (TimeStep สะสมเวลาจนเกินช่วง limit) */
export function fpsLimitFor(hz: number, lite: boolean, liteFps: number): number | undefined {
  if (lite) return liteFps;
  if (!fpsCapOn() || hz < 100) return undefined;
  return Math.round(hz / 2) + 3;
}
