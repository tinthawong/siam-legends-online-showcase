// บอท/ออโต้ต่ออัตโนมัติหลังหลุด/รีเฟรช (เช่นตอน deploy): จำสถานะ "เปิดออโต้อยู่" ใน localStorage แล้วเปิดให้ใหม่เมื่อเข้าแมพภายใน RESUME_WINDOW_MS
// เคลียร์เมื่อ: ผู้เล่นปิดออโต้เอง / server ปิดให้ (ตาย ฯลฯ) / ออกจากระบบ / ถูกเตะ (เข้าจากอุปกรณ์อื่น) · server ยังเป็นผู้ตัดสินว่าเปิดได้ไหม (ส่ง {t:"auto",on:true} เหมือนกดเอง)
const KEY = "slo.auto-resume";
/** กลับเข้าเกมเกินเวลานี้หลังออโต้ล่าสุด = ไม่เปิดต่อ (กันเปิดบอทเองตอนผู้เล่นปิดแท็บไปนานแล้วกลับมา) */
export const RESUME_WINDOW_MS = 10 * 60_000;   // ผู้ใช้สั่ง 2026-10-12 (หลุดแล้วเข้ามาใหม่ต้องให้บอททำงานต่อ · เดิม 3 นาที)
/** ชีพจรบันทึกเวลาขณะออโต้เปิดอยู่ (ms) */
export const RESUME_BEAT_MS = 20_000;

export const markAuto = (on: boolean, now: number = Date.now()): void => { try { if (on) localStorage.setItem(KEY, JSON.stringify({ at: now })); else localStorage.removeItem(KEY); } catch { /* ไม่มี storage = ข้าม */ } };
export const clearAutoResume = (): void => markAuto(false);
/** ควรเปิดออโต้ต่อไหม (เวลาล่าสุดที่เปิดอยู่ภายในหน้าต่างเวลา) */
export function shouldResumeAuto(now: number = Date.now()): boolean {
  try {
    const raw = localStorage.getItem(KEY); if (!raw) return false;
    const at = Number((JSON.parse(raw) as { at?: unknown }).at);
    return Number.isFinite(at) && now - at >= 0 && now - at <= RESUME_WINDOW_MS;
  } catch { return false; }
}
