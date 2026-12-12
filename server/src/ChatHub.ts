import { DurableObject } from "cloudflare:workers";
import { MAPS } from "../../shared/map";
import { PK_CHANNEL, leastChannel, parseRoom, pickChannel, roomCapOf } from "../../shared/channelConfig";   // นับคนถึงช่อง PK (ช่องปกติเลือกเฉพาะ 1..CHANNEL_COUNT ใน pickChannel)
import { ADMIN_MUTE_MAX_MIN, HISTORY_ON_JOIN, PARTY_ENABLED, PARTY_MAX, type ChatErrorCode, type WhisperFrom } from "../../shared/chatConfig";
import { TOWER_ASSIGN_IDLE_MS, TOWER_RANK_KEEP, TOWER_RANK_TOP } from "../../shared/tower";
import { DUNGEON_PASS_MS } from "../../shared/dungeon";
import type { DgRoomRow } from "../../shared/protocol";
import { DgRoomEngine, type DgRes } from "./dgRoomEngine";
import { DgRankBoard } from "./dgRank";
import RELEASE from "../../shared/data/release.json";
import type { ChatClientMsg, ChatLine, ChatServerMsg } from "../../shared/protocol";
import { BAD_ALLOW, BAD_WORDS, isBadName } from "./badWords";
import { ChatEngine, type ItemSnap, type PlayerInfo } from "./chat/engine";
import { PartyEngine, type PartyResult } from "./chat/party";
import { FriendsEngine, type FriendOut } from "./chat/friends";
import { createFriendStore } from "./chat/friendsStore";
import { GuildEngine, type GuildOut } from "./chat/guild";
import { createGuildStore, type GuildDb } from "./chat/guildStore";
import { Guild2Engine, type Out2 } from "./chat/guild2";
import { ProfileEngine, createProfileStore } from "./chat/profileRank";
import { loadProfile2, loadPower, loadPowers } from "./chat/profileDetail";
import { RankEngine } from "./chat/rankBoards";
import { RdHub } from "./chat/rdHub";
import { createRdStore } from "./rdStore";
import { GsHub, type GsAliveInfo, type GsResultIn, type GsResultOut } from "./chat/gsHub";
import { createGsStore } from "./gsStore";
import type { GsPass, GsPerks } from "../../shared/guildSiege";
import type { RdMatch } from "../../shared/protocol";
import { WbAgg, type WbDelta, type WbSyncResult } from "./wbShared";
import { RANKING_ENABLED } from "../../shared/profileConfig";
import { rankWeek, weekResetAt } from "../../shared/rankConfig";
import { GUILD_ENABLED } from "../../shared/guildConfig";
import * as store from "./chat/store";
import type { Env } from "./index";
import { COMBAT_KEEP_MS, HUB_BOOT_GATE_MS, JOIN_LOCK_MS, joinBootGate, type CombatStash } from "./sessionLock";

/**
 * แชททั้งเกม: Durable Object ตัวเดียว ถือ socket แชท (/chat) ของทุกคน (แยกจาก socket แมพ จึงไม่หลุดตอนวาป)
 * กติกาทุกข้ออยู่ใน chat/engine.ts · ตัวตนมาจาก Worker (ตรวจ token แล้ว) · เลเวล/แมพ/ไอเทมมาจาก MapRoom (แหล่งความจริง) ไม่ใช่จาก client
 * ใช้ socket แบบไม่ hibernate เพื่อให้ ring buffer (ประวัติ/บริบทรายงาน) อยู่ในหน่วยความจำตลอดที่มีคนต่ออยู่
 */
/** คำสั่งกิลด์ที่ทำให้สิทธิ์ศึกชิงเมืองเปลี่ยน (สมาชิกภาพ/ตำแหน่ง) */
const GS_GUILD_ACTS = new Set<string>(["guild_leave", "guild_kick", "guild_accept", "guild_promote", "guild_demote", "guild_leader", "guild_disband", "guild2_join", "guild2_app"]);
const MSG_LIMIT = { count: 30, windowMs: 10_000 };   // กัน socket ส่งคำสั่งรัว ๆ (ทุกชนิดข้อความ)
const MAX_FRAME = 2000;
const DAY = 86_400_000;

