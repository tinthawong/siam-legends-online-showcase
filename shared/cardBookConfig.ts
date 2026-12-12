// ฝังการ์ดลงสมุดมอน (แพ็ก card_book_embed · ผู้ใช้ส่ง 2026-11-04) · ตัวเลขทุกตัวของระบบอยู่ไฟล์นี้ไฟล์เดียว (ปรับสมดุลที่นี่)
// กติกา/สูตรที่ใช้ตัวเลขเหล่านี้: shared/cardBook.ts · ค่าเป็น "ข้อเสนอของแพ็ก" รอผู้ใช้ยืนยันเรื่องสเกล HP/ATK (ดูรายงาน scaling ใน tools/test_card_book.ts)
// ไม่แตะอัตราดรอปการ์ด (ผู้ใช้สั่ง: ดรอปคงเดิม · CARD_DROP ใน shared/cardConfig.ts)
import type { BookTier } from "./cardConfig";
import { GC_BOOK_EXP, GC_DUST_BUY, GC_DUST_PER_CARD, GC_NEED_PER_STAR } from "./cardGachaConfig";
/** การ์ดกาชา (gc..gd): ค่าจาก shared/data/cardGacha.json */
const gc = <T>(f: (r: "c" | "r" | "e" | "l" | "d") => T) => ({ gc: f("c"), gr: f("r"), ge: f("e"), gl: f("l"), gd: f("d") });

/** สวิตช์รวมของระบบ (ปิด = ไม่มีปุ่มฝัง/ย่อย/แลก และไม่มีค่าพลังจากสมุด) */
export const CARD_BOOK_ENABLED = true;
/** ดาวสูงสุดต่อช่อง */
export const BOOK_MAX_STAR = 5;

/** การ์ดที่ใช้ฝังดาวถัดไป: [★1, ★2, ★3, ★4, ★5] (อัปเดตครั้งที่ 2 ของแพ็ก: มอน 1/2/3/5/8 รวม 19 ใบ · บอส 1/1/2/3/5) */
export const NEED_PER_STAR: Readonly<Record<BookTier, readonly number[]>> = {
  n: [1, 2, 3, 5, 8],
  b: [1, 1, 2, 3, 5],
  w: [1, 1, 2, 3, 5],
  d: [1, 1, 2, 3, 5],
  ...gc(() => GC_NEED_PER_STAR),
};

/** ค่าพลังต่อช่อง (ค่ารวมของดาวปัจจุบัน ไม่ใช่บวกทีละขั้น) · mapIndex = ลำดับหน้าในสมุด เริ่ม 0 (บ้านปากอ่าว)
 *  มอน (n):  HP = (hpBase + mapIndex × hpPerMap) × ดาว · ATK = (atkBase + mapIndex × atkPerMap) × ดาว
 *  บอสแมพ (b): สูตรเดียวกับมอน × bossMul
 *  บอสโลก (w): ATK% = ดาว × atkPct · คริ% = ดาว × critPct
 *  บอสดันเจี้ยน (d): ATK% = ดาว × atkPct · ดาเมจกับบอส% = ดาว × bossPct
 *  ปัดเศษต่อช่อง (Math.round) แล้วค่อยรวม */
