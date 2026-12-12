// โมเดลสถานะ (บัฟ/ดีบัฟ) ของ entity หนึ่งตัว — ฟังก์ชันล้วน ไม่มี I/O ไม่มี timer · server (MapRoom) เก็บ StatusList ต่อผู้เล่น/มอนในหน่วยความจำ
// กติกาซ้อน:
//   • ชนิดเดียวกัน + แหล่งเดียวกัน = รีเฟรชเวลา (ไม่ย่นเวลา) และเพิ่มชั้นถ้าชนิดนั้นซ้อนชั้นได้ (พิษ/เกราะแตก) ไม่เกิน maxStacks
//   • ชนิดเดียวกัน + ต่างแหล่ง = เก็บแยก แต่ผลที่ใช้จริง "ค่าที่แรงกว่า" ตัวเดียว (ไม่บวกกัน) · แหล่งต่างกันเก็บได้ไม่เกิน MAX_SOURCES_PER_KIND
//   • ดีบัฟเกินเพดาน (cap) ของชนิดนั้นไม่ได้ · บัฟต่างชนิดกัน (สกิลต่างตัว) บวกกันได้ แต่รวมแล้วไม่เกิน MOD_CAPS
// ผลของสถานะเข้าสูตรผ่าน modsOf() → derive(..., mods) / foeDefense / slowedMs ใน shared/game.ts (จุดเดียว)
import type { StatMods } from "./game";
import {
  DEBUFF_RULES, MAX_SOURCES_PER_KIND, MAX_STATUS_PER_ENTITY, MOD_CAPS, POISON_TICK_MS, isDebuffKind,
} from "./effectConfig";

export interface Status {
  kind: string;          // stun | slow | poison | armor_break | id สกิลบัฟ (เช่น muay_v1_b1)
  src: string;           // แหล่ง (id ผู้ร่าย) — ใช้ตัดสินรีเฟรช/ต่างแหล่ง
  until: number;         // เวลาหมด (ms ตามนาฬิกา Date.now ของ server)
  power: number;         // ความแรง: slow = % ช้าลง · armor_break = จุด % ที่ลด DEF · poison = ดาเมจต่อรอบต่อชั้น · stun/บัฟ = 0
  stacks: number;
  maxStacks: number;     // จำนวนชั้นสูงสุดของสถานะนี้
  mods?: StatMods;       // บัฟ: ตัวปรับค่า
  tickAt?: number;       // พิษ: เวลารอบถัดไป
  by?: string;           // ผู้ก่อ (ให้เครดิตตอนพิษฆ่า)
}
export type StatusList = Status[];

export interface NewStatus { kind: string; src: string; durationMs: number; power?: number; mods?: StatMods; maxStacks?: number; by?: string; }
export type ApplyResult = "added" | "refreshed" | "ignored";

const sumAbs = (m?: StatMods): number => (m ? Object.values(m).reduce<number>((a, v) => a + Math.abs(v ?? 0), 0) : 0);
/** ความแรงเทียบกัน (ใช้เลือกตัวที่แรงกว่า) */
const strength = (s: { power: number; stacks: number; mods?: StatMods }): number => s.power * s.stacks + sumAbs(s.mods);

/** เอาที่หมดอายุออกจากลิสต์ (แก้ในที่) คืนรายการที่ถูกเอาออก */
export function pruneExpired(list: StatusList, now: number): Status[] {
  const gone: Status[] = [];
  for (let i = list.length - 1; i >= 0; i--) if (list[i].until <= now) gone.push(...list.splice(i, 1));
  return gone;
}

