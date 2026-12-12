// ระบบสถานะ (บัฟ/ดีบัฟ) + สกิลที่ออกฤทธิ์จริง (ขั้น B2) — ตัวเลขกติกาทั้งหมดอยู่ที่นี่ · ไฟล์เล็ก ไม่ import ข้อมูลสกิล (main chunk ใช้ได้)
// ค่าต่อระดับของสกิลอยู่ shared/data/skills.json (effects[].values) ห้ามฮาร์ดโค้ดซ้ำที่นี่

/**
 * สวิตช์ฝั่ง server: เปิด = สถานะบัฟ/ดีบัฟในหน่วยความจำของแมพ + สกิลที่เรียนแล้วใช้ในการต่อสู้ได้ (ต้องเปิด SKILL_LEARN_ENABLED ด้วยจึงมีสกิลที่เรียนไว้) + พาสซีฟเข้าสูตรค่าพลัง
 * ปิด (ค่าเริ่มต้น) = เท่าเดิม 100%: ไม่มีสถานะ ไม่ส่งข้อความ fx/cast ไม่รับสกิลที่ต้องเรียน ไม่แก้ derive/ความเร็ว
 * ฝั่ง client ต้องเปิดด้วย ?status=1 จึงจะโหลดโค้ดแสดงสถานะ (dynamic import) · สถานะไม่เก็บ D1 (หายเมื่อออกเกม/วาป/ตาย)
 */
export const STATUS_EFFECTS_ENABLED = true;
import { FX_SKILLS, RITUAL_REACH_WORLD_PX, fxCastMs, fxMoveLockMs, fxMs, isGunFx, v3Ms } from "./pathFxConfig";
import { SKILL_BALANCE_ENABLED, V2_OTHERS_MUL_MAX } from "./skillBalance";

/** ดีบัฟที่ระบบรู้จัก (บัฟของผู้เล่นใช้ kind = id สกิล เช่น muay_v1_b1) */
export const DEBUFF_KINDS = ["stun", "slow", "poison", "armor_break", "silence", "heal_cut", "root", "hit_down", "burn", "bleed"] as const;   // bleed = เลือดไหล (ภูผาน้ำตกทอง 2026-11-26 · ดาเมจทุกวิแบบพิษ ตัวเลขสีแดง)   // burn = ติดไฟ (ลานเพลิงเรือทอง 2026-11-25 · เสียเลือดทุกวิแบบพิษ)   // root/hit_down = มอนต้นไม้ทองคำ (2026-11-24)   // silence/heal_cut = บอสปู่ร้อยพระ (ห้ามใช้สกิล · ฮีลที่ได้รับลด power %)
export type DebuffKind = (typeof DEBUFF_KINDS)[number];
export const isDebuffKind = (k: unknown): k is DebuffKind => typeof k === "string" && (DEBUFF_KINDS as readonly string[]).includes(k);

/** กติกาต่อชนิดดีบัฟ: maxStacks = ซ้อนจากแหล่งเดียวกันได้กี่ชั้น (ใช้แหล่งเดียวกัน = ต่อเวลา + เพิ่มชั้น) · cap = เพดานค่ารวม (stun ไม่มีค่า) · maxMs = เวลานานสุดต่อครั้ง */
export const DEBUFF_RULES: Record<DebuffKind, { maxStacks: number; cap: number; maxMs: number }> = {
  stun: { maxStacks: 1, cap: 0, maxMs: 5000 },
  slow: { maxStacks: 1, cap: 70, maxMs: 15_000 },          // cap = % ช้าลงสูงสุด
  poison: { maxStacks: 3, cap: 0, maxMs: 20_000 },
  armor_break: { maxStacks: 3, cap: 60, maxMs: 20_000 },   // cap = DEF ลดสูงสุด (จุด % ของ defPct และ % ของ DEF เสริม)
  silence: { maxStacks: 1, cap: 0, maxMs: 5000 },          // ใช้สกิลไม่ได้ (ตีปกติ/เดิน/กินยาได้)
  heal_cut: { maxStacks: 1, cap: 90, maxMs: 10_000 },      // cap = ฮีลที่ได้รับลดสูงสุด %
  root: { maxStacks: 1, cap: 0, maxMs: 5000 },             // ตรึงขา: เดินไม่ได้ (ตี/ใช้สกิล/กินยาได้)
  hit_down: { maxStacks: 1, cap: 50, maxMs: 10_000 },      // cap = ความแม่น (HIT) ลดสูงสุด %
  burn: { maxStacks: 1, cap: 0, maxMs: 10_000 },
  bleed: { maxStacks: 1, cap: 0, maxMs: 10_000 },          // เลือดไหล: ดาเมจทุกรอบเหมือนพิษ (power = ดาเมจต่อรอบ)          // ติดไฟ: ดาเมจทุกรอบเหมือนพิษ (power = ดาเมจต่อรอบ)
};
/** แหล่งต่างกันของสถานะชนิดเดียวกัน เก็บได้ไม่เกินเท่านี้ (เกิน = ตัวที่อ่อนสุดหลุด) */
export const MAX_SOURCES_PER_KIND = 5;
/** สถานะรวมต่อ entity ไม่เกินเท่านี้ (กันข้อมูลบวม) */
export const MAX_STATUS_PER_ENTITY = 16;

/** พิษ: ดาเมจเป็นรอบ ๆ ละ POISON_TICK_MS (ไม่คริ ไม่หัก DEF) */
export const POISON_TICK_MS = 1000;
/** พิษไม่ทำให้ผู้เล่นเลือดต่ำกว่านี้ (ผู้เล่นสลบเพราะมอนตีเท่านั้น — กฎเดิมของเกม ไม่ให้สถานะฆ่าตรง ๆ) */
export const POISON_PLAYER_MIN_HP = 1;

/** เพดานผลรวมของบัฟ (หลังรวมพาสซีฟ + บัฟทุกชนิด) */
export const MOD_CAPS = { atkPct: 100, matkPct: 100, defPct: 80, critPct: 60, hit: 200, flee: 300, maxHpPct: 100, maxSpPct: 100, aspdPct: 60, healGivenPct: 100 } as const;
/** DEF % (defPct) รวมสูงสุดหลังบัฟ */
export const DEF_PCT_MAX = 90;

/** กระสุนทะลุ/เส้นตรง: ตัวที่ 2, 3 ได้เท่านี้ของดาเมจ (ตามหมายเหตุในตารางสกิล "ตัวที่ 2–3 ได้ 70%") */
export const PIERCE_FALLOFF = 0.7;
/** เส้นตรงยาวสูงสุดจากผู้ยิง (ช่อง) */
export const LINE_LENGTH = 5;

