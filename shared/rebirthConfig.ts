// ระบบจุติ (แพ็ก rebirth_ui v2 · ผู้ใช้สั่ง "เอาเข้าเลย" 2026-11-17) + ร้อยกลีบบัวทิพย์ (แพ็ก lotus_petal)
// กติกาแบบไม่รีเลเวล: ถึงเลเวลตันของรอบ + มีเบี้ยและดอกบัวจุติพอ → จุติ → เลเวลตัน +30 เก็บเลเวลต่อได้ทันที · สูงสุด 5 ครั้ง (ตัน 250 → 400)
// จำนวนครั้งที่จุติเก็บใน quests.rb ของตัวละคร (ไม่ต้องมีคอลัมน์ใหม่) · server ตรวจ หัก และให้รางวัลเองทั้งหมด

/** ไอเทมกลีบบัวทิพย์ (ลงตลาด/เทรดได้) */
export const LOTUS_PETAL = "lotus_petal";
/** ไอเทมดอกบัวจุติ (ผูกตัวละคร · ไม่ขายในมอล) */
export const REBIRTH_LOTUS = "rebirth_lotus";
/** ร้อยกลีบ 10 กลีบ = ดอก 1 ดอก ไม่เสียเบี้ย แยกกลับไม่ได้ */
export const PETALS_PER_LOTUS = 10;
/** ร้อยได้ครั้งละไม่เกินเท่านี้ดอก (กันตัวเลขแปลกจาก client) */
export const LOTUS_CRAFT_MAX = 99;
/** เศษกลีบบัวทิพย์ (กันดวงซวย · ผู้เล่นขอ "ทุกรอบน่าจะมีเศษดรอป 100 อันไปแลกสักกลีบ" ผู้ใช้สั่ง 2026-11-22 "เอาตามนี้เลย")
 *  ได้ทุกรอบที่ชนะสระอโนดาต (shared/anodat.ts ANODAT_SHARD_PER_WIN) · ผูกตัวละคร (ลงตลาด/เทรด/ฝากคลังไม่ได้) · แลกที่ยายทิพย์ */
export const PETAL_SHARD = "petal_shard";
/** แลกเศษ 100 ชิ้น = กลีบบัวทิพย์ 1 กลีบ ไม่เสียเบี้ย แยกกลับไม่ได้ */
export const SHARDS_PER_PETAL = 100;
/** แลกได้ครั้งละไม่เกินเท่านี้กลีบ (กันตัวเลขแปลกจาก client) */
export const SHARD_EX_MAX = 999;
/** NPC ที่ร้อยกลีบ: ยายทิพย์ ลานบัวทิพย์ (ผู้ใช้สั่ง 2026-11-17 "ยายทิพย์ที่ลานบัวทิพย์เป็นที่แลกกลีบดอกบัว") */
export const LOTUS_CRAFT_NPC = "npc_yai_thip";

/** ตันเลเวลก่อนจุติ */
export const REBIRTH_BASE_CAP = 250;
/** จุติแต่ละครั้งเพิ่มเลเวลตัน */
export const REBIRTH_CAP_STEP = 30;
/** จุติได้สูงสุด */
export const REBIRTH_MAX = 5;
/** ปุ่มเมนูจุติโชว์ตั้งแต่เลเวลนี้ (ดูได้) */
export const REBIRTH_MENU_LEVEL = 100;
/** ทุกครั้งที่จุติ: แต้มสเตตัส +15 · ทุกสเตตัส +2 (นอกเพดาน) · MAX HP/SP +5% · EXP +5% (rebirthExpPct)
 *  ยกขึ้น 2026-11-22 (ผู้เล่นบ่น "จุติมาก็ธรรมดามาก" ผู้ใช้เลือกชุด B · เดิม 10 / 1 / 3% · EXP เฉพาะจุติ 3 +10%) · ช่อง PK ใช้ครึ่งหนึ่งเหมือนเดิม */
export const REBIRTH_EVERY = { statPoints: 15, allStats: 2, maxHpSpPct: 5, expPct: 5 } as const;
/** แต้มสเตตัสต่อการจุติของกติกาก่อน 2026-11-22 (ใช้แปลงตัวละครที่จุติแล้ว: เติมแต้มว่างส่วนต่าง ไม่รีเซ็ต · shared/game.ts normalizeStatsForRule) */
export const REBIRTH_STAT_POINTS_PREV = 10;

export type RebirthColor = "green" | "blue" | "purple" | "orange" | "red";
export interface RebirthTier {
  n: number;
  title: string;
  color: RebirthColor;
  /** สีไทยที่แสดงในข้อความ */
  colorTh: string;
  requireLevel: number;
  costBia: number;
  costLotus: number;
  /** รางวัลพิเศษ (ข้อความในหน้าจุติ) · all4 = 4 อาชีพที่มีสาย · shaman = หมอผี */
  special: { all4: string; shaman: string; icon: string }[];
}

