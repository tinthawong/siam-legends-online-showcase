// แกนกติกากิลด์ (คลาสล้วน ไม่แตะ Cloudflare — ChatHub เอาไปต่อกับ socket) · ข้อมูลถาวรอยู่ D1 ผ่าน GuildStore (guildStore.ts)
// ผู้ส่งทุกคำสั่งคือ userId ของ socket (Worker ตรวจ token แล้ว) — พารามิเตอร์จาก client เป็นแค่ "เป้าหมาย" ที่ server ตรวจซ้ำทุกครั้ง
// สวิตช์ปิด (GUILD_ENABLED=false) = ตอบ DISABLED ทันทีก่อนทำอะไรทั้งนั้น ไม่เรียก GuildStore เลย (ไม่แตะ D1)
import { NAME_RE } from "../../../shared/constants";
import { isBadName } from "../badWords";
import {
  GUILD_ENABLED, GUILD_ID_MAX_LEN, GUILD_INVITE_RATE, GUILD_INVITE_TTL_MS, GUILD_MAX_MEMBERS, GUILD_MIN_LEVEL, GUILD_NOTICE_MAX, GUILD_OFFICER_MAX,
  type GuildErrorCode, type GuildRole,
} from "../../../shared/guildConfig";
import type { ChatServerMsg, GuildInviteView, GuildMemberView, GuildView } from "../../../shared/protocol";
import type { PlayerInfo } from "./engine";

export interface UserRow { id: string; name: string; level: number }
export interface GuildRow { id: string; name: string; leader: string; notice: string; createdAt: number }
export interface MemberRow { id: string; name: string; level: number; role: GuildRole; joinedAt: number }
export interface InviteRow { guildId: string; guildName: string; fromName: string | null; createdAt: number }
export interface GuildStore {
  userByName(name: string): Promise<UserRow | null>;
  userById(id: string): Promise<UserRow | null>;
  membership(uid: string): Promise<{ guildId: string; role: GuildRole } | null>;
  guild(id: string): Promise<GuildRow | null>;
  guildByName(name: string): Promise<GuildRow | null>;
  createGuild(id: string, name: string, leader: string, now: number): Promise<boolean>;
  addMember(guildId: string, uid: string, max: number, now: number): Promise<boolean>;
  removeMember(uid: string, guildId: string): Promise<boolean>;
  setRole(uid: string, guildId: string, role: GuildRole): Promise<boolean>;
  transferLeader(guildId: string, from: string, to: string): Promise<boolean>;
  setNotice(guildId: string, text: string): Promise<boolean>;
  disband(guildId: string, leader: string): Promise<boolean>;
  members(guildId: string): Promise<MemberRow[]>;
  countMembers(guildId: string): Promise<number>;
  countOfficers(guildId: string): Promise<number>;
  insertInvite(guildId: string, uid: string, inviter: string, now: number): Promise<boolean>;
  invite(guildId: string, uid: string): Promise<{ createdAt: number } | null>;
  deleteInvite(guildId: string, uid: string): Promise<boolean>;
  deleteInvitesOf(uid: string): Promise<void>;
  purgeStale(uid: string, cutoff: number): Promise<void>;
  invitesOf(uid: string): Promise<InviteRow[]>;
}
export interface GuildDeps {
  now(): number;
  store: GuildStore;
  /** ผู้เล่นที่ต่อ /chat อยู่ตอนนี้ — ไม่ต่อ = undefined = ออฟไลน์ */
  player(userId: string): PlayerInfo | undefined;
  classOf?(userId: string): string | undefined;
  newId?(): string;
  /** เตะสำเร็จ: ลงบันทึกความเคลื่อนไหวของกิลด์ (guild2 · guild_log) — เดิมไม่บันทึก ผู้ถูกเตะเข้าใจว่า "เด้งออกเอง" (ผู้เล่นแจ้ง 2026-11-04) */
  onKicked?(guildId: string, targetName: string, byUid: string): Promise<void>;
}
export interface GuildOut { to: string; msg: ChatServerMsg }
export type GuildResult = { ok: false; code: GuildErrorCode; extra?: Record<string, unknown> } | { ok: true; out: GuildOut[] };

