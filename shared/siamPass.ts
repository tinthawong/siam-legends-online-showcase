// Siam Pass (พาสฤดูกาล · ผู้ใช้สั่ง 2026-11-01 · แพ็ก siam_pass): แถวฟรี + แถวพรีเมียม 50 ขั้น ขั้นละ 1,000 แต้ม
// ค่าทั้งหมด (ฤดูกาล รางวัล ภารกิจ ราคา) อยู่ในไฟล์นี้ไฟล์เดียว · server ตัดสินทุกอย่าง (server/src/siamPassServer.ts) · client ส่งแค่คำขอ
// แต้มได้จากภารกิจ + ซื้อขั้นเท่านั้น · รายวันรีเซ็ต 04:00 (เวลาไทย) · รายสัปดาห์วันจันทร์ 04:00 · ภารกิจฤดูกาลทำได้ถึงสิ้นฤดู
// สถานะต่อตัวละครเก็บใน QuestLog.spass (JSON คอลัมน์ quests · ไม่ต้อง migration) · พรีเมียม/ขั้นที่ซื้อ = แถว mall_log (สินค้า spass_s<ฤดู> / spass_s<ฤดู>_lv) อ่านใหม่ทุกครั้งที่เข้าเกม
import { ITEMS } from "./items";
import { SPW_ITEM, SPW_NAME, SW2_ITEM, SW2_NAME } from "./spassWing";
// ฤดูกาล 2 "มหานทีสายน้ำ" (แพ็ก siam_pass_s2_river 2026-12-03): วันเริ่ม/จบ รางวัล 50 ขั้น ภารกิจ อ่านจากไฟล์นี้ไฟล์เดียว (แหล่งข้อมูลเดียว)
//   วันเริ่มในไฟล์ = 3 ธ.ค. 2569 00:00 (เจ้าของเกมสั่งเปิดวันอัปเดต · แพ็กเดิม 4 ธ.ค.) · ราคา/ขั้น/แต้มต่อขั้นใช้ค่าเดิมของระบบ (ตรงกับไฟล์ · เทสต์ตรวจ)
import S2 from "./data/siam_pass_s2.json";

export const SPASS_ENABLED = true;
export const SPASS_TIERS = 50;
export const SPASS_TIER_PTS = 1000;
/** ราคา (ทอง · หักที่ server) */
export const SPASS_PREM_PRICE = 600;
export const SPASS_PLUS_PRICE = 1200;
export const SPASS_TIER_PRICE = 100;
/** พรีเมียม+: ข้ามทันทีกี่ขั้น */
export const SPASS_PLUS_SKIP = 10;
/** พรีเมียม: แต้มภารกิจรายวัน × 1.2 */
export const SPASS_DAILY_PREM_MULT = 1.2;
/** กรอบชื่อที่ได้กับพรีเมียม+ (kind ใน shared/mallConfig.ts NAMEPLATES · "naga" = กรอบชื่อหัวนาคคู่) */
export const SPASS_PLUS_NAMEPLATE = "naga";
export const SPASS_PLUS_NAMEPLATE_ITEM = `np_${SPASS_PLUS_NAMEPLATE}_item`;
/** ปีกขั้น 50 (พรีเมียม): ปีกหงส์เพลิง สลับได้ 6 สี (shared/spassWing.ts · แพ็ก siam_pass_wing_v2 2026-11-03) · null = แสดง "เร็ว ๆ นี้" รับไม่ได้ */
export const SPASS_WING_ITEM: string | null = SPW_ITEM;
export const SPASS_WING_NAME = SPW_NAME;
/** ปีกรางวัลขั้น 50 ของฤดูกาล sid (ฤดู 1 ปีกหงส์เพลิง 6 สี · ฤดู 2 ปีกสายน้ำ 4 สี) */
export const spWingItem = (sid: number): string | null => (sid === 2 ? SW2_ITEM : SPASS_WING_ITEM);
export const spWingName = (sid: number): string => (sid === 2 ? SW2_NAME : SPASS_WING_NAME);

const HOUR = 3_600_000, DAY = 86_400_000;
/** เวลาไทย (UTC+7) → ms */
export const thaiTime = (y: number, m: number, d: number, h = 0): number => Date.UTC(y, m - 1, d, h - 7);

