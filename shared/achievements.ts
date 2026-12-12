// ข้อมูล 93 รายการ: shared/data/achievements.json (ไฟล์ของผู้ใช้ ไม่แก้) · ที่นี่ = ผูกแต่ละรายการกับ "ตัววัด" (metric) ในเกม + รายการที่ซ่อน
// • ฉายาไว้โชว์ ไม่เพิ่มพลัง · ใส่ได้ทีละ 1 หรือไม่ใส่ · ปลดเองเมื่อถึงเป้า (ไม่มีปุ่มรับ) · server ตัดสินทุกอย่าง
// • รายการที่ระบบในเกมยังไม่มี = ซ่อน (ไม่แสดง ไม่นับในยอดรวม) จนกว่าระบบนั้นจะมี (กติกาเดียวกับพาส) · ดูเหตุผลใน ACH_HIDDEN
// • สถานะต่อตัวละครเก็บใน quests.ach (QuestLog · ไม่ต้องมี migration): ค่าตัววัด + เวลาที่ปลด + ฉายาที่ใส่
import DATA from "./data/achievements.json";
import DGT_DATA from "./data/dungeonTitles.json";
import { CARDS } from "./cardConfig";
import { REBIRTH_TIERS } from "./rebirthConfig";
import { LOY_TITLES } from "./loyEvent";
import { RIVER_TITLE, RIVER_TITLE_ACH_ID } from "./riverTitles";
import { GS_TITLE } from "./guildSiege";

export type AchCat = "sp" | "lv" | "hunt" | "boss" | "enh" | "gat" | "card" | "job" | "bounty" | "pvp" | "soc" | "rich" | "dgt" | "rbt" | "loyt" | "spt" | "gst";
export interface AchCategory { key: AchCat; name: string; icon: string }
export const ACH_CATEGORIES: readonly AchCategory[] = [...(DATA.categories as AchCategory[]), { key: "dgt", name: "ฉายาดันเจี้ยน", icon: "cat_boss.png" }, { key: "rbt", name: "ฉายาจุติ", icon: "cat_crown.png" }, { key: "loyt", name: "ฉายาลอยกระทง", icon: "cat_crown.png" }, { key: "spt", name: "Siam Pass", icon: "cat_crown.png" }, { key: "gst", name: "ฉายาศึกชิงเมือง", icon: "cat_crown.png" }];
export const ACH_RARITY_NAMES: readonly string[] = DATA.rarity.map((r) => r.name);
/** ระดับฉายา 0 ทั่วไป · 1 หายาก · 2 มหากาพย์ · 3 ตำนาน · 4 จำกัด */
export type AchRarity = 0 | 1 | 2 | 3 | 4;

/**
 * ตัววัด (เก็บเป็นตัวเลขต่อตัวละคร):
 *  - แบบนับ (event): บวกเพิ่มเมื่อเกิดเหตุการณ์ในเกม
 *  - แบบ "ถึงค่า" (reach): เก็บค่าสูงสุดที่เคยถึง (เลเวล ตีบวก เบี้ย ฯลฯ) อ่านจากสถานะปัจจุบันทุกไม่กี่วินาที + ตอนเข้าเกม
 */