/** ใส่สถานะ (แก้ลิสต์ในที่) · ความยาวถูกจำกัดตาม DEBUFF_RULES.maxMs สำหรับดีบัฟ · ผู้เรียกต้องตรวจเรื่อง "ต้านมึน" เอง (isStunImmune) ก่อนเรียก */
export function applyStatus(list: StatusList, inc: NewStatus, now: number): ApplyResult {
  pruneExpired(list, now);
  const rules = isDebuffKind(inc.kind) ? DEBUFF_RULES[inc.kind] : null;
  let dur = Number(inc.durationMs);
  if (!Number.isFinite(dur) || dur <= 0) return "ignored";
  if (rules) dur = Math.min(dur, rules.maxMs);
  const until = now + Math.round(dur);
  const maxStacks = Math.max(1, Math.floor(inc.maxStacks ?? rules?.maxStacks ?? 1));
  const power = Number.isFinite(inc.power) ? (inc.power as number) : 0;
  const fresh = { power, stacks: 1, mods: inc.mods };
  const cur = list.find((s) => s.kind === inc.kind && s.src === inc.src);
  if (cur) {
    cur.until = Math.max(cur.until, until);
    cur.maxStacks = maxStacks;
    cur.stacks = maxStacks > 1 ? Math.min(maxStacks, cur.stacks + 1) : 1;
    if (strength(fresh) >= strength({ ...cur, stacks: 1 })) { cur.power = power; cur.mods = inc.mods; }   // ค่าใหม่แรงกว่าหรือเท่ากัน = ใช้ค่าใหม่ (ร่ายด้วยระดับต่ำกว่าไม่ลดความแรง)
    if (hasBy(inc)) cur.by = inc.by;
    return "refreshed";
  }
  const same = list.filter((s) => s.kind === inc.kind);
  if (same.length >= MAX_SOURCES_PER_KIND) {
    const weakest = same.reduce((a, b) => (strength(a) <= strength(b) ? a : b));
    if (strength(fresh) <= strength(weakest)) return "ignored";
    list.splice(list.indexOf(weakest), 1);
  }
  if (list.length >= MAX_STATUS_PER_ENTITY) return "ignored";
  list.push({ kind: inc.kind, src: inc.src, until, power, stacks: 1, maxStacks, mods: inc.mods, ...(inc.kind === "poison" || inc.kind === "burn" || inc.kind === "bleed" ? { tickAt: now + POISON_TICK_MS } : {}), ...(hasBy(inc) ? { by: inc.by } : {}) });
  return "added";
}
const hasBy = (s: { by?: string }): s is { by: string } => typeof s.by === "string" && s.by.length > 0;

export const hasStatus = (list: StatusList, kind: string, now: number): boolean => list.some((s) => s.kind === kind && s.until > now);
export const isStunned = (list: StatusList | undefined, now: number): boolean => !!list && list.some((s) => s.kind === "stun" && s.until > now);

/** ตัวปรับรวมจากสถานะที่ยังไม่หมดอายุ: บัฟชนิดเดียวกัน = ค่าที่แรงกว่า · ต่างชนิด = บวกกัน · ช้า/เกราะแตก = ตัวที่แรงสุด · ทุกค่าไม่เกินเพดาน */
export function modsOf(list: StatusList | undefined, now: number): StatMods {
  const out: Record<string, number> = {};
  if (!list || !list.length) return out;
  const byKind = new Map<string, Record<string, number>>();
  let slow = 0, brk = 0, hitDown = 0;
  for (const s of list) {
    if (s.until <= now) continue;
    if (s.kind === "slow") { slow = Math.max(slow, s.power * s.stacks); continue; }
    if (s.kind === "armor_break") { brk = Math.max(brk, s.power * s.stacks); continue; }
    if (s.kind === "hit_down") { hitDown = Math.max(hitDown, s.power); continue; }
    if (isDebuffKind(s.kind) || !s.mods) continue;   // stun/poison ไม่ปรับค่า
    const m = byKind.get(s.kind) ?? {};
    for (const [k, v] of Object.entries(s.mods)) if (typeof v === "number" && Number.isFinite(v)) m[k] = Math.max(m[k] ?? -Infinity, v);
    byKind.set(s.kind, m);
  }
  for (const m of byKind.values()) for (const [k, v] of Object.entries(m)) out[k] = (out[k] ?? 0) + v;
  for (const [k, cap] of Object.entries(MOD_CAPS)) if (out[k] !== undefined) out[k] = Math.min(out[k], cap);
  if (slow) out.slowPct = Math.min(slow, DEBUFF_RULES.slow.cap);
  if (brk) out.breakPct = Math.min(brk, DEBUFF_RULES.armor_break.cap);
  if (hitDown) out.hitDownPct = Math.min(hitDown, DEBUFF_RULES.hit_down.cap);
  for (const k of Object.keys(out)) if (!out[k]) delete out[k];
  return out as StatMods;
}

/** บวกตัวปรับสองชุด (พาสซีฟ + สถานะ) แล้วบีบด้วยเพดานเดิม */
export function combineMods(a: StatMods, b: StatMods): StatMods {
  const out: Record<string, number> = { ...(a as Record<string, number>) };
  for (const [k, v] of Object.entries(b)) if (typeof v === "number") out[k] = (out[k] ?? 0) + v;
  for (const [k, cap] of Object.entries(MOD_CAPS)) if (out[k] !== undefined) out[k] = Math.min(out[k], cap);
  if (out.slowPct !== undefined) out.slowPct = Math.min(out.slowPct, DEBUFF_RULES.slow.cap);
  if (out.breakPct !== undefined) out.breakPct = Math.min(out.breakPct, DEBUFF_RULES.armor_break.cap);
  if (out.hitDownPct !== undefined) out.hitDownPct = Math.min(out.hitDownPct, DEBUFF_RULES.hit_down.cap);
  for (const k of Object.keys(out)) if (!out[k]) delete out[k];
  return out as StatMods;
}
export const modsEmpty = (m: StatMods | undefined): boolean => !m || Object.keys(m).length === 0;
export const modsKey = (m: StatMods | undefined): string => JSON.stringify(Object.entries(m ?? {}).sort(([x], [y]) => (x < y ? -1 : 1)));

