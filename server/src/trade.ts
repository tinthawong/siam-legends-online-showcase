// เอนจินเทรดตรงระหว่างผู้เล่น (คลาสล้วน · MapRoom ต่อกับผู้เล่นจริงผ่าน TradeActor) — กติกาที่ shared/tradeConfig.ts · เอกสาร docs/trade.md
// หลักความปลอดภัย: ผู้ส่งคำสั่งคือผู้เล่นของ socket เสมอ · ตรวจของ/เบี้ย/ระยะ/กระเป๋า "ใหม่ทุกครั้งตอนแลกจริง" ไม่เชื่อรายการที่ยื่นไว้ก่อนหน้า
// แลกในหน่วยความจำ (ห้องเดียวกัน = เธรดเดียว ไม่มีสองคนแลกพร้อมกัน) แล้วบันทึกสองคนใน D1 batch เดียว · บันทึกล้ม = คืนสภาพเดิมทั้งคู่
import { econ } from "./econLog";
import { GEAR_BAG_MAX, matRoom } from "../../shared/bagLimit";
import { cardDefOf } from "../../shared/cardConfig";
import { ITEMS } from "../../shared/items";
import { isRedBound } from "../../shared/marketConfig";
import {
  TRADE_COUNTDOWN_MS, TRADE_DAILY_MAX, TRADE_ENABLED, TRADE_FEE_PCT, TRADE_IDLE_TTL_MS, TRADE_INVITE_TTL_MS, TRADE_MAX_MONEY, TRADE_MAX_SLOTS, TRADE_MIN_LEVEL, TRADE_RANGE_TILES, TRADE_RATE, TRADE_VIP_ONLY, tradeFee,
  type TradeCloseReason, type TradeErrorCode,
} from "../../shared/tradeConfig";
import type { ServerMsg, TradeGearView, TradeSideView } from "../../shared/protocol";
import type { ItemInst } from "./gearStore";

/** ผู้เล่นในมุมของเอนจิน (MapRoom ส่ง Player จริงเข้ามา — ฟิลด์ตรงชื่อกัน) */
export interface TradeActor {
  id: string; userId: string; name: string; level: number; money: number;
  inv: Map<string, number>; items: ItemInst[]; gearRemoved: Set<string>;
  x: number; y: number;                  // หน่วยช่อง
  dead: boolean; vip?: boolean; busy?: boolean;         // busy = วาป/กำลังทำรายการอื่น (หรือให้ deps.busy ตัดสิน)
}
export interface TradeDeps {
  now(): number;
  byId(id: string): TradeActor | undefined;
  byName(name: string): TradeActor | undefined;
  /** วาป/เปิดร้าน/กำลังทำรายการอื่น (ไม่ส่ง = ดู actor.busy) */
  busy?(actor: TradeActor): boolean;
  send(actorId: string, msg: ServerMsg): void;
  /** บันทึกทั้งคู่ใน batch เดียว · false = ล้ม */
  persist(list: TradeActor[]): Promise<boolean>;
  /** แลกสำเร็จแล้ว: ส่งกระเป๋า/เงินใหม่ให้ทั้งคู่ ฯลฯ */
  afterApply(list: TradeActor[]): void;
  newInstId(): string;
  /** โควตาเทรดต่อวัน: เหลือกี่ครั้ง / บันทึกว่าเทรดสำเร็จ 1 ครั้ง (ไม่ส่ง = ไม่จำกัด) */
  /** VIP ตอนนี้ไหม (ไม่ส่ง = ดู actor.vip) */
  isVip?(a: TradeActor): boolean;
  daily?: { left(a: TradeActor): number; used(a: TradeActor): void };
  setOrigin?(actor: TradeActor, inst: ItemInst, name: string | null | undefined): void;
}
interface Offer { stacks: { item: string; qty: number }[]; gear: string[]; money: number }
interface Session { id: number; a: string; b: string; open: boolean; offers: Record<string, Offer>; ready: Record<string, boolean>; confirmed: Record<string, boolean>; execAt: number; rev: number; startedAt: number; touchedAt: number; executing: boolean }
const emptyOffer = (): Offer => ({ stacks: [], gear: [], money: 0 });
const isInt = (n: unknown): n is number => typeof n === "number" && Number.isInteger(n);

