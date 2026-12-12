// สวิตช์ "เลือดมอนฟื้น" — แก้ที่นี่ที่เดียว · ไฟล์เล็ก ไม่ import ข้อมูล · เป็นค่าคงที่ที่ build เข้าโค้ด · ไม่ต้องมี migration
/**
 * เปิด = มอนที่ไม่ถูกทำดาเมจนาน REGEN_DELAY_MS เริ่มฟื้น HP จนเต็มภายใน REGEN_FULL_MS (ตัวละครตีซ้ำ = จับเวลาใหม่)
 * ปิด = เท่าเดิมทุกอย่าง (เลือดมอนไม่ฟื้นเอง จนกว่าจะตายแล้วเกิดใหม่)
 * ไม่เกี่ยวกับ MONSTER_TUNING_ENABLED / LOOT_SELL_ENABLED (เปิดปิดแยกกัน)
 */
export const MONSTER_REGEN_ENABLED = true;

/** ไม่ถูกทำดาเมจนานเท่านี้ (ms) ถึงเริ่มฟื้น */
export const REGEN_DELAY_MS = 10_000;
/** ฟื้นจาก 0 จนเต็มใช้เวลาเท่านี้ (ms) มอนปกติ · อัตราคงที่ = maxHp ÷ REGEN_FULL_MS ต่อ ms (เลือดเหลือน้อยสุดเต็มใน REGEN_FULL_MS พอดี เหลือมากกว่าก็เต็มเร็วกว่า) */
export const REGEN_FULL_MS = 5_000;
/** บอสใช้เวลาฟื้นนานเป็นกี่เท่าของมอนปกติ (รอเริ่มฟื้นเท่าเดิม) */
export const BOSS_REGEN_TIME_MULT = 2;
/** ส่งเลือดที่ฟื้นให้ client อย่างถี่สุดทุกกี่ ms (ถึงเต็มส่งทันที) */
export const REGEN_BROADCAST_MS = 500;
