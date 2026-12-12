// เควสประจำวันแบบสุ่มต่อผู้เล่น (ผู้ใช้สั่ง 2026-10-11): แต่ละวันมีเควสหลายรูปแบบ — ตอนนี้ทำรูปแบบที่ 1 = "ล่าบอสประจำวัน": สุ่มบอสให้ล่า + สุ่มม้วนคาถาธาตุเป็นรางวัล (แต่ละคนสุ่มเอง ไม่เหมือนกัน)
// เริ่มได้ตั้งแต่เลเวล DAILY_MIN_LEVEL · รีเซ็ตทุก 24 ชม. ที่ 05:00 น. เวลาไทย (ตามข้อความในหน้าสมุดเควสต์) · สถานะเก็บใน QuestLog.daily (คอลัมน์ quests เดิมของ D1 ไม่ต้อง migration)
// server ตัดสินทุกอย่าง (สุ่ม/นับ/ให้รางวัล) client ใช้แสดงผลผ่านเควสเสมือน dailyBossQuest()
import { MOBS } from "./game";
import { MAPS } from "./map";
import { ELEMENTS, type Element } from "./elementConfig";
import { ITEMS } from "./items";
import type { QuestDef } from "./quests";

export const DAILY_QUEST_ENABLED = true;
export const DAILY_MIN_LEVEL = 30;
export const DAILY_RESET_HOUR = 5;                    // เวลาไทย
export const DAILY_BOSS_ID = "daily_boss";            // id เควสเสมือน (ไม่อยู่ใน QUESTS)
/** บอสที่เลือกได้ต้องเลเวลไม่ต่ำกว่า level − DAILY_BOSS_BELOW และไม่สูงกว่า level + DAILY_BOSS_ABOVE */
export const DAILY_BOSS_BELOW = 40;
export const DAILY_BOSS_ABOVE = 5;

export interface DailyBossState {
  day: number;         // วันที่ออกเควส (dailyKey)
  boss: string;        // id มอนบอสใน MOBS
  el: Element;         // ธาตุของม้วนคาถาที่จะได้ (yantra_<el>)
  kills: number;       // ล่าแล้วกี่ตัว (เป้าหมาย 1)
  claimed: boolean;    // รับรางวัลแล้ว
}

/** เลขวันของเควสประจำวัน: เปลี่ยนทุก 05:00 น. เวลาไทย (UTC+7) */
export const dailyKey = (ms: number): number => Math.floor((ms + (7 - DAILY_RESET_HOUR) * 3600_000) / 86_400_000);
/** เหลืออีกกี่ ms ก่อนรีเซ็ต */
export const msToReset = (ms: number): number => (dailyKey(ms) + 1) * 86_400_000 - (7 - DAILY_RESET_HOUR) * 3600_000 - ms;

/** บอสที่ออกเควสได้ตอนนี้: เป็นบอสจริง · เกิดในแมพที่เปิดอยู่ (มี zone) · เลเวลอยู่ในช่วงของผู้เล่น */
export function bossPool(level: number): string[] {
  const out: string[] = [];
  for (const [id, d] of Object.entries(MOBS)) {
    if (!(d as { boss?: boolean }).boss) continue;
    const lv = (d as { level?: number }).level ?? 0;
    if (lv < level - DAILY_BOSS_BELOW || lv > level + DAILY_BOSS_ABOVE) continue;
    if (!Object.values(MAPS).some((g) => g.zones[id])) continue;
    out.push(id);
  }
  return out;
}

/** สุ่มเควสวันนี้ให้ผู้เล่น (rand = ฟังก์ชันสุ่ม 0–1 · ไม่มีบอสที่เหมาะสม = null) */
export function rollDaily(level: number, day: number, rand: () => number = Math.random): DailyBossState | null {
  const pool = bossPool(level);
  if (!pool.length) return null;
  return { day, boss: pool[Math.floor(rand() * pool.length) % pool.length], el: ELEMENTS[Math.floor(rand() * ELEMENTS.length) % ELEMENTS.length], kills: 0, claimed: false };
}

/** ตรวจสถานะที่โหลดจาก D1 (ข้อมูลเสีย/บอสถูกถอด = ทิ้ง) */
export function parseDaily(v: unknown): DailyBossState | undefined {
  const o = v as Partial<DailyBossState> | null | undefined;
  if (!o || typeof o !== "object") return undefined;
  const day = Math.floor(Number(o.day)), kills = Math.max(0, Math.min(1, Math.floor(Number(o.kills)) || 0));
  if (!Number.isFinite(day) || day <= 0 || typeof o.boss !== "string" || !MOBS[o.boss] || !(ELEMENTS as readonly string[]).includes(o.el as string)) return undefined;
  return { day, boss: o.boss, el: o.el as Element, kills, claimed: o.claimed === true };
}

