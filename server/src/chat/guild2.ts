// กิลด์ส่วนขยาย (v2 · ตามดีไซน์หน้ากิลด์): ค้นหา/สมัคร/อนุมัติ · ตรา · เลเวล/EXP/แต้ม · เช็กชื่อ · บริจาค · สกิล · ภารกิจ · ผู้อาวุโส · ความเคลื่อนไหว
// ทำงานคู่กับ GuildEngine (v1: สร้าง/เชิญ/เตะ/ตำแหน่ง/ประกาศ) — ใช้ GuildStore เดิมเพิ่ม/ลบสมาชิก แล้วสั่ง engine.refreshFor ให้ส่งสถานะ v1 ซ้ำ · v2 ส่ง guild2_state เพิ่ม
// ตาราง: migrations_pending/0035_guild_v2.sql (ยังไม่รัน = isReady false → ตอบ NOT_READY ไม่พัง) · สวิตช์ GUILD_V2_ENABLED=false = ตอบ DISABLED ก่อนแตะ D1
// เงิน (สร้าง/บริจาค) หักที่ MapRoom (แหล่งความจริงของเบี้ย) แล้วเรียก createPaid/donate ผ่าน RPC ของ ChatHub — ที่นี่ไม่แตะเบี้ยของผู้เล่น
import { NAME_RE } from "../../../shared/constants";
import { isBadName } from "../badWords";
import { GUILD_ENABLED, GUILD_MAX_MEMBERS, GUILD_MIN_LEVEL, GUILD_V2_ENABLED, type GuildError2, type GuildErrorCode } from "../../../shared/guildConfig";
import {
  GUILD_APPLY_MAX, GUILD_CHECKIN_POINTS, GUILD_DONATE_AMOUNTS, GUILD_DONATE_DAILY, GUILD_EMBLEMS, GUILD_LEAVE_COOLDOWN_MS, GUILD_LOG_KEEP, GUILD_MSG_RATE, GUILD_NAME_MAX_V2, GUILD_PROGRESS_FLUSH_MS,
  GUILD_QUESTS, GUILD_SEARCH_LIMIT, GUILD_SKILLS, guildSkillCost, GUILD_SKILL_MAX, NO_BUFFS, addGuildExp, buffsOfSkills, canManage, canReviewApps, donatePoints, guildBlurb, guildDay, guildNeed,
  guildTagShown, validGuildTag, guildWeek, parseSkills, rankOf, serializeSkills, GUILD_RANK_ORDER, type GuildBuffs, type GuildRank,
} from "../../../shared/guild2";
import type { ChatServerMsg, Guild2State, GuildFindRow } from "../../../shared/protocol";
import type { GuildDb } from "./guildStore";
import type { GuildEngine, GuildStore } from "./guild";
import type { PlayerInfo } from "./engine";

export interface Guild2Deps { now(): number; db: GuildDb; v1: GuildStore; engine: GuildEngine; player(userId: string): PlayerInfo | undefined }
export interface Out2 { to: string; msg: ChatServerMsg }
export type Guild2Result = { ok: false; code: GuildErrorCode | GuildError2 } | { ok: true; out: Out2[] };
const fail = (code: GuildErrorCode | GuildError2): Guild2Result => ({ ok: false, code });
const ok = (out: Out2[] = []): Guild2Result => ({ ok: true, out });

interface MemRow { user_id: string; role: "leader" | "officer" | "member"; elder: number; week: number; week_pts: number; day: number; checked: number; donations: number; seen: number; name: string | null; level: number | null }
interface GRow { tag?: string | null; id: string; name: string; created_at: number; emblem: number; approval: number; level: number; exp: number; points: number; beads: number; skills: string }
let G_COLS = "id, name, created_at, emblem, approval, level, exp, points, beads, skills";

export class Guild2Engine {
  private rate = new Map<string, number[]>();
  private progress = new Map<string, { kills: number; dungeons: number }>();   // guildId → ยังไม่ได้เขียน D1
  private lastFlush = 0;
  private buffCache = new Map<string, { at: number; buffs: GuildBuffs }>();
  private readyCache: boolean | null = null;

  constructor(private d: Guild2Deps, private opts: { enabled?: boolean } = {}) {}
  isEnabled(): boolean { return this.opts.enabled ?? (GUILD_V2_ENABLED && GUILD_ENABLED); }