/** วงดาเมจต่อเนื่องที่พื้น: ดาเมจทุก ๆ เท่านี้ (ตารางระบุ "ทุก 1 วิ นาน 6 วิ") · วงพร้อมกันในห้องไม่เกินเท่านี้ */
export const ZONE_TICK_MS = 1000;
/** สกิลที่เรียนที่ตีหลายครั้ง (hits > 1): ครั้งแรกทันที ครั้งต่อไปเว้นกี่ ms (server ยิงทีละฮิตตาม tick · ตัวเลข/ประกายขึ้นทีละครั้ง เลือดมอนลดทีละฮิต) · ผู้ใช้สั่ง: อยากได้เกมตีหลายฮิต */
export const SKILL_HIT_GAP_MS = 100;
/** ท่าที่ต้อง "ง้าง" ก่อนดาเมจลง (ms จากกดถึงจังหวะกระแทก) — ตรงกับ IMPACT_MS ของ client/src/classSprites/skillVfx.ts · ลดเลขนี้ = ออกไวขึ้น (แต่ภาพง้างไม่ตรง) */
export const SKILL_WINDUP_MS: Record<string, number> = { muay_v1_a1: 0, mage_arch_a1: fxMs(1.4), mage_arch_a2: fxMs(0.78), mage_arch_a3: fxMs(1.3), mage_arch_u1: fxMs(1.72), mage_arch_t1: fxMs(0.36), mage_elem_a1: fxMs(1.2), mage_elem_a2: fxMs(1.3), mage_elem_t2: fxMs(1.05), twin_raja_a1: fxMs(0.3), twin_raja_a2: fxMs(0.28), twin_raja_a3: fxMs(0.24), twin_garuda_t1: fxMs(0.1), twin_garuda_t2: fxMs(0.18), twin_naga_a1: fxMs(0.19), twin_naga_a3: fxMs(0.5), gun_hawk_a1: fxMs(0.15), gun_hawk_a2: fxMs(0.18), gun_hawk_a3: fxMs(0.19), gun_hawk_u1: fxMs(0.26), gun_bull_t1: fxMs(0.11), gun_cobra_t1: fxMs(0.16) };   // สกิลสายจอมเวท: ดาเมจลงตอนเอฟเฟกต์โดนเป้า (client/src/mageArchVfx.ts HIT_S ต้องตรงกัน)
/**
 * แผนดาเมจตามเฟรมเอฟเฟกต์ของสกิลสาย (ms นับจากกดใช้ · ตรงกับ onHit ของโมดูล client/src/vfx/*.js · tools/test_arch_vfx.mjs ตรวจ)
 *  all = ทุกจังหวะโดนทุกตัวในวง (น้ำหนัก w รวม = 1 → ดาเมจรวมเท่าค่าในตาราง) · cycle = จังหวะที่ i โดนตัวที่ i mod จำนวนเป้า (แต่ละตัวได้รวม = 1)
 *  stagger = ตัวที่ j โดนที่ at[0] + gap×j (ลำกวาดผ่านทีละตัว) · dist = เวลาโดนขึ้นกับระยะ x จากผู้ร่าย (คลื่นพิธีกรรม) · dot = คูณโบนัส dotPct ของสาย
 */
