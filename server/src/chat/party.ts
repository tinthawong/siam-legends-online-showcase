// แกนกติกาปาตี้ (คลาสล้วน ไม่แตะ Cloudflare — ChatHub เอาไปต่อกับ socket) สถานะทั้งหมดอยู่ในหน่วยความจำ ไม่เขียนฐานข้อมูล
// ผู้ส่งทุกคำสั่งคือ userId ของ socket (Worker ตรวจ token แล้ว) — พารามิเตอร์ที่มาจาก client เป็นแค่ "เป้าหมาย" ไม่ใช่ตัวตนผู้ส่ง
import {
  PARTY_DISCONNECT_GRACE_MS, PARTY_ENABLED, PARTY_INVITE_RATE, PARTY_INVITE_TTL_MS, PARTY_LIST_MAX, PARTY_MAX,
  PARTY_DEFAULT_SETTINGS, PARTY_REQUEST_MAX, PARTY_REQUEST_TTL_MS, cleanPartySettings, levelFits,
  type PartyErrorCode, type PartySettings,
} from "../../../shared/chatConfig";
import type { ChatServerMsg, PartyListItem, PartyView } from "../../../shared/protocol";
import type { PlayerInfo } from "./engine";

export interface PartyDeps {
  now(): number;
  player(userId: string): PlayerInfo | undefined;   // ผู้เล่นที่ต่อ /chat อยู่ (เลเวล/แมพจาก MapRoom)
  byName(name: string): PlayerInfo | undefined;     // หาจากชื่อ (ไม่สนตัวพิมพ์) เฉพาะที่ออนไลน์
  isBlocked(recipient: string, sender: string): boolean;   // recipient บล็อก sender ไว้ไหม (ใช้รายการบล็อกของแชท)
}
export interface PartyOut { to: string; msg: ChatServerMsg; }
export type PartyResult =
  | { ok: false; code: PartyErrorCode; extra?: Record<string, unknown> }
  | { ok: true; out: PartyOut[]; affected: string[] };   // affected = บัญชีที่สมาชิกภาพเปลี่ยน (ChatHub ต้องแจ้ง MapRoom)

interface Party { id: string; leader: string; members: string[]; open: boolean; settings?: PartySettings; }   // members เรียงตามลำดับเข้า · settings ไม่มี (ปาร์ตี้จากคำเชิญ/ข้อมูลเก่า) = ค่าเริ่มต้น
interface Invite { from: string; to: string; expires: number; }

const fail = (code: PartyErrorCode, extra?: Record<string, unknown>): PartyResult => ({ ok: false, code, extra });

export class PartyEngine {
  /** เลขรุ่นของสถานะปาตี้ (เพิ่มทุกครั้งที่สมาชิกภาพเปลี่ยน) — MapRoom ทิ้งข้อมูลที่รุ่นเก่ากว่าที่ถืออยู่ · เริ่มที่เวลาปัจจุบันเพื่อให้ hub ที่ถูกโหลดใหม่ไม่ย้อนรุ่น */
  rev: number;
  private seq = 0;
  private parties = new Map<string, Party>();
  private of = new Map<string, string>();                   // userId → party id
  private invites = new Map<string, Invite>();              // `${from}|${to}` → คำเชิญ (ค้างได้หนึ่งใบต่อคู่)
  private inviteTimes = new Map<string, number[]>();       // ผู้ส่ง → เวลาที่ส่งคำเชิญ
  private noInvites = new Set<string>();                    // ตั้ง "ไม่รับคำเชิญ"
  private offlineSince = new Map<string, number>();        // สมาชิกที่ socket /chat หลุด → เวลาที่หลุด
  private vit = new Map<string, { hp: number; maxHp: number; level: number; map: string | null }>();
  private seen = new Map<string, PlayerInfo>();         // ข้อมูลล่าสุดของสมาชิก (ชื่อ/เลเวล/แมพ) ไว้แสดงตอนหลุดชั่วคราว
  private requests = new Map<string, Map<string, number>>();   // party id → (ผู้ขอ → หมดอายุ) · คำขอเข้าปาร์ตี้ที่ต้องให้หัวหน้ารับ
  private enabled: boolean;