export type AchMetric =
  | "cbt"            // แจกโดย server (บัญชีที่เล่นช่วง Close Beta) ไม่ใช่ progress
  | "lv"             // reach: เลเวลตัวละคร
  | "kill"           // นับ: ล้มมอน (ผู้ที่ได้แบ่ง EXP ทุกคน · ไม่นับหุ่นซ้อม)
  | "k_were_tiger"   // นับ: ล้มเสือสมิง (were_tiger · บอสแมพป่าพรุ) ผู้ได้แบ่ง + ผู้ร่วมตี
  | "tiger_win"      // นับ: ชนะเจ้าพยัคฆ์ยันต์ทอง (ดันเจี้ยนหินสี ระดับใดก็ได้)
  | "tiger_solo"     // นับ: ชนะเจ้าพยัคฆ์ยันต์ทองคนเดียว (ห้องมีคนเดียว)
  | "mirror_win"     // นับ: ผ่านถ้ำกระจกมายา (ระดับปกติขึ้นไป)
  | "mirror_fast"    // นับ: ผ่านถ้ำกระจกมายาภายใน 5 นาทีนับจากบอสเริ่มสู้
  | "hard_nodeath"   // นับ: ผ่านดันเจี้ยนระดับยาก (ยาก/นรก) โดยไม่สลบเลยในรอบนั้น
  | "wb_win"         // นับ: ปราบบอสโลกสำเร็จ (ดาเมจถึงเกณฑ์ร่วมรบ)
  | "wb_top"         // นับ: ดาเมจอันดับ 1 ในบอสโลกที่ปราบสำเร็จ
  | "tower"          // reach: ชั้นสูงสุดที่เคลียร์ในหอคอย
  | "enh_w"          // reach: ระดับตีบวกสูงสุดของอาวุธที่ถือ (สวม/กระเป๋า)
  | "enh_set"        // reach: ชุดเกราะครบ 4 ช่อง (หมวก/ชุด/ผ้าคลุม/รองเท้า) ที่สวมอยู่ · ค่า = ระดับตีบวกต่ำสุดในชุด
  | "enh_fail"       // นับ: ตีบวกไม่สำเร็จ (ทุกแบบ)
  | "enh_streak"     // reach: ตีบวกสำเร็จติดกันโดยไม่ใช้ยันต์ (ยาวสุดที่เคยทำ)
  | "red_up"         // นับ: เลื่อนคุณภาพอุปกรณ์เป็นสีแดงสำเร็จ
  | "elems"          // reach: จำนวนธาตุ (จาก 6) ที่เคยใส่ให้อาวุธ
  | "cards"          // reach: การ์ดมอนต่างชนิดที่เคยได้ (สมุดมอน)
  | "card_eq"        // reach: ช่องอุปกรณ์ที่สวมอยู่และใส่การ์ดแล้ว
  | "card_boss"      // reach: การ์ดบอส (ระดับ b) ต่างชนิดที่เคยได้
  | "cls"            // reach: มีอาชีพแล้ว (1)
  | "skill_max"      // reach: มีสกิลที่อัปถึงเลเวลสูงสุดแล้ว (1)
  | "pvp_win"        // นับ: ล้มผู้เล่นอื่น (ช่อง PK / แมพนัว)
  | "pvp_streak"     // reach: ล้มผู้เล่นติดกันโดยไม่ถูกผู้เล่นล้ม (ยาวสุดที่เคยทำ)
  | "arena_top"      // นับ: ขึ้นอันดับ 1 ตารางคิลรายวันของแมพนัว
  | "friends"        // reach: จำนวนเพื่อน (ตาราง friendships)
  | "hearts"         // reach: หัวใจ (ถูกใจ) ตลอดกาลที่ได้รับ (หน้าอันดับ/โปรไฟล์)
  | "party"          // นับ: เข้าปาร์ตี้
  | "guild"          // นับ: ก่อตั้งกิลด์สำเร็จ
  | "money"          // reach: เบี้ยที่ถือ
  | "mkt_sold"       // reach: จำนวนครั้งที่ขายของในตลาดได้ (ตาราง market_sales)
  | "gold_spent"     // reach: ทองที่ใช้รวม (ตาราง mall_log)
  | "dgh_mirror" | "dgh_tiger" | "dgh_chalawan" | "dgh_puroi"   // นับ: เคลียร์ระดับนรกของดันเจี้ยนนั้น (ฉายาบอสดันเจี้ยน · สะสมตลอด ไม่รีเซ็ต)
  | "dg_master"      // reach: จำนวนดันเจี้ยนที่ได้ฉายาระดับ 3 แล้ว (ครบ 4 = จอมราชันย์ดันเจี้ยน · คำนวณใน achEvaluate)
  | "rb"             // reach: จำนวนครั้งที่จุติ (ฉายาจุติ 5 ระดับ · shared/rebirthConfig.ts)
  | "loy1" | "loy2" | "loy3"   // reach: รับฉายาลอยกระทงระดับนั้นแล้ว (1 = ได้ · รับจากหน้ากิจกรรมลอยกระทง)
  | "gs_conq" | "gs_lord" | "gs_kun"   // reach: ฉายาศึกชิงเมือง (1 = ได้ · server ให้ตามสิทธิ์จาก ChatHub gsPerks · เจ้าเมืองถอดคืนเมื่อเสียเมือง)
  | "sp2t";          // reach: ใช้ไอเทมฉายาเจ้ามหานที (รางวัล Siam Pass ฤดู 2 พรีเมียมขั้น 45) แล้ว (1 = ได้)