export interface SpassSeason { id: number; name: string; start: number; end: number }
const S1_START = thaiTime(2026, 11, 1, 21);   // ผู้ใช้สั่งเปิดทันที 2026-11-01 คืนวันเปิด OBT (เดิม 2 พ.ย. 04:00)
/** ฤดูกาล (เพิ่มฤดูใหม่ต่อท้าย · id ห้ามซ้ำ ห้ามเปลี่ยน · ช่วงเวลาห้ามทับกัน) */
export const SPASS_SEASONS: readonly SpassSeason[] = [
  { id: 1, name: "ศึกนาคราชสะท้านลุ่มน้ำ", start: S1_START, end: thaiTime(2026, 12, 2, 4) },   // จบตามกำหนดเดิม (2 ธ.ค. 04:00 · 30 วันจากวันเริ่มเดิม + ชั่วโมงที่เปิดก่อน)
  { id: S2.season, name: S2.name, start: Date.parse(S2.start), end: Date.parse(S2.end) + 1000 },   // ฤดู 2 (json · จบ 15 ม.ค. 2570 23:59:59 = ก่อน 16 ม.ค. 00:00)
];
export const seasonById = (id: number): SpassSeason | undefined => SPASS_SEASONS.find((s) => s.id === id);
/** ฤดูกาลที่กำลังเปิด (ไม่มี = ช่วงว่างระหว่างฤดู) */
export const seasonAt = (now: number): SpassSeason | undefined => SPASS_SEASONS.find((s) => now >= s.start && now < s.end);
/** ฤดูกาลถัดไปที่ยังไม่เริ่ม */
export const nextSeason = (now: number): SpassSeason | undefined => SPASS_SEASONS.filter((s) => s.start > now).sort((a, b) => a.start - b.start)[0];

/** วันพาส (เปลี่ยนวันตอน 04:00 เวลาไทย) */
export const spDayKey = (now: number): number => Math.floor((now + 3 * HOUR) / DAY);
const dayStart = (k: number): number => k * DAY - 3 * HOUR;
/** สัปดาห์พาส (เริ่มวันจันทร์ 04:00 เวลาไทย) · วัน 0 ของ epoch = วันพฤหัส */
export const spWeekKey = (now: number): number => Math.floor((spDayKey(now) + 3) / 7);
export const nextDailyReset = (now: number): number => dayStart(spDayKey(now) + 1);
export const nextWeeklyReset = (now: number): number => dayStart(7 * (spWeekKey(now) + 1) - 3);

// ---------- ภารกิจ ----------
export type SpEv = "login" | "hunt" | "phunt" | "skill" | "enh" | "tower" | "dungeon" | "wboss" | "smelt" | "card" | "gradeup" | "fish" | "mine" | "like"
  | "towerfl" | "dailyq" | "enhok" | "hboss" | "nagaking" | "hell" | "nylogin";   // ฤดู 2: ชั้นหอคอย · เควสรายวันครบ · ตีบวกสำเร็จ · บอสแมพสวรรค์ · พญานาคราช · ดันนรก · ล็อกอินปีใหม่
