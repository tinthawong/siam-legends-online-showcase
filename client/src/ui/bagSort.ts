// เรียงของในกระเป๋าตามคุณภาพ / อัตโนมัติ (ใช้ทั้งกระเป๋ามือถือและคอม) · ฟังก์ชันล้วน
import { ITEMS } from "../../../shared/items";
import type { ItemRef } from "../../../shared/protocol";
import { qRank } from "../../../shared/gearRoll";

/** หนึ่งช่องในกระเป๋า: ชนิด + ชิ้นอุปกรณ์ (ถ้ามี) */
export interface SortCell { item: string; ref: ItemRef | null }

const KIND_RANK: Record<string, number> = { equip: 0, use: 1, material: 2, quest: 3 };
/** คุณภาพของช่อง (ของที่ไม่ใช่อุปกรณ์/ไม่มีค่าสุ่ม = -1) */
export const qualityOf = (c: SortCell): number => (c.ref?.roll ? qRank(c.ref.roll.q) : -1);
const nameOf = (c: SortCell): string => ITEMS[c.item]?.name ?? c.item;
const byName = (a: SortCell, b: SortCell): number => nameOf(a).localeCompare(nameOf(b), "th");
/** เหล็กกล้า + แก่นเสริมแกร่ง สำคัญเท่ากัน: อยู่ติดกันหน้ากลุ่มวัตถุดิบเสมอ (ผู้ใช้สั่ง 2026-10-18 · ไม่ให้กระจายตามชื่อ) */
const ENH_MATS: readonly string[] = ["mat_enh_a", "mat_enh_b"];
const matGroup = (c: SortCell): number => (ENH_MATS.includes(c.item) ? 0 : 1);

/** คุณภาพสูง → ต่ำ · เท่ากันตีบวกสูงก่อน · แล้วตามชื่อ (ของที่ไม่มีคุณภาพไปท้าย) */
export const cmpQuality = (a: SortCell, b: SortCell): number =>
  qualityOf(b) - qualityOf(a) || (b.ref?.enhance ?? -1) - (a.ref?.enhance ?? -1) || matGroup(a) - matGroup(b) || byName(a, b);

/** อัตโนมัติ (ปุ่มเดียวจัดให้): อุปกรณ์ก่อน → ยา → วัตถุดิบ → เควส · อุปกรณ์เรียงคุณภาพ/ตีบวก · ที่เหลือตามชื่อ */
export const cmpAuto = (a: SortCell, b: SortCell): number => {
  const ka = KIND_RANK[ITEMS[a.item]?.kind ?? ""] ?? 9, kb = KIND_RANK[ITEMS[b.item]?.kind ?? ""] ?? 9;
  return ka - kb || cmpQuality(a, b);
};
