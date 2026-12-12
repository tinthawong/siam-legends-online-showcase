// ตัวควบคุมสัตว์เลี้ยงระบบเต็มต่อผู้เล่น (MapRoom เรียกผ่านที่นี่ · ไม่มี WebSocket/Durable Object ในไฟล์นี้ จึงเทสต์ด้วย SQLite ในหน่วยความจำได้)
// ความอิ่ม/ตัวนับวันนี้ เปลี่ยนในหน่วยความจำ แล้วบันทึกเป็นระยะ (flush) เพื่อไม่ให้เขียน D1 ถี่ · การเปลี่ยนสำคัญ (ให้อาหาร/ออกมา/ตั้งค่า/ชื่อ) เขียนทันที
import {
  PET_FOODS, PET_HUNGER_MAX, PET_MSG_RATE, PET_NAME_MAX, PET_SLOTS_MAX, petFoodById, petNeed, type PetErrorCode,
} from "../../shared/petSystemConfig";
import { PET_FAVORITE } from "../../shared/petSystemConfig";
import { canPick, decayHunger, isHungry, radiusOf, rarityAllowed } from "../../shared/petSystem";
import { petById } from "../../shared/petConfig";
import type { PetsStateMsg, PetRowView } from "../../shared/protocol";
import { feedPet, grantPet, loadRoster, renamePet, saveProgress, seedFromLegacy, setExpiry, setOut, setPrefs, slotsOf, thaiDay, type PetRow, type Roster } from "./petRoster";
import type { PDb } from "./premiumStore";
import { PET_CARD_MS } from "../../shared/petConfig";

export interface PetLive { hunger: number; day: number; dayItems: number; totalItems: number; dirty: boolean }
export interface PetSession {
  userId: string;
  roster: Roster;
  live: Map<number, PetLive>;
  lastTickAt: number;        // เวลาที่คิดความอิ่มรอบล่าสุด
  restMs: number;            // เศษเวลาที่ยังไม่ครบหน่วยลดความอิ่ม
  msgTimes: number[];        // จำกัดอัตราคำสั่ง
  busy: boolean;
  lastHungryNote: number;    // กันแจ้งเตือนหิวถี่
}

export interface PetSysDeps { db: PDb; isBad(text: string): boolean; cleanName(v: unknown): string | null }

const today = (now: number) => thaiDay(now);

/** โหลดรายการสัตว์ของบัญชี · รายการว่าง = สร้างจากสัตว์ตัวเดียวแบบเดิม (legacy) 1 ตัว · null = ตารางยังไม่พร้อม */
export async function openSession(deps: PetSysDeps, userId: string, legacy: { kind: string | null; name: string | null }, now: number): Promise<PetSession | null> {
  let ro = await loadRoster(deps.db, userId);
  if (!ro) return null;
  if (!ro.pets.length && legacy.kind) { if (await seedFromLegacy(deps.db, userId, legacy.kind, legacy.name, now, now + PET_CARD_MS)) ro = (await loadRoster(deps.db, userId)) ?? ro; }   // สัตว์จากระบบเดิม: อายุ 7 วัน (ไม่มีสัตว์ถาวร · 2026-10-21)
  const live = new Map<number, PetLive>();
  const dnow = today(now);
  for (const p of ro.pets) live.set(p.id, { hunger: p.hunger, day: dnow, dayItems: p.day === dnow ? p.dayItems : 0, totalItems: p.totalItems, dirty: false });
  return { userId, roster: ro, live, lastTickAt: now, restMs: 0, msgTimes: [], busy: false, lastHungryNote: 0 };
}

const expired = (p: PetRow, now: number) => p.expiresAt > 0 && p.expiresAt <= now;
/** ตัวที่ออกมาข้างนอกและยังไม่หมดอายุ */
export const outPet = (s: PetSession, now: number): PetRow | null => s.roster.pets.find((p) => p.out && !expired(p, now)) ?? null;

export function viewOf(s: PetSession, now: number): PetsStateMsg {
  const pets: PetRowView[] = s.roster.pets.map((p) => {
    const lv = s.live.get(p.id);
    return {
      id: p.id, kind: p.kind, name: p.name, hunger: lv?.hunger ?? p.hunger, level: p.level, exp: p.exp, need: petNeed(p.level),
      out: p.out && !expired(p, now), auto: p.auto, range: p.range, mask: p.mask, today: lv?.dayItems ?? 0, total: lv?.totalItems ?? p.totalItems,
      fav: PET_FAVORITE[p.kind] ?? "", expiresAt: p.expiresAt,
    };
  });
  const foods = PET_FOODS.map((f) => ({ id: f.id, count: s.roster.foods[f.id] ?? 0 }));
  return { t: "pets_state", ready: true, pets, foods, slots: slotsOf(s.roster.extraSlots), maxSlots: PET_SLOTS_MAX };
}

