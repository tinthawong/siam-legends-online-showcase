// ระบบธาตุ ช่วง S1 (ฝั่ง server เป็นผู้คำนวณทั้งหมด) · ตัวเลขทั้งหมดอยู่ที่ไฟล์นี้ไฟล์เดียว ปรับบาลานซ์ได้โดยไม่แตะโค้ด
// กติกา: art/_incoming/ui/element_vfx/element_vfx_handoff/element_system.md (v0.2)
// ขอบเขต S1: ธาตุมอน · ตารางแพ้ชนะ · ธาตุสกิล (โครงรับค่า) · ยันต์เคลือบอาวุธ · ส่ง element/advantage ให้หน้าจอ
// ยังไม่มี (S2/S3): ออร่า คอมโบ แช่แข็ง/ไหม้ ยันต์เกราะ โล่ผลึก กติกาผู้นำแมพ/บอสพิเศษ
//
// ลำดับคำนวณดาเมจ (ระบุตรงนี้เป็นหลัก):
//   ดาเมจฐาน → × ตัวคูณแพ้ชนะธาตุ (ที่นี่) → [S2: × ตัวคูณคอมโบ → × ตัวคูณแช่แข็ง] → ปัดเศษ Math.round "ครั้งเดียว" ตอนท้าย
//   ใน physicalAttack (shared/game.ts): ตัวคูณคูณก่อนปัด · DEF เสริม (defBonus) ลบหลังปัดเหมือนสูตรเดิม · คริติคอลไม่หัก DEF แต่คูณธาตุได้
//   ไร้ธาตุ (ตัวคูณ 1) ให้ผลเท่าสูตรเดิมทุกตัวเลข

export const ELEMENTS = ["fire", "water", "wind", "earth", "light", "dark"] as const;
export type Element = (typeof ELEMENTS)[number];

/** ค่าที่ไม่รู้จัก/ว่าง = ไร้ธาตุ (null) ห้ามทำให้ server ล้ม */
export const asElement = (v: unknown): Element | null => (typeof v === "string" && (ELEMENTS as readonly string[]).includes(v) ? (v as Element) : null);

// ตารางแพ้ชนะ (แถว = ธาตุที่ตี, คอลัมน์ = ธาตุของมอน ลำดับ ELEMENTS: ไฟ น้ำ ลม ดิน แสง มืด) ตามตารางข้อ 2 ใน element_system.md
export const MATCHUP_STRONG = 1.25, MATCHUP_EVEN = 1.0, MATCHUP_WEAK = 0.75, MATCHUP_LIGHT_DARK = 1.5;
const S = MATCHUP_STRONG, E = MATCHUP_EVEN, W = MATCHUP_WEAK, L = MATCHUP_LIGHT_DARK;
export const MATCHUP: Record<Element, Record<Element, number>> = {
  fire:  { fire: E, water: W, wind: E, earth: S, light: W, dark: W },
  water: { fire: S, water: E, wind: W, earth: E, light: W, dark: W },
  wind:  { fire: E, water: S, wind: E, earth: W, light: W, dark: W },
  earth: { fire: W, water: E, wind: S, earth: E, light: W, dark: W },
  light: { fire: E, water: E, wind: E, earth: E, light: E, dark: L },
  dark:  { fire: E, water: E, wind: E, earth: E, light: L, dark: E },
};

/** เพดานตัวคูณรวม (แพ้ชนะ × โบนัสอื่น) */
export const MUL_MIN = 0.6, MUL_MAX = 1.5;

/** ยันต์เคลือบอาวุธ: ครั้งละ 30 นาที รวมไม่เกิน 5 ชั่วโมง (ใช้ธาตุเดิมซ้ำ = ต่อเวลา · ธาตุใหม่ = แทนที่) */
export const COAT_STEP_MS = 30 * 60_000;
export const COAT_MAX_MS = 5 * 3_600_000;
/** คำสั่งทีมงานทดสอบยันต์ (ยังไม่มีไอเทมยันต์จริง): จำนวนนาทีสูงสุดต่อครั้ง */
export const ADMIN_COAT_MAX_MIN = 300;

export interface Coat { element: Element; expiresAt: number; }

/** Coat ถาวรที่สร้างจากธาตุของอาวุธที่สวมอยู่ (ม้วนคาถาธาตุ): ใช้กลไก attackElement/activeCoat เดิม โดยไม่มีวันหมดอายุ · ไม่มีธาตุ = null */
export const permanentCoat = (el: Element | null): Coat | null => (el ? { element: el, expiresAt: Number.MAX_SAFE_INTEGER } : null);