export class TradeEngine {
  private sessions = new Map<number, Session>();
  private byActor = new Map<string, Session>();
  private rate = new Map<string, number[]>();
  private seq = 0;
  constructor(private deps: TradeDeps, private opts: { enabled?: boolean; vipOnly?: boolean; twoStep?: boolean; feePct?: number; countdownMs?: number } = {}) {}
  private get vipOnly() { return this.opts.vipOnly ?? TRADE_VIP_ONLY; }
  private get twoStep() { return this.opts.twoStep ?? true; }
  private get feePct() { return this.opts.feePct ?? TRADE_FEE_PCT; }
  private get countdownMs() { return this.opts.countdownMs ?? TRADE_COUNTDOWN_MS; }
  private isVip(a: TradeActor): boolean { return this.deps.isVip ? this.deps.isVip(a) : !!a.vip; }
  private dailyLeft(a: TradeActor): number { return this.deps.daily ? this.deps.daily.left(a) : TRADE_DAILY_MAX; }
  isEnabled() { return this.opts.enabled ?? TRADE_ENABLED; }
  activeCount() { return this.sessions.size; }
  inTrade(actorId: string) { return this.byActor.has(actorId); }

  private err(id: string, code: TradeErrorCode): TradeErrorCode { this.deps.send(id, { t: "trade_error", code }); return code; }
  private limited(id: string): boolean {
    const now = this.deps.now(), hist = (this.rate.get(id) ?? []).filter((t) => now - t < TRADE_RATE.windowMs);
    if (hist.length >= TRADE_RATE.max) { this.rate.set(id, hist); return true; }
    hist.push(now); this.rate.set(id, hist); return false;
  }
  private isBusy(a: TradeActor) { return this.deps.busy ? this.deps.busy(a) : !!a.busy; }
  private dist(a: TradeActor, b: TradeActor) { return Math.hypot(a.x - b.x, a.y - b.y); }
  private other(s: Session, id: string) { return id === s.a ? s.b : s.a; }

  // ---------------- ขอ/ตอบ ----------------
  request(id: string, name: unknown): TradeErrorCode | null {
    if (!this.isEnabled()) return this.err(id, "DISABLED");
    const me = this.deps.byId(id); if (!me) return null;
    if (me.dead) return this.err(id, "DEAD");
    if (typeof name !== "string" || !name.trim() || name.length > 32) return this.err(id, "BAD_REQUEST");
    if (this.limited(id)) return this.err(id, "RATE_LIMITED");
    const you = this.deps.byName(name.trim());
    if (!you || you.dead || this.isBusy(you)) return this.err(id, "NOT_FOUND");
    if (you.id === me.id) return this.err(id, "SELF");
    if (me.level < TRADE_MIN_LEVEL || you.level < TRADE_MIN_LEVEL) return this.err(id, "LEVEL");
    if (this.vipOnly && !this.isVip(me)) return this.err(id, "NOT_VIP_ME");
    if (this.vipOnly && !this.isVip(you)) return this.err(id, "NOT_VIP_THEM");
    if (this.dailyLeft(me) <= 0) return this.err(id, "DAILY_ME");
    if (this.dailyLeft(you) <= 0) return this.err(id, "DAILY_THEM");
    if (this.byActor.has(me.id)) return this.err(id, "BUSY_ME");
    if (this.byActor.has(you.id)) return this.err(id, "BUSY_THEM");
    if (this.dist(me, you) > TRADE_RANGE_TILES) return this.err(id, "TOO_FAR");
    const now = this.deps.now();
    const s: Session = { id: ++this.seq, a: me.id, b: you.id, open: false, offers: { [me.id]: emptyOffer(), [you.id]: emptyOffer() }, ready: { [me.id]: false, [you.id]: false }, confirmed: { [me.id]: false, [you.id]: false }, execAt: 0, rev: 0, startedAt: now, touchedAt: now, executing: false };
    this.sessions.set(s.id, s); this.byActor.set(me.id, s); this.byActor.set(you.id, s);
    this.deps.send(you.id, { t: "trade_invite", from: me.name, ttlMs: TRADE_INVITE_TTL_MS });
    return null;
  }

