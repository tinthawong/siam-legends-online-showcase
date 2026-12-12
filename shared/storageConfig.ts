// คลังฝากของรวมของบัญชี (ทุกตัวละครในไอดีเดียวกันใช้ร่วมกัน) · ตาราง account_storage (migrations_pending/0029_account_storage.sql)
// 1 แถว = ของซ้อนกอง 1 ชนิด หรืออุปกรณ์ 1 ชิ้น · ไม่รวมเบี้ย · เควสไอเท็มฝากไม่ได้ · server ตัดสินทั้งหมด (ฝาก/เบิกเป็น D1 batch เดียว)
export const STORAGE_ENABLED = true;
export const STORAGE_MAX_ROWS = 300;
// คลังส่วนตัวของตัวละคร (ใช้ตารางเดียวกัน · เจ้าของ = `<userId>#<ช่องตัวละคร>` ไม่มี migration เพิ่ม) · สวิตช์ปิดจนเจ้าของเกมสั่งเปิด
export const CHAR_STORAGE_ENABLED = false;
export const CHAR_STORAGE_MAX_ROWS = 100;
/** NPC ผู้ดูแลคลัง (ยักษ์เฝ้าคลัง · ภาพ client/public/sprites/npcs/storage-orc) · คุยแล้ว server ส่ง storage_ui ให้ client เปิดหน้าคลัง (เหมือนช่างตีบวก) */
export const STORAGE_NPC = "npc_storage";
export type StorageScope = "shared" | "char";
/** ช่องเริ่มต้น (ก่อนขยาย) ของแต่ละคลัง */
export const storageMax = (scope: StorageScope): number => (scope === "char" ? CHAR_STORAGE_MAX_ROWS : STORAGE_MAX_ROWS);
// ขยายช่อง (ผู้ใช้สั่ง 2026-10-16: คงช่องเดิม ขยายเพิ่มได้ · ทองหรือบัตร) · ต้องรัน migrations_pending/0039_storage_v2.sql ก่อน (ยังไม่รัน = ขยาย/ฝากเบี้ยไม่ได้ ที่เหลือใช้ได้เหมือนเดิม)
export const STORAGE_EXPAND_STEP = 10;                 // ขยายครั้งละกี่ช่อง
export const STORAGE_EXPAND_GOLD = 50;                 // ราคาทองต่อครั้ง
export const STORAGE_CARD_ITEM = "storage_card";       // บัตรขยายคลังเก็บของ (ไอเท็มในกระเป๋า) ใช้แทนทอง 1 ใบ/ครั้ง
export const STORAGE_MAX_EXTRA: Record<StorageScope, number> = { shared: 100, char: 100 };   // ขยายเพิ่มได้สูงสุดกี่ช่อง (คลังรวมรวม 400 · คลังตัวละครรวม 200)
export const storageCapMax = (scope: StorageScope): number => storageMax(scope) + STORAGE_MAX_EXTRA[scope];
export const STORAGE_BEI_MAX = 50_000_000;             // เบี้ยในคลังแต่ละอันได้ไม่เกินเท่านี้ (ผู้ใช้กำหนด · 10M → 50M ผู้ใช้สั่ง 2026-11-15)
/** รหัสเจ้าของแถวในตาราง account_storage: คลังรวม = userId · คลังตัวละคร = userId#ช่อง */
export const storageOwner = (userId: string, scope: StorageScope, slot: number): string => (scope === "char" ? `${userId}#${slot}` : userId);

export const STORAGE_ERRORS: Record<string, string> = {
  NOT_READY: "คลังยังไม่เปิดใช้งาน",
  RATE_LIMITED: "ทำเร็วเกินไป รอสักครู่",
  BUSY: "กำลังทำรายการอยู่",
  BAD_REQUEST: "คำขอไม่ถูกต้อง",
  NOT_ENOUGH_ITEM: "ไม่มีของนี้ในกระเป๋า",
  NOT_ALLOWED: "ของชิ้นนี้ฝากไม่ได้",
  CARD_INSIDE: "อุปกรณ์ชิ้นนี้มีการ์ดใส่อยู่ ถอดการ์ดที่ช่างตีบวกก่อน",
  STORAGE_FULL: `คลังเต็ม (${STORAGE_MAX_ROWS} ช่อง)`,
  NOT_FOUND: "ไม่พบของในคลัง",
  BAG_FULL: "กระเป๋าอุปกรณ์เต็ม",
  MAT_FULL: "วัตถุดิบชนิดนี้ในกระเป๋าเต็มแล้ว",
  SAVE_FAILED: "บันทึกไม่สำเร็จ ลองใหม่",
  EXPAND_MAX: "ขยายช่องสูงสุดแล้ว",
  NOT_ENOUGH_GOLD: "ทองไม่พอ",
  NOT_ENOUGH_CARD: "ไม่มีบัตรขยายคลังเก็บของ",
  NOT_ENOUGH_MONEY: "เบี้ยในกระเป๋าไม่พอ",
  BEI_FULL: `เบี้ยในคลังเต็ม (สูงสุด ${STORAGE_BEI_MAX.toLocaleString("en-US")})`,
  BEI_EMPTY: "เบี้ยในคลังไม่พอ",
  TOO_FAR: "ต้องอยู่ใกล้ยักษ์เฝ้าคลังจึงจะฝาก/เบิกได้",
  ERROR: "เกิดข้อผิดพลาด",
};