/**
 * ตัวคูณธาตุ (ธาตุที่ตี → ธาตุเป้าหมาย) · pvp = ตีผู้เล่น/ดวล/สนาม: ไม่ใช้ธาตุ (ตัวคูณ 1)
 * bonus = ตัวคูณอื่นที่รวมกันได้ (ช่อง S2/ของ) ผลรวมถูกบีบในช่วง MUL_MIN–MUL_MAX · advantage คิดจากตัวคูณแพ้ชนะล้วน (ไม่รวมโบนัส)
 */
export function elementMultiplier(att: unknown, def: unknown, opts: { pvp?: boolean; bonus?: number } = {}): { mul: number; advantage: 1 | 0 | -1 } {
  const a = asElement(att), d = asElement(def);
  if (opts.pvp || !a || !d) return { mul: 1, advantage: 0 };
  const m = MATCHUP[a][d];
  const bonus = typeof opts.bonus === "number" && Number.isFinite(opts.bonus) ? opts.bonus : 1;
  const mul = Math.min(MUL_MAX, Math.max(MUL_MIN, m * bonus));
  return { mul, advantage: m > 1 ? 1 : m < 1 ? -1 : 0 };
}

/** ยันต์ที่ยังไม่หมดอายุ ณ เวลา now (หมดแล้ว = null) */
export const activeCoat = (c: Coat | null | undefined, now: number): Coat | null => (c && asElement(c.element) && c.expiresAt > now ? c : null);

/** ใช้ยันต์: ธาตุใหม่แทนที่ (เริ่ม 30 นาที) · ธาตุเดิมที่ยังไม่หมดต่อเวลา 30 นาที รวมไม่เกิน 5 ชั่วโมงนับจากตอนนี้ · stepMs ปรับได้ (ทีมงานทดสอบ) */
export function applyCoat(cur: Coat | null | undefined, element: unknown, now: number, stepMs = COAT_STEP_MS): Coat | null {
  const el = asElement(element);
  if (!el || !(stepMs > 0)) return activeCoat(cur, now);
  const live = activeCoat(cur, now);
  const base = live && live.element === el ? live.expiresAt : now;
  return { element: el, expiresAt: Math.min(base + stepMs, now + COAT_MAX_MS) };
}

/** ธาตุของการโจมตีผู้เล่น: ธาตุของสกิลเองก่อน · ไม่มีใช้ธาตุยันต์เคลือบ · ไม่มีทั้งสอง = ไร้ธาตุ (null) */
export function attackElement(skillElement: unknown, coat: Coat | null | undefined, now: number): Element | null {
  return asElement(skillElement) ?? activeCoat(coat, now)?.element ?? null;
}

/** ฟิลด์ธาตุในเหตุการณ์โจมตีที่ส่งหน้าจอ: ไร้ธาตุ = ไม่ส่งเลย (เวอร์ชันหน้าจอเก่าไม่พัง) */
export const elementFields = (el: Element | null, advantage: 1 | 0 | -1): { element?: Element; advantage?: 1 | 0 | -1 } => (el ? { element: el, advantage } : {});

/** ตรวจค่าธาตุในข้อมูล (มอน/สกิล): คืนรายการที่พิมพ์ผิด ให้ผู้เรียก log คำเตือน (ไม่ throw) */
export function badElements(table: Record<string, { element?: unknown }>): string[] {
  return Object.entries(table).filter(([, d]) => d.element !== undefined && !asElement(d.element)).map(([id, d]) => `${id}: ${String(d.element)}`);
}

// =====================================================================================================================
// ช่วง S2: ออร่า · คอมโบ 6 แบบ · สถานะบนมอน (แช่แข็ง/ไหม้/ลาวา) — ตัวเลขทั้งหมดปรับได้ที่นี่ (element_system.md ข้อ 3–4)
// หมายเหตุลำดับตัวคูณ: เพดาน MUL_MIN–MUL_MAX บีบเฉพาะ "แพ้ชนะธาตุ × โบนัสของ" · ตัวคูณคอมโบ (×1.5/×2) และแช่แข็ง (+55% เวท) คูณต่อท้ายนอกเพดาน
// แล้วปัดเศษครั้งเดียว (ไม่งั้นแสง+มืดตี ×2 ไม่มีทางเกิดได้) ไร้ธาตุไม่ติดออร่า ไม่จุดคอมโบ
// =====================================================================================================================

