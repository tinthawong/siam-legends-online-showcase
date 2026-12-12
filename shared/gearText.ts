// ข้อความแสดงผลของโบนัสเซ็ต/บรรทัดพิเศษจากค่าสุ่ม (ฟังก์ชันล้วน · ใช้ร่วมทูลทิปและหน้าอุปกรณ์ · แยกไฟล์เพื่อไม่ลาก tooltipModel เข้า main chunk)
import { LINE_LABEL, type RollKind } from "./gearRoll";
import type { Bonus } from "./gearSets";

const PCT_KINDS = new Set<string>(["hpPct", "spPct", "atkPct", "crit", "defPct"]);   // CRIT/ATK แสดงเป็น % (ผู้ใช้สั่ง 2026-10-26)
/** ข้อความบรรทัดพิเศษของค่าสุ่ม เช่น "HIT +5" / "MAX HP % +3%" */
export const rollLineText = (l: { k: RollKind; v: number }): string => `${LINE_LABEL[l.k]} +${l.v}${PCT_KINDS.has(l.k) ? "%" : ""}`;

const BONUS_LABEL: Record<string, string> = { hpPct: "MAX HP", spPct: "MAX SP", atkPct: "ATK", matkPct: "MATK", hit: "HIT", flee: "FLEE", crit: "CRIT", def: "DEF", mdef: "MDEF" };
/** ข้อความโบนัสเซ็ต เช่น "HIT +6" / "ATK +9% · CRIT +5" */
export const setBonusText = (b: Bonus): string => Object.entries(b).map(([k, v]) => `${BONUS_LABEL[k] ?? k} +${v}${k.endsWith("Pct") ? "%" : ""}`).join(" · ");
