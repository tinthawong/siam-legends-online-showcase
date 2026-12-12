// ชุดช่วยทดสอบสถานะ/สกิล (ขั้น B2): ห้อง MapRoom จริง + SQLite จริง + ผู้เล่น/มอนจำลอง · ใช้ร่วมโดย test_skill_effects.ts, check_skill_balance.ts, mutation
import { DatabaseSync } from "node:sqlite";
import { readdirSync, readFileSync } from "node:fs";
import { MapRoom } from "../server/src/MapRoom";
import { MOBS, derive, newStats } from "../shared/game";
import { getMap } from "../shared/map";
import { NO_GEAR } from "../shared/equipment";
import { newElemState } from "../server/src/elementEngine";

export type R = Record<string, any>;
export const J = JSON.stringify;
export const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

// ---------- SQLite จริง ----------
function makeDb() {
  const db = new DatabaseSync(":memory:");
  for (const f of readdirSync("migrations").filter((x) => x.endsWith(".sql")).sort()) db.exec(readFileSync(`migrations/${f}`, "utf8"));
  type S = { sql: string; params: unknown[]; bind(...v: unknown[]): S; all<T>(): Promise<{ results: T[] }>; first<T>(): Promise<T | null> };
  const mk = (sql: string, params: unknown[] = []): S => ({
    sql, params, bind: (...v) => mk(sql, v.map((x) => (x === undefined ? null : x))),
    all: async <T,>() => ({ results: db.prepare(sql).all(...(params as never[])) as T[] }),
    first: async <T,>() => ((db.prepare(sql).get(...(params as never[])) as T | undefined) ?? null),
  });
  return { prepare: (sql: string) => mk(sql), batch: async (stmts: S[]) => { for (const s of stmts) db.prepare(s.sql).run(...(s.params as never[])); } };
}

// ---------- ห้อง/ผู้เล่น/มอนจำลอง ----------
export function makeRoom(): R {
  const hub = new Proxy({}, { get: () => async () => {} });
  const env = { DB: makeDb(), CHAT_HUB: { idFromName: () => "w", get: () => hub } };
  const room = new MapRoom({ getWebSockets: () => [] } as never, env as never) as unknown as R;
  room.map = getMap("ban-pak-ao");
  room.spawnMobs(); room.mobs.clear();
  room.nextSaveAt = Infinity;
  return room;
}
/** จุดโล่ง: ทุกช่องในกรอบ ±3 เดินได้ */
export function openSpot(room: R): { x: number; y: number } {
  const m = room.map;
  for (let y = 4; y < m.H - 4; y++) for (let x = 4; x < m.W - 4; x++) {
    let good = true;
    for (let dy = -3; dy <= 3 && good; dy++) for (let dx = -3; dx <= 3; dx++) if (!m.isWalkable(x + dx, y + dy)) { good = false; break; }
    if (good) return { x, y };
  }
  throw new Error("ไม่พบพื้นที่โล่งในแมพทดสอบ");
}
export interface PO { x: number; y: number; level?: number; cls?: string | null; levels?: Record<string, number>; party?: string[]; uid?: string; hp?: number }
export function addPlayer(room: R, id: string, o: PO) {
  const level = o.level ?? 30, st = newStats(), der = derive(level, st, NO_GEAR), log: R[] = [];
  const ws = { send: (s: string) => log.push(JSON.parse(s)), deserializeAttachment: () => ({ id }), close: () => {} };
  const p: R = {
    id, kind: "player", name: id, userId: o.uid ?? `u-${id}`, x: o.x, y: o.y, hp: o.hp ?? der.maxHp, maxHp: der.maxHp, sp: der.maxSp, maxSp: der.maxSp,
    moveMs: 150, path: [], nextStepAt: 0, ws, level, exp: 0, target: null, auto: false, nextAttackAt: 0, chaseKey: null, pickup: null, talk: null, skill: null,
    dash: null, dashEndAt: 0, dashReadyAt: 0, skillReady: {}, dead: false, money: 0, st: { ...st }, points: 0, der, potionAt: 0, nextPotionAt: 0, inv: new Map(),
    items: [], gearV: 1, gearRemoved: new Set(), coat: null, weaponEl: null, quests: { active: {}, done: [] }, saved: { x: 1 }, equip: {}, gear: NO_GEAR, mapId: "ban-pak-ao",
    cls: o.cls ?? null, fx: [], autoSkip: new Set(), pickAt: 0, nextHpRegenAt: 0, nextSpRegenAt: 0,
    skl: o.levels ? { levels: { ...o.levels }, spent: 0, busy: null, done: new Map(), times: [] } : undefined,
    party: o.party ? { members: o.party, rev: 1 } : null,
  };
  room.players.set(id, p);
  return { p, log, send: async (msg: unknown) => { await room.webSocketMessage(ws, J(msg)); await sleep(2); } };
}
let mseq = 0;
export function addMob(room: R, x: number, y: number, o: { type?: string; hp?: number } = {}): R {
  const type = o.type ?? "mud_crab", def = MOBS[type], id = `tm${++mseq}`, hp = o.hp ?? 1_000_000;
  const m: R = { id, kind: "mob", type, name: def.name, x, y, hp, maxHp: hp, moveMs: def.moveMs, path: [], nextStepAt: 0, alive: true, respawnAt: 0, nextWanderAt: 1e15, aggro: null, aggroFrom: null, nextAttackAt: 0, chaseKey: null, elem: newElemState(), auraRefreshed: new Set() };
  room.mobs.set(id, m);
  return m;
}
/** ตั้งค่าโจมตีคงที่ (ATK/MATK 1000) + ทอยเต๋าคงที่ → ดาเมจกายภาพ/เวท = 10 × % ของสกิลพอดี (มอนไม่มี DEF) */
export function fixed(p: R) { p.der = { ...p.der, atk: 1000, ratk: 1000, matkMin: 1000, matkMax: 1000, hit: 999, crit: 0 }; }
export const withRandom = async <T,>(fn: () => T | Promise<T>): Promise<T> => { const r = Math.random; Math.random = () => 0.5; try { return await fn(); } finally { Math.random = r; } };
export const dmgTo = (log: R[], from: number, dst: string) => log.slice(from).filter((x) => x.t === "hit" && x.dst === dst && !x.miss).map((x) => x.dmg as number);
