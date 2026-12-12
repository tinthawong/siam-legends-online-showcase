// ระบบดวล 1v1 ฝั่ง ChatHub (ศูนย์กลางเดียวทั้งเซิร์ฟ): คิวหาคู่ · คำท้า · สร้างแมตช์ · สิทธิ์เข้าห้องดวล · บันทึกผล/แต้ม
// กติกาใน shared/duelRanked.ts (อ่านจาก shared/data/duelRules.json) · สนามจริงอยู่ใน MapRoom (ห้องแยก "<duel-N>^<inst>")
// สิทธิ์ห้อง (assign) อยู่ในหน่วยความจำเหมือนหอคอย/ดันเจี้ยน · ChatHub รีสตาร์ตระหว่างแมตช์ = ห้องดวลจบเองแบบไม่มีผล (ดู MapRoom rdTick)
import {
  RD_INVITE_MS, RD_JOIN_WAIT_MS, RD_MAPS, RD_QUEUE_TIMEOUT_MS, RD_RANKED_PER_DAY, RD_VS_MS, rdApply, rdMapName, rdOpen, rdPair, rdSeason, rdSeasonEnd, rdWindow,
  type RdDelta, type RdOutcome, type RdState,
} from "../../../shared/duelRanked";
import type { RdLobby, RdMatch, RdSide, RdStats } from "../../../shared/protocol";
import type { RdRow, RdScope, RdStore } from "../rdStore";

export interface RdHubDeps {
  now(): number;
  store: RdStore;
  online(uid: string): { name: string; level: number; cls: string | null; room: string | null } | null;
  byName(name: string): string | null;
  send(uid: string, m: unknown): void;
  /** ห้องของผู้เล่นตรวจว่าพร้อมดวลไหม (ไม่ตาย ไม่อยู่ดันเจี้ยน/หอคอย/ห้องบอส ไม่ได้กำลังวาป) → null = พร้อม / ข้อความเหตุผล */
  check(uid: string, room: string): Promise<string | null>;
  /** ห้องของผู้เล่น: จำจุดเดิม → หน้า VS → วาปเข้าห้องดวลหลัง RD_VS_MS · false = ดึงไม่ได้ */
  pull(uid: string, room: string, m: RdMatch, side: "red" | "blue"): Promise<boolean>;
  /** ยกเลิกการดึง (อีกฝั่งดึงไม่สำเร็จ) */
  abort(uid: string, room: string): Promise<void>;
  friends(uid: string): Promise<string[]>;
  rng?: () => number;
}
interface Q { uid: string; points: number; since: number; last: readonly string[] }
interface Inv { id: string; from: string; to: string; until: number }
/** สิทธิ์ห้องดวลหมดอายุ (กันค้าง: แมตช์ยาวสุด ~5 ยก × 1.5 นาที + รอเข้า/ตัดสิน) */
export const RD_ASSIGN_MS = 20 * 60_000;
/** ผู้เล่นที่กำลังถูกจับคู่ (ระหว่างตรวจ/ดึง) ห้ามเข้าคิว/รับคำท้าซ้อน */
const BUSY_MS = 15_000;

export class RdHub {
  private queue = new Map<string, Q>();
  private invites = new Map<string, Inv>();
  private assign = new Map<string, { m: RdMatch; side: "red" | "blue"; until: number; seen?: boolean }>();
  private busy = new Map<string, number>();
  private seq = 0;
  private timer: ReturnType<typeof setInterval> | null = null;
  constructor(private d: RdHubDeps) {}

  // ---------- สถานะ ----------
  /** สิทธิ์เข้าห้องดวลของผู้เล่น (Worker ใช้ส่งไปห้อง "<map>^<inst>") */
  matchOf(uid: string): { m: RdMatch; side: "red" | "blue" } | null {
    const a = this.assign.get(uid);
    if (!a) return null;
    if (a.until < this.d.now()) { this.assign.delete(uid); return null; }
    return { m: a.m, side: a.side };
  }
  inQueue(uid: string) { return this.queue.has(uid); }
  private isBusy(uid: string) { const t = this.busy.get(uid); return !!t && t > this.d.now(); }
  private engaged(uid: string): string | null {
    if (this.matchOf(uid)) return "กำลังอยู่ในแมตช์ดวล";
    if (this.isBusy(uid)) return "กำลังจับคู่ดวล";
    return null;
  }
  /** ห้องที่ผู้เล่นอยู่ตอนนี้เข้าคิว/รับคำท้าได้ไหม (ห้องแยก = ดันเจี้ยน/หอคอย/ห้องดวล) */
  private roomBlock(uid: string): string | null {
    const o = this.d.online(uid);
    if (!o) return "ผู้เล่นไม่ได้ออนไลน์";
    if (!o.room) return "กำลังเดินทาง ลองใหม่อีกครั้ง";
    if (o.room.includes("^")) return "ออกจากดันเจี้ยน/หอคอยก่อน";
    return null;
  }

