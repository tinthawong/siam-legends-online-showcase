// โปรไฟล์ผู้เล่น (อ่านอย่างเดียวจากตาราง characters) + ทางเข้าคำขออันดับ (rank_get / rank_heart ส่งต่อให้ RankEngine ใน rankBoards.ts) · คลาสล้วน ChatHub เอาไปต่อ socket
// ปิดสวิตช์ = ตอบ DISABLED ก่อนแตะ D1 · ผู้ขอคือ userId ของ socket
import { NAME_RE } from "../../../shared/constants";
import { PROFILE_ENABLED, PROFILE_NAME_MAX, PROFILE_RATE, RANKING_ENABLED, RANK_RATE, type ProfileErrorCode } from "../../../shared/profileConfig";
import type { ChatServerMsg, Profile2, ProfileView } from "../../../shared/protocol";
import type { RankEngine } from "./rankBoards";
import { ambientByName } from "../../../shared/ambientBots";

export interface CharRow { id: string; name: string; level: number; exp: number; lat?: number | null; cls: string | null; gender: string; hair: string; eyes: string; equip: string }
export interface ProfileStore {
  byName(name: string): Promise<CharRow | null>;
  byId(id: string): Promise<CharRow | null>;
  /** อันดับ 1..n (level DESC, exp DESC, name) พร้อมชื่อกิลด์ (guildsOn=false = ไม่ join ตารางกิลด์) */
  top(n: number, guildsOn: boolean): Promise<{ name: string; level: number; cls: string | null; guild: string | null }[]>;
  /** อันดับของตัวละครนี้ = 1 + จำนวนคนที่ level สูงกว่า หรือ level เท่ากันแต่ exp มากกว่า */
  rankOf(level: number, exp: number, lat?: number): Promise<number>;
  guildOf(uid: string): Promise<string | null>;
  /** ซ่อนอุปกรณ์จากคนอื่น (ต่อตัวละคร = บัญชี#เวลาสร้างตัว) · ไม่มี = ไม่ซ่อน */
  hideOf?(uid: string): Promise<boolean>;
  setHide?(uid: string, on: boolean): Promise<boolean>;
}
export interface ProfileDeps { /** หัวใจตลอดกาลของ to + วันนี้ from ส่งให้แล้วหรือยัง */ hearts?(to: string, from: string): { n: number; sent: boolean }; now(): number; store: ProfileStore; online(userId: string): boolean; guildsOn?: boolean; /** รายละเอียดโปรไฟล์ใหม่ (ค่าพลัง/อุปกรณ์/สกิล …) · ไม่ส่ง/ล้ม = ไม่มี v2 */ detail?(uid: string, level: number, cls: string | null): Promise<Profile2 | null>; /** ระบบอันดับ 5 แท็บ (ไม่ส่ง = ตอบ DISABLED) */ rank?: RankEngine }
export type ProfileResult = { ok: false; code: ProfileErrorCode } | { ok: true; msg: ChatServerMsg };
const fail = (code: ProfileErrorCode): ProfileResult => ({ ok: false, code });

/** equip (JSON ช่อง → ไอเท็ม) เป็นรายการ id ที่ใส่อยู่ · ข้อมูลเสีย = ว่าง */
export function parseEquip(raw: string): string[] {
  try {
    const v = JSON.parse(raw) as unknown;
    if (!v || typeof v !== "object") return [];
    return Object.values(v as Record<string, unknown>)
      .map((x) => (typeof x === "string" ? x : x && typeof x === "object" && typeof (x as { item?: unknown }).item === "string" ? (x as { item: string }).item : ""))
      .filter((x) => x && x.length <= 64).slice(0, 12);
  } catch { return []; }
}

export class ProfileEngine {
  private rate = new Map<string, number[]>();
  private rankRate = new Map<string, number[]>();
  constructor(private deps: ProfileDeps, private opts: { profile?: boolean; ranking?: boolean } = {}) {}
  private get profileOn() { return this.opts.profile ?? PROFILE_ENABLED; }
  private get rankingOn() { return this.opts.ranking ?? RANKING_ENABLED; }
  isEnabled() { return this.profileOn || this.rankingOn; }

