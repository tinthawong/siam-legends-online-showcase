// ห้องดันเจี้ยน (ห้อง = ปาร์ตี้จริง + ข้อมูลห้อง) · แยกจาก ChatHub เป็นคลาสล้วนเพื่อเทสต์ได้ (แพ็กหน้าต่างดันเจี้ยน 2026-11-03)
//   กติกา: มีห้องได้ทีละ 1 ห้อง (หัวหน้าปาร์ตี้ที่มีห้อง) · ระหว่างมีห้อง ขอเข้าห้องอื่นไม่ได้ · คำขอค้างได้ทีละ 1 ห้อง (ขอใหม่ = ยกเลิกคำขอเดิม)
//   ห้องรับเข้าทันที (auto) = เข้าเลย · ไม่ auto = คำขอรอหัวหน้ายืนยัน · ใครเข้าได้: ทุกคน / เพื่อนของหัวหน้า / กิลด์เดียวกับหัวหน้า
//   ห้องหายจากรายการเมื่อเต็ม 4 คน หรือเริ่มดันแล้ว (opened) · ออกจากล็อบบี้ = ยุบห้องตัวเอง + ยกเลิกคำขอ (lobbyLeft · MapRoom เรียก)
//   "อยู่ในล็อบบี้" MapRoom ตรวจก่อนเรียก create/join/start (ที่นี่ไม่รู้แมพ)
import { DUNGEON_DEFS, dungeonTier } from "../../shared/dungeon";
import { CLASS_IDS } from "../../shared/classConfig";
import type { DgRoomMeta, DgRoomRow, DgRoomReq } from "../../shared/protocol";
import type { PartyResult } from "./chat/party";

export const DG_ROOM_MAX = 4, DG_ROOM_NAME_MAX = 30, DG_REQ_TTL_MS = 5 * 60_000;
export type DgPriv = "ทุกคน" | "เพื่อน" | "กิลด์";
export interface DgRoomData extends DgRoomMeta { code: string; tier: string; want: string[]; auto: boolean; priv: DgPriv; leader: string }
export interface DgRoomDeps {
  party: {
    partyIdOf(u: string): string | null; leaderOf(u: string): string | null; membersOf(u: string): string[] | null;
    sizeOf(pid: string): number; exists(pid: string): boolean; create(u: string): PartyResult; forceJoin(u: string, pid: string): PartyResult;
    leave(u: string): PartyResult; setRestricted(pid: string, on: boolean): void;
  };
  apply(r: PartyResult, u: string): void;
  info(u: string): { name: string; level: number; cls?: string | null; map?: string | null } | undefined;
  online(u: string): boolean;
  isFriend(a: string, b: string): boolean;
  sameGuild(a: string, b: string): boolean;
  isBad(text: string): boolean;
  now(): number;
  rnd?: () => number;
}
export type DgRes = { ok: true; text?: string } | { ok: false; text: string };
const no = (text: string): DgRes => ({ ok: false, text });
const partyText = (code: string): string => code === "ALREADY_IN_PARTY" ? "คุณอยู่ในปาร์ตี้อยู่แล้ว ออกจากปาร์ตี้ปัจจุบันก่อน" : code === "PARTY_FULL" ? "ห้องเต็มแล้ว" : code === "NOT_FOUND" ? "ไม่พบห้องนี้แล้ว" : "ทำรายการไม่ได้ ลองใหม่อีกครั้ง";
/** ชื่อห้อง: ตัดอักขระควบคุม/ช่องว่างซ้ำ · ไม่เกิน 30 ตัว (นับตามตัวอักษรรวมสระ/วรรณยุกต์) */
export const cleanRoomName = (raw: unknown): string => [...(typeof raw === "string" ? raw : "").replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e]/g, "").replace(/\s+/g, " ").trim()].slice(0, DG_ROOM_NAME_MAX).join("").trim();
const PRIV = (v: unknown): DgPriv => (v === "เพื่อน" ? "เพื่อน" : v === "กิลด์" ? "กิลด์" : "ทุกคน");