  async lobby(uid: string): Promise<RdLobby> {
    const now = this.d.now(), s = await this.d.store.load(uid, now), w = rdWindow(now), q = this.queue.get(uid);
    return {
      points: s.points, tier: s.tier, prot: s.prot, streak: s.streak, bestStreak: s.bestStreak, wins: s.wins, losses: s.losses, draws: s.draws,
      tokens: s.tokens, dayTokens: s.dayTokens, rankedLeft: Math.max(0, RD_RANKED_PER_DAY - s.dayRanked), rankNo: await this.d.store.rankOf(uid, s.points, now),
      seasonBest: s.seasonBest, open: rdOpen(now), openAt: w.openAt, closeAt: w.closeAt, season: rdSeason(now), seasonEnd: rdSeasonEnd(rdSeason(now)),
      queuedAt: q ? q.since : 0, now,
    };
  }
  async board(uid: string, scope: RdScope): Promise<{ rows: RdRow[]; me: RdRow | null; myRank: number }> {
    const now = this.d.now(), o = this.d.online(uid);
    const rows = await this.d.store.top(now, scope, scope === "friends" ? { friends: [uid, ...(await this.d.friends(uid))] } : scope === "class" ? { cls: o?.cls ?? null } : {});
    const s = await this.d.store.load(uid, now), i = rows.findIndex((r) => r.uid === uid);
    const me: RdRow = { uid, name: o?.name ?? "", cls: o?.cls ?? null, level: o?.level ?? 0, points: s.points, tier: s.tier, wins: s.wins, losses: s.losses };
    return { rows, me, myRank: i >= 0 ? i + 1 : 0 };
  }

  // ---------- คิว ----------
  async queueJoin(uid: string): Promise<string | null> {
    const now = this.d.now();
    if (!rdOpen(now)) return "นอกเวลาจัดอันดับ (เปิด 18:00 ถึง 23:00) ยังท้าเพื่อนได้";
    if (this.queue.has(uid)) return null;
    const why = this.engaged(uid) ?? this.roomBlock(uid);
    if (why) return why;
    const s = await this.d.store.load(uid, now);
    if (s.dayRanked >= RD_RANKED_PER_DAY) return `ดวลจัดอันดับครบ ${RD_RANKED_PER_DAY} ครั้งวันนี้แล้ว`;
    this.queue.set(uid, { uid, points: s.points, since: now, last: s.last });
    this.timerSync();
    this.d.send(uid, { t: "rd_q", st: "wait", since: now });
    return null;
  }
  queueLeave(uid: string, quiet = false) {
    if (!this.queue.delete(uid)) return;
    this.timerSync();
    if (!quiet) this.d.send(uid, { t: "rd_q", st: "idle" });
  }
  /** ทุก 1 วิ: หมดเวลารอ → แจ้ง · จับคู่ตามช่วงแต้ม · ล้างคำท้า/สิทธิ์ที่หมดอายุ */
  tick() {
    const now = this.d.now();
    for (const [id, v] of this.invites) if (v.until < now) { this.invites.delete(id); this.d.send(v.from, { t: "rd_note", text: "คำท้าหมดเวลา" }); this.d.send(v.to, { t: "rd_invite_end", id }); }
    for (const [u, a] of this.assign) if (a.until < now) this.assign.delete(u);
    {   // ไม่มีใครถึงห้องดวลเลย (หลุด/รีเฟรชช่วงหน้า VS · ห้องไม่ถูกสร้าง = ไม่มีใครเรียก result/cancel): ปลดสิทธิ์ ไม่ต้องรอ 20 นาที
      const insts = new Map<string, { m: RdMatch; seen: boolean }>();
      for (const [u, a] of this.assign) {
        if (!a.seen && this.d.online(u)?.room === `${a.m.map}^${a.m.inst}`) a.seen = true;
        const x = insts.get(a.m.inst); insts.set(a.m.inst, { m: a.m, seen: (x?.seen ?? false) || !!a.seen });
      }
      for (const [inst, x] of insts) if (!x.seen && now > x.m.vsAt + RD_JOIN_WAIT_MS + 15_000) this.cancel(inst);
    }
    for (const q of [...this.queue.values()]) {
      if (now - q.since >= RD_QUEUE_TIMEOUT_MS) { this.queue.delete(q.uid); this.d.send(q.uid, { t: "rd_q", st: "timeout" }); continue; }
      if (!this.d.online(q.uid)) this.queue.delete(q.uid);
    }
    if (!rdOpen(now)) for (const u of [...this.queue.keys()]) { this.queue.delete(u); this.d.send(u, { t: "rd_q", st: "closed" }); }
    for (const [a, b] of rdPair([...this.queue.values()], now)) {
      this.queue.delete(a.uid); this.queue.delete(b.uid);
      void this.start(a.uid, b.uid, true, [a, b]);
    }
    this.timerSync();
  }
  private timerSync() {
    const work = this.queue.size > 0 || this.invites.size > 0 || this.assign.size > 0;
    if (work && !this.timer) this.timer = setInterval(() => this.tick(), 1000);
    else if (!work && this.timer) { clearInterval(this.timer); this.timer = null; }
  }
  dispose() { if (this.timer) clearInterval(this.timer); this.timer = null; }

