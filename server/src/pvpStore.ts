// คะแนนดวล PVP ใน D1 (ตาราง pvp_stats · migrations_pending/0032_pvp_stats.sql) · ไม่มีตาราง = อ่านได้ค่าว่าง/เขียนข้าม (ดวลยังเล่นได้)
import { DUEL_RANK_TOP_N, type DuelResult } from "../../shared/pvpConfig";
import type { PvpStore } from "./duel";

export interface PvpStmt { bind(...v: unknown[]): PvpStmt; run(): Promise<unknown>; all<T = unknown>(): Promise<{ results: T[] }>; first<T = unknown>(): Promise<T | null> }
export interface PvpDb { prepare(sql: string): PvpStmt; batch?(s: PvpStmt[]): Promise<unknown> }

const UPSERT = "INSERT INTO pvp_stats (user_id, rating, wins, losses, draws, updated_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6) ON CONFLICT (user_id) DO UPDATE SET rating = ?2, wins = wins + ?3, losses = losses + ?4, draws = draws + ?5, updated_at = ?6";
const inc = (r: DuelResult) => [r === "win" ? 1 : 0, r === "lose" ? 1 : 0, r === "draw" ? 1 : 0] as const;

export function createPvpStore(db: PvpDb): PvpStore & {
  top(n?: number): Promise<{ rank: number; name: string; rating: number; wins: number; losses: number }[]>;
  mine(userId: string): Promise<{ rating: number; wins: number; losses: number } | null>;
} {
  return {
    async rating(userId) {
      try { return (await db.prepare("SELECT rating FROM pvp_stats WHERE user_id = ?").bind(userId).first<{ rating: number }>())?.rating ?? null; } catch { return null; }
    },
    async record(a, b, now) {
      try {
        const sa = db.prepare(UPSERT).bind(a.userId, a.rating, ...inc(a.result), now), sb = db.prepare(UPSERT).bind(b.userId, b.rating, ...inc(b.result), now);
        if (db.batch) await db.batch([sa, sb]); else { await sa.run(); await sb.run(); }   // สองฝั่งใน batch เดียว (คะแนนรวมไม่เพี้ยน)
      } catch { /* ไม่มีตาราง = ข้าม */ }
    },
    async top(n = DUEL_RANK_TOP_N) {
      try {
        const rows = (await db.prepare("SELECT c.name AS name, s.rating AS rating, s.wins AS wins, s.losses AS losses FROM pvp_stats s JOIN characters c ON c.user_id = s.user_id ORDER BY s.rating DESC, s.wins DESC, c.name LIMIT ?").bind(n).all<{ name: string; rating: number; wins: number; losses: number }>()).results;
        return rows.map((r, i) => ({ rank: i + 1, ...r }));
      } catch { return []; }
    },
    async mine(userId) {
      try { return (await db.prepare("SELECT rating, wins, losses FROM pvp_stats WHERE user_id = ?").bind(userId).first<{ rating: number; wins: number; losses: number }>()) ?? null; } catch { return null; }
    },
  };
}
