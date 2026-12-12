// พื้นหลังช่องไอเทมตามระดับคุณภาพ (ผู้ใช้สั่ง 2026-10-30 "ของในกระเป๋าหรือตลาด มีพื้นหลังระดับ สีแดงก็พื้นหลังแดงเลย")
// สีจาก QUALITY_GLOW (shared/data/gear_sets.json): ดี ฟ้า · ดีเยี่ยม ม่วง · ยอด ส้มทอง · เขียว · แดง · ธรรมดา/ไม่มีคุณภาพ = null (ใช้พื้นเดิมของช่อง)
import { QUALITY_GLOW } from "../../../shared/gearRoll";
import { ITEMS } from "../../../shared/items";

/** CSS background ของช่อง (ไล่จากสีคุณภาพกลางช่องไปเข้มที่ขอบ) · q ไม่มีสี = null */
export function rarityBg(q: number | null | undefined): string | null {
  const c = q && q > 0 ? QUALITY_GLOW[q] : null;
  return c ? `radial-gradient(circle at 50% 42%, ${c}e6 0%, ${c}b3 55%, ${c}80 100%), #1e0d10` : null;   // ทึบเต็มช่องถึงมุม (ผู้ใช้แจ้ง 2026-10-31 "สีไม่เต็มวง": เดิมขอบโปร่งเห็นพื้นกระเป๋า)
}

/** ของมอลล์ (ItemDef.mall) ที่ไม่มีคุณภาพ = พื้นสีทอง (ผู้ใช้สั่ง 2026-10-30 "ของในมอลพื้นหลังเป็นสีทอง") */
const MALL_GOLD = "#f2c14e";
export function slotBg(item: string, q?: number | null): string | null {
  const byQ = rarityBg(q);
  if (byQ) return byQ;
  return ITEMS[item]?.mall ? mallBg() : null;
}
export const mallBg = (): string => `radial-gradient(circle at 50% 42%, ${MALL_GOLD} 0%, ${MALL_GOLD}cc 55%, ${MALL_GOLD}99 100%), #4a2a0c`;