export const REBIRTH_TIERS: readonly RebirthTier[] = [
  { n: 1, title: "ผู้เกิดใหม่", color: "green", colorTh: "เขียว", requireLevel: 250, costBia: 20_000_000, costLotus: 1, special: [
    { all4: "เปิดทางแดนสวรรค์โซน 4 บึงบัวมังกรทอง (Lv.270)", shaman: "เปิดทางแดนสวรรค์โซน 4 บึงบัวมังกรทอง (Lv.270)", icon: "ri_gate" },
    { all4: "กระเป๋า +10 ช่อง", shaman: "กระเป๋า +10 ช่อง", icon: "ic_bag" },
  ] },
  { n: 2, title: "ผู้ข้ามภพ", color: "blue", colorTh: "ฟ้า", requireLevel: 280, costBia: 50_000_000, costLotus: 3, special: [
    { all4: "เพดานพาสซีฟประจำสาย (Keystone) 12% → 15%", shaman: "ผีทุกตัวแรงขึ้น +10%", icon: "ri_gem" },
    { all4: "คลังเก็บของ +10 ช่อง", shaman: "คลังเก็บของ +10 ช่อง", icon: "ic_storage" },
  ] },
  { n: 3, title: "ผู้หยั่งรู้สามภพ", color: "purple", colorTh: "ม่วง", requireLevel: 310, costBia: 100_000_000, costLotus: 5, special: [
    { all4: "ปลด Mastery M4 (ลงแต้มสายครบ 155): ATK/MATK +4% และดาเมจใส่บอส +5%", shaman: "เพดานผีรวม 8 → 10 · กุมารทองอยู่นานขึ้น 30%", icon: "ri_crest" },
    { all4: "EXP รวมจากการจุติ +15% ถาวร", shaman: "EXP รวมจากการจุติ +15% ถาวร", icon: "ic_exp" },
  ] },
  { n: 4, title: "ผู้เหนือวัฏฏะ", color: "orange", colorTh: "ส้ม", requireLevel: 340, costBia: 200_000_000, costLotus: 8, special: [
    { all4: "ช่องบัฟ +1", shaman: "ช่องบัฟ +1 (2 → 3)", icon: "ic_skillslot" },
    { all4: "แต้มสกิล +20 ถาวร", shaman: "แต้มสกิล +20 ถาวร", icon: "ri_plus" },
  ] },
  { n: 5, title: "บรมจุติ", color: "red", colorTh: "แดง", requireLevel: 370, costBia: 400_000_000, costLotus: 12, special: [
    { all4: "ปลด Mastery M5 + ท่าไม้ตายประจำสาย (เร็ว ๆ นี้)", shaman: "ท่าไม้ตาย อัญเชิญพญาผีราชา (เร็ว ๆ นี้)", icon: "ri_flame" },
    { all4: "ปีกจุติ (ได้จากระบบนี้ทางเดียว)", shaman: "ปีกจุติ (ได้จากระบบนี้ทางเดียว)", icon: "ic_wings" },
  ] },
];

/** ดอกบัวจุติที่ต้องใช้ต่อครั้ง [1,3,5,8,12] */
export const LOTUS_PER_REBIRTH: readonly number[] = REBIRTH_TIERS.map((t) => t.costLotus);

/** จำนวนครั้งที่จุติแล้ว (กันค่าแปลกจากฐาน) */
export const rebirthOf = (q: { rb?: unknown } | null | undefined): number => {
  const n = Math.floor(Number(q?.rb ?? 0));
  return Number.isFinite(n) ? Math.max(0, Math.min(REBIRTH_MAX, n)) : 0;
};
/** เลเวลตันของตัวละครที่จุติมาแล้ว rb ครั้ง (0 = 250 · 5 = 400) */
export const levelCapOf = (rb: number): number => REBIRTH_BASE_CAP + REBIRTH_CAP_STEP * Math.max(0, Math.min(REBIRTH_MAX, Math.floor(rb)));
/** ข้อมูลจุติครั้งถัดไป (null = ครบ 5 ครั้งแล้ว) */
export const nextTier = (rb: number): RebirthTier | null => REBIRTH_TIERS[rb] ?? null;

/** ร้อยกลีบ: ตรวจจำนวนที่ขอ · คืนจำนวนดอกที่ร้อยได้จริงหรือข้อผิดพลาด (server ใช้) */
export function planLotusCraft(petals: number, want: unknown): { ok: true; n: number; petals: number } | { ok: false; err: string } {
  const n = Math.floor(Number(want));
  if (!Number.isFinite(n) || n < 1 || n > LOTUS_CRAFT_MAX) return { ok: false, err: "จำนวนไม่ถูกต้อง" };
  const need = n * PETALS_PER_LOTUS;
  if (petals < need) return { ok: false, err: `กลีบบัวทิพย์ไม่พอ ขาดอีก ${need - petals} กลีบ` };
  return { ok: true, n, petals: need };
}