const fail = (code: GuildErrorCode, extra?: Record<string, unknown>): GuildResult => ({ ok: false, code, extra });
const validId = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.length <= GUILD_ID_MAX_LEN;
const RANK: Record<GuildRole, number> = { leader: 3, officer: 2, member: 1 };
/** ตัดอักขระควบคุม/ช่องว่างซ้อน (ประกาศกิลด์) */
export const cleanNotice = (s: string): string => s.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, GUILD_NOTICE_MAX);

interface GCache { row: GuildRow; members: MemberRow[] }

export class GuildEngine {
  private enabled: boolean;
  private userGuild = new Map<string, string | null>();     // เฉพาะคนที่ต่ออยู่: uid → guildId (null = ไม่มีกิลด์)
  private invites = new Map<string, GuildInviteView[]>();   // uid → คำเชิญรอตอบ
  private guilds = new Map<string, GCache>();               // guildId → ข้อมูลกิลด์ (เฉพาะกิลด์ที่มีสมาชิกต่ออยู่)
  private lastSig = new Map<string, string>();
  private rate = new Map<string, number[]>();
  private tails = new Map<string, Promise<void>>();

  constructor(private deps: GuildDeps, opts: { enabled?: boolean } = {}) { this.enabled = opts.enabled ?? GUILD_ENABLED; }

  isEnabled(): boolean { return this.enabled; }
  /** userId ของสมาชิกทุกคนในกิลด์เดียวกับ uid (รวมตัวเอง · ไม่อยู่กิลด์/ปิดสวิตช์ = null) — ใช้กับช่องแชทกิลด์ */
  membersOf(uid: string): string[] | null {
    if (!this.enabled) return null;
    const gid = this.userGuild.get(uid); const g = gid ? this.guilds.get(gid) : undefined;
    return g ? g.members.map((m) => m.id) : null;
  }
  guildIdOf(uid: string): string | null { return this.enabled ? this.userGuild.get(uid) ?? null : null; }
  /** กิลด์ส่วนขยาย (guild2.ts) เพิ่ม/ลบสมาชิกเองแล้วต้องให้ v1 โหลดแคชใหม่ + ส่ง guild_state ซ้ำ */
  async refreshFor(uids: string[], gids: string[]): Promise<GuildOut[]> { return this.enabled ? this.refresh(uids, gids) : []; }

  private async lock<T>(keys: string[], fn: () => Promise<T>): Promise<T> {
    const ks = [...new Set(keys)].sort();
    const prev = ks.map((k) => this.tails.get(k) ?? Promise.resolve());
    let release!: () => void;
    const mine = new Promise<void>((r) => { release = r; });
    for (const k of ks) this.tails.set(k, mine);
    await Promise.all(prev);
    try { return await fn(); } finally { release(); for (const k of ks) if (this.tails.get(k) === mine) this.tails.delete(k); }
  }