  respond(id: string, accept: unknown): TradeErrorCode | null {
    if (!this.isEnabled()) return this.err(id, "DISABLED");
    const s = this.byActor.get(id);
    if (!s || s.open || s.b !== id) return this.err(id, "NO_SESSION");   // ตอบได้เฉพาะผู้ถูกเชิญ
    if (accept !== true) { this.close(s, "declined"); return null; }
    const a = this.deps.byId(s.a), b = this.deps.byId(s.b);
    if (!a || !b || a.dead || b.dead) { this.close(s, "left"); return null; }
    if (this.dist(a, b) > TRADE_RANGE_TILES) { this.close(s, "far"); return null; }
    s.open = true; s.touchedAt = this.deps.now(); s.rev++;
    this.push(s);
    return null;
  }

  // ---------------- ยื่นของ / พร้อม ----------------
  offer(id: string, m: { stacks?: unknown; gear?: unknown; money?: unknown }): TradeErrorCode | null {
    const s = this.byActor.get(id), me = this.deps.byId(id);
    if (!s || !s.open || !me) return this.err(id, "NO_SESSION");
    if (s.executing) return this.err(id, "STALE");
    if (this.limited(id)) return this.err(id, "RATE_LIMITED");
    const parsed = this.parseOffer(me, m);
    if (typeof parsed === "string") return this.err(id, parsed);
    s.offers[id] = parsed; this.unlock(s); s.rev++; s.touchedAt = this.deps.now();   // รายการเปลี่ยน = ทุกคนต้องกดพร้อมใหม่
    this.push(s);
    return null;
  }

  ready(id: string, rev: unknown, on: unknown): TradeErrorCode | null {
    const s = this.byActor.get(id);
    if (!s || !s.open) return this.err(id, "NO_SESSION");
    if (s.executing) return this.err(id, "STALE");
    if (rev !== s.rev) { this.push(s); return this.err(id, "STALE"); }   // เห็นรายการเก่า (อีกฝ่ายเพิ่งแก้) = ไม่นับ
    s.ready[id] = on === true; s.touchedAt = this.deps.now();
    if (!s.ready[id]) { s.confirmed[s.a] = false; s.confirmed[s.b] = false; s.execAt = 0; }   // ปลดล็อก = ยกเลิกการยืนยัน/นับถอยหลัง
    this.push(s);
    if (!this.twoStep && s.ready[s.a] && s.ready[s.b]) void this.execute(s);   // แบบเดิม (ไม่มีขั้นยืนยัน)
    return null;
  }

  /** ยืนยันเทรด (ต้องล็อกทั้งคู่ก่อน) · ทั้งคู่ยืนยัน = นับถอยหลัง TRADE_COUNTDOWN_MS แล้ว sweep() โอนจริง */
  confirm(id: string, rev: unknown, on: unknown): TradeErrorCode | null {
    const s = this.byActor.get(id);
    if (!s || !s.open || !this.twoStep) return this.err(id, "NO_SESSION");
    if (s.executing) return this.err(id, "STALE");
    if (rev !== s.rev) { this.push(s); return this.err(id, "STALE"); }
    if (!s.ready[s.a] || !s.ready[s.b]) return this.err(id, "STALE");
    s.confirmed[id] = on === true; s.touchedAt = this.deps.now();
    s.execAt = s.confirmed[s.a] && s.confirmed[s.b] ? this.deps.now() + this.countdownMs : 0;
    this.push(s);
    return null;
  }
  private unlock(s: Session) { s.ready[s.a] = false; s.ready[s.b] = false; s.confirmed[s.a] = false; s.confirmed[s.b] = false; s.execAt = 0; }

