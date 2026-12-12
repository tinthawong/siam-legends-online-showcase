// แกนกติกาเพื่อน (คลาสล้วน ไม่แตะ Cloudflare — ChatHub เอาไปต่อกับ socket) · ข้อมูลถาวรอยู่ D1 ผ่าน FriendStore · ในหน่วยความจำมีแค่แคชของคนที่ต่ออยู่
// ผู้ส่งทุกคำสั่งคือ userId ของ socket (Worker ตรวจ token แล้ว) — พารามิเตอร์จาก client เป็นแค่ "เป้าหมาย" ไม่ใช่ตัวตนผู้ส่ง
// สวิตช์ปิด (FRIENDS_ENABLED=false) = ตอบ DISABLED ทันทีก่อนทำอะไรทั้งนั้น ไม่เรียก FriendStore เลย
import { NAME_RE } from "../../../shared/constants";
import {
  FRIENDS_ENABLED, FRIEND_ID_MAX_LEN, FRIEND_MAX, FRIEND_OUTGOING_MAX, FRIEND_REQUEST_RATE, FRIEND_REQUEST_TTL_MS, type FriendErrorCode,
} from "../../../shared/friendsConfig";
import type { ChatServerMsg, FriendRequestView, FriendState, FriendView } from "../../../shared/protocol";
import type { PlayerInfo } from "./engine";

export interface UserRow { id: string; name: string; level: number; }
export interface PairRow { status: "pending" | "accepted"; requester: string; createdAt: number; }
export interface ListRow { other: string; name: string; level: number; status: "pending" | "accepted"; requester: string; createdAt: number; acceptedAt?: number | null; seen?: number | null; cls?: string | null; }
/** ชั้นข้อมูล (D1 จริงอยู่ที่ friendsStore.ts) · ทุกคู่ส่งเป็น (x, y) ลำดับไหนก็ได้ — store normalize เอง */
export interface FriendStore {
  userByName(name: string): Promise<UserRow | null>;
  pair(x: string, y: string): Promise<PairRow | null>;
  insertPending(x: string, y: string, requester: string, now: number): Promise<boolean>;
  accept(x: string, y: string, requester: string, now: number): Promise<boolean>;
  declinePending(x: string, y: string, requester: string): Promise<boolean>;
  remove(x: string, y: string): Promise<boolean>;
  removeExpiredPair(x: string, y: string, cutoff: number): Promise<void>;
  countAccepted(uid: string): Promise<number>;
  countOutgoing(uid: string): Promise<number>;
  purgeStale(uid: string, cutoff: number): Promise<void>;
  list(uid: string): Promise<ListRow[]>;
}
export interface FriendsDeps {
  now(): number;
  store: FriendStore;
  /** ผู้เล่นที่ต่อ /chat อยู่ตอนนี้ (เลเวล/แมพจาก MapRoom) — ไม่ต่อ = undefined = ออฟไลน์ */
  player(userId: string): PlayerInfo | undefined;
  /** อาชีพ (ถ้าเกมมีระบบอาชีพ) · ไม่ส่ง = ไม่มีอาชีพในรายชื่อ */
  classOf?(userId: string): string | undefined;
}
export interface FriendOut { to: string; msg: ChatServerMsg; }
export type FriendResult = { ok: false; code: FriendErrorCode; extra?: Record<string, unknown> } | { ok: true; out: FriendOut[] };

const fail = (code: FriendErrorCode, extra?: Record<string, unknown>): FriendResult => ({ ok: false, code, extra });
interface Cache { friends: Map<string, { name: string; level: number; seen?: number; since?: number; cls?: string }>; incoming: FriendRequestView[]; outgoing: FriendRequestView[]; }
const validId = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.length <= FRIEND_ID_MAX_LEN;

export class FriendsEngine {
  private enabled: boolean;
  private caches = new Map<string, Cache>();             // เฉพาะคนที่ต่ออยู่ (โหลดตอนต่อ · โหลดซ้ำหลังเปลี่ยน)
  private lastSig = new Map<string, string>();           // userId → ลายเซ็นสถานะที่ส่งล่าสุด (ไม่ส่งซ้ำถ้าไม่เปลี่ยน)
  private rate = new Map<string, number[]>();
  private tails = new Map<string, Promise<void>>();      // ล็อกต่อ userId: คำสั่งที่แตะคนเดียวกันเรียงทีละคำสั่ง (กันสองคำขอพร้อมกันเกิดแถวซ้ำ/เกินเพดาน)

