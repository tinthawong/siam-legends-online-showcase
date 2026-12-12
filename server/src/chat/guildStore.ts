// การเข้าถึง D1 ของระบบกิลด์ (ตาราง guilds / guild_members / guild_invites · migrations_pending/0030_guild.sql) — ทุกคำสั่งแก้/ลบมี WHERE เสมอ
// ใช้อินเทอร์เฟซแคบ (GuildDb) ที่ D1Database จริงและตัวจำลองในเทสต์ (node:sqlite) ทำตามได้ทั้งคู่
import type { GuildStore, GuildRow, MemberRow, InviteRow, UserRow } from "./guild";

export interface GuildStmt {
  bind(...v: unknown[]): GuildStmt;
  run(): Promise<{ meta?: { changes?: number } }>;
  all<T = unknown>(): Promise<{ results: T[] }>;
  first<T = unknown>(): Promise<T | null>;
}
export interface GuildDb { prepare(sql: string): GuildStmt; batch?(stmts: GuildStmt[]): Promise<{ meta?: { changes?: number } }[]> }

const changes = (r: { meta?: { changes?: number } }) => r.meta?.changes ?? 0;

/** ซ่อมหัวกิลด์ที่หลุดจากกิลด์ตัวเอง (บั๊กลบตัวละครที่เล่นอยู่ 2026-11-05: ตัวที่ขึ้นมาแทนไม่ได้แถวสมาชิกคืน · GuildA/GuildB/GuildC)
 *  คืนตำแหน่งหัวกิลด์ให้ตัวละครที่เล่นอยู่ เฉพาะเมื่อครบทุกข้อ:
 *   1) guilds.leader = บัญชีนี้ และกิลด์นั้นไม่มีใครเป็นหัวกิลด์ (role = 'leader') อยู่เลย
 *   2) ไม่มีตัวละครอื่นของบัญชีในตู้ (char_vault) ที่ถือตำแหน่งหัวกิลด์ของกิลด์นี้ (สลับตัวปกติ = หัวกิลด์อยู่ในตู้ ไม่ใช่บั๊ก)
 *   3) ตัวที่เล่นอยู่เป็นตัวที่มีอยู่ก่อน/ตอนก่อตั้งกิลด์ หรือเคยมีความเคลื่อนไหวในกิลด์นี้ (guild_log) — กันตัวรองที่สร้างทีหลังได้กิลด์ไป
 *   4) ไม่มีแถวสมาชิก = ต้องเจอกิลด์แบบนี้กิลด์เดียว · มีแถวสมาชิกในกิลด์นั้นอยู่แล้ว (เข้าใหม่เป็นสมาชิก) = เลื่อนเป็นหัวกิลด์
 *  ตารางตู้/บันทึกยังไม่มี = ข้าม (ไม่ซ่อม) */
async function healLeader(db: GuildDb, uid: string, inGuild: string | null): Promise<{ guildId: string; role: "leader" } | null> {
  try {
    const rows = (await db.prepare(
      "SELECT g.id AS id FROM guilds g JOIN characters c ON c.user_id = ?1 WHERE g.leader = ?1 AND (?2 IS NULL OR g.id = ?2)"
      + " AND NOT EXISTS (SELECT 1 FROM guild_members m WHERE m.guild_id = g.id AND m.role = 'leader')"
      + " AND NOT EXISTS (SELECT 1 FROM char_vault v WHERE v.user_id = ?1 AND json_extract(v.data, '$.guild.guild_id') = g.id AND json_extract(v.data, '$.guild.role') = 'leader')"
      + " AND (c.created_at <= g.created_at OR EXISTS (SELECT 1 FROM guild_log l WHERE l.guild_id = g.id AND l.who = c.name)) LIMIT 2",
    ).bind(uid, inGuild).all<{ id: string }>()).results;
    if (rows.length !== 1) return null;
    const gid = rows[0].id;
    const noLeader = "NOT EXISTS (SELECT 1 FROM guild_members m WHERE m.guild_id = ?2 AND m.role = 'leader')";
    const r = inGuild
      ? await db.prepare(`UPDATE guild_members SET role = 'leader' WHERE user_id = ?1 AND guild_id = ?2 AND role <> 'leader' AND ${noLeader} AND EXISTS (SELECT 1 FROM guilds WHERE id = ?2 AND leader = ?1)`).bind(uid, gid).run()
      : await db.prepare(`INSERT INTO guild_members (user_id, guild_id, role, joined_at) SELECT ?1, ?2, 'leader', g.created_at FROM guilds g WHERE g.id = ?2 AND g.leader = ?1 AND ${noLeader} ON CONFLICT DO NOTHING`).bind(uid, gid).run();
    if (changes(r) !== 1) return null;
    console.log("[guild-heal] คืนหัวกิลด์", uid.slice(0, 8), gid, inGuild ? "promote" : "restore");
    return { guildId: gid, role: "leader" };
  } catch { return null; }
}