export type SpCat = "d" | "w" | "s";
/** uniq = นับเฉพาะคีย์ที่ไม่ซ้ำ (เช่น บอสสวรรค์ครบ 7 ตัว: คีย์ = ชนิดบอส) */
export interface SpMission { id: string; cat: SpCat; ev: SpEv; need: number; pts: number; name: string; icon: string; hidden?: boolean; uniq?: boolean; keys?: readonly string[] }   // keys = คีย์ที่นับได้ (uniq)
const M = (id: string, cat: SpCat, ev: SpEv, need: number, pts: number, name: string, icon: string, hidden?: boolean): SpMission => ({ id, cat, ev, need, pts, name, icon, ...(hidden ? { hidden } : {}) });
/** hidden = เกมยังไม่มีระบบนี้ (ตกปลา/ขุดแร่/กดถูกใจ) · ไม่แสดง ไม่นับ จนกว่าจะเอา hidden ออก */
export const SPASS_MISSIONS: readonly SpMission[] = [
  M("d_login", "d", "login", 1, 150, "ล็อกอินวันนี้", "mi_login"),
  M("d_hunt", "d", "hunt", 300, 200, "ล่ามอนสเตอร์ 300 ตัว", "mi_hunt"),
  M("d_skill", "d", "skill", 200, 100, "ใช้สกิล 200 ครั้ง", "mi_skill"),
  M("d_enh", "d", "enh", 3, 100, "ตีบวกอุปกรณ์ 3 ครั้ง", "mi_enh"),
  M("d_phunt", "d", "phunt", 50, 150, "ล่ามอนกับปาร์ตี้ 50 ตัว", "mi_party"),
  M("d_tower", "d", "tower", 1, 100, "เข้าหอคอย 1 รอบ", "mi_tower"),
  M("d_dungeon", "d", "dungeon", 1, 100, "เคลียร์ดันเจี้ยน 1 ครั้ง", "mi_dungeon"),
  M("d_fish", "d", "fish", 10, 100, "ตกปลา 10 ตัว", "mi_fish", true),
  M("d_mine", "d", "mine", 15, 100, "ขุดแร่ 15 ครั้ง", "mi_mine", true),
  M("d_like", "d", "like", 3, 50, "กดถูกใจผู้เล่นอื่น 3 คน", "mi_heart", true),
  M("w_hunt", "w", "hunt", 3000, 800, "ล่ามอนสเตอร์ 3,000 ตัว", "mi_hunt"),
  M("w_wboss", "w", "wboss", 1, 600, "ร่วมปราบบอสโลก 1 ครั้ง", "mi_boss"),
  M("w_tower", "w", "tower", 5, 600, "เข้าหอคอย 5 รอบ", "mi_tower"),
  M("w_dungeon", "w", "dungeon", 5, 600, "เคลียร์ดันเจี้ยน 5 ครั้ง", "mi_dungeon"),
  M("w_skill", "w", "skill", 2000, 400, "ใช้สกิล 2,000 ครั้ง", "mi_skill"),   // แทนหลอมหิน (ผู้ใช้สั่ง 2026-11-03 เอาเควสหลอมออก ผู้เล่นทำไม่ได้)
  M("w_enh", "w", "enh", 30, 400, "ตีบวกอุปกรณ์ 30 ครั้ง", "mi_enh"),
  M("w_phunt", "w", "phunt", 500, 400, "ล่ามอนกับปาร์ตี้ 500 ตัว", "mi_party"),
  M("w_fish", "w", "fish", 50, 400, "ตกปลา 50 ตัว", "mi_fish", true),
  M("w_mine", "w", "mine", 80, 400, "ขุดแร่ 80 ครั้ง", "mi_mine", true),
  M("s_login", "s", "login", 20, 2000, "ล็อกอิน 20 วันในฤดูกาล", "mi_login"),
  M("s_hunt", "s", "hunt", 30000, 3500, "ล่ามอนสเตอร์ 30,000 ตัว", "mi_hunt"),
  M("s_wboss", "s", "wboss", 10, 2000, "ร่วมปราบบอสโลก 10 ครั้ง", "mi_boss"),
  M("s_card", "s", "card", 3, 1500, "ใส่การ์ดมอน 3 ใบ", "mi_craft"),
  M("s_gradeup", "s", "gradeup", 1, 1500, "เลื่อนคุณภาพสำเร็จ 1 ครั้ง", "mi_enh"),
  M("s_tower", "s", "tower", 30, 1500, "เข้าหอคอย 30 รอบ", "mi_tower"),
  M("s_dungeon", "s", "dungeon", 30, 1500, "เคลียร์ดันเจี้ยน 30 ครั้ง", "mi_dungeon"),
  M("s_enh", "s", "enh", 300, 1000, "ตีบวกอุปกรณ์ 300 ครั้ง", "mi_enh"),   // แทนหลอมหิน 50 ครั้ง (ผู้ใช้สั่ง 2026-11-03)
];
// ฤดู 2: ชื่อ/แต้มจาก json · ชนิดเหตุการณ์/จำนวน/ไอคอน ตามความหมายของภารกิจ (json ไม่มีช่องนี้)
const S2_RULE: Readonly<Record<string, { ev: SpEv; need: number; icon: string; uniq?: boolean; keys?: readonly string[] }>> = {
  login: { ev: "login", need: 1, icon: "mi_login" },
  kill300: { ev: "hunt", need: 300, icon: "mi_hunt" },
  dungeon1: { ev: "dungeon", need: 1, icon: "mi_dungeon" },
  tower5: { ev: "towerfl", need: 5, icon: "mi_tower" },          // ขึ้นหอคอย 5 ชั้น = เคลียร์ 5 ชั้น (นับทุกรอบรวมกัน)
  dailyquest: { ev: "dailyq", need: 1, icon: "mi_craft" },       // ทำเควสรายวันครบ = ชาเลนจ์รายวันเต็ม 100 แต้ม
  enhance1: { ev: "enh", need: 1, icon: "mi_enh" },              // ตีบวก 1 ครั้ง (สำเร็จหรือไม่ก็นับ)
  heavenboss5: { ev: "hboss", need: 5, icon: "mi_boss" },
  worldboss3: { ev: "wboss", need: 3, icon: "mi_boss" },
  enhance10: { ev: "enhok", need: 10, icon: "mi_enh" },          // ตีบวกสำเร็จ 10 ครั้ง (นับเฉพาะสำเร็จ)
  dungeon10: { ev: "dungeon", need: 10, icon: "mi_dungeon" },
  nagaking: { ev: "nagaking", need: 1, icon: "mi_boss" },
  hell30: { ev: "hell", need: 30, icon: "mi_dungeon" },          // เคลียร์ดันเจี้ยนระดับนรก (นับเฉพาะในช่วงฤดูกาล)
  heavenboss_all: { ev: "hboss", need: 7, icon: "mi_boss", uniq: true, keys: ["golden_giant_guardian", "thotsakan_flame_king", "rahu_eclipse_lord", "ramasun_storm_lord", "phraphai_wind_god", "himavanta_frost_queen", "seven_head_naga_king"] },   // ครบ 7 ตัว = บอส 7 แมพใหม่
  newyear: { ev: "nylogin", need: 1, icon: "mi_login" },
};
const S2_CAT: Readonly<Record<string, SpCat>> = { daily: "d", weekly: "w", season: "s" };
export const SPASS_MISSIONS_S2: readonly SpMission[] = (Object.entries(S2.missions) as [string, { id: string; name: string; points: number }[]][]).flatMap(([cat, list]) =>
  list.map((x) => { const r = S2_RULE[x.id]; return { id: x.id, cat: S2_CAT[cat], ev: r.ev, need: r.need, pts: x.points, name: x.name, icon: r.icon, ...(r.uniq ? { uniq: true } : {}), ...(r.keys ? { keys: r.keys } : {}) }; }));
