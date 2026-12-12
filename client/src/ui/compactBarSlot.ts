// วางแถบลอย (เช่นแถบบอทฟาร์ม) บน compact-hud ให้ไม่ทับสิ่งใด: ตรรกะล้วน ไม่มี DOM
// สแกนจากบนลงล่าง (ก้าวละ 4px) ที่ x หลายค่า (เริ่มจากกลาง) ตัวแรกที่ห่างทุกกรอบอย่างน้อย GAP · ไม่มีที่ว่างเลย = ที่ทับน้อยสุด
export type Rect = [number, number, number, number];   // [ซ้าย, บน, ขวา, ล่าง]
export const COMPACT_BAR_GAP = 4;
const overlap = (a: Rect, b: Rect, g: number) => Math.max(0, Math.min(a[2] + g, b[2]) - Math.max(a[0] - g, b[0])) * Math.max(0, Math.min(a[3] + g, b[3]) - Math.max(a[1] - g, b[1]));

export function compactBarSlot(obstacles: Rect[], vw: number, vh: number, w: number, h: number, edge = 6): { left: number; top: number; free: boolean } {
  const mid = Math.round((vw - w) / 2), xs: number[] = [];   // x ทุก 8px เรียงจากกลางจอออกไป (ชิปเควส/ปาร์ตี้มักกินกลางแถบ)
  for (let x = edge; x <= vw - edge - w; x += 8) xs.push(x);
  if (!xs.length) xs.push(mid);
  xs.sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid));
  const topMin = edge;
  let best = { left: xs[0], top: topMin, area: Infinity };
  for (let y = topMin; y + h <= vh - edge; y += 4) {
    for (const x of xs) {
      const r: Rect = [x, y, x + w, y + h];
      let area = 0; for (const o of obstacles) area += overlap(r, o, COMPACT_BAR_GAP);
      if (area === 0) return { left: x, top: y, free: true };
      if (area < best.area) best = { left: x, top: y, area };
    }
  }
  return { left: best.left, top: best.top, free: false };
}