/** ตัววัดที่เก็บค่าสูงสุด (reach) — ที่เหลือเป็นตัวนับ */
export const REACH_METRICS: ReadonlySet<AchMetric> = new Set<AchMetric>(["lv", "tower", "enh_w", "enh_set", "enh_streak", "elems", "cards", "card_eq", "card_boss", "cls", "skill_max", "pvp_streak", "friends", "hearts", "money", "mkt_sold", "gold_spent", "dg_master", "rb", "loy1", "loy2", "loy3", "sp2t", "gs_conq", "gs_lord", "gs_kun"]);

/** ช่องอุปกรณ์ที่ใส่การ์ดได้ (shared/cardConfig.ts CARD_SLOT_EQUIP) = เป้าของ "ใส่การ์ดครบทุกช่องอุปกรณ์" */
export const CARD_EQ_SLOTS: readonly string[] = ["weapon", "head_top", "armor", "garment", "shoes", "acc1", "acc2"];
/** ช่องชุดเกราะ (ตาราง armor ของตีบวก ที่มีอุปกรณ์จริง) = "ชุดเกราะครบชุด" */
export const ARMOR_SET_SLOTS: readonly string[] = ["head_top", "armor", "garment", "shoes"];
/** การ์ดบอสแมพ (ระดับ b) = เป้าของ "สะสมการ์ดบอส" · ไม่นับการ์ดบอสแมพสวรรค์ชุดใหม่ (แพ็ก card_book_1203 บึงบัวมังกรทอง ถึง ภูผาน้ำตกทอง ดรอป 0.02%)
 *  เป้าเดิม 15 ใบ (โลกมนุษย์ 13 + ซากุระ/ไผ่) ไม่เพิ่มเอง · รอเจ้าของเกมตัดสินว่าจะนับการ์ดบอสสวรรค์ชุดใหม่ไหม */
const ACH_BOSS_CARD_SKIP_MAPS: ReadonlySet<string> = new Set(["บึงบัวมังกรทอง", "ต้นไม้ทองคำ", "ลานเพลิงเรือทอง", "ผลึกอสุรา", "พายุฟ้าม่วง", "ซากประตูลม", "เกาะน้ำแข็งทิพย์", "ภูผาน้ำตกทอง"]);
export const BOSS_CARD_IDS: readonly string[] = CARDS.filter((c) => c.tier === "b" && !ACH_BOSS_CARD_SKIP_MAPS.has(c.map)).map((c) => c.id);
/** ถ้ำกระจกมายาภายในกี่ ms นับจากบอสเริ่มสู้ */
export const ACH_FAST_MS = 5 * 60_000;

/** id ความสำเร็จ → ตัววัด (+ เป้าที่ใช้จริง เมื่อเป้าในข้อมูลไม่ตรงกับเกม) */
const MAP: Record<number, { m: AchMetric; goal?: number }> = {
  0: { m: "cbt" },
  1: { m: "lv" }, 2: { m: "lv" }, 3: { m: "lv" }, 4: { m: "lv" }, 5: { m: "lv" }, 6: { m: "lv" }, 7: { m: "lv" }, 8: { m: "lv" },
  9: { m: "kill" }, 10: { m: "kill" }, 11: { m: "kill" }, 12: { m: "kill" }, 13: { m: "kill" }, 14: { m: "kill" }, 15: { m: "kill" }, 16: { m: "kill" },
  17: { m: "k_were_tiger" },
  19: { m: "tiger_win" }, 20: { m: "mirror_win" },
  22: { m: "wb_win" }, 23: { m: "wb_win" }, 24: { m: "wb_win" }, 25: { m: "wb_top" },
  26: { m: "tower" }, 27: { m: "tower" },
  28: { m: "tiger_solo" }, 29: { m: "mirror_fast" }, 30: { m: "hard_nodeath" },
  31: { m: "enh_w" }, 32: { m: "enh_w" }, 33: { m: "enh_w" }, 34: { m: "enh_w" }, 35: { m: "enh_w" }, 36: { m: "enh_w" },
  39: { m: "enh_set" }, 40: { m: "enh_set" },
  41: { m: "enh_fail" }, 42: { m: "enh_fail" }, 43: { m: "enh_streak" }, 44: { m: "red_up" }, 45: { m: "elems" },
  55: { m: "cards" }, 56: { m: "cards" },
  59: { m: "card_eq", goal: CARD_EQ_SLOTS.length },          // ข้อมูลตั้ง 5 · เกมมีช่องใส่การ์ด 7 ช่อง (อาวุธ หมวก ชุด ผ้าคลุม รองเท้า ประดับ×2)
  60: { m: "card_boss", goal: BOSS_CARD_IDS.length },         // ข้อมูลตั้ง 12 · เกมมีการ์ดบอส (ระดับ b) เท่าจำนวนนี้
  62: { m: "cls" }, 68: { m: "skill_max" },
  74: { m: "pvp_win" }, 75: { m: "pvp_win" }, 76: { m: "pvp_win" }, 77: { m: "pvp_win" }, 78: { m: "pvp_streak" }, 79: { m: "arena_top" },
  82: { m: "friends" }, 83: { m: "hearts" }, 84: { m: "party" }, 85: { m: "hearts" }, 86: { m: "guild" },
  88: { m: "money" }, 89: { m: "money" }, 90: { m: "money" }, 91: { m: "mkt_sold" }, 92: { m: "gold_spent" },
};