  constructor(private deps: PartyDeps, opts: { enabled?: boolean } = {}) {
    this.enabled = opts.enabled ?? PARTY_ENABLED;
    this.rev = deps.now();
  }

  // ---------------- ข้อมูลอ่าน ----------------
  membersOf(uid: string): string[] | null { const p = this.partyOf(uid); return p ? [...p.members] : null; }
  partyIdOf(uid: string): string | null { return this.of.get(uid) ?? null; }
  leaderOf(uid: string): string | null { return this.partyOf(uid)?.leader ?? null; }
  /** ปาตี้ที่เป็นห้องดันเจี้ยน: เข้าได้ทางห้องเท่านั้น (ไม่โผล่ในรายการหาปาตี้ทั่วไป/party_join ตรง ๆ ข้ามรหัสห้องไม่ได้) */
  private restricted = new Set<string>();
  setRestricted(partyId: string, on: boolean) { if (on) this.restricted.add(partyId); else this.restricted.delete(partyId); }
  exists(partyId: string): boolean { return this.parties.has(partyId); }
  sizeOf(partyId: string): number { return this.parties.get(partyId)?.members.length ?? 0; }
  /** เข้าปาตี้ผ่านห้องดันเจี้ยน (ChatHub ตรวจรหัส/เลเวล/เพื่อนแล้ว): ข้ามช่วงเลเวลปาตี้ทั่วไป · ยังตรวจเต็ม/บล็อก/อยู่ปาตี้อื่น */
  forceJoin(uid: string, partyId: string): PartyResult {
    if (!this.enabled) return fail("DISABLED");
    if (!this.deps.player(uid)) return fail("BAD_REQUEST");
    const p = this.parties.get(partyId);
    if (!p) return fail("NOT_FOUND");
    if (this.of.has(uid)) return fail("ALREADY_IN_PARTY");
    if (p.members.length >= PARTY_MAX) return fail("PARTY_FULL");
    if (this.deps.isBlocked(p.leader, uid) || this.deps.isBlocked(uid, p.leader)) return fail("INVITE_REFUSED");
    p.members.push(uid); this.of.set(uid, p.id);
    this.dropInvitesOf(uid);
    return this.ok(this.stateOut(p), [...p.members]);
  }
  hasWork(): boolean { return this.parties.size > 0 || this.invites.size > 0; }
  /** ค่าตั้งของปาร์ตี้ที่คนนี้อยู่ (ไม่มีปาร์ตี้ = null) — MapRoom ใช้ตัดสินแบ่งของ */
  settingsOf(uid: string): PartySettings | null { const p = this.partyOf(uid); return p ? this.st(p) : null; }
  private st(p: Party): PartySettings { return p.settings ?? PARTY_DEFAULT_SETTINGS; }
  pendingInvites(): number { return this.invites.size; }
  private partyOf(uid: string): Party | undefined { const id = this.of.get(uid); return id ? this.parties.get(id) : undefined; }