  cancel(id: string, reason: TradeCloseReason = "cancelled") { const s = this.byActor.get(id); if (s && !s.executing) this.close(s, reason); }
  /** ผู้เล่นออก/วาป/ตาย: ยกเลิกเทรดที่ค้าง */
  leave(id: string, reason: TradeCloseReason = "left") { this.cancel(id, reason); }
  /** เรียกเป็นระยะ (เช่นทุกวินาที): คำเชิญ/เทรดหมดเวลา · ห่างกันเกินระยะ/ตาย = ยกเลิก */
  sweep() {
    const now = this.deps.now();
    for (const s of [...this.sessions.values()]) {
      if (s.executing) continue;
      if (s.execAt > 0 && now >= s.execAt) { s.execAt = 0; void this.execute(s); continue; }
      if (!s.open && now - s.startedAt >= TRADE_INVITE_TTL_MS) { this.close(s, "expired"); continue; }
      if (s.open && now - s.touchedAt >= TRADE_IDLE_TTL_MS) { this.close(s, "expired"); continue; }
      const a = this.deps.byId(s.a), b = this.deps.byId(s.b);
      if (!a || !b) { this.close(s, "left"); continue; }
      if (a.dead || b.dead) { this.close(s, "dead"); continue; }
      if (s.open && this.dist(a, b) > TRADE_RANGE_TILES + 1) this.close(s, "far");   // เผื่อ 1 ช่อง ไม่ให้สะดุดตอนเดินขยับ
    }
  }

  // ---------------- ภายใน ----------------
  private parseOffer(me: TradeActor, m: { stacks?: unknown; gear?: unknown; money?: unknown }): Offer | TradeErrorCode {
    if (!Array.isArray(m.stacks) || !Array.isArray(m.gear) || !isInt(m.money)) return "BAD_REQUEST";
    if (m.stacks.length + m.gear.length > TRADE_MAX_SLOTS) return "TOO_MANY";
    if (m.money < 0 || m.money > TRADE_MAX_MONEY) return "BAD_REQUEST";
    if (m.money + tradeFee(m.money, this.feePct) > me.money) return "NOT_ENOUGH";   // ผู้ส่งต้องมียอด + ค่าธรรมเนียม
    const seen = new Set<string>(), stacks: Offer["stacks"] = [];
    for (const s of m.stacks as { item?: unknown; qty?: unknown }[]) {
      if (!s || typeof s.item !== "string" || !isInt(s.qty) || s.qty < 1) return "BAD_REQUEST";
      if (seen.has(s.item)) return "BAD_REQUEST";
      seen.add(s.item);
      const def = ITEMS[s.item];
      if (!def || def.legacy || def.kind === "quest" || def.kind === "equip" || def.charBound) return "NOT_ALLOWED";   // charBound = ของผูกตัวละคร (แพ็กเติมเงิน/ของขวัญจากเพื่อน): เทรดไม่ได้ (CHAR_BOUND_TEXT)
      if ((me.inv.get(s.item) ?? 0) < s.qty) return "NOT_ENOUGH";
      stacks.push({ item: s.item, qty: s.qty });
    }
    const gids = new Set<string>();
    for (const g of m.gear as unknown[]) {
      if (typeof g !== "string" || g.length > 64 || gids.has(g)) return "BAD_REQUEST";
      gids.add(g);
      const inst = me.items.find((i) => i.id === g);
      if (!inst || inst.slot !== null) return "NOT_ENOUGH";   // ไม่มีชิ้นนี้ หรือกำลังสวมอยู่
      if ((inst.cards ?? []).some((c) => c && cardDefOf(c))) return "CARD_INSIDE";   // มีการ์ด = เทรดไม่ได้ (เดิมการ์ดเด้งคืนผู้ส่ง = ถอดการ์ดฟรีไม่ต้องใช้ยันต์ · ตรวจบั๊ก 2026-11-15)
      const def = ITEMS[inst.item];
      if (!def || def.legacy || def.bound || def.charBound || def.noTrade || isRedBound(inst.item, inst.roll?.q, inst.enhance) || inst.roll?.b === 1) return "NOT_ALLOWED";   // roll.b = ของ T+ ผูกตัวละครแล้ว (สวมครั้งแรก)   // noTrade = ของ EXCLUSIVE ดันเจี้ยน (ชุดเกล็ดเพชร)   // แดงจากเลื่อนขั้น = ผูกตัวละคร   // charBound = ของผูกตัวละคร (แพ็กเติมเงิน)   // bound = ชุดมือใหม่ T0 ผูกไอดี
    }
    return { stacks, gear: [...gids], money: m.money };
  }