/** ภารกิจของฤดูกาล sid */
export const spMissions = (sid: number): readonly SpMission[] => (sid === 2 ? SPASS_MISSIONS_S2 : SPASS_MISSIONS);
/** บอสแมพสวรรค์ทั้ง 10 แมพ (heavenboss5 นับทุกตัว · heavenboss_all นับเฉพาะ 7 ตัวใน keys · ชนิดมอนใน shared/game.ts MOBS · mob102 108 114 120 126 132 138) */
export const SPASS_HEAVEN_BOSSES: readonly string[] = ["sakura_golem", "emperor_stone_lion", "dragon_scale_guard", "golden_giant_guardian", "thotsakan_flame_king", "rahu_eclipse_lord", "ramasun_storm_lord", "phraphai_wind_god", "himavanta_frost_queen", "seven_head_naga_king"];
/** พญานาคราชเจ็ดเศียรธารทอง (ภารกิจ nagaking) */
export const SPASS_NAGA_KING = "seven_head_naga_king";
/** ล็อกอินช่วงปีใหม่ (ภารกิจ newyear): 31 ธ.ค. 2569 00:00 ถึงก่อน 2 ม.ค. 2570 00:00 เวลาไทย */
export const SPASS_NY_FROM = thaiTime(2026, 12, 31), SPASS_NY_TO = thaiTime(2027, 1, 2);
export const missionById = (id: unknown, sid = 1): SpMission | undefined => spMissions(sid).find((m) => m.id === id && !m.hidden);
/** แต้มที่ได้จริงจากภารกิจ (พรีเมียม: รายวัน × 1.2) */
export const missionPts = (m: SpMission, prem: boolean): number => (m.cat === "d" && prem ? Math.round(m.pts * SPASS_DAILY_PREM_MULT) : m.pts);