  // ---------------- สถานะที่ส่งให้ client ----------------
  private view(uid: string): { guild: GuildView | null; invites: GuildInviteView[] } | null {
    if (!this.userGuild.has(uid)) return null;
    const gid = this.userGuild.get(uid), g = gid ? this.guilds.get(gid) : undefined;
    const invites = this.invites.get(uid) ?? [];
    if (!g) return { guild: null, invites };
    const me = g.members.find((m) => m.id === uid);
    if (!me) return { guild: null, invites };
    const members: GuildMemberView[] = g.members.map((m) => {
      const live = this.deps.player(m.id), cls = this.deps.classOf?.(m.id);
      return { id: m.id, name: live?.name ?? m.name, level: live?.level ?? m.level, role: m.role, online: !!live, map: live ? live.map : null, joinedAt: m.joinedAt, ...(cls ? { cls } : {}) };
    });
    members.sort((a, b) => RANK[b.role] - RANK[a.role] || Number(b.online) - Number(a.online) || a.name.localeCompare(b.name, "th"));
    return { guild: { id: g.row.id, name: g.row.name, notice: g.row.notice, leader: g.row.leader, members, max: GUILD_MAX_MEMBERS, officerMax: GUILD_OFFICER_MAX, myRole: me.role, createdAt: g.row.createdAt }, invites };
  }
  private push(uid: string, force: boolean): GuildOut[] {
    const v = this.view(uid); if (!v || !this.deps.player(uid)) return [];
    const sig = JSON.stringify(v);
    if (!force && this.lastSig.get(uid) === sig) return [];
    this.lastSig.set(uid, sig);
    return [{ to: uid, msg: { t: "guild_state", guild: v.guild, invites: v.invites } }];
  }
  private pushGuild(gid: string, force: boolean): GuildOut[] {
    const g = this.guilds.get(gid); if (!g) return [];
    const out: GuildOut[] = [];
    for (const m of g.members) out.push(...this.push(m.id, force));
    return out;
  }
  private async reloadGuild(gid: string): Promise<void> {
    const row = await this.deps.store.guild(gid);
    if (!row) { this.guilds.delete(gid); return; }
    this.guilds.set(gid, { row, members: await this.deps.store.members(gid) });
  }
  private async reloadUser(uid: string): Promise<void> {
    const now = this.deps.now();
    await this.deps.store.purgeStale(uid, now - GUILD_INVITE_TTL_MS);
    const ms = await this.deps.store.membership(uid);
    this.userGuild.set(uid, ms?.guildId ?? null);
    this.invites.set(uid, (await this.deps.store.invitesOf(uid)).map((r) => ({ guildId: r.guildId, guildName: r.guildName, from: r.fromName ?? "?", at: r.createdAt })));
  }
  /** สลับตัวละคร (ChatHub.guildReload): สมาชิกภาพของบัญชีนี้เปลี่ยนนอกระบบกิลด์ → โหลดแคชใหม่ */
  async reload(uid: string, gids: string[]): Promise<GuildOut[]> { return await this.refresh([uid], gids); }
  /** โหลดใหม่ให้คนที่ต่ออยู่ + กิลด์ที่เกี่ยวข้อง แล้วส่งสถานะ (force) */
  private async refresh(uids: string[], gids: string[]): Promise<GuildOut[]> {
    const online = [...new Set(uids)].filter((u) => this.userGuild.has(u));
    for (const u of online) await this.reloadUser(u);
    const all = new Set(gids);
    for (const u of online) { const g = this.userGuild.get(u); if (g) all.add(g); }
    for (const g of all) await this.reloadGuild(g);
    const out: GuildOut[] = [];
    for (const u of online) out.push(...this.push(u, true));
    for (const g of all) out.push(...this.pushGuild(g, true));
    this.gcGuilds();
    return out;
  }
  private gcGuilds() {
    const used = new Set([...this.userGuild.values()].filter(Boolean) as string[]);
    for (const g of [...this.guilds.keys()]) if (!used.has(g)) this.guilds.delete(g);
  }

  // ---------------- เหตุการณ์การเชื่อมต่อ ----------------
  async onConnect(uid: string): Promise<GuildOut[]> {
    if (!this.enabled) return [];
    try {
      await this.reloadUser(uid);
      const gid = this.userGuild.get(uid); if (gid) await this.reloadGuild(gid);
    } catch { return []; }
    const gid = this.userGuild.get(uid);
    return [...this.push(uid, true), ...(gid ? this.pushGuild(gid, false) : [])];
  }
  onDisconnect(uid: string): GuildOut[] {
    if (!this.enabled) return [];
    const gid = this.userGuild.get(uid);
    this.userGuild.delete(uid); this.invites.delete(uid); this.lastSig.delete(uid);
    const out = gid ? this.pushGuild(gid, false) : [];
    this.gcGuilds();
    const now = this.deps.now(), hist = (this.rate.get(uid) ?? []).filter((t) => now - t < GUILD_INVITE_RATE.windowMs);
    if (hist.length) this.rate.set(uid, hist); else this.rate.delete(uid);
    return out;
  }
  /** เลเวล/แมพ/ออนไลน์ของ uid เปลี่ยน: เพื่อนร่วมกิลด์เห็นค่าใหม่ (ส่งเฉพาะคนที่สถานะเปลี่ยนจริง) */
  onPresence(uid: string): GuildOut[] {
    if (!this.enabled) return [];
    const gid = this.userGuild.get(uid);
    return gid ? this.pushGuild(gid, false) : [];
  }

