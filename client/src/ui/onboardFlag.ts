// หน้าเลือกเส้นทาง (ผู้เล่นใหม่ / ผู้ชำนาญ MMORPG) ตอนเข้าเกมครั้งแรก = ค่าเริ่มต้น · ?onboard=0 = ปิด (ข้าม เข้าเกมเหมือนเดิม)
// ตรรกะล้วนและเล็ก ไม่ import CSS/ภาพ: main.ts เรียกได้โดยไม่ลากหน้านี้เข้ามา (ตัวหน้าโหลดด้วย dynamic import เฉพาะเมื่อเข้าเงื่อนไข) · แบบเดียวกับ skillUiEnabled/worldMapEnabled
export const onboardEnabled = (search: string): boolean => {
  try { return new URLSearchParams(search).get("onboard") === "1"; } catch { return false; }   // ผู้ใช้สั่งเอาหน้าเลือกเส้นทางออก (2026-10-12): ปิดเป็นค่าเริ่มต้น · ?onboard=1 = เปิดกลับมาเพื่อทดสอบ
};

/** ถามเฉพาะตัวละคร Lv.1 EXP 0 (ตัวละครที่เล่นไปแล้วไม่ถูกถาม ไม่ว่าจะเคยเลือกหรือไม่) — เช็กก่อน import หน้าเลือก */
export const onboardEligible = (ch: { level: number; exp: number }): boolean => ch.level === 1 && ch.exp === 0;

// ---- ค่าที่ผู้เล่นเลือก (ขั้น A บันทึกไว้) — ไฟล์นี้เล็กไม่มีข้อความหน้าจอ: main.ts อ่านได้โดยไม่ลากหน้าเลือก/บอทเข้า main chunk ----
export type Path = "newbie" | "veteran";
export const isPath = (v: unknown): v is Path => v === "newbie" || v === "veteran";
/** key ต่อบัญชี (เครื่องเดียวหลายบัญชีไม่ใช้ค่าร่วมกัน) */
export const pathKey = (userId: string): string => `onboardPath.${userId}`;
export interface StorageLike { getItem(k: string): string | null; setItem(k: string, v: string): void }
export const safeStorage = (): StorageLike | null => { try { return typeof localStorage === "undefined" ? null : localStorage; } catch { return null; } };
/** getter สำหรับขั้น B: ค่าที่เลือกไว้ของบัญชีนี้ (localStorage ซิงก์) · null = ยังไม่เคยเลือก/ไม่ถูกถาม = ถือเป็นเหมือนเดิมทุกอย่าง */
export function getOnboardPath(userId: string, storage: StorageLike | null = safeStorage()): Path | null {
  try { const v = storage?.getItem(pathKey(userId)); return isPath(v) ? v : null; } catch { return null; }
}