  private limited(uid: string, bucket: "p" | "r" = "p"): boolean {
    const map = bucket === "p" ? this.rate : this.rankRate, cfg = bucket === "p" ? PROFILE_RATE : RANK_RATE;
    const now = this.deps.now(), hist = (map.get(uid) ?? []).filter((t) => now - t < cfg.windowMs);
    if (hist.length >= cfg.max) { map.set(uid, hist); return true; }
    hist.push(now); map.set(uid, hist); return false;
  }
  onDisconnect(uid: string) { this.rate.delete(uid); this.rankRate.delete(uid); }

  async handle(uid: string, m: { t?: unknown; [k: string]: unknown }): Promise<ProfileResult> {
    try {
      if (m.t === "profile_get") {
        if (!this.profileOn) return fail("DISABLED");
        if (typeof m.name !== "string") return fail("BAD_REQUEST");
        const name = m.name.trim();
        if (!name || name.length > PROFILE_NAME_MAX || !NAME_RE.test(name)) return fail("BAD_REQUEST");
        if (this.limited(uid)) return fail("RATE_LIMITED");
        const c = await this.deps.store.byName(name);
        if (!c) {   // ตัวละครประกอบฉาก (shared/ambientBots.ts): โปรไฟล์พื้นฐานแบบผู้เล่นทั่วไป (ไม่มีรายละเอียด/อันดับ) · ชื่อที่ตัวละครจริงใช้เจอแถวจริงก่อนเสมอ
          const b = ambientByName(name);
          if (!b) return fail("NOT_FOUND");
          return { ok: true, msg: { t: "profile_view", profile: { name: b.names.find((n) => n.toLowerCase() === name.toLowerCase()) ?? name, level: b.level, exp: 0, cls: b.cls, gender: b.look.gender, hair: b.look.hair, eyes: b.look.eyes, online: true, guild: null, equip: [], rank: null, me: false } } };
        }
        const guild = this.deps.guildsOn ? await this.deps.store.guildOf(c.id) : null;
        const rank = this.rankingOn ? await this.deps.store.rankOf(c.level, c.exp, c.lat ?? 0) : null;
        const me = c.id === uid;
        const hidden = this.deps.store.hideOf ? await this.deps.store.hideOf(c.id).catch(() => false) : false;
        const profile: ProfileView = { name: c.name, level: c.level, exp: c.exp, cls: c.cls, gender: c.gender, hair: c.hair, eyes: c.eyes, online: this.deps.online(c.id), guild, equip: hidden && !me ? [] : parseEquip(c.equip), rank, me, ...(hidden ? { gearHidden: true } : {}) };
        if (this.deps.detail) { try { const v2 = await this.deps.detail(c.id, c.level, c.cls); if (v2) profile.v2 = v2; } catch { /* ไม่มีรายละเอียด = โปรไฟล์พื้นฐานอย่างเดียว */ } }
        if (hidden && !me && profile.v2) {   // ซ่อนอุปกรณ์ (ผู้ใช้สั่ง 2026-11-06): ตัดชิ้น/ตีบวก/ค่าสุ่ม/โบนัสจากอุปกรณ์ออกที่ server · พลังรบรวมยังแสดง
          profile.v2.equip = profile.v2.equip.map((e) => ({ slot: e.slot, slotName: e.slotName, item: null }));
          profile.v2.stats = { base: profile.v2.stats.base, bonus: profile.v2.stats.bonus.map(() => 0) };
        }
        if (profile.v2 && this.deps.hearts) { const h = this.deps.hearts(c.id, uid); profile.v2.hearts = h.n; profile.v2.hearted = h.sent; }   // หัวใจ (ระบบเดียวกับหน้าอันดับ)
        return { ok: true, msg: { t: "profile_view", profile } };
      }
      if (m.t === "profile_hide") {
        if (!this.profileOn) return fail("DISABLED");
        if (typeof m.on !== "boolean" || !this.deps.store.setHide) return fail("BAD_REQUEST");
        if (this.limited(uid)) return fail("RATE_LIMITED");
        if (!(await this.deps.store.setHide(uid, m.on))) return fail("BUSY");
        return { ok: true, msg: { t: "profile_hide_ok", on: m.on } };
      }
      if (m.t === "rank_get" || m.t === "rank_heart") {
        if (!this.rankingOn || !this.deps.rank) return fail("DISABLED");
        if (this.limited(uid, "r")) return fail("RATE_LIMITED");
        return await this.deps.rank.handle(uid, m);
      }
      return fail("BAD_REQUEST");
    } catch { return fail("BUSY"); }
  }
}

