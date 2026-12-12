// สกิลที่ต้องเรียน (shared/data/skills.json ส่วน learnable) — ใช้ฝั่ง server/เทสต์ · client หน้าต่างสกิลรับข้อมูลนี้จากข้อความ `skills` ของ server (ไม่ import ไฟล์นี้ เพื่อไม่ให้เข้า main chunk)
import { learnable } from "./data/skills.json";
import dualV2 from "./data/skills_dual_v2.json";
import muayV2 from "./data/skills_muay_v2.json";   // สกิลนักมวย V2 (DRAFT) โหลดเมื่อ MUAY_V2_ENABLED เท่านั้น
import { MUAY_V2_ENABLED } from "./muayV2Config";
import gunV2 from "./data/skills_gun_v2.json";   // สกิลนักปืน V2 (DRAFT) โหลดเมื่อ GUN_V2_ENABLED เท่านั้น
import { GUN_V2_ENABLED } from "./gunV2Config";
import hermitV2 from "./data/skills_hermit_v2.json";
import shamanSkills from "./data/skills_shaman.json";   // หมอผี ขั้น 1–2 (docs/shaman-class.md) · ใช้ได้เฉพาะอาชีพ shaman   // สกิลฤๅษี V2 (DRAFT) โหลดเมื่อ HERMIT_V2_ENABLED เท่านั้น
import { HERMIT_V2_ENABLED } from "./hermitV2Config";
import pathGun from "./data/skills_path_gun.json";   // สกิลสายนักปืน 3 สาย (tools/gen_path_skills_gun.cjs)
import pathTwin from "./data/skills_path_twin.json";   // สกิลสายดาบคู่ 3 สาย (tools/gen_path_skills_twin.cjs)
import pathMuay from "./data/skills_path_muay.json";   // สกิลสายนักมวย 3 สาย (tools/gen_path_skills_muay.cjs)
import pathMage from "./data/skills_path_mage.json";   // สกิลสายฤาษี 3 สาย (สร้างด้วย tools/gen_path_skills_mage.cjs) · เข้า LEARNABLE เมื่อ CLASS_PATH_ENABLED เท่านั้น
import { CLASS_PATH_ENABLED } from "./classPathConfig";
import { balanceSkill } from "./skillBalance";   // สกิลนักดาบคู่ชุด V2 (ท่าตามเฟรมเอฟเฟกต์) แยกไฟล์ ไม่ผ่าน CSV ตาราง V1

/** values = ค่าจริงต่อระดับ 1..maxLevel (ถ้ามี ใช้แทนสูตรเส้นตรง base + perLevel × (L−1)) */
export interface LearnableEffect { stat: string; label: string; base: number; perLevel: number; unit: string; prefix?: string; values?: number[] }
export interface LearnableSkill {
  id: string; slot: string; tier: number; kind: "active" | "passive" | "buff"; class: string; implemented: boolean;
  name: string; iconId: string; short: string; desc: string;
  maxLevel: number; reqLevel: number; costPerLevel: number;
  sp?: number; cooldownSec?: number; durationSec?: number;
  target: "mob" | "self" | "area" | "line" | "party"; range?: number; radius?: number;
  /** จำนวนครั้งต่อการใช้ · ตัวสูงสุดที่โดนพร้อมกัน · ฐานของดาเมจ (atk / matk) */
  hits?: number; maxTargets?: number; basis?: "atk" | "matk";
  notes?: string[]; status?: { kind: string; ms: number }[];
  /** ระบบสาย: สายของสกิล (ไม่มี = สกิลปกติของอาชีพ) · เงื่อนไขต้องมีท่าก่อนหน้าถึงระดับ · รูปแบบการออกฤทธิ์ (ลงทะเบียนใน ACTIVE_BEHAVIOR) · ธาตุของท่า · พาสซีฟประจำสาย */
  path?: string; requires?: { skill: string; level: number }[]; shape?: string; element?: string; keystone?: boolean;
  /** สกิลเรียกผี (หมอผี): ชนิดใน SUMMONS (shared/summonConfig.ts) · ค่าตามระดับใน effects (summonCount/summonAtkPct/summonHpPct/durationSec) */
  summon?: string;
  effects: LearnableEffect[];
}
/** สกิลสาย (ทุกสาย) — เทสต์/เครื่องมือใช้ได้แม้สวิตช์ปิด · เกมใช้ผ่าน LEARNABLE เมื่อเปิดสวิตช์เท่านั้น */
export const PATH_SKILLS: readonly LearnableSkill[] = [...(pathMage as unknown as LearnableSkill[]), ...(pathMuay as unknown as LearnableSkill[]), ...(pathTwin as unknown as LearnableSkill[]), ...(pathGun as unknown as LearnableSkill[])].map((d) => balanceSkill(d));   // ปรับสมดุล (shared/skillBalance.ts)
export const LEARNABLE: readonly LearnableSkill[] = [...[...(learnable as unknown as LearnableSkill[]), ...(dualV2 as unknown as LearnableSkill[]), ...(MUAY_V2_ENABLED ? (muayV2 as unknown as LearnableSkill[]) : []), ...(GUN_V2_ENABLED ? (gunV2 as unknown as LearnableSkill[]) : []), ...(HERMIT_V2_ENABLED ? (hermitV2 as unknown as LearnableSkill[]) : []), ...(shamanSkills as unknown as LearnableSkill[])].map((d) => balanceSkill(d)), ...(CLASS_PATH_ENABLED ? PATH_SKILLS : [])];
/** ชุด V1 ที่มาจากตาราง CSV (28 สกิล) */
export const LEARNABLE_V1: readonly LearnableSkill[] = LEARNABLE.filter((d) => !d.id.includes("_v2_") && !d.path);
