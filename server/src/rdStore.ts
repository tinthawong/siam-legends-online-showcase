// ที่เก็บระบบดวล 1v1 จัดอันดับ (ตาราง duel_ranked / duel_matches · migrations/0059_duel_ranked.sql · สร้างเองถ้ายังไม่มี)
// ผู้เขียนคนเดียว = ChatHub (คิว/ผลแมตช์รวมศูนย์) จึงอ่าน-แก้-เขียนทั้งแถวได้โดยไม่ชนกัน
import { rdDay, rdNewState, rdRoll, rdSeason, RD_LEADER_N, type RdState } from "../../shared/duelRanked";

export interface RdStmt { bind(...v: unknown[]): RdStmt; run(): Promise<unknown>; all<T = unknown>(): Promise<{ results: T[] }>; first<T = unknown>(): Promise<T | null> }
export interface RdDb { prepare(sql: string): RdStmt; batch?(s: RdStmt[]): Promise<unknown> }
export interface RdRow { uid: string; name: string; cls: string | null; level: number; points: number; tier: number; wins: number; losses: number }
export type RdScope = "all" | "friends" | "class";

let tableOk = false;
async function ensure(db: RdDb): Promise<void> {
  if (tableOk) return;
  await db.prepare("CREATE TABLE IF NOT EXISTS duel_ranked (user_id TEXT PRIMARY KEY, points INTEGER NOT NULL DEFAULT 1000, tier INTEGER NOT NULL DEFAULT 2, season INTEGER NOT NULL DEFAULT 1, data TEXT NOT NULL DEFAULT '{}', updated_at INTEGER NOT NULL DEFAULT 0)").run();
  await db.prepare("CREATE INDEX IF NOT EXISTS idx_duel_ranked_season_points ON duel_ranked (season, points DESC)").run();
  await db.prepare("CREATE TABLE IF NOT EXISTS duel_matches (id TEXT PRIMARY KEY, red TEXT NOT NULL, blue TEXT NOT NULL, map TEXT NOT NULL, ranked INTEGER NOT NULL, winner TEXT, score TEXT NOT NULL, reason TEXT NOT NULL, created_at INTEGER NOT NULL, ended_at INTEGER NOT NULL)").run();
  tableOk = true;
}
const parse = (uid: string, row: { data: string } | null, now: number): RdState => {
  let s: RdState | null = null;
  try { if (row) s = { ...rdNewState(rdSeason(now), rdDay(now)), ...JSON.parse(row.data) } as RdState; } catch { s = null; }
  return rdRoll(s ?? rdNewState(rdSeason(now), rdDay(now)), now);
};

export function createRdStore(db: RdDb) {
  return {
    async load(uid: string, now: number): Promise<RdState> {
      await ensure(db);
      return parse(uid, await db.prepare("SELECT data FROM duel_ranked WHERE user_id = ?").bind(uid).first<{ data: string }>(), now);
    },
    async loadMany(uids: string[], now: number): Promise<Map<string, RdState>> {
      await ensure(db);
      const out = new Map<string, RdState>();
      for (const u of uids) out.set(u, parse(u, await db.prepare("SELECT data FROM duel_ranked WHERE user_id = ?").bind(u).first<{ data: string }>(), now));
      return out;
    },
    save(uid: string, s: RdState, now: number): RdStmt {
      return db.prepare("INSERT INTO duel_ranked (user_id, points, tier, season, data, updated_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6) ON CONFLICT (user_id) DO UPDATE SET points = ?2, tier = ?3, season = ?4, data = ?5, updated_at = ?6")
        .bind(uid, s.points, s.tier, s.season, JSON.stringify(s), now);
    },
    match(m: { id: string; red: string; blue: string; map: string; ranked: boolean; winner: string | null; score: string; reason: string; created: number; ended: number }): RdStmt {
      return db.prepare("INSERT OR IGNORE INTO duel_matches (id, red, blue, map, ranked, winner, score, reason, created_at, ended_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
        .bind(m.id, m.red, m.blue, m.map, m.ranked ? 1 : 0, m.winner, m.score, m.reason, m.created, m.ended);
    },
    async commit(stmts: RdStmt[]): Promise<void> {
      await ensure(db);
      if (db.batch) await db.batch(stmts); else for (const s of stmts) await s.run();
    },
    /** อันดับฤดูกาลนี้ 100 คน · friends = uid ของเพื่อน (รวมตัวเอง) · cls = อาชีพเดียวกัน */
    async top(now: number, scope: RdScope, o: { friends?: string[]; cls?: string | null } = {}): Promise<RdRow[]> {
      await ensure(db);
      const season = rdSeason(now);
      let sql = "SELECT d.user_id AS uid, c.name AS name, c.class AS cls, c.level AS level, d.points AS points, d.tier AS tier, d.data AS data FROM duel_ranked d JOIN characters c ON c.user_id = d.user_id WHERE d.season = ?1";
      const args: unknown[] = [season];
      if (scope === "class") { sql += " AND c.class = ?2"; args.push(o.cls ?? ""); }
      if (scope === "friends") { const f = (o.friends ?? []).slice(0, 500); if (!f.length) return []; sql += ` AND d.user_id IN (${f.map((_, i) => `?${i + 2}`).join(",")})`; args.push(...f); }
      sql += ` ORDER BY d.points DESC, d.updated_at ASC LIMIT ${RD_LEADER_N}`;
      const rows = (await db.prepare(sql).bind(...args).all<{ uid: string; name: string; cls: string | null; level: number; points: number; tier: number; data: string }>()).results;
      return rows.map((r) => { let w = 0, l = 0; try { const d = JSON.parse(r.data) as RdState; w = d.wins; l = d.losses; } catch { /* ข้อมูลเสีย = 0 */ } return { uid: r.uid, name: r.name, cls: r.cls, level: r.level, points: r.points, tier: r.tier, wins: w, losses: l }; });
    },
    /** อันดับของตัวเองทั้งเซิร์ฟ (นับคนที่แต้มมากกว่า) */
    async rankOf(uid: string, points: number, now: number): Promise<number> {
      await ensure(db);
      const r = await db.prepare("SELECT COUNT(*) AS n FROM duel_ranked WHERE season = ? AND points > ?").bind(rdSeason(now), points).first<{ n: number }>();
      return (r?.n ?? 0) + 1;
    },
  };
}
export type RdStore = ReturnType<typeof createRdStore>;
