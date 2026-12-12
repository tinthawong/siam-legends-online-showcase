// ขีดจำกัดซูมของกล้อง: ซูมออกได้ไม่เกินค่าที่ทำให้ภาพแมพเต็มจอพอดี (ไม่เห็นพื้นหลังสีเขียวนอกขอบแมพ)
// หน่วยเดียวกับ GameScene.userZoom (พิกเซล CSS ต่อพิกเซลโลก) · view = ขนาดจอ (CSS px) · map = ขนาดแมพ (พิกเซลโลก)
/** ซูมต่ำสุด = max(กว้างจอ/กว้างแมพ, สูงจอ/สูงแมพ) · ไม่เกินซูมสูงสุด (จอเล็กกว่าแมพมากก็ยังซูมเข้าได้) */
export function minZoomFor(viewW: number, viewH: number, mapW: number, mapH: number, maxZoom: number): number {
  if (!(mapW > 0 && mapH > 0 && viewW > 0 && viewH > 0)) return 0;
  return Math.min(maxZoom, Math.max(viewW / mapW, viewH / mapH));
}
/** บีบค่าซูมให้อยู่ในช่วง [min, max] (ปัดขึ้นที่ทศนิยม 4 ตำแหน่งกันเศษที่ทำให้เห็นขอบ) */
export function clampZoom(z: number, min: number, max: number): number {
  const lo = Math.ceil(min * 10000) / 10000;
  return Math.max(lo, Math.min(max, z));
}