  // ---------------- คำสั่งของผู้เล่น ----------------
  async handle(uid: string, m: { t?: unknown; [k: string]: unknown }): Promise<GuildResult> {
    if (!this.enabled) return fail("DISABLED");
    if (!this.deps.player(uid)) return fail("BAD_REQUEST");
    try {
      if (!this.userGuild.has(uid)) await this.reloadUser(uid);
      switch (m.t) {
        case "guild_get": return await this.get(uid);
        case "guild_create": return await this.create(uid, m.name);
        case "guild_invite": return await this.inviteBy(uid, m.name);
        case "guild_accept": return await this.accept(uid, m.id);
        case "guild_decline": return await this.decline(uid, m.id);
        case "guild_leave": return await this.leave(uid);
        case "guild_kick": return await this.kick(uid, m.id);
        case "guild_promote": return await this.setRole(uid, m.id, "officer");
        case "guild_demote": return await this.setRole(uid, m.id, "member");
        case "guild_leader": return await this.transfer(uid, m.id);
        case "guild_notice": return await this.notice(uid, m.text);
        case "guild_disband": return await this.disband(uid);
        default: return fail("BAD_REQUEST");
      }
    } catch { return fail("BUSY"); }
  }

  /** กิลด์ปัจจุบันของ uid + บทบาท จากฐานข้อมูลจริง (ไม่เชื่อแคช) */
  private async mine(uid: string): Promise<{ guildId: string; role: GuildRole } | null> { return await this.deps.store.membership(uid); }
  private ok(out: GuildOut[], what: Extract<ChatServerMsg, { t: "guild_ok" }>["what"], uid: string, name?: string): GuildResult {
    return { ok: true, out: [{ to: uid, msg: { t: "guild_ok", what, ...(name ? { name } : {}) } }, ...out] };
  }

  private async get(uid: string): Promise<GuildResult> {
    const out = await this.refresh([uid], []);
    return { ok: true, out: out.length ? out : this.push(uid, true) };
  }

  private async create(uid: string, nameRaw: unknown): Promise<GuildResult> {
    if (typeof nameRaw !== "string") return fail("BAD_REQUEST");
    const name = nameRaw.trim();
    if (!NAME_RE.test(name)) return fail("BAD_REQUEST");
    if (isBadName(name)) return fail("BAD_NAME");
    const me = await this.deps.store.userById(uid);
    if (!me) return fail("NOT_FOUND");
    if ((this.deps.player(uid)?.level ?? me.level) < GUILD_MIN_LEVEL) return fail("LEVEL", { min: GUILD_MIN_LEVEL });
    return this.lock([uid, `n:${name.toLowerCase()}`], async (): Promise<GuildResult> => {
      const store = this.deps.store;
      if (await this.mine(uid)) return fail("ALREADY_IN_GUILD");
      if (await store.guildByName(name)) return fail("NAME_TAKEN");
      const id = (this.deps.newId ?? (() => (globalThis as unknown as { crypto: { randomUUID(): string } }).crypto.randomUUID()))();
      if (!(await store.createGuild(id, name, uid, this.deps.now()))) return fail("NAME_TAKEN");
      await store.deleteInvitesOf(uid);
      return this.ok(await this.refresh([uid], [id]), "created", uid, name);
    });
  }

  private async inviteBy(uid: string, nameRaw: unknown): Promise<GuildResult> {
    if (typeof nameRaw !== "string") return fail("BAD_REQUEST");
    const n = nameRaw.trim();
    if (!NAME_RE.test(n)) return fail("BAD_REQUEST");
    const now = this.deps.now();
    const hist = (this.rate.get(uid) ?? []).filter((t) => now - t < GUILD_INVITE_RATE.windowMs);
    if (hist.length >= GUILD_INVITE_RATE.max) { this.rate.set(uid, hist); return fail("RATE_LIMITED", { retryAfter: GUILD_INVITE_RATE.windowMs - (now - hist[0]) }); }
    hist.push(now); this.rate.set(uid, hist);
    const ms = await this.mine(uid);
    if (!ms) return fail("NOT_IN_GUILD");
    if (RANK[ms.role] < RANK.officer) return fail("NOT_ALLOWED");
    const target = await this.deps.store.userByName(n);
    if (!target) return fail("NOT_FOUND");
    if (target.id === uid) return fail("SELF");
    return this.lock([ms.guildId, target.id], async (): Promise<GuildResult> => {
      const store = this.deps.store, t = this.deps.now();
      const again = await this.mine(uid);
      if (!again || again.guildId !== ms.guildId || RANK[again.role] < RANK.officer) return fail("NOT_ALLOWED");
      if (await this.mine(target.id)) return fail("TARGET_IN_GUILD");
      if ((await store.countMembers(ms.guildId)) >= GUILD_MAX_MEMBERS) return fail("GUILD_FULL", { max: GUILD_MAX_MEMBERS });
      const old = await store.invite(ms.guildId, target.id);
      if (old && t - old.createdAt < GUILD_INVITE_TTL_MS) return fail("ALREADY_INVITED");
      if (old) await store.deleteInvite(ms.guildId, target.id);
      if (!(await store.insertInvite(ms.guildId, target.id, uid, t))) return fail("BUSY");
      return this.ok(await this.refresh([uid, target.id], [ms.guildId]), "invited", uid, target.name);
    });
  }

