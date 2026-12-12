// สกิลเริ่มต้นของนักมวย (ทุกคนใช้ได้ ไม่ต้องเรียน) — server ตัดสินทั้งหมด: SP, คูลดาวน์, ระยะ, ดาเมจ
// ข้อมูลอยู่ที่ shared/data/skills.json ส่วน "starters" (ย้ายมาจากค่าที่เคยฮาร์ดโค้ดที่นี่ ตัวเลขเท่าเดิมทุกค่า มีเทสต์ล็อก)
// import เฉพาะ starters (named import) เพื่อให้ main chunk ไม่ลากสกิลที่ต้องเรียนเข้ามา · สกิลที่ต้องเรียนอยู่ shared/skillData.ts
import { starters } from "./data/skills.json";

export interface SkillDef {
  id: string;
  name: string;
  key: string;        // ปุ่มลัด
  sp: number;         // ใช้ SP
  cooldownMs: number;
  hits: number;       // ตีกี่ครั้ง
  power: number;      // ดาเมจต่อครั้ง = ATK × power
  fx: string;         // เอฟเฟกต์ใน client/public/sprites/fx/<fx>/
  element?: string;   // ธาตุของสกิล fire|water|wind|earth|light|dark (เจ้าของเกมกรอก · ไม่ใส่ = ใช้ธาตุยันต์เคลือบอาวุธ ถ้าไม่มี = ไร้ธาตุ) ดู shared/elementConfig.ts
}

export const SKILLS: Record<string, SkillDef> = Object.fromEntries(
  starters.map((s): [string, SkillDef] => [s.id, { id: s.id, name: s.name, key: s.key, sp: s.sp, cooldownMs: s.cooldownMs, hits: s.hits, power: s.power, fx: s.fx }]),
);
export const SKILL_LIST = Object.values(SKILLS);
