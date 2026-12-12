import { detectDevice } from "./devicePrefs";
// ?compacthud : HUD มือถือแบบกะทัดรัด (การ์ดเล็ก เมนูแถวเดียว มินิแมพไอคอน แชทโปร่ง ฯลฯ) · เปิดเป็นค่าเริ่มต้น "เฉพาะมือถือ" · ปิดด้วย ?compacthud=0 · PC ไม่เปลี่ยน
// hudforce=1/0 = บังคับเปิด/ปิด (เฉพาะใน URL)
// hudforce=1 = บังคับใช้บนจอเมาส์ (ไว้ดู/ถ่ายภาพบนคอม ไม่ใช่ค่าที่ผู้เล่นใช้)
export const compactHudEnabled = (search: string): boolean => {
  try { return new URLSearchParams(search).get("compacthud") !== "0"; } catch { return true; }
};
/** hudforce=1 บังคับเปิด / hudforce=0 บังคับปิด · มีผลเฉพาะเมื่ออยู่ใน URL (ไม่เก็บถาวร) · อย่างอื่น = null (ใช้ detectDevice) */
export const compactHudForce = (search: string): boolean | null => {
  try { const v = new URLSearchParams(search).get("hudforce"); return v === "1" ? true : v === "0" ? false : null; } catch { return null; }
};
/** มือถือ = ผลของ detectDevice() เดิมที่ production ใช้ (pointer: coarse) เท่านั้น · ห้ามมีเกณฑ์เอง (ขนาดจอ, any-pointer, maxTouchPoints, UA) */
export const compactHudPhone = (): boolean => detectDevice() === "mobile";
/** phone = ผลของ detectDevice() === "mobile" */
export const compactHudActive = (search: string, phone: boolean): boolean => {
  if (!compactHudEnabled(search)) return false;
  const f = compactHudForce(search);
  return f === null ? phone : f;
};
/** กล้องมือถือซูมออกกี่หน่วยจากค่าเริ่มต้น (ค่าเดียวของฟีเจอร์นี้ · = 1 คลิกลูกกลิ้ง ZOOM_PER_NOTCH) — เฉพาะฝั่ง client ไม่แตะ server */
export const COMPACT_ZOOM_OUT = 0.25;
/** พื้นที่กดขั้นต่ำต่อปุ่มเมนู (px) ของมือถือ "แนวตั้ง" — ค่าเดียวปรับได้: ตั้ง 40 = กลับเป็นกติกาเดิมทันที · แนวนอนใช้ 40 เสมอ */
export const COMPACT_TILE_MIN_PORTRAIT = 40;
/** เมนูบนของมือถือ (ค่าเดียว): ปุ่มที่แสดงในแถวตามลำดับ (ซ้าย→ขวา) แล้วตามด้วยปุ่ม "เพิ่มเติม" · ที่เหลือเข้า "เพิ่มเติม" ตามลำดับ MORE · id ตรงกับ ITEMS ใน coinMenu.ts ("gear" = ตั้งค่า)
 *  ย้ายปุ่มเข้า/ออกจากแถวแก้ที่สองรายการนี้ที่เดียว · ป้ายแดง/+N ของปุ่มใน MORE รวมไปโผล่ที่ปุ่ม "เพิ่มเติม" (coinBar.ts) · แผนที่เปิดได้จากไอคอนมินิแมพ เควสต์จากป้ายเควส ปาร์ตี้มีแผงเอง */
export const COMPACT_MENU_ROW: readonly string[] = ["spellbook", "emblem", "bag", "siampack"];
export const COMPACT_MENU_MORE: readonly string[] = ["storage", "map", "notice", "announce", "mail", "gacha", "worldboss", "event", "element", "wiki", "party", "elephant", "friends", "referral", "rank", "chest", "mall", "market", "shop", "topup", "dungeon", "tower", "duel", "arena", "pet", "bot", "mount", "rebirth", "collection", "achievement", "guildwar", "yuttha", "pass", "report", "discord", "facebook", "gear"];