  constructor(private deps: FriendsDeps, opts: { enabled?: boolean } = {}) { this.enabled = opts.enabled ?? FRIENDS_ENABLED; }

  isEnabled(): boolean { return this.enabled; }

  /** a กับ b เป็นเพื่อนกันไหม (ตารางจริงของ a ที่ต่ออยู่) · ปิดสวิตช์/a ไม่ได้ต่ออยู่ = false (เหมือนเดิมก่อนมีระบบเพื่อน) — ใช้กับกระซิบโหมด "เฉพาะเพื่อน" */
  isFriend(a: string, b: string): boolean { return this.enabled && !!this.caches.get(a)?.friends.has(b); }

  // ---------------- ล็อก ----------------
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
  private view(uid: string): FriendState | null {
    const c = this.caches.get(uid); if (!c) return null;
    const friends: FriendView[] = [];
    for (const [id, f] of c.friends) {
      const live = this.deps.player(id), cls = this.deps.classOf?.(id);
      const c2 = cls ?? f.cls;   // อาชีพ: ออนไลน์ = จาก presence · ออฟไลน์ = จากตัวละครในฐาน
      friends.push({ id, name: live?.name ?? f.name, level: live?.level ?? f.level, online: !!live, map: live ? live.map : null, ...(c2 ? { cls: c2 } : {}), ...(!live && f.seen ? { seen: f.seen } : {}), ...(f.since ? { since: f.since } : {}) });
    }
    friends.sort((a, b) => Number(b.online) - Number(a.online) || a.name.localeCompare(b.name, "th"));   // ออนไลน์ก่อน แล้วเรียงชื่อ
    return { friends, incoming: c.incoming, outgoing: c.outgoing, max: FRIEND_MAX, outgoingMax: FRIEND_OUTGOING_MAX };
  }
  private push(uid: string, force: boolean): FriendOut[] {
    const st = this.view(uid); if (!st || !this.deps.player(uid)) return [];
    const sig = JSON.stringify(st);
    if (!force && this.lastSig.get(uid) === sig) return [];
    this.lastSig.set(uid, sig);
    return [{ to: uid, msg: { t: "friend_state", state: st } }];
  }
  /** โหลดแคชของ uid จาก D1 (ล้างคำขอหมดอายุ/แถวกำพร้าก่อน) */
  private async reload(uid: string): Promise<void> {
    const now = this.deps.now();
    await this.deps.store.purgeStale(uid, now - FRIEND_REQUEST_TTL_MS);
    const rows = await this.deps.store.list(uid);
    const c: Cache = { friends: new Map(), incoming: [], outgoing: [] };
    for (const r of rows) {
      if (r.status === "accepted") c.friends.set(r.other, { name: r.name, level: r.level, ...(Number(r.seen) > 0 ? { seen: Number(r.seen) } : {}), ...(Number(r.acceptedAt) > 0 ? { since: Number(r.acceptedAt) } : {}), ...(r.cls ? { cls: r.cls } : {}) });
      else if (r.requester === uid) c.outgoing.push({ id: r.other, name: r.name, level: r.level, at: r.createdAt });
      else c.incoming.push({ id: r.other, name: r.name, level: r.level, at: r.createdAt });
    }
    c.incoming.sort((a, b) => b.at - a.at); c.outgoing.sort((a, b) => b.at - a.at);
    this.caches.set(uid, c);
  }
  /** โหลดใหม่ให้ทุกคนที่เกี่ยวข้องและต่ออยู่ แล้วส่งสถานะ (force) */
  private async refresh(uids: string[]): Promise<FriendOut[]> {
    const out: FriendOut[] = [];
    for (const u of new Set(uids)) if (this.caches.has(u)) { await this.reload(u); out.push(...this.push(u, true)); }
    return out;
  }