/** รายการที่ซ่อน (ระบบในเกมยังไม่มี / ทำไม่ได้ในเกมตอนนี้) → เหตุผล · ระบบมีแล้ว = ย้ายไปใส่ใน MAP */
export const ACH_HIDDEN: Readonly<Record<number, string>> = {
  18: "ไม่มีมอน \"นาคน้ำ\" ในเกม (แม่น้ำนาคามีปลาบึก/ปู/ปลาไหล/ตะโขง/พรายน้ำ/ผู้พิทักษ์สายน้ำ)",
  21: "ถ้ำกระจกมายามีแค่ระดับปกติ/ยาก ไม่มีระดับนรก",
  37: "ตีบวกได้สูงสุด +20 (ENHANCE_TOP) ถึง +22 ไม่ได้",
  38: "ตีบวกได้สูงสุด +20 (ENHANCE_TOP) ถึง +25 ไม่ได้",
  46: "ยังไม่มีระบบตกปลา", 47: "ยังไม่มีระบบตกปลา", 48: "ยังไม่มีระบบตกปลา", 52: "ยังไม่มีระบบตกปลา",
  49: "ยังไม่มีระบบขุดแร่", 53: "ยังไม่มีระบบขุดแร่", 54: "ยังไม่มีระบบขุดแร่",
  50: "ยังไม่มีระบบเก็บสมุนไพร", 51: "ยังไม่มีระบบปรุงยา",
  57: "รอเจ้าของเกมเปิด (การ์ดมอน/บอสครบ 100 ชนิดแล้วตั้งแต่สมุดสวรรค์ 2026-12-03 · เดิมมีไม่ถึง 100)",
  58: "ยังไม่มีการ์ดทอง", 61: "ยังไม่มีการ์ดทอง",
  63: "ยังไม่มี Job Lv", 64: "ยังไม่มี Job Lv",
  65: "ยังไม่มีเปลี่ยนอาชีพขั้นที่ 2", 67: "ยังไม่มีเปลี่ยนอาชีพขั้นที่ 3",
  66: "เกมมีอาชีพ 5 สาย ยังไม่ครบ 6",
  69: "ยังไม่มีระบบค่าหัว", 70: "ยังไม่มีระบบค่าหัว", 71: "ยังไม่มีระบบค่าหัว", 72: "ยังไม่มีระบบค่าหัว", 73: "ยังไม่มีระบบค่าหัว",
  80: "ยังไม่มีศึกกิลด์", 81: "ยังไม่มีศึกชิงเมือง",
  87: "ยังไม่มีระดับมิตรภาพ",
};

