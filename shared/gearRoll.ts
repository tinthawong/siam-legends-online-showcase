// ค่าสุ่มของอุปกรณ์ต่อชิ้น: คุณภาพ 4 ระดับ + ตัวคูณค่าหลัก + บรรทัดโบนัสพิเศษ (สเปก docs/gear-sets.md · ข้อมูล shared/data/gear_sets.json)
// ฟังก์ชันล้วน ไม่มี I/O · rng ส่งเข้ามา (เทสต์ใส่ค่าตายตัวได้) · server เป็นคนสุ่ม/เขียนครั้งเดียวตอนได้ของ ไม่เปลี่ยนภายหลัง (ตีบวกไม่ล้าง)
// ไม่ import equipment.ts (กัน import วน — equipment.ts เรียกไฟล์นี้) → ใช้ชนิดโครงสร้างแทน
import DATA from "./data/gear_sets.json";
import BOSS from "./data/bossDrops.json";
import { PLUK_MAX, plukPct } from "./plukConfig";
import { yanOf, type YanRoll } from "./yantraConfig";

export type RollKind = "str" | "agi" | "vit" | "int" | "dex" | "luk" | "hit" | "flee" | "crit" | "hpPct" | "spPct" | "atkPct" | "defPct";
export interface RollLine { k: RollKind; v: number }
/** q = ระดับคุณภาพ (ดัชนีคงที่ เก็บใน DB แล้ว ห้ามเลื่อน): 0 ธรรมดา · 1 ดี(ฟ้า) · 2 ดีเยี่ยม(ม่วง) · 3 ยอด(ส้ม) · 4 เขียว (อยู่ระหว่างธรรมดากับดี → ลำดับดูที่ qRank) · 5 แดง (สูงสุด · ได้จากอัพสีเท่านั้น) · m = ตัวคูณค่าหลัก · x = บรรทัดโบนัสพิเศษ */
/** p = ขั้นปลุกเสก 0–5 · pl = จำนวนครั้งที่ปลุกเสกพลาดติดกัน (แต้มโชค) · ไม่มี = 0 (shared/plukConfig.ts) */
/** y = ยันต์ที่ลงไว้ (อาวุธเท่านั้น · shared/yantraConfig.ts) */
/** pa = ค่าสุ่มของพระเครื่องปู่ร้อยพระ (shared/puroiAmulets.ts): mv ค่าหลัก · b สเตตัสพื้นฐาน · s ออปชั่นประจำพระ % · ติดชิ้นตลอด (ตีบวก/รีออฟ/ย้ายไม่ล้าง) */
export interface PuroiRollVals { mv: number; b: number; s: number }
export interface GearRoll { q: number; m: number; x: RollLine[]; p?: number; pl?: number; y?: YanRoll; pa?: PuroiRollVals; b?: 1 }   // b = ผูกตัวละครแล้ว (อุปกรณ์ T+ สวมครั้งแรก)
/** ฟิลด์ปลุกเสกของ roll (ใส่ต่อท้ายเมื่อสร้าง roll ใหม่จากของเดิม ไม่ให้ขั้นหาย) */
export const plukFields = (r: GearRoll | null | undefined): { p?: number; pl?: number; y?: YanRoll; pa?: PuroiRollVals; b?: 1 } => (!r ? {} : { ...(r.p ? { p: r.p } : {}), ...(r.pl ? { pl: r.pl } : {}), ...(r.y ? { y: r.y } : {}), ...(r.pa ? { pa: r.pa } : {}), ...(r.b ? { b: 1 as const } : {}) });   // + ผูกตัวละคร (b) ติดชิ้นเดิม   // + ค่าพระเครื่อง (pa) ติดชิ้นเดิม   // รวมยันต์ด้วย (ติดชิ้นเดิม)
/** ตัวคูณค่าพื้นฐานของชิ้น = ตัวคูณคุณภาพ × (1 + ปลุกเสก %) · ไม่มี roll = 1 */
export const rollStatMul = (r: GearRoll | null | undefined): number => (r ? r.m * (1 + plukPct(r.p) / 100) * (r.y?.i === "kaoyod" ? 1 + r.y.v / 100 : 1) : 1);   // ยันต์เก้ายอด: ค่าพื้นฐานทั้งชิ้น +v%

