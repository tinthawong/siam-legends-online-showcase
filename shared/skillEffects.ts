// สกิลที่ต้องเรียนออกฤทธิ์จริง (ขั้น B2) — ฟังก์ชันล้วน: อ่านตัวเลขจาก shared/data/skills.json (effects[].values) เท่านั้น ไม่ฮาร์ดโค้ดตัวเลขสกิล
// รูปแบบการออกฤทธิ์ (shape) ของสกิลแอ็กทีฟกำหนดที่ ACTIVE_BEHAVIOR · MapRoom เป็นผู้นำไปใช้ (หัก SP/คูลดาวน์/ตรวจระยะ/ส่งผล)
import type { Cell } from "./pathfind";
import type { StatMods } from "./game";
import { PLAYER_RANGE, cheb } from "./constants";
import { LINE_LENGTH, PIERCE_FALLOFF } from "./effectConfig";
import { LEARNABLE, PATH_SKILLS, type LearnableSkill } from "./skillData";
import { skillAllowed } from "./skillRules";
import { SUMMON_BONUS_STATS } from "./summonConfig";

const byId = new Map<string, LearnableSkill>(LEARNABLE.map((d) => [d.id, d]));
export const skillById = (id: unknown): LearnableSkill | undefined => (typeof id === "string" ? byId.get(id) : undefined);

/** รูปแบบการออกฤทธิ์ของสกิลแอ็กทีฟ */
export type Shape =
  | "single"       // เป้าหมายเดียว (ยิง/ตีหลายครั้งได้ตาม hits)
  | "aoe_self"     // วงรอบตัวผู้ใช้ (radius, maxTargets) ไม่ต้องมีเป้าหมาย
  | "aoe_target"   // วงรอบเป้าหมาย
  | "line"         // เส้นตรงทะลุ (maxTargets) ตัวที่ 2+ ได้ PIERCE_FALLOFF
  | "heal_party"   // ฟื้น HP ตัวเอง + เพื่อนในปาร์ตี้ที่อยู่ในรัศมี
  | "zone"         // วงดาเมจต่อเนื่องที่พื้นรอบเป้าหมาย
  | "stab"         // พุ่งเข้าหาเป้าหมายแล้วแทง
  | "seq";         // ท่าตามเฟรมเอฟเฟกต์ (SKILL_SEQ ใน effectConfig): ดาเมจลงตามเวลาที่กำหนดต่อเป้าหมาย
export interface Behavior { shape: Shape; magic?: boolean }
export const ACTIVE_BEHAVIOR: Record<string, Behavior> = {
  muay_v1_a1: { shape: "single" },
  muay_v1_a2: { shape: "single" },
  muay_v1_a3: { shape: "aoe_self" },
  gunner_v1_a1: { shape: "single" },
  gunner_v1_a2: { shape: "line" },
  gunner_v1_a3: { shape: "aoe_target" },
  hermit_v1_a1: { shape: "heal_party", magic: true },
  hermit_v1_a2: { shape: "single", magic: true },
  hermit_v1_a3: { shape: "zone", magic: true },
  dual_v1_a1: { shape: "single" },
  dual_v1_a2: { shape: "single" },   // ฟันรัวพันดาบ: ใส่เป้าเดียวหลายฮิต (เดิมจักรผันดาบ = รอบตัว)
  dual_v1_a3: { shape: "stab" },
  shaman_v1_a2: { shape: "single", magic: true },       // หมอผี: ลูกไฟผีโพง
  shaman_v1_a3: { shape: "aoe_target", magic: true },   // วิญญาณหิวกระหาย (เดิมฝูงผีพราย)
  shaman_v2_a2: { shape: "aoe_target", magic: true },   // วิญญาณอาฆาต
  shaman_v3_a1: { shape: "single", magic: true },       // เวทกลืนกิน (ขั้น 3)
  shaman_v3_a2: { shape: "aoe_target", magic: true },   // พิธีสังเวยวิญญาณ (ขั้น 3)
  shaman_v3_a3: { shape: "aoe_target", magic: true },   // ขบวนผีร้อยตน (ขั้น 3)
  shaman_v2_a3: { shape: "aoe_target", magic: true },   // คำสาปทุกข์ทรมาน (เดิมพิธีเรียกปอบ)
  dual_v2_a1: { shape: "seq" },
  dual_v2_a2: { shape: "seq" },
  dual_v2_a3: { shape: "seq" },
  muay_v2_a1: { shape: "seq" },
  muay_v2_a2: { shape: "seq" },
  muay_v2_a3: { shape: "seq" },
  gun_v2_a1: { shape: "seq" },
  gun_v2_a2: { shape: "seq" },
  gun_v2_a3: { shape: "seq" },
  hermit_v2_a1: { shape: "seq", magic: true },
  hermit_v2_a2: { shape: "heal_party", magic: true },   // รากพงไพรกลืนพสุธา = สกิลฮีล (ผู้ใช้สั่งเปลี่ยน)
  hermit_v2_a3: { shape: "seq", magic: true },
};