// ---------------- D1 ----------------
export interface PStmt { bind(...v: unknown[]): PStmt; all<T = unknown>(): Promise<{ results: T[] }>; first<T = unknown>(): Promise<T | null>; run?(): Promise<unknown> }
export interface ProfileDb { prepare(sql: string): PStmt }
const COLS = `user_id AS id, name, level, exp, level_at AS lat, "class" AS cls, gender, hair, eyes, equip`;
export function createProfileStore(db: ProfileDb): ProfileStore {
  // ตารางตั้งค่าโปรไฟล์ สร้างเองตอนใช้ครั้งแรก (แบบ guild_left_char · ไม่ต้องรัน migration) · k = บัญชี#เวลาสร้างตัว (สลับ/สร้างตัวใหม่ไม่ติดค่าของตัวเดิม)
  let ready: Promise<void> | null = null;
  const table = () => (ready ??= Promise.resolve(db.prepare("CREATE TABLE IF NOT EXISTS profile_prefs (k TEXT PRIMARY KEY, hide_gear INTEGER NOT NULL DEFAULT 0)").run?.()).then(() => undefined, () => { ready = null; }));
  const KEY = "(SELECT user_id || '#' || created_at FROM characters WHERE user_id = ?)";
  return {
    async hideOf(id) {
      await table();
      try { return ((await db.prepare(`SELECT hide_gear AS h FROM profile_prefs WHERE k = ${KEY}`).bind(id).first<{ h: number }>())?.h ?? 0) === 1; } catch { return false; }
    },
    async setHide(id, on) {
      await table();
      try { await db.prepare(`INSERT INTO profile_prefs (k, hide_gear) SELECT user_id || '#' || created_at, ? FROM characters WHERE user_id = ? ON CONFLICT (k) DO UPDATE SET hide_gear = excluded.hide_gear`).bind(on ? 1 : 0, id).run?.(); return true; } catch { return false; }
    },
    byName: async (name) => (await db.prepare(`SELECT ${COLS} FROM characters WHERE name = ? COLLATE NOCASE`).bind(name).first<CharRow>()) ?? null,
    byId: async (id) => (await db.prepare(`SELECT ${COLS} FROM characters WHERE user_id = ?`).bind(id).first<CharRow>()) ?? null,
    async top(n, guildsOn) {
      const sql = guildsOn
        ? `SELECT c.name AS name, c.level AS level, c."class" AS cls, g.name AS guild FROM characters c LEFT JOIN guild_members m ON m.user_id = c.user_id LEFT JOIN guilds g ON g.id = m.guild_id ORDER BY c.level DESC, c.exp DESC, c.level_at, c.name LIMIT ?`
        : `SELECT name, level, "class" AS cls, NULL AS guild FROM characters ORDER BY level DESC, exp DESC, level_at, name LIMIT ?`;
      return (await db.prepare(sql).bind(n).all<{ name: string; level: number; cls: string | null; guild: string | null }>()).results;
    },
    async rankOf(level, exp, lat = 0) {
      const r = await db.prepare("SELECT COUNT(*) AS n FROM characters WHERE level > ?1 OR (level = ?1 AND (exp > ?2 OR (exp = ?2 AND level_at < ?3)))").bind(level, exp, lat).first<{ n: number }>();
      return (r?.n ?? 0) + 1;
    },
    async guildOf(uid) {
      const r = await db.prepare("SELECT g.name AS name FROM guild_members m JOIN guilds g ON g.id = m.guild_id WHERE m.user_id = ?").bind(uid).first<{ name: string }>();
      return r?.name ?? null;
    },
  };
}