  // ---------------- เหตุการณ์การเชื่อมต่อ ----------------
  /** socket /chat ของ uid เชื่อมแล้ว: โหลดรายชื่อ ส่งให้ตัวเอง และบอกเพื่อนที่ออนไลน์ว่าเราเข้ามา */
  async onConnect(uid: string): Promise<FriendOut[]> {
    if (!this.enabled) return [];
    try { await this.reload(uid); } catch { return []; }
    return [...this.push(uid, true), ...this.pushToFriendsOf(uid)];
  }
  /** socket หลุด (ChatHub เอา socket ออกจากตารางก่อนเรียก): บอกเพื่อนว่าเราออฟไลน์ แล้วทิ้งแคช */
  onDisconnect(uid: string): FriendOut[] {
    if (!this.enabled) return [];
    const now0 = this.deps.now(), me = this.caches.get(uid);
    if (me) for (const f of me.friends.keys()) { const e = this.caches.get(f)?.friends.get(uid); if (e) e.seen = now0; }   // "ออนไลน์ล่าสุด" ของเราในรายชื่อเพื่อน = ตอนนี้
    const out = this.pushToFriendsOf(uid);
    this.caches.delete(uid); this.lastSig.delete(uid);
    const now = this.deps.now(), hist = (this.rate.get(uid) ?? []).filter((t) => now - t < FRIEND_REQUEST_RATE.windowMs);   // อัตราส่งคำขอไม่รีเซ็ตเพราะต่อใหม่ (ล้างเมื่อพ้นหน้าต่างเวลาแล้วเท่านั้น)
    if (hist.length) this.rate.set(uid, hist); else this.rate.delete(uid);
    return out;
  }
  /** เลเวล/แมพของ uid เปลี่ยน (MapRoom แจ้ง presence): เพื่อนที่ออนไลน์เห็นค่าใหม่ (ส่งเฉพาะเมื่อสถานะเปลี่ยนจริง) */
  onPresence(uid: string): FriendOut[] {
    if (!this.enabled || !this.caches.has(uid)) return [];
    return this.pushToFriendsOf(uid);
  }
  private pushToFriendsOf(uid: string): FriendOut[] {
    const c = this.caches.get(uid); if (!c) return [];
    const out: FriendOut[] = [];
    for (const f of c.friends.keys()) out.push(...this.push(f, false));
    return out;
  }

  // ---------------- คำสั่งของผู้เล่น ----------------
  async handle(uid: string, m: { t?: unknown; [k: string]: unknown }): Promise<FriendResult> {
    if (!this.enabled) return fail("DISABLED");
    if (!this.deps.player(uid)) return fail("BAD_REQUEST");
    try {
      switch (m.t) {
        case "friend_list": return await this.list(uid);
        case "friend_request": return await this.request(uid, m.name);
        case "friend_accept": return await this.accept(uid, m.id);
        case "friend_decline": return await this.decline(uid, m.id);
        case "friend_remove": return await this.remove(uid, m.id);
        default: return fail("BAD_REQUEST");
      }
    } catch { return fail("BUSY"); }   // D1 ล้ม: ไม่เปลี่ยนอะไรที่ client เห็น ให้ลองใหม่
  }

  private async list(uid: string): Promise<FriendResult> {
    await this.reload(uid);
    return { ok: true, out: this.push(uid, true) };
  }

  private async request(uid: string, name: unknown): Promise<FriendResult> {
    if (typeof name !== "string") return fail("BAD_REQUEST");
    const n = name.trim();
    if (!NAME_RE.test(n)) return fail("BAD_REQUEST");
    const now = this.deps.now();
    const hist = (this.rate.get(uid) ?? []).filter((t) => now - t < FRIEND_REQUEST_RATE.windowMs);
    if (hist.length >= FRIEND_REQUEST_RATE.max) { this.rate.set(uid, hist); return fail("RATE_LIMITED", { retryAfter: FRIEND_REQUEST_RATE.windowMs - (now - hist[0]) }); }
    hist.push(now); this.rate.set(uid, hist);   // นับทุกความพยายาม (รวมที่ถูกปฏิเสธด้านล่าง กันไล่เดาชื่อ)
    const target = await this.deps.store.userByName(n);
    if (!target) return fail("NOT_FOUND");
    if (target.id === uid) return fail("SELF");
    return this.lock([uid, target.id], async (): Promise<FriendResult> => {
      const store = this.deps.store, t = this.deps.now();
      let row = await store.pair(uid, target.id);
      if (row && row.status === "pending" && t - row.createdAt >= FRIEND_REQUEST_TTL_MS) { await store.removeExpiredPair(uid, target.id, t - FRIEND_REQUEST_TTL_MS + 1); row = null; }
      if (row?.status === "accepted") return fail("ALREADY_FRIENDS");
      if (row && row.requester === uid) return fail("ALREADY_SENT");
      const mine = await store.countAccepted(uid);
      if (mine >= FRIEND_MAX) return fail("FRIEND_LIMIT", { max: FRIEND_MAX });
      const theirs = await store.countAccepted(target.id);
      if (theirs >= FRIEND_MAX) return fail("TARGET_FRIEND_LIMIT");
      if (row) {   // อีกฝั่งส่งมาก่อน = ตอบรับอัตโนมัติ
        if (!(await store.accept(uid, target.id, target.id, t))) return fail("NO_REQUEST");
        return { ok: true, out: [{ to: uid, msg: { t: "friend_ok", what: "auto_accepted", name: target.name } }, ...(await this.refresh([uid, target.id]))] };
      }
      if ((await store.countOutgoing(uid)) >= FRIEND_OUTGOING_MAX) return fail("OUTGOING_LIMIT", { max: FRIEND_OUTGOING_MAX });
      if (!(await store.insertPending(uid, target.id, uid, t))) return fail("BUSY");   // ไม่ควรเกิดภายใต้ล็อก · unique ของ DB เป็นด่านสุดท้าย
      return { ok: true, out: [{ to: uid, msg: { t: "friend_ok", what: "sent", name: target.name } }, ...(await this.refresh([uid, target.id]))] };
    });
  }