// ---------- รางวัล ----------
export type SpRwKind = "item" | "money" | "gold" | "turtle" | "wing";
export interface SpReward { kind: SpRwKind; item?: string; qty: number }
export type SpLane = "f" | "p";
const I = (item: string, qty: number): SpReward => ({ kind: "item", item, qty });
const MONEY = (qty: number): SpReward => ({ kind: "money", qty });
const GOLD = (qty: number): SpReward => ({ kind: "gold", qty });
/** ขั้นปกติ: วนตามหลักหน่วย (1..9) [ฟรี, พรีเมียม] · ของทุกชิ้นผูกตัวละคร (_cb) ยกเว้นวัตถุดิบที่ระบบตีบวก/หลอม/ช่างตีบวกใช้ตามรหัสตรง (ดูรายงาน) */
const DIGIT: Readonly<Record<number, [SpReward, SpReward]>> = {
  1: [I("potion_red_big_cb", 5), I("mat_enh_b", 3)],
  2: [I("mat_enh_a", 5), I("charm_luck_cb", 1)],
  3: [I("potion_sky_big_cb", 5), I("hw_potion_cb", 10)],
  4: [MONEY(20_000), GOLD(40)],
  5: [I("exp_ticket_1h_cb", 1), I("drop_ticket_1h_cb", 1)],
  6: [I("mat_enh_a", 5), I("charm_protect_cb", 1)],
  7: [I("potion_red_big_cb", 5), I("mat_enh_b", 3)],
  8: [MONEY(20_000), GOLD(40)],
  9: [I("potion_sky_big_cb", 5), I("hw_potion_cb", 10)],
};
const MILESTONE: Readonly<Record<number, [SpReward[], SpReward[]]>> = {
  10: [[GOLD(10)], [I("reroll_lock", 3)]],
  20: [[GOLD(10)], [I("yan_move_pur", 1)]],
  30: [[GOLD(10)], [I("stone_red", 2)]],
  40: [[GOLD(10)], [I("yan_uncard", 1), I("yan_unelem", 1)]],
  50: [[GOLD(20), I("exp_ticket_1h_cb", 2)], [{ kind: "wing", qty: 1 }]],
};
// ฤดู 2: รางวัลจาก json · รหัสในแพ็ก → ไอเทมในเกม (ของผูกตัวละคร _cb แบบฤดู 1 ยกเว้นวัตถุดิบตีบวก/ผ้ายันต์ที่ระบบใช้รหัสตรง)
const S2_ITEM_OF: Readonly<Record<string, string>> = {
  pot_red_l: "potion_red_big_cb", pot_blue_l: "potion_sky_big_cb",
  potion_hp2000: "potion_hp2000_cb", potion_sp2000: "potion_sp2000_cb", potion_hp5000: "potion_hp5000_cb", potion_sp5000: "potion_sp5000_cb",
  enh_stone: "mat_enh_a",                         // หินตีบวก = สลับขั้น เหล็กกล้า / แก่นเสริมแกร่ง (s2EnhStone · ผู้ใช้เลือก 2026-12-03: ตีบวก 1 ครั้งใช้อย่างละ 1)
  yan_cloth: "pha_yant",                          // ผ้ายันต์ (เกมยังไม่มีแบบผูก)
  yantra_reroll: "reroll_scroll_cb", red_stone: "stone_red_cb", yantra_move_purple: "yan_move_pur_cb",
  card_x2exp_1d: "exp_ticket_1d_cb", card_x2drop_1d: "drop_ticket_1d_cb",
  card_pass_anon: "card_pass_anon_cb",
};
/** หินตีบวกขั้นที่ k (นับเฉพาะช่องที่เป็นหินตีบวก เรียงขั้นแล้วฟรีก่อนพรีเมียม): คู่ = เหล็กกล้า · คี่ = แก่นเสริมแกร่ง */
let s2EnhSeq = 0;
const s2Reward = (x: { item: string; qty: number }): SpReward =>
  x.item === "bia" ? MONEY(x.qty) : x.item === "gold" ? GOLD(x.qty) : x.item === S2.wings.item ? { kind: "wing", qty: x.qty }
  : x.item === "enh_stone" ? I(s2EnhSeq++ % 2 === 0 ? "mat_enh_a" : "mat_enh_b", x.qty) : I(S2_ITEM_OF[x.item] ?? x.item, x.qty);
