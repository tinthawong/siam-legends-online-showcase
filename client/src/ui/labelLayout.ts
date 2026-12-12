// จัดป้ายชื่อไม่ให้ทับกัน (ผู้ใช้แจ้ง 2026-11-04: ในเมืองคนยืนเรียงกัน/ขี่ช้างเผือก ชื่อ+กิลด์+ฉายา+หลอดเลือดซ้อนกันอ่านไม่ออก)
// ฟังก์ชันล้วน (ไม่แตะ DOM) · ทดสอบที่ tools/test_label_layout.ts
// • ป้ายที่ "ตรึง" (ตัวเอง/เป้าหมาย/NPC) วางก่อนที่ตำแหน่งเดิมเสมอ
// • ที่เหลือเรียงจากตัวที่อยู่หน้า (y โลกมาก = วาดทับ) ไปหลัง: ตัวหน้าได้ที่เดิมก่อน ตัวหลังถูกเลื่อนไปช่องว่างที่ใกล้ที่สุด
//   (ลงล่างได้ไกลกว่าขึ้นบน · เท่ากันเลือกลง · ช่องเดิมของรอบก่อนได้แต้มพิเศษกันป้ายสลับไปมา)
// • เทียบเฉพาะป้ายที่ซ้อนแนวนอนกัน (เรียงตามขอบซ้ายแล้วกวาด) → งานจริง ≈ O(n log n + n·k) k = ป้ายข้างเคียง
export interface LabelBox {
  /** กึ่งกลางแนวนอน (px จอ) */ x: number;
  /** ขอบบน ก่อนเลื่อน (px จอ) */ y: number;
  w: number; h: number;
  /** ลำดับความลึก (y โลก) มาก = อยู่หน้า */ depth: number;
  /** ห้ามเลื่อน */ pin: boolean;
  /** ระยะเลื่อนของรอบก่อน (กันสั่น) */ prev: number;
}
export interface LayoutOpts { gap: number; maxDown: number; maxUp: number }
export const LAYOUT_DEFAULT: LayoutOpts = { gap: 1, maxDown: 5, maxUp: 1.5 };   // maxDown/maxUp = เท่าของความสูงป้าย

/** คืนระยะเลื่อนแนวตั้ง (px · บวก = ลง) ของแต่ละป้ายลงใน out · count = ใช้แค่ count ตัวแรกของ boxes (พูลที่ใช้ซ้ำ) */
export function layoutLabels(boxes: readonly LabelBox[], out: number[], opts: LayoutOpts = LAYOUT_DEFAULT, count = boxes.length): number[] {
  const n = Math.min(count, boxes.length);
  out.length = n;
  const order: number[] = [];
  for (let i = 0; i < n; i++) { out[i] = 0; order.push(i); }
  order.sort((a, b) => {
    const A = boxes[a], B = boxes[b];
    if (A.pin !== B.pin) return A.pin ? -1 : 1;
    return B.depth - A.depth || a - b;
  });
  // ป้ายที่วางแล้ว: เก็บเป็นช่วงแนวนอน เรียงตามขอบซ้าย (แทรกแบบ binary search)
  const pl: number[] = [], pr: number[] = [], pt: number[] = [], pb: number[] = [];
  const insert = (l: number, r: number, t: number, b: number) => {
    let lo = 0, hi = pl.length;
    while (lo < hi) { const m = (lo + hi) >> 1; if (pl[m] < l) lo = m + 1; else hi = m; }
    pl.splice(lo, 0, l); pr.splice(lo, 0, r); pt.splice(lo, 0, t); pb.splice(lo, 0, b);
  };
  let maxW = 0;
  const near: number[] = [];   // ดัชนีป้ายที่วางแล้วซึ่งซ้อนแนวนอนกับป้ายนี้
  const free = (t: number, b: number) => { for (const j of near) if (t < pb[j] && b > pt[j]) return false; return true; };
  for (const i of order) {
    const B = boxes[i], l = B.x - B.w / 2, r = B.x + B.w / 2, g = opts.gap;
    if (B.w <= 0 || B.h <= 0) { out[i] = 0; continue; }
    near.length = 0;
    // ป้ายที่วางแล้วขอบซ้าย < r และขอบซ้าย > l - maxW (กว้างสุดที่เคยวาง) เท่านั้นที่อาจซ้อน
    let lo = 0, hi = pl.length;
    while (lo < hi) { const m = (lo + hi) >> 1; if (pl[m] <= l - maxW) lo = m + 1; else hi = m; }
    for (let j = lo; j < pl.length && pl[j] < r; j++) if (pr[j] > l) near.push(j);
    let dy = 0;
    if (!B.pin && near.length && !free(B.y, B.y + B.h)) {
      const up = -opts.maxUp * B.h, down = opts.maxDown * B.h, keep = B.h * 0.4;
      const cand: number[] = [B.prev];
      for (const j of near) { cand.push(pb[j] + g - B.y, pt[j] - g - B.h - B.y); }
      let best = NaN, bestCost = Infinity;
      for (const c of cand) {
        if (c < up || c > down) continue;
        if (!free(B.y + c, B.y + c + B.h)) continue;
        const cost = (c < 0 ? -c * 1.6 : c) - (Math.abs(c - B.prev) < 2 ? keep : 0);   // ขึ้นบน = ไปทับตัวละครตัวเอง → แพงกว่า
        if (cost < bestCost - 1e-6) { bestCost = cost; best = c; }
      }
      dy = Number.isNaN(best) ? 0 : best;   // ไม่มีช่องว่างในระยะ: คงที่เดิม (ยอมซ้อน)
    }
    out[i] = dy;
    insert(l, r, B.y + dy, B.y + dy + B.h);
    if (B.w > maxW) maxW = B.w;
  }
  return out;
}