  /** สถานะปาตี้สำหรับเก็บลง storage ของ ChatHub (รอดตอน deploy/รีสตาร์ต DO): ปาตี้ + เลขลำดับ + ข้อมูลล่าสุดของสมาชิก · คำเชิญไม่เก็บ (หมดอายุอยู่แล้ว) */
  exportState(): { v: 1; seq: number; parties: Party[]; seen: [string, PlayerInfo][] } {
    const ids = new Set<string>();
    for (const p of this.parties.values()) for (const m of p.members) ids.add(m);
    return { v: 1, seq: this.seq, parties: [...this.parties.values()].map((p) => ({ id: p.id, leader: p.leader, members: [...p.members], open: p.open, ...(p.settings ? { settings: { ...p.settings } } : {}) })), seen: [...this.seen].filter(([u]) => ids.has(u)) };
  }
  /** คืนปาตี้จาก storage (ตอน DO เริ่มใหม่): ทุกคนถูกนับว่า "เพิ่งหลุด" ตอนนี้ → มีเวลา grace ให้ socket แชทต่อกลับมาโดยไม่หลุดปาตี้ · ข้อมูลเสียทิ้งทีละปาตี้ */
  importState(raw: unknown): void {
    const s = raw as { v?: unknown; seq?: unknown; parties?: unknown; seen?: unknown } | null;
    if (!s || s.v !== 1 || !Array.isArray(s.parties)) return;
    const now = this.deps.now();
    if (typeof s.seq === "number" && Number.isFinite(s.seq)) this.seq = Math.max(this.seq, Math.floor(s.seq));
    for (const x of s.parties as Partial<Party>[]) {
      if (!x || typeof x.id !== "string" || typeof x.leader !== "string" || !Array.isArray(x.members) || this.parties.has(x.id)) continue;
      const members = x.members.filter((m): m is string => typeof m === "string" && !this.of.has(m));
      if (!members.includes(x.leader) || members.length > PARTY_MAX) continue;
      const p: Party = { id: x.id, leader: x.leader, members, open: x.open === true, ...(x.settings ? { settings: cleanPartySettings(x.settings) } : {}) };
      this.parties.set(p.id, p);
      for (const m of members) { this.of.set(m, p.id); this.offlineSince.set(m, now); }
    }
    if (Array.isArray(s.seen)) for (const e of s.seen as [unknown, PlayerInfo][]) if (Array.isArray(e) && typeof e[0] === "string" && e[1] && typeof e[1].name === "string") this.seen.set(e[0], e[1]);
    this.rev = Math.max(this.rev, now);
  }

  /** เลเวลของสมาชิก (ออนไลน์ = ล่าสุดจาก presence · ไม่ออนไลน์ = ค่าที่จำไว้) */
  private levelOf(u: string): number { const live = this.deps.player(u); return live?.level ?? this.seen.get(u)?.level ?? this.vit.get(u)?.level ?? 0; }
  /** ข้อมูลประกาศหาสมาชิก (ปาตี้ที่เปิดรับเท่านั้น) */
  recruitInfo(uid: string): { name: string; level: number; min: number; max: number; size: number } | null {
    const p = this.partyOf(uid);
    if (!p || !p.open || p.leader !== uid) return null;
    const r = this.rangeOf(p);
    return { name: this.deps.player(uid)?.name ?? "", level: this.levelOf(uid), min: r.min, max: r.max, size: p.members.length };
  }
  /** ช่วงเลเวลที่หัวหน้าตั้ง (ไม่จำกัด = 1–9999) — เดิมคิดจากเลเวลสมาชิก ±10 · เปลี่ยนตามต้นแบบหน้าต่างค้นหาปาร์ตี้ (ผู้ใช้สั่ง 2026-10-19) */
  rangeOf(p: Party): { min: number; max: number } { const s = this.st(p); return { min: Math.max(1, s.lvMin || 1), max: s.lvMax || 9999 }; }
  private reqView(p: Party): { id: string; name: string; level: number }[] {
    const now = this.deps.now(), m = this.requests.get(p.id);
    return m ? [...m].filter(([, exp]) => exp > now).map(([u]) => { const i = this.deps.player(u); return { id: u, name: i?.name ?? "", level: i?.level ?? 0 }; }).filter((r) => r.name) : [];
  }