export interface HitPlan { fx?: string; mode: "shaman" | "all" | "cycle" | "stagger" | "dist" | "gale" | "primal" | "sweep" | "spin" | "slowarc" | "fork" | "ring" | "gatling" | "pounce" | "wave"; at: number[]; w?: number[]; gap?: number; span?: number; reachPx?: number; max?: number; dot?: boolean; pow?: boolean; spread?: boolean; gaps?: number[]; pAt?: number[]; distK?: number | number[]; radPx?: number }
export const SKILL_HIT_PLAN: Record<string, HitPlan> = {
  // หมอผี: mode "shaman" = เวลาโดนจากการรันโมดูลเอฟเฟกต์จริงตอนกด (shared/shamanFx.ts shamanHits) · w[0] = ส่วนดาเมจต่อจังหวะ
  shaman_v1_a2: { mode: "shaman", fx: "phong", at: [], w: [1] },          // ลูกไฟผีโพง: 1 จังหวะ
  shaman_v1_a3: { mode: "cycle", at: Array.from({ length: 6 }, (_, i) => fxMs(1.55 + i * 0.1)) },   // วิญญาณหิวกระหาย (แทนฝูงผีพราย 2026-10-29 · เอฟเฟกต์ spirit2): วิญญาณ 6 ตัว ตัวที่ i กัดเป้า i mod n ที่ 1.55 + 0.1i (spSpec ใน hermitDarkV2_a.js)
  shaman_v2_a2: { mode: "shaman", fx: "vengeful", at: [], w: [1 / 6] },
  // ขั้น 3 (shaman_v3_pack 2026-10-29): pow = ส่วนดาเมจต่อจังหวะตาม power ที่โมดูลแจ้ง (เทียบผลรวมของเป้านั้น = ดาเมจรวมเท่าตาราง) · spread = ทุกจังหวะโดนทุกเป้าในวง (โมดูลยิงใส่เป้าหลักอย่างเดียว)
  shaman_v3_a1: { mode: "shaman", fx: "devour", at: [], pow: true },              // เวทกลืนกิน: ปากผีกัด 4 ครั้ง (0.25 ×4)
  shaman_v3_a2: { mode: "shaman", fx: "ritual", at: [], pow: true },              // พิธีสังเวยวิญญาณ: วงวิญญาณ 0.2 + เสาโดน 0.35 ×2
  shaman_v3_a3: { mode: "shaman", fx: "ghost_parade", at: [], pow: true, spread: true },   // ขบวนผีร้อยตน: ผีพุ่ง 12 ระลอก รวม 1.0 · ทุกตัวในวงโดนทุกระลอก   // วิญญาณอาฆาต: หัวผี 6 ตัว (เวลาตามระยะ)
  shaman_v2_a3: { mode: "all", at: Array.from({ length: 11 }, (_, k) => fxMs(1.45 + k * 0.55)) },   // คำสาปทุกข์ทรมาน (แทนพิธีเรียกปอบ 2026-10-29 · เอฟเฟกต์ curse2): ดวงตาสาปผ่า 11 จังหวะ ทุก 0.55 วิ (CURSE_TICKS ใน hermitDarkV2_a.js) · จังหวะละ 1/11 = ดาเมจรวมเท่าตาราง
  mage_dark_a1: { mode: "all", at: [1.0, 1.4, 1.8, 2.2].map(fxMs), w: [0.3, 0.25, 0.25, 0.25], dot: true },          // หมอกพิษมรณะ: 4 tick
  mage_dark_a2: { mode: "all", at: [0.95, 1.35, 1.75, 2.15].map(fxMs), w: [1, 0.3, 0.3, 0.3] },                          // คำสาปทุกข์ทรมาน: ตราลง + 3 tick
  mage_dark_a3: { mode: "cycle", at: Array.from({ length: 9 }, (_, i) => fxMs(1.45 + i * 0.085)) },          // วิญญาณหิวกระหาย: 9 ตัว วนกัดเป้า
  mage_dark_u1: { mode: "dist", at: [fxMs(2.02)], span: fxMs(0.6), reachPx: RITUAL_REACH_WORLD_PX },                       // พิธีสังเวยวิญญาณ: คลื่นกวาดตามระยะ
  mage_dark_t1: { mode: "all", at: [0.7, 1.1, 1.5, 1.9].map(fxMs), w: [0.25, 0.25, 0.25, 0.25] },                     // เวทกลืนกิน: 4 tick (ดูดเลือดทุก tick)
  mage_dark_t2: { mode: "all", at: [1.1, 1.75].map(fxMs), w: [0.4, 0.6] },                                              // ตรึงวิญญาณ: กรงปิด 2 จังหวะ
  mage_elem_t1: { mode: "all", at: [1.1, 1.75].map(fxMs), w: [0.45, 0.55] },                                   // วงเวทหน่วงธาตุ: โดมน้ำ 2 จังหวะ
  mage_elem_a3: { mode: "gale", at: [] },                                                                     // เกลียวลมธาตุ: สว่านลมทะลุเส้น ตัวไกลโดนทีหลัง (เวลาจาก elemHitMs)
  mage_elem_u1: { mode: "primal", at: [] },                                                                    // มหาปฐมธาตุ: คลื่นดินแผ่จากหน้าตัว (เวลาจาก elemHitMs)
  mage_arch_t2: { mode: "stagger", at: [fxMs(0.95)], gap: fxMs(0.2), max: 8 },                                              // วงเวทกวาดฟ้า: ลำกวาดผ่านทีละตัว
  twin_raja_u1: { mode: "all", at: [0.5, 0.62, 0.74, 0.86, 0.98, 1.1, 1.35].map(fxMs), w: [0.08, 0.08, 0.08, 0.08, 0.08, 0.08, 0.52] },   // เทพอสุราล้างเลือด: 6 ดาบฟันลงทีละเล่ม + ฟันรวม
  twin_raja_t1: { mode: "sweep", at: [] },                                                                  // ฟันกวาดสองสาย: หมุน 2 รอบ แต่ละตัวโดนรอบละครั้ง (เวลาจาก asuraSweepMs ตามตำแหน่ง)
  twin_raja_t2: { mode: "all", at: [fxMs(1.05)], w: [1] },
  twin_naga_a2: { mode: "all", at: [0.18, 0.55, 0.9, 1.25, 1.6].map(fxMs), w: [0.7, 0.15, 0.15, 0.15, 0.15] },   // ฟันเลือดไหลไม่หยุด: ฟัน + DoT 4 ติ๊ก
  twin_naga_u1: { mode: "all", at: [1.0, 1.35, 1.7].map(fxMs), w: [0.6, 0.4, 0.8] },   // เงาพิษแปดทิศ: กัด 2 รอบ + ระเบิดปิด (ทุกตัว)
  twin_naga_t1: { mode: "slowarc", at: [] },   // ปาดเงาชะลอ: ใบมีดปาดรอบตัว เวลาตามตำแหน่ง (nagaSlowMs)
  twin_naga_t2: { mode: "all", at: [fxMs(0.7)], w: [1] },
  gun_hawk_t1: { mode: "all", at: [0.11, 0.185, 0.26, 0.335, 0.41, 0.485].map(fxMs), w: [0.22, 0.22, 0.22, 0.22, 0.22, 0.35] },   // ยิงเร็วเหยี่ยว: 6 นัดใส่เป้าหลัก
  gun_hawk_t2: { mode: "fork", at: [] },
  // นักปืน สายกระทิง: วงระเบิดรอบเป้าหลัก · ลำดับ rank = ระยะแนวนอนจากเป้าหลัก (ใกล้→ไกล) เวลาที่ rank r = at + gaps×r (+ distK×ระยะ/radPx) · pAt = เวลาของเป้าหลัก (rank 0) ถ้ามี
  gun_bull_a1: { mode: "ring", at: [0.405].map(fxMs), pAt: [0.38].map(fxMs), gaps: [0.055].map(fxMs), w: [1] },   // ระเบิดห่ากระสุน: เป้าหลักโดนก่อน ลูกระเบิดย่อยตกตามระยะ
  gun_bull_a2: { mode: "gatling", at: [] },   // ปืนกลสาดหนัก: เวลาตามระยะแนวตัว (bullGatlingMs)
  gun_bull_a3: { mode: "all", at: [0.45, 0.75, 1.05, 1.35, 1.65, 1.95].map(fxMs), w: [0.6, 0.5, 0.5, 0.5, 0.5, 0.5] },   // กระสุนเพลิงลูกใหญ่: ไฟลุก 6 ติ๊ก
  gun_bull_u1: { mode: "ring", at: [0.55, 1.7].map(fxMs), gaps: [0.02, 0.025].map(fxMs), w: [1.5, 2.8] },   // ถล่มฟ้าดินแตก: กระทิงชน (1.5) + ระเบิดปิด (2.8)
  // นักปืน สายงู: กับดัก/ระเบิดวงรอบเป้าหลัก (เวลาตามระยะจากจุดกลาง)
  gun_cobra_a1: { mode: "ring", at: [fxMs(0.8)], distK: fxMs(0.12), radPx: 96, w: [1] },   // กับดักระเบิดหน่วง: ระเบิด 0.8 วิ
  gun_cobra_a2: { mode: "ring", at: [fxMs(0.42)], distK: fxMs(0.12), radPx: 96, w: [1] },   // ลูกระเบิดควัน
  gun_cobra_a3: { mode: "ring", at: [fxMs(0.35)], distK: fxMs(0.1), radPx: 96, w: [1] },   // กับดักตรึงเท้า
  gun_cobra_u1: { mode: "ring", at: [0.95, 2.0].map(fxMs), gaps: [0, fxMs(0.025)], distK: [fxMs(0.81), 0], radPx: 152, w: [1.2, 2.6] },   // ระเบิดลูกโซ่: ทุ่นระเบิดไล่จากกลางวงออกไป (ประมาณ) + ระเบิดปิด
  gun_cobra_t2: { mode: "all", at: [0.48, 0.78, 1.08, 1.38, 1.68, 1.98].map(fxMs), w: [1, 1, 1, 1, 1, 1] },   // หมอกควันพิษ: 6 ติ๊ก
  // นักมวย สายพยัคฆ์ (MuayTigerVfx): เวลาโดนนับจากเฟรมเกิดผลของท่า (imp/fps ในโมดูล) · ทุกเป้าที่ server เลือกโดนพร้อมกันทุกจังหวะ
  // นักมวย สายพยัคฆ์ V3 (MuayTigerV3Vfx · ผู้ใช้สั่ง 2026-10-20): จังหวะ/สัดส่วนตามฮิตในโมดูล (ความเร็ว 1 เท่า · v3Ms) · ดาเมจรวม = % ของสกิลเท่าเดิม
  muay_tiger_a1: { mode: "all", at: [0.14, 0.26, 0.38, 0.62].map(v3Ms), w: [350, 350, 350, 1150] },   // กรงเล็บพยัคฆ์: ฟัน 3 + กรงเล็บกากบาทยักษ์
  muay_tiger_a2: { mode: "all", at: [0.34, 0.52].map(v3Ms), w: [700, 1700] },   // กระโจนข้ามฟ้า: เตะดิ่ง + ตะปบทุบพื้น
  muay_tiger_a3: { mode: "all", at: [...Array.from({ length: 6 }, (_, i) => 0.15 + i * 0.075), 0.78].map(v3Ms), w: [...Array(6).fill(260), 1400] },   // พายุเข่าพยัคฆ์: รัวเข่า 6 + เข่าบิน
  muay_tiger_u1: { mode: "all", at: [...Array.from({ length: 10 }, (_, i) => 0.14 + i * 0.085), 1.15].map(v3Ms), w: [...Array(10).fill(220), 1300] },   // พยัคฆ์หมื่นกรงเล็บ: ฟันรัว 10 + วงกรงเล็บ (อยู่กับที่)
  muay_tiger_t1: { mode: "all", at: [0.64].map(v3Ms), w: [1] },   // ตะปบฉีกเดี่ยว: ย่อรวมพลังแล้วตะปบครั้งเดียว
  muay_tiger_t2: { mode: "all", at: [0.34, 0.56, 0.8].map(v3Ms), w: [600, 600, 1500] },   // คำรามพยัคฆ์: คลื่นเสียง 2 + คำรามปิด (อยู่กับที่)
  // นักมวย สายลมปราณ (MuayChiVfx): เวลานับจากเฟรมเกิดผลของท่า (imp/fps) · ค่าคงที่ตรงกับ TIMING ในโมดูล
  // นักมวย สายลมปราณ V3 (MuayChiV3Vfx · ผู้ใช้สั่ง 2026-10-20): จังหวะ/สัดส่วนตามฮิตในโมดูล (ความเร็ว 1 เท่า · v3Ms) · ดาเมจรวม = % ของสกิลเท่าเดิม
  muay_chi_a1: { mode: "all", at: [0.14, 0.3, 0.52].map(v3Ms), w: [500, 500, 1300] },   // ฝ่ามือสะท้านปราณ: ฟาดฝ่ามือ 2 + ฝ่ามือสะท้านปราณ
  muay_chi_a2: { mode: "all", at: [0.34, 0.62].map(v3Ms), w: [600, 1400] },   // คลื่นปราณกระแทกกลับ: คลื่น + คลื่นใหญ่ (ยืนที่เดิม · ทุกตัวในวง)
  muay_chi_a3: { mode: "all", at: [...Array.from({ length: 5 }, (_, i) => 0.14 + i * 0.075), 0.62].map(v3Ms), w: [...Array(5).fill(200), 1000] },   // ตรึงปราณชีพจร: จิ้มจุด 5 + โซ่ปราณตรึง
  muay_chi_u1: { mode: "all", at: [0.36, 0.6].map(v3Ms), w: [800, 3700] },   // ฝ่ามือมหาปราณ: เข่า + ฝ่ามือยักษ์จากฟ้า (ทุกตัวในวง)
  muay_chi_t1: { mode: "all", at: [0.5, 1.0, 1.5].map(v3Ms), w: [4, 4, 6] },   // ปราณฟื้นกาย: ในไฟล์เป็นท่าฟื้นตัวเอง 3 จังหวะ → ดาเมจ+ดูดเลือดลงตามจังหวะปราณไหลขึ้น (สัดส่วน 4/4/6)
  muay_chi_t2: { mode: "all", at: [0.2, 0.34, 0.58].map(v3Ms), w: [350, 350, 900] },   // สะกดปราณศัตรู: หมัดปราณ 2 + ตราสะกด (ยืนที่เดิม · ทุกตัวในวง)
  // นักมวย สายคชสาร (MuayKachaVfx): เวลานับจากเฟรมเกิดผลของท่า (imp/fps) · ค่าคงที่ตรงกับ TIMING ในโมดูล
  // นักมวย สายคชสาร V3 (MuayV3KachaVfx · ผู้ใช้สั่ง 2026-10-20): จังหวะ/สัดส่วนตามฮิตในโมดูล (ความเร็ว 1 เท่าตาม HTML · v3Ms) · ดาเมจรวม = % ของสกิลเท่าเดิม (w ถูกหารผลรวม)
  muay_kacha_a1: { mode: "all", at: [...Array.from({ length: 8 }, (_, i) => 0.13 + i * 0.065), 0.76].map(v3Ms), w: [...Array(8).fill(150), 1800] },   // คชสารรัวหมัด: รัว 8 หมัด + หมัดปิดช้างวิญญาณ
  muay_kacha_a2: { mode: "all", at: [0.14, 0.3, 0.52].map(v3Ms), w: [500, 600, 2000] },   // เตะงาคู่ผ่าฟ้า: เตะข้าง → เตะหวด → เตะบินผ่ากากบาท
  muay_kacha_a3: { mode: "all", at: [0.2, 0.5].map(v3Ms), w: [500, 2100] },   // ช้างเหยียบพื้นสะเทือน: เข่า → เข่าบินช้างกระทืบ
  muay_kacha_u1: { mode: "all", at: [...Array.from({ length: 12 }, (_, i) => 0.14 + i * 0.05), ...Array.from({ length: 4 }, (_, i) => 0.74 + i * 0.035), 1.1].map(v3Ms), w: [...Array(16).fill(120), 4000] },   // พญาคชสารบดขยี้: รัว 16 + ปิดท้าย
  muay_kacha_t1: { mode: "all", at: [0.14, 0.3, 0.5].map(v3Ms), w: [400, 500, 1600] },   // เหวี่ยงงวงกวาด: เตะกวาด 2 + กวาดช้างวิญญาณ (ทุกตัวในวง)
  muay_kacha_t2: { mode: "all", at: [0.2, 0.62, 0.8, 1.08].map(v3Ms), w: [400, 500, 500, 1600] },   // ศิลาถล่มคชสาร: เข่ายก → ศิลาตก 2 ระลอก → ช้างทุบศิลายักษ์ (ทุกตัวในวง)
  gun_bull_t2: { mode: "ring", at: [0.26].map(fxMs), distK: fxMs(0.2), radPx: 96, w: [1] },   // แรงระเบิดสะเทือน: คลื่นแผ่จากจุดกลาง   // กระสุนแฉกทะลวง: ทะลุทุกตัวบนเส้น เวลาตามระยะ (hawkForkMs) เป้าหลัก 0.9 / ตัวอื่น 0.75   // ตรึงเงาศัตรู: เข็มตรึงทุกตัวในวง
  twin_garuda_a1: { mode: "spin", at: [] },   // ฟันหมุนวาย: ทุกตัวโดน 2 ที เวลาตามระยะจากตัว (garudaSpinMs)
  twin_garuda_a2: { mode: "all", at: [0.2, 0.42, 0.64, 0.86, 1.1].map(fxMs), w: [0.5, 0.3, 0.3, 0.3, 0.6] },   // พายุดาบสองสาย: 5 จังหวะรอบเป้า
  twin_garuda_a3: { mode: "all", at: [0.55, 0.85, 1.15, 1.45, 1.75, 2.05].map(fxMs), w: [0.4, 0.4, 0.4, 0.4, 0.4, 0.8] },   // ทอร์นาโด: 5 ฟัน + สลายพายุ
  twin_garuda_u1: { mode: "all", at: [0.7, 0.9, 1.1, 1.3, 1.6].map(fxMs), w: [0.25, 0.25, 0.25, 0.25, 1] },   // วายุสังหารหมื่นดาบ: ฝนดาบ 4 ระลอก + ลมกวาดปิด                                                   // อสุราถล่มพื้น: ถล่มกลางวงครั้งเดียว
};
export const MAX_ZONES = 24;

