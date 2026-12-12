// ระยะรายสกิล (ฝั่ง server เท่านั้น — import ตารางสกิลทั้งชุด จึงห้ามอยู่ใน main chunk / chunk กระสุนของ client)
import { LEARNABLE } from "./skillData";
import { basicAttackRange } from "./ranged";
import { PLAYER_RANGE } from "./constants";
import { RANGED_MAX_RANGE } from "./rangedConfig";
import { SKILL_RANGE_OVERRIDE } from "./effectConfig";

/**
 * ระยะใช้สกิล (ช่อง): สกิลที่มี `range` ใน shared/data/skills.json ใช้ค่านั้นตรง ๆ (ห้ามแก้ตาราง)
 * สกิลเริ่มต้น (flurry, golden_fist) ในตารางไม่มี range → ใช้ระยะโจมตีธรรมดาของอาชีพนั้น (มวย/ดาบคู่ = 1 เท่าเดิม · ปืน/ฤๅษี = 5)
 */
export function skillRangeOf(skillId: string, cls: string | null | undefined): number {
  const ov = SKILL_RANGE_OVERRIDE[skillId];
  if (typeof ov === "number") return Math.min(ov, RANGED_MAX_RANGE);   // ตั้งทับ (เช่น สกิลปืน)
  const r = LEARNABLE.find((s) => s.id === skillId)?.range;
  return typeof r === "number" && Number.isInteger(r) && r >= PLAYER_RANGE ? Math.min(r, RANGED_MAX_RANGE) : basicAttackRange(cls);
}