  private gearView(a: TradeActor, ids: string[]): TradeGearView[] {
    const out: TradeGearView[] = [];
    for (const id of ids) { const i = a.items.find((x) => x.id === id); if (i) out.push({ id: i.id, item: i.item, enhance: i.enhance, element: i.element ?? null, roll: i.roll ?? null, origin: i.origin ?? null }); }
    return out;
  }
  private side(s: Session, id: string): TradeSideView {
    const a = this.deps.byId(id), o = s.offers[id];
    return { stacks: o.stacks.map((x) => ({ ...x })), gear: a ? this.gearView(a, o.gear) : [], money: o.money, ready: !!s.ready[id], confirmed: !!s.confirmed[id] };
  }
  private push(s: Session) {
    const a = this.deps.byId(s.a), b = this.deps.byId(s.b);
    if (!a || !b) return;
    const extra = (x: TradeActor) => ({ ...(s.execAt > 0 ? { countdownEnd: s.execAt } : {}), dailyLeft: this.dailyLeft(x), feePct: this.feePct });
    this.deps.send(a.id, { t: "trade_state", partner: b.name, rev: s.rev, mine: this.side(s, a.id), theirs: this.side(s, b.id), ...extra(a) });
    this.deps.send(b.id, { t: "trade_state", partner: a.name, rev: s.rev, mine: this.side(s, b.id), theirs: this.side(s, a.id), ...extra(b) });
  }
  private close(s: Session, reason: TradeCloseReason) {
    this.sessions.delete(s.id);
    for (const id of [s.a, s.b]) { if (this.byActor.get(id) === s) this.byActor.delete(id); this.deps.send(id, { t: "trade_closed", reason }); }
  }

