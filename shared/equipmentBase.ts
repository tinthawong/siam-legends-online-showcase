// ไอเทมอุปกรณ์ "ฐาน" (ข้อมูลชนิดไอเทม ไม่ใช่ชิ้นจริง) จาก shared/data/equipment_base.json
// (สร้างด้วย python tools/import_equipment_base.py จาก CSV ห้ามแก้ JSON ด้วยมือ · ผู้ใช้จะย้ายเข้าชีต Excel เอง)
// ค่า draft* เป็นค่าสมมติจากตาราง ห้ามนับเข้า gearOf/derive: ค่าจริงจะมาจากสูตรในชีตตามเลเวลภายหลัง
// ทุกชิ้นติดธง unobtainable = ไม่ดรอป ไม่ขาย ไม่ปรากฏในเกมจริง (ดูได้เฉพาะหน้าทดสอบ /equip-items-preview.html)
import DATA from "./data/equipment_base.json";

export type BaseClass = "all" | "muay" | "gun" | "twinblade" | "mage";
export interface EquipBase {
  id: string;
  name: string;
  kind: "equip";
  /** armor / helm / weapon / accessory / garment / shoes */
  type: string;
  /** ชื่อช่องของเกม (head_top armor weapon garment shoes) · accessory = ใส่ acc1/acc2 */
  slot: string;
  /** สายอาชีพที่ใช้ได้ (เก็บไว้ ยังไม่บังคับใช้ ระบบคลาสยังไม่มีในโค้ด) */
  classes: BaseClass;
  grade: string;
  /** เลเวลที่ใส่ได้ (ให้สูตรในชีตใช้) */
  level: number;
  /** icon_id ไฟล์ที่ sprites/items/eq/<icon>-{48,96,144}.png */
  icon: string;
  unobtainable: true;
  statsNote: string;
  source: string;
  draftPrice?: number;
  draftAtk?: number; draftMatk?: number; draftDef?: number; draftMdef?: number;
  draftMaxHp?: number; draftMaxSp?: number; draftFlee?: number;
}

export const EQUIP_BASE_LIST = DATA.items as unknown as EquipBase[];
export const EQUIP_BASE: Record<string, EquipBase> = Object.fromEntries(EQUIP_BASE_LIST.map((e) => [e.id, e]));
/** ของเดิมของเกม 3 ชิ้น (ไม่ลงทะเบียนซ้ำ) → ไอคอนใหม่ในตาราง */
export const EQUIP_LEGACY = DATA.legacy as Record<string, { table_id: string; newIcon: string; tableLevel: number }>;
/** เงาช่องว่าง (slot-head ฯลฯ ไม่ใช่ไอเทม) */
export const EMPTY_SLOT_ICONS = DATA.emptySlotIcons as string[];

/** ไฟล์ไอคอนชุดใหม่: src (96) + srcset แบบ width descriptor 48/96/144 (ให้ผู้เรียกกำหนด sizes) */
export const eqIconFiles = (icon: string) => ({
  src: `/sprites/items/eq/${icon}-96.png`,
  srcset: `/sprites/items/eq/${icon}-48.png 48w, /sprites/items/eq/${icon}-96.png 96w, /sprites/items/eq/${icon}-144.png 144w`,
});