// สกิลสาย: รูปแบบการออกฤทธิ์มากับข้อมูล (field shape) · ฐานดาเมจ matk = เวท
for (const d of PATH_SKILLS) if (d.kind === "active" && d.shape) ACTIVE_BEHAVIOR[d.id] = { shape: d.shape as Shape, magic: d.basis === "matk" };

/** stat ใน effects[] ของพาสซีฟสายที่ไม่ใช่ StatMods (server คิดเองที่จุดใช้ · docs/class-paths.md) */
export const PATH_STATS = ["dotPct", "lifestealPct", "elemPct", "cdrPct"] as const;
const isPathStat = (s: string): boolean => (PATH_STATS as readonly string[]).includes(s);

/** ชื่อ stat ใน effects[] ที่เป็นตัวปรับค่า (StatMods) — พาสซีฟ/บัฟอ่านจากชุดนี้ */
export const MOD_STATS: readonly (keyof StatMods)[] = ["atkPct", "matkPct", "defPct", "critPct", "hit", "flee", "maxHpPct", "maxSpPct", "aspdPct", "healGivenPct", "mobDmgPct"];
const isModStat = (s: string): s is keyof StatMods => (MOD_STATS as readonly string[]).includes(s);
const isSummonStat = (s: string): boolean => (SUMMON_BONUS_STATS as readonly string[]).includes(s);   // ค่าผีของหมอผี (server summonBonusOf อ่านเอง)

/** ค่าของ effect ชื่อ stat ที่ระดับ level (1..maxLevel) · ไม่มี = undefined · ใช้ values[] (ตรงตาราง) ถ้าไม่มีค่อยใช้สูตรเส้นตรง */
export function effectAt(d: LearnableSkill, stat: string, level: number): number | undefined {
  const e = d.effects.find((x) => x.stat === stat);
  if (!e) return undefined;
  const L = Math.min(Math.max(1, Math.floor(level) || 1), d.maxLevel);
  return e.values ? e.values[L - 1] : e.base + e.perLevel * (L - 1);
}
export const damagePctAt = (d: LearnableSkill, level: number): number => effectAt(d, "damagePct", level) ?? 0;
export const healPctAt = (d: LearnableSkill, level: number): number => effectAt(d, "healPct", level) ?? 0;
/** มึน (ms) ของสกิลระดับนี้ · 0 = ไม่มีมึน */
export const stunMsAt = (d: LearnableSkill, level: number): number => Math.round((effectAt(d, "stunSec", level) ?? 0) * 1000);
/** ระยะเวลาของบัฟ/วงที่พื้น (ms) */
export const durationMsAt = (d: LearnableSkill, level: number): number => Math.round((effectAt(d, "durationSec", level) ?? d.durationSec ?? 0) * 1000);

/** ตัวปรับค่าของบัฟ/พาสซีฟระดับนี้ (ไม่รวม durationSec) */
export function modsAt(d: LearnableSkill, level: number): StatMods {
  const out: Record<string, number> = {};
  for (const e of d.effects) if (isModStat(e.stat)) { const v = effectAt(d, e.stat, level); if (v) out[e.stat] = (out[e.stat] ?? 0) + v; }
  return out as StatMods;
}

/** ตัวปรับรวมของพาสซีฟที่เรียนแล้ว (ระดับ ≥ 1) เฉพาะสายที่ผู้เล่นใช้ได้ · levels จาก server เท่านั้น */
export function passiveModsOf(levels: Readonly<Record<string, number>> | undefined, effClass: string | null, path: string | null = null): StatMods {
  const out: Record<string, number> = {};
  if (!levels) return out as StatMods;
  for (const d of LEARNABLE) {
    if (d.kind !== "passive" || !supportedSkill(d)) continue;
    const lv = Math.floor(levels[d.id] ?? 0);
    if (lv < 1 || !skillAllowed(d, effClass) || (d.path && d.path !== path)) continue;   // สกิลสาย: เฉพาะสายที่เลือก
    for (const [k, v] of Object.entries(modsAt(d, lv))) out[k] = (out[k] ?? 0) + (v as number);
  }
  return out as StatMods;
}