  viewOf(p: Party): PartyView {
    return {
      id: p.id, leader: p.leader, open: p.open, range: this.rangeOf(p), settings: { ...this.st(p) }, requests: this.reqView(p),
      members: p.members.map((u) => {
        const live = this.deps.player(u); if (live) this.seen.set(u, live);
        const info = live ?? this.seen.get(u), v = this.vit.get(u);
        return { id: u, name: info?.name ?? "", online: !this.offlineSince.has(u), hp: v?.hp ?? null, maxHp: v?.maxHp ?? null, level: info?.level ?? v?.level ?? 0, map: info?.map ?? v?.map ?? null };
      }),
    };
  }
  private stateOut(p: Party): PartyOut[] {
    const party = this.viewOf(p);
    return p.members.map((to) => ({ to, msg: { t: "party_state", party } as ChatServerMsg }));
  }
  private ok(out: PartyOut[], affected: string[]): PartyResult {
    if (affected.length) this.rev = Math.max(this.rev + 1, this.deps.now());
    return { ok: true, out, affected };
  }

  // ---------------- คำสั่งของผู้เล่น ----------------
  invite(uid: string, name: unknown): PartyResult {
    if (!this.enabled) return fail("DISABLED");
    const now = this.deps.now();
    if (!this.deps.player(uid) || typeof name !== "string" || !name.trim()) return fail("BAD_REQUEST");
    const hist = (this.inviteTimes.get(uid) ?? []).filter((t) => now - t < PARTY_INVITE_RATE.windowMs);
    if (hist.length >= PARTY_INVITE_RATE.max) { this.inviteTimes.set(uid, hist); return fail("RATE_LIMITED", { retryAfter: PARTY_INVITE_RATE.windowMs - (now - hist[0]) }); }
    hist.push(now); this.inviteTimes.set(uid, hist);   // นับทุกความพยายาม (รวมที่ถูกปฏิเสธด้านล่าง กันไล่เดาชื่อ)
    const target = this.deps.byName(name.trim());
    if (!target) return fail("NOT_FOUND");
    if (target.userId === uid) return fail("SELF");
    const mine = this.partyOf(uid);
    if (mine && mine.leader !== uid) return fail("NOT_LEADER");
    if (mine && mine.members.length >= PARTY_MAX) return fail("PARTY_FULL");
    if (this.of.has(target.userId)) return fail("TARGET_IN_PARTY");
    if (this.deps.isBlocked(target.userId, uid) || this.noInvites.has(target.userId)) return fail("INVITE_REFUSED");   // รหัสเดียวกัน ไม่บอกว่าถูกบล็อก
    const key = `${uid}|${target.userId}`, old = this.invites.get(key);
    if (old && old.expires > now) return fail("INVITE_PENDING");
    this.invites.set(key, { from: uid, to: target.userId, expires: now + PARTY_INVITE_TTL_MS });
    const me = this.deps.player(uid)!;
    return this.ok([{ to: target.userId, msg: { t: "party_invited", from: { id: uid, name: me.name }, ttlMs: PARTY_INVITE_TTL_MS } }], []);
  }

  accept(uid: string, from: unknown): PartyResult {
    if (!this.enabled) return fail("DISABLED");
    const now = this.deps.now();
    if (typeof from !== "string") return fail("BAD_REQUEST");
    const key = `${from}|${uid}`, inv = this.invites.get(key);
    if (!inv || inv.expires <= now) { this.invites.delete(key); return fail("INVITE_EXPIRED"); }
    this.invites.delete(key);
    if (!this.deps.player(from) || !this.deps.player(uid)) return fail("INVITE_EXPIRED");   // ผู้เชิญออกไปแล้ว
    if (this.of.has(uid)) return fail("ALREADY_IN_PARTY");
    if (this.deps.isBlocked(uid, from)) return fail("INVITE_REFUSED");
    let p = this.partyOf(from);
    if (p && p.leader !== from) return fail("INVITE_EXPIRED");    // ผู้เชิญไม่ใช่หัวหน้าแล้ว
    if (p && p.members.length >= PARTY_MAX) return fail("PARTY_FULL");
    const affected = [uid];
    if (!p) {
      p = { id: `P${++this.seq}`, leader: from, members: [from], open: false };
      this.parties.set(p.id, p); this.of.set(from, p.id); affected.push(from);
    }
    p.members.push(uid); this.of.set(uid, p.id); this.dropRequestsOf(uid);
    for (const m of p.members) if (!affected.includes(m)) affected.push(m);   // สมาชิกเดิมทุกคนต้องรู้ว่ามีคนเข้า (cache สมาชิกใน MapRoom ใช้แบ่ง EXP) — เดิมแจ้งแค่คนเข้า+ผู้เชิญ → สมาชิกคนอื่นตีมอนแล้วคนใหม่ไม่ได้ EXP จนกว่าซิงก์รอบถัดไป
    this.dropInvitesOf(uid);   // เข้าปาตี้แล้ว คำเชิญอื่นที่ค้างถึง/จากคนนี้ใช้ไม่ได้
    return this.ok(this.stateOut(p), affected);
  }

