// บอสโลก (ผู้ใช้สั่ง 2026-10-23 "สร้างระบบ world boss"): เกิดตามเวลาตายตัว · ลานบอสแมพเฉพาะ (ห้องเดียวทั้งเซิร์ฟ = บังคับช่อง WB_CHANNEL)
// จัดอันดับตามดาเมจ · รางวัลยังไม่กำหนด (ผู้ใช้ "ค่อยคิด") = WB_REWARDS ว่าง · ตัวเลขทุกตัวปรับที่ไฟล์นี้ · ฟังก์ชันล้วน ใช้ร่วม client/server

export const WB_ENABLED = true;   // เปิดแล้ว (ผู้ใช้สั่ง 2026-10-23 "เปิดสิ") · false = ปิดบอสโลก (ปุ่มขึ้นเร็ว ๆ นี้ · เข้าลานไม่ได้)
export const WB_CHANNEL = 1;                 // ทุกคนเข้าช่องนี้ → ตีบอสตัวเดียวกันทั้งเซิร์ฟ
/** รอบบอสต่อวัน (ผู้ใช้เลือกแบบ ก. 2026-10-23: ช่วงเวลาละตัว) · time = เวลาไทย · mob = MOBS ใน shared/game.ts · hp = เลือด (ชั่วคราว ปรับตามจำนวนคนจริง)
 *  ภาพในเกมตอนนี้ยืมมอนเดิม (รอชุดภาพจริงของแต่ละตัว) · art = ภาพประกอบ (ui/worldboss/<art>.webp) ในหน้าต่างบอสโลก */
export interface WbSlot { time: string; mob: string; hp: number; art: string; map: string }   // map = ลานของบอสตัวนี้ (แยก 3 ลาน · map_builder_world_boss)
export const WB_SLOTS: readonly WbSlot[] = [
  { time: "12:00", mob: "wb_elephant", hp: 1_500_000_000, art: "elephant", map: "world-boss-erw" },   // เลือด 1,500 ล้านทุกตัว (ผู้ใช้สั่ง 2026-10-23 หลังรอบแรกตาย 7 วิ / 2 วิ) · เลเวลตามแพ็ก world_boss_ui_pack
  { time: "18:00", mob: "wb_naga", hp: 1_500_000_000, art: "naga", map: "world-boss-nag" },
  { time: "21:00", mob: "wb_demon", hp: 1_500_000_000, art: "demon", map: "world-boss-tsk" },
];
export const WB_MOBS: readonly string[] = WB_SLOTS.map((s) => s.mob);
export const WB_TIMES: readonly string[] = WB_SLOTS.map((s) => s.time);
export const WB_MAP_IDS: readonly string[] = WB_SLOTS.map((s) => s.map);
/** แมพนี้เป็นลานบอสโลกไหม */
export const isWbMap = (id: string | null | undefined): boolean => !!id && WB_MAP_IDS.includes(id);
export const WB_OPEN_BEFORE_MS = 10 * 60_000;   // เปิดให้เข้าลานก่อนบอสเกิด
export const WB_FIGHT_MS = 30 * 60_000;         // บอสอยู่นานเท่านี้ ไม่ตาย = หนีไป
export const WB_LEAVE_AFTER_MS = 90_000;        // จบแล้ว (ตาย/หนี) ส่งทุกคนกลับเมืองหลังเวลานี้
export const WB_RETURN_MAP = "nakhon-suwan";    // ออกจากลาน = กลับเมืองหลัก
/** รางวัลร่วมรบ (ตามแพ็ก world_boss_ui_pack · ผู้ใช้สั่ง "จัดเลย" 2026-10-23): ปราบสำเร็จ + ทำดาเมจถึง WB_JOIN_MIN_DMG
 *  = ทอง gold (เข้าบัญชีทันที) + เบี้ยสุ่ม money (ส่งจดหมาย) + items (ส่งจดหมาย) · ลุ้นอาวุธบอสโลก (worldBossWeapons) ใช้เกณฑ์เดียวกัน */
export const WB_JOIN_MIN_DMG = 75_000;
export const WB_JOIN_REWARD = { gold: 5, money: [10_000, 100_000] as [number, number], items: [] as { item: string; count: number }[] };   // ยันต์เสริมโชคย้ายไปจับฉลาก (WB_LUCK_DRAW)
/** ยันต์เสริมโชค (ผู้ใช้สั่ง 2026-10-25): ปราบสำเร็จแล้วจับฉลากจากผู้ผ่านเกณฑ์ทุกคน (ไม่ดูอันดับ) ได้ winners คน คนละ count ใบ · ผู้ผ่านเกณฑ์น้อยกว่า = ได้ทุกคน · ส่งจดหมาย */
export const WB_LUCK_DRAW = { item: "charm_luck", count: 1, winners: 10 };

