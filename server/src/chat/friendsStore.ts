// การเข้าถึง D1 ของระบบเพื่อน (ตาราง friendships · migrations/0019_friends.sql) — ทุกคำสั่งแก้/ลบมี WHERE เสมอ
// ใช้อินเทอร์เฟซแคบ (FriendsDb) ที่ D1Database จริงและตัวจำลองในเทสต์ (node:sqlite) ทำตามได้ทั้งคู่
import type { FriendStore, PairRow, UserRow, ListRow } from "./friends";

export interface FriendsStmt {
  bind(...v: unknown[]): FriendsStmt;
  run(): Promise<{ meta?: { changes?: number } }>;
  all<T = unknown>(): Promise<{ results: T[] }>;
  first<T = unknown>(): Promise<T | null>;
}
export interface FriendsDb { prepare(sql: string): FriendsStmt; }

const changes = (r: { meta?: { changes?: number } }) => r.meta?.changes ?? 0;
/** คู่ที่ normalize แล้ว (a < b) */
export const pairKey = (x: string, y: string): [string, string] => (x < y ? [x, y] : [y, x]);

export function createFriendStore(db: FriendsDb): FriendStore {
  return {
    async userByName(name): Promise<UserRow | null> {
      return (await db.prepare("SELECT user_id AS id, name, level FROM characters WHERE name = ? COLLATE NOCASE").bind(name).first<UserRow>()) ?? null;
    },
    async pair(x, y): Promise<PairRow | null> {
      const [a, b] = pairKey(x, y);
      const r = await db.prepare("SELECT status, requester, created_at AS createdAt FROM friendships WHERE a_id = ? AND b_id = ?").bind(a, b).first<PairRow>();
      return r ?? null;
    },
    async insertPending(x, y, requester, now) {
      const [a, b] = pairKey(x, y);
      return changes(await db.prepare("INSERT INTO friendships (a_id, b_id, requester, status, created_at) VALUES (?, ?, ?, 'pending', ?) ON CONFLICT (a_id, b_id) DO NOTHING").bind(a, b, requester, now).run()) === 1;
    },
    async accept(x, y, requester, now) {
      const [a, b] = pairKey(x, y);
      return changes(await db.prepare("UPDATE friendships SET status = 'accepted', accepted_at = ? WHERE a_id = ? AND b_id = ? AND status = 'pending' AND requester = ?").bind(now, a, b, requester).run()) === 1;
    },
    async declinePending(x, y, requester) {
      const [a, b] = pairKey(x, y);
      return changes(await db.prepare("DELETE FROM friendships WHERE a_id = ? AND b_id = ? AND status = 'pending' AND requester = ?").bind(a, b, requester).run()) === 1;
    },
    async remove(x, y) {
      const [a, b] = pairKey(x, y);
      return changes(await db.prepare("DELETE FROM friendships WHERE a_id = ? AND b_id = ?").bind(a, b).run()) === 1;
    },
    async removeExpiredPair(x, y, cutoff) {
      const [a, b] = pairKey(x, y);
      await db.prepare("DELETE FROM friendships WHERE a_id = ? AND b_id = ? AND status = 'pending' AND created_at < ?").bind(a, b, cutoff).run();
    },
    async countAccepted(uid) {
      return (await db.prepare("SELECT COUNT(*) AS c FROM friendships WHERE status = 'accepted' AND (a_id = ? OR b_id = ?)").bind(uid, uid).first<{ c: number }>())?.c ?? 0;
    },
    async countOutgoing(uid) {
      return (await db.prepare("SELECT COUNT(*) AS c FROM friendships WHERE status = 'pending' AND requester = ?").bind(uid).first<{ c: number }>())?.c ?? 0;
    },
    async purgeStale(uid, cutoff) {
      // คำขอค้างเกิน TTL ของคนนี้ + แถวกำพร้า (อีกฝั่งไม่มีตัวละครแล้ว) — ล้างตอนอ่าน ไม่มี cron
      await db.prepare("DELETE FROM friendships WHERE (a_id = ? OR b_id = ?) AND status = 'pending' AND created_at < ?").bind(uid, uid, cutoff).run();
      await db.prepare("DELETE FROM friendships WHERE (a_id = ? OR b_id = ?) AND (a_id NOT IN (SELECT user_id FROM characters) OR b_id NOT IN (SELECT user_id FROM characters))").bind(uid, uid).run();
    },
    async list(uid): Promise<ListRow[]> {
      const r = await db.prepare(
        "SELECT c.user_id AS other, c.name AS name, c.level AS level, f.status AS status, f.requester AS requester, f.created_at AS createdAt, " +
        "f.accepted_at AS acceptedAt, c.updated_at AS seen, c.\"class\" AS cls " +
        "FROM friendships f JOIN characters c ON c.user_id = CASE WHEN f.a_id = ? THEN f.b_id ELSE f.a_id END " +
        "WHERE f.a_id = ? OR f.b_id = ?",
      ).bind(uid, uid, uid).all<ListRow>();
      return r.results;
    },
  };
}
