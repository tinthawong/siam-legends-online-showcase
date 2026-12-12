// ช่องเซิร์ฟเวอร์เกมที่เลือกอยู่ (จำในเครื่อง · Net ใส่ ?ch= ทุกครั้งที่ต่อ) — ตัวจริงตรวจที่ Worker (shared/channelConfig.ts)
import { DEFAULT_CHANNEL, normChannel, parseRoom } from "../../shared/channelConfig";

const KEY = "channel";
export function getChannel(): number {
  try { return normChannel(localStorage.getItem(KEY) ?? DEFAULT_CHANNEL); } catch { return DEFAULT_CHANNEL; }
}
/** กดเลือกช่องเองจากปุ่ม CH ในรอบเปิดเกมนี้หรือยัง (ยัง = server พาไปช่องปาร์ตี้/ช่องคนน้อยสุดทุกครั้งที่เข้าแมพ · เลือกแล้ว = อยู่ช่องนั้นต่อ) */
let manual = (() => { try { return localStorage.getItem(KEY) !== null; } catch { return false; } })();   // ผู้ใช้สั่ง 2026-10-21: รีเกม = กลับช่องเดิมที่จำไว้ (ไม่สุ่มช่องใหม่)
export const channelChosen = (): boolean => manual;
/** ย้ายแมพ (ไม่ใช่สลับช่อง): เลิกถือว่าเลือกช่องเอง → server รวมเข้าช่องต่ำสุดที่คนไม่เกิน SOFT_CAP (ลดจำนวนห้องที่ตื่นค้าง) */
export const clearChannelChoice = () => { manual = false; };
/** keep = ย้ายแมพคงช่องเดิม (server จะรวมเข้าช่องที่มีคนถ้าช่องนั้นในแมพใหม่ว่าง) · ไม่ใช่ = เลือก/สลับช่องเอง ไปช่องนั้นตรง ๆ */
let keepOnly = false;
export const channelKeepOnly = (): boolean => keepOnly;
export function setChannel(ch: number, keep = false) { current = 0; manual = true; keepOnly = keep; try { localStorage.setItem(KEY, String(normChannel(ch))); } catch { /* ไม่มีที่เก็บ: ข้าม */ } }
/** ช่องที่อยู่จริงตอนนี้ (server อาจพาไปช่องอื่นเมื่อช่องที่เลือกเต็ม) · ช่องที่เลือกเก็บในเครื่องไม่เปลี่ยน จึงไม่ย้ายถาวรไปช่องล้น */
let current = 0;
let enteredAt = 0;
/** เวลาที่เข้าห้อง (แมพ/ช่อง) ล่าสุด · หน้าเลือกช่องนับถอยหลังย้ายช่องจากเวลานี้ */
export const channelEnteredAt = (): number => enteredAt;
/** เข้าห้องสำเร็จ: ยังไม่เคยเลือกช่องในรอบนี้ (เข้าเกมใหม่ = server สุ่มช่องให้) → จำช่องนั้นเป็นช่องของรอบนี้
 *  เน็ตหลุดต่อใหม่/ออกจากดันเจี้ยน (ไม่มีช่องในข้อความ warp) จึงกลับช่องเดิม ไม่ถูกสุ่มช่องใหม่ */
export const setCurrentChannel = (ch: number) => {
  current = normChannel(ch); enteredAt = Date.now();
  manual = true; keepOnly = false;   // ผู้ใช้สั่ง 2026-10-21 "รีเกมหรือค้างอยู่ ch ไหน แชแนลนั้น": จำช่องที่อยู่จริง · หลุดต่อใหม่/รีเฟรช = ช่องเดิม (เต็ม = server พาไปช่องอื่น)
  try { localStorage.setItem(KEY, String(current)); } catch { /* ไม่มีที่เก็บ: ข้าม */ }
  // เดิม: ไม่ถือว่าเลือกเอง (ผู้ใช้สั่ง 2026-10-19: เดินผ่านประตู/หลุดต่อใหม่ = ไปช่องคนน้อยสุด/ช่องปาร์ตี้ใหม่ทุกครั้ง)
};
export const getCurrentChannel = (): number => current || getChannel();
/** ชื่อแมพ (+ " · CHn" เมื่อไม่ใช่ช่อง 1) จากชื่อห้องที่ ChatHub รายงาน */
export function roomLabel(room: string | null, nameOf: (mapId: string) => string): string {
  if (!room) return "";
  const { map, ch } = parseRoom(room);
  const n = nameOf(map);
  return n && ch > 1 ? `${n} · CH${ch}` : n;
}