/** อันดับหอคอยรายสัปดาห์ 1 แถว (ChatHub storage "towerRank") */
interface TowerRankRec { uid: string; name: string; cls: string | null; level: number; best: number; ms: number; at: number; wk: number }
/** ร่องรอยแครชบันทึกลง storage ไม่ถี่กว่านี้ */
export const CRASH_SAVE_MS = 30_000;
/** บัญชีเดียวต่อ /chat ได้ไม่ถี่กว่านี้ */
export const CHAT_CONNECT_MIN_MS = 2000;
/** ส่งจำนวนออนไลน์ (chat_online) ให้ทุกคนไม่ถี่กว่านี้ */
export const ONLINE_PUSH_MS = 1000;
export class ChatHub extends DurableObject<Env> {
  private socks = new Map<string, WebSocket>();        // userId → socket
  private presence = new Map<string, PlayerInfo>();    // userId → เลเวล/แมพ (MapRoom แจ้งผ่าน presence())
  private frames = new Map<WebSocket, number[]>();
  private lastPurge = 0;
  private engine: ChatEngine;
  private party: PartyEngine;
  private rank: RankEngine;   // อันดับ 5 แท็บ + หัวใจ + รางวัลรายสัปดาห์ (shared/rankConfig.ts)
  private profile: ProfileEngine;   // โปรไฟล์ + อันดับ (ปิดอยู่จน PROFILE_ENABLED / RANKING_ENABLED · shared/profileConfig.ts)
  private guild2: Guild2Engine;   // กิลด์ส่วนขยาย (ปิดอยู่จน GUILD_V2_ENABLED · shared/guildConfig.ts)
  private guild: GuildEngine;   // ระบบกิลด์ (ปิดอยู่จน GUILD_ENABLED · shared/guildConfig.ts)
  private friends: FriendsEngine;   // ระบบเพื่อน (ปิดอยู่จน FRIENDS_ENABLED · shared/friendsConfig.ts)
  private partyTimer: ReturnType<typeof setInterval> | null = null;
  private rd: RdHub;   // ดวล 1v1 จัดอันดับ: คิว · คำท้า · สิทธิ์ห้องดวล · ผล/แต้ม (server/src/chat/rdHub.ts)
  private gs: GsHub;   // ศึกชิงเมือง: ลงชื่อ · ตารางศึก · สิทธิ์ห้อง · ผล/เหรียญ/เจ้าเมือง · ร้าน (server/src/chat/gsHub.ts)

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.party = new PartyEngine({
      now: () => Date.now(),
      player: (u) => (this.socks.has(u) ? this.presence.get(u) : undefined),
      byName: (n) => this.online().find((p) => p.name.toLowerCase() === n.toLowerCase()),
      isBlocked: (r, snd) => this.engine.isBlocked(r, snd),
    });
    // ปาตี้รอด deploy/รีสตาร์ต: อ่านกลับจาก storage ก่อนรับข้อความใด ๆ (ทุกคนได้เวลา grace ต่อ socket แชทใหม่)
    void ctx.blockConcurrencyWhile(async () => {
      try { this.party.importState(await ctx.storage.get("party")); this.partyTimerSync(); } catch (e) { console.warn("[party] โหลดปาตี้ที่บันทึกไว้ไม่ได้ (เริ่มว่าง)", String(e)); }
    });
    this.rank = new RankEngine({
      now: () => Date.now(), db: env.DB as never,
      isFriend: (a, b) => this.friends.isFriend(a, b),
      tower: (wk) => this.towerRankSorted(wk).map((r) => ({ userId: r.uid, name: r.name, cls: r.cls, level: r.level, best: r.best, ms: r.ms, at: r.at })),
      power: (uid, level) => loadPower(env.DB as never, uid, level),
      powers: (who) => loadPowers(env.DB as never, who),
      save: (key, value) => { void this.ctx.storage.put(key, value).catch(() => {}); },
      mail: async (rows) => {
        const now = Date.now();
        for (let i = 0; i < rows.length; i += 50) {
          await env.DB.batch(rows.slice(i, i + 50).map((r) => env.DB.prepare("INSERT INTO market_mail (user_id, kind, item, qty, inst, money, note, created_at) VALUES (?, 'reward', ?, ?, NULL, ?, ?, ?)").bind(r.userId, r.item, r.qty, r.money, r.note, now)));
        }
      },
    });
    // อันดับ: อ่านหัวใจ/ภาพอันดับรอบก่อน/อันดับหอคอยกลับจาก storage ก่อนรับข้อความ + ตั้งปลุกตอนจบสัปดาห์ (แจกรางวัลทางจดหมาย)
    if (RANKING_ENABLED) void ctx.blockConcurrencyWhile(async () => {
      try {
        this.rank.ledger.importState(await ctx.storage.get("rankHearts"));
        this.rank.importBase(await ctx.storage.get("rankBase"));
        await this.loadTowerRank();
        if ((await ctx.storage.getAlarm()) === null) await ctx.storage.setAlarm(weekResetAt(Date.now()) + 60_000);
      } catch (e) { console.warn("[rank] โหลดสถานะอันดับไม่ได้ (เริ่มว่าง)", String(e)); }
    });
    this.friends = new FriendsEngine({
      now: () => Date.now(),
      store: createFriendStore(env.DB as never),
      player: (u) => (this.socks.has(u) ? this.presence.get(u) : undefined),
      classOf: (u) => this.presence.get(u)?.cls,   // อาชีพในรายชื่อเพื่อน (MapRoom ส่งมากับ presence เมื่อสวิตช์อาชีพเปิด)
    });
    this.guild = new GuildEngine({
      now: () => Date.now(),
      store: createGuildStore(env.DB as never),
      player: (u) => (this.socks.has(u) ? this.presence.get(u) : undefined),
      classOf: (u) => this.presence.get(u)?.cls,
      onKicked: (g, t, by) => this.guild2.logKick(g, t, by),   // เตะ = ลงความเคลื่อนไหวกิลด์ (guild2 สร้างทีหลัง เรียกตอนเตะจริงเท่านั้น)
    });
    this.guild2 = new Guild2Engine({
      now: () => Date.now(), db: env.DB as unknown as GuildDb, v1: createGuildStore(env.DB as never), engine: this.guild,
      player: (u) => (this.socks.has(u) ? this.presence.get(u) : undefined),
    });
    this.profile = new ProfileEngine({ now: () => Date.now(), hearts: (to, from) => ({ n: this.rank?.ledger.count(to, 2, Date.now()) ?? 0, sent: this.rank?.ledger.sentThisWeek(from, to, Date.now()) ?? false }), store: createProfileStore(env.DB as never), online: (u) => this.socks.has(u), guildsOn: GUILD_ENABLED, rank: this.rank,
      detail: (uid, level, cls) => { const room = this.socks.has(uid) ? this.presence.get(uid)?.map : undefined; return loadProfile2(env.DB as never, uid, level, cls, room ? MAPS[parseRoom(room).map]?.name ?? null : null); },
    });
    const rdRoom = (room: string) => this.env.MAP_ROOM.get(this.env.MAP_ROOM.idFromName(room)) as unknown as { rdCheck(u: string): Promise<string | null>; rdPull(u: string, m: RdMatch, side: "red" | "blue"): Promise<boolean>; rdAbort(u: string): Promise<void> };
    this.rd = new RdHub({
      now: () => Date.now(), store: createRdStore(env.DB as never),
      online: (u) => { const p = this.socks.has(u) ? this.presence.get(u) : undefined; return p ? { name: p.name, level: p.level, cls: p.cls ?? null, room: p.map } : null; },
      byName: (n) => this.online().find((p) => p.name.toLowerCase() === n.toLowerCase())?.userId ?? null,
      send: (u, m) => this.sendTo(u, m as ChatServerMsg),
      check: (u, room) => rdRoom(room).rdCheck(u),
      pull: (u, room, m, side) => rdRoom(room).rdPull(u, m, side),
      abort: (u, room) => rdRoom(room).rdAbort(u),
      friends: async (u) => (await createFriendStore(env.DB as never).list(u)).filter((r) => r.status === "accepted").map((r) => r.other),
    });
    const gsRoom = (room: string) => this.env.MAP_ROOM.get(this.env.MAP_ROOM.idFromName(room)) as unknown as { gsCheck(u: string): Promise<string | null>; gsPull(u: string, pass: GsPass): Promise<boolean>; gsRefresh(u: string): Promise<void> };
    this.gs = new GsHub({
      now: () => Date.now(), store: createGsStore(env.DB as never),
      online: (u) => { const p = this.socks.has(u) ? this.presence.get(u) : undefined; return p ? { name: p.name, level: p.level, cls: p.cls ?? null, room: p.map } : null; },
      send: (u, m) => this.sendTo(u, m as ChatServerMsg),
      check: (u, room) => gsRoom(room).gsCheck(u),
      pull: (u, room, pass) => gsRoom(room).gsPull(u, pass),
      refresh: (u, room) => gsRoom(room).gsRefresh(u),
    });
    this.gs.start();   // ตรวจตารางศึกทุก 5 วิ (ไม่แตะฐานข้อมูลจนกว่าจะถึงวันเปิดระบบ)
    this.engine = new ChatEngine({
      now: () => Date.now(),
      player: (u) => (this.socks.has(u) ? this.presence.get(u) : undefined),
      byName: (n) => this.online().find((p) => p.name.toLowerCase() === n.toLowerCase()),
      online: () => this.online(),
      isFriend: (a, b) => this.friends.isFriend(a, b),   // กระซิบ "เฉพาะเพื่อน" ใช้ตารางเพื่อนจริง (ปิดสวิตช์เพื่อน = false เหมือนเดิม)
      partyId: (u) => this.party.partyIdOf(u),
      membersOf: (ch, u) => (ch === "party" ? this.party.membersOf(u) : this.guild.membersOf(u)),   // ช่องกิลด์: สมาชิกกิลด์เดียวกัน (สวิตช์ปิด = null)
      verifyItems: (u, ids) => this.verifyItems(u, ids),
      onSanction: (uid, until, reason, by) => this.recordSanction(uid, until, reason, by),
    }, { badWords: BAD_WORDS, allow: BAD_ALLOW });
  }

  // ---------------- หอคอย 100 ชั้น (shared/tower.ts) ----------------
  /** ผู้เล่นที่ได้รับสิทธิ์เข้าห้องหอคอย: userId → ห้อง + ชั้นเริ่ม (อยู่ในหน่วยความจำ ~30 นาที · หายแล้ว Worker ส่งกลับแมพปกติ) */
  private towerAssign = new Map<string, { inst: string; floor: number; until: number; runAt?: number }>();   // runAt = เวลาเริ่มรอบที่ห้องจับไว้ (ห้องหาย/รีสตาร์ตแล้วกลับมาต่อ = จับเวลาอันดับต่อจากเดิม ไม่เริ่มนับใหม่กลางหอ · ตรวจบั๊ก 2026-11-15)
  /** รหัสรอบเปิดของ ChatHub (เปลี่ยนทุกครั้งที่รีสตาร์ต/อัปเดต = สิทธิ์ห้องหอคอยในหน่วยความจำหายหมด) · ใช้ตัดสินคืนรอบหอคอย */
  private readonly boot = `${Date.now().toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`;
  /** MapRoom ของหัวหน้าเรียกตอนกด "เข้าหอคอย": ตรวจว่าเป็นหัวหน้า (หรือไม่มีปาตี้) แล้วลงทะเบียนห้องใหม่ให้ผู้เข้าร่วม (uids = สมาชิกที่อยู่ห้องเดียวกันและผ่านเกณฑ์) */
  async towerOpen(leader: string, uids: string[], floor: number, solo = false): Promise<{ ok: true; inst: string; boot: string } | { ok: false; text: string }> {
    const members = solo ? [leader] : this.party.membersOf(leader) ?? [leader];
    if (!solo && (this.party.leaderOf(leader) ?? leader) !== leader) return { ok: false, text: "เฉพาะหัวหน้าปาร์ตี้ที่กดเข้าหอคอยได้" };
    if (members.length !== uids.length || !members.every((u) => uids.includes(u))) return { ok: false, text: "สมาชิกปาร์ตี้เปลี่ยนไป ลองใหม่อีกครั้ง" };   // ทุกคนในปาร์ตี้ต้องเข้าพร้อมกัน (ห้ามพาแค่บางคน)
    const now = Date.now();
    const inst = `${now.toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`;
    for (const u of uids) this.towerAssign.set(u, { inst, floor, until: now + TOWER_ASSIGN_IDLE_MS });
    return { ok: true, inst, boot: this.boot };
  }
  /** ปาร์ตี้ของผู้เล่น (สำหรับล็อบบี้หอคอย): หัวหน้า + สมาชิกเรียงตามลำดับเข้า พร้อมชื่อ/เลเวล/อาชีพ/แมพที่อยู่ (room) · ไม่มีปาร์ตี้ = ตัวเองคนเดียว */
  async towerLobby(userId: string): Promise<{ leader: string; members: { userId: string; name: string; level: number; cls: string | null; room: string | null; online: boolean }[] }> {
    const ids = this.party.membersOf(userId) ?? [userId];
    return {
      leader: this.party.leaderOf(userId) ?? userId,
      members: ids.map((u) => { const i = this.presence.get(u); return { userId: u, name: i?.name ?? "?", level: i?.level ?? 0, cls: i?.cls ?? null, room: i?.map ?? null, online: this.socks.has(u) }; }),
    };
  }
  async towerOf(userId: string): Promise<{ inst: string; floor: number; runAt?: number } | null> {
    const a = this.towerAssign.get(userId);
    if (!a) return null;
    if (a.until < Date.now()) { this.towerAssign.delete(userId); return null; }
    return { inst: a.inst, floor: a.floor, ...(a.runAt ? { runAt: a.runAt } : {}) };
  }
  async towerLeft(userId: string): Promise<void> { this.towerAssign.delete(userId); }
  /** ห้องหอคอยยังมีความเคลื่อนไหว (เคลียร์ชั้น/มีคนเข้าห้อง): ต่อเวลาสิทธิ์ · floor = ชั้นที่กลับเข้ามาเล่นต่อได้ถ้าห้องหาย (โปรเซสห้องรีสตาร์ต) */
  async towerTouch(inst: string, uids: string[], floor?: number, runAt?: number): Promise<void> {
    const until = Date.now() + TOWER_ASSIGN_IDLE_MS;
    for (const u of uids) { const a = this.towerAssign.get(u); if (a && a.inst === inst) { a.until = until; if (floor) a.floor = floor; if (runAt && Number.isFinite(runAt)) a.runAt ??= runAt; } }
  }
  /** ตอนเข้าแมพอื่น: ยังมีสิทธิ์ห้องหอคอยไหม + รหัสรอบเปิดของ ChatHub (ไว้ตัดสินคืนรอบ) */
  async towerCheck(userId: string): Promise<{ assigned: boolean; boot: string }> {
    const a = this.towerAssign.get(userId);
    return { assigned: !!a && a.until >= Date.now(), boot: this.boot };
  }

  // ---------------- บันทึกร่องรอยแครชจากเครื่องผู้เล่น (diag kind=crash · ไม่มีข้อมูลส่วนตัว) เก็บ 40 รายการล่าสุด ----------
  // เก็บในหน่วยความจำ บันทึกลง storage ไม่ถี่กว่าทุก CRASH_SAVE_MS (เดิมอ่าน+เขียน ~100KB ทุกคำขอ · ยิงรัว = hub ช้า)
  private crashes: { at: number; d: string }[] | null = null;
  private crashTimer: ReturnType<typeof setTimeout> | null = null;
  private async crashLoad(): Promise<{ at: number; d: string }[]> {
    if (!this.crashes) { const got = ((await this.ctx.storage.get("crashes")) as { at: number; d: string }[] | undefined) ?? []; this.crashes ??= Array.isArray(got) ? got : []; }
    return this.crashes;
  }
  async crashAdd(txt: string): Promise<void> {
    const arr = await this.crashLoad();
    arr.push({ at: Date.now(), d: String(txt).slice(0, 2500) });
    while (arr.length > 40) arr.shift();
    this.crashTimer ??= setTimeout(() => { this.crashTimer = null; if (this.crashes) void this.ctx.storage.put("crashes", this.crashes).catch(() => {}); }, CRASH_SAVE_MS);
  }
  async crashList(): Promise<{ at: number; d: string }[]> { return [...(await this.crashLoad())]; }

  // ---------------- ดันเจี้ยนถ้ำกระจกมายา (shared/dungeon.ts · แบบเดียวกับหอคอย) ----------------
  private dgAssign = new Map<string, { inst: string; until: number; leader: string; members: string[]; dg: string; tier: string }>();
  async dungeonOpen(leader: string, uids: string[], solo = false, dg = "mirror", tier = ""): Promise<{ ok: true; inst: string } | { ok: false; text: string }> {
    const members = solo ? [leader] : this.party.membersOf(leader) ?? [leader];
    if (!solo && (this.party.leaderOf(leader) ?? leader) !== leader) return { ok: false, text: "เฉพาะหัวหน้าปาร์ตี้ที่กดเข้าดันเจี้ยนได้" };
    if (members.length !== uids.length || !members.every((u) => uids.includes(u))) return { ok: false, text: "สมาชิกปาร์ตี้เปลี่ยนไป ลองใหม่อีกครั้ง" };
    const now = Date.now();
    const inst = `${now.toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`;
    for (const u of uids) this.dgAssign.set(u, { inst, until: now + DUNGEON_PASS_MS, leader, members: uids.slice(), dg, tier });   // หัวหน้า/สมาชิก: ห้องบอสใช้ทำปุ่มพร้อม
    this.dgr.opened(this.party.partyIdOf(leader));   // เริ่มเข้าถ้ำแล้ว = ปิดห้องรอ (หายจากรายการ)
    return { ok: true, inst };
  }
  async dungeonOf(userId: string): Promise<{ inst: string; leader: string; members: string[]; dg: string; tier: string } | null> {
    const a = this.dgAssign.get(userId);
    if (!a) return null;
    if (a.until < Date.now()) { this.dgAssign.delete(userId); return null; }
    return { inst: a.inst, leader: a.leader, members: a.members, dg: a.dg, tier: a.tier };
  }
  async dungeonLeft(userId: string): Promise<void> { this.dgAssign.delete(userId); }
  // ---------------- ดวล 1v1 จัดอันดับ (server/src/chat/rdHub.ts) ----------------
  /** Worker: สิทธิ์เข้าห้องดวลของผู้เล่น (null = ไม่มีแมตช์ → ส่งกลับจุดเดิม) */
  async rdOf(userId: string): Promise<{ m: RdMatch; side: "red" | "blue" } | null> { return this.rd.matchOf(userId); }
  /** ห้องดวลตัดสินผล → บันทึกแต้ม/เหรียญ · null = ไม่มีสิทธิ์ (ChatHub รีสตาร์ต) ไม่คิดผล */
  async rdResult(inst: string, winner: string | null, score: string, reason: string, stats: Record<string, { dmg: number; crits: number; pots: number }>) { return this.rd.result(inst, winner, score, reason, stats); }
  async rdCancel(inst: string): Promise<void> { this.rd.cancel(inst); }
  // ---------------- ศึกชิงเมือง (server/src/chat/gsHub.ts) ----------------
  /** Worker: สิทธิ์เข้าห้องศึก (null = ไม่มีแมตช์ → ส่งกลับจุดเดิม quests.gsBack) */
  async gsOf(userId: string): Promise<GsPass | null> { return this.gs.passFor(userId); }
  /** ห้องศึกตัดสินผล → เหรียญ/MVP/สายแข่ง/เจ้าเมือง · เรียกซ้ำด้วย inst เดิม = ผลเดิม · null = ไม่รู้จักแมตช์ */
  async gsResult(r: GsResultIn): Promise<GsResultOut | null> { return this.gs.result(r); }
  /** ห้องแมพ: สิทธิ์/บัฟจากศึกของตัวละครนี้ (เจ้าเมือง ฉายา สาส์นอวยพร) */
  async gsPerks(userId: string): Promise<GsPerks> { return this.gs.perks(userId); }
  /** ห้องเมืองหลัก: ซื้อร้าน NPC ไป spent เบี้ย → ภาษี 2% เข้าแต้มกิลด์เจ้าเมือง */
  async gsTax(userId: string, spent: number): Promise<void> { return this.gs.tax(userId, spent); }
  /** ห้องศึกแจ้งทุก ~10 วิ ระหว่างรอ/สู้ (ห้องยังอยู่ · จำนวนคนแต่ละฝ่าย): ฮับไม่ตัดสินแทนห้องที่ยังส่งสัญญาณ */
  async gsAlive(inst: string, present: { red: number; blue: number }, info?: GsAliveInfo): Promise<void> { return this.gs.aliveBeat(inst, present, info); }
  /** "เล่นอีกรอบ" ในห้องเดิม: ต่ออายุสิทธิ์กลับเข้าห้องของคนที่อยู่ในรอบใหม่ (หลุดแล้วต่อใหม่ได้อีก DUNGEON_PASS_MS) */
  async dungeonRenew(inst: string, uids: string[]): Promise<void> {
    const until = Date.now() + DUNGEON_PASS_MS;
    const base = [...this.dgAssign.values()].find((a) => a.inst === inst);
    if (!base) return;
    for (const u of uids.slice(0, 8)) this.dgAssign.set(u, { ...(this.dgAssign.get(u)?.inst === inst ? this.dgAssign.get(u)! : base), until, members: uids.slice(0, 8) });
  }

  /** จำกัดการย้ายช่องต่อบัญชี (ทุกห้องรวมกัน): ย้ายได้ไม่เกิน CH_SWITCH_MAX ครั้งต่อ CH_SWITCH_WINDOW_MS · คืนเวลาที่ต้องรอ (ms) ถ้าเกิน · กันสคริปต์/บอทย้ายช่องถี่ ๆ */
  private chSwitchLog = new Map<string, number[]>();
  /** ช่องล่าสุดที่เข้าห้องสำเร็จ (ชุด B 2026-11-01): ต่อ socket ใหม่ขอช่องอื่นของแมพเดิม = ต้องผ่านการย้ายช่อง (คูลดาวน์ 3 นาที) ไม่ข้ามด้วยการตัดเน็ต */
  private chLast = new Map<string, { map: string; ch: number; at: number }>();
  /** ย้ายช่องผ่านปุ่ม CH แล้ว: ใบผ่านให้ต่อใหม่เข้าช่องนั้นได้ 60 วิ */
  private chGrant = new Map<string, { ch: number; until: number }>();
  async channelSwitchWait(userId: string, to?: number): Promise<number> {
    const CH_SWITCH_MAX = 1, CH_SWITCH_WINDOW_MS = 3 * 60_000, now = Date.now();   // ผู้ใช้สั่ง 2026-10-21: ย้ายแล้วต้องรอ 3 นาทีถึงย้ายได้อีก (เดิม 3 ครั้ง/5 นาที)
    const log = (this.chSwitchLog.get(userId) ?? []).filter((t) => now - t < CH_SWITCH_WINDOW_MS);
    if (log.length >= CH_SWITCH_MAX) { this.chSwitchLog.set(userId, log); return CH_SWITCH_WINDOW_MS - (now - log[0]); }
    log.push(now); this.chSwitchLog.set(userId, log);
    if (to !== undefined) this.chGrant.set(userId, { ch: to, until: now + 60_000 });
    if (this.chSwitchLog.size > 5000) for (const [k, v] of this.chSwitchLog) if (!v.some((t) => now - t < CH_SWITCH_WINDOW_MS)) this.chSwitchLog.delete(k);
    return 0;
  }

  // ---- ห้องดันเจี้ยน = ปาตี้ + ข้อมูลห้อง · กติกาทั้งหมดอยู่ที่ server/src/dgRoomEngine.ts (แพ็กหน้าต่างดันเจี้ยน 2026-11-03) · MapRoom ตรวจ "อยู่ในล็อบบี้" ก่อนเรียก ----
  private dgEngine?: DgRoomEngine;
  private get dgr(): DgRoomEngine {
    return (this.dgEngine ??= new DgRoomEngine({
      party: this.party, apply: (r, u) => this.applyParty(r, u),
      info: (u) => this.presence.get(u), online: (u) => this.socks.has(u),
      isFriend: (a, b) => this.friends.isFriend(a, b),
      sameGuild: (a, b) => { const g = this.guild.guildIdOf(a); return !!g && g === this.guild.guildIdOf(b); },
      isBad: (t) => isBadName(t), now: () => Date.now(),
    }));
  }
  async dgRoomCreate(uid: string, f: Record<string, unknown>): Promise<DgRes> { return this.dgr.create(uid, f && typeof f === "object" ? f : {}); }
  async dgRoomList(uid: string): Promise<DgRoomRow[]> { return this.dgr.list(uid); }
  async dgRoomJoin(uid: string, code: string | undefined): Promise<DgRes> { return this.dgr.join(uid, code); }
  async dgRoomCancel(uid: string): Promise<DgRes> { return this.dgr.cancel(uid); }
  async dgRoomAnswer(uid: string, who: string, ok: boolean): Promise<DgRes> { return this.dgr.answer(uid, who, ok); }
  async dgRoomDisband(uid: string): Promise<DgRes> { return this.dgr.disband(uid); }
  /** MapRoom แจ้ง: ผู้เล่นออกจากแมพล็อบบี้ดันเจี้ยน (วาป/หลุด/ออกเกม) → ยุบห้องตัวเอง + ยกเลิกคำขอ */
  async dgLobbyLeft(uid: string): Promise<void> { this.dgr.lobbyLeft(uid); }
  async dgRoomInfo(uid: string) { return this.dgr.info(uid); }
  async dgRoomReady(uid: string, on: boolean): Promise<void> { this.dgr.setReady(uid, on); }
  async dgRoomLeave(uid: string): Promise<void> { this.dgr.leave(uid); }

  /** อันดับเคลียร์ดันเจี้ยนเร็วสุดรายสัปดาห์ (server/src/dgRank.ts) · storage "dgRank" */
  private dgRankB = new DgRankBoard();
  private dgRankLoaded: Promise<void> | null = null;
  private loadDgRank(): Promise<void> {
    return (this.dgRankLoaded ??= (async () => {
      try { this.dgRankB.importState(await this.ctx.storage.get("dgRank")); } catch (e) { console.warn("[dungeon] โหลดอันดับไม่ได้ (เริ่มว่าง)", String(e)); }
    })());
  }
  async dgRankSubmit(uid: string, name: string, dg: string, tier: string, ms: number, cls: string[]): Promise<void> {
    await this.loadDgRank();
    if (this.dgRankB.submit(uid, name, dg, tier, ms, Array.isArray(cls) ? cls : [], Date.now())) void this.ctx.storage.put("dgRank", this.dgRankB.exportState()).catch(() => {});
  }
  async dgRankTop(uid: string, dg: string) { await this.loadDgRank(); return this.dgRankB.top(dg, uid, Date.now()); }
  /** อันดับทุกดันในครั้งเดียว (แท็บสถิติ: ทุกดันมีตารางของตัวเอง · ดันที่ยังไม่มีใครเคลียร์ = list ว่าง) */
  async dgRankTopAll(uid: string, dgs: string[]) { await this.loadDgRank(); const now = Date.now(); return Object.fromEntries(dgs.slice(0, 16).map((d) => [d, this.dgRankB.top(String(d), uid, now)])); }

  /** อันดับหอคอยรายสัปดาห์ (ผู้ใช้สั่ง 2026-10-26 "อันดับเคลียร์ไว รีเซ็ตทุก 7 วัน"): userId → ชั้นที่ไปถึงในสัปดาห์นี้ + เวลาที่ใช้ตั้งแต่เข้าชั้น 1 (ms)
   *  เรียง: ชั้นมากกว่าก่อน · ชั้นเท่ากัน = ใช้เวลาน้อยกว่าก่อน · คีย์ "<สัปดาห์>:<userId>" (rankWeek) · เก็บสัปดาห์ก่อนไว้แจกรางวัลตอนจบสัปดาห์ */
  private towerRank = new Map<string, TowerRankRec>();
  private towerRankLoaded: Promise<void> | null = null;
  private towerRankSaving = false;
  // ---------- บอสโลกหลายช่อง (server/src/wbShared.ts · 2026-10-26): เลือดบอสก้อนเดียว + อันดับรวมทุกช่อง ----------
  private wbAgg = new WbAgg();
  private wbLoaded: Promise<void> | null = null;
  private wbSaveAt = 0;
  /** รอบบอสโลกล่าสุดที่จบ (ส่งให้คนที่ต่อแชทเข้ามาทีหลัง) */
  private wbOver: { at: number; outcome: "killed" | "fled" } | null = null;
  private loadWb(): Promise<void> {
    return (this.wbLoaded ??= (async () => {
      try { this.wbAgg.importState(await this.ctx.storage.get("wbAgg")); } catch (e) { console.warn("[world-boss] โหลดสถานะรวมไม่ได้ (เริ่มว่าง)", String(e)); }
    })());
  }
  /** ห้องลานบอส (ทุกช่อง) ส่งดาเมจที่ตีได้มารวม → ได้เลือดบอสรวม/อันดับรวม · บันทึกลง storage ไม่ถี่กว่า 1 วิ (รอดรีสตาร์ต hub) · จบแล้วบันทึกทันที */
  async wbSync(key: string, maxHp: number, endAt: number, room: string, deltas: WbDelta[], ask: string[]): Promise<WbSyncResult> {
    await this.loadWb();
    const now = Date.now(), r = this.wbAgg.sync(key, maxHp, endAt, room, Array.isArray(deltas) ? deltas.slice(0, 500) : [], Array.isArray(ask) ? ask.slice(0, 500) : [], now);
    if (r.ended || now - this.wbSaveAt >= 1000) { this.wbSaveAt = now; void this.ctx.storage.put("wbAgg", this.wbAgg.exportState()).catch(() => {}); }
    if (r.owner) {
      console.info("[world-boss] จบ (รวมทุกช่อง)", key, r.ended, "ร่วมตี", r.total, "ห้องแจกรางวัล", room);
      const at = Number(key.split(":").pop()) || 0;
      this.wbOver = { at, outcome: r.ended! };
      const data = JSON.stringify({ t: "wb_over", at, outcome: r.ended! } satisfies ChatServerMsg);
      for (const sk of this.socks.values()) { try { sk.send(data); } catch { /* closing */ } }   // ทุกคนทั้งเซิร์ฟ: ปิดแถบนับเวลาบอสโลก
    }
    return r;
  }

  private loadTowerRank(): Promise<void> {
    return (this.towerRankLoaded ??= (async () => {
      try {
        const raw = (await this.ctx.storage.get("towerRank")) as [string, TowerRankRec][] | undefined;
        if (Array.isArray(raw)) for (const [k, r] of raw) if (typeof k === "string" && r && typeof r.uid === "string" && Number.isFinite(r.best) && Number.isFinite(r.wk) && Number.isFinite(r.ms)) this.towerRank.set(k, r);   // แบบเก่า (อันดับตลอดกาล ไม่มี wk/ms) = ทิ้ง
      } catch (e) { console.warn("[tower] โหลดอันดับไม่ได้ (เริ่มว่าง)", String(e)); }
    })());
  }
  private saveTowerRank() {
    if (this.towerRankSaving) return;
    this.towerRankSaving = true;
    queueMicrotask(() => { this.towerRankSaving = false; void this.ctx.storage.put("towerRank", [...this.towerRank]).catch(() => {}); });
  }
  private towerRankSorted(wk = rankWeek(Date.now())): TowerRankRec[] { return [...this.towerRank.values()].filter((r) => r.wk === wk).sort((a, b) => b.best - a.best || a.ms - b.ms || a.at - b.at); }
  /** MapRoom แจ้งทุกครั้งที่เคลียร์ชั้น (ชั้น + เวลาตั้งแต่เข้าชั้น 1): ดีกว่าของสัปดาห์นี้ = บันทึก */
  async towerRankSubmit(userId: string, name: string, cls: string | null, level: number, best: number, ms = 0): Promise<void> {
    await this.loadTowerRank();
    const now = Date.now(), wk = rankWeek(now), key = `${wk}:${userId}`, cur = this.towerRank.get(key);
    if (cur && (cur.best > best || (cur.best === best && cur.ms <= ms))) { if (cur.name !== name || cur.level !== level) { cur.name = name; cur.level = level; cur.cls = cls; this.saveTowerRank(); } return; }
    this.towerRank.set(key, { uid: userId, name, cls, level, best, ms: Math.max(0, Math.round(ms)), at: now, wk });
    for (const [k, r] of this.towerRank) if (r.wk < wk - 1) this.towerRank.delete(k);   // เก็บแค่สัปดาห์นี้ + สัปดาห์ก่อน (รอแจกรางวัล)
    const cnt = this.towerRankSorted(wk); if (cnt.length > TOWER_RANK_KEEP) for (const r of cnt.slice(TOWER_RANK_KEEP)) this.towerRank.delete(`${wk}:${r.uid}`);
    this.saveTowerRank();
  }
  /** อันดับสูงสุด n คน (สัปดาห์นี้) + อันดับของผู้ถาม */
  async towerRankTop(userId: string, n = TOWER_RANK_TOP): Promise<{ list: { rank: number; name: string; cls: string | null; level: number; best: number; ms: number }[]; me: { rank: number; best: number; ms: number } | null; resetAt: number }> {
    await this.loadTowerRank();
    const all = this.towerRankSorted();
    const list = all.slice(0, n).map((r, i) => ({ rank: i + 1, name: r.name, cls: r.cls, level: r.level, best: r.best, ms: r.ms }));
    const mi = all.findIndex((r) => r.uid === userId);
    return { list, me: mi >= 0 ? { rank: mi + 1, best: all[mi].best, ms: all[mi].ms } : null, resetAt: weekResetAt(Date.now()) };
  }

  /** ปลุกตอนจบสัปดาห์: แจกรางวัลอันดับทางจดหมาย แล้วตั้งปลุกรอบหน้า (พังก็ตั้งรอบหน้าไว้ ไม่วนซ้ำ) */
  async alarm(): Promise<void> {
    try { if (RANKING_ENABLED) await this.rank.settleIfDue(); } catch (e) { console.error("[rank] แจกรางวัลไม่สำเร็จ", String(e)); }
    await this.ctx.storage.setAlarm(weekResetAt(Date.now()) + 60_000);
  }

  /** จำนวนคนออนไลน์ทั้งเซิร์ฟ (หน้าเข้าเล่น /api/online) */
  async onlineCount(): Promise<number> { return this.online().length; }
  private online(): PlayerInfo[] { return [...this.presence.values()].filter((p) => this.socks.has(p.userId)); }

  // ---------------- RPC จาก MapRoom / Worker ----------------
  /** MapRoom แจ้งเมื่อผู้เล่นเข้าแมพ/เลเวลเปลี่ยน (แหล่งความจริงของเลเวลและแมพ) */
  async presenceSet(userId: string, name: string, level: number, map: string | null, cls?: string, vip?: boolean) {
    const roomChanged = this.presence.get(userId)?.map !== map;
    this.presence.set(userId, { userId, name, level, map, ...(cls ? { cls } : {}), ...(vip ? { vip: true } : {}) });
    if (PARTY_ENABLED) this.deliver(this.party.refreshInfo(userId));   // เลเวลอัป/ย้ายแมพ: สมาชิกปาตี้เห็นทันที
    if (roomChanged) this.pushOnline();   // เข้า/ย้ายห้อง = จำนวนต่อช่องเปลี่ยน
    this.deliverGuild(this.guild.onPresence(userId));
    this.deliverFriends(this.friends.onPresence(userId));   // เพื่อนที่ออนไลน์เห็นเลเวล/แมพใหม่ (ปิดสวิตช์ = ไม่ทำอะไร)
  }
  /** Worker ถามตอนผู้เล่นต่อเข้าเกม: ตอนนี้อยู่ห้องไหน (ชื่อห้อง = แมพ หรือ แมพ~ช่อง · null = ไม่อยู่ห้องไหน) */
  /** ประกาศให้ทุกคนที่ออนไลน์ (ทุกแมพ/ทุกช่อง) */
  async announce(text: string, lv?: number, items?: ItemSnap[], quiet?: boolean, ticker?: boolean) {
    const data = JSON.stringify({ t: "announce", text: String(text).slice(0, 200), ...(typeof lv === "number" ? { lv } : {}), ...(Array.isArray(items) && items.length ? { items: items.slice(0, 3) } : {}), ...(quiet ? { quiet: true as const } : {}), ...(ticker ? { ticker: true as const } : {}) } satisfies ChatServerMsg);
    for (const s of this.socks.values()) { try { s.send(data); } catch { /* closing */ } }
  }
  /** GM ประกาศหลายบรรทัด: บรรทัดแรกขึ้นแถบกลางจอ (พร้อมสรุปบรรทัดที่เหลือ) · ทุกบรรทัดลงแชทของทุกคนที่ออนไลน์ */
  async announceLines(lines: string[]) {
    const ls = lines.map((l) => String(l).trim().slice(0, 150)).filter(Boolean).slice(0, 20);
    if (!ls.length) return;
    const banner = ls.slice(1).map((l) => l.slice(0, 80)).join(" • ").slice(0, 320);
    const head = JSON.stringify({ t: "announce", text: `📢 ${ls[0]}`, lv: 7, banner } satisfies ChatServerMsg);
    const rest = ls.slice(1).map((l) => JSON.stringify({ t: "announce", text: `• ${l}`, quiet: true } satisfies ChatServerMsg));
    for (const s of this.socks.values()) { try { s.send(head); for (const r of rest) s.send(r); } catch { /* closing */ } }
  }
  private pend: { map: string; ch: number; at: number }[] = [];
  /** เลือกช่องให้คนที่กำลังเข้าแมพ + จองที่ไว้ 20 วิ (นับรวมคนที่ยังเชื่อมไม่เสร็จ) — กันคนจำนวนมากเข้าพร้อมกันแล้วเห็นห้องว่างเหมือนกันหมดจนกระจุกช่องเดียว · want = ช่องที่ผู้เล่นเลือกเอง (null = ให้ระบบกระจาย) */
  async pickRoomChannel(mapId: string, want: number | null, keepOnly = false, owned?: number[], userId?: string): Promise<number> {   // owned = (โหมดหลายโปรเซส VPS) ช่องที่โปรเซสผู้เรียกดูแล · ช่องอื่นนับว่าเต็ม จะได้ไม่เลือกช่องของโปรเซสอื่น
    const now = Date.now();
    this.pend = this.pend.filter((x) => now - x.at < 20_000);
    const counts = await this.mapPopulation(mapId);
    for (const x of this.pend) if (x.map === mapId && x.ch >= 1 && x.ch <= PK_CHANNEL) counts[x.ch - 1]++;
    // ย้ายแมพคงช่องเดิมเสมอ (ผู้ใช้สั่ง · เดิมถ้าห้องช่องนั้นในแมพปลายทางว่างจะรวมเข้าช่องต่ำสุด = เด้งไปช่อง 1) · ย้ายช่องเฉพาะเมื่อห้องเต็ม (pickChannel) · keepOnly ยังรับไว้ให้ลายเซ็นเดิม
    void keepOnly;
    // ไม่ได้เลือกช่องเอง = ช่องปาร์ตี้ ไม่งั้นช่องที่คนน้อยสุด (ผู้ใช้สั่ง 2026-10-19) · VPS: ช่องของโปรเซสอื่นเลือกได้ (ส่งต่อ WebSocket ข้ามโปรเซสเอง) แต่คนเท่ากันเลือกช่องของโปรเซสนี้ก่อน
    const party = new Array<number>(PK_CHANNEL).fill(0);
    if (want === null && userId) for (const u of this.party.membersOf(userId) ?? []) {
      if (u === userId || !this.socks.has(u)) continue;
      const room = this.presence.get(u)?.map; if (!room) continue;
      const r = parseRoom(room); if (r.map === mapId && r.ch >= 1 && r.ch <= PK_CHANNEL) party[r.ch - 1]++;
    }
    if (userId) {   // ต่อใหม่เข้าแมพที่เพิ่งอยู่ (ภายใน 5 นาที): อยู่ช่องเดิม ยกเว้นมีใบผ่านจากการย้ายช่อง (ปุ่ม CH) · ทั้งขอช่องเอง (sw=1) และให้ระบบเลือก (กันตัดเน็ตหนีช่อง PK/คูลดาวน์ย้ายช่อง)
      const last = this.chLast.get(userId), g = this.chGrant.get(userId);
      if (last && last.map === mapId && now - last.at < COMBAT_KEEP_MS && want !== last.ch) {
        const granted = g && now < g.until && (want === null || g.ch === want);
        if (granted) { want = g.ch; this.chGrant.delete(userId); } else want = last.ch;
      }
    }
    const cap = roomCapOf(mapId);   // ลานบอสโลก WB_ROOM_CAP (10) คนต่อช่อง
    const ch = want === null ? leastChannel(counts, party, owned ?? [], cap) : pickChannel(want, counts, cap);
    this.pend.push({ map: mapId, ch, at: now });
    return ch;
  }
  /** จำนวนผู้เล่นออนไลน์ในแต่ละช่องของแมพนี้ (index 0 = ช่อง 1) — Worker ใช้เลือกช่องไม่ให้ห้องเต็ม */
  async mapPopulation(mapId: string): Promise<number[]> {
    const out = new Array<number>(PK_CHANNEL).fill(0);
    for (const p of this.online()) { if (!p.map) continue; const r = parseRoom(p.map); if (r.map === mapId && r.ch >= 1 && r.ch <= PK_CHANNEL) out[r.ch - 1]++; }
    return out;
  }
  async roomOf(userId: string): Promise<string | null> { return this.presence.get(userId)?.map ?? this.owner.get(userId) ?? null; }

  // ---------- บัญชีเดียวเข้าได้ทีละที่ (2026-11-01 ช่องโหว่: เปิด 2 การเชื่อมต่อพร้อมกัน → ทั้งคู่เห็น roomOf = null → เข้า 2 ห้อง = ของซ้ำ) ----------
  /** uid → เวลาหมดอายุของการเข้าเกม/สลับตัวที่กำลังทำอยู่ (Worker ถือไว้ตั้งแต่ก่อนเตะห้องเก่าจนห้องใหม่รับตัวเสร็จ) */
  private joinLock = new Map<string, number>();
  /** uid → token ของการเข้าเกมที่ถือล็อกอยู่ (ไม่มี = ผู้เรียกแบบเดิมไม่ส่ง token) */
  private joinTok = new Map<string, string>();
  /** บัญชีที่ห้องแจ้งว่าบันทึกตอนออกเสร็จแล้ว (roomReleased) หลัง ChatHub เปิด = รู้แน่ว่าไม่อยู่ห้องไหน → ผ่านช่วงกันหลังเปิดได้
   *  (ตรวจบั๊ก 2026-11-15: อัปเดตแบบ USR2 ผู้เล่นที่ worker ไล่ออก/วาป เข้าเกมไม่ได้ 503 นานสุด ~70 วิ) · ล้างเมื่อพ้นช่วงกัน */
  private released = new Set<string>();
  /** uid → ห้องที่ถือตัวผู้เล่นอยู่ (ตั้งตอนเข้าห้องเสร็จ · ลบเมื่อห้องนั้นบันทึกตอนออกเสร็จ) — presence.map ถูกล้างตั้งแต่ตอนเริ่มออก จึงใช้ตัวนี้รอ save จบ */
  private owner = new Map<string, string>();
  /** สถานะต่อสู้ตอนออก (เลือด/SP/คูลดาวน์/นับตาย PK) เข้าใหม่/วาปภายใน COMBAT_KEEP_MS ได้ค่าเดิม (2026-11-01: เดิมเข้าใหม่ = เลือดเต็ม คูลดาวน์หาย) */
  private combat = new Map<string, CombatStash>();
  /** เวลาที่ ChatHub เปิด (หน่วยความจำ presence/owner เริ่มว่าง) · ห้องเกมแจ้ง presence ซ้ำทุกรอบบันทึก 30 วิ */
  private readonly bootAt = Date.now();
  /** "boot" = เพิ่งเปิดใหม่ ยังไม่รู้ว่าบัญชีนี้อยู่ห้องไหน (อาจยังมีตัวอยู่ในห้องของโปรเซสอื่น) → Worker ปฏิเสธการเข้า ให้ลองใหม่
   *  token = รหัสของการเข้าเกมครั้งนี้ (Worker สุ่มเอง) · joinEnd ต้องส่ง token เดียวกันจึงปลดได้ (ตรวจบั๊ก 2026-11-15: เดิมปลดของใครก็ได้ = การเข้าที่ช้าลบล็อกของการเข้าอันใหม่ทิ้ง) */
  async joinBegin(userId: string, token?: string): Promise<boolean | "boot"> {
    const now = Date.now(), t = this.joinLock.get(userId);
    if (t && t > now) return false;
    if (this.released.size && now - this.bootAt >= HUB_BOOT_GATE_MS) this.released.clear();   // พ้นช่วงกันหลังเปิดแล้ว ไม่ต้องจำ
    if (joinBootGate(this.env.HUB_BOOT_GATE, now - this.bootAt, this.presence.get(userId)?.map ?? this.owner.get(userId) ?? (this.released.has(userId) ? "released" : null))) return "boot";
    this.joinLock.set(userId, now + JOIN_LOCK_MS);
    if (token) this.joinTok.set(userId, token); else this.joinTok.delete(userId);
    return true;
  }
  /** token ไม่ส่ง = ผู้เรียกแบบเดิม (ช่วงอัปเดตทีละโปรเซสที่โค้ดคนละรุ่น) ปลดได้เหมือนเดิม · token ไม่ตรง = ล็อกเป็นของการเข้าอันอื่นแล้ว ไม่ปลด */
  async joinEnd(userId: string, room: string | null, token?: string) {
    if (token === undefined || this.joinTok.get(userId) === token) { this.joinLock.delete(userId); this.joinTok.delete(userId); }
    if (room) this.owner.set(userId, room);
    if (room) { const r = parseRoom(room), now = Date.now(); if (r.ch >= 1 && r.ch <= PK_CHANNEL) this.chLast.set(userId, { map: r.map, ch: r.ch, at: now }); if (this.chLast.size > 5000) for (const [u, v] of this.chLast) if (now - v.at > COMBAT_KEEP_MS) this.chLast.delete(u); }
  }
  /** ห้องบันทึกตอนออกเสร็จแล้ว: ลบเฉพาะเมื่อยังเป็นห้องเดิม (เข้าห้องใหม่ไปแล้ว = ไม่แตะ) */
  async roomReleased(userId: string, room: string) {
    if (this.owner.get(userId) === room) this.owner.delete(userId);
    if (!this.owner.has(userId) && Date.now() - this.bootAt < HUB_BOOT_GATE_MS) this.released.add(userId);   // ช่วงเพิ่งเปิด: ห้องนี้ปล่อยตัวแล้ว (ถ้ายังมี owner = เข้าห้องอื่นไปแล้ว รู้ห้องอยู่แล้ว)
  }
  async combatPut(userId: string, s: CombatStash) {
    const now = Date.now();
    if (this.combat.size > 5000) for (const [u, c] of this.combat) if (now - c.at > COMBAT_KEEP_MS) this.combat.delete(u);
    this.combat.set(userId, { ...s, at: now });
  }
  /** สลับ/ลบตัวละคร: ค่าของตัวเก่าไม่ติดไปตัวใหม่ */
  async combatClear(userId: string) { this.combat.delete(userId); }
  async combatOf(userId: string): Promise<CombatStash | null> {
    const c = this.combat.get(userId);
    return c && Date.now() - c.at < COMBAT_KEEP_MS ? c : null;
  }

  /** MapRoom แจ้งเมื่อผู้เล่นออกจากแมพ (ออกเกม/วาป) · room = ห้องที่แจ้ง (ห้องเก่าแจ้งช้ากว่าห้องใหม่ = ไม่ล้างตำแหน่งในห้องใหม่) */
  async presenceLeft(userId: string, room?: string) {
    const p = this.presence.get(userId);
    if (!p) return;
    if (room && p.map && p.map !== room) return;
    if (this.socks.has(userId)) this.presence.set(userId, { ...p, map: null }); else this.presence.delete(userId);
    this.pushOnline();
    this.deliverGuild(this.guild.onPresence(userId));
    this.deliverFriends(this.friends.onPresence(userId));
  }
  /** MapRoom ถามตอนผู้เล่นเข้าห้อง (เข้าเกม/วาป): ปาตี้ปัจจุบัน → สมาชิก (null = ไม่มีปาตี้) + เลขรุ่น */
  /** หัวใจ (ถูกใจ) ตลอดกาลที่ผู้เล่นได้รับ · ความสำเร็จ "ขวัญใจ" (server/src/achievements.ts) */
  async heartsOf(userId: string): Promise<number> { return this.rank?.ledger.count(userId, 2, Date.now()) ?? 0; }
  async partyOf(userId: string): Promise<{ members: string[] | null; rev: number; loot?: string }> {
    return { members: PARTY_ENABLED ? this.party.membersOf(userId) : null, rev: this.party.rev, loot: this.party.settingsOf(userId)?.loot };
  }
  /** MapRoom รายงาน HP ของสมาชิกปาตี้ (ถี่สุดวินาทีละครั้งต่อคน) · ตอบสมาชิกปัจจุบัน+รุ่นกลับไป MapRoom จึงซ่อนสถานะเองได้ถ้า hub ถูกโหลดใหม่ */
  async partyVitals(userId: string, hp: number, maxHp: number): Promise<{ members: string[] | null; rev: number; loot?: string }> {
    if (!PARTY_ENABLED) return { members: null, rev: this.party.rev };
    const r = this.party.vitals(userId, hp, maxHp);
    this.deliver(r.out);
    return { members: r.members, rev: r.rev, loot: this.party.settingsOf(userId)?.loot };
  }
  private deliver(out: { to: string; msg: ChatServerMsg }[]) { for (const o of out) this.sendTo(o.to, o.msg); }
  private deliverFriends(out: FriendOut[]) { this.deliver(out); }
  private deliverGuild(out: GuildOut[]) { this.deliver(out); }
  /** โปรไฟล์/อันดับ: สวิตช์ปิด ProfileEngine ตอบ DISABLED ก่อนแตะ D1 */
  private async applyProfile(uid: string, m: ChatClientMsg) {
    const r = await this.profile.handle(uid, m as never);
    this.sendTo(uid, r.ok ? r.msg : { t: "profile_error", code: r.code });
  }
  /** คำสั่งกิลด์: สวิตช์ปิด GuildEngine ตอบ DISABLED ก่อนแตะอะไร (ไม่แตะ D1) */
  private async applyGuild(uid: string, m: ChatClientMsg) {
    const r = await this.guild.handle(uid, m as never);
    if (!r.ok) { this.sendTo(uid, { t: "guild_error", code: r.code, extra: r.extra }); return; }
    this.deliverGuild(r.out);
    this.gsGuildChanged(uid, m, r.out);
  }
  /** ออก/เตะ/เข้า/เปลี่ยนตำแหน่ง/โอนหัวกิลด์/ยุบ: บัฟเจ้าเมือง ฉายาเจ้าเมือง สาส์นอวยพร ของคนที่เกี่ยวข้องเปลี่ยนทันที (ผู้รับสถานะกิลด์ใหม่ทุกคน) */
  private gsGuildChanged(uid: string, m: ChatClientMsg, out: { to: string }[]) {
    if (!GS_GUILD_ACTS.has(m.t)) return;
    this.gs.refresh(new Set([uid, ...out.map((o) => o.to)]));
  }
  /** คำสั่งกิลด์ส่วนขยาย: สวิตช์ปิด/ยังไม่รัน migration = guild2_error (ไม่แตะอะไรเลยถ้าปิด) */
  private async applyGuild2(uid: string, m: ChatClientMsg) {
    const r = await this.guild2.handle(uid, m as never);
    if (!r.ok) { this.sendTo(uid, { t: "guild2_error", code: r.code }); return; }
    this.deliver(r.out);
    this.gsGuildChanged(uid, m, r.out);
  }
  // ----- RPC จาก MapRoom (เบี้ย/ความคืบหน้า/บัฟ: MapRoom เป็นแหล่งความจริงของเบี้ย จึงหักเบี้ยที่นั่นแล้วเรียกมาที่นี่) -----
  async guildCanCreate(uid: string, name: string): Promise<string | null> { return await this.guild2.canCreate(uid, name); }
  async guildCreatePaid(uid: string, name: string, emblem: number, approval: boolean): Promise<{ ok: true; name: string } | { ok: false; code: string }> {
    const r = await this.guild2.createPaid(uid, name, emblem, approval);
    if (!r.ok) return { ok: false, code: r.code };
    this.deliver(r.out as Out2[]);
    return { ok: true, name: r.name };
  }
  async guildDonate(uid: string, amount: number): Promise<{ ok: true; points: number } | { ok: false; code: string }> {
    const r = await this.guild2.donate(uid, amount);
    if (!r.ok) return { ok: false, code: r.code };
    this.deliver(r.out);
    return { ok: true, points: r.points };
  }
  async guildProgress(uid: string, add: { kills?: number; dungeons?: number }): Promise<void> { this.guild2.addProgress(uid, add); }
  async guildTag(uid: string): Promise<string | null> { return await this.guild2.tagOf(uid); }
  /** สลับตัวละคร (กิลด์แยกตามตัว · server/src/charSlots.ts): โหลดสมาชิกภาพของบัญชีนี้ + กิลด์ที่เกี่ยวข้องใหม่ แล้วส่งสถานะ */
  async guildReload(uid: string, gids: string[]): Promise<void> { this.gs.forget(uid); if (this.guild.isEnabled()) this.deliverGuild(await this.guild.reload(uid, gids)); }
  async guildBuffs(uid: string): Promise<{ exp: number; drop: number; atk: number; hp: number }> { return await this.guild2.buffsOf(uid); }

  /** คำสั่งเพื่อน: สวิตช์ปิด FriendsEngine ตอบ DISABLED ก่อนแตะอะไร (ไม่แตะ D1) */
  private async applyFriends(uid: string, m: ChatClientMsg) {
    const r = await this.friends.handle(uid, m as never);
    if (!r.ok) { this.sendTo(uid, { t: "friend_error", code: r.code, extra: r.extra }); return; }
    this.deliverFriends(r.out);
  }
  /** ส่งผลคำสั่งปาตี้ให้ผู้เกี่ยวข้อง + แจ้ง MapRoom ของผู้ที่สมาชิกภาพเปลี่ยน + เปิด/ปิดตัวจับเวลา */
  private recruitAt = new Map<string, number>();
  /** ปาตี้เปิดรับสมาชิก → แจ้งในแชทโลกว่าช่วงเลเวลไหน (หัวหน้าละ 1 ครั้ง/60 วิ กันสแปม) */
  private announceRecruit(uid: string) {
    const info = this.party.recruitInfo(uid);
    if (!info) return;
    const now = Date.now();
    if (now - (this.recruitAt.get(uid) ?? 0) < 60_000) return;
    this.recruitAt.set(uid, now);
    const line: ChatLine = { id: `pr${now}-${uid.slice(0, 6)}`, ch: "world", from: { id: "system", name: "ปาร์ตี้" }, text: `${info.name} (Lv.${info.level}) เปิดรับสมาชิกปาร์ตี้ · ${info.min <= 1 && info.max >= 9999 ? "ทุกเลเวล" : info.max >= 9999 ? `Lv.${info.min} ขึ้นไป` : `รับเลเวล ${info.min}–${info.max}`} · ตอนนี้ ${info.size}/${PARTY_MAX} คน — กดปุ่มปาร์ตี้ > ค้นหา เพื่อเข้าร่วม`, items: [], mentions: [], at: now };
    const data = JSON.stringify({ t: "chat", line } satisfies ChatServerMsg);
    for (const s of this.socks.values()) { try { s.send(data); } catch { /* closing */ } }
  }
  private applyParty(r: PartyResult, uid?: string) {
    if (!r.ok) { if (uid) this.sendTo(uid, { t: "party_error", code: r.code, extra: r.extra }); return; }
    this.deliver(r.out);
    for (const u of new Set(r.affected)) this.pushPartySet(u);
    this.partyTimerSync();
    if (r.affected.length || r.out.length) this.savePartyState();
  }
  /** ประกาศอัปเดต (โทรโข่งในแชท): ต่อแชทครั้งแรกหลัง deploy รุ่นใหม่ = ส่งหัวข้อ + รายการที่แก้ · ไม่ส่งซ้ำถ้าหน้าจอบอกว่าเห็นรุ่นนี้แล้ว (rel) หรือส่งให้คนนี้ไปแล้วในรอบนี้ (หน้าเก่าที่ไม่ส่ง rel กันรัวตอนเน็ตกระตุก) */
  private relShown = new Map<string, string>();
  private sendReleaseNotes(uid: string, seen: string | null) {
    const rel = RELEASE as { id: string; title: string; notes: string[] };
    if (!rel.id || !rel.notes?.length || seen === rel.id || this.relShown.get(uid) === rel.id) return;
    this.relShown.set(uid, rel.id);
    // หัวข้อ + แถบประกาศกลางจอ (banner = สรุปรายการที่แก้ 3 รายการแรก) เหมือนประกาศตีบวก · รายการเต็มลงแชทเงียบ ๆ ต่อท้าย
    const banner = rel.notes.slice(0, 3).map((n) => String(n).slice(0, 80)).join(" • ").slice(0, 240);
    this.sendTo(uid, { t: "announce", text: `📢 ${rel.title}`, rel: rel.id, lv: 7, banner });
    for (const n of rel.notes.slice(0, 8)) this.sendTo(uid, { t: "announce", text: `• ${String(n).slice(0, 150)}`, quiet: true });
  }
  private partySaving = false;
  /** เก็บปาตี้ลง storage (รวมการเรียกถี่ ๆ ใน tick เดียวเป็นครั้งเดียว) */
  private savePartyState() {
    if (this.partySaving) return;
    this.partySaving = true;
    queueMicrotask(() => { this.partySaving = false; void this.ctx.storage.put("party", this.party.exportState()).catch(() => {}); });
  }
  private pushPartySet(uid: string) {
    const map = this.presence.get(uid)?.map;
    if (!map) return;   // อยู่ระหว่างวาป: ห้องใหม่จะถามเองตอนเข้า (partyOf)
    const members = this.party.membersOf(uid), rev = this.party.rev, loot = this.party.settingsOf(uid)?.loot;
    try { void this.env.MAP_ROOM.get(this.env.MAP_ROOM.idFromName(map)).partySet(uid, members, rev, loot).catch(() => {}); } catch { /* ignore */ }
  }
  private partyTimerSync() {
    if (this.party.hasWork() && !this.partyTimer) this.partyTimer = setInterval(() => { this.applyParty(this.party.sweep()); }, 5000);
    else if (!this.party.hasWork() && this.partyTimer) { clearInterval(this.partyTimer); this.partyTimer = null; }
  }

  private recordSanction(uid: string, until: number, reason: string, by: string) {
    this.ctx.waitUntil(store.insertSanction(this.env.DB, uid, until, reason, by, Date.now()).catch(() => {}));
    this.sendTo(uid, { t: "chat_muted", until, reason });   // แจ้งทันที
  }

  private async verifyItems(userId: string, ids: string[]): Promise<ItemSnap[] | null> {
    const map = this.presence.get(userId)?.map;
    if (!map) return null;
    try { return await this.env.MAP_ROOM.get(this.env.MAP_ROOM.idFromName(map)).verifyItems(userId, ids); } catch { return null; }
  }

  // ---------------- การเชื่อมต่อ ----------------
  async fetch(req: Request): Promise<Response> {
    // X-Chat-User ถูกใส่โดย Worker หลังตรวจ token และอ่านชื่อ/เลเวลจาก D1 แล้วเท่านั้น
    let who: { userId: string; name: string; level: number };
    try { who = JSON.parse(req.headers.get("X-Chat-User") ?? ""); } catch { return new Response("bad request", { status: 400 }); }
    const now = Date.now();
    // ต่อใหม่ถี่ (สคริปต์ต่อ/ตัดรัว) = 429 ก่อนทำงานใด ๆ (เดิมทุกครั้งโหลดบัญชี/กิลด์/เพื่อน/ประวัติ + ส่งจำนวนออนไลน์ให้ทุกคน · 2026-11-05)
    if (now - (this.chatConnAt.get(who.userId) ?? -Infinity) < CHAT_CONNECT_MIN_MS) return new Response("too many connects", { status: 429, headers: { "Retry-After": "2" } });
    if (this.chatConnAt.size > 5000) for (const [u, t] of this.chatConnAt) if (now - t >= CHAT_CONNECT_MIN_MS) this.chatConnAt.delete(u);
    this.chatConnAt.set(who.userId, now);
    if (now - this.lastPurge > DAY) { this.lastPurge = now; this.ctx.waitUntil(store.purgeOld(this.env.DB, now).catch(() => {})); }

    const old = this.socks.get(who.userId);
    if (old) { try { old.close(4001, "replaced"); } catch { /* ignore */ } }
    // ยังไม่มีข้อมูลจาก MapRoom: ใช้เลเวลจาก D1 ไปก่อน (MapRoom จะอัปเดตทับ)
    const known = this.presence.get(who.userId);
    this.presence.set(who.userId, { userId: who.userId, name: who.name, level: known ? known.level : who.level, map: known?.map ?? null });

    const acc = await store.loadAccount(this.env.DB, who.userId, now).catch(() => ({ blocks: [], whisperFrom: "all" as WhisperFrom, mute: null }));
    this.engine.setBlocks(who.userId, acc.blocks);
    this.engine.setWhisper(who.userId, acc.whisperFrom);
    if (acc.mute) this.engine.setMute(who.userId, acc.mute.until, acc.mute.reason); else this.engine.clearMute(who.userId);

    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    server.accept();
    this.socks.set(who.userId, server);
    this.pushOnline();
    server.addEventListener("message", (ev) => { void this.onMessage(who.userId, server, ev.data); });
    let ended = false;
    const gone = () => {
      if (ended) return; ended = true;   // close + error มาทั้งคู่ได้ ทำครั้งเดียว (ไม่ให้เวลาหลุดของปาตี้ถูกเลื่อน)
      if (this.socks.get(who.userId) === server) { this.socks.delete(who.userId); if (!this.presence.get(who.userId)?.map) this.presence.delete(who.userId); }
      this.frames.delete(server);
      this.pushOnline();
      if (this.socks.get(who.userId) === undefined) { this.applyParty(this.party.onDisconnect(who.userId)); this.deliverFriends(this.friends.onDisconnect(who.userId)); this.deliverGuild(this.guild.onDisconnect(who.userId)); this.guild2.onDisconnect(who.userId); this.profile.onDisconnect(who.userId); this.rd.left(who.userId); this.gs.left(who.userId); }
    };
    server.addEventListener("close", gone);
    server.addEventListener("error", gone);

    this.sendTo(who.userId, { t: "chat_settings", whisperFrom: acc.whisperFrom });
    this.sendReleaseNotes(who.userId, new URL(req.url).searchParams.get("rel"));
    void this.loadWb().then(() => {   // หลังรีสตาร์ต wbOver ว่าง: กู้จากสถานะรวมที่บันทึกไว้ (wbAgg)
      const over = this.wbOver ?? this.wbAgg.lastOver();
      if (over && !this.wbOver) this.wbOver = over;
      if (over && Date.now() - over.at < 3 * 3600_000) this.sendTo(who.userId, { t: "wb_over", ...over, replay: true });   // replay = ส่งซ้ำตอนต่อใหม่ (ไม่ใช่เพิ่งจบ)
    }).catch(() => {});   // บอสโลกรอบนี้จบแล้ว: ไม่แสดงแถบนับเวลา
    this.applyParty(this.party.onConnect(who.userId));   // กลับเข้ามาภายใน 60 วิ = ยังอยู่ปาตี้ + ได้สถานะปาตี้ล่าสุด
    if (this.guild.isEnabled()) this.ctx.waitUntil(this.guild.onConnect(who.userId).then((out) => { this.deliverGuild(out); if (this.guild2.isEnabled()) return this.applyGuild2(who.userId, { t: "guild2_get" } as ChatClientMsg); }).catch(() => {}));   // v2: ส่งรายละเอียดกิลด์ส่วนขยายหลัง v1 โหลดแคชเสร็จ
    if (this.friends.isEnabled()) this.ctx.waitUntil(this.friends.onConnect(who.userId).then((out) => this.deliverFriends(out)).catch(() => {}));   // โหลดรายชื่อเพื่อน + บอกเพื่อนว่าเราออนไลน์
    const m = this.engine.muteOf(who.userId);
    if (m) this.sendTo(who.userId, { t: "chat_muted", until: m.until, reason: m.reason });
    this.sendTo(who.userId, { t: "chat_history", ch: "world", lines: this.engine.history("world", who.userId, HISTORY_ON_JOIN) });
    return new Response(null, { status: 101, webSocket: client });
  }

  /** บัญชี → เวลาต่อ /chat ล่าสุด (กันต่อใหม่ถี่) */
  private chatConnAt = new Map<string, number>();
  private onlineAt = -Infinity;
  private onlineTimer: ReturnType<typeof setTimeout> | null = null;
  /** ส่งจำนวนออนไลน์ไม่ถี่กว่า ONLINE_PUSH_MS (ครั้งแรกส่งทันที · ที่ตามมาในช่วงนั้นรวมเป็นครั้งเดียวตอนครบเวลา) — เดิมทุกการต่อ/หลุด/ย้ายห้องส่งหาทุกคน */
  private pushOnline() {
    const now = Date.now(), wait = this.onlineAt + ONLINE_PUSH_MS - now;
    if (wait <= 0) { this.onlineAt = now; this.pushOnlineNow(); return; }
    this.onlineTimer ??= setTimeout(() => { this.onlineTimer = null; this.onlineAt = Date.now(); this.pushOnlineNow(); }, wait);
  }
  /** แจ้งทุกคนว่าตอนนี้ออนไลน์รวมกี่คน (ทั้งเซิร์ฟเวอร์ ไม่แยกแมพ) — แถบสถานะแสดงตัวเลขนี้ */
  private pushOnlineNow() {
    const ch = new Array<number>(PK_CHANNEL).fill(0);   // จำนวนคนต่อช่อง (ทุกแมพ) · คนที่กำลังย้ายห้อง (ยังไม่มีห้อง) ยังไม่นับ
    const byMap = new Map<string, number[]>();   // ต่อแมพ: จำนวนคนต่อช่อง (หน้าเลือกช่อง "แมพนี้ N คน" · ผู้ใช้สั่ง 2026-10-30)
    for (const uid of this.socks.keys()) {
      const room = this.presence.get(uid)?.map; if (!room) continue;
      const r = parseRoom(room); if (r.ch < 1 || r.ch > PK_CHANNEL) continue;
      ch[r.ch - 1]++;
      let a = byMap.get(r.map); if (!a) byMap.set(r.map, (a = new Array<number>(PK_CHANNEL).fill(0)));
      a[r.ch - 1]++;
    }
    const base = JSON.stringify({ t: "chat_online", n: this.socks.size, ch } satisfies ChatServerMsg), perMap = new Map<string, string>();
    for (const [uid, s] of this.socks) {
      const room = this.presence.get(uid)?.map, mapId = room ? parseRoom(room).map : "";
      let data = base;
      if (mapId && byMap.has(mapId)) { data = perMap.get(mapId) ?? JSON.stringify({ t: "chat_online", n: this.socks.size, ch, mc: byMap.get(mapId)! } satisfies ChatServerMsg); perMap.set(mapId, data); }
      try { s.send(data); } catch { /* closing */ }
    }
  }
  private sendTo(uid: string, m: ChatServerMsg) { const s = this.socks.get(uid); if (s) { try { s.send(JSON.stringify(m)); } catch { /* closing */ } } }

  private async onMessage(uid: string, ws: WebSocket, raw: unknown) {
    if (this.socks.get(uid) !== ws || typeof raw !== "string" || raw.length > MAX_FRAME) { console.warn("[chat] ทิ้งข้อความ: socket ไม่ใช่ตัวปัจจุบันของผู้ใช้/ข้อมูลผิด", uid.slice(0, 8), typeof raw === "string" ? raw.slice(0, 40) : typeof raw); return; }
    const now = Date.now();
    const f = (this.frames.get(ws) ?? []).filter((t) => now - t < MSG_LIMIT.windowMs);
    if (f.length >= MSG_LIMIT.count) { console.warn("[chat] ทิ้งข้อความ: เกินอัตรา", uid.slice(0, 8)); return; }   // เกินอัตรา: ทิ้ง (บันทึกไว้ไล่ปัญหา)
    f.push(now); this.frames.set(ws, f);
    let m: ChatClientMsg;
    try { m = JSON.parse(raw); } catch { return; }
    if (!m || typeof m !== "object") return;
    const err = (code: ChatErrorCode, extra?: Record<string, unknown>) => this.sendTo(uid, { t: "chat_error", code, extra });

    switch (m.t) {
      case "chat": {
        const r = await this.engine.submit({ sender: uid, ch: m.ch, text: m.text, to: m.to, items: m.items });
        if (!r.ok) { err(r.code, r.extra); return; }
        const data = JSON.stringify({ t: "chat", line: r.line } satisfies ChatServerMsg);
        for (const u of r.deliver) { try { this.socks.get(u)?.send(data); } catch { /* closing */ } }
        return;
      }
      case "chat_block": {
        if (typeof m.name !== "string") return err("BAD_REQUEST");
        const target = this.online().find((p) => p.name.toLowerCase() === m.name.trim().toLowerCase())?.userId ?? await store.userIdByName(this.env.DB, m.name.trim());
        if (!target) return err("NOT_FOUND");
        const res = this.engine.addBlock(uid, target);
        if (res === "limit") return err("BLOCK_LIMIT");
        if (res === "self") return err("BAD_REQUEST");
        await store.insertBlock(this.env.DB, uid, target, Date.now());
        this.sendTo(uid, { t: "chat_ok", what: "block" });
        return this.sendBlocks(uid);
      }
      case "chat_unblock": {
        if (typeof m.account !== "string") return err("BAD_REQUEST");
        this.engine.removeBlock(uid, m.account);
        await store.deleteBlock(this.env.DB, uid, m.account);
        this.sendTo(uid, { t: "chat_ok", what: "unblock" });
        return this.sendBlocks(uid);
      }
      case "chat_blocks": return this.sendBlocks(uid);
      case "chat_whisper_set": {
        if (m.mode !== "all" && m.mode !== "friends" && m.mode !== "off") return err("BAD_REQUEST");
        this.engine.setWhisper(uid, m.mode);
        await store.saveWhisper(this.env.DB, uid, m.mode);
        this.sendTo(uid, { t: "chat_settings", whisperFrom: m.mode });
        return this.sendTo(uid, { t: "chat_ok", what: "whisper_set" });
      }
      case "party_invite": return this.applyParty(this.party.invite(uid, m.name), uid);
      case "party_accept": return this.applyParty(this.party.accept(uid, m.from), uid);
      case "party_decline": return this.applyParty(this.party.decline(uid, m.from), uid);
      case "party_leave": return this.applyParty(this.party.leave(uid), uid);
      case "party_kick": return this.applyParty(this.party.kick(uid, m.id), uid);
      case "party_leader": return this.applyParty(this.party.transfer(uid, m.id), uid);
      case "party_invites_set": return this.applyParty(this.party.setAcceptInvites(uid, m.on), uid);
      case "party_create": this.applyParty(this.party.create(uid, m.settings, m.listed), uid); return this.announceRecruit(uid);
      case "party_settings": return this.applyParty(this.party.setSettings(uid, m.settings), uid);
      case "party_req_accept": return this.applyParty(this.party.requestAnswer(uid, m.id, true), uid);
      case "party_req_decline": return this.applyParty(this.party.requestAnswer(uid, m.id, false), uid);
      case "party_open": this.applyParty(this.party.setOpen(uid, m.on), uid); return m.on === true ? this.announceRecruit(uid) : undefined;
      case "party_list": return this.applyParty(this.party.list(uid), uid);
      case "party_join": return this.applyParty(this.party.join(uid, m.id), uid);
      case "friend_list": case "friend_request": case "friend_accept": case "friend_decline": case "friend_remove": return this.applyFriends(uid, m);
      case "profile_get": case "profile_hide": case "rank_get": case "rank_heart": return this.applyProfile(uid, m);
      case "rd_get": return void this.rd.lobby(uid).then((l) => this.sendTo(uid, { t: "rd_lobby", l })).catch((e) => console.error("[rd] lobby", String(e)));
      case "rd_board": { const sc = m.scope === "friends" || m.scope === "class" ? m.scope : "all"; return void this.rd.board(uid, sc).then((b) => this.sendTo(uid, { t: "rd_board", scope: sc, ...b })).catch((e) => console.error("[rd] board", String(e))); }
      case "rd_queue": return void this.rd.queueJoin(uid).then((err) => { if (err) this.sendTo(uid, { t: "rd_note", text: err }); }).catch((e) => console.error("[rd] queue", String(e)));
      case "rd_cancel": return this.rd.queueLeave(uid);
      case "gs_get": return void this.gs.lobby(uid, true).then((l) => this.sendTo(uid, { t: "gs_lobby", l })).catch((e) => console.error("[gs] lobby", String(e)));
      case "gs_owner_get": return void this.gs.ownerName().then((name) => this.sendTo(uid, { t: "gs_owner", name })).catch((e) => console.error("[gs] owner", String(e)));   // ป้ายเมือง: แคชในหน่วยความจำ
      case "gs_reg": return void this.gs.register(uid, m.main, m.subs).then((e) => { if (e) this.sendTo(uid, { t: "gs_note", text: e }); }).catch((e) => console.error("[gs] reg", String(e)));
      case "gs_unreg": return void this.gs.unregister(uid).then((e) => { if (e) this.sendTo(uid, { t: "gs_note", text: e }); }).catch((e) => console.error("[gs] unreg", String(e)));
      case "gs_enter": return void this.gs.enter(uid).then((e) => { if (e) this.sendTo(uid, { t: "gs_note", text: e }); }).catch((e) => console.error("[gs] enter", String(e)));
      case "gs_buy": return void this.gs.buy(uid, String(m.id ?? "").slice(0, 32)).then((e) => { if (e) this.sendTo(uid, { t: "gs_note", text: e }); }).catch((e) => console.error("[gs] buy", String(e)));
      case "gs_chest": return void this.gs.chest(uid).then((e) => { if (e) this.sendTo(uid, { t: "gs_note", text: e }); }).catch((e) => console.error("[gs] chest", String(e)));
      case "rd_challenge": return void this.rd.challenge(uid, String(m.name ?? "").slice(0, 32)).then((err) => { if (err) this.sendTo(uid, { t: "rd_note", text: err }); }).catch((e) => console.error("[rd] challenge", String(e)));
      case "rd_answer": return void this.rd.answer(uid, String(m.id ?? ""), m.ok === true).then((err) => { if (err) this.sendTo(uid, { t: "rd_note", text: err }); }).catch((e) => console.error("[rd] answer", String(e)));
      case "guild2_get": case "guild2_search": case "guild2_join": case "guild2_app": case "guild2_checkin": case "guild2_upgrade": case "guild2_claim": case "guild2_set": case "guild2_elder": case "guild2_tag": return this.applyGuild2(uid, m);
      case "guild_leave": if (this.guild2.isEnabled()) return this.applyGuild2(uid, m); return this.applyGuild(uid, m);   // v2 เปิด: บันทึกคูลดาวน์เข้ากิลด์ใหม่ด้วย
      case "guild_get": case "guild_create": case "guild_invite": case "guild_accept": case "guild_decline": case "guild_kick": case "guild_promote": case "guild_demote": case "guild_leader": case "guild_notice": case "guild_disband": return this.applyGuild(uid, m);
      case "chat_report": {
        const r = this.engine.report(uid, m.id, m.reason);
        if (!r.ok) return err(r.code);
        await store.insertReport(this.env.DB, r.record, Date.now());
        return this.sendTo(uid, { t: "chat_ok", what: "report" });
      }
    }
  }

  private async sendBlocks(uid: string) {
    const ids = this.engine.blocksOf(uid);
    const names = await store.namesOf(this.env.DB, ids).catch(() => new Map<string, string>());
    this.sendTo(uid, { t: "chat_blocks", list: ids.map((account) => ({ account, name: names.get(account) ?? "" })) });
  }
}
