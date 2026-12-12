// ปรับค่ามอนจาก monsters.json ด้วยตัวคูณใน monsterTuningConfig.ts (ฟังก์ชันล้วน · game.ts เรียกตอนสร้าง MOBS)
import * as C from "./monsterTuningConfig";
import LEVELS from "./data/levels.json";
import MONS from "./data/monsters.json";

export interface TuningCfg { hpScale: number; expScale: number; expFullUntil: number; expFadeEnd: number; bossExpScale: number; ruleAdjust: boolean }
export const TUNING: TuningCfg = { hpScale: C.HP_SCALE, expScale: C.EXP_SCALE, expFullUntil: C.EXP_FULL_UNTIL_LEVEL, expFadeEnd: C.EXP_FADE_END_LEVEL, bossExpScale: C.BOSS_EXP_SCALE, ruleAdjust: C.RULE_ADJUST_ENABLED };
/** ตัวคูณทุกตัว = 1 (ผลเท่าเดิมทุกตัวเลข) */
export const NEUTRAL: TuningCfg = { hpScale: 1, expScale: 1, expFullUntil: 10, expFadeEnd: 30, bossExpScale: 1, ruleAdjust: false };

/** ตัวคูณ EXP ตามเลเวลมอน (ยังไม่รวมบอส): เต็มถึง expFullUntil แล้วลดเส้นตรงเป็น 1 ที่ expFadeEnd */
export function expScaleAt(level: number, c: TuningCfg = TUNING): number {
  if (level <= c.expFullUntil) return c.expScale;
  if (level >= c.expFadeEnd) return 1;
  return c.expScale + (1 - c.expScale) * ((level - c.expFullUntil) / (c.expFadeEnd - c.expFullUntil));
}
export const tunedHp = (hp: number, c: TuningCfg = TUNING): number => Math.max(1, Math.round(hp * c.hpScale));
/** ค่าผู้เล่นตัวอย่างของสูตรแต้มใหม่เทียบเดิมที่เลเวลนั้น (เส้นตรงระหว่างจุดในตาราง · นอกช่วง = ค่าปลายตาราง) */
export interface RuleFactors { hitOld: number; hitNew: number; spd: number; hp: number; dbOld: number; dbNew: number }
export function ruleFactors(level: number): RuleFactors {
  const t = C.PLAYER_RULE_TABLE;
  const at = (r: readonly number[]): RuleFactors => ({ hitOld: r[1], hitNew: r[2], spd: r[3], hp: r[4], dbOld: r[5], dbNew: r[6] });
  if (level <= t[0][0]) return at(t[0]);
  for (let i = 1; i < t.length; i++) {
    if (level <= t[i][0]) { const a = t[i - 1], b = t[i], k = (level - a[0]) / (b[0] - a[0]); return at(a.map((v, j) => v + (b[j] - v) * k)); }
  }
  return at(t[t.length - 1]);
}
/** อัตราดาเมจผู้เล่นใหม่/เดิมต่อครั้ง (ตัวอย่างที่เลเวลนั้น) */
export const hitRatioAt = (level: number): number => { const f = ruleFactors(level); return f.hitNew / f.hitOld; };
/** DEF เสริมของมอน (หักดาเมจตายตัว) ลดตามดาเมจผู้เล่นที่ลดลง — ผู้เล่นกฎแต้มใหม่ตีเบาลง DEF เสริมเท่าเดิมจะกินดาเมจเกือบหมดที่เลเวลต้น ๆ (ผู้ใช้สั่งลด DEF 2026-10-16) · ดาเมจหลังหัก DEF ลดตามสัดส่วนเดียวกันพอดี */
export const tunedDefBonusAt = (defBonus: number, level: number, c: TuningCfg = TUNING): number => (c.ruleAdjust ? Math.max(0, Math.round(defBonus * hitRatioAt(level))) : defBonus);
/** อัตรา DPS ผู้เล่นใหม่/เดิมเมื่อตีมอน (หลังลด DEF เสริมตามสัดส่วนแล้ว: ดาเมจต่อครั้ง × ความเร็วตี) */
export const dpsRatioAt = (level: number): number => Math.min(1.5, Math.max(0.1, hitRatioAt(level) * ruleFactors(level).spd));
/** HP มอนตามเลเวล: ตัวคูณปกติ × ชดเชยสูตรแต้มใหม่ (ฆ่านานเท่าเดิม) */
export const tunedHpAt = (hp: number, level: number, c: TuningCfg = TUNING): number => Math.max(1, Math.round(hp * c.hpScale * (c.ruleAdjust ? dpsRatioAt(level) : 1)));
/** พลังโจมตีมอนตามเลเวล: ชดเชยเลือดและ DEF เสริม (VIT/2) ของผู้เล่นที่ลดลง → โดนกี่ทีตายเท่าเดิม · ดาเมจที่โดน = ATK − DEF เสริม จึงแก้ให้ ATK ใหม่ = DEF ใหม่ + (ATK − DEF เดิม) × อัตรา HP */
export const tunedAtkAt = (atk: number, level: number, c: TuningCfg = TUNING): number => {
  if (!c.ruleAdjust) return atk;
  const f = ruleFactors(level);
  return Math.max(1, Math.round(f.dbNew + Math.max(0, atk - f.dbOld) * f.hp));
};
export const tunedExp = (exp: number, level: number, boss: boolean, c: TuningCfg = TUNING): number =>
  Math.max(1, Math.round(exp * expScaleAt(level, c) * (boss ? c.bossExpScale : 1)));