/**
 * ท่าตามเฟรมเอฟเฟกต์ (นักดาบคู่ V2): ดาเมจลงตามเวลา (ms นับจากกดใช้) ตรงกับเฟรมใน client/src/classSprites/vfx/dualV2Skill.ts
 * share = ส่วนของดาเมจรวม (damagePct) · to: primary = เป้าที่กด · all = ทุกเป้าในวง (ตัวอื่นคูณ othersMul) · otherDelay/stagger = ตัวอื่นช้ากว่ากี่ ms / ทีละกี่ ms ต่อตัว
 * stun = มึนเป้า (เวลาจาก stunSec) · status = ติดไฟ+ช้า (statusSec/slowPct/burnPct) หลังโดนฮิตนี้ · share 0 = ไม่ตี (เฉพาะมึน)
 */
export interface SeqEvent { at: number; share: number; to: "primary" | "all"; otherDelay?: number; stagger?: number; stun?: true; status?: true; dist?: { x0: number; pxPerSec: number; abs?: true }; perCount?: number; perIdx?: number }   // perCount = บวก ms ต่อจำนวนเป้า (สูงสุด 6) · perIdx = บวก ms ต่อลำดับเป้า
//    // dist = ลงช้าตามระยะข้างหน้า: at + max(0, ระยะพิกเซล − x0) / pxPerSec
export interface SeqConfig { events: SeqEvent[]; othersMul: number }
const rushSlashes: SeqEvent[] = Array.from({ length: 8 }, (_, i) => ({ at: 340 + 120 * i, share: 0.07, to: "all" as const, ...(i === 0 ? { status: true as const } : {}) }));
const novaClones: SeqEvent[] = Array.from({ length: 8 }, (_, i) => ({ at: 390 + 45 * i, share: 0.04, to: "primary" as const }));
export const SKILL_SEQ: Record<string, SeqConfig> = {
  // ฟันฟ้าแยกเมฆ: ฟัน 2 ครั้ง (0.50, 0.57) → ลำแสงลง 0.86 (ตัวอื่น 0.90 + 0.05 ต่อตัว)
  dual_v2_a1: { othersMul: 1, events: [{ at: 500, share: 0.15, to: "primary" }, { at: 570, share: 0.15, to: "primary" }, { at: 860, share: 0.70, to: "all", otherDelay: 40, stagger: 50 }] },
  // พายุเพลิงน้ำแข็ง: พุ่ง 0.2 → ฟัน 8 ครั้ง (0.34 + 0.12 ต่อครั้ง) → ฟันไขว้ใหญ่ 1.32
  dual_v2_a2: { othersMul: 0.6, events: [...rushSlashes, { at: 1320, share: 0.44, to: "all" }] },
  // อสุรานฤมิต: หยุดเวลา 0.28 → ร่างอสุรา 8 ร่างฟัน (0.39 + 0.045 ต่อร่าง) → ระเบิด 0.76 → ฟันไขว้ 1.10
  dual_v2_a3: { othersMul: 0.6, events: [{ at: 280, share: 0, to: "all", stun: true }, ...novaClones, { at: 760, share: 0.28, to: "all" }, { at: 1100, share: 0.40, to: "all" }] },
};
// ---- นักมวย V2 (DRAFT · เปิดด้วย MUAY_V2_ENABLED) เฟรมตามเอฟเฟกต์ client/src/classSprites/vfx/muayV2Skill.ts ----
// เข่าเหินทะลุฟ้า: กระแทก 0.34 (ตัวอื่น 0.42 + 0.05 ต่อตัว) · ศอกคู่ผ่าภูผา: เสาหินใต้ศัตรู 0.38 + (ระยะ−34px)/420 วิ · หมัดสุริยัน: หมัดทุบ 0.50 + คลื่น 3 ชั้น 0.58 / 0.66 / 0.74
SKILL_SEQ.muay_v2_a1 = { othersMul: 0.7, events: [{ at: 340, share: 1, to: "all", otherDelay: 80, stagger: 50 }] };
SKILL_SEQ.muay_v2_a2 = { othersMul: 0.8, events: [{ at: 380, share: 1, to: "all", dist: { x0: 34, pxPerSec: 420 } }] };
SKILL_SEQ.muay_v2_a3 = { othersMul: 0.7, events: [{ at: 500, share: 0.70, to: "all" }, { at: 580, share: 0.10, to: "all" }, { at: 660, share: 0.10, to: "all" }, { at: 740, share: 0.10, to: "all" }] };