  // ---------------- ปาตี้เปิดรับ (สร้าง/เปิดรับ/ค้นหา/เข้าร่วม) ----------------
  create(uid: string, settings?: unknown, listed?: unknown): PartyResult {
    if (!this.enabled) return fail("DISABLED");
    if (!this.deps.player(uid)) return fail("BAD_REQUEST");
    if (this.of.has(uid)) return fail("ALREADY_IN_PARTY");
    const p: Party = { id: `P${++this.seq}`, leader: uid, members: [uid], open: listed !== false, settings: cleanPartySettings(settings) };
    this.dropRequestsOf(uid);
    this.parties.set(p.id, p); this.of.set(uid, p.id);
    this.dropInvitesOf(uid);
    return this.ok(this.stateOut(p), [uid]);
  }

  setOpen(uid: string, on: unknown): PartyResult {
    if (typeof on !== "boolean") return fail("BAD_REQUEST");
    const p = this.partyOf(uid);
    if (!p) return fail("NOT_IN_PARTY");
    if (p.leader !== uid) return fail("NOT_LEADER");
    p.open = on;
    if (!on) this.requests.delete(p.id);   // เลิกประกาศ = คำขอที่ค้างหมดไป
    return this.ok(this.stateOut(p), []);   // เลิกประกาศตอนอยู่คนเดียวไม่ยุบแล้ว (หน้าต่างค้นหาปาร์ตี้มีปุ่มยุบปาร์ตี้แยก)
  }

  /** หัวหน้าแก้ค่าตั้ง (รับอัตโนมัติ/ช่วงเลเวล/แบ่งของ) · เปลี่ยนเป็นรับอัตโนมัติ = คำขอที่ค้างยังรอหัวหน้ากดเอง */
  setSettings(uid: string, raw: unknown): PartyResult {
    const p = this.partyOf(uid);
    if (!p) return fail("NOT_IN_PARTY");
    if (p.leader !== uid) return fail("NOT_LEADER");
    p.settings = cleanPartySettings(raw, this.st(p));
    return this.ok(this.stateOut(p), [...p.members]);   // affected: MapRoom ของทุกคนรู้ค่าแบ่งของใหม่
  }

  /** หัวหน้ารับ/ปฏิเสธคำขอเข้า */
  requestAnswer(uid: string, target: unknown, accept: boolean): PartyResult {
    if (typeof target !== "string") return fail("BAD_REQUEST");
    const p = this.partyOf(uid);
    if (!p) return fail("NOT_IN_PARTY");
    if (p.leader !== uid) return fail("NOT_LEADER");
    const m = this.requests.get(p.id), exp = m?.get(target);
    m?.delete(target);
    if (!exp || exp <= this.deps.now()) return fail("REQUEST_EXPIRED");
    if (!accept) return this.ok(this.stateOut(p), []);
    const who = this.deps.player(target);
    if (!who) return fail("REQUEST_EXPIRED");
    if (this.of.has(target)) return fail("TARGET_IN_PARTY");
    if (p.members.length >= PARTY_MAX) return fail("PARTY_FULL");
    p.members.push(target); this.of.set(target, p.id);
    this.dropInvitesOf(target); this.dropRequestsOf(target);
    return this.ok(this.stateOut(p), [...p.members]);
  }