  private async accept(uid: string, guildId: unknown): Promise<GuildResult> {
    if (!validId(guildId)) return fail("BAD_REQUEST");
    return this.lock([uid, guildId], async (): Promise<GuildResult> => {
      const store = this.deps.store, t = this.deps.now();
      if (await this.mine(uid)) return fail("ALREADY_IN_GUILD");
      const inv = await store.invite(guildId, uid);
      if (!inv) return fail("NO_INVITE");
      if (t - inv.createdAt >= GUILD_INVITE_TTL_MS) { await store.deleteInvite(guildId, uid); await this.refresh([uid], []); return fail("NO_INVITE"); }
      const g = await store.guild(guildId);
      if (!g) { await store.deleteInvite(guildId, uid); await this.refresh([uid], []); return fail("NO_INVITE"); }
      if (!(await store.addMember(guildId, uid, GUILD_MAX_MEMBERS, t))) { await this.refresh([uid], [guildId]); return fail((await this.mine(uid)) ? "ALREADY_IN_GUILD" : "GUILD_FULL", { max: GUILD_MAX_MEMBERS }); }
      await store.deleteInvitesOf(uid);   // เข้ากิลด์แล้ว คำเชิญที่เหลือทั้งหมดเป็นโมฆะ
      return this.ok(await this.refresh([uid], [guildId]), "accepted", uid, g.name);
    });
  }

  private async decline(uid: string, guildId: unknown): Promise<GuildResult> {
    if (!validId(guildId)) return fail("BAD_REQUEST");
    return this.lock([uid, guildId], async (): Promise<GuildResult> => {
      if (!(await this.deps.store.deleteInvite(guildId, uid))) return fail("NO_INVITE");
      return this.ok(await this.refresh([uid], []), "declined", uid);
    });
  }

  private async leave(uid: string): Promise<GuildResult> {
    const ms = await this.mine(uid);
    if (!ms) return fail("NOT_IN_GUILD");
    return this.lock([ms.guildId, uid], async (): Promise<GuildResult> => {
      const cur = await this.mine(uid);
      if (!cur || cur.guildId !== ms.guildId) return fail("NOT_IN_GUILD");
      if (cur.role === "leader") return fail("LEADER_MUST_TRANSFER");   // หัวหน้าต้องโอนตำแหน่งหรือยุบกิลด์ก่อน
      if (!(await this.deps.store.removeMember(uid, ms.guildId))) return fail("NOT_IN_GUILD");
      return this.ok(await this.refresh([uid], [ms.guildId]), "left", uid);
    });
  }

  private async kick(uid: string, target: unknown): Promise<GuildResult> {
    if (!validId(target)) return fail("BAD_REQUEST");
    if (target === uid) return fail("SELF");
    const ms = await this.mine(uid);
    if (!ms) return fail("NOT_IN_GUILD");
    if (RANK[ms.role] < RANK.officer) return fail("NOT_ALLOWED");
    return this.lock([ms.guildId, target], async (): Promise<GuildResult> => {
      const store = this.deps.store;
      const a = await this.mine(uid), b = await this.mine(target);
      if (!a || a.guildId !== ms.guildId || RANK[a.role] < RANK.officer) return fail("NOT_ALLOWED");
      if (!b || b.guildId !== ms.guildId) return fail("NOT_FOUND");
      if (RANK[b.role] >= RANK[a.role]) return fail("NOT_ALLOWED");   // เตะได้เฉพาะคนที่ตำแหน่งต่ำกว่า
      const name = (await store.userById(target))?.name;
      const gname = this.guilds.get(ms.guildId)?.row.name ?? (await store.guild(ms.guildId))?.name;
      if (!(await store.removeMember(target, ms.guildId))) return fail("NOT_FOUND");
      await this.deps.onKicked?.(ms.guildId, name ?? "?", uid).catch(() => undefined);
      const r = this.ok(await this.refresh([uid, target], [ms.guildId]), "kicked", uid, name);
      // ผู้ถูกเตะที่ออนไลน์: แจ้งตรง ๆ (เดิมหน้าต่างกิลด์ว่างเงียบ ๆ แล้วป้ายหน้าชื่อหายตอนเปลี่ยนแมพ = ดูเหมือนเด้งออกเอง)
      if (r.ok && this.deps.player(target)) r.out.push({ to: target, msg: { t: "guild_ok", what: "removed", ...(gname ? { name: gname } : {}) } });
      return r;
    });
  }