/** ระบบออกฤทธิ์ของสกิลนี้ได้ไหม (ข้อมูล + พฤติกรรมครบ) — implemented:true ใน skills.json ต้องตรงกับชุดนี้ (มีเทสต์เทียบ) */
export function supportedSkill(d: LearnableSkill): boolean {
  if (d.kind === "active") return d.summon ? d.effects.length > 0 : !!ACTIVE_BEHAVIOR[d.id] && d.effects.some((e) => e.stat === "damagePct" || e.stat === "healPct");   // สกิลเรียกผี (หมอผี): ออกฤทธิ์ที่ castSummon
  if (d.kind === "passive") return d.effects.length > 0 && d.effects.every((e) => isModStat(e.stat) || isPathStat(e.stat) || isSummonStat(e.stat));
  if (d.kind === "buff") return d.effects.some((e) => e.stat === "durationSec") && d.effects.some((e) => isModStat(e.stat) || e.stat === "spiritPct" || e.stat === "pulseHealPct" || isSummonStat(e.stat)) && d.effects.every((e) => e.stat === "durationSec" || e.stat === "spiritPct" || e.stat === "pulseHealPct" || (e.stat === "lifestealPct" && d.effects.some((x) => x.stat === "spiritPct")) || isModStat(e.stat) || isSummonStat(e.stat));   // lifestealPct คู่กับ spiritPct = ดูดเลือดจากการตีของบัฟ (ผียักษ์ดูดเลือด · startSpirit)
  return false;
}
export const SUPPORTED_SKILLS: readonly string[] = LEARNABLE.filter(supportedSkill).map((d) => d.id);

/** ระยะใช้สกิล (ช่อง): ยังไม่มีระบบยิงไกล → สกิลระยะไกลใช้ระยะตีเดิม (PLAYER_RANGE) · พุ่งแทงใช้ระยะตามตาราง (พุ่งเข้าหา ไม่ใช่กระสุน) */
export function castRangeOf(d: LearnableSkill): number {
  const b = ACTIVE_BEHAVIOR[d.id];
  return b?.shape === "seq" ? Math.max(PLAYER_RANGE, d.range ?? PLAYER_RANGE) : b?.shape === "stab" ? Math.max(PLAYER_RANGE, d.range ?? PLAYER_RANGE) : PLAYER_RANGE;
}
/** สกิลนี้ต้องมีเป้าหมายมอนไหม (วงรอบตัว/ฟื้น HP/บัฟ ไม่ต้อง) */
export const needsTarget = (d: LearnableSkill): boolean => {
  if (d.kind !== "active") return false;
  const s = ACTIVE_BEHAVIOR[d.id]?.shape;
  return s === "single" || s === "line" || s === "aoe_target" || s === "zone" || s === "stab" || s === "seq";
};

/** ตัวคูณดาเมจของเป้าหมายลำดับที่ i (0 = ตัวแรก) ในเส้นตรงทะลุ */
export const pierceFactor = (i: number): number => (i <= 0 ? 1 : PIERCE_FALLOFF);

/** ฟื้น HP = MATK (ค่ากลาง) × pct% × (1 + ปริมาณฟื้นที่ให้ %) ปัดเศษครั้งเดียว ขั้นต่ำ 1 */
export const healAmount = (matkMin: number, matkMax: number, pct: number, givenPct = 0): number =>
  Math.max(1, Math.round(((matkMin + matkMax) / 2) * (pct / 100) * (1 + givenPct / 100)));

// ---------- เลือกเป้าหมาย / เรขาคณิตบนตาราง ----------
export interface Pos { id: string; x: number; y: number }
const dist2 = (ax: number, ay: number, bx: number, by: number) => (ax - bx) ** 2 + (ay - by) ** 2;

/** เป้าหมายในวงรัศมี (cheb ≤ radius) รอบจุดศูนย์กลาง เรียงใกล้→ไกล (เท่ากัน = id) ตัดที่ max · primary (ถ้ามีและอยู่ในวง) มาก่อนเสมอ */
export function pickAoe(center: Cell, cands: readonly Pos[], radius: number, max: number, primary?: string): string[] {
  const inside = cands.filter((c) => cheb(c.x, c.y, center.x, center.y) <= radius)
    .sort((a, b) => dist2(a.x, a.y, center.x, center.y) - dist2(b.x, b.y, center.x, center.y) || (a.id < b.id ? -1 : 1));
  const ids = inside.map((c) => c.id);
  if (primary && ids.includes(primary)) ids.splice(ids.indexOf(primary), 1), ids.unshift(primary);
  return ids.slice(0, Math.max(0, max));
}