// ---- นักปืน V2 (DRAFT · เปิดด้วย GUN_V2_ENABLED) เฟรมตามเอฟเฟกต์ client/src/classSprites/vfx/gunV2Skill.ts ----
// ห่ากระสุนฟ้าถล่ม: ห่าฝนตกใส่ตัวเป้า 6 ชุด 0.43 + 0.15n วิ (ชุดละ 5%) + กระสุนยักษ์ 1.26 วิ (70%, ตัวอื่น 1.31 + 0.05 ต่อตัว) · ตัวอื่นใช้จังหวะห่าฝนเดียวกับตัวหลัก (ประมาณ)
SKILL_SEQ.gun_v2_a1 = { othersMul: 0.8, events: [...Array.from({ length: 6 }, (_, j): SeqEvent => ({ at: 430 + 150 * j, share: 0.05, to: "all" })), { at: 1260, share: 0.70, to: "all", otherDelay: 50, stagger: 50 }] };
// กระสุนทะลวงพสุธา: ยิง 0.14 วิ กระสุนวิ่ง 900 px/วิ จากปากกระบอก (27 px หน้าตัว) ระเบิดใส่ทุกตัวที่ผ่าน (ใกล้กว่า 27 px = 0.14 วิ)
SKILL_SEQ.gun_v2_a2 = { othersMul: 0.8, events: [{ at: 140, share: 1, to: "all", dist: { x0: 27, pxPerSec: 900 } }] };
// ล็อกเป้าสังหาร: ลั่นไก TF = 0.32 + 0.07 ต่อเป้า (สูงสุด 6) ลำแสงตกที่ TF + 0.12 + 0.05 ต่อลำดับเป้า
SKILL_SEQ.gun_v2_a3 = { othersMul: 0.8, events: [{ at: 440, perCount: 70, perIdx: 50, share: 1, to: "all" }] };

// ---- ฤๅษี V2 (DRAFT · เปิดด้วย HERMIT_V2_ENABLED) เฟรมตามเอฟเฟกต์ client/src/classSprites/vfx/hermitV2Skill.ts · ดาเมจเวท ----
// วิญญาณพงไพรพุ่งล่า: ดวงเล็กถึงเป้า 0.47 + 0.035n วิ (+0.02 ต่อลำดับเป้า · ตัวหลัก 10 ดวง ตัวอื่น 5 ดวงโดยประมาณ ดวงละ 3%) + ดวงใหญ่ 1.10 วิ (70%, ตัวอื่น 1.15 + 0.05 ต่อตัว)
SKILL_SEQ.hermit_v2_a1 = { othersMul: 0.8, events: [...Array.from({ length: 10 }, (_, j): SeqEvent => ({ at: 470 + 35 * j, perIdx: 20, share: 0.03, to: j < 5 ? "all" : "primary" })), { at: 1100, share: 0.70, to: "all", otherDelay: 50, stagger: 50 }] };
// รากพงไพรกลืนพสุธา: รากวิ่ง 480 px/วิ จากหน้าตัว 34 px ถึงเป้าแล้วบาน = 0.46 วิ + |ระยะ − 34 px| / 480 (+0.03 ต่อลำดับเป้า)
// (สกิล 2 เปลี่ยนเป็นฮีลวงรอบตัวแล้ว: ไม่มีเฟรมดาเมจ · ฮีล 3 คลื่นตาม SKILL_HEAL_PULSES)
// พายุป่าหมื่นใบ: ตัดซ้ำ 8 ครั้ง (0.41 + 0.111n วิ ครั้งละ 5%) แล้วพายุระเบิด 1.20 วิ (60%, +0.03 ต่อลำดับเป้า)
SKILL_SEQ.hermit_v2_a3 = { othersMul: 0.8, events: [...Array.from({ length: 8 }, (_, k): SeqEvent => ({ at: Math.round(411 + 111 * k), share: 0.05, to: "all" })), { at: 1200, perIdx: 30, share: 0.60, to: "all" }] };

// ปรับสมดุล (shared/skillBalance.ts · 2026-10-19): สกิล V2 เป้ารองโดนไม่เกิน 70% ของเป้าหลัก
if (SKILL_BALANCE_ENABLED) for (const [id, c] of Object.entries(SKILL_SEQ)) if (/_v2_a[123]$/.test(id)) c.othersMul = Math.min(c.othersMul, V2_OTHERS_MUL_MAX);

