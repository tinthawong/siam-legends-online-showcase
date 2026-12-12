// พรีเซ็ตอุปกรณ์ + สเตตัส (ชุด 1 / ชุด 2 · สลับสาย PvE/PvP ฟรี · ผู้ใช้สั่ง 2026-12-03)
// เก็บใน quests JSON ของตัวละคร (QuestLog.gp · shared/quests.ts parseLog เรียก parsePresets) · server ตัดสินทั้งหมด (MapRoom.presetSwitch)
// ชุดที่ใช้อยู่ = ตัวละครจริง (อัพแต้ม/ใส่-ถอดตามปกติ) · ตอนสลับ: บันทึกของจริงลงชุดเดิม → ใส่ชุดใหม่ · ชุดที่ยังไม่เคยใช้ = สำเนาของจริงตอนนั้น
// แต้มว่างของชุดไม่ได้เก็บ: คิดจาก แต้มรวมของตัวละคร (แต้มว่าง + แต้มที่ใช้ของจริง) − แต้มที่ชุดนั้นใช้ → เลเวลอัพ/จุติ ได้แต้มเท่ากันทุกชุดเอง
import { STAT_KEYS, STAT_START, statCostN, newStats, type Stats } from "./game";
import { SLOTS, type SlotKey } from "./equipment";

/** สวิตช์ระบบพรีเซ็ต */
export const PRESET_ENABLED = true;
/** จำนวนชุดต่อตัวละคร */
export const PRESET_COUNT = 2;
/** สลับได้ไม่ถี่กว่านี้ (ms) */
export const PRESET_SWITCH_COOLDOWN_MS = 3000;
/** ชื่อชุดที่แสดง */
export const presetName = (i: number): string => `ชุด ${i + 1}`;

/** สิ่งที่ชุดหนึ่งจำไว้: ค่าพลังหลัก 6 ค่า + ช่องสวมใส่ → รหัสชิ้น (item instance id) */
export interface PresetSnap { st: Stats; eq: Partial<Record<SlotKey, string>> }
/** cur = ชุดที่ใช้อยู่ (0/1) · s = ข้อมูลแต่ละชุด (null = ยังไม่เคยใช้) */
export interface PresetState { cur: number; s: (PresetSnap | null)[] }

const SLOT_KEYS = SLOTS.map((s) => s.key) as SlotKey[];
/** ค่าพลังต่อค่าที่ยอมรับจากข้อมูลที่บันทึก (ตัวละครเก่าอาจเกิน STAT_MAX ได้ · กันค่าเพี้ยน) */
const STAT_STORE_MAX = 1000;

/** แต้มที่ใช้ไปกับค่าพลังชุดนี้ (สูตรราคาเดียวกับการอัพจริง) */
export function presetSpent(st: Stats): number {
  let n = 0;
  for (const k of STAT_KEYS) n += statCostN(STAT_START, Math.max(0, Math.floor(st[k]) - STAT_START));
  return n;
}

/** ตรวจข้อมูลชุดเดียว (ข้อมูลจาก DB ถือว่าไม่น่าเชื่อ) · ผิดรูป = null (ใช้ครั้งหน้าเริ่มจากสำเนาของจริง) */
export function parseSnap(v: unknown): PresetSnap | null {
  if (!v || typeof v !== "object") return null;
  const o = v as { st?: unknown; eq?: unknown };
  if (!o.st || typeof o.st !== "object") return null;
  const st = newStats();
  for (const k of STAT_KEYS) {
    const n = (o.st as Record<string, unknown>)[k];
    if (typeof n !== "number" || !Number.isInteger(n) || n < STAT_START || n > STAT_STORE_MAX) return null;
    st[k] = n;
  }
  const eq: Partial<Record<SlotKey, string>> = {};
  if (o.eq && typeof o.eq === "object") {
    const seen = new Set<string>();
    for (const k of SLOT_KEYS) {
      const id = (o.eq as Record<string, unknown>)[k];
      if (typeof id === "string" && id.length >= 1 && id.length <= 200 && !seen.has(id)) { seen.add(id); eq[k] = id; }   // ชิ้นเดียวกันอยู่ 2 ช่องไม่ได้
    }
  }
  return { st, eq };
}

/** ตรวจทั้งก้อน (QuestLog.gp) · ไม่มี/ผิดรูป = null */
export function parsePresets(v: unknown): PresetState | null {
  if (!v || typeof v !== "object") return null;
  const o = v as { cur?: unknown; s?: unknown };
  const cur = typeof o.cur === "number" && Number.isInteger(o.cur) && o.cur >= 0 && o.cur < PRESET_COUNT ? o.cur : 0;
  const raw = Array.isArray(o.s) ? o.s : [];
  const s: (PresetSnap | null)[] = [];
  for (let i = 0; i < PRESET_COUNT; i++) s.push(parseSnap(raw[i]));
  return { cur, s };
}

/** ภาพถ่ายของจริงตอนนี้ (ค่าพลัง + ชิ้นที่สวมอยู่) */
export function snapOf(st: Stats, items: readonly { id: string; slot: string | null }[]): PresetSnap {
  const eq: Partial<Record<SlotKey, string>> = {};
  for (const i of items) if (i.slot && (SLOT_KEYS as string[]).includes(i.slot)) eq[i.slot as SlotKey] = i.id;
  return { st: { ...st }, eq };
}

/** ค่าพลังที่จะใช้ตอนสลับเข้าชุดนี้: แต้มรวมของตัวละคร = total · ชุดใช้แต้มเกิน total (ข้อมูลเพี้ยน/แต้มลด) = รีเซ็ตชุดเป็น 5 ทุกค่าและคืนแต้มทั้งหมด */
export function presetStatsFor(snap: Stats, total: number): { st: Stats; points: number; reset: boolean } {
  const spent = presetSpent(snap);
  if (spent > total || total < 0) return { st: newStats(), points: Math.max(0, total), reset: true };
  return { st: { ...snap }, points: total - spent, reset: false };
}

/** ข้อความแจ้งเหตุสลับไม่ได้ (server ส่งเป็น notice) */
export const PRESET_TEXT = {
  disabled: "ระบบชุดอุปกรณ์ยังไม่เปิด",
  same: "ใช้ชุดนี้อยู่แล้ว",
  cooldown: "สลับชุดถี่เกินไป รอสักครู่",
  busy: "กำลังทำรายการอื่นอยู่ ลองใหม่อีกครั้ง",
  pk: (sec: number) => `อยู่ในการต่อสู้กับผู้เล่น สลับชุดไม่ได้ (อีก ${sec} วินาที)`,
  duel: "สลับชุดระหว่างดวลไม่ได้",
  trade: "ปิดหน้าต่างเทรดก่อนสลับชุด",
} as const;