/** แลกเศษกลีบ: ตรวจจำนวนกลีบที่ขอ · คืนจำนวนกลีบที่ได้และเศษที่ใช้ หรือข้อผิดพลาด (server ใช้) */
export function planShardExchange(shards: number, want: unknown): { ok: true; n: number; shards: number } | { ok: false; err: string } {
  const n = Math.floor(Number(want));
  if (!Number.isFinite(n) || n < 1 || n > SHARD_EX_MAX) return { ok: false, err: "จำนวนไม่ถูกต้อง" };
  const need = n * SHARDS_PER_PETAL;
  if (shards < need) return { ok: false, err: `เศษกลีบบัวทิพย์ไม่พอ ขาดอีก ${need - shards} ชิ้น` };
  return { ok: true, n, shards: need };
}

/** แหล่งกลีบ (แสดงในหน้าต่าง · ค่าร่าง ดันเจี้ยนยังไม่เปิด) */
export const PETAL_SOURCES: readonly { lv: number; mode: string; text: string }[] = [
  { lv: 250, mode: "ง่าย", text: "โอกาส 10%" },   // แพ็ก 20261117/04_rebirth: กลีบไม่การันตี โอกาส 1 กลีบต่อรอบที่ชนะ (สระอโนดาต · บอสพญามกรบัว)
  { lv: 265, mode: "ปกติ", text: "โอกาส 10%" },
  { lv: 280, mode: "ยาก", text: "โอกาส 10%" },
  { lv: 310, mode: "นรก", text: "โอกาส 10%" },
];

// ---------- รางวัลต่อยอดตามจำนวนครั้งที่จุติ (rb) · server คิดจริง client ใช้แสดง ----------
/** ทุกสเตตัส +2 ต่อครั้ง (นอกเพดาน 100 แบบโบนัสอุปกรณ์) · ช่อง PK ใช้ 50% (ปัดลง) */
export const rebirthAllStats = (rb: number, pk = false): number => { const v = rb * REBIRTH_EVERY.allStats; return pk ? Math.floor(v / 2) : v; };
/** MAX HP/SP +5% ต่อครั้ง · ช่อง PK ใช้ 50% */
export const rebirthHpSpPct = (rb: number, pk = false): number => rb * REBIRTH_EVERY.maxHpSpPct * (pk ? 0.5 : 1);
/** จุติ 1: กระเป๋าอุปกรณ์ +10 ช่อง */
export const rebirthBagBonus = (rb: number): number => (rb >= 1 ? 10 : 0);
/** จุติ 2: คลังเก็บของ +10 ช่อง */
export const rebirthStorageBonus = (rb: number): number => (rb >= 2 ? 10 : 0);
/** EXP +5% ต่อครั้งที่จุติ (EXP จากมอน · จุติ 3 = 15% ไม่ต่ำกว่าค่าเดิม 10%) */
export const rebirthExpPct = (rb: number): number => Math.max(0, Math.min(REBIRTH_MAX, Math.floor(rb))) * REBIRTH_EVERY.expPct;
/** จุติ 4: ช่องบัฟ +1 */
export const rebirthBuffBonus = (rb: number): number => (rb >= 4 ? 1 : 0);
/** จุติ 4: แต้มสกิล +20 ถาวร */
export const rebirthSkillBonus = (rb: number): number => (rb >= 4 ? 20 : 0);
/** หมอผี จุติ 2: ผีทุกตัว ATK +10% */
export const rebirthGhostAtkPct = (rb: number): number => (rb >= 2 ? 10 : 0);
/** หมอผี จุติ 3: เพดานผีรวม +2 (8 → 10) · กุมารทองอยู่นานขึ้น 30% */
export const rebirthGhostCapBonus = (rb: number): number => (rb >= 3 ? 2 : 0);
export const rebirthKumanDurPct = (rb: number): number => (rb >= 3 ? 30 : 0);

/** ปีกจุติ (รางวัลจุติครั้งที่ 5 · ได้จากระบบนี้ทางเดียว · ผูกตัวละคร) · ใส่/ถอดผ่านระบบปีกเดิม (วาดแบบปีก v2: client/src/v2Wings.ts) · ไม่อยู่ในสมุดปีก */
export const REBIRTH_WING = { kind: "v2_rebirth", item: "wing_rebirth_item", product: "rebirth_wing", name: "ปีกจุติ" } as const;

/** แต้มค่าพลังทั้งหมดของตัวละคร = แต้มตามเลเวล + จุติครั้งละ REBIRTH_EVERY.statPoints (ใช้ทุกที่ที่รีเซ็ต/ตรวจแต้ม · บั๊ก 2026-11-18: เดิมเข้าเกมใหม่แล้วแต้มจุติหาย ค่าพลังรีเซ็ต) */
export const rebirthStatBonus = (q: { rb?: unknown } | null | undefined): number => REBIRTH_EVERY.statPoints * rebirthOf(q);
/** แต้มจุติตามกติกาก่อน 2026-11-22 (10/ครั้ง) · normalizeStatsForRule ใช้รับข้อมูลเก่าแล้วเติมส่วนต่าง */
export const rebirthStatBonusPrev = (q: { rb?: unknown } | null | undefined): number => REBIRTH_STAT_POINTS_PREV * rebirthOf(q);