  /** รายการปาตี้เปิดรับ (ไม่รวมปาตี้เต็ม/ของเราเอง/หัวหน้าที่บล็อกเรา) · ที่เข้าได้ก่อน แล้วเรียงตามความใกล้ของเลเวล */
  list(uid: string): PartyResult {
    if (!this.enabled) return fail("DISABLED");
    const me = this.deps.player(uid);
    if (!me) return fail("BAD_REQUEST");
    const mine = this.of.get(uid), items: PartyListItem[] = [];
    for (const p of this.parties.values()) {
      if (!p.open || p.id === mine || p.members.length >= PARTY_MAX || this.restricted.has(p.id)) continue;
      if (this.deps.isBlocked(p.leader, uid) || this.deps.isBlocked(uid, p.leader)) continue;
      const lead = this.deps.player(p.leader) ?? this.seen.get(p.leader);
      const range = this.rangeOf(p), lv = this.levelOf(p.leader), s = this.st(p), req = this.requests.get(p.id)?.get(uid) ?? 0;
      const room = lead?.map ?? null, chm = room ? /~(\d+)$/.exec(room) : null;
      items.push({ id: p.id, leaderName: lead?.name ?? "", leaderLevel: lv, size: p.members.length, max: PARTY_MAX, range, map: room, canJoin: !mine && levelFits(me.level, s),
        approve: s.approve, requested: req > this.deps.now(), cls: lead?.cls ?? null, ch: chm ? Number(chm[1]) : 1, leaderId: p.leader });
    }
    items.sort((a, b) => Number(b.canJoin) - Number(a.canJoin) || Math.abs(a.leaderLevel - me.level) - Math.abs(b.leaderLevel - me.level));
    return this.ok([{ to: uid, msg: { t: "party_list", parties: items.slice(0, PARTY_LIST_MAX) } }], []);
  }

  join(uid: string, id: unknown): PartyResult {
    if (!this.enabled) return fail("DISABLED");
    if (typeof id !== "string") return fail("BAD_REQUEST");
    const me = this.deps.player(uid);
    if (!me) return fail("BAD_REQUEST");
    const p = this.parties.get(id);
    if (!p) return fail("NOT_FOUND");
    if (this.of.has(uid)) return fail("ALREADY_IN_PARTY");
    if (!p.open || this.restricted.has(p.id)) return fail("NOT_OPEN");
    if (p.members.length >= PARTY_MAX) return fail("PARTY_FULL");
    if (this.deps.isBlocked(p.leader, uid) || this.deps.isBlocked(uid, p.leader)) return fail("INVITE_REFUSED");
    const s = this.st(p);
    if (!levelFits(me.level, s)) { const r = this.rangeOf(p); return fail("LEVEL_RANGE", { min: r.min, max: r.max }); }
    if (s.approve) {   // ต้องขอเข้า: เก็บคำขอ แจ้งหัวหน้า (หัวหน้ากดรับ/ปฏิเสธ · หมดอายุเอง)
      const now = this.deps.now(), m = this.requests.get(p.id) ?? new Map<string, number>();
      for (const [u, exp] of m) if (exp <= now) m.delete(u);
      if ((m.get(uid) ?? 0) > now) return fail("REQUEST_PENDING");
      if (m.size >= PARTY_REQUEST_MAX) return fail("REQUEST_FULL");
      m.set(uid, now + PARTY_REQUEST_TTL_MS); this.requests.set(p.id, m);
      const lead = this.deps.player(p.leader) ?? this.seen.get(p.leader);
      return this.ok([
        { to: uid, msg: { t: "party_requested", id: p.id, name: lead?.name ?? "" } },
        { to: p.leader, msg: { t: "party_request", from: { id: uid, name: me.name, level: me.level }, ttlMs: PARTY_REQUEST_TTL_MS } },
        ...this.stateOut(p),
      ], []);
    }
    p.members.push(uid); this.of.set(uid, p.id);
    this.dropInvitesOf(uid); this.dropRequestsOf(uid);
    return this.ok(this.stateOut(p), [...p.members]);
  }