const Q = DATA.quality;
export const QUALITY_NAMES: readonly string[] = Q.names;
/** สีแสงตอนดรอป/ป้ายคุณภาพ (ธรรมดา = null ไม่มีแสง) */
export const QUALITY_GLOW: readonly (string | null)[] = Q.glow;
/** atkPct = ATK % (อาวุธเท่านั้น · ผู้ใช้สั่ง 2026-10-26 · ค่าเท่ากับ MAX HP %) เพิ่มทั้ง ATK และ MATK */
const KINDS = [...(Q.extraKinds as { k: RollKind; base: number; perTier: number; weight: number }[]), { k: "atkPct" as RollKind, base: 1, perTier: 0.3, weight: 6 }, { k: "defPct" as RollKind, base: 0.5, perTier: 0.15, weight: 6 }];   // defPct = DEF % (ชุดเท่านั้น · 2026-10-26 · ครึ่งหนึ่งของ HP% กรอบแดง T26 ≈ 6)
const KIND_SET = new Set<string>(KINDS.map((x) => x.k));
/** ดัชนีคุณภาพสูงสุด */
export const MAX_Q = 5;
/** ลำดับความดีของคุณภาพ (ดัชนี q → อันดับ): ธรรมดา 0 < เขียว 1 < ดี 2 < ดีเยี่ยม 3 < ยอด 4 < แดง 5 · ใช้เรียง/คิดราคา แทนการเทียบเลข q ตรง ๆ */
const Q_RANK = [0, 2, 3, 4, 1, 5];
export const qRank = (q: number): number => Q_RANK[Math.max(0, Math.min(MAX_Q, Math.floor(q) || 0))] ?? 0;
/** ขั้นราคาของคุณภาพ (ราคา × (1 + 0.25 × ขั้น)): 0–3 เท่าเดิมทุกค่า (ราคาเดิมไม่เปลี่ยน) · เขียว = 0.4 (ระหว่างธรรมดากับดี) */
export const qPriceStep = (q: number): number => { const n = Math.max(0, Math.min(MAX_Q, Math.floor(q) || 0)); return n === 4 ? 0.4 : n === 5 ? 4 : n; };   // แดง = ขั้นถัดจากส้ม
export const MAX_LINES = Math.max(...Q.extraLines.map((r) => r[1]));

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** น้ำหนักสุ่มคุณภาพที่ตำแหน่งเลเวลมอน f (0 = ต่ำสุดของแมพ · 1 = สูงสุด) — เส้นตรงระหว่าง f=0 กับ f=1 · รวม 100 */
export function qualityWeights(f: number): number[] {
  const t = clamp(f, 0, 1);
  return Q.weightAtF0.map((a, i) => a + (Q.weightAtF1[i] - a) * t);
}

/** สุ่มระดับคุณภาพ 0..MAX_Q */
export function rollQuality(f: number, rng: () => number = Math.random): number {
  const w = qualityWeights(f);
  let r = rng() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < w.length; i++) { r -= w[i]; if (r < 0) return i; }
  return w.length - 1;
}

const round2 = (x: number) => Math.round(x * 100) / 100;
/** ขนาดบรรทัดพิเศษ: (base + perTier × ขั้น) × lineScale[คุณภาพ] ปัดเป็นจำนวนเต็ม ขั้นต่ำ 1 */
export const lineValue = (kind: RollKind, tier: number, q: number, weapon: boolean | OffKind = false): number => {
  const d = KINDS.find((x) => x.k === kind)!;
  return Math.max(1, Math.round((d.base + d.perTier * tier) * (Q.lineScale[clamp(q, 0, MAX_Q)] ?? 1) * (kind === "crit" && (weapon === true || weapon === "weapon") ? CRIT_WEAPON_MUL : 1)));
};
/** ชนิดชิ้นสำหรับกองออฟ (ผู้ใช้สั่ง 2026-10-26): อาวุธ = ATK% + CRIT% (+ ค่าพลังอื่น ไม่มี HP%) · ชุด (หมวก/เสื้อ/ผ้าคลุม/รองเท้า) = HP% (ไม่มี ATK%/CRIT%)
 *  แหวน/เครื่องประดับ = STR/AGI/LUK/VIT/INT + ATK% · เครื่องประดับอื่น = ค่าพลังทั่วไป (ไม่มี HP%/ATK%/CRIT%) · ผู้เรียกส่งชนิดมา (equipment.offKindOf) · ของเดิมในฐานไม่ถูกแก้ */