export function createGuildStore(db: GuildDb): GuildStore {
  return {
    async userByName(name): Promise<UserRow | null> {
      return (await db.prepare("SELECT user_id AS id, name, level FROM characters WHERE name = ? COLLATE NOCASE").bind(name).first<UserRow>()) ?? null;
    },
    async userById(id): Promise<UserRow | null> {
      return (await db.prepare("SELECT user_id AS id, name, level FROM characters WHERE user_id = ?").bind(id).first<UserRow>()) ?? null;
    },
    async membership(uid) {
      const r = (await db.prepare("SELECT m.guild_id AS guildId, m.role AS role, g.id AS gid FROM guild_members m LEFT JOIN guilds g ON g.id = m.guild_id WHERE m.user_id = ?").bind(uid).first<{ guildId: string; role: MemberRow["role"]; gid: string | null }>()) ?? null;
      if (r && !r.gid) {   // แถวสมาชิกค้างของกิลด์ที่ถูกยุบแล้ว (VPS ปิด foreign_keys → CASCADE ไม่ทำงาน · 2026-10-26 healer เข้ากิลด์ไม่ได้/หน้าต่างค้าง): ล้างทิ้ง = ไม่มีกิลด์
        await db.prepare("DELETE FROM guild_members WHERE user_id = ? AND guild_id = ? AND NOT EXISTS (SELECT 1 FROM guilds WHERE id = ?)").bind(uid, r.guildId, r.guildId).run();
        return null;
      }
      if (!r || r.role !== "leader") { const h = await healLeader(db, uid, r?.guildId ?? null); if (h) return h; }
      return r ? { guildId: r.guildId, role: r.role } : null;
    },
    async guild(id): Promise<GuildRow | null> {
      return (await db.prepare("SELECT id, name, leader, notice, created_at AS createdAt FROM guilds WHERE id = ?").bind(id).first<GuildRow>()) ?? null;
    },
    async guildByName(name): Promise<GuildRow | null> {
      return (await db.prepare("SELECT id, name, leader, notice, created_at AS createdAt FROM guilds WHERE name = ? COLLATE NOCASE").bind(name).first<GuildRow>()) ?? null;
    },
    async createGuild(id, name, leader, now) {
      // กิลด์ + หัวหน้าเป็นสมาชิกในชุดเดียว (ชื่อชน = ไม่มีอะไรเข้า) · บัญชีนี้ต้องยังไม่อยู่กิลด์ (PRIMARY KEY user_id เป็นด่านสุดท้าย)
      const ins = await db.prepare("INSERT INTO guilds (id, name, leader, notice, created_at) VALUES (?, ?, ?, '', ?) ON CONFLICT DO NOTHING").bind(id, name, leader, now).run();
      if (changes(ins) !== 1) return false;
      const mem = await db.prepare("INSERT INTO guild_members (user_id, guild_id, role, joined_at) VALUES (?, ?, 'leader', ?) ON CONFLICT DO NOTHING").bind(leader, id, now).run();
      if (changes(mem) !== 1) { await db.prepare("DELETE FROM guilds WHERE id = ? AND leader = ?").bind(id, leader).run(); return false; }
      return true;
    },
    async addMember(guildId, uid, max, now) {
      // เงื่อนไขที่นั่งอยู่ใน SQL เดียวกับการเพิ่ม (นับจริงตอนเขียน) · บัญชีอยู่กิลด์อื่นแล้ว = PRIMARY KEY ชน = 0 แถว
      const r = await db.prepare(
        "INSERT INTO guild_members (user_id, guild_id, role, joined_at) SELECT ?1, ?2, 'member', ?3 WHERE (SELECT COUNT(*) FROM guild_members WHERE guild_id = ?2) < ?4 ON CONFLICT DO NOTHING",
      ).bind(uid, guildId, now, max).run();
      return changes(r) === 1;
    },
    async removeMember(uid, guildId) {
      return changes(await db.prepare("DELETE FROM guild_members WHERE user_id = ? AND guild_id = ? AND role <> 'leader'").bind(uid, guildId).run()) === 1;
    },
    async setRole(uid, guildId, role) {
      return changes(await db.prepare("UPDATE guild_members SET role = ? WHERE user_id = ? AND guild_id = ? AND role <> 'leader' AND role <> ?").bind(role, uid, guildId, role).run()) === 1;
    },
    async transferLeader(guildId, from, to) {
      // ลดหัวหน้าเดิมเป็นรองก่อน แล้วเลื่อนเป้าหมาย แล้วค่อยแก้ guilds.leader · ทุกคำสั่งมีเงื่อนไขที่ตรวจ "คนนั้นเป็นหัวหน้าจริง"
      const a = await db.prepare("UPDATE guild_members SET role = 'officer' WHERE user_id = ? AND guild_id = ? AND role = 'leader'").bind(from, guildId).run();
      if (changes(a) !== 1) return false;
      const b = await db.prepare("UPDATE guild_members SET role = 'leader' WHERE user_id = ? AND guild_id = ? AND role <> 'leader'").bind(to, guildId).run();
      if (changes(b) !== 1) { await db.prepare("UPDATE guild_members SET role = 'leader' WHERE user_id = ? AND guild_id = ?").bind(from, guildId).run(); return false; }
      await db.prepare("UPDATE guilds SET leader = ? WHERE id = ? AND leader = ?").bind(to, guildId, from).run();
      return true;
    },
    async setNotice(guildId, text) {
      return changes(await db.prepare("UPDATE guilds SET notice = ? WHERE id = ?").bind(text, guildId).run()) === 1;
    },
    async disband(guildId, leader) {
      // ลบเฉพาะเมื่อ leader ตรงจริง · ลบสมาชิก/คำเชิญ/ใบสมัครเองด้วย (VPS ปิด foreign_keys → ON DELETE CASCADE ไม่ทำงาน · แถวสมาชิกค้าง = เข้ากิลด์ใหม่ไม่ได้)
      if (changes(await db.prepare("DELETE FROM guilds WHERE id = ? AND leader = ?").bind(guildId, leader).run()) !== 1) return false;
      for (const t of ["guild_members", "guild_invites", "guild_apps", "guild_quest"]) {
        try { await db.prepare(`DELETE FROM ${t} WHERE guild_id = ?`).bind(guildId).run(); } catch { /* ไม่มีตาราง (ยังไม่รัน migration) = ข้าม */ }
      }
      return true;
    },
    async members(guildId): Promise<MemberRow[]> {
      const r = await db.prepare(
        "SELECT m.user_id AS id, c.name AS name, c.level AS level, m.role AS role, m.joined_at AS joinedAt FROM guild_members m JOIN characters c ON c.user_id = m.user_id WHERE m.guild_id = ? ORDER BY m.joined_at",
      ).bind(guildId).all<MemberRow>();
      return r.results;
    },
    async countMembers(guildId) {
      return (await db.prepare("SELECT COUNT(*) AS c FROM guild_members WHERE guild_id = ?").bind(guildId).first<{ c: number }>())?.c ?? 0;
    },
    async countOfficers(guildId) {
      return (await db.prepare("SELECT COUNT(*) AS c FROM guild_members WHERE guild_id = ? AND role = 'officer'").bind(guildId).first<{ c: number }>())?.c ?? 0;
    },
    async insertInvite(guildId, uid, inviter, now) {
      return changes(await db.prepare("INSERT INTO guild_invites (guild_id, user_id, inviter, created_at) VALUES (?, ?, ?, ?) ON CONFLICT DO NOTHING").bind(guildId, uid, inviter, now).run()) === 1;
    },
    async invite(guildId, uid): Promise<{ createdAt: number } | null> {
      return (await db.prepare("SELECT created_at AS createdAt FROM guild_invites WHERE guild_id = ? AND user_id = ?").bind(guildId, uid).first<{ createdAt: number }>()) ?? null;
    },
    async deleteInvite(guildId, uid) {
      return changes(await db.prepare("DELETE FROM guild_invites WHERE guild_id = ? AND user_id = ?").bind(guildId, uid).run()) === 1;
    },
    async deleteInvitesOf(uid) {
      await db.prepare("DELETE FROM guild_invites WHERE user_id = ?").bind(uid).run();
    },
    async purgeStale(uid, cutoff) {
      await db.prepare("DELETE FROM guild_invites WHERE user_id = ? AND created_at < ?").bind(uid, cutoff).run();
    },
    async invitesOf(uid): Promise<InviteRow[]> {
      const r = await db.prepare(
        "SELECT i.guild_id AS guildId, g.name AS guildName, c.name AS fromName, i.created_at AS createdAt FROM guild_invites i JOIN guilds g ON g.id = i.guild_id LEFT JOIN characters c ON c.user_id = i.inviter WHERE i.user_id = ? ORDER BY i.created_at DESC",
      ).bind(uid).all<InviteRow>();
      return r.results;
    },
  };
}