const S2_REWARDS: ReadonlyMap<number, [SpReward, SpReward]> = new Map([...S2.rewards].sort((a, b) => a.tier - b.tier).map((r) => [r.tier, [s2Reward(r.free), s2Reward(r.premium)]]));
/** รางวัลของขั้น tier (1..50) แถว lane ของฤดูกาล sid */
export function spRewards(tier: number, lane: SpLane, sid: number): SpReward[] {
  if (tier < 1 || tier > SPASS_TIERS) return [];
  if (sid === 2) { const r = S2_REWARDS.get(tier); return r ? [{ ...r[lane === "f" ? 0 : 1] }] : []; }
  if (tier === 1 && lane === "p") return [{ kind: "turtle", qty: 1 }];   // เต่ายักษ์ศึก (สัตว์ขี่ถาวร)
  const ms = MILESTONE[tier];
  if (ms) return ms[lane === "f" ? 0 : 1].map((r) => ({ ...r }));
  const d = DIGIT[tier % 10];
  return d ? [{ ...d[lane === "f" ? 0 : 1] }] : [];
}
/** ขั้นนี้รับได้หรือยัง (ปีกขั้น 50 ยังไม่มีภาพ = เร็ว ๆ นี้) */
export const spRewardReady = (tier: number, lane: SpLane, sid: number): boolean => !spRewards(tier, lane, sid).some((r) => (r.kind === "wing" && !spWingItem(sid)) || (r.kind === "item" && !ITEMS[r.item ?? ""]));
/** ของหายาก (หน้าต่างรับรางวัลใช้ช่องหายาก + ป้าย "ใหม่") */
/** ของเด่นฤดู 2 (สัตว์ขี่/สัตว์เลี้ยง/กรอบชื่อ/ฉายา/สกินอาวุธ) */
export const SPASS_S2_SPECIAL: readonly string[] = ["mount_anon", "pet_golden_carp", "namebar_river", "title_lord_river", "skin_wave_weapon"];
export const spRare = (r: SpReward): boolean => r.kind === "wing" || r.kind === "gold" || r.kind === "turtle" || (r.item !== undefined && (r.item === "stone_red" || r.item === "stone_red_cb" || r.item === "reroll_lock" || r.item.startsWith("yan_move_") || r.item.startsWith("card_") || SPASS_S2_SPECIAL.includes(r.item)));
export const TURTLE_REWARD_NAME = "เต่ายักษ์ศึก (สัตว์ขี่ถาวร)";
export function spRewardName(r: SpReward, sid = 1): string {
  if (r.kind === "money") return "เบี้ย";
  if (r.kind === "gold") return "ทอง";
  if (r.kind === "turtle") return TURTLE_REWARD_NAME;
  if (r.kind === "wing") { const w = spWingItem(sid); return w ? ITEMS[w]?.name ?? spWingName(sid) : spWingName(sid); }
  return ITEMS[r.item ?? ""]?.name ?? r.item ?? "";
}

// ---------- สถานะต่อตัวละคร (QuestLog.spass) ----------
/** ความคืบหน้าภารกิจ: k = รอบ (วัน/สัปดาห์/ฤดู) · n = นับได้ · c = รับแต้มแล้ว */
export interface SpMissionState { k: number; n: number; c?: 1; u?: string[] }   // u = คีย์ที่นับแล้ว (ภารกิจ uniq)
export interface SpassState {
  s: number;                 // ฤดูกาล
  pt: number;                // แต้มจากภารกิจ (ไม่รวมขั้นที่ซื้อ)
  f: number[];               // ขั้นฟรีที่รับแล้ว
  p: number[];               // ขั้นพรีเมียมที่รับแล้ว
  m: Record<string, SpMissionState>;
  ld?: number;               // วันพาสที่นับล็อกอินล่าสุด
  /** ของที่ยังไม่ได้กดรับตอนจบฤดู (รอส่งจดหมาย · ส่งสำเร็จแล้วลบ) */
  mail?: { s: number; money: number; items: { item: string; qty: number }[] };
}
export const spNew = (s: number): SpassState => ({ s, pt: 0, f: [], p: [], m: {} });
const tierList = (v: unknown): number[] => (Array.isArray(v) ? [...new Set(v.filter((x): x is number => Number.isInteger(x) && x >= 1 && x <= SPASS_TIERS))].sort((a, b) => a - b) : []);
/** อ่านจาก JSON (ค่าแปลก = ทิ้ง) */
export function parseSpass(v: unknown): SpassState | undefined {
  const o = v as Record<string, unknown> | null;
  if (!o || typeof o !== "object" || !Number.isInteger(o.s)) return undefined;
  const st = spNew(o.s as number);
  st.pt = Math.max(0, Math.min(10_000_000, Math.floor(Number(o.pt) || 0)));
  st.f = tierList(o.f); st.p = tierList(o.p);
  const m = o.m as Record<string, unknown> | undefined;
  if (m && typeof m === "object") for (const [id, x] of Object.entries(m)) {
    const r = x as Record<string, unknown>;
    if (!spMissions(st.s).some((d) => d.id === id) || !r || !Number.isInteger(r.k)) continue;
    const u = Array.isArray(r.u) ? [...new Set(r.u.filter((x): x is string => typeof x === "string" && x.length <= 40))].slice(0, 20) : [];
    st.m[id] = { k: r.k as number, n: Math.max(0, Math.floor(Number(r.n) || 0)), ...(r.c === 1 ? { c: 1 as const } : {}), ...(u.length ? { u } : {}) };
  }
  if (Number.isInteger(o.ld)) st.ld = o.ld as number;
  const ml = o.mail as Record<string, unknown> | undefined;
  if (ml && Number.isInteger(ml.s) && Array.isArray(ml.items)) st.mail = { s: ml.s as number, money: Math.max(0, Math.floor(Number(ml.money) || 0)), items: (ml.items as { item?: unknown; qty?: unknown }[]).filter((i) => typeof i?.item === "string" && Number(i.qty) > 0).map((i) => ({ item: i.item as string, qty: Math.floor(Number(i.qty)) })) };
  return st;
}