/** พิษ: รอบที่ถึงเวลาแล้ว (ตามลำดับ) — แก้ tickAt ในที่ · คืนดาเมจต่อรอบ (power × ชั้น) พร้อมผู้ก่อ · รอบสุดท้ายนับถึง until */
export function duePoison(list: StatusList, now: number): { dmg: number; by?: string; kind?: string }[] {
  const out: { dmg: number; by?: string; kind?: string }[] = [];
  for (const s of list) {
    if ((s.kind !== "poison" && s.kind !== "burn" && s.kind !== "bleed") || s.tickAt === undefined) continue;   // ติดไฟ = ทุกรอบเหมือนพิษ
    while (s.tickAt <= now && s.tickAt <= s.until) { out.push({ dmg: Math.max(1, Math.round(s.power * s.stacks)), by: s.by, kind: s.kind }); s.tickAt += POISON_TICK_MS; }
  }
  return out;
}

/** รูปส่งให้ client: เหลืออีกกี่ ms ณ ตอนส่ง (ไม่ส่งเวลา epoch) · n = จำนวนชั้น (เมื่อ >1) · nm = ชื่อไทยของบัฟสกิล (server ใส่ให้ผ่าน nameOf · ดีบัฟพื้นฐาน client รู้ชื่อเอง) · แหล่งเดียวกันชนิดเดียวกันรวมเป็นแถวเดียว (เอาที่เหลือนานสุด) */
export interface StatusWire { k: string; ms: number; n?: number; nm?: string; ic?: string; by?: string; md?: string }
const MOD_NAME: readonly [keyof StatMods, string, string][] = [["atkPct", "ATK", "%"], ["matkPct", "MATK", "%"], ["mobDmgPct", "ดาเมจใส่มอน", "%"], ["defPct", "DEF", "%"], ["critPct", "คริ", "%"], ["hit", "HIT", ""], ["flee", "หลบ", ""],
  ["maxHpPct", "HP สูงสุด", "%"], ["maxSpPct", "SP สูงสุด", "%"], ["aspdPct", "ความเร็วตี", "%"], ["healGivenPct", "ฮีล", "%"]];
/** ค่าของบัฟเป็นข้อความสั้น เช่น "ATK +10% · คริ +5%" (ไม่มีตัวปรับ = "") · แสดงในหน้ารวมบัฟ (ผู้ใช้สั่ง 2026-11-04) */
export const modsText = (m: StatMods | undefined): string => !m ? "" : MOD_NAME.filter(([k]) => Number(m[k]) > 0).map(([k, n, u]) => `${n} +${Math.round(Number(m[k]) * 10) / 10}${u}`).join(" · ");
/** ข้อมูลเสริมของบัฟที่ "คนอื่นร่ายให้" (บัฟปาตี้): self = id เจ้าของลิสต์ · iconOf = iconId ของสกิล · whoOf = ชื่อผู้ร่ายจาก src · ส่ง ic/by เฉพาะบัฟที่ src ไม่ใช่ตัวเอง (payload เล็ก · client เก่าไม่อ่าน = เท่าเดิม) */
export interface WireOpts { self?: string; iconOf?: (kind: string) => string | undefined; whoOf?: (src: string) => string | undefined }
export function wireOfStatus(list: StatusList | undefined, now: number, nameOf?: (kind: string) => string | undefined, opts?: WireOpts): StatusWire[] {
  if (!list) return [];
  const best = new Map<string, StatusWire>();
  for (const s of list) {
    if (s.until <= now) continue;
    const cur = best.get(s.kind), ms = s.until - now;
    const nm = !isDebuffKind(s.kind) ? nameOf?.(s.kind) : undefined;
    if (cur && ms <= cur.ms) continue;
    const other = !isDebuffKind(s.kind) && opts?.self !== undefined && s.src !== opts.self;
    const ic = other ? opts?.iconOf?.(s.kind) : undefined, by = other ? opts?.whoOf?.(s.src) : undefined;
    const md = !isDebuffKind(s.kind) && opts?.self !== undefined ? modsText(s.mods).slice(0, 80) : "";   // ค่าบัฟ: เฉพาะผู้เล่น (มอนไม่ต้อง)
    best.set(s.kind, { k: s.kind, ms, ...(s.stacks > 1 ? { n: s.stacks } : {}), ...(nm ? { nm } : {}), ...(ic ? { ic } : {}), ...(by ? { by: by.slice(0, 24) } : {}), ...(md ? { md } : {}) });
  }
  return [...best.values()];
}
