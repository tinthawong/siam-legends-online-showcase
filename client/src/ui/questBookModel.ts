// สมุดเควสต์: ตรรกะล้วน (สถานะ/หมวด/ลำดับ/ข้อความ) ไม่แตะ DOM — ใช้ทั้งหน้าต่างและตัวติดตาม · เทสต์ที่ tools/test_quest_book.ts
import { QUESTS, isComplete, progressOf, questExpReward, NPCS, type QuestDef, type QuestLog } from "../../../shared/quests";
import { ITEMS } from "../../../shared/items";
import { MOBS } from "../../../shared/game";
import { DAILY_BOSS_ID, DAILY_KINDS, counterPhase, counterQuest, dailyBossQuest, dailyKey, dailyKindOf, dailyPhase, isDailyId, mobNameOfDrop } from "../../../shared/dailyQuest";

export type QState = "locked" | "new" | "active" | "ready" | "done";
export type QCat = "main" | "side" | "daily" | "event";
// หมวดที่แสดง (ผู้ใช้สั่งเอา "เควสเสริม" ออก 2026-10-11 · เควสที่ระบุ category: "side" จะไปอยู่เควสหลัก)
export const QUEST_CATS: readonly { k: QCat; n: string }[] = [{ k: "main", n: "เควสหลัก" }, { k: "daily", n: "ประจำวัน" }, { k: "event", n: "กิจกรรม" }];
export const catName = (c: QCat): string => QUEST_CATS.find((x) => x.k === c)?.n ?? "เควสหลัก";
/** หมวดของเควส (ไม่ระบุ = เควสหลัก) */
export const catOf = (q: QuestDef): QCat => (QUEST_CATS.some((c) => c.k === q.category) ? (q.category as QCat) : "main");

type Inv = (item: string) => number;

/** สถานะเควส: done (ส่งแล้ว) · ready (ครบ รอรับรางวัล) · active (กำลังทำ/ต้องไปคุย) · new (รับได้) · locked (เลเวล/เควสก่อนหน้ายังไม่ถึง) */
export function stateOf(q: QuestDef, log: QuestLog, level: number, inv: Inv): QState {
  if (q.id === DAILY_BOSS_ID && log.daily) { const ph = dailyPhase(log.daily); return ph === "done" ? "done" : ph === "ready" ? "ready" : "active"; }
  const dk = dailyKindOf(q.id);
  if (dk) { const c = log.dailies?.[dk]; return !c ? "locked" : counterPhase(c); }
  if (log.done.includes(q.id)) return "done";
  if (q.id in log.active) return q.type !== "talk" && isComplete(q, log, inv) ? "ready" : "active";
  return level >= q.minLevel && q.requires.every((r) => log.done.includes(r)) ? "new" : "locked";
}

const ORDER: Record<QState, number> = { ready: 0, active: 1, new: 2, locked: 3, done: 4 };
export interface BookEntry { q: QuestDef; st: QState }

/** เควสที่แสดงในสมุด: เปิดใช้เท่านั้น · ล็อก = เฉพาะเควสถัดไปที่เควสก่อนหน้าครบแล้ว (ไม่เปิดเผยทั้งสาย) · เรียง พร้อมรับ → กำลังทำ → ใหม่ → ล็อก → เสร็จ */
export function bookEntries(log: QuestLog, level: number, inv: Inv, all: readonly QuestDef[] = Object.values(QUESTS)): BookEntry[] {
  const out: BookEntry[] = [];
  // เควสประจำวัน (สุ่มต่อผู้เล่น · อยู่ใน log.daily): แสดงเฉพาะของวันนี้ — ข้ามวัน (05:00) แล้วของเก่าหายจนกว่า server ออกเควสใหม่
  const today = dailyKey(Date.now());
  if (log.daily && log.daily.day === today) { const dq = dailyBossQuest(log.daily); out.push({ q: dq, st: stateOf(dq, log, level, inv) }); }
  for (const k of DAILY_KINDS) { const c = log.dailies?.[k]; if (c && c.day === today) { const dq = counterQuest(k, c); out.push({ q: dq, st: stateOf(dq, log, level, inv) }); } }
  for (const q of all) {
    if (!q.enabled) continue;
    const st = stateOf(q, log, level, inv);
    if (st === "locked" && !q.requires.every((r) => log.done.includes(r))) continue;
    out.push({ q, st });
  }
  return out.sort((a, b) => ORDER[a.st] - ORDER[b.st] || a.q.minLevel - b.q.minLevel);
}
export const inCat = (es: readonly BookEntry[], cat: QCat): BookEntry[] => es.filter((e) => catOf(e.q) === cat);
/** ป้ายจำนวน "รับรางวัลได้" ต่อหมวด */
export const readyCount = (es: readonly BookEntry[], cat: QCat): number => inCat(es, cat).filter((e) => e.st === "ready").length;