/** รอบของภารกิจหมวดนี้ ณ เวลา now */
export const spPeriod = (cat: SpCat, now: number, season: number): number => (cat === "d" ? spDayKey(now) : cat === "w" ? spWeekKey(now) : season);
/** ความคืบหน้าปัจจุบัน (รอบเก่า = เริ่มใหม่ 0) */
export function spProgress(st: SpassState, m: SpMission, now: number): { n: number; c: boolean } {
  const x = st.m[m.id], k = spPeriod(m.cat, now, st.s);
  return x && x.k === k ? { n: Math.min(x.n, m.need), c: x.c === 1 } : { n: 0, c: false };
}
/** นับเหตุการณ์ในเกม (key = คีย์สำหรับภารกิจ uniq เช่น ชนิดบอส) · คืนรายการภารกิจที่เพิ่งครบ */
export function spCount(st: SpassState, ev: SpEv, n: number, now: number, key?: string): SpMission[] {
  const done: SpMission[] = [];
  if (n <= 0) return done;
  for (const m of spMissions(st.s)) {
    if (m.hidden || m.ev !== ev) continue;
    const k = spPeriod(m.cat, now, st.s), cur = spProgress(st, m, now);
    if (cur.c || cur.n >= m.need) continue;
    if (m.uniq) {   // นับคีย์ไม่ซ้ำ (ไม่มีคีย์ = ไม่นับ)
      const x = st.m[m.id], u = x && x.k === k ? x.u ?? [] : [];
      if (!key || u.includes(key) || (m.keys && !m.keys.includes(key))) continue;
      const nu = [...u, key];
      st.m[m.id] = { k, n: Math.min(m.need, nu.length), u: nu };
      if (nu.length >= m.need) done.push(m);
      continue;
    }
    const next = Math.min(m.need, cur.n + n);
    st.m[m.id] = { k, n: next };
    if (next >= m.need) done.push(m);
  }
  return done;
}
/** ล็อกอิน (นับวันละครั้ง · ภารกิจล็อกอินรายวัน + ล็อกอิน N วันในฤดู) · คืน true = วันใหม่ */
export function spLogin(st: SpassState, now: number): boolean {
  const d = spDayKey(now);
  if (now >= SPASS_NY_FROM && now < SPASS_NY_TO) spCount(st, "nylogin", 1, now);   // ฤดู 2: ล็อกอินช่วงปีใหม่ (นับทุกครั้งที่เข้า/ย้ายแมพในช่วง · วันพาสตัด 04:00 แต่ช่วงปีใหม่เริ่ม 00:00 · ตรวจบัค 2026-12-03)
  if (st.ld === d) return false;
  st.ld = d;
  spCount(st, "login", 1, now);
  return true;
}
export type SpMissionErr = "NOT_FOUND" | "NOT_DONE" | "CLAIMED";
/** กดรับแต้มภารกิจ · คืนแต้มที่ได้ หรือรหัสผิดพลาด */
export function spClaimMission(st: SpassState, id: unknown, now: number, prem: boolean): number | SpMissionErr {
  const m = missionById(id, st.s);
  if (!m) return "NOT_FOUND";
  const cur = spProgress(st, m, now);
  if (cur.c) return "CLAIMED";
  if (cur.n < m.need) return "NOT_DONE";
  const u = st.m[m.id]?.u;
  st.m[m.id] = { k: spPeriod(m.cat, now, st.s), n: cur.n, c: 1, ...(u ? { u } : {}) };
  const pts = missionPts(m, prem);
  st.pt += pts;
  return pts;
}

/** แต้มรวม = ภารกิจ + ขั้นที่ซื้อ (× 1,000) + พรีเมียม+ ข้าม 10 ขั้น */
export const spTotal = (pt: number, boughtTiers: number, plus: boolean): number => pt + SPASS_TIER_PTS * (boughtTiers + (plus ? SPASS_PLUS_SKIP : 0));
/** ขั้นปัจจุบัน (เริ่ม 0 · ครบ 1,000 แต้มขึ้น 1 ขั้น · สูงสุด 50) */
export const spTier = (total: number): number => Math.max(0, Math.min(SPASS_TIERS, Math.floor(total / SPASS_TIER_PTS)));
/** แต้มในขั้นปัจจุบัน (ขั้นสูงสุดแล้ว = 0) */
export const spInTier = (total: number): number => (spTier(total) >= SPASS_TIERS ? 0 : total % SPASS_TIER_PTS);