// ---------- รอบ 2 (ผู้ใช้สั่ง 2026-10-19 · ค่าใน monsterTuningConfig.ts) ----------
const LV = LEVELS as { expToNext: number[]; playerAtk: number[] };
/** EXP มอนปกติ (หลังตัวคูณเดิม) ตามเลเวล: เส้นตรงระหว่างมอนปกติใน monsters.json */
const NORMAL_PTS: [number, number][] = (MONS as { level: number; exp: number; boss?: boolean }[]).filter((m) => !m.boss).map((m) => [m.level, tunedExp(m.exp, m.level, false)] as [number, number]).sort((a, b) => a[0] - b[0]);
export function normalExpAt(level: number): number {
  const p = NORMAL_PTS;
  if (!p.length) return 1;
  if (level <= p[0][0]) return p[0][1];
  for (let i = 1; i < p.length; i++) if (level <= p[i][0]) { const [l0, e0] = p[i - 1], [l1, e1] = p[i]; return l1 === l0 ? e1 : e0 + ((e1 - e0) * (level - l0)) / (l1 - l0); }
  return p[p.length - 1][1];
}
const atL = (a: number[], level: number) => a[Math.max(0, Math.min(a.length - 1, Math.round(level) - 1))] ?? 0;
export interface Round2Mob { maxHp: number; exp: number; defPct: number; defBonus: number; mdefPct: number }
/** ค่ามอนหลังปรับรอบ 2 (ปิดสวิตช์ = ค่าเดิม) */
export function round2(m: Round2Mob, level: number, boss: boolean, on: boolean = C.ROUND2_ENABLED): Round2Mob {
  if (!on) return m;
  const defPct = Math.min(C.R2_DEF_PCT_CAP, Math.round(m.defPct * C.R2_DEF_PCT_MULT) + (boss ? C.R2_BOSS_DEF_PCT_ADD : 0));
  const normalCap = atL(LV.expToNext, level) / (C.R2_KILLS_BASE + C.R2_KILLS_PER_LEVEL * level);
  // บอส: ลดด้วยสัดส่วนเดียวกับมอนปกติเลเวลเดียวกัน (คงกติกาเดิม: EXP ต่อเวลาที่ตีบอส ≈ มอนปกติ · 2026-10-11)
  const expCap = boss ? m.exp * Math.min(1, normalCap / Math.max(1, normalExpAt(level))) : normalCap;
  return {
    maxHp: Math.max(1, Math.round(m.maxHp * C.R2_HP_MULT)),
    exp: Math.max(1, Math.round(Math.min(m.exp, expCap))),
    defPct,
    defBonus: Math.max(m.defBonus, Math.floor(atL(LV.playerAtk, level) * C.R2_DEF_BONUS_OF_ATK)),
    mdefPct: Math.max(m.mdefPct, defPct),
  };
}