export type OffKind = "weapon" | "armor" | "ring" | "acc";
const POOL_RULE: Record<OffKind, (k: RollKind) => boolean> = {
  weapon: (k) => k !== "hpPct" && k !== "defPct",
  armor: (k) => k !== "crit" && k !== "atkPct",
  ring: (k) => k === "str" || k === "agi" || k === "luk" || k === "vit" || k === "int" || k === "atkPct",   // แหวน: STR/AGI/LUK/VIT/INT + ATK/MATK % (ผู้ใช้สั่ง 2026-10-26 · VIT เพิ่ม 2026-10-27 ให้แดงได้ครบ 5 บรรทัด · INT เพิ่ม 2026-10-29)
  acc: (k) => k === "str" || k === "agi" || k === "luk" || k === "vit" || k === "int" || k === "atkPct",   // เครื่องประดับทุกชิ้นเหมือนแหวน (ผู้ใช้สั่ง 2026-10-26 · +VIT 2026-10-27 · +INT 2026-10-29)
};
/** คริบนอาวุธแรงขึ้น (ผู้ใช้สั่ง "สัก 15"): กรอบแดง T26 = 15 · เดิม 11 */
export const CRIT_WEAPON_MUL = 1.3;
export const poolOf = (kind: OffKind) => KINDS.filter((k) => POOL_RULE[kind](k.k));   // export: รีแถว/ล็อคใช้กองเดียวกัน (shared/rerollConfig.ts)

/** สุ่มบรรทัดพิเศษใหม่ตามคุณภาพ q (ใช้รีออฟ): จำนวนตามช่วงของคุณภาพ อย่างน้อย 1 บรรทัด ชนิดไม่ซ้ำ ค่าตามสูตรบรรทัดพิเศษ */
export function rollLines(tier: number, q: number, rng: () => number = Math.random, count?: number, kind: OffKind = "armor"): RollLine[] {   // count = จำนวนบรรทัดที่ต้องการ (รีออฟ = เท่าเดิม)
  const qq = clamp(Math.floor(q) || 0, 0, MAX_Q);
  const [l0, l1] = Q.extraLines[qq];
  const n = count !== undefined ? clamp(Math.floor(count), 1, MAX_LINES) : Math.max(1, l0 + Math.floor(rng() * (l1 - l0 + 1)));
  const pool = poolOf(kind);
  const x: RollLine[] = [];
  for (let i = 0; i < n && pool.length; i++) {
    let r = rng() * pool.reduce((a, b) => a + b.weight, 0), idx = 0;
    for (; idx < pool.length - 1; idx++) { r -= pool[idx].weight; if (r < 0) break; }
    const [kd] = pool.splice(idx, 1);
    x.push({ k: kd.k, v: lineValue(kd.k, tier, qq, kind) });
  }
  return x;
}
/** รีออฟของชิ้นที่มีออฟแล้ว: สุ่มชนิด/ค่าบรรทัดใหม่ทั้งหมด จำนวนบรรทัดเท่าเดิม (ผู้ใช้สั่ง 2026-10-19 · ของขาว 3 อย่างอัพสีแล้วรีออฟยังได้ 3) (คุณภาพ/ตัวคูณค่าหลักเดิม) · อาวุธแดงดรอปบอสใช้ชุดออฟของบอส (rollBossOff) · ไม่มีออฟ = null */
export function rerollOff(roll: GearRoll | null | undefined, tier: number, boss: boolean, rng: () => number = Math.random, kind: OffKind = "armor"): GearRoll | null {
  if (!roll || !roll.x.length) return null;
  const minN = Q.extraLines[clamp(Math.floor(roll.q) || 0, 0, MAX_Q)]?.[0] ?? 1;   // ไม่ต่ำกว่าจำนวนขั้นต่ำของคุณภาพ (แดง 5 · ของแดงเก่า 4 บรรทัดที่ค้างในหน่วยความจำ รีออฟแล้วได้ 5 · 2026-10-22)
  return boss ? { ...roll, x: rollBossOff(rng, kind).x } : { ...roll, x: rollLines(tier, roll.q, rng, Math.max(roll.x.length, minN), kind) };   // ...roll = คงขั้นปลุกเสก
}

/**
 * อัพสี (ระบบหลอม · ผู้ใช้กำหนด 2026-10-17): เก็บบรรทัดพิเศษเดิมทั้งหมด แล้วเพิ่มบรรทัดใหม่ (ชนิดไม่ซ้ำ ค่าตามคุณภาพใหม่) จนครบจำนวนที่สุ่มในช่วงของคุณภาพใหม่
 * ตัวคูณค่าหลัก = สุ่มในช่วงของคุณภาพใหม่ (ไม่ต่ำกว่าเดิม) · ชิ้นที่ยังไม่มีค่าสุ่ม (null) = ถือเป็นธรรมดา ตัวคูณ 1 ไม่มีบรรทัด
 */