/** บัฟต่อยซ้ำ/ฟันซ้ำ: ครั้งแรกที่ first ms แล้วทุก gap ms (ตรงจังหวะของเอฟเฟกต์) ในระยะ range ช่องจากผู้ใช้ */
/** hits = ฮิตต่อรอบ (แบ่งดาเมจเท่ากัน · ห่างกัน hitGap ms) */
export const SPIRIT_TIMING: Record<string, { first: number; gap: number; range: number; hits?: number; hitGap?: number }> = {
  dual_v2_b1: { first: 800, gap: 1100, range: 7 },   // ดาบวิญญาณคู่
  hermit_v2_b1: { first: 800, gap: 1000, range: 0 },   // ลมปราณพงไพร: คลื่นฮีล (ไม่ตีศัตรู) · ระยะวงจาก radius ของสกิล
  gun_v2_b1: { first: 800, gap: 1000, range: 7 },    // เพลิงพิโรธ: กระสุนทองพุ่งไปข้างหน้า (DRAFT)
  muay_v2_b1: { first: 800, gap: 1000, range: 2, hits: 6, hitGap: 60 },
  shaman_v3_s1: { first: 2720, gap: 2600, range: 7 },   // ผียักษ์ดูดเลือด (หมอผีขั้น 3): กัดตามจังหวะ blood_yaksha (2.72 วิ แล้วทุก 2.6 วิ) · เวท (MATK) · ดูดเลือดตาม lifestealPct   // ร่างอสุราแดง: กำปั้น 6 ลูกต่อยทีละลูกห่าง 0.06 วิ (ตรงเอฟเฟกต์ชุด C · ผู้ใช้สั่ง 2026-10-20) ดาเมจรวมต่อรอบเท่าเดิม
};

/** ความเร็ว animation ตอนพุ่งแทง (ms ต่อช่อง ที่ส่งให้ client) */
export const STAB_STEP_MS = 45;

/**
 * มอนที่ต้านมึน: ค่าเริ่มต้น = บอส (MobDef.boss) · ใส่ true/false ตามชนิดมอนที่นี่เพื่อแก้เฉพาะตัว (monsters.json สร้างจาก Excel จึงไม่แก้ด้วยมือ)
 * ค่าที่ MobDef.stunImmune (ถ้า monsters.json มี field นี้ในอนาคต) มาก่อนตารางนี้
 */
export const STUN_IMMUNE_OVERRIDE: Record<string, boolean> = {};
export const isStunImmune = (def: { boss?: boolean; stunImmune?: boolean } | undefined, type?: string): boolean => {
  if (!def) return true;
  if (typeof def.stunImmune === "boolean") return def.stunImmune;
  if (type !== undefined && type in STUN_IMMUNE_OVERRIDE) return STUN_IMMUNE_OVERRIDE[type];
  return def.boss === true;
};

/**
 * สกิลหมัดรัวชิ่ง (หมัดตรง): ซัด `jabs` หมัด เริ่มหมัดแรกหลังกด startMs เว้น gapMs (ตรงกับภาพ 12 หมัดของ muaySkill) · ดาเมจทั้งท่า = damagePct เดิมหารเท่ากันทุกหมัด
 * ต่อยตัวเดิมไปเรื่อย ๆ พอตัวนั้นตาย/หายไป หันไปตัวที่ใกล้ที่สุดที่ยังมีชีวิตในรัศมี radius ช่อง (วัดจากจุดที่ตัวเดิมอยู่) รวมไม่เกิน maxTargets ตัวต่อท่า · ไม่มีตัวให้ชิ่ง = หมัดที่เหลือไม่ลง
 */
export const SKILL_CHAIN: Record<string, { jabs: number; startMs: number; gapMs: number; radius: number; maxTargets: number; anim?: true; bigAtMs?: number; bigShare?: number }> = {
  muay_v1_a1: { jabs: 12, startMs: 250, gapMs: 70, radius: 3, maxTargets: 5, bigAtMs: 1500, bigShare: 0.3 },   // 12 หมัดรัว + หมัดไฟลูกใหญ่ปิดท้ายที่ 1.5 วิ (ผู้ใช้สั่ง: หมัดสุดท้ายต้องมีดาเมจ) ดาเมจรวมเท่าเดิม แบ่ง 30% ให้หมัดสุดท้าย
  // ฟันพายุ (ดาบคู่): หมุนฟันทุก 0.32 วิ ตามเอฟเฟกต์ whirl (dualSkill.ts: หมุน 0.3 → 1.6 วิ คลื่นวงทุก 0.32 วิ) 4 ครั้ง + ระเบิดปิดท้ายที่ 1.7 วิ (bigShare ของดาเมจรวม) · ตัวตายหมุนไปตัวถัดไป
  dual_v1_a1: { jabs: 4, startMs: 300, gapMs: 320, radius: 3, maxTargets: 5, bigAtMs: 1700, bigShare: 0.3 },
  // ฟันรัวพันดาบ (ดาบคู่ · แทนจักรผันดาบ dual_v1_a2) ตามเอฟเฟกต์ flurry (dualNewSkill.ts): ฟัน 14 ครั้ง ครั้งแรกที่ 0.14 วิ ทุก 0.06 วิ + ฟินิชเชอร์ฟันไขว้ใหญ่ที่ 1.0 วิ (35% ของดาเมจรวม) · ตัวตายหมุนไปตัวถัดไป
  dual_v1_a2: { jabs: 14, startMs: 140, gapMs: 60, radius: 3, maxTargets: 5, bigAtMs: 1000, bigShare: 0.35 },
};

/**
 * สกิลยิงรัว (ยิงสามนัด · ไม่สุ่มเป้า): ยิงตามเอฟเฟกต์ห่ากระสุน (gunSkill.ts rapid): 14 นัดเล็ก (นัดแรกที่ startMs เว้น gapMs) + นัดใหญ่ปิดท้ายที่ bigMs · ดาเมจรวมของนัดเล็กทั้งหมด = (1 − bigShare) ของดาเมจรวมทั้งท่า นัดใหญ่ = bigShare
 * ทุกนัดยิงเป้าที่กด · ถ้าตัวนั้นตายก่อนครบ เล็งมอนที่ยังมีชีวิตที่ใกล้ผู้ยิงที่สุดภายในระยะยิงของสกิล (SKILL_RANGE_OVERRIDE = 9 ช่อง) แล้วยิงตัวนั้นต่อจนตาย (ไม่สุ่ม) · ดาเมจรวมทั้งท่า = hits × damagePct เดิม (ไม่เพิ่มความแรงรวม)
 * มีมอนตัวเดียว = ทุกนัดลงตัวนั้น · ตัวที่ตายแล้วไม่ถูกสุ่ม · ถ้าแก้ท่า (จำนวนเฟรม/frameMs) ต้องแก้ค่านี้ตาม
 */
export const SKILL_SPRAY: Record<string, { shots: number; gapMs: number; startMs: number; bigMs: number; bigShare: number }> = { gunner_v1_a1: { shots: 2, gapMs: 140, startMs: 240, bigMs: 520, bigShare: 0.5 } };

/**
 * สกิลพุ่งแล้วระเบิด (เข่าลอยทะลวง): ช่วงพุ่ง (dashStartMs→dashEndMs) ตีมอนที่ตัวพุ่งผ่าน = มอนในระยะ dashReach ช่องจากช่องที่พุ่งผ่าน (dashCells ช่องไปทางเป้า)
 * ดาเมจช่วงพุ่ง = damagePct × dashShare · พอถึง blastMs ระเบิดเป็นวงที่ปลายทางพุ่ง ตีมอนในรัศมี/จำนวนสูงสุดของสกิล เต็ม damagePct
 * ตัวที่อยู่ในทั้งสองช่วงโดนทั้งสองครั้ง · ผู้เล่นไม่ได้ย้ายตำแหน่งจริงที่ server (ภาพพุ่งฝั่ง client เท่านั้น) · ถ้าแก้ท่า (muaySkill knee) ต้องแก้ค่านี้ตาม
 */
export const SKILL_LUNGE: Record<string, { dashCells: number; dashReach: number; dashStartMs: number; dashEndMs: number; dashShare: number; blastMs: number }> = {
  muay_v1_a3: { dashCells: 2, dashReach: 1, dashStartMs: 250, dashEndMs: 550, dashShare: 0.5, blastMs: 550 },
};