  private async setRole(uid: string, target: unknown, role: "officer" | "member"): Promise<GuildResult> {
    if (!validId(target)) return fail("BAD_REQUEST");
    if (target === uid) return fail("SELF");
    const ms = await this.mine(uid);
    if (!ms) return fail("NOT_IN_GUILD");
    if (ms.role !== "leader") return fail("NOT_ALLOWED");
    return this.lock([ms.guildId, target], async (): Promise<GuildResult> => {
      const store = this.deps.store;
      const a = await this.mine(uid), b = await this.mine(target);
      if (!a || a.guildId !== ms.guildId || a.role !== "leader") return fail("NOT_ALLOWED");
      if (!b || b.guildId !== ms.guildId) return fail("NOT_FOUND");
      if (role === "officer" && b.role === "member" && (await store.countOfficers(ms.guildId)) >= GUILD_OFFICER_MAX) return fail("OFFICER_LIMIT", { max: GUILD_OFFICER_MAX });
      if (!(await store.setRole(target, ms.guildId, role))) return fail("BAD_REQUEST");
      const name = (await store.userById(target))?.name;
      return this.ok(await this.refresh([uid, target], [ms.guildId]), role === "officer" ? "promoted" : "demoted", uid, name);
    });
  }

  private async transfer(uid: string, target: unknown): Promise<GuildResult> {
    if (!validId(target)) return fail("BAD_REQUEST");
    if (target === uid) return fail("SELF");
    const ms = await this.mine(uid);
    if (!ms) return fail("NOT_IN_GUILD");
    if (ms.role !== "leader") return fail("NOT_ALLOWED");
    return this.lock([ms.guildId, target], async (): Promise<GuildResult> => {
      const b = await this.mine(target);
      if (!b || b.guildId !== ms.guildId) return fail("NOT_FOUND");
      const name = (await this.deps.store.userById(target))?.name;
      if (!(await this.deps.store.transferLeader(ms.guildId, uid, target))) return fail("NOT_ALLOWED");
      return this.ok(await this.refresh([uid, target], [ms.guildId]), "leader", uid, name);
    });
  }

  private async notice(uid: string, text: unknown): Promise<GuildResult> {
    if (typeof text !== "string") return fail("BAD_REQUEST");
    const ms = await this.mine(uid);
    if (!ms) return fail("NOT_IN_GUILD");
    if (RANK[ms.role] < RANK.officer) return fail("NOT_ALLOWED");
    const clean = cleanNotice(text);
    return this.lock([ms.guildId], async (): Promise<GuildResult> => {
      if (!(await this.deps.store.setNotice(ms.guildId, clean))) return fail("NOT_IN_GUILD");
      return this.ok(await this.refresh([uid], [ms.guildId]), "notice", uid);
    });
  }

  private async disband(uid: string): Promise<GuildResult> {
    const ms = await this.mine(uid);
    if (!ms) return fail("NOT_IN_GUILD");
    if (ms.role !== "leader") return fail("NOT_ALLOWED");
    return this.lock([ms.guildId], async (): Promise<GuildResult> => {
      const members = (await this.deps.store.members(ms.guildId)).map((m) => m.id);
      const g = await this.deps.store.guild(ms.guildId);
      if (!(await this.deps.store.disband(ms.guildId, uid))) return fail("NOT_ALLOWED");
      this.guilds.delete(ms.guildId);
      return this.ok(await this.refresh(members, []), "disbanded", uid, g?.name);
    });
  }
}