/** ป้ายฉายาแบบภาพ (ฉายาบอสดันเจี้ยน): ภาพ /ui/titles/<id>-s|l.webp · สีตัวหนังสือ · แสงวิ่ง (ระดับ 2 ช้า · ระดับ 3/พิเศษ เร็ว) */
/** box = กรอบช่องกลางของป้าย (สัดส่วนของภาพ · ป้ายฉายาจุติ titlePlateTextBox) ไม่มี = กลางป้ายแบบเดิม */
/** stroke/glow = ขอบ/เรืองแสงของตัวหนังสือ (ไม่มี = ขอบน้ำตาลเข้มแบบเดิม · ฉายาเจ้ามหานทีตาม river_titles.json) */
export interface AchPlate { id: string; color: string; shine: "none" | "slow" | "fast"; box?: { cy: number; h: number; x: readonly [number, number] }; stroke?: string; glow?: string }
export interface AchDef {
  id: number; cat: AchCat; name: string; cond: string; title: string; rarity: AchRarity; goal: number; icon: string;
  metric: AchMetric | null; hidden: boolean; plate?: AchPlate;
}
type Raw = { id: number; category: string; name: string; condition: string; title: string; rarity: number; goal: number; icon: string };
const BASE_DEFS: AchDef[] = (DATA.achievements as Raw[]).map((a) => {
  const mp = ACH_HIDDEN[a.id] === undefined ? MAP[a.id] : undefined;
  return { id: a.id, cat: a.category as AchCat, name: a.name, cond: a.condition, title: a.title, rarity: Math.max(0, Math.min(4, a.rarity | 0)) as AchRarity, goal: Math.max(1, mp?.goal ?? a.goal), icon: a.icon, metric: mp?.m ?? null, hidden: !mp };
});