export type DailyPhase = "active" | "ready" | "done";
export const dailyPhase = (d: DailyBossState): DailyPhase => (d.claimed ? "done" : d.kills >= 1 ? "ready" : "active");

/** เควสเสมือนสำหรับสมุดเควสต์/ตัวติดตาม (client) — รางวัลเป็นม้วนคาถาธาตุที่สุ่มไว้ */
export function dailyBossQuest(d: DailyBossState): QuestDef {
  const boss = MOBS[d.boss];
  const where = Object.values(MAPS).find((g) => g.zones[d.boss])?.name ?? "";
  return {
    id: DAILY_BOSS_ID, npc: "", name: `ล่าบอสประจำวัน: ${boss?.name ?? d.boss}`, minLevel: DAILY_MIN_LEVEL, requires: [], type: "kill", target: d.boss, count: 1, turnIn: "",
    text: {
      offer: `ไปล่า ${boss?.name ?? "บอส"}${where ? ` ที่${where}` : ""} 1 ตัว แล้วรับม้วนคาถาธาตุสุ่มเป็นรางวัล · เควสนี้สุ่มให้แต่ละคนไม่เหมือนกัน รีเซ็ตทุกวันเวลา ${String(DAILY_RESET_HOUR).padStart(2, "0")}:00 น.`,
      progress: `ไปล่า ${boss?.name ?? "บอส"}${where ? ` ที่${where}` : ""} 1 ตัว (ปาร์ตี้ล่าร่วมกันได้ทุกคนที่ได้แบ่ง EXP)`,
      done: "ล่าบอสสำเร็จแล้ว! กดรับม้วนคาถาธาตุได้เลย",
    },
    reward: { exp: 0, money: 0, items: [{ item: `yantra_${d.el}_cb`, count: 1 }] },
    claim: "popup", enabled: true, autoOffer: false, needNpc: false, claimRemote: true, skippable: false, category: "daily",
  };
}

// ======================================================================================================
//   drop = เก็บของดรอปจากมอนในแมพที่ยากกว่าเรา DAILY_NEED.drop ชิ้น → ยันต์เสริมโชค 1 ม้วน
//   kill = ล่ามอนที่ไหนก็ได้ DAILY_NEED.kill ตัว → ยาแดงใหญ่ + ยาฟ้าใหญ่ อย่างละ 3
//   enh  = ตีบวกอุปกรณ์ DAILY_NEED.enh ครั้ง (สำเร็จหรือไม่ก็นับ) → ยันต์กันลดระดับ 1 ม้วน
// ======================================================================================================
//   skill = ใช้สกิลต่อสู้ใส่มอน DAILY_NEED.skill ครั้ง → EXP 120 + เบี้ย 150   (สมุดเควสต์ต้นแบบ 2026-10-19)
//   forge = (เดิมหลอมที่เตาหลอม · ผู้ใช้สั่ง 2026-10-22 เอาเควสหลอมออก เปลี่ยนเป็นตีบวก) ตีบวกอุปกรณ์ 1 ครั้ง (สำเร็จหรือไม่ก็นับ) → EXP 150 + ทอง 2 · id daily_forge คงเดิม (ความคืบหน้าที่บันทึกไว้ไม่พัง)
export type DailyKind = "drop" | "kill" | "enh" | "skill" | "forge";
export interface DailyCounter { day: number; got: number; need: number; claimed: boolean; item?: string; map?: string }
export const DAILY_KINDS: readonly DailyKind[] = ["drop", "kill", "enh", "skill", "forge"];
export const DAILY_IDS: Record<DailyKind, string> = { drop: "daily_drop", kill: "daily_kill", enh: "daily_enh", skill: "daily_skill", forge: "daily_forge" };
export const DAILY_NEED: Record<DailyKind, number> = { drop: 10, kill: 50, enh: 3, skill: 50, forge: 1 };
export const DAILY_REWARD: Record<DailyKind, { item: string; count: number }[]> = {
  drop: [{ item: "charm_luck_cb", count: 1 }],   // รางวัลรายวันผูกตัวละครทั้งหมด (ผู้ใช้สั่ง 2026-10-24 ปิดช่องโหว่ปั๊มตัวละคร)
  kill: [{ item: "potion_red_big_cb", count: 3 }, { item: "potion_sky_big_cb", count: 3 }],
  enh: [{ item: "charm_protect_cb", count: 1 }],
  skill: [],
  forge: [],
};
/** รางวัลที่ไม่ใช่ไอเทม (EXP ตรง ๆ · เบี้ย · ทอง = characters.gold) */
export const DAILY_BONUS: Record<DailyKind, { exp: number; money: number; gold: number }> = {
  drop: { exp: 0, money: 0, gold: 0 }, kill: { exp: 0, money: 0, gold: 0 }, enh: { exp: 0, money: 0, gold: 0 },
  skill: { exp: 120, money: 150, gold: 0 },
  forge: { exp: 150, money: 0, gold: 2 },
};
/** id เควสเสมือน → ชนิดตัวนับ (ไม่ใช่ตัวนับ = null) */
export const dailyKindOf = (id: string): DailyKind | null => DAILY_KINDS.find((k) => DAILY_IDS[k] === id) ?? null;
/** id ของเควสประจำวันทุกรูปแบบ (บอส + ตัวนับ) */
export const isDailyId = (id: string): boolean => id === DAILY_BOSS_ID || dailyKindOf(id) !== null;

