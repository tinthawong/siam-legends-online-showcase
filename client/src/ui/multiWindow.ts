// เปิดหน้าต่างพร้อมกันได้ 2 บาน (คอมจอกว้าง): จัดเรียงข้างกันอัตโนมัติ เช่น กระเป๋า + อุปกรณ์ ไว้เทียบกัน
// ฟังก์ชันล้วน placeTwo = คำนวณระยะเลื่อนแนวนอนของแต่ละบาน (px) · ที่เหลือ (คอมเปิดใช้เมื่อ canMulti) อยู่ใน bindMultiWindow
export const MULTI_MIN_VIEWPORT = 1000;   // จอแคบกว่านี้ (มือถือ/แท็บเล็ตตั้ง) = เปิดทีละบานเหมือนเดิม
export const MULTI_GAP = 12;

/** left* = ตำแหน่ง x ของขอบซ้ายตอนยังไม่เลื่อน · w* = ความกว้าง · บานแรกอยู่ซ้าย บานที่สองอยู่ขวา · ล้นจอ = ชิดซ้ายสุดและเหลื่อมกันได้ */
export function placeTwo(vw: number, left1: number, w1: number, left2: number, w2: number, gap = MULTI_GAP): [number, number] {
  const total = w1 + w2 + gap;
  const x0 = total <= vw ? Math.round((vw - total) / 2) : 0;
  const x1 = total <= vw ? x0 + w1 + gap : Math.max(0, vw - w2);
  return [x0 - left1, x1 - left2];
}

export const canMulti = (): boolean => innerWidth >= MULTI_MIN_VIEWPORT && matchMedia("(pointer: fine)").matches;

/** จัดวางบานที่เปิดอยู่ (ตามลำดับที่เปิด) · 0–1 บาน = ล้างการเลื่อน */
export function arrange(open: HTMLElement[]): void {
  for (const p of open) p.style.translate = "";
  if (open.length < 2 || !canMulti()) return;
  const [a, b] = open.slice(-2);
  const ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect();
  if (!ra.width || !rb.width) return;
  const [da, db] = placeTwo(innerWidth, ra.left, ra.width, rb.left, rb.width);
  a.style.translate = `${da}px 0`; b.style.translate = `${db}px 0`;
}