  private async ready(): Promise<boolean> {
    if (this.readyCache) return true;
    try { await this.d.db.prepare("SELECT emblem, approval, level, exp, points, beads, skills FROM guilds LIMIT 1").first(); await this.d.db.prepare("SELECT elder, week_pts, checked, donations, seen FROM guild_members LIMIT 1").first(); await this.d.db.prepare("SELECT 1 AS x FROM guild_apps LIMIT 1").first(); await this.d.db.prepare("SELECT 1 AS x FROM guild_quest LIMIT 1").first(); await this.d.db.prepare("SELECT 1 AS x FROM guild_log LIMIT 1").first(); await this.d.db.prepare("SELECT 1 AS x FROM guild_left LIMIT 1").first(); this.readyCache = true; return true; } catch { return false; }
  }
  private tagCol: boolean | null = null;
  /** คอลัมน์ guilds.tag มีหรือยัง (migration 0036 ยังไม่รัน = ใช้คำย่อที่ตัดจากชื่อกิลด์ และตั้งเองไม่ได้) */
  private async hasTagCol(): Promise<boolean> {
    if (this.tagCol) return true;
    try { await this.d.db.prepare("SELECT tag FROM guilds LIMIT 1").first(); this.tagCol = true; } catch { this.tagCol = false; }
    return this.tagCol;
  }
  private changes = (r: { meta?: { changes?: number } }) => r.meta?.changes ?? 0;
  private run(sql: string, ...p: unknown[]) { return this.d.db.prepare(sql).bind(...p).run(); }
  private all<T>(sql: string, ...p: unknown[]) { return this.d.db.prepare(sql).bind(...p).all<T>(); }
  private first<T>(sql: string, ...p: unknown[]) { return this.d.db.prepare(sql).bind(...p).first<T>(); }
  private limited(uid: string): boolean {
    const now = this.d.now(), h = (this.rate.get(uid) ?? []).filter((t) => now - t < GUILD_MSG_RATE.windowMs);
    if (h.length >= GUILD_MSG_RATE.max) { this.rate.set(uid, h); return true; }
    h.push(now); this.rate.set(uid, h); return false;
  }
  onDisconnect(uid: string): void {
    this.rate.delete(uid);
    if (this.isEnabled()) void this.run("UPDATE guild_members SET seen = ?1 WHERE user_id = ?2", this.d.now(), uid).catch(() => undefined);   // ออนไลน์ล่าสุด (เขียนตอนหลุดเท่านั้น)
  }

  // ---------------- อ่าน ----------------
  private async myMember(uid: string): Promise<(MemRow & { guildId: string }) | null> {
    const r = await this.first<MemRow & { guild_id: string }>("SELECT m.user_id, m.guild_id, m.role, m.elder, m.week, m.week_pts, m.day, m.checked, m.donations, m.seen, c.name, c.level FROM guild_members m LEFT JOIN characters c ON c.user_id = m.user_id WHERE m.user_id = ?", uid);
    return r ? { ...r, guildId: r.guild_id } : null;
  }
  private async guildRow(gid: string): Promise<GRow | null> { const cols = (await this.hasTagCol()) ? `${G_COLS}, tag` : G_COLS; return await this.first<GRow>(`SELECT ${cols} FROM guilds WHERE id = ?`, gid); }

  /** ข้อมูลกลางของกิลด์ (ครั้งเดียวต่อกิลด์) แล้วประกอบมุมมองรายคนจากแถวสมาชิก */
  private async build(gid: string): Promise<{ shared: Omit<Guild2State, "me">; members: MemRow[]; day: number } | null> {
    const g = await this.guildRow(gid); if (!g) return null;
    await this.flushProgress(true);
    const now = this.d.now(), day = guildDay(now), week = guildWeek(now);
    const members = (await this.all<MemRow>("SELECT m.user_id, m.role, m.elder, m.week, m.week_pts, m.day, m.checked, m.donations, m.seen, c.name, c.level FROM guild_members m LEFT JOIN characters c ON c.user_id = m.user_id WHERE m.guild_id = ?", gid)).results;
    const qrows = (await this.all<{ q: string; cur: number; claimed: number }>("SELECT q, cur, claimed FROM guild_quest WHERE guild_id = ? AND day = ?", gid, day)).results;
    const checkedCount = members.filter((m) => m.day === day && m.checked === 1).length;
    const quests = GUILD_QUESTS.map((q) => { const r = qrows.find((x) => x.q === q.id); return { id: q.id, cur: q.id === "checkin" ? checkedCount : r?.cur ?? 0, max: q.max, claimed: r?.claimed === 1 }; });
    const log = (await this.all<{ who: string; text: string; at: number }>("SELECT who, text, at FROM guild_log WHERE guild_id = ? ORDER BY id DESC LIMIT ?", gid, GUILD_LOG_KEEP)).results;
    const apps = (await this.all<{ id: string; name: string | null; level: number | null }>("SELECT a.user_id AS id, c.name, c.level FROM guild_apps a LEFT JOIN characters c ON c.user_id = a.user_id WHERE a.guild_id = ? ORDER BY a.created_at", gid)).results;
    const rk = await this.first<{ n: number }>("SELECT COUNT(*) + 1 AS n FROM guilds WHERE level > ?1 OR (level = ?1 AND exp > ?2)", g.level, g.exp);
    return {
      day,
      members,
      shared: {
        id: g.id, tag: guildTagShown(g.name, (g as { tag?: string | null }).tag), emblem: g.emblem, approval: g.approval === 1, level: g.level, exp: g.exp, need: guildNeed(g.level), points: g.points, beads: g.beads, skills: parseSkills(g.skills), quests, log,
        rank: rk?.n ?? 0, members: members.map((m) => ({ id: m.user_id, weekPts: m.week === week ? m.week_pts : 0, seen: m.seen, elder: m.elder === 1 && m.role === "member" })),
        apps: apps.map((a) => ({ id: a.id, name: a.name ?? "?", level: a.level ?? 1 })), checkedCount,
      },
    };
  }
  private viewFor(b: NonNullable<Awaited<ReturnType<Guild2Engine["build"]>>>, uid: string): Guild2State | null {
    const m = b.members.find((x) => x.user_id === uid); if (!m) return null;
    const rank = rankOf(m.role, m.elder === 1);
    const today = m.day === b.day;
    return { ...b.shared, apps: canReviewApps(rank) ? b.shared.apps : [], me: { id: uid, rank, checked: today && m.checked === 1, donationsLeft: Math.max(0, GUILD_DONATE_DAILY - (today ? m.donations : 0)) } };
  }
  /** ส่ง guild2_state ให้สมาชิกที่ออนไลน์ทุกคน (หรือเฉพาะ uids ที่ระบุ) */
  private async pushGuild(gid: string, only?: string[]): Promise<Out2[]> {
    const b = await this.build(gid); if (!b) return [];
    const out: Out2[] = [];
    for (const m of b.members) { if (only && !only.includes(m.user_id)) continue; if (!this.d.player(m.user_id)) continue; const st = this.viewFor(b, m.user_id); if (st) out.push({ to: m.user_id, msg: { t: "guild2_state", state: st } }); }
    return out;
  }