/** ของดรอปที่ออกเป็นเควสเก็บของได้: จากมอนธรรมดา (ไม่ใช่บอส) ในแมพที่ "ยาก" = เลเวลมอนเฉลี่ยของแมพ ≥ เลเวลเรา และไม่เกิน +20 · ไม่มีแมพที่ยากกว่าเรา = แมพที่ยากที่สุดที่มี */
export function dropPool(level: number): { mob: string; item: string; map: string }[] {
  const maps = Object.values(MAPS).map((g) => {
    const mobs = Object.keys(g.zones).filter((id) => MOBS[id] && !(MOBS[id] as { boss?: boolean }).boss && MOBS[id].drop);
    const avg = mobs.length ? mobs.reduce((a, id) => a + ((MOBS[id] as { level?: number }).level ?? 0), 0) / mobs.length : 0;
    return { g, mobs, avg };
  }).filter((m) => m.mobs.length);
  let hard = maps.filter((m) => m.avg >= level && m.avg <= level + 20);
  if (!hard.length) hard = maps.filter((m) => m.avg < level).sort((a, b) => b.avg - a.avg).slice(0, 1);
  return hard.flatMap((m) => m.mobs.map((id) => ({ mob: id, item: MOBS[id].drop!.item, map: m.g.id })));
}

/** สุ่มตัวนับของวันนี้ (kill/enh เสมอ · drop เมื่อมีของให้เก็บ) */
export function rollCounters(level: number, day: number, rand: () => number = Math.random): Partial<Record<DailyKind, DailyCounter>> {
  const out: Partial<Record<DailyKind, DailyCounter>> = {
    kill: { day, got: 0, need: DAILY_NEED.kill, claimed: false },
    enh: { day, got: 0, need: DAILY_NEED.enh, claimed: false },
    skill: { day, got: 0, need: DAILY_NEED.skill, claimed: false },
    forge: { day, got: 0, need: DAILY_NEED.forge, claimed: false },
  };
  const pool = dropPool(level);
  if (pool.length) { const pick = pool[Math.floor(rand() * pool.length) % pool.length]; out.drop = { day, got: 0, need: DAILY_NEED.drop, claimed: false, item: pick.item, map: pick.map }; }
  return out;
}

export function parseDailies(v: unknown): Partial<Record<DailyKind, DailyCounter>> | undefined {
  const o = v as Record<string, Partial<DailyCounter>> | null | undefined;
  if (!o || typeof o !== "object") return undefined;
  const out: Partial<Record<DailyKind, DailyCounter>> = {};
  for (const k of DAILY_KINDS) {
    const c = o[k];
    if (!c || typeof c !== "object") continue;
    const day = Math.floor(Number(c.day)), need = Math.floor(Number(c.need)), got = Math.max(0, Math.floor(Number(c.got)) || 0);
    if (!Number.isFinite(day) || day <= 0 || !(need >= 1 && need <= 1000)) continue;
    const item = typeof c.item === "string" && ITEMS[c.item] ? c.item : undefined;
    if (k === "drop" && !item) continue;
    out[k] = { day, got: Math.min(got, need), need, claimed: c.claimed === true, ...(item ? { item } : {}), ...(typeof c.map === "string" && MAPS[c.map] ? { map: c.map } : {}) };
  }
  return Object.keys(out).length ? out : undefined;
}

