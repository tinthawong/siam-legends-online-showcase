// วางกล่องบัฟของตัวเองบนจอให้ "ไม่ทับ HUD เดิม" — ฟังก์ชันล้วน (รับสี่เหลี่ยมของสิ่งกีดขวางที่วัดมาแล้ว) เทสต์ในโหนดได้
// ลองตำแหน่งตามลำดับ: กลางล่าง (เหนือแถบ EXP/ปุ่ม) → กลางบน → ซ้ายกลาง → ขวากลาง แต่ละที่ขยับห่างขอบทีละ STEP จนพ้นสิ่งกีดขวาง
// ถ้าทั้งสี่จุดชน: หาช่องว่างที่มุมของสิ่งกีดขวางทุกชิ้น (pocket) เอาที่ใกล้กลางล่างสุด · ไม่มีที่ว่างเลย = ที่ทับน้อยสุด
export type Rect = [number, number, number, number];   // left, top, right, bottom
export interface Placement { left: number; top: number; overlap: number; spot: string }

const area = (a: Rect, b: Rect): number => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));
const STEP = 6, MAX_SHIFT = 260;

export function placeStatusBox(o: { vw: number; vh: number; w: number; h: number; obstacles: readonly Rect[]; edge?: number; gap?: number }): Placement {
  const { vw, vh, obstacles } = o, edge = o.edge ?? 12, gap = o.gap ?? 4;
  const w = Math.min(o.w, vw - edge * 2), h = o.h;
  const cx = Math.round((vw - w) / 2), cy = Math.round((vh - h) / 2);
  const spots: { name: string; at: (k: number) => [number, number] }[] = [
    { name: "bottom", at: (k) => [cx, vh - edge - h - k] },
    { name: "top", at: (k) => [cx, edge + k] },
    { name: "left", at: (k) => [edge + k, cy] },
    { name: "right", at: (k) => [vw - edge - w - k, cy] },
  ];
  let best: Placement | null = null;
  for (const s of spots) {
    for (let k = 0; k <= MAX_SHIFT; k += STEP) {
      const [l, t] = s.at(k);
      if (l < 0 || t < 0 || l + w > vw || t + h > vh) break;
      const box: Rect = [l - gap, t - gap, l + w + gap, t + h + gap];
      const ov = obstacles.reduce((a, r) => a + area(box, r), 0);
      if (ov === 0) return { left: l, top: t, overlap: 0, spot: s.name };
      if (!best || ov < best.overlap) best = { left: l, top: t, overlap: ov, spot: s.name };
    }
  }
  if (best && best.overlap === 0) return best;
  // ทั้งสี่จุดยึดชนหมด: ลองมุมที่ขอบสิ่งกีดขวางทุกชิ้น (ชิดขวา/ซ้าย/ล่าง/บนของมัน) × ขอบจอ → เอาช่องว่างจริงที่ใกล้จุดกลางล่างที่สุด
  const xs = new Set<number>([edge, cx, vw - edge - w]), ys = new Set<number>([edge, cy, vh - edge - h]);
  for (const r of obstacles) { xs.add(Math.round(r[2] + gap + 1)); xs.add(Math.round(r[0] - gap - 1 - w)); ys.add(Math.round(r[3] + gap + 1)); ys.add(Math.round(r[1] - gap - 1 - h)); }
  let pocket: Placement | null = null, pd = Infinity;
  for (const x of xs) for (const y of ys) {
    if (x < 0 || y < 0 || x + w > vw || y + h > vh) continue;
    const box: Rect = [x - gap, y - gap, x + w + gap, y + h + gap];
    if (obstacles.some((r) => area(box, r) > 0)) continue;
    const d = (x - cx) ** 2 + (y - (vh - edge - h)) ** 2;
    if (d < pd) { pd = d; pocket = { left: x, top: y, overlap: 0, spot: "pocket" }; }
  }
  return pocket ?? best ?? { left: cx, top: Math.max(edge, vh - edge - h), overlap: Infinity, spot: "none" };
}