  // ---------------- ทางเข้า ----------------
  async handle(uid: string, m: { t?: unknown; [k: string]: unknown }): Promise<Guild2Result> {
    if (!this.isEnabled()) return fail("DISABLED");
    if (!this.d.player(uid)) return fail("BAD_REQUEST");
    if (this.limited(uid)) return fail("RATE_LIMITED");
    try {
      if (!(await this.ready())) return fail("NOT_READY");
      switch (m.t) {
        case "guild2_get": return await this.get(uid);
        case "guild2_search": return await this.search(uid, m.q, m.open === true);
        case "guild2_join": return await this.join(uid, m.id);
        case "guild2_app": return await this.resolveApp(uid, m.id, m.accept === true);
        case "guild2_checkin": return await this.checkin(uid);
        case "guild2_upgrade": return await this.upgrade(uid, m.skill);
        case "guild2_claim": return await this.claim(uid, m.q);
        case "guild2_set": return await this.setApproval(uid, m.approval === true);
        case "guild2_tag": return await this.setTag(uid, m.tag);
        case "guild2_elder": return await this.setElder(uid, m.id, m.on === true);
        case "guild_leave": return await this.leave(uid);
        default: return fail("BAD_REQUEST");
      }
    } catch { return fail("BUSY"); }
  }

  private async get(uid: string): Promise<Guild2Result> {
    const me = await this.myMember(uid);
    if (!me) return ok([{ to: uid, msg: { t: "guild2_state", state: null } }]);
    return ok(await this.pushGuild(me.guildId, [uid]));
  }

  private async search(uid: string, qRaw: unknown, openOnly: boolean): Promise<Guild2Result> {
    const q = typeof qRaw === "string" ? qRaw.trim().slice(0, 16) : "";
    const like = `%${q.replace(/[%_\\]/g, (c) => "\\" + c)}%`;
    const rows = (await this.all<{ id: string; name: string; emblem: number; level: number; approval: number; notice: string; n: number; leader: string | null }>(
      "SELECT g.id, g.name, g.emblem, g.level, g.approval, g.notice, (SELECT COUNT(*) FROM guild_members m WHERE m.guild_id = g.id) AS n, (SELECT c.name FROM guild_members m JOIN characters c ON c.user_id = m.user_id WHERE m.guild_id = g.id AND m.role = 'leader' LIMIT 1) AS leader FROM guilds g WHERE (?1 = '' OR g.name LIKE ?2 ESCAPE '\\') AND (?3 = 0 OR g.approval = 0) ORDER BY g.level DESC, g.exp DESC, n DESC LIMIT ?4",
      q, like, openOnly ? 1 : 0, GUILD_SEARCH_LIMIT)).results;
    const pend = new Set((await this.all<{ guild_id: string }>("SELECT guild_id FROM guild_apps WHERE user_id = ?", uid)).results.map((r) => r.guild_id));
    const list: GuildFindRow[] = rows.map((r) => ({ id: r.id, name: r.name, emblem: r.emblem, level: r.level, approval: r.approval === 1, blurb: guildBlurb(r.notice), members: r.n, max: GUILD_MAX_MEMBERS, pending: pend.has(r.id), ...(r.leader ? { leader: r.leader } : {}) }));
    return ok([{ to: uid, msg: { t: "guild2_find", list } }]);
  }

  /** เวลาออกกิลด์ต่อตัวละคร (คีย์ = บัญชี#เวลาสร้างตัว · ไม่มี FK) · 2026-10-27 แทน guild_left ที่นับต่อบัญชี (ตัวใหม่ในบัญชีเดียวกันติดเวลารอของตัวหลัก) · สร้างตารางเองครั้งแรก (migrations_pending/0047) */
  private leftReady: Promise<void> | null = null;
  private leftTable(): Promise<void> { return (this.leftReady ??= this.run("CREATE TABLE IF NOT EXISTS guild_left_char (k TEXT PRIMARY KEY, at INTEGER NOT NULL)").then(() => undefined, () => undefined)); }
  private async cooldownLeft(uid: string): Promise<number> {
    await this.leftTable();
    const r = await this.first<{ at: number }>("SELECT at FROM guild_left_char WHERE k = (SELECT user_id || '#' || created_at FROM characters WHERE user_id = ?)", uid);   // ต่อตัวละคร (บัญชี#เวลาสร้างตัว) · 2026-10-27 ตัวใหม่ในบัญชีเดียวกันไม่ติดเวลารอของตัวหลัก (แถวแบบเก่า = ไม่นับ)
    return r ? Math.max(0, r.at + GUILD_LEAVE_COOLDOWN_MS - this.d.now()) : 0;
  }
  private async note(gid: string, who: string, text: string): Promise<void> {
    await this.run("INSERT INTO guild_log (guild_id, at, who, text) VALUES (?, ?, ?, ?)", gid, this.d.now(), who, text.slice(0, 120));
    await this.run("DELETE FROM guild_log WHERE guild_id = ?1 AND id <= COALESCE((SELECT id FROM guild_log WHERE guild_id = ?1 ORDER BY id DESC LIMIT 1 OFFSET ?2), 0)", gid, GUILD_LOG_KEEP);
  }
  private nameOf(uid: string): string { return this.d.player(uid)?.name ?? "?"; }
  /** v1 เตะสมาชิกสำเร็จ (GuildDeps.onKicked): ลงความเคลื่อนไหว "ถูกเชิญออกโดย …" · ยังไม่พร้อม/ปิดสวิตช์ = ข้าม */
  async logKick(gid: string, targetName: string, byUid: string): Promise<void> {
    if (!this.isEnabled() || !(await this.ready())) return;
    await this.note(gid, targetName, `ถูกเชิญออกโดย ${this.nameOf(byUid)}`).catch(() => undefined);
  }