export const AURA_MS = 6000;       // ออร่าติดนาน 6 วินาที (นับแยกต่อธาตุ ตีซ้ำ = ต่ออายุ)
export const MAX_AURAS = 6;        // ต่อมอนสูงสุด 1 รายการต่อธาตุ

export type ComboKind = "vaporize" | "freeze" | "wildfire" | "lava" | "crystallize" | "eclipse";
const pairKey = (a: Element, b: Element) => (a < b ? `${a}+${b}` : `${b}+${a}`);
/** คู่ธาตุ → คอมโบ (ไม่สนลำดับ) · แสง/มืดจับคู่กันเองเท่านั้น · ธาตุเดียวกันไม่เกิดคอมโบ */
export const COMBO_OF: Record<string, ComboKind> = {
  [pairKey("water", "fire")]: "vaporize",
  [pairKey("water", "wind")]: "freeze",
  [pairKey("fire", "wind")]: "wildfire",
  [pairKey("earth", "fire")]: "lava",
  [pairKey("earth", "water")]: "crystallize",
  [pairKey("earth", "wind")]: "crystallize",
  [pairKey("light", "dark")]: "eclipse",
};
export const comboFor = (a: unknown, b: unknown): ComboKind | null => {
  const x = asElement(a), y = asElement(b);
  return x && y && x !== y ? COMBO_OF[pairKey(x, y)] ?? null : null;
};

/** ตัวคูณลูกที่จุดคอมโบ (คูณต่อจากแพ้ชนะธาตุ) */
export const COMBO_MUL = { vaporize: 1.5, eclipse: 2 } as const;
export const FREEZE_MS = 2000;               // แช่แข็ง: ขยับ/โจมตี/ร่ายไม่ได้
export const FREEZE_COOLDOWN_MS = 6000;      // ติดซ้ำได้ทุก 6 วินาที (นับจากตอนเริ่มแช่ครั้งก่อน)
export const FREEZE_MAGIC_BONUS = 0.55;      // ระหว่างแช่แข็งรับดาเมจเวท +55% (กายภาพไม่เพิ่ม)
export const BURN_MS = 5000;                 // ไหม้ (ไฟลามทุ่ง/ศิลาหลอมเหลว)
export const BURN_TICK_MS = 1000;
export const BURN_PCT = 0.03;                // −3% ของ MaxHP ต่อวินาที
export const WILDFIRE_RADIUS = 2;            // ช่อง (ระยะ cheb รอบเป้าหมาย)
export const LAVA_ATK_DEBUFF = 0.25;         // ATK/MATK ของมอน −25% ระหว่างไหม้แบบลาวา
export const ECLIPSE_BLAST_RADIUS = 2;       // แรงระเบิดสุริยุปราคา: มอนตัวอื่นเท่าดาเมจก่อนคูณ ×2
/** ผู้นำแมพ/บอส (MobDef.boss) */
export const LEADER = { canFreeze: false, burnDamageMul: 0.1, comboMul: { vaporize: 1.25, eclipse: 1.5 } as Record<string, number>, lavaDebuffApplies: true };
/** ผลึกศิลา: ส่งข้อความคอมโบให้หน้าจอเห็นป้าย */
export const CRYSTALLIZE_EMIT_COMBO = true;
/** ผลึกศิลา = โล่ปาร์ตี้ (ผู้ใช้สั่ง 2026-11-16 "ทำให้มีผล"): ผู้จุด + เพื่อนปาร์ตี้ในรัศมี ได้โล่ดูดซับดาเมจจากมอน/บอส (ไม่กันดาเมจผู้เล่น PK)
 *  โล่ = % ของ MaxHP ของผู้ได้รับเอง · ไม่ซ้อน (ได้ใหม่ = เอาค่าที่มากกว่า + ต่อเวลา) · ผู้จุดคนเดิมจุดได้ทุก CD */
export const CRYSTALLIZE_SHIELD_PCT = 0.10;
export const CRYSTALLIZE_SHIELD_MS = 8000;
export const CRYSTALLIZE_RADIUS = 6;          // ช่อง (cheb รอบผู้จุด)
export const CRYSTALLIZE_CD_MS = 10_000;
