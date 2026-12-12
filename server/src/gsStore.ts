// ที่เก็บศึกชิงเมือง (migrations/0060_guild_siege.sql · สร้างตารางเองถ้ายังไม่มี เหมือน rdStore)
// ผู้เขียนคนเดียว = ChatHub (GsHub) จึงอ่าน-แก้-เขียนทั้งแถวได้ · อ่านตารางกิลด์/ตัวละคร (ไม่แก้ ยกเว้นแต้มกิลด์จากภาษี)
import type { GsBracket, GsSide } from "../../shared/guildSiege";
import { MAIL_TTL_MS, type MailItem } from "../../shared/mailConfig";
import { ITEMS } from "../../shared/items";

export interface GsStmt { bind(...v: unknown[]): GsStmt; run(): Promise<unknown>; all<T = unknown>(): Promise<{ results: T[] }>; first<T = unknown>(): Promise<T | null> }
export interface GsDb { prepare(sql: string): GsStmt; batch(s: GsStmt[]): Promise<unknown> }

/** ฝั่งหนึ่งของแมตช์ (uid = บัญชี · ck = ตัวละครที่ลงชื่อ "uid#created_at") */
export interface GsTeam { gid: string | null; name: string; main: string[]; subs: string[] }
/** แมตช์ที่สร้างแล้ว (เก็บใน gs_week.data.live ให้ ChatHub รีสตาร์ตแล้วยังรับผลได้) */
export interface GsMatchRec {
  inst: string; matchId: string; mode: "qual" | "siege"; week: number; startAt: number; created: number;
  red: GsTeam; blue: GsTeam; guards: boolean; ck: Record<string, string>;
  roomAt?: number;   // เวลาสร้างห้องสนามครั้งแรก (จากสัญญาณชีพแรก) · ผลจากห้องที่สร้างทีหลังเกิน 5 วิ = สนามถูกสร้างใหม่
  done?: boolean; winner?: GsSide; reason?: string; coins?: Record<string, number>; mvp?: string | null; endedAt?: number;
}
/** ศึกวันอาทิตย์ของสัปดาห์ (none = ไม่มีผู้ชนะรอบคัดเลือก ไม่มีศึก) */
export interface GsSiegeRec { red: string | null; blue: string | null; redName: string; blueName: string; guards: boolean; none?: boolean; inst?: string; winner?: GsSide; reason?: string }
export interface GsWeekState { bracket: GsBracket | null; round: number; siege: GsSiegeRec | null; live: GsMatchRec[] }
export const gsNewWeek = (): GsWeekState => ({ bracket: null, round: 0, siege: null, live: [] });

export interface GsCity { gid: string; name: string; since: number }
export interface GsRegRow { week: number; gid: string; name: string; main: string[]; subs: string[]; avg: number; by: string; at: number }
/** สถานะผู้เล่นต่อตัวละคร (เหรียญ/ฉายา) */
export interface GsPState { coins: number; week: number; earned: number; conqueror: boolean; kunsuek: boolean }
export const gsNewPState = (): GsPState => ({ coins: 0, week: 0, earned: 0, conqueror: false, kunsuek: false });
/** สถานะต่อบัญชี (โควตาร้านรายสัปดาห์/ของครั้งเดียว/กล่องคลังเมืองรายวัน · สลับตัวละครแล้วไม่ได้เพิ่ม) */
export interface GsAState { shopWeek: number; shop: Record<string, number>; once: string[]; chestDay: number }
export const gsNewAState = (): GsAState => ({ shopWeek: 0, shop: {}, once: [], chestDay: -1 });
export interface GsMember { uid: string; name: string; level: number; cls: string | null; role: "leader" | "officer" | "member"; joinedAt: number; ck: string }

const arr = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
const jarr = (raw: string): string[] => { try { return arr(JSON.parse(raw)); } catch { return []; } };
const parseJ = <T>(raw: string | null | undefined, def: T): T => { if (!raw) return def; try { return { ...def, ...(JSON.parse(raw) as object) } as T; } catch { return def; } };
const parseP = (raw: string | null | undefined): GsPState => {
  const s = parseJ<GsPState>(raw, gsNewPState());
  const n = (v: unknown, d = 0) => (Number.isFinite(Number(v)) ? Math.floor(Number(v)) : d);
  return { coins: Math.max(0, n(s.coins)), week: n(s.week), earned: Math.max(0, n(s.earned)), conqueror: s.conqueror === true, kunsuek: s.kunsuek === true };
};
const parseA = (raw: string | null | undefined): GsAState => {
  const s = parseJ<GsAState>(raw, gsNewAState());
  const n = (v: unknown, d = 0) => (Number.isFinite(Number(v)) ? Math.floor(Number(v)) : d);
  return { shopWeek: n(s.shopWeek), shop: s.shop && typeof s.shop === "object" ? s.shop : {}, once: arr(s.once), chestDay: n(s.chestDay, -1) };
};