export const counterPhase = (c: DailyCounter): DailyPhase => (c.claimed ? "done" : c.got >= c.need ? "ready" : "active");

/** ชื่อมอนที่ดรอปของชิ้นนี้ในแมพนั้น (ไว้บอกผู้เล่นว่าต้องล่าตัวไหน) · ไม่พบ = "" */
export const mobNameOfDrop = (item: string | undefined, map: string | undefined): string => {
  if (!item) return "";
  const zones = map ? Object.keys(MAPS[map]?.zones ?? {}) : Object.keys(MOBS);
  const id = zones.find((k) => (MOBS[k] as { drop?: { item: string } } | undefined)?.drop?.item === item) ?? Object.keys(MOBS).find((k) => (MOBS[k] as { drop?: { item: string } }).drop?.item === item);
  return id ? MOBS[id].name : "";
};

/** เควสเสมือนของตัวนับ (สมุดเควสต์/ตัวติดตาม) */
export function counterQuest(kind: DailyKind, c: DailyCounter): QuestDef {
  const reset = `รีเซ็ตทุกวันเวลา ${String(DAILY_RESET_HOUR).padStart(2, "0")}:00 น.`;
  const bonus = DAILY_BONUS[kind];
  const base = { id: DAILY_IDS[kind], npc: "", requires: [] as string[], turnIn: "", minLevel: DAILY_MIN_LEVEL, count: c.need, reward: { exp: bonus.exp, money: bonus.money, items: DAILY_REWARD[kind].map((r) => ({ ...r })), ...(bonus.gold ? { gold: bonus.gold } : {}) },
    claim: "popup" as const, enabled: true, autoOffer: false, needNpc: false, claimRemote: true, skippable: false, category: "daily" as const };
  if (kind === "drop") {
    const it = c.item ? ITEMS[c.item]?.name ?? c.item : "ของดรอป", mp = c.map ? MAPS[c.map]?.name ?? c.map : "", mob = mobNameOfDrop(c.item, c.map);
    const from = mob ? `${mob} ที่${mp || "แมพยาก"}` : `มอนที่${mp || "แมพยาก"}`;   // ระบุตัวมอน เช่น "ยักษ์เฝ้าประตู ที่เมืองโบราณร้าง"
    return { ...base, name: `เก็บของจากมอนแมพยาก: ${it}${mob ? ` (${mob})` : ""}`, type: "collect", target: c.item ?? "",
      text: { offer: `ไปล่า${from} แล้วเก็บ${it}ให้ครบ ${c.need} ชิ้น (นับเฉพาะที่เก็บได้จากมอนวันนี้) รับยันต์เสริมโชค 1 ม้วน · ${reset}`, progress: `ล่า${from} เก็บ${it} ${c.got}/${c.need} ชิ้น`, done: "เก็บครบแล้ว! กดรับยันต์เสริมโชคได้เลย" } };
  }
  if (kind === "kill") return { ...base, name: "ล่ามอนสเตอร์ประจำวัน", type: "kill", target: "",
    text: { offer: `ปราบมอนสเตอร์ที่ไหนก็ได้ให้ครบ ${c.need} ตัว รับยาแดงใหญ่ ×3 และยาฟ้าใหญ่ ×3 · ${reset}`, progress: `ปราบมอนสเตอร์ ${c.got}/${c.need} ตัว (บอสนับด้วย · ปาร์ตี้นับให้ทุกคนที่ได้แบ่ง EXP)`, done: "ล่าครบแล้ว! กดรับยาได้เลย" } };
  if (kind === "skill") return { ...base, name: "ลองฝีมือสกิล", type: "kill", target: "",
    text: { offer: `ใช้สกิลต่อสู้ใส่มอนสเตอร์ให้ครบ ${c.need} ครั้ง รับ EXP ${bonus.exp} และเบี้ย ${bonus.money} · ${reset}`, progress: `ใช้สกิลต่อสู้ ${c.got}/${c.need} ครั้ง`, done: "ใช้สกิลครบแล้ว! กดรับรางวัลได้เลย" } };
  if (kind === "forge") return { ...base, name: "ฝึกตีบวก", type: "kill", target: "",
    text: { offer: `ตีบวกอุปกรณ์ ${c.need} ครั้ง (สำเร็จหรือไม่ก็นับ) รับ EXP ${bonus.exp} และทอง ${bonus.gold} · ${reset}`, progress: `ตีบวกอุปกรณ์ ${c.got}/${c.need} ครั้ง`, done: "ตีบวกแล้ว! กดรับรางวัลได้เลย" } };
  return { ...base, name: "ตีบวกอุปกรณ์ประจำวัน", type: "kill", target: "",
    text: { offer: `ไปที่ช่างตีบวกแล้วตีบวกอุปกรณ์ ${c.need} ครั้ง (สำเร็จหรือไม่ก็นับ) รับยันต์กันลดระดับ 1 ม้วน · ${reset}`, progress: `ตีบวกอุปกรณ์ ${c.got}/${c.need} ครั้ง`, done: "ตีบวกครบแล้ว! กดรับยันต์กันลดระดับได้เลย" } };
}