  /** เข้าร่วม: เปิดรับ = เข้าเลย · ต้องอนุมัติ = ส่งใบสมัคร (ค้างได้ไม่เกิน GUILD_APPLY_MAX) */
  private async join(uid: string, idRaw: unknown): Promise<Guild2Result> {
    if (typeof idRaw !== "string" || !idRaw || idRaw.length > 64) return fail("BAD_REQUEST");
    if (await this.d.v1.membership(uid)) return fail("ALREADY_IN_GUILD");
    if ((await this.cooldownLeft(uid)) > 0) return fail("COOLDOWN");
    const g = await this.guildRow(idRaw); if (!g) return fail("NOT_FOUND");
    const now = this.d.now();
    if (g.approval === 1) {
      const have = await this.first<{ n: number }>("SELECT COUNT(*) AS n FROM guild_apps WHERE user_id = ?", uid);
      if ((have?.n ?? 0) >= GUILD_APPLY_MAX) return fail("RATE_LIMITED");
      if (await this.first("SELECT 1 AS x FROM guild_apps WHERE guild_id = ? AND user_id = ?", g.id, uid)) return fail("APPLIED");
      await this.run("INSERT INTO guild_apps (guild_id, user_id, created_at) VALUES (?, ?, ?) ON CONFLICT DO NOTHING", g.id, uid, now);
      return ok([{ to: uid, msg: { t: "guild2_ok", what: "applied", text: g.name } }, ...(await this.pushGuild(g.id))]);
    }
    if (!(await this.d.v1.addMember(g.id, uid, GUILD_MAX_MEMBERS, now))) return fail((await this.d.v1.membership(uid)) ? "ALREADY_IN_GUILD" : "GUILD_FULL");
    await this.afterJoin(uid, g.id, g.name);
    return ok([{ to: uid, msg: { t: "guild2_ok", what: "joined", text: g.name } }, ...(await this.refresh([uid], [g.id]))]);
  }
  private async afterJoin(uid: string, gid: string, _name: string): Promise<void> {
    await this.d.v1.deleteInvitesOf(uid);
    await this.run("DELETE FROM guild_apps WHERE user_id = ?", uid);
    await this.leftTable(); await this.run("DELETE FROM guild_left_char WHERE k = (SELECT user_id || '#' || created_at FROM characters WHERE user_id = ?)", uid);
    await this.note(gid, this.nameOf(uid), "เข้าร่วมกิลด์");
  }
  /** v1 ส่งสถานะซ้ำ (สมาชิก/เชิญ) + v2 ส่ง guild2_state (ต้องรอ v1 รีเฟรชแคชก่อน) */
  private async refresh(uids: string[], gids: string[]): Promise<Out2[]> {
    const v1 = await this.d.engine.refreshFor(uids, gids);
    const out: Out2[] = v1.map((o) => ({ to: o.to, msg: o.msg }));
    for (const g of new Set(gids)) out.push(...(await this.pushGuild(g)));
    return out;
  }

  private async resolveApp(uid: string, targetRaw: unknown, accept: boolean): Promise<Guild2Result> {
    if (typeof targetRaw !== "string" || !targetRaw || targetRaw.length > 64) return fail("BAD_REQUEST");
    const me = await this.myMember(uid); if (!me) return fail("NOT_IN_GUILD");
    if (!canReviewApps(rankOf(me.role, me.elder === 1))) return fail("NOT_ALLOWED");
    const app = await this.first<{ created_at: number }>("SELECT created_at FROM guild_apps WHERE guild_id = ? AND user_id = ?", me.guildId, targetRaw);
    if (!app) return fail("NOT_FOUND");
    await this.run("DELETE FROM guild_apps WHERE guild_id = ? AND user_id = ?", me.guildId, targetRaw);
    if (!accept) return ok([...(await this.pushGuild(me.guildId, [uid])), { to: uid, msg: { t: "guild2_ok", what: "rejected" } }]);
    if (await this.d.v1.membership(targetRaw)) return ok(await this.pushGuild(me.guildId, [uid]));   // สมัครกิลด์อื่นสำเร็จไปแล้ว: ล้างใบสมัครเฉยๆ
    if (!(await this.d.v1.addMember(me.guildId, targetRaw, GUILD_MAX_MEMBERS, this.d.now()))) return fail("GUILD_FULL");
    const who = (await this.d.v1.userById(targetRaw))?.name ?? "?";
    await this.d.v1.deleteInvitesOf(targetRaw); await this.run("DELETE FROM guild_apps WHERE user_id = ?", targetRaw); await this.leftTable(); await this.run("DELETE FROM guild_left_char WHERE k = (SELECT user_id || '#' || created_at FROM characters WHERE user_id = ?)", targetRaw);
    await this.note(me.guildId, who, "เข้าร่วมกิลด์");
    return ok([{ to: uid, msg: { t: "guild2_ok", what: "accepted", text: who } }, ...(await this.refresh([uid, targetRaw], [me.guildId]))]);
  }

