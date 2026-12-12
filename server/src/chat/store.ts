// การเข้าถึง D1 ของระบบแชท (ตาราง migrations/0014_chat.sql) — ทุกคำสั่งแก้ข้อมูลมี WHERE เสมอ · ไม่เก็บข้อความแชททั่วไป
import { RETENTION_DAYS, WHISPER_DEFAULT, type WhisperFrom } from "../../../shared/chatConfig";
import type { ReportRecord } from "./engine";

export interface AccountChatState { blocks: string[]; whisperFrom: WhisperFrom; mute: { until: number; reason: string } | null; }

export async function loadAccount(db: D1Database, uid: string, now: number): Promise<AccountChatState> {
  const [b, s, m] = await db.batch([
    db.prepare("SELECT blocked_account_id AS id FROM chat_blocks WHERE account_id = ?").bind(uid),
    db.prepare("SELECT whisper_from AS w FROM chat_settings WHERE account_id = ?").bind(uid),
    db.prepare("SELECT until_ts AS until, reason FROM chat_sanctions WHERE account_id = ? AND until_ts > ? ORDER BY until_ts DESC LIMIT 1").bind(uid, now),
  ]);
  const w = (s.results[0] as { w?: string } | undefined)?.w;
  const mute = m.results[0] as { until: number; reason: string } | undefined;
  return {
    blocks: (b.results as { id: string }[]).map((r) => r.id),
    whisperFrom: w === "friends" || w === "off" || w === "all" ? w : WHISPER_DEFAULT,
    mute: mute ?? null,
  };
}

export const insertBlock = (db: D1Database, uid: string, target: string, now: number) =>
  db.prepare("INSERT OR IGNORE INTO chat_blocks (account_id, blocked_account_id, created_at) VALUES (?, ?, ?)").bind(uid, target, now).run();
export const deleteBlock = (db: D1Database, uid: string, target: string) =>
  db.prepare("DELETE FROM chat_blocks WHERE account_id = ? AND blocked_account_id = ?").bind(uid, target).run();
export const saveWhisper = (db: D1Database, uid: string, mode: WhisperFrom) =>
  db.prepare("INSERT INTO chat_settings (account_id, whisper_from) VALUES (?, ?) ON CONFLICT(account_id) DO UPDATE SET whisper_from = excluded.whisper_from WHERE account_id = excluded.account_id").bind(uid, mode).run();

/** ชื่อตัวละครของบัญชี (แสดงในรายการบล็อก) */
export async function namesOf(db: D1Database, ids: string[]): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  for (let i = 0; i < ids.length; i += 50) {
    const part = ids.slice(i, i + 50);
    const r = await db.prepare(`SELECT user_id AS id, name FROM characters WHERE user_id IN (${part.map(() => "?").join(",")})`).bind(...part).all<{ id: string; name: string }>();
    for (const row of r.results) out.set(row.id, row.name);
  }
  return out;
}
export const userIdByName = async (db: D1Database, name: string) =>
  (await db.prepare("SELECT user_id AS id FROM characters WHERE name = ? COLLATE NOCASE").bind(name).first<{ id: string }>())?.id ?? null;

export const insertReport = (db: D1Database, r: ReportRecord, now: number) =>
  db.prepare("INSERT INTO chat_reports (reporter_account, reported_account, channel, reason, context_json, created_at, status) VALUES (?, ?, ?, ?, ?, ?, 'open')")
    .bind(r.reporter, r.reported, r.channel, r.reason, JSON.stringify(r.context), now).run();

export const insertSanction = (db: D1Database, uid: string, until: number, reason: string, by: string, now: number) =>
  db.prepare("INSERT INTO chat_sanctions (account_id, until_ts, reason, issued_by, created_at) VALUES (?, ?, ?, ?, ?)").bind(uid, until, reason, by, now).run();
/** ยกเลิกการจำกัด: ทำให้ที่ยังไม่หมดอายุสิ้นสุดตอนนี้ (เก็บแถวไว้เป็นประวัติ) */
export const endSanctions = (db: D1Database, uid: string, now: number) =>
  db.prepare("UPDATE chat_sanctions SET until_ts = ? WHERE account_id = ? AND until_ts > ?").bind(now, uid, now).run();

/** ลบรายงาน/บันทึกลงโทษที่เก่ากว่า RETENTION_DAYS (มี WHERE) */
export async function purgeOld(db: D1Database, now: number) {
  const cutoff = now - RETENTION_DAYS * 86_400_000;
  await db.batch([
    db.prepare("DELETE FROM chat_reports WHERE created_at < ?").bind(cutoff),
    db.prepare("DELETE FROM chat_sanctions WHERE created_at < ?").bind(cutoff),
  ]);
}