/** ความอิ่มของตัวที่ออกมาลดตามเวลา (เรียกใน tick ได้ถี่ ๆ · คิดเมื่อครบหน่วย) · คืน "ข้ามเกณฑ์หิว" เมื่อเพิ่งหิว */
export function tick(s: PetSession, now: number): { becameHungry: boolean; changed: boolean } {
  const dt = Math.max(0, now - s.lastTickAt); s.lastTickAt = now;
  const p = outPet(s, now); if (!p) { s.restMs = 0; return { becameHungry: false, changed: false }; }
  const lv = s.live.get(p.id); if (!lv) return { becameHungry: false, changed: false };
  const d = decayHunger(lv.hunger, s.restMs + dt);
  s.restMs = d.restMs;
  if (d.hunger === lv.hunger) return { becameHungry: false, changed: false };
  const was = isHungry(lv.hunger);
  lv.hunger = d.hunger; lv.dirty = true;
  return { becameHungry: !was && isHungry(lv.hunger), changed: true };
}

/** ตัวที่ออกมาเก็บของได้ตอนนี้ไหม + รัศมี (ช่อง) · ไม่ได้ = null (ปิดเก็บ/หิว/ไม่มีตัวออกมา) */
export function pickRadius(s: PetSession, now: number): number | null {
  const p = outPet(s, now); if (!p) return null;
  const lv = s.live.get(p.id);
  return lv && canPick(p.auto, lv.hunger) ? radiusOf(p.range, p.level) : null;
}
/** ของระดับ q (คุณภาพของอุปกรณ์ · undefined = ไม่มีคุณภาพ) ตัวที่ออกมาอยากเก็บไหม */
export const wantsQuality = (s: PetSession, now: number, q: number | undefined): boolean => { const p = outPet(s, now); return !!p && rarityAllowed(p.mask, q); };
/** เก็บของให้ 1 ชิ้น: นับสถิติวันนี้/ทั้งหมด (บันทึกทีหลังตอน flush) */
export function recordPick(s: PetSession, now: number): void {
  const p = outPet(s, now); const lv = p && s.live.get(p.id); if (!p || !lv) return;
  const d = today(now);
  if (lv.day !== d) { lv.day = d; lv.dayItems = 0; }
  lv.dayItems++; lv.totalItems++; lv.dirty = true;
}

/** บันทึกตัวที่เปลี่ยน (autosave/ออกจากเกม) */
export async function flush(deps: PetSysDeps, s: PetSession): Promise<boolean> {
  const rows = [...s.live.entries()].filter(([, v]) => v.dirty).map(([id, v]) => ({ id, hunger: v.hunger, day: v.day, dayItems: v.dayItems, totalItems: v.totalItems }));
  if (!rows.length) return true;
  const ok = await saveProgress(deps.db, s.userId, rows);
  if (ok) for (const r of rows) { const v = s.live.get(r.id); if (v) v.dirty = false; }
  return ok;
}

export type PetCmd =
  | { t: "pets_call"; id: number; out: boolean }
  | { t: "pets_name"; id: number; name: string }
  | { t: "pets_set"; id: number; auto?: boolean; range?: number; mask?: number }
  | { t: "pets_feed"; id: number; food: string; qty: number };
export type PetCmdOutcome = { ok: true; outChanged: boolean; note?: string } | { ok: false; code: PetErrorCode };

const intOf = (v: unknown): number | null => (typeof v === "number" && Number.isInteger(v) ? v : null);