const DDL = [
  "CREATE TABLE IF NOT EXISTS gs_reg (week INTEGER NOT NULL, guild_id TEXT NOT NULL, name TEXT NOT NULL, main TEXT NOT NULL, subs TEXT NOT NULL, avg REAL NOT NULL DEFAULT 0, by_uid TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (week, guild_id))",
  "CREATE TABLE IF NOT EXISTS gs_lock (week INTEGER NOT NULL, user_id TEXT NOT NULL, guild_id TEXT NOT NULL, ck TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (week, user_id))",
  "CREATE TABLE IF NOT EXISTS gs_week (week INTEGER PRIMARY KEY, data TEXT NOT NULL, updated_at INTEGER NOT NULL)",
  "CREATE TABLE IF NOT EXISTS gs_city (k TEXT PRIMARY KEY, guild_id TEXT, name TEXT, since INTEGER NOT NULL DEFAULT 0, updated_at INTEGER NOT NULL)",
  "CREATE TABLE IF NOT EXISTS gs_owner_log (week INTEGER PRIMARY KEY, guild_id TEXT, name TEXT, prev_id TEXT, reason TEXT NOT NULL, at INTEGER NOT NULL)",
  "CREATE TABLE IF NOT EXISTS gs_player (ck TEXT PRIMARY KEY, user_id TEXT NOT NULL, coins INTEGER NOT NULL DEFAULT 0, data TEXT NOT NULL DEFAULT '{}', updated_at INTEGER NOT NULL)",
  "CREATE INDEX IF NOT EXISTS idx_gs_player_user ON gs_player (user_id)",
  "CREATE TABLE IF NOT EXISTS gs_matches (inst TEXT PRIMARY KEY, match_id TEXT NOT NULL, week INTEGER NOT NULL, mode TEXT NOT NULL, red TEXT, blue TEXT, winner TEXT NOT NULL, reason TEXT NOT NULL, data TEXT NOT NULL, created_at INTEGER NOT NULL, ended_at INTEGER NOT NULL)",
  "CREATE TABLE IF NOT EXISTS gs_account (user_id TEXT PRIMARY KEY, data TEXT NOT NULL DEFAULT '{}', updated_at INTEGER NOT NULL)",
  "CREATE TABLE IF NOT EXISTS gs_bless (guild_id TEXT PRIMARY KEY, until INTEGER NOT NULL)",
];