  private async checkin(uid: string): Promise<Guild2Result> {
    const me = await this.myMember(uid); if (!me) return fail("NOT_IN_GUILD");
    const now = this.d.now(), day = guildDay(now), week = guildWeek(now);
    const r = await this.run(
      "UPDATE guild_members SET checked = 1, donations = CASE WHEN day = ?1 THEN donations ELSE 0 END, week_pts = (CASE WHEN week = ?2 THEN week_pts ELSE 0 END) + ?3, week = ?2, day = ?1 WHERE user_id = ?4 AND guild_id = ?5 AND NOT (day = ?1 AND checked = 1)",
      day, week, GUILD_CHECKIN_POINTS, uid, me.guildId);
    if (this.changes(r) !== 1) return fail("ALREADY_CHECKED");
    await this.run("UPDATE guilds SET points = points + ? WHERE id = ?", GUILD_CHECKIN_POINTS, me.guildId);
    return ok([{ to: uid, msg: { t: "guild2_ok", what: "checkin", text: String(GUILD_CHECKIN_POINTS) } }, ...(await this.pushGuild(me.guildId))]);
  }

  /** เพิ่มแต้ม/เบี้ย/EXP ให้กิลด์ (เลเวลอัปต่อเนื่อง) — แข่งกันได้: ใช้ค่าเดิมเป็นเงื่อนไข แล้วลองใหม่ */
  private async addGuildGain(gid: string, points: number, exp: number, beads: number): Promise<{ levelUps: number; level: number } | null> {
    for (let i = 0; i < 4; i++) {
      const g = await this.guildRow(gid); if (!g) return null;
      const lv = addGuildExp(g.level, g.exp, exp);
      const r = await this.run("UPDATE guilds SET points = points + ?1, beads = beads + ?2, level = ?3, exp = ?4 WHERE id = ?5 AND level = ?6 AND exp = ?7", points, beads, lv.level, lv.exp, gid, g.level, g.exp);
      if (this.changes(r) === 1) return { levelUps: lv.ups, level: lv.level };
    }
    return null;
  }

  /** บริจาค (เรียกจาก MapRoom หลังหักเบี้ยแล้วเท่านั้น): ยอดต้องอยู่ในรายการ · วันละ GUILD_DONATE_DAILY ครั้ง · false = ล้มเหลว (ผู้เรียกคืนเบี้ย) */
  async donate(uid: string, amount: number): Promise<{ ok: true; points: number; out: Out2[] } | { ok: false; code: GuildErrorCode | GuildError2 }> {
    if (!this.isEnabled()) return { ok: false, code: "DISABLED" };
    try {
      if (!(await this.ready())) return { ok: false, code: "NOT_READY" };
      if (!GUILD_DONATE_AMOUNTS.includes(amount)) return { ok: false, code: "BAD_REQUEST" };
      const me = await this.myMember(uid); if (!me) return { ok: false, code: "NOT_IN_GUILD" };
      const now = this.d.now(), day = guildDay(now), week = guildWeek(now), pts = donatePoints(amount);
      const r = await this.run(
        "UPDATE guild_members SET donations = (CASE WHEN day = ?1 THEN donations ELSE 0 END) + 1, checked = CASE WHEN day = ?1 THEN checked ELSE 0 END, week_pts = (CASE WHEN week = ?2 THEN week_pts ELSE 0 END) + ?3, week = ?2, day = ?1 WHERE user_id = ?4 AND guild_id = ?5 AND (CASE WHEN day = ?1 THEN donations ELSE 0 END) < ?6",
        day, week, pts, uid, me.guildId, GUILD_DONATE_DAILY);
      if (this.changes(r) !== 1) return { ok: false, code: "DONATE_LIMIT" };
      const gain = await this.addGuildGain(me.guildId, pts, pts, amount);
      if (!gain) return { ok: false, code: "BUSY" };
      await this.run("INSERT INTO guild_quest (guild_id, day, q, cur) VALUES (?1, ?2, 'donate', ?3) ON CONFLICT (guild_id, day, q) DO UPDATE SET cur = cur + ?3", me.guildId, day, amount);
      await this.note(me.guildId, this.nameOf(uid), `บริจาค ${amount.toLocaleString("en-US")} เบี้ย`);
      if (gain.levelUps > 0) await this.note(me.guildId, "กิลด์", `เลื่อนเป็น Lv.${gain.level}`);
      return { ok: true, points: pts, out: [{ to: uid, msg: { t: "guild2_ok", what: "donated", text: `${pts}${gain.levelUps ? `|Lv.${gain.level}` : ""}` } }, ...(await this.pushGuild(me.guildId))] };
    } catch { return { ok: false, code: "BUSY" }; }
  }