/** ช่องบนเส้นตรงจาก from ผ่าน to ต่อไปจนยาว length ช่อง (ไม่รวมช่องเริ่ม) หยุดก่อนช่องที่เดินไม่ได้ (ถ้าส่ง walkable) */
export function lineCells(from: Cell, to: Cell, length: number, walkable?: (x: number, y: number) => boolean): Cell[] {
  const n = Math.max(Math.abs(to.x - from.x), Math.abs(to.y - from.y));
  if (n === 0) return [];
  const sx = (to.x - from.x) / n, sy = (to.y - from.y) / n;
  const out: Cell[] = [];
  for (let i = 1; i <= length; i++) {
    const c = { x: Math.round(from.x + sx * i), y: Math.round(from.y + sy * i) };
    if (walkable && !walkable(c.x, c.y)) break;
    out.push(c);
  }
  return out;
}

/** เป้าหมายบนเส้นตรง เรียงจากใกล้ผู้ยิง ตัดที่ max */
export function pickLine(from: Cell, to: Cell, cands: readonly Pos[], max: number, walkable?: (x: number, y: number) => boolean, length = LINE_LENGTH): string[] {
  const cells = new Set(lineCells(from, to, length, walkable).map((c) => `${c.x},${c.y}`));
  return cands.filter((c) => cells.has(`${c.x},${c.y}`))
    .sort((a, b) => dist2(a.x, a.y, from.x, from.y) - dist2(b.x, b.y, from.x, from.y) || (a.id < b.id ? -1 : 1))
    .slice(0, Math.max(0, max)).map((c) => c.id);
}

/**
 * พุ่งแทง: ผู้ใช้ไปยืนติดเป้าหมาย (ช่องรอบเป้า) ผ่านเส้นทางที่ route() หาให้ — MapRoom ส่ง A* เดียวกับการเดินไล่ตี (กฎช่องเดิน/solid เดิม ห้ามตัดมุม)
 * ติดเป้าอยู่แล้ว = ไม่ขยับ (moved:false) · ไม่มีเส้นทาง หรือยาวเกิน maxSteps ช่อง (พุ่งไม่ใช่เดินอ้อมไกล) = null → ยังไม่ใช้สกิล
 */
/** จุดลงของสกิลพุ่ง (SKILL_BLINK): route(x,y) = เส้นทางจากผู้ร่ายไปช่องนั้น (null = ไปไม่ได้) · null = ไม่ย้าย */
export function planBlink(from: Cell, target: Cell, mode: "front" | "behind", walkable: (x: number, y: number) => boolean, route: (x: number, y: number) => Cell[] | null, maxSteps: number): Cell | null {
  const ok = (c: Cell) => !(c.x === target.x && c.y === target.y) && walkable(c.x, c.y);
  if (mode === "behind") {
    const c = { x: target.x + Math.sign(target.x - from.x), y: target.y + Math.sign(target.y - from.y) };
    if ((c.x !== target.x || c.y !== target.y) && ok(c)) { const p = route(c.x, c.y); if (p && p.length <= maxSteps) return p.length ? c : null; }
  }
  if (cheb(from.x, from.y, target.x, target.y) <= 1) return null;   // ติดเป้าอยู่แล้ว
  const p = route(-1, -1);   // -1 = ช่องติดเป้าที่ใกล้ที่สุด
  if (!p || !p.length || p.length > maxSteps) return null;
  const end = p[p.length - 1];
  return ok(end) ? { ...end } : null;
}

export function planStab(from: Cell, target: Cell, route: () => Cell[] | null, maxSteps: number): { cell: Cell; moved: boolean; path: Cell[] } | null {
  if (cheb(from.x, from.y, target.x, target.y) <= 1) return { cell: { ...from }, moved: false, path: [] };
  const path = route();
  if (!path || !path.length || path.length > maxSteps) return null;
  const cell = path[path.length - 1];
  if (cell.x === target.x && cell.y === target.y) return null;   // ไม่ยืนทับเป้าหมาย
  return { cell: { ...cell }, moved: true, path };
}