// ---------- ฉายาบอสดันเจี้ยน (แพ็ก dungeon_titles · ผู้ใช้สั่ง 2026-11-14 · shared/data/dungeonTitles.json) ----------
// นับรอบเคลียร์ระดับนรกต่อดัน (dgh_<ดัน>) ครบ 100/500/1,000 = ระดับ 1/2/3 · ระดับ 3 ครบทั้ง 4 ดัน = จอมราชันย์ดันเจี้ยน
// id ความสำเร็จ = 1000 + ลำดับดัน × 10 + ระดับ (ไม่ชนกับ achievements.json ที่ใช้ 0–92) · ฉายาพิเศษ = 1100
type DgtRaw = { id: string; dungeon: string; tier: number; name: string; clearsHell: number; textColor: string; shine: string };
const DGT = DGT_DATA as unknown as { titles: DgtRaw[]; master: { id: string; name: string; require: string } };
export const DG_TITLE_KEYS = ["mirror", "tiger", "chalawan", "puroi"] as const;
export type DgTitleKey = (typeof DG_TITLE_KEYS)[number];
export const DG_MASTER_ID = 1100;
export const dgTitleId = (dg: DgTitleKey, tier: number): number => 1000 + DG_TITLE_KEYS.indexOf(dg) * 10 + tier;
export const dgHellMetric = (dg: string | undefined): AchMetric | null => ((DG_TITLE_KEYS as readonly string[]).includes(dg ?? "") ? (`dgh_${dg}` as AchMetric) : null);
const shineOf = (s: string): AchPlate["shine"] => (s === "slow" || s === "fast" ? s : "none");
const DG_DEFS: AchDef[] = [
  ...DGT.titles.map((t): AchDef => {
    const dg = t.id.replace(/_\d+$/, "") as DgTitleKey;
    return { id: dgTitleId(dg, t.tier), cat: "dgt", name: `${t.dungeon} ระดับ ${t.tier}`, cond: `เคลียร์${t.dungeon} ระดับนรก ${t.clearsHell.toLocaleString("en-US")} รอบ`, title: t.name,
      rarity: Math.max(1, Math.min(3, t.tier)) as AchRarity, goal: t.clearsHell, icon: "cat_boss.png", metric: `dgh_${dg}` as AchMetric, hidden: false, plate: { id: t.id, color: t.textColor, shine: shineOf(t.shine) } };
  }),
  { id: DG_MASTER_ID, cat: "dgt", name: "ฉายาพิเศษ", cond: DGT.master.require, title: DGT.master.name, rarity: 3, goal: DG_TITLE_KEYS.length, icon: "cat_crown.png", metric: "dg_master", hidden: false, plate: { id: DGT.master.id, color: "#ffffff", shine: "fast" } },
];
/** ฉายาที่ประกาศทั้งเซิร์ฟเมื่อได้ (ระดับ 3 + ฉายาพิเศษ) */
export const DG_ANNOUNCE_IDS: ReadonlySet<number> = new Set([...DG_TITLE_KEYS.map((k) => dgTitleId(k, 3)), DG_MASTER_ID]);
// ---------- ฉายาจุติ 5 ระดับ (แพ็ก rebirth_ui v2 titles/title_rebirth_1..5 · ผู้ใช้สั่ง 2026-11-17) ----------
// id = 1200 + ครั้งที่ · ปลดเมื่อจุติถึงครั้งนั้น (ตัววัด rb) · ข้อความจัดลงช่องกลางของแต่ละป้าย (titlePlateTextBox)
export const RB_TITLE_BASE = 1200;
export const rbTitleId = (n: number): number => RB_TITLE_BASE + n;
const RB_BOX: readonly { cy: number; h: number; x: readonly [number, number] }[] = [
  { cy: 0.53, h: 0.279, x: [0.097, 0.903] }, { cy: 0.572, h: 0.175, x: [0.099, 0.9] }, { cy: 0.567, h: 0.145, x: [0.1, 0.898] }, { cy: 0.544, h: 0.154, x: [0.099, 0.901] }, { cy: 0.615, h: 0.18, x: [0.198, 0.801] },
];
const RB_TEXT: readonly string[] = ["#f2fff0", "#eef7ff", "#fbf0ff", "#fff3dc", "#fff1c9"];
const RB_DEFS: AchDef[] = REBIRTH_TIERS.map((t, i): AchDef => ({
  id: rbTitleId(t.n), cat: "rbt", name: `จุติครั้งที่ ${t.n}`, cond: `จุติครบ ${t.n} ครั้ง`, title: t.title, rarity: Math.min(4, i) as AchRarity, goal: t.n, icon: "cat_crown.png", metric: "rb", hidden: false,
  plate: { id: `rebirth_${t.n}`, color: RB_TEXT[i], shine: i === 0 ? "none" : i < 3 ? "slow" : "fast", box: RB_BOX[i] },
}));
// ---------- ฉายาลอยกระทง 3 ระดับ (pack-20261117 05_loy_krathong_event titles · shared/loyEvent.ts LOY_TITLES) ----------
// id = 1300 + ระดับ · ปลดเมื่อรับในหน้ากิจกรรม (t1/t2 ตามจำนวนกระทงที่ลอย · t3 รางวัลโปรเติม) · ข้อความวางในกล่อง box ของภาพ
export const LOY_TITLE_BASE = 1300;
export const loyTitleId = (n: number): number => LOY_TITLE_BASE + n;
const LOY_DEFS: AchDef[] = LOY_TITLES.map((t): AchDef => ({
  id: loyTitleId(t.n), cat: "loyt", name: t.name, cond: t.fl ? `ลอยกระทงสะสม ${t.fl} ครั้ง (กิจกรรมลอยกระทง)` : `โปรเติมลอยกระทง ฿${(t.top ?? 0).toLocaleString("en-US")}`, title: t.name,
  rarity: (t.n === 3 ? 4 : t.n) as AchRarity, goal: 1, icon: "cat_crown.png", metric: `loy${t.n}` as AchMetric, hidden: false,
  plate: { id: `loy_${t.n}`, color: "#fff1c4", shine: t.n === 1 ? "slow" : "fast", box: { cy: (t.box[1] + t.box[3]) / 2, h: t.box[3] - t.box[1], x: [t.box[0], t.box[2]] } },
}));
// ---------- ฉายา Siam Pass (ฤดู 2 "เจ้ามหานที" · แพ็ก river_title_namebar · shared/riverTitles.ts) ----------
// ได้จากไอเทม title_lord_river (รางวัลพรีเมียมขั้น 45) กดใช้ในกระเป๋า = ปลด + ใส่ให้เลย (server AchEngine.passTitle) · ไม่มีทางอื่น
const RT = RIVER_TITLE.text;
const SPT_DEFS: AchDef[] = [{
  id: RIVER_TITLE_ACH_ID, cat: "spt", name: "Siam Pass ฤดูกาล 2", cond: "รางวัลพรีเมียมขั้น 45 Siam Pass ฤดูกาล 2 (ใช้ไอเทมฉายาในกระเป๋า)", title: RIVER_TITLE.name,
  rarity: 3, goal: 1, icon: "cat_crown.png", metric: "sp2t", hidden: false,
  plate: { id: "lord_river", color: RT.color, shine: RT.shine, box: { cy: RT.cy, h: RT.h, x: RT.x }, stroke: RT.stroke, glow: RT.glow },
}];
// ---------- ฉายาศึกชิงเมือง (guild_siege_pack 2026-12-07 · shared/guildSiege.ts GS_TITLE) ----------
// ผู้พิชิตเมือง = ชนะศึกชิงเมืองครั้งแรก · เจ้าเมือง = หัวกิลด์ที่ครองเมือง (หมดเมื่อเสียเมือง) · ขุนศึก = ซื้อจากร้านเหรียญศึก (ถาวร)
const GST_DEFS: AchDef[] = [
  { id: GS_TITLE.conqueror, cat: "gst", name: "ผู้พิชิตเมือง", cond: "ชนะศึกชิงเมืองครั้งแรก", title: "ผู้พิชิตเมือง", rarity: 3, goal: 1, icon: "cat_crown.png", metric: "gs_conq", hidden: false },
  { id: GS_TITLE.lord, cat: "gst", name: "เจ้าเมือง", cond: "หัวกิลด์ที่ครองเมือง (หมดเมื่อเสียเมือง)", title: "เจ้าเมือง", rarity: 4, goal: 1, icon: "cat_crown.png", metric: "gs_lord", hidden: false },
  { id: GS_TITLE.kunsuek, cat: "gst", name: "ขุนศึก", cond: "แลกจากร้านเหรียญศึก", title: "ขุนศึก", rarity: 3, goal: 1, icon: "cat_crown.png", metric: "gs_kun", hidden: false },
];
export const ACH_DEFS: readonly AchDef[] = [...BASE_DEFS, ...DG_DEFS, ...RB_DEFS, ...LOY_DEFS, ...SPT_DEFS, ...GST_DEFS];
export const ACH_BY_ID: ReadonlyMap<number, AchDef> = new Map(ACH_DEFS.map((a) => [a.id, a]));
/** รายการที่แสดง (ไม่ซ่อน) — ยอด X / Y นับจากตรงนี้ */
export const ACH_VISIBLE: readonly AchDef[] = ACH_DEFS.filter((a) => !a.hidden);
/** ความสำเร็จ CBT (หมวดพิเศษ · ระดับจำกัด) */
export const ACH_CBT_ID = 0;

