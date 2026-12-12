// ระบบสัตว์เลี้ยง (เก็บของอัตโนมัติ) — แก้ที่นี่ที่เดียว · ไฟล์เล็ก client/server ใช้ค่าเดียวกัน
import PETS_DATA from "./data/pets.json";

/** เปิด = ผู้เล่นที่มีสัตว์เลี้ยง (คอลัมน์ characters.pet) ได้เก็บของที่ตกให้เองอัตโนมัติ · ปิด = ไม่ทำอะไร */
export const PET_ENABLED = true;
/** รัศมีเก็บของ (ช่อง · วัดจากตัวผู้เล่น) — ผู้ใช้เลือก 8 ช่อง */
export const PET_PICK_RADIUS = 8;
/** เก็บได้ครั้งละ 1 ชิ้น ทุกกี่ ms (ไม่ใช่ทันทีทั้งกอง ให้เห็นว่าสัตว์ไปเก็บทีละชิ้น) */
/** สัตว์เลี้ยงเก็บของ: ปิด (ผู้ใช้สั่ง 2026-10-18 · ของดรอปเข้ากระเป๋าทันทีแล้ว สัตว์เลี้ยงจะเอาไปช่วยอย่างอื่นภายหลัง) */
export const PET_PICKUP_ENABLED = true;   // เปิดกลับ (ผู้ใช้สั่ง 2026-10-18 ยกเลิก "ของเข้ากระเป๋าทันที")
export const PET_PICK_INTERVAL_MS = 1000;

/** ช่วงทดสอบ: ผู้เล่นที่ยังไม่มีสัตว์เลี้ยง (characters.pet ว่าง) ได้ PET_DEFAULT ให้ทุกคน · ปิดเมื่อมีระบบเติมเงิน/ช่องทางได้สัตว์จริง (เขียนคอลัมน์ pet ผ่าน server เท่านั้น) */
export const PET_DEFAULT_FOR_ALL = false;   // ผู้ใช้สั่ง 2026-10-21: เลิกแจกช้างฟรี (ไม่มีสัตว์ถาวร · ได้สัตว์จากบัตร 7 วันเท่านั้น)
export const PET_DEFAULT = "pet_01";
/** ชื่อสัตว์เลี้ยงที่ผู้เล่นตั้งเอง: ไทย/อังกฤษ/ตัวเลข/_/เว้นวรรค ยาว 1–12 ตัวอักษร (ไม่นับสระ/วรรณยุกต์) */
export const PET_NAME_RE = /^[\p{L}\p{M}\p{N}_ ]{1,30}$/u;
/** นับเฉพาะตัวอักษรจริง (สระ/วรรณยุกต์ไทยไม่นับ) ไม่เกิน 12 */
export const cleanPetName = (v: unknown): string | null => {
  if (typeof v !== "string") return null;
  const t = v.trim().replace(/\s+/g, " ");
  return PET_NAME_RE.test(t) && t.replace(/\p{M}/gu, "").length <= 12 && t.replace(/\p{M}/gu, "").length >= 1 ? t : null;
};

export type PetSheetDir = "S" | "SE" | "E" | "NE" | "N";
export interface PetDef {
  id: string; name: string; sprite: string; pickRadius?: number; product?: string; frame?: number;
  cols?: number; rows?: number; frames?: number; idleRows?: Record<PetSheetDir, number>; walkRows?: Record<PetSheetDir, number>;
  /** ย่อภาพในเกม (เรียบ ไม่ใช่ nearest) · ลอยเหนือพื้นกี่ px (โลก) */
  scale?: number; floatPx?: number;
  /** ไม่มีขายในร้าน: ได้เป็นบัตรอายุกี่วัน (รางวัล Siam Pass) · ไม่ระบุ = PET_CARD_MS (7 วัน) */
  cardDays?: number;
}   // frame = ขนาดเฟรมของแผ่นภาพ (px · ไม่ระบุ = 44 · ลิง = 48)   // sprite = โฟลเดอร์ภาพ client/public/sprites/pets/<sprite>/
export const PETS: readonly PetDef[] = PETS_DATA as PetDef[];
/** บัตรสัตว์เลี้ยงจากร้านทอง (ผู้ใช้สั่ง 2026-10-21): ซื้อแล้วเข้าช่องมอลในกระเป๋า · กดใช้ได้สัตว์ 7 วัน (มีตัวนั้นแบบมีอายุอยู่แล้ว = ต่ออีก 7 วัน) */
export const PET_CARD_MS = 7 * 86_400_000;   // ไม่มีสัตว์ถาวร (ผู้ใช้สั่ง 2026-10-21) · สัตว์ถาวรเดิมเปลี่ยนเป็น 7 วันด้วย migration 0044
export const petCardItem = (petId: string): string => `petcard_${petId}`;
/** ขนาดเฟรมของแผ่นภาพสัตว์ (11 คอลัมน์ × 17 แถว) ตามชื่อโฟลเดอร์ภาพ */
export const petFrameOf = (sprite: string): number => PETS.find((p) => p.sprite === sprite)?.frame ?? 44;
/** ผังแผ่นภาพของสัตว์ (ใช้ทั้งในเกมและหน้าต่าง UI) · แผ่นเดิม: แถว 1–8 เดิน 8 ทิศ · แถว 9–16 ยืนหายใจ 8 ทิศ (ลำดับ S,SE,E,NE,N,NW,W,SW) */
export interface PetSheet { frame: number; cols: number; rows: number; idleSouthRow: number; idleFrames: number; scale: number; floatPx: number; custom: PetDef | null }
export const petSheetOf = (sprite: string): PetSheet => {
  const d = PETS.find((p) => p.sprite === sprite), frame = d?.frame ?? 44;
  if (d?.idleRows && d.walkRows) return { frame, cols: d.cols ?? 9, rows: d.rows ?? 11, idleSouthRow: d.idleRows.S, idleFrames: d.frames ?? 9, scale: d.scale ?? 1, floatPx: d.floatPx ?? 0, custom: d };
  return { frame, cols: 11, rows: 17, idleSouthRow: 9, idleFrames: 9, scale: 1, floatPx: 0, custom: null };
};
/** อายุบัตรของสัตว์ตัวนี้ (ms) */
export const petCardMsOf = (id: string): number => { const d = PETS.find((p) => p.id === id)?.cardDays; return d ? d * 86_400_000 : PET_CARD_MS; };
export const petById = (id: unknown): PetDef | undefined => (typeof id === "string" ? PETS.find((p) => p.id === id) : undefined);
export const petRadiusOf = (id: string): number => Math.min(PET_PICK_RADIUS, petById(id)?.pickRadius ?? PET_PICK_RADIUS);
