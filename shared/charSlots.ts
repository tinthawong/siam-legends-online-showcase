// ระบบหลายตัวละครต่อบัญชี (หน้าเลือกตัวละคร) — ค่าคงที่ + ฟังก์ชันล้วน ใช้ร่วมกัน client/server
// หลักการเก็บ: ตัวละครที่กำลังเล่น (active) อยู่ในตาราง characters เหมือนเดิมทุกอย่าง (โค้ดเดิมไม่ต้องรู้เรื่องช่อง)
//   ตัวละครอื่นเก็บเป็นก้อนในตาราง char_vault (migrations_pending/0027_char_slots.sql) · สลับ = เอาตัวที่เล่นอยู่เก็บเข้าตู้ แล้วเอาตัวที่เลือกออกมาใส่แทน
//   ทองและบัญชี (เพื่อน/ตลาด/ร้านทอง) เป็นของบัญชี ไม่ถูกสลับ · กระเป๋า/สกิล/อุปกรณ์/เบี้ย/เควส เป็นของแต่ละตัวละคร
export const CHAR_SLOT_MAX = 6;         // ช่องสูงสุด
export const CHAR_SLOT_FREE = 3;        // ช่องที่ใช้ได้ตั้งแต่แรก (ที่เหลือปลดล็อกด้วยทอง ต้องไล่ตามลำดับ)
/** ราคาปลดล็อกช่อง (ทอง) ตามเลขช่อง */
/** ค่าเปลี่ยนชื่อตัวละคร (ทอง · ผู้ใช้สั่ง 2026-10-11 · 500 ผู้ใช้สั่ง 2026-10-17) · เปลี่ยนเป็นชื่อเดิมเป๊ะ = ไม่เสีย */
export const CHAR_RENAME_COST = 500;
export const CHAR_SLOT_PRICE: Readonly<Record<number, number>> = { 4: 100, 5: 200, 6: 300 };
/** ลบตัวละครได้ทุกกี่ ms ต่อบัญชี (ผู้ใช้สั่ง 2026-11-01 · 3 ชม.) */
export const CHAR_DELETE_COOLDOWN_MS = 3 * 3_600_000;
/** ข้อความเวลาที่เหลือ เช่น "2 ชม. 15 นาที" */
export const cooldownText = (ms: number): string => { const m = Math.max(1, Math.ceil(ms / 60_000)), h = Math.floor(m / 60); return h ? `${h} ชม.${m % 60 ? ` ${m % 60} นาที` : ""}` : `${m} นาที`; };

export type SlotState = "filled" | "empty" | "locked";
export interface SlotInfo {
  slot: number;                 // 1–6
  state: SlotState;
  name?: string; level?: number; exp?: number; cls?: string | null;
  gender?: string; hair?: string; eyes?: string;
  map?: string; updatedAt?: number;
  price?: number;               // ช่องล็อก: ราคาทอง
  clash?: boolean;              // ตัวในตู้ที่ชื่อชนกับตัวที่บัญชีอื่นเล่นอยู่ (บั๊กเก่า: สร้างตัวแรกไม่เช็กตู้) → สลับเข้าเล่นไม่ได้จนกว่าเปลี่ยนชื่อ · เปลี่ยนชื่อฟรี
}
export interface CharSlotsView {
  ready: boolean;               // ตู้เก็บตัวละครพร้อมไหม (ยังไม่รัน migration = false → มีได้แค่ตัวที่เล่นอยู่)
  active: number;               // ช่องที่กำลังเล่น (ไม่มีตัวละครเลย = 0)
  unlocked: number;             // จำนวนช่องที่ปลดล็อกแล้ว
  gold: number;                 // ทองของบัญชี
  deleteReadyAt?: number;       // ลบตัวละครได้อีกครั้งเมื่อไหร่ (ms · ไม่มี/ผ่านแล้ว = ลบได้เลย · CHAR_DELETE_COOLDOWN_MS)
  slots: SlotInfo[];
}

export const slotPrice = (slot: number): number => CHAR_SLOT_PRICE[slot] ?? 0;
export const validSlot = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 1 && (n as number) <= CHAR_SLOT_MAX;

/** ปลดล็อกช่อง slot ได้ไหม (ต้องเป็นช่องถัดไปตามลำดับ · ทองพอ) */
export function unlockDecision(unlocked: number, slot: number, gold: number): { ok: boolean; reason?: string; price: number } {
  const price = slotPrice(slot);
  if (!validSlot(slot) || slot <= unlocked) return { ok: false, reason: "ช่องนี้ปลดล็อกแล้ว", price };
  if (slot !== unlocked + 1) return { ok: false, reason: `ปลดล็อกช่อง ${unlocked + 1} ก่อน`, price };
  if (!price) return { ok: false, reason: "ช่องนี้ยังไม่เปิดขาย", price };
  if (gold < price) return { ok: false, reason: `ทองไม่พอ (ขาดอีก ${(price - gold).toLocaleString("en-US")} ทอง)`, price };
  return { ok: true, price };
}

/** ข้อความ "เล่นล่าสุด" จากเวลา (ms) */
export function lastPlayedText(ts: number | undefined, now: number): string {
  if (!ts || ts <= 0) return "";
  const d0 = new Date(now), d1 = new Date(ts);
  const day = (d: Date) => Math.floor((d.getTime() + 7 * 3600_000) / 86_400_000);   // วันตามเวลาไทย
  const diff = day(d0) - day(d1);
  if (diff <= 0) { const p = (n: number) => String(n).padStart(2, "0"); const t = new Date(ts + 7 * 3600_000); return `วันนี้ ${p(t.getUTCHours())}:${p(t.getUTCMinutes())}`; }
  if (diff === 1) return "เมื่อวาน";
  return `${diff} วันก่อน`;
}