/** สถานะต่อตัวละคร (quests.ach) */
export interface AchState {
  /** ค่าตัววัด (นับ = ยอดสะสม · reach = ค่าสูงสุดที่เคยถึง) */
  m: Partial<Record<AchMetric, number>>;
  /** id ความสำเร็จที่ปลดแล้ว → เวลาปลด (วินาที epoch) */
  u: Record<string, number>;
  /** ฉายาที่ใส่ (id ความสำเร็จ) · ไม่มี = ไม่ใส่ */
  eq?: number;
  /** ธาตุที่เคยใส่ให้อาวุธ */
  el?: string[];
  /** ตีบวกสำเร็จติดกันตอนนี้ (ไม่ใช้ยันต์) / ล้มผู้เล่นติดกันตอนนี้ */
  es?: number; ps?: number;
}
export const emptyAch = (): AchState => ({ m: {}, u: {} });
const METRICS: ReadonlySet<string> = new Set([...Object.values(MAP).map((x) => x.m), ...DG_DEFS.map((a) => a.metric!)]);
const int0 = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) && v > 0 ? Math.min(Math.floor(v), 1e15) : 0);

/** อ่านจาก JSON (ค่าเสีย = ทิ้ง) · id ที่ปลดแล้วเก็บไว้แม้ build นี้ซ่อน (ระบบกลับมาแล้วยังอยู่) */
export function parseAch(raw: unknown): AchState | undefined {
  const v = raw as Partial<AchState> | null | undefined;
  if (!v || typeof v !== "object") return undefined;
  const out = emptyAch();
  for (const [k, n] of Object.entries(v.m ?? {})) if (METRICS.has(k) && int0(n) > 0) out.m[k as AchMetric] = int0(n);
  for (const [k, t] of Object.entries(v.u ?? {})) if (ACH_BY_ID.has(Number(k)) && int0(t) > 0) out.u[String(Number(k))] = int0(t);
  if (Number.isInteger(v.eq) && out.u[String(v.eq)] !== undefined) out.eq = v.eq;
  if (Array.isArray(v.el)) { const el = [...new Set(v.el.filter((x): x is string => typeof x === "string" && /^[a-z]{3,8}$/.test(x)))].slice(0, 6); if (el.length) out.el = el; }
  if (int0(v.es) > 0) out.es = int0(v.es);
  if (int0(v.ps) > 0) out.ps = int0(v.ps);
  return out;
}