  // ---------- คำท้า ----------
  async challenge(from: string, toName: string): Promise<string | null> {
    const to = this.d.byName(toName.trim());
    if (!to) return "ไม่พบผู้เล่นนี้ หรือไม่ได้ออนไลน์";
    if (to === from) return "ท้าตัวเองไม่ได้";
    const why = this.engaged(from) ?? this.roomBlock(from);
    if (why) return why;
    const why2 = this.engaged(to) ?? this.roomBlock(to);
    if (why2) return `${toName}: ${why2}`;
    if ([...this.invites.values()].some((v) => v.from === from)) return "ส่งคำท้าไปแล้ว รอคำตอบก่อน";
    if ([...this.invites.values()].some((v) => v.to === to)) return `${toName} มีคำท้าค้างอยู่`;
    const now = this.d.now(), o = this.d.online(from), st = await this.d.store.loadMany([from, to], now), s = st.get(from)!;
    if (!o) return "ออฟไลน์อยู่";
    const ranked = rdOpen(now) && [...st.values()].every((x) => x.dayRanked < RD_RANKED_PER_DAY);   // ป้ายบนคำท้า (ตัดสินจริงตอนรับ)
    const id = `${now.toString(36)}${(++this.seq).toString(36)}`, until = now + RD_INVITE_MS;
    this.invites.set(id, { id, from, to, until });
    this.timerSync();
    this.d.send(to, { t: "rd_invite", id, until, now, ranked, from: { name: o.name, cls: o.cls, level: o.level, tier: s.tier, points: s.points } });
    this.d.send(from, { t: "rd_note", text: `ส่งคำท้าถึง ${toName} แล้ว (รอ ${Math.round(RD_INVITE_MS / 1000)} วิ)` });
    return null;
  }
  async answer(uid: string, id: string, ok: boolean): Promise<string | null> {
    const v = this.invites.get(id);
    if (!v || v.to !== uid) return "คำท้านี้หมดอายุแล้ว";
    this.invites.delete(id);
    const name = this.d.online(uid)?.name ?? "อีกฝ่าย";
    if (!ok) { this.d.send(v.from, { t: "rd_note", text: `${name} ปฏิเสธคำท้า` }); this.timerSync(); return null; }
    if (!this.d.online(v.from)) return "ผู้ท้าออฟไลน์ไปแล้ว";
    const why = this.engaged(uid) ?? this.engaged(v.from);
    if (why) { this.d.send(v.from, { t: "rd_note", text: "เริ่มดวลไม่ได้ อีกฝ่ายกำลังจับคู่/อยู่ในแมตช์" }); this.timerSync(); return why; }
    this.queueLeave(v.from, true); this.queueLeave(uid, true);
    const now = this.d.now(), st = await this.d.store.loadMany([v.from, uid], now);
    const ranked = rdOpen(now) && [...st.values()].every((s) => s.dayRanked < RD_RANKED_PER_DAY);   // นอกเวลา/ครบโควตา = ดวลกระชับมิตร (ไม่คิดแต้ม)
    void this.start(v.from, uid, ranked, null);
    return null;
  }