  /** แลกจริง: ตรวจทุกอย่างใหม่ → ย้ายในหน่วยความจำ → บันทึกสองคนพร้อมกัน → ล้ม = คืนสภาพเดิม */
  private async execute(s: Session): Promise<void> {
    if (s.executing) return;
    s.executing = true;
    const fail = (code: TradeErrorCode) => { s.executing = false; this.unlock(s); s.rev++; this.err(s.a, code); this.err(s.b, code); this.push(s); };
    try {
      const A = this.deps.byId(s.a), B = this.deps.byId(s.b);
      if (!A || !B) { s.executing = false; this.close(s, "left"); return; }
      if (A.dead || B.dead) { s.executing = false; this.close(s, "dead"); return; }
      if (this.dist(A, B) > TRADE_RANGE_TILES + 1) { s.executing = false; this.close(s, "far"); return; }
      if (this.isBusy(A) || this.isBusy(B)) return fail("STALE");
      if (this.vipOnly && (!this.isVip(A) || !this.isVip(B))) return fail("VIP_LOST");
      if (this.dailyLeft(A) <= 0 || this.dailyLeft(B) <= 0) return fail("DAILY_LIMIT");
      // ตรวจรายการใหม่เทียบของที่ถืออยู่จริงตอนนี้
      const oa = s.offers[A.id], ob = s.offers[B.id];
      for (const [who, o] of [[A, oa], [B, ob]] as [TradeActor, Offer][]) {
        const chk = this.parseOffer(who, { stacks: o.stacks, gear: o.gear, money: o.money });
        if (typeof chk === "string") return fail(chk);
      }
      // กระเป๋าอุปกรณ์รับได้ไหม (อุปกรณ์ที่จะเข้า − ที่จะออก)
      const bag = (a: TradeActor) => a.items.filter((i) => i.slot === null).length;
      if (bag(A) - oa.gear.length + ob.gear.length > GEAR_BAG_MAX) { s.executing = false; this.unlock(s); s.rev++; this.err(A.id, "BAG_FULL"); this.err(B.id, "BAG_FULL"); this.push(s); return; }
      if (bag(B) - ob.gear.length + oa.gear.length > GEAR_BAG_MAX) { s.executing = false; this.unlock(s); s.rev++; this.err(A.id, "BAG_FULL"); this.err(B.id, "BAG_FULL"); this.push(s); return; }
      // วัตถุดิบที่จะได้รับต้องไม่เกิน 100 ต่อชนิด (ของที่ยื่นออกไปชนิดเดียวกันหักออกก่อน)
      const matOver = (me: TradeActor, give: Offer, get: Offer) => get.stacks.some((st) => st.qty > matRoom(st.item, (me.inv.get(st.item) ?? 0) - (give.stacks.find((x) => x.item === st.item)?.qty ?? 0)));
      if (matOver(A, oa, ob) || matOver(B, ob, oa)) { s.executing = false; this.unlock(s); s.rev++; this.err(A.id, "MAT_FULL"); this.err(B.id, "MAT_FULL"); this.push(s); return; }

      const snap = (x: TradeActor) => ({ money: x.money, inv: new Map(x.inv), items: x.items.slice(), removed: new Set(x.gearRemoved) });
      const before = new Map([[A.id, snap(A)], [B.id, snap(B)]]);
      // การ์ดที่ใส่ในอุปกรณ์ที่ยื่น: กลับกระเป๋าผู้ให้ (รวมใบผูกตัวละคร <การ์ด>_cb) ผู้รับได้อุปกรณ์เปล่า · ไม่แก้ชิ้นเดิม (บันทึกล้ม = คืนสภาพจาก snapshot ได้ครบ)
      // การ์ดเป็นของกองซ้อน ไม่ติดเพดานวัตถุดิบ/กระเป๋าอุปกรณ์ · บันทึกพร้อมการแลกใน persist (batch เดียว: ชิ้นเดิมถูกลบ + จำนวนการ์ดในกระเป๋า)
      const released = new Map<string, number>();
      const move = (from: TradeActor, to: TradeActor, o: Offer) => {
        for (const st of o.stacks) { from.inv.set(st.item, (from.inv.get(st.item) ?? 0) - st.qty); to.inv.set(st.item, (to.inv.get(st.item) ?? 0) + st.qty); }
        for (const gid of o.gear) {
          const i = from.items.find((x) => x.id === gid)!;
          for (const c of i.cards ?? []) if (c && cardDefOf(c)) { from.inv.set(c, (from.inv.get(c) ?? 0) + 1); released.set(from.id, (released.get(from.id) ?? 0) + 1); }
          from.items.splice(from.items.indexOf(i), 1); from.gearRemoved.add(i.id);
          const ni: ItemInst = { id: this.deps.newInstId(), item: i.item, enhance: i.enhance, slot: null, ...(i.element ? { element: i.element } : {}), ...(i.roll ? { roll: i.roll } : {}) };
          to.items.push(ni); this.deps.setOrigin?.(to, ni, i.origin);   // เจ้าของแรกติดชิ้นไปตลอด
        }
        from.money -= o.money + tradeFee(o.money, this.feePct); to.money += o.money; econ("trade_fee", -tradeFee(o.money, this.feePct));   // ค่าธรรมเนียมหายจากระบบ
      };
      move(A, B, oa); move(B, A, ob);
      let saved = false;
      try { saved = await this.deps.persist([A, B]); } catch { saved = false; }
      if (!saved) {   // คืนสภาพเดิมทั้งคู่ (D1 ไม่เปลี่ยน เพราะ batch เดียว)
        for (const x of [A, B]) { const b0 = before.get(x.id)!; x.money = b0.money; x.inv.clear(); for (const [k, v] of b0.inv) x.inv.set(k, v); x.items.length = 0; x.items.push(...b0.items); x.gearRemoved.clear(); for (const r of b0.removed) x.gearRemoved.add(r); }
        return fail("SAVE_FAILED");
      }
      this.deps.afterApply([A, B]);
      for (const [id, n] of released) this.deps.send(id, { t: "notice", text: `การ์ดในอุปกรณ์กลับเข้ากระเป๋า ${n} ใบ` });
      if (this.deps.daily) for (const x of [A, B]) { this.deps.daily.used(x); this.deps.send(x.id, { t: "trade_daily", left: this.dailyLeft(x) }); }
      s.executing = false;
      this.close(s, "done");
    } catch (e) {
      console.error("trade execute failed", e);
      s.executing = false; this.close(s, "cancelled");
    }
  }
}
