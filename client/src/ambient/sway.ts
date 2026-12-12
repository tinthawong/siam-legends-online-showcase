// ต้นไม้/พืชไหวตามลม (แมพมีชีวิต · สัญญา types.ts · ค่าตั้ง config.ts sway)
// หมุน img รอบฐาน (origin = จุดยึดฐานอยู่แล้ว) · ลมเป็นคลื่นต่อเนื่องตามตำแหน่ง ต้นใกล้กันไหวเป็นจังหวะเดียวกัน
// แตะแค่ rotation · ห้ามแตะ alpha (ระบบจางหลังของคุม) / origin / scale / flip · ทำเฉพาะของในกรอบกล้อง (+64)
import type Phaser from "phaser";
import type { AmbCtx, AmbLayer } from "./types";

const MARGIN = 64;
const DEG = Math.PI / 180;

interface SwayItem {
  img: Phaser.GameObjects.Image;
  /** มุมเดิมของ img (คืนค่านี้ตอนออกนอกจอ/ทำลาย) */
  base: number;
  /** มุมสูงสุด (เรเดียน) */
  amp: number;
  /** 2π / period */
  w: number;
  /** เฟสตามตำแหน่ง (คลื่นลมพัดผ่าน) */
  ph: number;
  /** เฟสลมกระโชกตาม x */
  gph: number;
  /** กรอบภาพในโลก (+ขอบ) คิดครั้งเดียว · ของไม่ขยับ */
  l: number; t: number; r: number; b: number;
  /** กำลังหมุนอยู่ (อยู่ในจอ) */
  on: boolean;
}

export function createSway(ctx: AmbCtx): AmbLayer | null {
  const cfgs = ctx.cfg.sway;
  if (!cfgs?.length || ctx.reduceMotion) return null;
  const items: SwayItem[] = [];
  for (const p of ctx.props) {
    const c = cfgs.find((s) => s.match.some((m) => p.kind.startsWith(m)));
    if (!c || !p.img) continue;
    const img = p.img;
    const dw = Math.abs(img.displayWidth), dh = Math.abs(img.displayHeight);
    // ภาพหมุนเล็กน้อย = เผื่อขอบไว้แล้วใน MARGIN
    const l = img.x - img.originX * dw - MARGIN, t = img.y - img.originY * dh - MARGIN;
    items.push({
      img, base: img.rotation, amp: c.amp * DEG, w: (Math.PI * 2) / Math.max(0.5, c.period),
      ph: p.x * 0.0045 + p.y * 0.0025 + (Math.random() - 0.5) * 0.35, gph: p.x * 0.002,
      l, t, r: l + dw + MARGIN * 2, b: t + dh + MARGIN * 2, on: false,
    });
  }
  if (!items.length) return null;
  const everyOther = ctx.level === "low";
  let frame = 0;

  const reset = (it: SwayItem) => {
    it.on = false;
    if (it.img.scene) it.img.rotation = it.base;
  };

  return {
    update(time, _dt, view) {
      if (everyOther && (++frame & 1)) return;   // ระดับต่ำ: เฟรมเว้นเฟรม
      const s = time / 1000;
      const vl = view.x, vt = view.y, vr = view.right, vb = view.bottom;
      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        if (it.r < vl || it.l > vr || it.b < vt || it.t > vb) { if (it.on) reset(it); continue; }
        const img = it.img;
        if (!img.scene) continue;   // ถูกทำลายไปแล้ว (ออกแมพ)
        it.on = true;
        const gust = 0.75 + 0.25 * Math.sin(s * 0.37 + it.gph);
        img.rotation = it.base + it.amp * Math.sin(s * it.w + it.ph) * gust;
      }
    },
    destroy() {
      for (const it of items) reset(it);
      items.length = 0;
    },
  };
}