  decline(uid: string, from: unknown): PartyResult {
    if (typeof from !== "string") return fail("BAD_REQUEST");
    if (!this.invites.delete(`${from}|${uid}`)) return fail("INVITE_EXPIRED");
    return this.ok([], []);   // ไม่แจ้งผู้เชิญ (กันถูกรบกวน) คำเชิญหมดอายุเอง
  }

  leave(uid: string): PartyResult {
    const p = this.partyOf(uid);
    if (!p) return fail("NOT_IN_PARTY");
    const r = this.removeMember(p, uid);
    return this.ok(r.out, r.affected);
  }

  kick(uid: string, target: unknown): PartyResult {
    if (typeof target !== "string") return fail("BAD_REQUEST");
    const p = this.partyOf(uid);
    if (!p) return fail("NOT_IN_PARTY");
    if (p.leader !== uid) return fail("NOT_LEADER");
    if (target === uid) return fail("SELF");
    if (!p.members.includes(target)) return fail("NOT_FOUND");
    const r = this.removeMember(p, target);
    return this.ok(r.out, r.affected);
  }

  transfer(uid: string, target: unknown): PartyResult {
    if (typeof target !== "string") return fail("BAD_REQUEST");
    const p = this.partyOf(uid);
    if (!p) return fail("NOT_IN_PARTY");
    if (p.leader !== uid) return fail("NOT_LEADER");
    if (target === uid) return fail("SELF");
    if (!p.members.includes(target)) return fail("NOT_FOUND");
    p.leader = target;
    return this.ok(this.stateOut(p), []);
  }

  setAcceptInvites(uid: string, on: unknown): PartyResult {
    if (typeof on !== "boolean") return fail("BAD_REQUEST");
    if (on) this.noInvites.delete(uid); else this.noInvites.add(uid);
    return this.ok([], []);
  }
  acceptsInvites(uid: string): boolean { return !this.noInvites.has(uid); }

  // ---------------- การเชื่อมต่อ / เวลา ----------------
  onConnect(uid: string): PartyResult {
    this.offlineSince.delete(uid);
    const p = this.partyOf(uid);
    return this.ok(p ? this.stateOut(p) : [], []);
  }
  onDisconnect(uid: string): PartyResult {
    this.noInvites.delete(uid);   // ตัวเลือกนี้อยู่ได้เท่าที่เชื่อมต่อ (ไม่บันทึก D1)
    const p = this.partyOf(uid);
    if (!p) { this.dropInvitesOf(uid); return this.ok([], []); }
    if (!this.offlineSince.has(uid)) this.offlineSince.set(uid, this.deps.now());   // หลุดซ้ำ (close+error) ไม่เลื่อนเวลา
    return this.ok(this.stateOut(p), []);
  }
  /** เรียกเป็นระยะ: คำเชิญหมดอายุ + เอาสมาชิกที่หลุดเกินกำหนดออก */
  sweep(): PartyResult {
    const now = this.deps.now();
    for (const [k, i] of this.invites) if (i.expires <= now) this.invites.delete(k);
    const out: PartyOut[] = [], affected: string[] = [];
    for (const [pid, m] of this.requests) {   // คำขอหมดอายุ: หัวหน้าเห็นรายการใหม่
      const before = m.size; for (const [u, exp] of m) if (exp <= now) m.delete(u);
      if (!m.size) this.requests.delete(pid);
      const p = this.parties.get(pid);
      if (m.size !== before && p) out.push(...this.stateOut(p).filter((o) => o.to === p.leader));
    }
    for (const [uid, since] of [...this.offlineSince]) {
      if (now - since < PARTY_DISCONNECT_GRACE_MS) continue;
      const p = this.partyOf(uid);
      this.offlineSince.delete(uid);
      if (!p) continue;
      console.info("[party] หลุดเกินเวลา เอาออกจากปาร์ตี้", JSON.stringify({ uid: uid.slice(0, 8), offMs: now - since, left: p.members.length - 1 }));   // ผู้เล่นแจ้ง 2026-10-27 "ตี้หลุด": เก็บหลักฐานว่าหลุดจากเหตุนี้ไหม
      const r = this.removeMember(p, uid);
      out.push(...r.out); affected.push(...r.affected);
    }
    return this.ok(out, affected);
  }