export class DgRoomEngine {
  private rooms = new Map<string /* partyId */, DgRoomData>();
  private reqs = new Map<string /* ผู้ขอ */, { pid: string; at: number }>();
  readonly ready = new Set<string>();
  constructor(private d: DgRoomDeps) {}

  private prune() {
    for (const [pid] of this.rooms) if (!this.d.party.exists(pid) || !this.leaderOfPid(pid)) this.closePid(pid);
    const now = this.d.now();
    for (const [u, r] of this.reqs) if (!this.rooms.has(r.pid) || now - r.at > DG_REQ_TTL_MS || this.d.party.partyIdOf(u)) this.reqs.delete(u);
  }
  /** หัวหน้าปัจจุบันของห้อง (โอนหัวหน้าแล้วตามไป) · คนที่สร้างห้องออกจากปาร์ตี้ไปแล้ว = null */
  private leaderOfPid(pid: string): string | null {
    const r = this.rooms.get(pid);
    if (!r || this.d.party.partyIdOf(r.leader) !== pid) return null;
    const ld = this.d.party.leaderOf(r.leader);
    if (ld) r.leader = ld;
    return ld;
  }
  /** ห้องที่ uid เป็นหัวหน้า */
  private ownPid(uid: string): string | null {
    const pid = this.d.party.partyIdOf(uid);
    return pid && this.rooms.has(pid) && this.d.party.leaderOf(uid) === uid ? pid : null;
  }
  private canSee(uid: string, ld: string, m: DgRoomData): boolean {
    return m.priv === "ทุกคน" || (m.priv === "เพื่อน" ? this.d.isFriend(ld, uid) : this.d.sameGuild(ld, uid));
  }
  roomOfParty(pid: string): DgRoomData | undefined { return this.rooms.get(pid); }

  create(uid: string, f: Record<string, unknown>): DgRes {
    this.prune();
    const me = this.d.info(uid);
    if (!me) return no("ยังไม่พร้อม ลองใหม่อีกครั้ง");
    const def = DUNGEON_DEFS[typeof f.dg === "string" ? f.dg : ""] ?? DUNGEON_DEFS.mirror;
    const tier = dungeonTier(def, typeof f.tier === "string" ? f.tier : def.tiers.find((t) => t.label === f.diff)?.key);
    if (me.level < tier.minLevel) return no(`เลเวลไม่ถึง ${tier.minLevel} สร้างห้องระดับ${tier.label}ไม่ได้`);
    const name = cleanRoomName(f.name) || `${def.name} ${tier.label}`;
    if (this.d.isBad(name)) return no("ชื่อห้องมีคำไม่เหมาะสม ใช้ชื่ออื่น");
    const min = Math.max(tier.minLevel, Math.min(me.level, Math.floor(Number(f.min)) || tier.minLevel));
    const want = Array.isArray(f.want) ? [...new Set(f.want.filter((c): c is string => typeof c === "string" && (CLASS_IDS as readonly string[]).includes(c)))] : [];
    let pid = this.d.party.partyIdOf(uid);
    if (pid && this.d.party.leaderOf(uid) !== uid) return no("เฉพาะหัวหน้าปาร์ตี้ที่สร้างห้องได้");
    if (pid && this.rooms.has(pid)) return no("คุณมีห้องแล้ว ยุบห้องเดิมก่อน");
    if (pid && this.d.party.sizeOf(pid) >= DG_ROOM_MAX) return no("ปาร์ตี้เต็มแล้ว");
    this.reqs.delete(uid);   // สร้างห้องเอง = ยกเลิกคำขอเข้าห้องอื่น
    if (!pid) {
      const r = this.d.party.create(uid);
      if (!r.ok) return no(partyText(r.code));
      this.d.apply(r, uid);
      pid = this.d.party.partyIdOf(uid);
      if (!pid) return no("สร้างห้องไม่ได้ ลองใหม่อีกครั้ง");
    }
    const used = new Set([...this.rooms.values()].map((m) => m.code)), rnd = this.d.rnd ?? Math.random;
    let code = "", tries = 0; do code = String(1000 + (tries++ < 50 ? Math.floor(rnd() * 9000) : tries)); while (used.has(code));   // สุ่มซ้ำเกิน 50 ครั้ง = ไล่เลขต่อ (ไม่วนไม่จบ)
    this.rooms.set(pid, { code, name, dg: def.key, tier: tier.key, diff: tier.label, min, max: DG_ROOM_MAX, priv: PRIV(f.priv), want, auto: f.auto !== false, leader: uid });
    this.d.party.setRestricted(pid, true);
    this.ready.delete(uid);
    return { ok: true };
  }