  /** สร้างกิลด์หลังหักค่าสร้างแล้ว (MapRoom เรียก) · ล้มเหลว = ผู้เรียกคืนเบี้ย */
  async createPaid(uid: string, nameRaw: unknown, emblem: unknown, approval: unknown): Promise<{ ok: true; out: Out2[]; name: string } | { ok: false; code: GuildErrorCode | GuildError2 }> {
    if (!this.isEnabled()) return { ok: false, code: "DISABLED" };
    try {
      if (!(await this.ready())) return { ok: false, code: "NOT_READY" };
      const name = typeof nameRaw === "string" ? nameRaw.trim() : "";
      if (!NAME_RE.test(name) || name.length > GUILD_NAME_MAX_V2 || typeof emblem !== "number" || !Number.isInteger(emblem) || emblem < 0 || emblem >= GUILD_EMBLEMS.length) return { ok: false, code: "BAD_REQUEST" };
      if (isBadName(name)) return { ok: false, code: "BAD_NAME" };
      const r = await this.d.engine.handle(uid, { t: "guild_create", name });
      if (!r.ok) return { ok: false, code: r.code };
      const mine = await this.d.v1.membership(uid); if (!mine) return { ok: false, code: "BUSY" };
      // กิลด์ถูกสร้างแล้ว: ตั้งค่าล้มต้องไม่ทำให้ทั้งคำสั่ง "ไม่สำเร็จ" (เดิม: ตราภาพ 8–15 ชน CHECK 0–7 ของ D1 → BUSY → คืนเบี้ยทั้งที่ได้กิลด์ = สร้างฟรี ตรา 0)
      try { await this.run("UPDATE guilds SET emblem = ?1, approval = ?2 WHERE id = ?3", emblem, approval === true ? 1 : 0, mine.guildId); }
      catch (e) {
        console.error("[guild] ตั้งตราไม่สำเร็จ (D1 ยังไม่รัน migration 0038?) ใช้ตราเดิม", mine.guildId, emblem, e);
        try { await this.run("UPDATE guilds SET approval = ?1 WHERE id = ?2", approval === true ? 1 : 0, mine.guildId); } catch { /* ค่าเริ่มต้นเปิดรับ */ }
      }
      await this.note(mine.guildId, name, "ก่อตั้งกิลด์");
      return { ok: true, name, out: [...r.out.map((o) => ({ to: o.to, msg: o.msg })), ...(await this.pushGuild(mine.guildId))] };
    } catch { return { ok: false, code: "BUSY" }; }
  }
  /** ตรวจก่อนหักเบี้ยสร้างกิลด์ (MapRoom เรียก): ชื่อ/เลเวล/ยังไม่มีกิลด์/ชื่อไม่ซ้ำ */
  async canCreate(uid: string, nameRaw: unknown): Promise<GuildErrorCode | GuildError2 | null> {
    if (!this.isEnabled()) return "DISABLED";
    try {
      if (!(await this.ready())) return "NOT_READY";
      const name = typeof nameRaw === "string" ? nameRaw.trim() : "";
      if (!NAME_RE.test(name) || name.length > GUILD_NAME_MAX_V2) return "BAD_REQUEST";
      if (isBadName(name)) return "BAD_NAME";
      if ((this.d.player(uid)?.level ?? 0) < GUILD_MIN_LEVEL) return "LEVEL";
      if (await this.d.v1.membership(uid)) return "ALREADY_IN_GUILD";
      if (await this.d.v1.guildByName(name)) return "NAME_TAKEN";
      return null;
    } catch { return "BUSY"; }
  }

  private async upgrade(uid: string, skillRaw: unknown): Promise<Guild2Result> {
    if (typeof skillRaw !== "number" || !Number.isInteger(skillRaw) || skillRaw < 0 || skillRaw >= GUILD_SKILLS.length) return fail("BAD_REQUEST");
    const me = await this.myMember(uid); if (!me) return fail("NOT_IN_GUILD");
    if (!canManage(rankOf(me.role, me.elder === 1))) return fail("NOT_ALLOWED");
    const g = await this.guildRow(me.guildId); if (!g) return fail("NOT_FOUND");
    const lv = parseSkills(g.skills);
    if (lv[skillRaw] >= GUILD_SKILL_MAX) return fail("MAX_LEVEL");
    const cost = guildSkillCost(lv[skillRaw]);
    if (g.points < cost) return fail("NO_POINTS");
    const next = lv.slice(); next[skillRaw]++;
    const r = await this.run("UPDATE guilds SET points = points - ?1, skills = ?2 WHERE id = ?3 AND points >= ?1 AND skills = ?4", cost, serializeSkills(next), me.guildId, g.skills);
    if (this.changes(r) !== 1) return fail("BUSY");
    this.buffCache.delete(me.guildId);
    await this.note(me.guildId, GUILD_SKILLS[skillRaw].name, `อัปเกรดเป็น Lv.${next[skillRaw]}`);
    return ok([{ to: uid, msg: { t: "guild2_ok", what: "upgraded", text: `${GUILD_SKILLS[skillRaw].name}|${next[skillRaw]}` } }, ...(await this.pushGuild(me.guildId))]);
  }