export function upgradeRoll(roll: GearRoll | null | undefined, tier: number, toQ: number, rng: () => number = Math.random, kind: OffKind = "armor"): GearRoll {
  const q = clamp(Math.floor(toQ), 0, MAX_Q);
  const base: GearRoll = roll ?? { q: 0, m: 1, x: [] };
  const [m0, m1] = Q.mult[q];
  const m = Math.max(base.m, round2(m0 + (m1 - m0) * rng()));
  const [l0, l1] = Q.extraLines[q];
  const n = l0 + Math.floor(rng() * (l1 - l0 + 1));
  const x: RollLine[] = base.x.slice(0, MAX_LINES);
  const pool = poolOf(kind).filter((k) => !x.some((l) => l.k === k.k));
  while (x.length < n && pool.length) {
    let r = rng() * pool.reduce((a, b) => a + b.weight, 0), idx = 0;
    for (; idx < pool.length - 1; idx++) { r -= pool[idx].weight; if (r < 0) break; }
    const [kd] = pool.splice(idx, 1);
    x.push({ k: kd.k, v: lineValue(kd.k, tier, q, kind) });
  }
  return { q, m, x, ...plukFields(base) };   // เลื่อนคุณภาพ: ขั้นปลุกเสกติดชิ้นเดิม
}

/** สุ่มค่าของชิ้น 1 ชิ้นขั้น tier (1–10) · forceQ = บังคับระดับคุณภาพ (เทสต์/แอดมิน) */
export function rollGear(tier: number, f: number, rng: () => number = Math.random, forceQ?: number, kind: OffKind = "armor"): GearRoll {
  const q = forceQ !== undefined ? clamp(Math.floor(forceQ), 0, MAX_Q) : rollQuality(f, rng);
  const [m0, m1] = Q.mult[q];
  const m = round2(m0 + (m1 - m0) * rng());
  const [l0, l1] = Q.extraLines[q];
  let n: number;
  n = l0 + Math.floor(rng() * (l1 - l0 + 1));   // ธรรมดา (ขาว) = 3 บรรทัดทุกชิ้น (ผู้ใช้สั่ง 2026-10-19 · เดิมส่วนใหญ่ไม่มี โชคดี 15% ได้ 1)
  const pool = poolOf(kind);
  const x: RollLine[] = [];
  for (let i = 0; i < n && pool.length; i++) {
    let r = rng() * pool.reduce((a, b) => a + b.weight, 0), idx = 0;
    for (; idx < pool.length - 1; idx++) { r -= pool[idx].weight; if (r < 0) break; }
    const [kd] = pool.splice(idx, 1);   // ไม่ซ้ำชนิดในชิ้นเดียว
    x.push({ k: kd.k, v: lineValue(kd.k, tier, q, kind) });
  }
  return { q, m, x };
}