export type SpClaimErr = "LOCKED_TIER" | "LOCKED_PREM" | "CLAIMED" | "SOON" | "BAD";
/** รับรางวัลขั้นนี้ได้ไหม */
export function spCanClaim(st: SpassState, tier: number, lane: SpLane, curTier: number, prem: boolean): true | SpClaimErr {
  if (!Number.isInteger(tier) || tier < 1 || tier > SPASS_TIERS || (lane !== "f" && lane !== "p")) return "BAD";
  if ((lane === "f" ? st.f : st.p).includes(tier)) return "CLAIMED";
  if (tier > curTier) return "LOCKED_TIER";
  if (lane === "p" && !prem) return "LOCKED_PREM";
  if (!spRewardReady(tier, lane, st.s)) return "SOON";
  return true;
}
/** ช่องที่รับได้ทั้งหมดตอนนี้ */
export function spClaimable(st: SpassState, curTier: number, prem: boolean): { tier: number; lane: SpLane }[] {
  const out: { tier: number; lane: SpLane }[] = [];
  for (let t = 1; t <= SPASS_TIERS; t++) for (const lane of ["f", "p"] as const) if (spCanClaim(st, t, lane, curTier, prem) === true) out.push({ tier: t, lane });
  return out;
}
export function spMarkClaimed(st: SpassState, tier: number, lane: SpLane) {
  const a = lane === "f" ? st.f : st.p;
  if (!a.includes(tier)) { a.push(tier); a.sort((x, y) => x - y); }
}
/** รวมรางวัลหลายช่อง (ชนิดเดียวกันบวกจำนวน) */
export function spSum(list: SpReward[]): SpReward[] {
  const out: SpReward[] = [];
  for (const r of list) {
    const x = out.find((o) => o.kind === r.kind && o.item === r.item);
    if (x) x.qty += r.qty; else out.push({ ...r });
  }
  return out;
}

// ---------- ข้อความ client ↔ server ----------
export interface SpassMissionView { id: string; cat: SpCat; name: string; icon: string; need: number; n: number; pts: number; c: boolean }
/** สถานะที่ส่งให้ client (ข้อความ spass_state) */
export interface SpassView {
  on: boolean;               // มีฤดูกาลเปิดอยู่
  sid: number; name: string; start: number; end: number; now: number;
  nextStart?: number;        // ยังไม่เปิด: ฤดูถัดไปเริ่มเมื่อไหร่
  total: number; tier: number; inTier: number;
  prem: 0 | 1 | 2;           // 0 ฟรี · 1 พรีเมียม · 2 พรีเมียม+
  f: number[]; p: number[];
  missions: SpassMissionView[];
  resetD: number; resetW: number;
  gold: number | null;       // ทองที่มี (null = ไม่รู้)
  wing: string | null;       // รหัสปีกขั้น 50 (null = เร็ว ๆ นี้)
}
export type SpassClientMsg =
  | { t: "spass_open" }
  | { t: "spass_claim"; tier: number; lane: SpLane }
  | { t: "spass_claim_all" }
  | { t: "spass_mission"; id: string }
  | { t: "spass_buy"; reqId: string; plus: boolean }
  | { t: "spass_buy_lv"; reqId: string; n: number };
export type SpassServerMsg =
  | { t: "spass_state"; s: SpassView }
  | { t: "spass_got"; title: string; items: SpReward[]; pts?: number; tierUp?: number }
  | { t: "spass_err"; text: string };

/** ตัวเลขแดงที่ปุ่มเมนู: ช่องรางวัลที่รับได้ + ภารกิจที่ครบแต่ยังไม่กดรับ */
export function spBadge(v: SpassView | null): number {
  if (!v || !v.on) return 0;
  let n = v.missions.filter((m) => !m.c && m.n >= m.need).length;
  for (let t = 1; t <= Math.min(v.tier, SPASS_TIERS); t++) {
    if (!v.f.includes(t) && spRewardReady(t, "f", v.sid)) n++;
    if (v.prem > 0 && !v.p.includes(t) && spRewardReady(t, "p", v.sid)) n++;
  }
  return n;
}