  // ---------- เริ่มแมตช์ ----------
  /** ตรวจทั้งคู่ → สร้างแมตช์ (สุ่มแมพ/ฝั่ง) → ดึงทั้งคู่ · ไม่สำเร็จ = แจ้งเหตุผล + คนจากคิวที่ยังพร้อมกลับเข้าคิว (เวลารอเดิม) */
  async start(a: string, b: string, ranked: boolean, fromQueue: [Q, Q] | null): Promise<RdMatch | null> {
    const now = this.d.now(), rng = this.d.rng ?? Math.random;
    if (this.engaged(a) || this.engaged(b)) {   // จับคู่ซ้อน (คิว + คำท้าพร้อมกัน): งานหลังยกเลิก ไม่แตะสิทธิ์ของงานแรก
      if (fromQueue) for (const q of fromQueue) if (!this.engaged(q.uid) && this.d.online(q.uid) && rdOpen(now)) { this.queue.set(q.uid, q); this.d.send(q.uid, { t: "rd_q", st: "wait", since: q.since }); }
      return null;
    }
    const tok = now + BUSY_MS;
    for (const u of [a, b]) this.busy.set(u, tok);
    const done = () => { for (const u of [a, b]) if (this.busy.get(u) === tok) this.busy.delete(u); this.timerSync(); };
    const requeue = (bad: string[]) => {   // คนจากคิวที่ยังพร้อม = กลับเข้าคิว · คนอื่นทุกคน = rd_q idle (หน้าจอไม่ค้าง "กำลังหา")
      const back = new Set<string>();
      if (fromQueue) for (const q of fromQueue) if (!bad.includes(q.uid) && !this.matchOf(q.uid) && this.d.online(q.uid) && rdOpen(this.d.now())) { this.queue.set(q.uid, q); back.add(q.uid); this.d.send(q.uid, { t: "rd_q", st: "wait", since: q.since }); }
      for (const u of [a, b]) if (!back.has(u)) this.d.send(u, { t: "rd_q", st: "idle" });
    };
    let m: RdMatch | null = null, pulled: string | null = null;
    try {
    const rooms = [a, b].map((u) => this.d.online(u)?.room ?? null);
    const bad: string[] = [];
    for (const [i, u] of [a, b].entries()) {
      const r = rooms[i];
      const why = !r || r.includes("^") ? "ไม่พร้อมดวล" : await this.d.check(u, r).catch(() => "ไม่พร้อมดวล");
      if (why) { bad.push(u); this.d.send(u, { t: "rd_q", st: "idle" }); this.d.send(u, { t: "rd_note", text: `เริ่มดวลไม่ได้: ${why}` }); }
    }
    if (bad.length) {
      for (const u of [a, b]) if (!bad.includes(u)) { if (!fromQueue) this.d.send(u, { t: "rd_note", text: "อีกฝ่ายยังไม่พร้อมดวล" }); }
      requeue(bad); done(); return null;
    }
    const st = await this.d.store.loadMany([a, b], now);
    const off = [a, b].filter((u) => !this.d.online(u));   // แชทหลุดระหว่างตรวจ/โหลด = เริ่มไม่ได้
    if (off.length) { for (const u of [a, b]) this.d.send(u, { t: "rd_note", text: "อีกฝ่ายออฟไลน์ไปแล้ว" }); requeue(off); done(); return null; }
    const swap = rng() < 0.5, [ru, bu] = swap ? [b, a] : [a, b];
    const side = (u: string): RdSide => { const o = this.d.online(u)!, s = st.get(u)!; return { uid: u, name: o.name, cls: o.cls, level: o.level, tier: s.tier, points: s.points }; };
    const map = RD_MAPS[Math.floor(rng() * RD_MAPS.length) % RD_MAPS.length];
    const t = this.d.now();   // เวลาใหม่หลัง RPC/โหลด: หน้า VS ได้ครบ 3.5 วิ
    m = { inst: `${t.toString(36)}${Math.floor(rng() * 1e6).toString(36)}`, map, mapName: rdMapName(map), ranked, red: side(ru), blue: side(bu), created: t, vsAt: t + RD_VS_MS };
    for (const [u, sd] of [[ru, "red"], [bu, "blue"]] as const) this.assign.set(u, { m, side: sd, until: t + RD_ASSIGN_MS });
    const okA = await this.d.pull(ru, rooms[[a, b].indexOf(ru)]!, m, "red").catch(() => false);
    if (okA) pulled = ru;
    const okB = okA && await this.d.pull(bu, rooms[[a, b].indexOf(bu)]!, m, "blue").catch(() => false);
    if (!okA || !okB) {
      if (okA) await this.d.abort(ru, rooms[[a, b].indexOf(ru)]!).catch(() => {});
      pulled = null;
      const mi = m.inst;
      for (const u of [ru, bu]) if (this.assign.get(u)?.m.inst === mi) this.assign.delete(u);
      for (const u of [a, b]) this.d.send(u, { t: "rd_note", text: "เริ่มดวลไม่สำเร็จ ลองใหม่อีกครั้ง" });
      requeue([!okA ? ru : bu]); done(); return null;
    }
    for (const u of [a, b]) this.d.send(u, { t: "rd_q", st: "found" });
    done();
    return m;
    } catch {   // DB/RPC ล้มกลางทาง: ยกเลิกการดึงที่ทำไปแล้ว ปลดสิทธิ์ แจ้งทั้งคู่ (เดิม: ค้าง "กำลังหา" + ห้ามเข้าคิว 15 วิ)
      if (pulled) { const r = [a, b].indexOf(pulled); const room = this.d.online(pulled)?.room; if (r >= 0 && room) await this.d.abort(pulled, room).catch(() => {}); }
      if (m) { const mi = m.inst; for (const [u, x] of this.assign) if (x.m.inst === mi) this.assign.delete(u); }
      for (const u of [a, b]) this.d.send(u, { t: "rd_note", text: "เริ่มดวลไม่สำเร็จ ลองใหม่อีกครั้ง" });
      requeue([]); done(); return null;
    }
  }