/** ค่าพระเครื่องจากฐานข้อมูล: ตัวเลขจำกัดช่วง ไม่งั้น null */
function paOf(raw: unknown): PuroiRollVals | null {
  const o = raw as Partial<PuroiRollVals> | null;
  if (!o || typeof o !== "object") return null;
  const n = (v: unknown, max: number) => (typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= max ? Math.round(v * 100) / 100 : NaN);
  const mv = n(o.mv, 100_000), b = n(o.b, 1000), s = n(o.s, 100);
  return [mv, b, s].some(Number.isNaN) ? null : { mv, b, s };
}
/** ตรวจค่าที่อ่านจากฐานข้อมูล/ข้อความ (ไม่เชื่อรูปแบบ) → ใช้ได้ = GearRoll · ผิดรูป = null (ถือเป็นชิ้นธรรมดา) */
export function sanitizeRoll(raw: unknown): GearRoll | null {
  try {
    const o = typeof raw === "string" ? JSON.parse(raw) : raw;
    if (!o || typeof o !== "object") return null;
    const { q, m, x } = o as { q?: unknown; m?: unknown; x?: unknown };
    if (typeof q !== "number" || !Number.isInteger(q) || q < 0 || q > MAX_Q) return null;
    if (typeof m !== "number" || !Number.isFinite(m) || m < 0.5 || m > 2) return null;
    if (!Array.isArray(x) || x.length > MAX_LINES) return null;
    const seen = new Set<string>(), lines: RollLine[] = [];
    for (const l of x) {
      const k = (l as RollLine)?.k, v = (l as RollLine)?.v;
      if (typeof k !== "string" || !KIND_SET.has(k) || seen.has(k) || typeof v !== "number" || !Number.isFinite(v) || v < 1 || v > 100) return null;
      seen.add(k); lines.push({ k: k as RollKind, v: Math.round(v) });
    }
    const { p, pl } = o as { p?: unknown; pl?: unknown };   // ปลุกเสก (ไม่มี/ผิดรูป = 0 · ไม่ทำให้ทั้ง roll เสีย)
    const pk = typeof p === "number" && Number.isInteger(p) && p > 0 ? Math.min(PLUK_MAX, p) : 0;
    const pf = typeof pl === "number" && Number.isInteger(pl) && pl > 0 ? Math.min(100, pl) : 0;
    const yy = yanOf((o as { y?: unknown }).y);   // ยันต์ (ผิดรูป = ไม่มี)
    const pa = paOf((o as { pa?: unknown }).pa);   // ค่าพระเครื่อง (ผิดรูป = ไม่มี)
    const bd = (o as { b?: unknown }).b === 1;   // ผูกตัวละคร (T+)
    return { q, m: round2(m), x: lines, ...(pk ? { p: pk } : {}), ...(pf ? { pl: pf } : {}), ...(yy ? { y: yy } : {}), ...(pa ? { pa } : {}), ...(bd ? { b: 1 as const } : {}) };
  } catch { return null; }
}
export const rollJson = (r: GearRoll | null | undefined): string | null => (r ? JSON.stringify({ q: r.q, m: r.m, x: r.x, ...plukFields(r) }) : null);

/** คูณค่าหลักด้วยตัวคูณ (ค่า ≤ 0 ไม่แตะ · ค่า ≥ 1 ไม่ต่ำกว่า 1) */
export const scaleStat = (v: number, m: number): number => (v > 0 ? Math.max(1, Math.round(v * m)) : v);

/** ชื่อแสดงของบรรทัดพิเศษ (หน้าจอ) */
export const LINE_LABEL: Record<RollKind, string> = { str: "STR", agi: "AGI", vit: "VIT", int: "INT", dex: "DEX", luk: "LUK", hit: "HIT", flee: "FLEE", crit: "CRIT", atkPct: "ATK/MATK %", defPct: "DEF %", hpPct: "MAX HP %", spPct: "MAX SP %" };

/** ออฟสุ่มของอาวุธดรอปบอสระดับแดง (ดันเจี้ยน): ค่าหลักไม่คูณ (m=1) ได้บรรทัดพิเศษ BOSS.off.lines จากกองชนิดเดียวกับอุปกรณ์ทั่วไป · สุ่มตอนดรอปครั้งเดียว server เก็บในชิ้น */
export function rollBossOff(rng: () => number = Math.random, kind: OffKind = "weapon"): GearRoll {   // ดรอปบอสเป็นอาวุธ
  const [lo, hi] = BOSS.off.lines;
  const n = lo + Math.floor(rng() * (hi - lo + 1));
  const pool = poolOf(kind);
  const x: RollLine[] = [];
  for (let i = 0; i < n && pool.length; i++) {
    let r = rng() * pool.reduce((a, b) => a + b.weight, 0), idx = 0;
    for (; idx < pool.length - 1; idx++) { r -= pool[idx].weight; if (r < 0) break; }
    const [kd] = pool.splice(idx, 1);
    x.push({ k: kd.k, v: lineValue(kd.k, BOSS.off.tier, BOSS.off.quality, kind) });
  }
  return { q: 0, m: 1, x };
}

/** อาวุธบอสโลก (shared/worldBossWeapons.ts · ผู้ใช้สั่ง 2026-10-23 "มีออฟสุ่มให้ 5 แถว"): ออฟสุ่ม 5 แถว ชนิดไม่ซ้ำ ค่าตามเทียร์ (rollTier) ระดับแดง
 *  คุณภาพแดง (q 5 · ตีบวกได้ถึง +25 · รีออฟแล้วยัง 5 แถว) · ค่าหลักไม่คูณ (m 1) = พลังตามสเกลเลเวลของชิ้นตรง ๆ */
export function wbwRoll(rollTier: number, lines: number, rng: () => number = Math.random): GearRoll {
  return { q: MAX_Q, m: 1, x: rollLines(rollTier, MAX_Q, rng, lines, "weapon") };   // อาวุธบอสโลก = อาวุธ (คริได้)
}