  list(uid: string): DgRoomRow[] {
    this.prune();
    const mine = this.d.party.partyIdOf(uid), myReq = this.reqs.get(uid), rows: DgRoomRow[] = [];
    for (const [pid, m] of this.rooms) {
      const ld = this.leaderOfPid(pid);
      if (!ld) continue;
      const own = pid === mine, members = this.d.party.membersOf(ld) ?? [];
      if (!own && (members.length >= m.max || !this.canSee(uid, ld, m))) continue;   // เต็มแล้ว = หายจากรายการ
      const li = this.d.info(ld);
      rows.push({ id: m.code, name: m.name, dg: m.dg, tier: m.tier, diff: m.diff, ld: li?.name ?? "?", cls: li?.cls ?? "", lv: li?.level ?? 0, min: m.min, n: members.length, max: m.max,
        lock: false, st: members.length >= m.max ? "เต็ม" : "รอ", priv: m.priv, want: m.want, auto: m.auto, mcls: members.map((u) => this.d.info(u)?.cls ?? ""), mine: own, req: myReq?.pid === pid });
    }
    rows.sort((a, b) => Number(!!b.mine) - Number(!!a.mine));
    return rows.slice(0, 60);
  }

  /** ขอเข้าห้อง: auto = เข้าเลย · ไม่ auto = ฝากคำขอ (ทีละ 1 ห้อง) */
  join(uid: string, code: unknown): DgRes {
    this.prune();
    const me = this.d.info(uid);
    if (!me) return no("ยังไม่พร้อม ลองใหม่อีกครั้ง");
    if (this.ownPid(uid)) return no("คุณมีห้องแล้ว ขอเข้าห้องอื่นไม่ได้");
    if (this.d.party.partyIdOf(uid)) return no("คุณอยู่ในปาร์ตี้อยู่แล้ว ออกจากปาร์ตี้ปัจจุบันก่อน");
    const hit = [...this.rooms].find(([, m]) => m.code === code);
    if (!hit) return no("ไม่พบห้องนี้แล้ว");
    const [pid, m] = hit, ld = this.leaderOfPid(pid);
    if (!ld) return no("ไม่พบห้องนี้แล้ว");
    if (me.level < m.min) return no(`เลเวลไม่ถึง ${m.min}`);
    if (this.d.party.sizeOf(pid) >= m.max) return no("ห้องเต็มแล้ว");
    if (!this.canSee(uid, ld, m)) return no(m.priv === "เพื่อน" ? "ห้องนี้เฉพาะเพื่อนของหัวหน้า" : "ห้องนี้เฉพาะกิลด์ของหัวหน้า");
    if (!m.auto) { this.reqs.set(uid, { pid, at: this.d.now() }); return { ok: true, text: "ส่งคำขอแล้ว รอหัวหน้ายืนยัน" }; }
    const r = this.d.party.forceJoin(uid, pid);
    if (!r.ok) return no(partyText(r.code));
    this.reqs.delete(uid);
    this.d.apply(r, uid);
    return { ok: true, text: "เข้าห้องแล้ว" };
  }
  cancel(uid: string): DgRes { return this.reqs.delete(uid) ? { ok: true, text: "ยกเลิกคำขอแล้ว" } : no("ไม่มีคำขอค้างอยู่"); }
  /** หัวหน้าตอบคำขอ */
  answer(uid: string, who: unknown, accept: boolean): DgRes {
    this.prune();
    const pid = this.ownPid(uid);
    if (!pid) return no("เฉพาะหัวหน้าห้อง");
    const u = typeof who === "string" ? who : "", q = this.reqs.get(u);
    if (!q || q.pid !== pid) return no("คำขอนี้หมดอายุแล้ว");
    this.reqs.delete(u);
    if (!accept) return { ok: true, text: "ปฏิเสธคำขอแล้ว" };
    const m = this.rooms.get(pid)!, info = this.d.info(u);
    if (!info || !this.d.online(u)) return no("ผู้ขอออฟไลน์แล้ว");
    if (info.level < m.min) return no(`ผู้ขอเลเวลไม่ถึง ${m.min}`);
    if (this.d.party.sizeOf(pid) >= m.max) return no("ห้องเต็มแล้ว");
    const r = this.d.party.forceJoin(u, pid);
    if (!r.ok) return no(partyText(r.code));
    this.d.apply(r, u);
    return { ok: true, text: `รับ ${info.name} เข้าห้องแล้ว` };
  }
  /** ยุบห้องของตัวเอง (ปาร์ตี้ยังอยู่ · ห้องหายจากรายการ · คำขอที่ค้างถึงห้องนี้หายไปด้วย) */
  disband(uid: string): DgRes {
    const pid = this.ownPid(uid);
    if (!pid) return no("คุณไม่มีห้อง");
    this.closePid(pid);
    return { ok: true, text: "ยุบห้องแล้ว" };
  }
  private closePid(pid: string) {
    this.rooms.delete(pid);
    this.d.party.setRestricted(pid, false);
    for (const [u, r] of this.reqs) if (r.pid === pid) this.reqs.delete(u);
  }
  /** ออกจากแมพล็อบบี้ (วาป/หลุด/ออกเกม): ยุบห้องตัวเอง + ยกเลิกคำขอของตัวเอง */
  lobbyLeft(uid: string): void {
    this.reqs.delete(uid);
    const pid = this.ownPid(uid);
    if (pid) this.closePid(pid);
  }
  /** เริ่มดันแล้ว: ห้องของปาร์ตี้นี้ปิด (หายจากรายการ) */
  opened(pid: string | null): void { if (pid && this.rooms.has(pid)) this.closePid(pid); }