/** สกิลเส้นตรงที่โดนทุกตัวบนเส้น ได้ดาเมจเต็มทุกตัว (ไม่จำกัดจำนวน ไม่ลดเหลือ PIERCE_FALLOFF) ยาวตามระยะสกิล (range) — กระสุนทะลวง (ผู้ใช้สั่ง) */
export const SKILL_LINE_FULL: Record<string, true> = { gunner_v1_a2: true };

/**
 * สกิลฝนกระสุน (พายุกระสุน): กระสุน `hits` นัด ตกลงพื้นรอบจุดเป้าตามลำดับ นัดแรกถึงพื้นหลังกด flightMs แล้วนัดต่อไปเว้น gapMs ไล่ไปจนนัดสุดท้าย (ตรงกับ gunSkill.ts barrage: ยิงขึ้นฟ้าตอน 0.3 วิ ตกที่ 1.45 วิ ลูกละ 0.2 วิ)
 * ทุกนัดที่ถึงพื้นตีมอนที่ยังมีชีวิตในวง (radius/maxTargets ของสกิล · วัดจากจุดเป้า ณ ตอนกด) ด้วยดาเมจต่อครั้งเดิม (damagePct) · มอนที่ตายแล้วไม่ถูกตี
 */
export const SKILL_RAIN: Record<string, { flightMs: number; gapMs: number }> = { gunner_v1_a3: { flightMs: 200, gapMs: 20 } };

/**
 * สกิลพุ่งผ่านเป็นเส้นตรง (จักรผันดาบ ของดาบคู่): ผู้ใช้พุ่งไปทางเป้า (ไม่มีเป้า = มอนใกล้สุดในรัศมี · ไม่มีเลย = ขวา) ไกลสุด `length` ช่อง (หยุดก่อนกำแพง/ช่องที่มีมอนยืนอยู่)
 * มอนบนเส้นที่ผ่าน (สูงสุด maxTargets ตัวของสกิล) โดนทันทีตอนพุ่งผ่านช่องนั้น (ช่องละ STAB_STEP_MS) ได้ดาเมจรวม = hits × damagePct ครั้งเดียว · ตำแหน่งผู้เล่นย้ายจริงที่ server
 */
/** จักรผันดาบ (dual_v1_a2) ตามเอฟเฟกต์ wave: ผู้ใช้ไม่ขยับ (noMove) ปล่อยคลื่นฟันวิ่งตรงจาก waveStartMs ด้วย waveSpeed px/วิ (เริ่มที่ waveOffsetPx จากตัว · 1 ช่อง = 32 px) มอนบนเส้นโดนเมื่อคลื่นถึงช่องนั้น */
export const SKILL_DASH_LINE: Record<string, { length: number; noMove?: true; waveStartMs?: number; waveOffsetPx?: number; waveSpeed?: number }> = {};   // ตอนนี้ไม่มีสกิลใช้ (จักรผันดาบถูกแทนด้วยฟันรัวพันดาบ · กลไกเก็บไว้)

/**
 * สกิลพุ่งแทงที่ตีมอนตามทาง (แทงเงา ของดาบคู่): มอนที่อยู่ใกล้เส้นทางพุ่ง (ห่างจากช่องที่ผ่านไม่เกิน reach ช่อง) โดนเมื่อพุ่งผ่านช่องนั้นเท่านั้น (ช่องละ STAB_STEP_MS) ดาเมจเต็มของสกิลครั้งเดียว
 * เป้าหมายโดนตอนพุ่งถึง (ไม่ใช่ตอนกด) · พุ่งไม่ถึง/ถูกขวาง = ไม่มีดาเมจเลย
 */
/**
 * สกิลพุ่ง/วาบเข้าหาเป้า (ผู้ใช้สั่ง 2026-10-19): ตัวละครไปอยู่ตรงนั้นเลย ไม่กลับที่เดิม · server ย้ายตำแหน่งจริงตอนร่าย (ส่ง `to` ใน cast)
 * front = ช่องติดเป้าฝั่งผู้ร่าย · behind = ช่องหลังเป้า (ลอบหลัง/ทะลุ) ไม่ว่าง = front · ต้องมีทางเดินถึงจริง (ไม่วาปข้ามกำแพง/น้ำ) ไม่งั้นอยู่ที่เดิม
 */
export const SKILL_BLINK: Record<string, "front" | "behind"> = {
  dual_v1_a3: "front", dual_v1_a2: "front", muay_v1_a3: "front", muay_v2_a1: "front", dual_v2_a2: "front", dual_v2_a3: "front",
  muay_kacha_a1: "front", muay_kacha_a2: "front", muay_kacha_a3: "front", muay_kacha_u1: "front", muay_kacha_t2: "front", muay_tiger_a2: "front", muay_tiger_t1: "front", muay_chi_a1: "front", muay_chi_a3: "front", muay_chi_u1: "front",   // คชสาร V3 พุ่งเข้าประชิดก่อนต่อย/เตะ (โมดูลวาดตัวพุ่ง)
  twin_raja_a3: "behind", twin_naga_a3: "behind",
};
export const BLINK_MAX_STEPS = 8;
/** สกิลพุ่ง/คลื่นผ่านตัวมอน (ผู้ใช้สั่ง 2026-10-19 "สกิลผ่านตัวไหนก็โดนตัวนั้นด้วย"): ตัวที่โดนตามทางสูงสุดกี่ตัว (ไม่นับเป้าหลัก) · ระยะห่างจากทางพุ่งที่ยังโดน (ช่อง) */
export const PASS_HIT_MAX = 4;
export const DASH_PASS_REACH = 1;
/** คลื่นเตะ (SKILL_KICK3) วิ่งไกลกี่ช่องจากผู้เตะ (ผ่านเป้าแล้ววิ่งต่อ) */
export const KICK_WAVE_CELLS = 4;   // เส้นทางเดินไปจุดลงยาวไม่เกินกี่ช่อง (เกิน = ไม่ย้าย)

export const SKILL_STAB_PASS: Record<string, { reach: number; noMove?: true; passStartMs?: number; passEndMs?: number; slashes?: number; slashStartMs?: number; slashGapMs?: number; slashShare?: number; detMs?: number }> = {
  dual_v1_a3: { reach: 1, noMove: true, passStartMs: 280, passEndMs: 500, slashes: 5, slashStartMs: 500, slashGapMs: 70, slashShare: 0.6, detMs: 1000 },
};
/** แทงเงา (dual_v1_a3) ตามเอฟเฟกต์ shadow: หายตัววาบไปหาเป้า (0.28→0.5 วิ ผู้ใช้ไม่ขยับจริง noMove) มอนข้างทางโดนตอนผ่าน · เป้าโดนฟัน slashes ครั้ง (slashStartMs เว้น slashGapMs ครั้งละ slashShare/slashes ของดาเมจ) แล้วระเบิดที่ detMs ดาเมจที่เหลือ · เป้าโดนรวมเท่าเดิม */

/** สกิลฟื้น HP ที่ฟื้นตอนท่า "ปล่อยวงรักษา" (ms จากกด) ไม่ใช่ตอนกด — รัศมีรักษา (ฤๅษี): วงน้ำทิพย์ชโลมบานที่ตัวผู้ใช้ ตัวเองและเพื่อนในปาร์ตี้ที่อยู่ในวง ณ ตอนนั้นได้เลือด · ตรงกับ IMPACT_MS.heal ของ client */
export const SKILL_HEAL_DELAY_MS: Record<string, number> = { hermit_v1_a1: 1150 };
/** ฮีลหลายคลื่น (ฤๅษี V2 รากพงไพรกลืนพสุธา = คลื่นฮีลรอบตัว 3 รอบตามเอฟเฟกต์ aura: 0.8 / 1.8 / 2.8 วิ) ยอดรวมต่อ healPct หารเท่ากัน */
export const SKILL_HEAL_PULSES: Record<string, { firstMs: number; gapMs: number; n: number }> = { hermit_v2_a2: { firstMs: 800, gapMs: 1000, n: 3 } };