export const STAT_PER_STAR = {
  n: { hpBase: 0.5, hpPerMap: 0.5, atkBase: 0.1, atkPerMap: 0.08 },   // ผู้ใช้สั่ง 2026-11-04 "ปรับให้เลขน้อยลง" (แพ็กเดิม 10/10/1/0.8 = HP 5–7 เท่าของตัวละคร) · ครบสมุด ≈ HP +27% ATK +11–14% ที่ Lv100–250
  b: { bossMul: 2.5 },
  w: { atkPct: 1, critPct: 0.5 },
  d: { atkPct: 0.8, bossPct: 1 },
  /** สมุดสวรรค์ (แพ็ก card_book_1203 · เจ้าของเกมสั่งให้แรงกว่าสมุดมอน): การ์ดมอน/บอสแมพทุกใบในสมุดสวรรค์ (รวมซากุระ/ไผ่ที่ย้ายมา)
   *  HP/ATK = สูตรมอน/บอสแมพเดิม × hpAtkMul · ทุกสเตตัส +statN (มอน) / +statB (บอสแมพ) ต่อดาว · ATK/MATK +atkPctN% ต่อดาว (มอน) · ดาเมจกับบอส +bossPctB% ต่อดาว (บอสแมพ) */
  heaven: { hpAtkMul: 2, statN: 1, statB: 2, atkPctN: 0.5, bossPctB: 1 },
} as const;
/** ค่าฝังสมุดต่อ 1 ดาวของการ์ดบอสดันเจี้ยนรายใบ (แพ็ก card_book_1203 dungeon_cards_3/dg_card_stats.json "embPerStar" · % ทั้งหมด · รวม = ค่า × ดาว สูงสุด ★5)
 *  ใช้แทนสูตร d ด้านบน เมื่อดันมีค่าในนี้ (ผู้เล่นที่ฝังเสือ/กระจกไว้แล้ว ได้ค่าใหม่ตามดาวเดิม) · ช่อง: atkPct = ATK/MATK · matkPct = MATK อย่างเดียว · critPct = คริติคอล
 *  defPct = DEF % (คูณ DEF% แบบโบนัสหน้า) · hpPct = HP สูงสุด % · bossPct = ดาเมจกับบอส · reflect = สะท้อนดาเมจ · reduce = ลดดาเมจที่ได้รับ · cdr = ลดคูลดาวน์ (3 ตัวหลังใช้ระบบเดียวกับการ์ดกาชา) */
export type DgBookKey = "atkPct" | "matkPct" | "critPct" | "defPct" | "hpPct" | "bossPct" | "reflect" | "reduce" | "cdr";
export const DG_BOOK_STAT: Readonly<Record<string, Readonly<Partial<Record<DgBookKey, number>>>>> = {
  tiger: { atkPct: 1.6, critPct: 1.2 },       // เจ้าพยัคฆ์ยันต์ทอง ★5 = ATK/MATK +8% คริ +6%
  mirror: { defPct: 2.4, reflect: 1.6 },      // จอมพลออร์คผลึกกระจก ★5 = DEF +12% สะท้อน 8%
  chalawan: { hpPct: 3, reduce: 1.2 },        // พญาชาละวัน ★5 = HP +15% ลดดาเมจที่ได้รับ 6%
  puroi: { matkPct: 2, cdr: 1 },              // ปู่ร้อยพระ ★5 = MATK +10% ลดคูลดาวน์ 5%
  anodat: { atkPct: 1.4, bossPct: 2 },        // พญานาคบัวสวรรค์ ★5 = ATK/MATK +7% ดาเมจกับบอส +10%
};
/** การ์ดหน้า Pass ค่าฝังต่อดาว (card_book_1203 ข้อ 3): ปลาอานนท์มหานที ★5 = MATK +8% ดาเมจกับบอส +10% HP สูงสุด +5% */
export const PASS_BOOK_STAT: Readonly<Record<string, Readonly<Partial<Record<DgBookKey, number>>>>> = {
  card_pass_anon: { matkPct: 1.6, bossPct: 2, hpPct: 1 },
};
/** โบนัสหน้า Pass (card_book_1203 ข้อ 3): ครบหน้า EXP +3% · ★3 ดรอป +2% · ★5 ฉายา "นักสะสมพาส" */
export const PASS_PAGE_BONUS: readonly [{ kind: "exp"; pct: number }, { kind: "drop"; pct: number }] = [{ kind: "exp", pct: 3 }, { kind: "drop", pct: 2 }];
export const PASS_PAGE_TITLE = "นักสะสมพาส";