export const metricOf = (s: AchState | undefined, m: AchMetric): number => s?.m[m] ?? 0;
/** ตัวนับ +n */
export function achAdd(s: AchState, m: AchMetric, n = 1): void { if (n > 0) s.m[m] = (s.m[m] ?? 0) + Math.floor(n); }
/** reach: เก็บค่าสูงสุด · คืน true = เพิ่มขึ้น */
export function achMax(s: AchState, m: AchMetric, v: number): boolean {
  const n = Math.floor(v);
  if (!(n > (s.m[m] ?? 0))) return false;
  s.m[m] = n; return true;
}
export const isUnlocked = (s: AchState | undefined, id: number): boolean => !!s && s.u[String(id)] !== undefined;
/** ปลดรายการที่ถึงเป้า (เฉพาะที่แสดง) · คืน id ที่เพิ่งปลด */
export function achEvaluate(s: AchState, nowMs: number): number[] {
  const fresh: number[] = [], t = Math.max(1, Math.floor(nowMs / 1000));
  const pass = () => {
    for (const a of ACH_VISIBLE) {
      if (!a.metric || a.metric === "cbt" || isUnlocked(s, a.id)) continue;   // CBT แจกโดย server เท่านั้น (AchEngine.cbt) ไม่ปลดจากตัวนับ
      if ((s.m[a.metric] ?? 0) >= a.goal) { s.u[String(a.id)] = t; fresh.push(a.id); }
    }
  };
  pass();
  const top = DG_TITLE_KEYS.filter((k) => isUnlocked(s, dgTitleId(k, 3))).length;   // ฉายาดันเจี้ยนระดับ 3 ที่มี (เพิ่งปลดรอบนี้ก็นับ) → ฉายาพิเศษ
  if (achMax(s, "dg_master", top)) pass();
  return fresh;
}
/** ใส่/ถอดฉายา: null = ถอด · ใส่ได้เฉพาะรายการที่ปลดแล้วและแสดงอยู่ */
export type AchEquipCode = "LOCKED" | "UNKNOWN";
export function achEquip(s: AchState, id: number | null): AchEquipCode | null {
  if (id === null) { delete s.eq; return null; }
  const a = ACH_BY_ID.get(id);
  if (!a || a.hidden) return "UNKNOWN";
  if (!isUnlocked(s, id)) return "LOCKED";
  s.eq = id; return null;
}
/** ฉายาที่ใส่ (id) ที่ใช้แสดงได้จริง · ไม่มี/ซ่อน/ยังไม่ปลด = undefined */
export const equippedTitle = (s: AchState | undefined): number | undefined => {
  const id = s?.eq;
  if (id === undefined || !isUnlocked(s, id) || ACH_BY_ID.get(id)?.hidden !== false) return undefined;
  return id;
};
/** ข้อความฉายา + ระดับ (สำหรับวาดเหนือชื่อ) */
export const titleOf = (id: number | null | undefined): { text: string; rarity: AchRarity; plate?: AchPlate } | null => {
  const a = id === null || id === undefined ? undefined : ACH_BY_ID.get(id);
  return a && !a.hidden ? { text: a.title, rarity: a.rarity, ...(a.plate ? { plate: a.plate } : {}) } : null;
};

/** ส่งให้ client (ข้อความ ach_state) */
export interface AchWire { m: Partial<Record<AchMetric, number>>; u: Record<string, number>; eq: number | null }
export const achWire = (s: AchState | undefined): AchWire => ({ m: { ...(s?.m ?? {}) }, u: { ...(s?.u ?? {}) }, eq: equippedTitle(s) ?? null });

/** วันที่แบบไทยสั้น "15 ต.ค. 69" (ปี พ.ศ. 2 หลัก) */
const TH_MONTHS = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];
export const thaiShortDate = (sec: number): string => {
  const d = new Date(sec * 1000);
  return `${d.getDate()} ${TH_MONTHS[d.getMonth()]} ${String((d.getFullYear() + 543) % 100).padStart(2, "0")}`;
};