export function createGsStore(db: GsDb) {
  let ok = false;
  const ensure = async () => { if (ok) return; for (const s of DDL) await db.prepare(s).run(); ok = true; };
  const first = async <T>(sql: string, ...v: unknown[]) => { await ensure(); return db.prepare(sql).bind(...v).first<T>(); };
  const all = async <T>(sql: string, ...v: unknown[]) => { await ensure(); return (await db.prepare(sql).bind(...v).all<T>()).results; };
  const memSql = "SELECT m.user_id AS uid, c.name AS name, c.level AS level, c.class AS cls, m.role AS role, m.joined_at AS joinedAt, c.created_at AS created FROM guild_members m JOIN characters c ON c.user_id = m.user_id";
  type MemRow = { uid: string; name: string; level: number; cls: string | null; role: GsMember["role"]; joinedAt: number; created: number };
  const toMem = (r: MemRow): GsMember => ({ uid: r.uid, name: r.name, level: Number(r.level) | 0, cls: r.cls ?? null, role: r.role, joinedAt: Number(r.joinedAt) || 0, ck: `${r.uid}#${Number(r.created) || 0}` });
  return {
    ensure,
    // ---------- กิลด์/ตัวละคร (อ่านอย่างเดียว) ----------
    async guildOf(uid: string): Promise<(GsMember & { gid: string; gname: string }) | null> {
      const r = await first<MemRow & { gid: string; gname: string }>(`${memSql.replace("FROM guild_members m", ", m.guild_id AS gid, g.name AS gname FROM guild_members m")} JOIN guilds g ON g.id = m.guild_id WHERE m.user_id = ?`, uid);
      return r ? { ...toMem(r), gid: r.gid, gname: r.gname } : null;
    },
    async members(gid: string): Promise<GsMember[]> { return (await all<MemRow>(`${memSql} WHERE m.guild_id = ? ORDER BY m.joined_at`, gid)).map(toMem); },
    async guildName(gid: string): Promise<string | null> { return (await first<{ name: string }>("SELECT name FROM guilds WHERE id = ?", gid))?.name ?? null; },
    async leaderName(gid: string): Promise<string> {
      return (await first<{ name: string }>("SELECT c.name AS name FROM guild_members m JOIN characters c ON c.user_id = m.user_id WHERE m.guild_id = ? AND m.role = 'leader'", gid))?.name ?? "";
    },
    async charKey(uid: string): Promise<string | null> { const r = await first<{ c: number }>("SELECT created_at AS c FROM characters WHERE user_id = ?", uid); return r ? `${uid}#${Number(r.c) || 0}` : null; },
    addGuildPoints(gid: string, pts: number): GsStmt { return db.prepare("UPDATE guilds SET points = points + ? WHERE id = ?").bind(pts, gid); },
    // ---------- เจ้าเมือง ----------
    async city(): Promise<GsCity | null> { const r = await first<{ gid: string | null; name: string | null; since: number }>("SELECT guild_id AS gid, name, since FROM gs_city WHERE k = 'main'"); return r?.gid ? { gid: r.gid, name: r.name ?? "", since: Number(r.since) || 0 } : null; },
    saveCity(c: GsCity | null, now: number): GsStmt {
      return db.prepare("INSERT INTO gs_city (k, guild_id, name, since, updated_at) VALUES ('main', ?1, ?2, ?3, ?4) ON CONFLICT (k) DO UPDATE SET guild_id = ?1, name = ?2, since = ?3, updated_at = ?4").bind(c?.gid ?? null, c?.name ?? null, c?.since ?? 0, now);
    },
    ownerLog(week: number, c: GsCity | null, prev: string | null, reason: string, now: number): GsStmt {
      return db.prepare("INSERT OR REPLACE INTO gs_owner_log (week, guild_id, name, prev_id, reason, at) VALUES (?, ?, ?, ?, ?, ?)").bind(week, c?.gid ?? null, c?.name ?? null, prev, reason, now);
    },
    // ---------- สัปดาห์ ----------
    async week(week: number): Promise<GsWeekState> {
      const r = await first<{ data: string }>("SELECT data FROM gs_week WHERE week = ?", week);
      const s = parseJ<GsWeekState>(r?.data, gsNewWeek());
      return { bracket: s.bracket ?? null, round: Number(s.round) | 0, siege: s.siege ?? null, live: Array.isArray(s.live) ? s.live : [] };
    },
    saveWeek(week: number, s: GsWeekState, now: number): GsStmt {
      return db.prepare("INSERT INTO gs_week (week, data, updated_at) VALUES (?1, ?2, ?3) ON CONFLICT (week) DO UPDATE SET data = ?2, updated_at = ?3").bind(week, JSON.stringify(s), now);
    },
    // ---------- ลงชื่อ ----------
    async regs(week: number): Promise<GsRegRow[]> {
      return (await all<{ week: number; guild_id: string; name: string; main: string; subs: string; avg: number; by_uid: string; at: number }>("SELECT * FROM gs_reg WHERE week = ? ORDER BY at", week))
        .map((r) => ({ week: r.week, gid: r.guild_id, name: r.name, main: jarr(r.main), subs: jarr(r.subs), avg: Number(r.avg) || 0, by: r.by_uid, at: Number(r.at) || 0 }));
    },
    saveReg(r: GsRegRow): GsStmt {
      return db.prepare("INSERT INTO gs_reg (week, guild_id, name, main, subs, avg, by_uid, at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8) ON CONFLICT (week, guild_id) DO UPDATE SET name = ?3, main = ?4, subs = ?5, avg = ?6, by_uid = ?7, at = ?8")
        .bind(r.week, r.gid, r.name, JSON.stringify(r.main), JSON.stringify(r.subs), r.avg, r.by, r.at);
    },
    delReg(week: number, gid: string): GsStmt { return db.prepare("DELETE FROM gs_reg WHERE week = ? AND guild_id = ?").bind(week, gid); },
    /** ล็อกผู้เล่นกับกิลด์+ตัวละครในสัปดาห์นี้ (ลงได้กิลด์เดียว ตัวละครเดียวต่อบัญชี) */
    async locks(week: number, uids: string[]): Promise<Map<string, { gid: string; ck: string }>> {
      const out = new Map<string, { gid: string; ck: string }>();
      for (let i = 0; i < uids.length; i += 50) {
        const part = uids.slice(i, i + 50);
        if (!part.length) continue;
        for (const r of await all<{ user_id: string; guild_id: string; ck: string }>(`SELECT user_id, guild_id, ck FROM gs_lock WHERE week = ? AND user_id IN (${part.map(() => "?").join(",")})`, week, ...part)) out.set(r.user_id, { gid: r.guild_id, ck: r.ck });
      }
      return out;
    },
    lock(week: number, uid: string, gid: string, ck: string, now: number): GsStmt { return db.prepare("INSERT OR IGNORE INTO gs_lock (week, user_id, guild_id, ck, at) VALUES (?, ?, ?, ?, ?)").bind(week, uid, gid, ck, now); },
    // ---------- ผู้เล่น ----------
    async player(ck: string): Promise<GsPState> { return parseP((await first<{ data: string }>("SELECT data FROM gs_player WHERE ck = ?", ck))?.data); },
    savePlayer(ck: string, s: GsPState, now: number): GsStmt {
      return db.prepare("INSERT INTO gs_player (ck, user_id, coins, data, updated_at) VALUES (?1, ?2, ?3, ?4, ?5) ON CONFLICT (ck) DO UPDATE SET coins = ?3, data = ?4, updated_at = ?5").bind(ck, ck.split("#")[0], s.coins, JSON.stringify(s), now);
    },
    async account(uid: string): Promise<GsAState> { return parseA((await first<{ data: string }>("SELECT data FROM gs_account WHERE user_id = ?", uid))?.data); },
    saveAccount(uid: string, a: GsAState, now: number): GsStmt {
      return db.prepare("INSERT INTO gs_account (user_id, data, updated_at) VALUES (?1, ?2, ?3) ON CONFLICT (user_id) DO UPDATE SET data = ?2, updated_at = ?3").bind(uid, JSON.stringify(a), now);
    },
    matchLog(m: GsMatchRec, now: number): GsStmt {
      return db.prepare("INSERT OR IGNORE INTO gs_matches (inst, match_id, week, mode, red, blue, winner, reason, data, created_at, ended_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
        .bind(m.inst, m.matchId, m.week, m.mode, m.red.gid, m.blue.gid, m.winner ?? "", m.reason ?? "", JSON.stringify({ red: m.red, blue: m.blue, coins: m.coins ?? {}, mvp: m.mvp ?? null, guards: m.guards }), m.created, now);
    },
    // ---------- สาส์นอวยพรกิลด์ ----------
    async blessOf(gid: string): Promise<number> { return Number((await first<{ until: number }>("SELECT until FROM gs_bless WHERE guild_id = ?", gid))?.until) || 0; },
    setBless(gid: string, until: number): GsStmt { return db.prepare("INSERT INTO gs_bless (guild_id, until) VALUES (?1, ?2) ON CONFLICT (guild_id) DO UPDATE SET until = ?2").bind(gid, until); },
    // ---------- อื่น ๆ ----------
    async commit(stmts: GsStmt[]): Promise<void> { await ensure(); if (stmts.length) await db.batch(stmts); },
    /** คำสั่งใส่จดหมาย (คอลัมน์เดียวกับ mailStore.sendMail) ไว้รวมใน batch เดียวกับการหักเหรียญ/บันทึกโควตา:
     *  สำเร็จทั้งคู่หรือไม่เกิดทั้งคู่ (sendMail คืน null ได้แม้ใส่จดหมายแล้ว ถ้าขั้นนับ/ลบฉบับเก่าล้ม = คืนเหรียญซ้ำ/ส่งซ้ำ) */
    mail(uid: string, m: { title: string; body: string; money?: number; items?: MailItem[] }, now: number): GsStmt {
      const items = (m.items ?? []).filter((i) => ITEMS[i.item] && i.qty > 0);
      return db.prepare("INSERT INTO mail (user_id, tab, title, body, sender, sign, money, items, created_at, expires_at) VALUES (?, 'rw', ?, ?, 'ศึกชิงเมือง', NULL, ?, ?, ?, ?)")
        .bind(uid, m.title.slice(0, 80), m.body.slice(0, 4000), Math.max(0, Math.floor(m.money ?? 0)), items.length ? JSON.stringify(items) : null, now, now + MAIL_TTL_MS);
    },
  };
}
export type GsStore = ReturnType<typeof createGsStore>;
