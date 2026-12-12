// แนะนำค่าพลังที่ควรอัพของแต่ละอาชีพ (แสดงในหน้าต่างค่าพลัง) · แก้ที่นี่ที่เดียว
// ผมตั้งตามสูตรใน docs/stat-system.md (STR=ATK กายภาพ, DEX=HIT/ยิงไกล, INT=MATK/SP, AGI=FLEE/ASPD, VIT=HP/DEF, LUK=คริ) ปรับได้
import type { ClassId } from "./classConfig";
import type { Stats } from "./game";

export interface StatGuide { order: (keyof Stats)[]; why: string }
export const STAT_GUIDE: Record<ClassId, StatGuide> = {
  shaman: { order: ["int", "dex", "vit"], why: "หมอผีใช้เวทและผี: INT เพิ่มพลังเวทและ SP · DEX ร่ายแม่น · VIT เพิ่มเลือด (เลือดน้อย กันต่ำ)" },
  muay: { order: ["str", "agi", "vit"], why: "นักมวยตีใกล้ตัว: STR เพิ่มพลังโจมตี · AGI ตีเร็วและหลบง่าย · VIT เพิ่มเลือดให้ทนตอนบุกประชิด" },
  gun: { order: ["dex", "str", "agi"], why: "นักปืนยิงไกล: DEX เพิ่มความแม่นและพลังยิง · STR เสริมพลังโจมตี · AGI ยิงเร็วขึ้น" },
  mage: { order: ["int", "dex", "vit"], why: "ฤๅษีใช้เวท: INT เพิ่มพลังเวทและ SP · DEX ร่ายแม่น · VIT เพิ่มเลือดกันตายเร็ว" },
  twinblade: { order: ["str", "agi", "dex"], why: "ดาบคู่ตีรัว: STR เพิ่มพลังโจมตี · AGI ตีเร็ว · DEX เพิ่มความแม่น" },
};
export const STAT_TH: Record<keyof Stats, string> = { str: "STR", agi: "AGI", vit: "VIT", int: "INT", dex: "DEX", luk: "LUK" };
export const statGuideText = (cls: ClassId | null | undefined): string =>
  cls && STAT_GUIDE[cls] ? `แนะนำอัพ: ${STAT_GUIDE[cls].order.map((k) => STAT_TH[k]).join(" › ")} — ${STAT_GUIDE[cls].why}` : "";
