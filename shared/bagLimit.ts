import { ITEMS } from "./items";
// เพดานอุปกรณ์ในกระเป๋า (ผู้ใช้สั่ง 2026-10-14 · ลดแถว D1 ที่ต้องเขียนซ้ำทุกรอบบันทึก): นับเฉพาะชิ้นที่ไม่ได้สวม · ของซ้อนกอง (ยา/วัตถุดิบ) ไม่นับ
// บังคับตอน: เก็บของจากพื้น (เดินเก็บ/auto/สัตว์เลี้ยง) · ซื้ออุปกรณ์จากร้าน/ตลาด · ของรางวัล/GM/ดรอปบอสดันเจี้ยนไม่ติดเพดาน (ได้น้อย)
export const GEAR_BAG_MAX = 100;   // ผู้ใช้สั่ง 2026-10-21: ให้ทุกคน 100 ช่อง ไม่ขายช่องเพิ่ม (เดิม 150) · ของที่เกินอยู่แล้วไม่หาย แต่เก็บอุปกรณ์เพิ่มไม่ได้จนกว่าจะเหลือไม่ถึง 100
/** VIP ได้ช่องอุปกรณ์เพิ่ม (ผู้ใช้สั่ง 2026-10-21: VIP เพิ่มให้อัตโนมัติ 150 ช่อง รวม 250) · หมดอายุแล้วของที่เกินไม่หาย แต่เก็บเพิ่มไม่ได้ */
export const VIP_BAG_BONUS = 150;
/** ขยายช่องกระเป๋าจากร้านทอง (ผู้ใช้สั่ง 2026-10-21): ชุดละ +10 ช่อง 100 ทอง ถาวรต่อตัวละคร · จำนวนที่ซื้อนับจาก mall_log */
export const BAG_SLOT_PRODUCT = "bag10";
export const BAG_SLOT_PER = 10;
export const gearBagMax = (vip: boolean, packs = 0): number => GEAR_BAG_MAX + (vip ? VIP_BAG_BONUS : 0) + Math.max(0, packs) * BAG_SLOT_PER;
export const gearBagFullText = (max: number): string => `กระเป๋าอุปกรณ์เต็ม (${max} ชิ้น) ขายของก่อน`;
export const GEAR_BAG_FULL_TEXT = gearBagFullText(GEAR_BAG_MAX);

// เพดานวัตถุดิบ (ผู้ใช้สั่ง 2026-10-17): วัตถุดิบแต่ละชนิด (kind "material") ถือได้สูงสุด 100 ต่อตัวละคร
// ได้จากดรอป/เก็บของ/รางวัลเกินเพดาน = ส่วนเกินหาย · ซื้อตลาด/เทรด/ถอนคลัง/รับของคืนจากตลาด ที่ทำให้เกิน = ปฏิเสธทั้งคำสั่ง · ของเดิมที่เกินถูกตัดเหลือ 100 ตอนเข้าเกม
export const MAT_STACK_MAX = Number.POSITIVE_INFINITY;   // ผู้ใช้สั่ง 2026-10-18: กลับเป็นกองละ BAG_STACK_SIZE เพิ่มกองได้ ไม่จำกัดจำนวนรวม (เดิม 100 ชิ้น เกินแล้วหาย)
/** ขนาดกองที่แสดงในกระเป๋า (ผู้ใช้สั่ง 2026-10-18): ของซ้อนได้ 999 ชิ้นต่อกอง เกินขึ้นกองใหม่ · ฝั่งข้อมูลยังเป็นจำนวนรวมต่อชนิด */
export const BAG_STACK_SIZE = 999;
/** แบ่งจำนวนรวมเป็นกอง (กองละไม่เกิน BAG_STACK_SIZE) เช่น 2,100 → [999, 999, 102] */
export const stackChunks = (count: number): number[] => { const out: number[] = []; for (let left = Math.max(0, Math.floor(count)); left > 0; left -= BAG_STACK_SIZE) out.push(Math.min(BAG_STACK_SIZE, left)); return out.length ? out : [0]; };
/** วัตถุดิบที่มีเพดานต่างจาก 100 (ผู้ใช้สั่ง 2026-10-17: เหล็กกล้า/แก่นเสริมแกร่ง ไม่จำกัด) */
export const MAT_STACK_MAX_OF: Readonly<Record<string, number>> = { mat_enh_a: Number.POSITIVE_INFINITY, mat_enh_b: Number.POSITIVE_INFINITY };   // ไม่จำกัด (ผู้ใช้สั่ง 2026-10-17 · เดิม 500)
export const isMatCapped = (item: string): boolean => ITEMS[item]?.kind === "material";
/** เพดานของวัตถุดิบชนิดนี้ (ไม่ใช่วัตถุดิบ = ไม่จำกัด) */
export const matCap = (item: string): number => (isMatCapped(item) ? MAT_STACK_MAX_OF[item] ?? MAT_STACK_MAX : Number.POSITIVE_INFINITY);
/** รับเพิ่มได้อีกกี่ชิ้น (ไม่ใช่วัตถุดิบ = ไม่จำกัด) */
export const matRoom = (item: string, have: number): number => Math.max(0, matCap(item) - have);
export const MAT_FULL_TEXT = "วัตถุดิบชนิดนี้เต็มแล้ว";