  // ---------------- HP ของสมาชิก (MapRoom รายงานผ่าน hub) ----------------
  vitals(uid: string, hp: unknown, maxHp: unknown): { out: PartyOut[]; members: string[] | null; rev: number } {
    const p = this.partyOf(uid);
    const reply = (out: PartyOut[]) => ({ out, members: p ? [...p.members] : null, rev: this.rev });
    if (!p || !Number.isFinite(hp) || !Number.isFinite(maxHp)) return reply([]);
    const m = Math.max(1, Math.floor(maxHp as number)), h = Math.min(m, Math.max(0, Math.floor(hp as number)));
    const info = this.deps.player(uid), prev = this.vit.get(uid);
    const next = { hp: h, maxHp: m, level: info?.level ?? prev?.level ?? 0, map: info?.map ?? prev?.map ?? null };
    if (prev && prev.hp === next.hp && prev.maxHp === next.maxHp && prev.level === next.level && prev.map === next.map) return reply([]);   // ไม่เปลี่ยน ไม่ส่งซ้ำ
    this.vit.set(uid, next);
    const msg: ChatServerMsg = { t: "party_vitals", id: uid, ...next };
    return reply(p.members.filter((u) => u !== uid).map((to) => ({ to, msg })));
  }

  /** เลเวล/แมพของคนนี้เปลี่ยน (presence ใหม่): ส่ง party_vitals ให้เพื่อนร่วมปาตี้ทันที ไม่ต้องรอรอบรายงาน HP · ยังไม่เคยรายงาน HP = ไม่ทำอะไร */
  refreshInfo(uid: string): PartyOut[] {
    const v = this.vit.get(uid);
    return v ? this.vitals(uid, v.hp, v.maxHp).out : [];
  }

  // ---------------- ภายใน ----------------
  private dropInvitesOf(uid: string) {
    for (const [k, i] of this.invites) if (i.from === uid || i.to === uid) this.invites.delete(k);
  }
  /** คนนี้เข้าปาร์ตี้แล้ว: คำขอที่ค้างไว้กับปาร์ตี้อื่นใช้ไม่ได้ */
  private dropRequestsOf(uid: string) { for (const m of this.requests.values()) m.delete(uid); }
  private removeMember(p: Party, uid: string): { out: PartyOut[]; affected: string[] } {
    const out: PartyOut[] = [{ to: uid, msg: { t: "party_state", party: null } }];
    const affected = [uid];
    p.members = p.members.filter((u) => u !== uid);
    this.of.delete(uid); this.vit.delete(uid); this.offlineSince.delete(uid); this.seen.delete(uid);
    if (p.members.length < 2 && !(p.open && p.members.length === 1)) {   // เหลือคนเดียว (หรือไม่เหลือ) = ยุบ · ยกเว้นปาตี้เปิดรับที่ยังมีหัวหน้า
      for (const u of p.members) { out.push({ to: u, msg: { t: "party_state", party: null } }); affected.push(u); this.of.delete(u); this.vit.delete(u); this.offlineSince.delete(u); this.seen.delete(u); }
      this.parties.delete(p.id); this.requests.delete(p.id);
    } else {
      if (p.leader === uid) p.leader = p.members[0];   // หัวหน้าออก → คนที่เข้าก่อน
      out.push(...this.stateOut(p));
      for (const m of p.members) if (!affected.includes(m)) affected.push(m);   // สมาชิกที่เหลือต้องรู้ว่ามีคนออก (ไม่งั้น cache ยังมีคนออกอยู่ → แบ่ง EXP/ฮีลผิด)
    }
    return { out, affected };
  }
}