  // ---------- จบแมตช์ (MapRoom ของห้องดวลเรียก) ----------
  /** winner = uid ผู้ชนะ / null = เสมอ · คืนผลต่อคน (แต้ม เหรียญ แรงก์ก่อน/หลัง) · เรียกซ้ำด้วย inst เดิม = ได้ผลเดิม ไม่คิดซ้ำ */
  private results = new Map<string, Record<string, { d: RdDelta; s: RdState }>>();
  async result(inst: string, winner: string | null, score: string, reason: string, stats: Record<string, RdStats>): Promise<Record<string, { d: RdDelta; s: RdState }> | null> {
    if (this.results.has(inst)) return this.results.get(inst)!;
    const a = [...this.assign.values()].find((x) => x.m.inst === inst);
    if (!a) return null;   // ChatHub รีสตาร์ต/หมดอายุ = ไม่มีสิทธิ์ตัดสิน (ไม่คิดแต้ม)
    const m = a.m, now = this.d.now(), st = await this.d.store.loadMany([m.red.uid, m.blue.uid], now);
    const out: Record<string, { d: RdDelta; s: RdState }> = {};
    const stmts = [];
    for (const [me, opp] of [[m.red.uid, m.blue.uid], [m.blue.uid, m.red.uid]]) {
      const res: RdOutcome = winner === null ? "draw" : winner === me ? "win" : "lose";
      const r = rdApply(st.get(me)!, res, m.ranked, opp, now);
      out[me] = r; stmts.push(this.d.store.save(me, r.s, now));
    }
    stmts.push(this.d.store.match({ id: inst, red: m.red.uid, blue: m.blue.uid, map: m.map, ranked: m.ranked, winner, score, reason, created: m.created, ended: now }));
    try { await this.d.store.commit(stmts); }
    catch (e) { for (const [u, x] of this.assign) if (x.m.inst === inst) this.assign.delete(u); this.timerSync(); throw e; }   // บันทึกไม่สำเร็จ: ปลดสิทธิ์ (เดิมค้าง "อยู่ในแมตช์" 20 นาที)
    this.results.set(inst, out);
    if (this.results.size > 200) this.results.delete(this.results.keys().next().value!);
    this.assign.delete(m.red.uid); this.assign.delete(m.blue.uid);
    void stats;
    this.timerSync();
    return out;
  }
  /** ห้องดวลจบแบบไม่มีผล (ทั้งคู่ไม่มา/เซิร์ฟเวอร์ปิด) → ปลดสิทธิ์ */
  cancel(inst: string) { for (const [u, a] of this.assign) if (a.m.inst === inst) this.assign.delete(u); this.timerSync(); }
  /** ผู้เล่นตัดการเชื่อมต่อแชท: ออกจากคิว (คำท้าที่ค้างหมดอายุเอง) */
  left(uid: string) { this.queueLeave(uid, true); }
}