/** รับคำสั่งจากผู้เล่น: ตรวจทุกอย่างที่นี่ (client ส่งได้แค่ความตั้งใจ) · สำเร็จแล้วอัปเดตแคชของ session ให้ตรงกับ D1 */
export async function handle(deps: PetSysDeps, s: PetSession, cmd: PetCmd, now: number): Promise<PetCmdOutcome> {
  s.msgTimes = s.msgTimes.filter((t) => now - t < 10_000);
  if (s.msgTimes.length >= PET_MSG_RATE) return { ok: false, code: "RATE_LIMITED" };
  s.msgTimes.push(now);
  if (s.busy) return { ok: false, code: "RATE_LIMITED" };
  const id = intOf((cmd as { id: unknown }).id);
  const pet = id === null ? undefined : s.roster.pets.find((p) => p.id === id);
  if (!pet) return { ok: false, code: id === null ? "BAD_REQUEST" : "NOT_FOUND" };
  s.busy = true;
  try {
    const before = outPet(s, now)?.id ?? null;
    await flush(deps, s);   // ความอิ่มสดลง D1 ก่อน (ให้ตัวเลขที่ server อ่านตรงกับที่ผู้เล่นเห็น)
    switch (cmd.t) {
      case "pets_call": {
        if (typeof cmd.out !== "boolean") return { ok: false, code: "BAD_REQUEST" };
        if (cmd.out && expired(pet, now)) return { ok: false, code: "NOT_FOUND" };
        if (!(await setOut(deps.db, s.userId, pet.id, cmd.out, now))) return { ok: false, code: "ERROR" };
        for (const p of s.roster.pets) p.out = cmd.out ? p.id === pet.id : (p.id === pet.id ? false : p.out);
        if (cmd.out) { s.restMs = 0; s.lastTickAt = now; }
        break;
      }
      case "pets_name": {
        const nm = deps.cleanName(cmd.name);
        if (!nm || nm.replace(/\p{M}/gu, "").length > PET_NAME_MAX || deps.isBad(nm)) return { ok: false, code: "BAD_NAME" };
        if (!(await renamePet(deps.db, s.userId, pet.id, nm))) return { ok: false, code: "ERROR" };
        pet.name = nm;
        break;
      }
      case "pets_set": {
        const pf: { auto?: boolean; range?: number; mask?: number } = {};
        if (cmd.auto !== undefined) { if (typeof cmd.auto !== "boolean") return { ok: false, code: "BAD_REQUEST" }; pf.auto = cmd.auto; }
        if (cmd.range !== undefined) { const r = intOf(cmd.range); if (r === null) return { ok: false, code: "BAD_REQUEST" }; pf.range = r; }
        if (cmd.mask !== undefined) { const m = intOf(cmd.mask); if (m === null) return { ok: false, code: "BAD_REQUEST" }; pf.mask = m; }
        const r = await setPrefs(deps.db, s.userId, pet.id, pf);
        if (!r.ok) return r;
        if (pf.auto !== undefined) pet.auto = pf.auto; if (pf.range !== undefined) pet.range = pf.range; if (pf.mask !== undefined) pet.mask = pf.mask;
        break;
      }
      case "pets_feed": {
        const qty = intOf(cmd.qty), food = petFoodById(cmd.food);
        if (qty === null || !food || qty < 1 || qty > 100) return { ok: false, code: "BAD_REQUEST" };
        const lv = s.live.get(pet.id);
        const r = await feedPet(deps.db, s.userId, pet.id, food.id, qty, lv?.hunger);
        if (!r.ok) return r;
        pet.level = r.pet.level; pet.exp = r.pet.exp; pet.hunger = r.pet.hunger;
        if (lv) { lv.hunger = r.pet.hunger; lv.dirty = false; }
        s.roster.foods[food.id] = Math.max(0, (s.roster.foods[food.id] ?? 0) - qty);
        if (!s.roster.foods[food.id]) delete s.roster.foods[food.id];
        const note = r.result.levelUps > 0 ? `สนิทเลเวลอัป! Lv.${r.pet.level}` : `${pet.name || petById(pet.kind)?.name || "สัตว์เลี้ยง"}กินแล้ว ความอิ่ม +${r.result.gain}`;
        return { ok: true, outChanged: false, note };
      }
      default: return { ok: false, code: "BAD_REQUEST" };
    }
    return { ok: true, outChanged: (outPet(s, now)?.id ?? null) !== before || cmd.t === "pets_name" };
  } catch { return { ok: false, code: "ERROR" }; }
  finally { s.busy = false; }
}

/** ได้สัตว์ใหม่จากร้าน (เรียกหลังซื้อสำเร็จ) แล้วโหลดรายการใหม่เข้าแคช */
export async function grant(deps: PetSysDeps, s: PetSession, kind: string, now: number, expiresAt = 0): Promise<PetErrorCode | null> {
  const g = await grantPet(deps.db, s.userId, kind, now, "", expiresAt);
  if (!g.ok) return g.code;
  const ro = await loadRoster(deps.db, s.userId);
  if (ro) { s.roster = ro; for (const p of ro.pets) if (!s.live.has(p.id)) s.live.set(p.id, { hunger: p.hunger, day: today(now), dayItems: 0, totalItems: p.totalItems, dirty: false }); }
  return null;
}

/** บัตรสัตว์เลี้ยง 7 วัน: มีตัวนั้นแล้ว = ต่อ (นับจากวันหมดเดิมถ้ายังไม่หมด · ตัวที่ไม่มีอายุ = นับจากตอนนี้) · ไม่มี = ได้ตัวใหม่ · คืน null = สำเร็จ */
export async function useCard(deps: PetSysDeps, s: PetSession, kind: string, ms: number, now: number): Promise<PetErrorCode | null> {
  const cur = s.roster.pets.find((p) => p.kind === kind);
  if (!cur) return grant(deps, s, kind, now, now + ms);
  const until = Math.max(now, cur.expiresAt) + ms;
  if (!(await setExpiry(deps.db, s.userId, cur.id, until))) return "ERROR";
  cur.expiresAt = until;
  return null;
}

/** ให้มีสัตว์ชนิดนี้อย่างน้อยถึงเวลา until (สัตว์ VIP: หมดอายุพร้อมบัตร) · ไม่มี = ได้ตัวใหม่ · มีแต่หมดก่อน = ขยายถึง until · คืน true = เปลี่ยนรายการ */
export async function ensureUntil(deps: PetSysDeps, s: PetSession, kind: string, until: number, now: number): Promise<boolean> {
  const cur = s.roster.pets.find((p) => p.kind === kind);
  if (!cur) return (await grant(deps, s, kind, now, until)) === null;
  if (cur.expiresAt >= until) return false;
  if (!(await setExpiry(deps.db, s.userId, cur.id, until))) return false;
  cur.expiresAt = until;
  return true;
}

export { PET_HUNGER_MAX };