  private async claim(uid: string, qRaw: unknown): Promise<Guild2Result> {
    const def = GUILD_QUESTS.find((q) => q.id === qRaw); if (!def) return fail("BAD_REQUEST");
    const me = await this.myMember(uid); if (!me) return fail("NOT_IN_GUILD");
    const day = guildDay(this.d.now());
    await this.flushProgress(true);
    let cur = 0;
    if (def.id === "checkin") cur = (await this.first<{ n: number }>("SELECT COUNT(*) AS n FROM guild_members WHERE guild_id = ? AND day = ? AND checked = 1", me.guildId, day))?.n ?? 0;
    else cur = (await this.first<{ cur: number }>("SELECT cur FROM guild_quest WHERE guild_id = ? AND day = ? AND q = ?", me.guildId, day, def.id))?.cur ?? 0;
    if (cur < def.max) return fail("NOT_DONE");
    // รับได้ครั้งเดียวต่อวันต่อกิลด์: แถว claimed ถูกสร้าง/ตั้งเป็น 1 ได้เพียงครั้งเดียว
    await this.run("INSERT INTO guild_quest (guild_id, day, q, cur, claimed) VALUES (?1, ?2, ?3, 0, 0) ON CONFLICT (guild_id, day, q) DO NOTHING", me.guildId, day, def.id);
    const r = await this.run("UPDATE guild_quest SET claimed = 1 WHERE guild_id = ? AND day = ? AND q = ? AND claimed = 0", me.guildId, day, def.id);
    if (this.changes(r) !== 1) return fail("ALREADY_CLAIMED");
    await this.run("UPDATE guilds SET points = points + ? WHERE id = ?", def.reward, me.guildId);
    await this.note(me.guildId, this.nameOf(uid), `รับรางวัลภารกิจ +${def.reward} แต้ม`);
    return ok([{ to: uid, msg: { t: "guild2_ok", what: "claimed", text: String(def.reward) } }, ...(await this.pushGuild(me.guildId))]);
  }

  private async setApproval(uid: string, approval: boolean): Promise<Guild2Result> {
    const me = await this.myMember(uid); if (!me) return fail("NOT_IN_GUILD");
    if (!canManage(rankOf(me.role, me.elder === 1))) return fail("NOT_ALLOWED");
    await this.run("UPDATE guilds SET approval = ? WHERE id = ?", approval ? 1 : 0, me.guildId);
    return ok([{ to: uid, msg: { t: "guild2_ok", what: "approval" } }, ...(await this.pushGuild(me.guildId))]);
  }

  private async setTag(uid: string, raw: unknown): Promise<Guild2Result> {
    const me = await this.myMember(uid); if (!me) return fail("NOT_IN_GUILD");
    if (!canManage(rankOf(me.role, me.elder === 1))) return fail("NOT_ALLOWED");
    if (!validGuildTag(raw)) return fail("BAD_TAG");
    if (!(await this.hasTagCol())) return fail("NOT_READY");
    await this.run("UPDATE guilds SET tag = ? WHERE id = ?", raw, me.guildId);
    await this.note(me.guildId, me.name ?? "?", `ตั้งคำย่อกิลด์เป็น [${raw}]`).catch(() => undefined);
    return ok([{ to: uid, msg: { t: "guild2_ok", what: "tag", text: raw } }, ...(await this.pushGuild(me.guildId))]);
  }

  private async setElder(uid: string, targetRaw: unknown, on: boolean): Promise<Guild2Result> {
    if (typeof targetRaw !== "string" || !targetRaw || targetRaw === uid) return fail(targetRaw === uid ? "SELF" : "BAD_REQUEST");
    const me = await this.myMember(uid); if (!me) return fail("NOT_IN_GUILD");
    if (!canManage(rankOf(me.role, me.elder === 1))) return fail("NOT_ALLOWED");
    const t = await this.myMember(targetRaw);
    if (!t || t.guildId !== me.guildId) return fail("NOT_FOUND");
    if (t.role !== "member") return fail("NOT_ALLOWED");   // ตั้งผู้อาวุโสได้เฉพาะสมาชิกธรรมดา
    const r = await this.run("UPDATE guild_members SET elder = ? WHERE user_id = ? AND guild_id = ? AND role = 'member' AND elder <> ?1", on ? 1 : 0, targetRaw, me.guildId);
    if (this.changes(r) !== 1) return fail("BAD_REQUEST");
    await this.note(me.guildId, t.name ?? "?", on ? "ได้เป็นผู้อาวุโส" : "ถูกถอดจากผู้อาวุโส");
    return ok([{ to: uid, msg: { t: "guild2_ok", what: on ? "elder" : "unelder", text: t.name ?? "" } }, ...(await this.pushGuild(me.guildId))]);
  }