/** ปีกประจำบอส (world_boss_ui_pack_v2 · ผู้ใช้ 2026-10-23 "มีปีกละ"): ปราบสำเร็จ + ดาเมจถึง WB_JOIN_MIN_DMG → สุ่ม WB_WING_DROP_PCT % ต่อคน ส่งจดหมาย
 *  ไอเทมปีก = ช่องมอลในกระเป๋า กดใส่/ถอด (ผูกตัวละคร · ไม่สวมกลับให้เองตอนเข้าเกม) · ภาพแถบกระพือ sprites/wings/gacha/<kind>.png (tools/import_wb_wings.py)
 *  สวมอยู่: HP สูงสุด +WB_WING_HP_PCT % · ดรอป +WB_WING_DROP_BONUS % (ผู้ใช้สั่ง 2026-10-23 "ทุกปีก HP+3% DROP +5%") */
export const WB_WING_DROP_PCT = 0.01;
export const WB_WING_HP_PCT = 3;
export const WB_WING_DROP_BONUS = 5;
export interface WbWing { mob: string; kind: string; name: string; item: string; product: string }
export const WB_WINGS: readonly WbWing[] = ([
  ["wb_elephant", "wb_erw", "ปีกคชาสายฟ้า"],
  ["wb_naga", "wb_nag", "ปีกนาคาสายน้ำ"],
  ["wb_demon", "wb_tsk", "ปีกอสูรเพลิง"],
] as const).map(([mob, kind, name]) => ({ mob, kind, name, item: `wing_${kind}_item`, product: `wb_wing_${kind}` }));
export const isWbWing = (kind: unknown): boolean => WB_WINGS.some((w) => w.kind === kind);
export const wbWingOf = (mob: string): WbWing | undefined => WB_WINGS.find((w) => w.mob === mob);
/** ปีกที่สวม → HP สูงสุด +% / ดรอป +% (ไม่ใช่ปีกบอสโลก = 0) */
export const wbWingHpPct = (kind: unknown): number => (isWbWing(kind) ? WB_WING_HP_PCT : 0);
export const wbWingDropPct = (kind: unknown): number => (isWbWing(kind) ? WB_WING_DROP_BONUS : 0);

/** รางวัลตามอันดับ (ยังว่าง · ผู้ใช้จะกำหนดทีหลัง): from–to = ช่วงอันดับ · items = ไอเทม×จำนวน · money = เบี้ย · ส่งทางจดหมาย */
export interface WbReward { from: number; to: number; items?: { item: string; count: number }[]; money?: number }
export const WB_REWARDS: readonly WbReward[] = [];

const TH_OFFSET_MS = 7 * 3600_000;
const DAY_MS = 86_400_000;
const minutesOf = (hhmm: string): number => { const [h, m] = hhmm.split(":").map(Number); return (h || 0) * 60 + (m || 0); };

/** รอบบอสที่เกี่ยวกับเวลานี้: รอบที่กำลังเปิด/สู้อยู่ (ถ้ามี) ไม่งั้นรอบถัดไป · spawnAt = เวลาบอสเกิด (ms) */
export interface WbWindow { spawnAt: number; openAt: number; endAt: number; slot: WbSlot }
export function wbWindow(now: number): WbWindow {
  const dayStart = Math.floor((now + TH_OFFSET_MS) / DAY_MS) * DAY_MS - TH_OFFSET_MS;
  const cands: { at: number; slot: WbSlot }[] = [];
  for (const d of [-1, 0, 1]) for (const slot of WB_SLOTS) cands.push({ at: dayStart + d * DAY_MS + minutesOf(slot.time) * 60_000, slot });
  cands.sort((a, b) => a.at - b.at);
  const c = cands.find((x) => now < x.at + WB_FIGHT_MS) ?? cands[cands.length - 1];
  return { spawnAt: c.at, openAt: c.at - WB_OPEN_BEFORE_MS, endAt: c.at + WB_FIGHT_MS, slot: c.slot };
}
/** รอบของบอสตัวนี้ (รอบที่กำลังเปิด/ถัดไป) */
export const wbSlotOf = (mob: string): WbSlot | undefined => WB_SLOTS.find((s) => s.mob === mob);
/** เข้าลานได้ตอนนี้ไหม (ตั้งแต่เปิดก่อนเกิด จนหมดเวลาสู้) */
export const wbOpen = (now: number, w: WbWindow = wbWindow(now)): boolean => now >= w.openAt && now < w.endAt;   // ตามเวลาอย่างเดียว · สวิตช์ WB_ENABLED ตรวจที่ทางเข้า (server wbEnter / ปุ่ม client)
/** รางวัลของอันดับนี้ · ไม่มี = null */
export const wbRewardOf = (rank: number): WbReward | null => WB_REWARDS.find((r) => rank >= r.from && rank <= r.to) ?? null;
/** "12:00 · 20:00" */
export const wbTimesText = (): string => WB_TIMES.join(" · ");