export const objectiveText = (q: QuestDef): string =>
  q.id === "daily_kill" ? "ปราบมอนสเตอร์ที่ไหนก็ได้" : q.id === "daily_skill" ? "ใช้สกิลต่อสู้ใส่มอนสเตอร์" : q.id === "daily_forge" ? "ตีบวกอุปกรณ์ (สำเร็จหรือไม่ก็นับ)" : q.id === "daily_enh" ? "ตีบวกอุปกรณ์ (สำเร็จหรือไม่ก็นับ)" : q.id === "daily_drop" ? `เก็บ ${ITEMS[q.target]?.name ?? q.target} จาก${mobNameOfDrop(q.target, undefined) || "มอน"}` :
  q.type === "talk" ? `คุยกับ ${NPCS[q.target]?.name ?? "NPC"}` : q.type === "kill" ? `ปราบ ${MOBS[q.target]?.name ?? q.target}` : `เก็บ ${ITEMS[q.target]?.name ?? q.target}`;

export interface Prog { cur: number; max: number; pct: number; done: boolean }
export function progOf(q: QuestDef, st: QState, log: QuestLog, inv: Inv): Prog {
  const max = q.type === "talk" ? 1 : q.count;
  if (q.id === DAILY_BOSS_ID) { const cur = st === "done" || st === "ready" ? 1 : 0; return { cur, max: 1, pct: cur * 100, done: cur >= 1 }; }
  const dk = dailyKindOf(q.id);
  if (dk) { const c = log.dailies?.[dk]; const nd = c?.need ?? q.count, cur = st === "done" ? nd : Math.min(nd, c?.got ?? 0); return { cur, max: nd, pct: nd ? Math.round((cur / nd) * 100) : 0, done: cur >= nd }; }
  const cur = st === "done" ? max : st === "ready" ? max : q.type === "talk" ? 0 : st === "active" ? progressOf(q, log, inv) : 0;
  return { cur, max, pct: max ? Math.round(Math.min(1, cur / max) * 100) : 0, done: cur >= max };
}

/** ข้อความอธิบายตามสถานะ: ใหม่/ล็อก = ข้อความเสนอ · กำลังทำ = ข้อความระหว่างทำ · ครบ/เสร็จ = ข้อความจบ */
export function descOf(q: QuestDef, st: QState): string {
  if (st === "done" || st === "ready") return q.text.done || q.text.progress || q.text.offer;
  if (st === "active") return q.text.progress || q.text.offer;
  return q.text.offer;
}

export interface Reward { kind: "exp" | "money" | "gold" | "item"; name: string; amount: string; icon?: string }
export function rewardsOf(q: QuestDef, level: number): Reward[] {
  const f = (n: number) => n.toLocaleString("en-US");
  const out: Reward[] = [];
  const exp = isDailyId(q.id) ? q.reward.exp : questExpReward(q, level);   // เควสประจำวันให้ EXP ตายตัว (ไม่ใช่ +1 เลเวลแบบเควสหลัก)
  if (exp) out.push({ kind: "exp", name: "EXP", amount: f(exp) });
  if (q.reward.money) out.push({ kind: "money", name: "เบี้ย", amount: f(q.reward.money) });
  if (q.reward.gold) out.push({ kind: "gold", name: "ทอง", amount: f(q.reward.gold) });
  for (const r of q.reward.items) { const d = ITEMS[r.item]; if (d) out.push({ kind: "item", name: "ไอเทม", amount: `${d.name} ×${r.count}`, icon: d.icon ? `/sprites/items/${d.icon}-64.png` : d.eqIcon ? `/sprites/items/eq/${d.eqIcon}-96.png` : undefined }); }
  return out;
}

/** เหตุผลที่ยังรับไม่ได้ (ล็อก) */
export function lockText(q: QuestDef, level: number): string {
  if (level < q.minLevel) return `ต้องเลเวล ${q.minLevel} ขึ้นไป`;
  return "ทำเควสก่อนหน้าให้เสร็จก่อน";
}

// ---------- ติดตามเควส (เก็บเฉพาะที่ผู้เล่นเลิกติดตามเอง: เควสที่กำลังทำถูกติดตามอัตโนมัติ) ----------
const KEY = "qb.untracked";
const readSet = (): Set<string> => { try { const a = JSON.parse(localStorage.getItem(KEY) ?? "[]"); return new Set(Array.isArray(a) ? a.filter((x) => typeof x === "string") : []); } catch { return new Set(); } };
const writeSet = (s: Set<string>) => { try { localStorage.setItem(KEY, JSON.stringify([...s])); } catch { /* ไม่มี storage = ข้าม */ } };
export const isTracked = (id: string): boolean => !readSet().has(id);
export function setTracked(id: string, on: boolean): void { const s = readSet(); if (on) s.delete(id); else s.add(id); writeSet(s); }
export const TRACK_MAX = 3;
/** เควสที่ตัวติดตามแสดง: กำลังทำ/พร้อมรับ และไม่ได้เลิกติดตาม · พร้อมรับขึ้นก่อน · ไม่เกิน TRACK_MAX */
export function trackedEntries(es: readonly BookEntry[]): BookEntry[] {
  return es.filter((e) => (e.st === "active" || e.st === "ready") && isTracked(e.q.id)).slice(0, TRACK_MAX);
}
