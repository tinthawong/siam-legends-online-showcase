// ตัวเลือกคุณภาพเอฟเฟกต์สกิลบอส: ต่ำ = อนุภาคลดครึ่ง (มือถือ) · เก็บใน localStorage ของเครื่อง (ไม่ส่ง server)
// debug: เปิดด้วย ?bossfx=debug (หรือ ?netdebug=1) → แสดง FPS + จำนวนอนุภาค/เอฟเฟกต์ที่มุมจอ ให้วัดบนมือถือเอง
import { getReduceMotion } from "../ui/devicePrefs";

export const BOSSFX_LOW_KEY = "bossfx.low";
/** เพดานอนุภาครวม (คุณภาพสูง / ต่ำ) */
export const MAX_PARTS_HIGH = 1900, MAX_PARTS_LOW = 750;

let low: boolean | null = null, forceLow = false;
export const bossFxLow = (): boolean => {
  if (low === null) { try { low = localStorage.getItem(BOSSFX_LOW_KEY) === "1"; } catch { low = false; } }
  return low || forceLow;
};
/** บังคับคุณภาพต่ำชั่วคราว (มือถือในลานบอสโลก · GameScene ตั้งตอนเข้าแมพ) ไม่แตะค่าที่ผู้เล่นตั้งไว้ */
export function setBossFxForceLow(v: boolean) { forceLow = v; }
export function setBossFxLow(v: boolean) {
  low = v;
  try { localStorage.setItem(BOSSFX_LOW_KEY, v ? "1" : "0"); } catch { /* ไม่มีที่เก็บ = ใช้แค่รอบนี้ */ }
}
export const maxParts = () => (bossFxLow() ? MAX_PARTS_LOW : MAX_PARTS_HIGH);
/** เลือกค่าตามคุณภาพ: q(สูง, ต่ำ) */
export const q = <T>(high: T, lowV: T): T => (bossFxLow() ? lowV : high);

export const bossFxDebug = (): boolean => {
  try { const p = new URLSearchParams(location.search); return p.get("bossfx") === "debug" || p.get("netdebug") === "1"; } catch { return false; }
};
/** ผู้เล่นตั้ง "ลดการเคลื่อนไหว" (หรือเครื่องตั้ง prefers-reduced-motion): ข้าม hit-stop / จอสั่นเบาลง */
export const bossFxReduced = (): boolean => { try { return getReduceMotion(); } catch { return false; } };