  /** ออกจากกิลด์เอง: ใช้กติกา v1 (หัวกิลด์ต้องโอนก่อน) แล้วบันทึกเวลาออก (คูลดาวน์เข้ากิลด์ใหม่) + ความเคลื่อนไหว */
  private async leave(uid: string): Promise<Guild2Result> {
    const me = await this.myMember(uid);
    const pre: Out2[] = [];
    if (me && me.role === "leader") {   // หัวกิลด์ออก: โอนหัวกิลด์ให้คนที่อาวุโสสุดก่อน (รอง › ผู้อาวุโส › เข้าก่อน) · อยู่คนเดียว = ยุบกิลด์
      const next = await this.first<{ user_id: string }>("SELECT user_id FROM guild_members WHERE guild_id = ?1 AND user_id <> ?2 ORDER BY CASE role WHEN 'officer' THEN 0 ELSE 1 END, elder DESC, rowid LIMIT 1", me.guildId, uid);
      if (!next) {
        const d = await this.d.engine.handle(uid, { t: "guild_disband" });
        if (!d.ok) return { ok: false, code: d.code };
        return ok([...d.out.map((o) => ({ to: o.to, msg: o.msg })), { to: uid, msg: { t: "guild2_state", state: null } }]);
      }
      const tr = await this.d.engine.handle(uid, { t: "guild_leader", id: next.user_id });
      if (!tr.ok) return { ok: false, code: tr.code };
      pre.push(...tr.out.map((o) => ({ to: o.to, msg: o.msg })));
    }
    const r = await this.d.engine.handle(uid, { t: "guild_leave" });
    if (!r.ok) return { ok: false, code: r.code };
    const out: Out2[] = [...pre, ...r.out.map((o) => ({ to: o.to, msg: o.msg }))];
    if (me) {
      await this.leftTable(); await this.run("INSERT INTO guild_left_char (k, at) SELECT user_id || '#' || created_at, ?2 FROM characters WHERE user_id = ?1 ON CONFLICT (k) DO UPDATE SET at = ?2", uid, this.d.now()).catch(() => undefined);   // เวลารอนับต่อตัวละคร (บัญชี#เวลาสร้างตัว)
      await this.run("UPDATE guild_members SET elder = 0 WHERE user_id = ?", uid).catch(() => undefined);
      await this.note(me.guildId, me.name ?? "?", "ออกจากกิลด์").catch(() => undefined);
      out.push(...(await this.pushGuild(me.guildId)));
    }
    out.push({ to: uid, msg: { t: "guild2_state", state: null } });
    return ok(out);
  }

  // ---------------- ความคืบหน้าภารกิจจากเกม + บัฟ ----------------
  /** MapRoom รายงาน: ฆ่ามอน/ผ่านดันเจี้ยน (รวมในหน่วยความจำ แล้วเขียน D1 ทุก GUILD_PROGRESS_FLUSH_MS) */
  addProgress(uid: string, add: { kills?: number; dungeons?: number }): void {
    if (!this.isEnabled()) return;
    const gid = this.d.engine.guildIdOf(uid); if (!gid) return;
    const p = this.progress.get(gid) ?? { kills: 0, dungeons: 0 };
    p.kills += Math.max(0, Math.min(10_000, Math.floor(add.kills ?? 0))); p.dungeons += Math.max(0, Math.min(100, Math.floor(add.dungeons ?? 0)));
    this.progress.set(gid, p);
    if (this.d.now() - this.lastFlush >= GUILD_PROGRESS_FLUSH_MS) void this.flushProgress(false).catch(() => undefined);
  }
  async flushProgress(force: boolean): Promise<void> {
    if (!this.progress.size || (!force && this.d.now() - this.lastFlush < GUILD_PROGRESS_FLUSH_MS)) return;
    if (!(await this.ready())) { this.progress.clear(); return; }
    const day = guildDay(this.d.now()); this.lastFlush = this.d.now();
    const todo = [...this.progress.entries()]; this.progress.clear();
    for (const [gid, p] of todo) {
      for (const [q, n] of [["kill", p.kills], ["dungeon", p.dungeons]] as const) if (n > 0) await this.run("INSERT INTO guild_quest (guild_id, day, q, cur) VALUES (?1, ?2, ?3, ?4) ON CONFLICT (guild_id, day, q) DO UPDATE SET cur = cur + ?4", gid, day, q, n).catch(() => undefined);
    }
  }
  /** คำย่อกิลด์ของผู้เล่น (null = ไม่มีกิลด์/ปิดสวิตช์) — MapRoom ใช้ขึ้นป้ายหน้าชื่อ */
  async tagOf(uid: string): Promise<string | null> {
    if (!this.isEnabled()) return null;
    const gid = this.d.engine.guildIdOf(uid); if (!gid) return null;
    try {
      const g = await this.d.v1.guild(gid); if (!g) return null;
      const row = (await this.hasTagCol()) ? await this.first<{ tag: string | null }>("SELECT tag FROM guilds WHERE id = ?", gid) : null;
      return guildTagShown(g.name, row?.tag);
    } catch { return null; }
  }
  /** บัฟกิลด์ของผู้เล่น (แคช 60 วิต่อกิลด์ · ไม่อยู่กิลด์/ปิดสวิตช์/ยังไม่พร้อม = 0) — MapRoom ใช้ปรับ EXP/ดรอป */
  async buffsOf(uid: string): Promise<GuildBuffs> {
    if (!this.isEnabled()) return NO_BUFFS;
    const gid = this.d.engine.guildIdOf(uid); if (!gid) return NO_BUFFS;
    const c = this.buffCache.get(gid);
    if (c && this.d.now() - c.at < 60_000) return c.buffs;
    try {
      if (!(await this.ready())) return NO_BUFFS;
      const g = await this.guildRow(gid); const buffs = g ? buffsOfSkills(parseSkills(g.skills)) : NO_BUFFS;
      this.buffCache.set(gid, { at: this.d.now(), buffs }); return buffs;
    } catch { return NO_BUFFS; }
  }
}

export { GUILD_RANK_ORDER, type GuildRank };
