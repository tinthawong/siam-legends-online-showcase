// คณิตศาสตร์ซูม/เลื่อนของแผนที่โลก (ฟังก์ชันล้วน ไม่มี DOM) — พอร์ตจากต้นแบบ world_map_mock.html
// k = สเกลของภาพ · (x, y) = ตำแหน่งมุมซ้ายบนของภาพในพื้นที่แสดง (พิกเซลหน้าจอ) · Box = ขนาดพื้นที่แสดง (vw×vh) และขนาดภาพ (w×h)
export interface View { k: number; x: number; y: number }
export interface Box { vw: number; vh: number; w: number; h: number }

export const MAX_ZOOM_FACTOR = 4;   // ขยายได้สูงสุด 4 เท่าของสเกล "พอดีจอ"
export const LABEL_HIDE_K = 0.5;    // ซูมออกต่ำกว่านี้ซ่อนป้ายชื่อ เหลือเลข
export const FOCUS_K_CAP = 0.62;

export const fitScale = (b: Box): number => (b.w > 0 && b.h > 0 ? Math.min(b.vw / b.w, b.vh / b.h) : 1);
export const labelsHidden = (k: number): boolean => k < LABEL_HIDE_K;

/** ภาพเล็กกว่าพื้นที่ = อยู่กลาง · ใหญ่กว่า = ห้ามเลื่อนเกินขอบ */
export function clampView(v: View, b: Box): View {
  const w = b.w * v.k, h = b.h * v.k;
  return { k: v.k, x: w <= b.vw ? (b.vw - w) / 2 : Math.min(0, Math.max(b.vw - w, v.x)), y: h <= b.vh ? (b.vh - h) / 2 : Math.min(0, Math.max(b.vh - h, v.y)) };
}
/** ซูมรอบจุด (cx, cy) ในพื้นที่แสดง · สเกลอยู่ในช่วง [พอดีจอ, พอดีจอ × 4] */
export function zoomAt(v: View, b: Box, factor: number, cx: number, cy: number): View {
  const fit = fitScale(b), nk = Math.min(fit * MAX_ZOOM_FACTOR, Math.max(fit, v.k * factor)), r = nk / v.k;
  return clampView({ k: nk, x: cx - (cx - v.x) * r, y: cy - (cy - v.y) * r }, b);
}
/** เปิดแผนที่: เล็งไปที่จุด (px, py) ของภาพ · full = ดูทั้งภาพ · ปกติ = ใกล้พอเห็นป้าย (ไม่เกิน 0.62 เท่า หรือ 3 เท่าของพอดีจอ) */
export function focusView(b: Box, px: number, py: number, full = false): View {
  const fit = fitScale(b), k = full ? fit : Math.max(fit, Math.min(FOCUS_K_CAP, fit * 3));
  return clampView({ k, x: b.vw / 2 - px * k, y: b.vh / 2 - py * k }, b);
}
/** ระยะห่างสองนิ้ว → ตัวคูณซูม (d0 = ระยะก่อน, d1 = ระยะหลัง) · d0 = 0 ไม่ซูม */
export const pinchFactor = (d0: number, d1: number): number => (d0 > 0 && d1 > 0 ? d1 / d0 : 1);
