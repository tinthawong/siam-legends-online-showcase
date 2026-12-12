// ประกาศที่ผูกกับระบบในเกม (ช่อง need ใน shared/data/announcements.json) · แสดงเมื่อสวิตช์จริงของระบบนั้นเปิด ไม่ต้องแก้ไฟล์ประกาศอีก
// need ที่รู้จัก: card_book · vip_autosell · eleph_gift · map:<id แมพ> · ไม่รู้จัก = ซ่อน (ปลอดภัยไว้ก่อน)
import { CARD_BOOK_ENABLED } from "../../../shared/cardBookConfig";
import { VIP_AUTOSELL_ENABLED } from "../../../shared/vipAutoSell";
import { LOOT_SELL_ENABLED } from "../../../shared/lootSellConfig";
import { MAPS } from "../../../shared/map";
import { CLOSED_MAPS } from "../../../shared/worldmap";
import { ELEPH_GIFT_ENABLED } from "../../../shared/mountConfig";

export const ANN_FEATURES: Readonly<Record<string, () => boolean>> = {
  card_book: () => CARD_BOOK_ENABLED,                              // ฝังการ์ดลงสมุดมอน (แพ็ก card_book_embed)
  vip_autosell: () => VIP_AUTOSELL_ENABLED && LOOT_SELL_ENABLED,   // ขายของอัตโนมัติ VIP ทำงานเมื่อเปิดทั้งสองสวิตช์ (autoSellPrice)
  eleph_gift: () => ELEPH_GIFT_ENABLED,
  r169: () => true,   // ประกาศอัปเดต 6 พ.ย. (bigfix_1106): ตัวเกมรุ่น 169 ขึ้นไปเท่านั้นที่รู้จัก · ตัวเกมรุ่นเก่า (news.json ใหม่แต่หน้าเว็บยังเก่า) = ซ่อน จนกว่าของในประกาศลงเกมจริง   // แจกช้างเผือกน้อยฟรีทางจดหมาย ตัวละครละครั้ง (shared/mountConfig.ts ELEPH_GIFT_*)
};

/** map:<id> = แมพมีในเกม (MAPS) และไม่อยู่ในรายการแมพที่ยังไม่เปิด (CLOSED_MAPS) */
export function annFeatureOn(need: string): boolean {
  if (need.startsWith("map:")) { const id = need.slice(4); return Object.prototype.hasOwnProperty.call(MAPS, id) && !CLOSED_MAPS.has(id); }
  return Object.prototype.hasOwnProperty.call(ANN_FEATURES, need) ? ANN_FEATURES[need]() : false;
}