  private async accept(uid: string, from: unknown): Promise<FriendResult> {
    if (!validId(from)) return fail("BAD_REQUEST");
    if (from === uid) return fail("SELF");
    return this.lock([uid, from], async (): Promise<FriendResult> => {
      const store = this.deps.store, t = this.deps.now();
      const row = await store.pair(uid, from);
      if (!row || row.status !== "pending" || row.requester !== from) return fail("NO_REQUEST");   // รับได้เฉพาะ "ผู้รับ" ของคำขอที่ผู้ส่ง = from
      if (t - row.createdAt >= FRIEND_REQUEST_TTL_MS) { await store.removeExpiredPair(uid, from, t - FRIEND_REQUEST_TTL_MS + 1); await this.refresh([uid, from]); return fail("NO_REQUEST"); }
      if ((await store.countAccepted(uid)) >= FRIEND_MAX) return fail("FRIEND_LIMIT", { max: FRIEND_MAX });
      if ((await store.countAccepted(from)) >= FRIEND_MAX) return fail("TARGET_FRIEND_LIMIT");
      if (!(await store.accept(uid, from, from, t))) return fail("NO_REQUEST");
      const name = this.caches.get(uid)?.incoming.find((r) => r.id === from)?.name;
      return { ok: true, out: [{ to: uid, msg: { t: "friend_ok", what: "accepted", ...(name ? { name } : {}) } }, ...(await this.refresh([uid, from]))] };
    });
  }

  private async decline(uid: string, from: unknown): Promise<FriendResult> {
    if (!validId(from)) return fail("BAD_REQUEST");
    if (from === uid) return fail("SELF");
    return this.lock([uid, from], async (): Promise<FriendResult> => {
      if (!(await this.deps.store.declinePending(uid, from, from))) return fail("NO_REQUEST");   // ปฏิเสธได้เฉพาะคำขอที่ส่งมาหาเรา
      return { ok: true, out: [{ to: uid, msg: { t: "friend_ok", what: "declined" } }, ...(await this.refresh([uid, from]))] };
    });
  }

  /** ลบเพื่อน (หรือยกเลิกคำขอที่เราส่งไป): ลบได้เฉพาะแถวของคู่ (uid, id) — uid เป็นสมาชิกของคู่นั้นโดยโครงสร้างของคีย์ */
  private async remove(uid: string, id: unknown): Promise<FriendResult> {
    if (!validId(id)) return fail("BAD_REQUEST");
    if (id === uid) return fail("SELF");
    return this.lock([uid, id], async (): Promise<FriendResult> => {
      const name = this.caches.get(uid)?.friends.get(id)?.name ?? this.caches.get(uid)?.outgoing.find((r) => r.id === id)?.name;
      if (!(await this.deps.store.remove(uid, id))) return fail("NOT_FRIENDS");
      return { ok: true, out: [{ to: uid, msg: { t: "friend_ok", what: "removed", ...(name ? { name } : {}) } }, ...(await this.refresh([uid, id]))] };
    });
  }
}