/** โบนัสหน้า: วนตามลำดับหน้า · ครบหน้า (ทุกช่อง ★1) = CYCLE[i % 6] · ครบ ★3 = CYCLE[(i+1) % 6] · ครบ ★5 = ฉายา "ผู้พิทักษ์<ชื่อแมพ>" */
export type PageBonusKind = "exp" | "drop" | "money" | "hp" | "atk" | "def";
export const PAGE_BONUS_CYCLE: readonly { kind: PageBonusKind; pct: number }[] = [
  { kind: "exp", pct: 3 }, { kind: "drop", pct: 2 }, { kind: "money", pct: 3 },
  { kind: "hp", pct: 2 }, { kind: "atk", pct: 2 }, { kind: "def", pct: 2 },
];
export const PAGE_BONUS_NAME: Readonly<Record<PageBonusKind, string>> = { exp: "EXP", drop: "ดรอป", money: "เบี้ย", hp: "HP สูงสุด", atk: "ATK/MATK", def: "DEF" };
/** ดาวที่ต้องถึงทุกช่องของหน้า: [ครบหน้า, ครบ ★3, ครบ ★5 (ฉายา)] */
export const PAGE_BONUS_STARS: readonly [number, number, number] = [1, 3, 5];
export const PAGE_TITLE_PREFIX = "ผู้พิทักษ์";

/** exp สมุดต่อการ์ด 1 ใบที่ใช้ฝัง */
export const BOOK_EXP_PER_CARD: Readonly<Record<BookTier, number>> = { n: 1, b: 5, w: 20, d: 10, ...gc((r) => GC_BOOK_EXP[r]) };
/** เลเวลสมุด L → L+1 ใช้ L × ค่านี้ (เริ่ม Lv.1) */
export const BOOK_LEVEL_EXP_MUL = 30;
/** ทุก ๆ กี่เลเวลสมุดได้ HP ทั้งหมด +1% */
export const BOOK_LEVEL_HP_EVERY = 5;
export const BOOK_LEVEL_HP_PCT = 1;
// TODO(ผู้ใช้): ของรางวัลทุก 10 เลเวลสมุด (กรอบโปรไฟล์/ออร่า) ยังไม่มีภาพ · รอผู้ใช้กำหนด

/** ผงการ์ดที่ได้จากการย่อย 1 ใบ */
export const DUST_PER_CARD: Readonly<Record<BookTier, number>> = { n: 5, b: 30, w: 100, d: 50, ...gc((r) => GC_DUST_PER_CARD[r]) };
/** ราคาแลกการ์ด 1 ใบด้วยผง (เฉพาะการ์ดในหน้าที่เปิด ช่องที่ยังไม่ ★5) · ได้เป็นการ์ดผูกตัวละคร (<การ์ด>_cb · shared/cardConfig.ts) · บอสโลก 800 → 2000 (ผู้ใช้สั่ง 2026-11-04 กันปั๊มขายตลาด) */
export const DUST_BUY_CARD: Readonly<Record<BookTier, number>> = { n: 40, b: 250, w: 2000, d: 400, ...gc((r) => GC_DUST_BUY[r]) };
/** ของอื่นในร้านแลกผง: ใช้ไอเทมที่มีอยู่ในเกม (แบบผูกตัวละคร _cb ตามรางวัลดันเจี้ยน ไม่ให้ผงกลายเป็นของขายตลาด)
 *  "ยันต์กันแตก" = charm_protect (ชื่อในเกม ยันต์กันลดระดับ) · "ยันต์ล็อค" = reroll_lock (ยันต์ล็อครีออฟ) · ชื่อเดียวกับในตารางรางวัลดันเจี้ยน */
export const DUST_SHOP: readonly { item: string; name: string; icon: string; cost: number }[] = [
  { item: "charm_protect_cb", name: "ยันต์กันแตก", icon: "yan_guard2", cost: 300 },
  { item: "reroll_lock_cb", name: "ยันต์ล็อค", icon: "yan_lock2", cost: 500 },
];
/** ผงสูงสุดที่ถือได้ (กันตัวเลขล้น) */
export const DUST_MAX = 99_999_999;
// TODO(ผู้ใช้): ผงจากภารกิจรายวัน / กล่องรางวัลดันเจี้ยน (แพ็กเสนอ 20 ผง/วัน · 10-30 ผง/รอบ) ยังไม่ทำ รอผู้ใช้ตั้งค่า