// ======================================================================================================
// ชาเลนจ์รายวัน (สมุดเควสต์ต้นแบบ 2026-10-19): รับรางวัลเควสประจำวัน 1 ใบ = DAILY_POINTS_PER แต้ม (สูงสุด DAILY_POINTS_MAX)
//   หีบ 5 ขั้นที่ 20/40/60/80/100 แต้ม กดรับได้ขั้นละครั้งต่อวัน · สถานะเก็บใน QuestLog.dchest (รีเซ็ต 05:00 พร้อมเควสประจำวัน)
// ======================================================================================================
export const DAILY_POINTS_PER = 20, DAILY_POINTS_MAX = 100;
export interface DailyChest { p: number; exp?: number; money?: number; gold?: number; item?: string; count?: number }
export const DAILY_CHESTS: readonly DailyChest[] = [
  // ผู้ใช้สั่ง 2026-10-21: สลับบัตร x2 EXP / x2 ดรอป (1 ชม. · ผูกตัวละคร) · เดิม 300 เบี้ย / 500 EXP / ยาแดงใหญ่ ×5 / 10 ทอง / ยันต์รีออฟ
  { p: 20, item: "exp_ticket_1h_cb", count: 1 },
  { p: 40, item: "drop_ticket_1h_cb", count: 1 },
  { p: 60, item: "exp_ticket_1h_cb", count: 1 },
  { p: 80, item: "drop_ticket_1h_cb", count: 1 },
  { p: 100, item: "exp_ticket_1h_cb", count: 1 },
];
export interface DailyChestState { day: number; got: number[] }
type DailyLogPart = { daily?: DailyBossState; dailies?: Partial<Record<DailyKind, DailyCounter>>; dchest?: DailyChestState };
/** แต้มชาเลนจ์ของวัน day = จำนวนเควสประจำวัน (บอส + ตัวนับ) ที่รับรางวัลแล้ว × 20 ไม่เกิน 100 */
export function dailyPoints(log: DailyLogPart, day: number): number {
  let n = log.daily && log.daily.day === day && log.daily.claimed ? 1 : 0;
  for (const k of DAILY_KINDS) { const c = log.dailies?.[k]; if (c && c.day === day && c.claimed) n++; }
  return Math.min(DAILY_POINTS_MAX, n * DAILY_POINTS_PER);
}
/** หีบที่รับไปแล้ววันนี้ */
export const chestsGot = (st: DailyChestState | undefined, day: number): number[] => (st && st.day === day ? st.got : []);
export function parseDailyChest(v: unknown): DailyChestState | undefined {
  const o = v as Partial<DailyChestState> | null | undefined;
  if (!o || typeof o !== "object") return undefined;
  const day = Math.floor(Number(o.day));
  if (!Number.isFinite(day) || day <= 0) return undefined;
  const got = Array.isArray(o.got) ? [...new Set(o.got.map(Number).filter((x) => DAILY_CHESTS.some((c) => c.p === x)))] : [];
  return { day, got };
}
export type ChestCheck = "OK" | "BAD_CHEST" | "ALREADY" | "NOT_ENOUGH";
/** ตรวจกดรับหีบขั้น p (server ตัดสิน) */
export function checkChest(log: DailyLogPart, p: number, day: number): ChestCheck {
  if (!DAILY_CHESTS.some((c) => c.p === p)) return "BAD_CHEST";
  if (chestsGot(log.dchest, day).includes(p)) return "ALREADY";
  return dailyPoints(log, day) >= p ? "OK" : "NOT_ENOUGH";
}