  info(uid: string): { room: DgRoomMeta | null; leader: boolean; members: { id: string; name: string; cls: string | null; level: number; leader: boolean; online: boolean; ready: boolean; map: string | null }[]; reqs: DgRoomReq[]; myReq: string | null } {
    this.prune();
    const pid = this.d.party.partyIdOf(uid), meta = pid ? this.rooms.get(pid) : undefined, ids = this.d.party.membersOf(uid) ?? [], lead = this.d.party.leaderOf(uid);
    const leader = !!lead && lead === uid;
    const reqs = leader && pid && meta ? [...this.reqs].filter(([, r]) => r.pid === pid).map(([u]) => { const i = this.d.info(u); return { id: u, name: i?.name ?? "?", level: i?.level ?? 0, cls: i?.cls ?? null }; }) : [];
    const mr = this.reqs.get(uid), myReq = mr ? this.rooms.get(mr.pid)?.code ?? null : null;
    return {
      room: meta ? { code: meta.code, name: meta.name, dg: meta.dg, tier: meta.tier, diff: meta.diff, min: meta.min, max: meta.max, priv: meta.priv, want: meta.want, auto: meta.auto } : null,
      leader,
      members: ids.map((u) => { const i = this.d.info(u); return { id: u, name: i?.name ?? "?", cls: i?.cls ?? null, level: i?.level ?? 0, leader: u === lead, online: this.d.online(u), ready: this.ready.has(u), map: i?.map ?? null }; }),
      reqs, myReq,
    };
  }
  setReady(uid: string, on: boolean): void {
    const pid = this.d.party.partyIdOf(uid);
    if (!pid || !this.rooms.has(pid)) return;
    if (on) this.ready.add(uid); else this.ready.delete(uid);
  }
  leave(uid: string): void {
    this.ready.delete(uid);
    const r = this.d.party.leave(uid);
    if (r.ok) this.d.apply(r, uid);
    this.prune();
  }
}