/**
 * ลำแสงธรรม (ฤๅษี): ลูกแก้วเล็ก `orbs` ลูกพุ่งใส่เป้าทีละลูก (ลูกแรกถึงเป้า firstMs แล้วเว้น gapMs) ดาเมจกระจายลูกละเท่า ๆ กัน รวม orbShare ของดาเมจทั้งท่า
 * แล้วลูกใหญ่ลูกสุดท้ายถึงเป้า bigMs ดาเมจที่เหลือ (1 − orbShare) + ระเบิดเล็กรอบเป้าในรัศมี splashRadius ช่อง ตัวข้างเคียงได้ splashPct ของดาเมจลูกใหญ่ (สูงสุด maxSplash ตัว)
 * ดาเมจรวมทั้งท่า (ตัวเป้า) = damagePct เดิม · ตรงกับภาพลูกแก้วใน hermitSkill.ts (หลังกด 1.28 → 1.84 วิ ลูกเล็ก, 2.13 วิ ลูกใหญ่)
 */
export const SKILL_ORB: Record<string, { orbs: number; orbShare: number; firstMs: number; gapMs: number; bigMs: number; splashRadius: number; splashPct: number; maxSplash: number }> = {
  hermit_v1_a2: { orbs: 5, orbShare: 0.5, firstMs: 1280, gapMs: 140, bigMs: 2130, splashRadius: 1, splashPct: 0.5, maxSplash: 4 },
};
/**
 * มณฑลแสง (ฤๅษี): วง AOE ใหญ่รอบจุดเป้า ตีทุกตัวในวงพร้อมกันครั้งเดียวตอนแสงลงถึงพื้น (landMs) ดาเมจเท่ากันทุกตัว ไม่จำกัดจำนวนตัว · ก่อนแสงลง = ยังไม่โดน
 * ดาเมจ = hits × damagePct เดิม (รวมทั้งท่า) ครั้งเดียว · รัศมีตามข้อมูลสกิล (radius) · ไม่มีวงค้างที่พื้นแล้ว
 */
export const SKILL_BURST: Record<string, { landMs: number; range: number; radius: number }> = { hermit_v1_a3: { landMs: 1550, range: 5, radius: 2 } };
/** มณฑลแสงเลือกจุดที่แสงลงได้ (ผู้เล่นแตะพื้นในระยะ range ช่อง · client ส่ง at = ช่อง) · range/radius ต้องตรงข้อมูลสกิล (skills.json range/radius) — มีเทสต์ตรวจ · ไม่ส่ง at = ลงที่มอนเป้าหมาย (client เก่า) */


/** กระสุนทะลวง (gunner_v1_a2) ตามเอฟเฟกต์ snipe: ชาร์จเล็งแล้วลำแสงยิงที่ 1.15 วิ โดนที่ 1.22 วิ → ดาเมจลงทุกตัวบนเส้นที่ ms นี้ (เลือกเป้า ณ ตอนนั้น) */
export const SKILL_LINE_DELAY_MS: Record<string, number> = { gunner_v1_a2: 330 };

/**
 * ระยะใช้สกิล (ช่อง) ที่ตั้งทับค่า range ใน skills.json (ตารางสกิลห้ามแก้ตรง ๆ) — สกิลปืน 3 ตัวยิงไกลสุด (ผู้ใช้สั่ง "ให้ไกล ๆ เลย")
 * ถูกตัดที่ RANGED_MAX_RANGE (shared/rangedConfig.ts) · ใช้กับ: เดินเข้าระยะยิง · ความยาวเส้นกระสุนทะลวง · วงสุ่มเป้าของยิงสามนัด
 */
export const SKILL_RANGE_OVERRIDE: Record<string, number> = { gunner_v1_a1: 9, gunner_v1_a2: 9, gunner_v1_a3: 9 };

/**
 * จันทร์เสี้ยวเพลิง (นักมวย · แทนหมัดยักษ์ muay_v1_a2): เตะหมุน 3 ครั้ง ปล่อยคลื่นจันทร์เสี้ยวไฟ 3 ลูกวิ่งตรงไปหาเป้า → โดน 3 ฮิต
 * เวลาที่แต่ละคลื่นถึงเป้า = launchMs + (targetPx + 32 − kt) ÷ speed (ตรงกับ muayNewSkill.ts moon: ปล่อยที่ 0.38/0.78/1.2 วิ ความเร็ว 270/290/320 px/วิ ปลายเท้า kt ของท่า CR_K1–3) · targetPx = ระยะแนวนอนถึงเป้า (ช่อง × 32 ขั้นต่ำ 24)
 * ดาเมจรวม = damagePct เดิม แบ่งตาม shares (ฮิตสุดท้ายแรงสุด) · มึนติดตอนฮิตสุดท้าย (ถ้าไม่พลาด) เหมือนเดิม
 */
export const SKILL_KICK3: Record<string, { launchMs: number[]; speed: number[]; kt: number[]; shares: number[]; minTargetPx: number }> = {
  muay_v1_a2: { launchMs: [380, 780, 1200], speed: [270, 290, 320], kt: [43, 51, 47], shares: [0.25, 0.25, 0.5], minTargetPx: 24 },
};

/** เวลา ms จริงของแต่ละจังหวะ ของเป้าที่ลำดับ rank (0 = เป้าหลัก) ห่างจากเป้าหลักแนวนอน dxMod (หน่วยโมดูล) · แผน mode "ring" */
export function ringHitMs(plan: HitPlan, rank: number, dxMod: number): number[] {
  return plan.at.map((a, j) => (rank === 0 && plan.pAt ? plan.pAt[j] : a) + (plan.gaps?.[j] ?? 0) * rank + (Array.isArray(plan.distK) ? plan.distK[j] ?? 0 : plan.distK ?? 0) * Math.min(1, dxMod / (plan.radPx ?? 96)));
}

/** ใช้สกิลแล้วเดิน/แดชได้เมื่อไร (ms จริง · ผู้ใช้สั่ง 2026-10-17: ทุกอาชีพเดินได้เหมือนนักปืน ไม่ยืนนิ่งจนท่าจบ)
 *  = จังหวะกระแทกแรกของท่า (+100 ให้เห็นท่ากระแทก) ไม่เกินความยาวท่า · ท่าที่เวลาโดนขึ้นกับระยะ = 600 · นักปืนใช้กติกาเดิม (fxMoveLockMs)
 *  ดาเมจที่เหลือลงตามเวลาเดิมแม้เดินออก (windups ไม่ผูกตำแหน่ง) · เอฟเฟกต์เล่นต่อที่จุดเดิม (skillVfx release) */
export function skillMoveLockMs(id: string): number {
  const d = FX_SKILLS[id];
  if (!d || d.buff) return 0;
  if (isGunFx(d)) return fxMoveLockMs(id);
  const p = SKILL_HIT_PLAN[id], firsts = [...(p?.at ?? []), ...(p?.pAt ?? [])];
  if (SKILL_WINDUP_MS[id] !== undefined) firsts.push(SKILL_WINDUP_MS[id]);
  const first = firsts.length ? Math.min(...firsts) + 100 : 600;
  return Math.max(250, Math.min(fxCastMs(id), first));
}
