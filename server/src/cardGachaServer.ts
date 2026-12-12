// กาชาการ์ด ฝั่ง server (แพ็ก card_gacha 2026-11-12 · กติกา shared/cardGacha.ts · ตัวเลข shared/cardGachaConfig.ts)
// • สถานะต่อตัวละคร: characters.card_gacha (JSON · migration 0058) โหลดตอนเข้าแมพ · ยังไม่มีคอลัมน์ = ปิดเงียบ ๆ
// • สุ่ม = db.batch เดียว: หักเงิน + สถานะ (ตัวนับการันตี/การ์ดเด่น/โควต้า/ประวัติ) ในคำสั่ง UPDATE แถวเดียวกัน → log → การ์ดเข้ากระเป๋า
//   ตู้ทอง: UPDATE ... WHERE gold >= ราคา + mall_log (บัญชีทองเหมือนร้านทอง) · ทองไม่พอ = ไม่มีอะไรเปลี่ยน
//   ตู้เบี้ย: เขียนเบี้ยคงเหลือจากหน่วยความจำ (แบบกาชาปีกด้วยเบี้ย) · ตั้ง p.shopBusy ระหว่างรอฐาน กันใช้เบี้ยซ้อน
// • กันกดรัว: reqId ซ้ำ = ส่งผลเดิม · ทำได้ทีละคำสั่งต่อผู้เล่น · ไม่เกิน 8 ครั้งต่อ 10 วิ
// • ใส่/ถอดการ์ด: หัก/คืนการ์ดในกระเป๋า + เบี้ย + สถานะ ในก้อนเดียว · ค่าพลังจากการ์ดที่ใส่คิดใน MapRoom.recalc (gcFxOf)
// • ฝังสมุด/ย่อย/แลกผงของการ์ดกาชา ใช้ CardBookSrv เดิม (การ์ดกาชาอยู่ใน CARDS)
import { cardSplit, cardTotal, boundCardId } from "../../shared/cardConfig";
import { CARD_GACHA_ENABLED, gcCard, gcCost, GC_BANNER, type GcBanner } from "../../shared/cardGachaConfig";
import { GC_ERR_TEXT, gcJson, gcLeftToday, gcWire, parseGc, planGcEquip, planGcFeature, planGcPull, planGcUnequip, type GcErr, type GcState } from "../../shared/cardGacha";
import { thaiDayKey } from "../../shared/dailyLogin";
import { isLockedIn } from "../../shared/itemLock";
import type { ServerMsg } from "../../shared/protocol";
import type { PDb, PStmt } from "./premiumStore";

export interface GcPlayer {
  id: string; userId: string; name: string; dead: boolean; money: number;
  inv: Map<string, number>;
  quests: { cardSeen?: string[]; locks?: string[] };
  shopBusy?: string | null;
  /** undefined = ยังไม่โหลด · null = ใช้ไม่ได้ (ยังไม่มีคอลัมน์) */
  gc?: GcState | null;
}
export interface GcHost {
  db(): PDb | undefined;
  send(p: GcPlayer, msg: ServerMsg): void;
  here(p: GcPlayer): boolean;
  /** กำลังทำรายการอื่นที่ใช้กระเป๋า/เบี้ย (สมุด/ใส่การ์ด/ตีบวก/ซื้อของ) */
  otherBusy(p: GcPlayer): boolean;
  /** เจ้าของของร้านทอง (charOwner) ใช้กับ mall_log */
  owner(p: GcPlayer): Promise<string>;
  /** ให้การ์ด (ผ่าน give ของ MapRoom: บันทึกการ์ดที่เคยได้) */
  give(p: GcPlayer, item: string, n: number): void;
  /** เบี้ยเปลี่ยน (ตัวนับเศรษฐกิจ econ) */
  money(p: GcPlayer, delta: number, src: string): void;
  /** ทองคงเหลือ (characters.gold) · อ่านไม่ได้ = null */
  gold(p: GcPlayer): Promise<number | null>;
  /** ผงการ์ดปัจจุบัน (สมุด) */
  dust(p: GcPlayer): number;
  /** กระเป๋า/ค่าพลังเปลี่ยน: คิดค่าใหม่ ส่ง inv + stats + book_state */
  changed(p: GcPlayer, statsChanged: boolean): void;
  /** ทองเปลี่ยน: ส่งสถานะร้านทอง (แถบทอง) */
  goldChanged(p: GcPlayer): void;
  /** ประกาศทั้งเซิร์ฟ (ได้การ์ดเทพ) */
  announce?(text: string): void;
}
type Busy = { busy: string | null; done: Map<string, ServerMsg>; times: number[]; ft?: number[] };

export class CardGachaSrv {
  private st = new Map<string, Busy>();
  constructor(private host: GcHost, private rand: () => number = Math.random) {}
  private bz(p: GcPlayer): Busy { let b = this.st.get(p.id); if (!b) { b = { busy: null, done: new Map(), times: [] }; this.st.set(p.id, b); } return b; }
  /** ออกจากห้อง: ล้างสถานะกันกด */
  leave(p: GcPlayer): void { this.st.delete(p.id); }
  isBusy(p: GcPlayer): boolean { return !!this.st.get(p.id)?.busy; }

  /** เข้าแมพ: โหลดสถานะ (ค่าพลังจากการ์ดที่ใส่เข้าตัวละคร) */
  async welcome(p: GcPlayer): Promise<void> {
    if (!CARD_GACHA_ENABLED) { p.gc = null; return; }
    const db = this.host.db(); if (!db) { p.gc = null; return; }
    let raw: unknown;
    try { raw = (await db.prepare("SELECT card_gacha FROM characters WHERE user_id = ?").bind(p.userId).first<{ card_gacha: string | null }>())?.card_gacha ?? null; }
    catch { p.gc = null; return; }   // ยังไม่รัน migration 0058
    if (!this.host.here(p)) return;
    p.gc = parseGc(raw);
    if (Object.keys(p.gc.eq).length) this.host.changed(p, true);
  }

  private err(p: GcPlayer, code: GcErr, reqId?: string): void { this.host.send(p, { t: "gc_err", ...(reqId ? { reqId } : {}), code, text: GC_ERR_TEXT[code] }); }

  async open(p: GcPlayer, now: number): Promise<void> {
    const day = thaiDayKey(now);
    const gold = p.gc ? await this.host.gold(p) : null;
    if (!this.host.here(p)) return;
    if (!CARD_GACHA_ENABLED || !p.gc || gold === null) { this.host.send(p, { t: "gc_state", ready: false, gold: gold ?? 0, money: p.money, dust: this.host.dust(p), day, st: gcWire(parseGc(null), day) }); return; }
    this.host.send(p, { t: "gc_state", ready: true, gold, money: p.money, dust: this.host.dust(p), day, st: gcWire(p.gc, day) });
  }

  private gate(p: GcPlayer, reqId: unknown, now: number): string | null {
    const id = typeof reqId === "string" && reqId.length >= 1 && reqId.length <= 64 ? reqId : null;
    if (!id) { this.err(p, "BAD_REQUEST"); return null; }
    const b = this.bz(p), prev = b.done.get(id);
    if (prev) { this.host.send(p, prev); return null; }   // กดซ้ำ: ผลเดิม ไม่หักซ้ำ
    if (b.busy) { if (b.busy !== id) this.err(p, "BUSY", id); return null; }
    b.times = b.times.filter((t) => now - t < 10_000);
    if (b.times.length >= 8) { this.err(p, "RATE_LIMITED", id); return null; }
    b.times.push(now);
    return id;
  }

  async pull(p: GcPlayer, banner: unknown, n: unknown, reqId: unknown, now: number): Promise<void> {
    const rid = typeof reqId === "string" ? reqId.slice(0, 64) : undefined;
    if (!CARD_GACHA_ENABLED || p.gc === null || !this.host.db()) return this.err(p, "DISABLED", rid);
    if (p.gc === undefined) return this.err(p, "NOT_READY", rid);
    if (banner !== "coin" && banner !== "gold") return this.err(p, "BAD_REQUEST", rid);
    if (n !== 1 && n !== 10) return this.err(p, "BAD_REQUEST", rid);
    if (p.dead) return this.err(p, "BUSY", rid);
    const id = this.gate(p, reqId, now);
    if (!id) return;
    const b: GcBanner = banner, cnt: 1 | 10 = n, def = GC_BANNER[b], day = thaiDayKey(now), cost = gcCost(b, cnt);
    if (gcLeftToday(p.gc, b, day) < cnt) return this.err(p, "DAILY_CAP", id);
    if (def.currency === "bia" && p.money < cost) return this.err(p, "NO_MONEY", id);
    if (p.shopBusy || this.host.otherBusy(p)) return this.err(p, "BUSY", id);
    const db = this.host.db()!, bz = this.bz(p);
    bz.busy = id;
    try {
      const plan = planGcPull(p.gc, b, cnt, this.rand, now, day);
      // การ์ดใหม่ = ยังไม่เคยได้ก่อนสุ่มครั้งนี้ (ใบซ้ำในชุดเดียวกัน ใบแรกเท่านั้นที่ "ใหม่")
      const seen = new Set(p.quests.cardSeen ?? []), gains = new Map<string, number>();
      const results = plan.results.map((r) => { const isNew = !seen.has(r.card) && (p.inv.get(r.card) ?? 0) <= 0; seen.add(r.card); gains.set(r.card, (gains.get(r.card) ?? 0) + 1); return { ...r, isNew }; });
      const stateJson = gcJson(plan.state), detail = JSON.stringify({ n: cnt, cards: plan.results.map((r) => r.card), before: plan.before, after: plan.after }).slice(0, 4000);
      const stmts: PStmt[] = [];
      let owner = "";
      if (def.currency === "gold") {
        owner = await this.host.owner(p);
        const guard = "EXISTS (SELECT 1 FROM mall_log WHERE req = ?)";
        stmts.push(
          db.prepare("UPDATE characters SET gold = gold - ?1, card_gacha = ?3 WHERE user_id = ?2 AND gold >= ?1").bind(cost, p.userId, stateJson),
          db.prepare("INSERT INTO mall_log (req, user_id, product, qty, gold, created_at) SELECT ?, ?, 'card_gacha', ?, ?, ? WHERE changes() > 0").bind(id, owner, cnt, cost, now),
          db.prepare(`INSERT INTO card_gacha_log (req, user_id, name, op, banner, cost, detail, at) SELECT ?, ?, ?, 'pull', ?, ?, ?, ? WHERE ${guard}`).bind(id, p.userId, p.name, b, cost, detail, now, id),
          ...[...gains].map(([item, k]) => db.prepare(`INSERT INTO inventory (user_id, item, count) SELECT ?, ?, ? WHERE ${guard} ON CONFLICT (user_id, item) DO UPDATE SET count = count + excluded.count`).bind(p.userId, item, k, id)),
        );
      } else {
        stmts.push(
          db.prepare("UPDATE characters SET money = ?, card_gacha = ? WHERE user_id = ?").bind(p.money - cost, stateJson, p.userId),
          db.prepare("INSERT INTO card_gacha_log (req, user_id, name, op, banner, cost, detail, at) VALUES (?, ?, ?, 'pull', ?, ?, ?, ?)").bind(id, p.userId, p.name, b, cost, detail, now),
          ...[...gains].map(([item, k]) => db.prepare("INSERT INTO inventory (user_id, item, count) VALUES (?, ?, ?) ON CONFLICT (user_id, item) DO UPDATE SET count = count + excluded.count").bind(p.userId, item, k)),
        );
      }
      p.shopBusy = `gc:${id}`;
      let res: { meta?: { changes?: number } }[];
      try { res = await db.batch(stmts) as { meta?: { changes?: number } }[]; }
      catch (e) { console.error("[gc] pull failed", p.name, e); return this.err(p, "SAVE_FAILED", id); }
      finally { if (p.shopBusy === `gc:${id}`) p.shopBusy = null; }
      if (def.currency === "gold" && (res[0]?.meta?.changes ?? 0) < 1) return this.err(p, "NO_GOLD", id);
      console.info("[gc] pull", p.name, b, cnt, plan.results.map((r) => `${r.rank}:${r.card}`).join(","));
      if (!this.host.here(p)) return;
      // หน่วยความจำ (หลังบันทึกสำเร็จ): เบี้ย · สถานะ · การ์ด (give บันทึก seen + บวกกระเป๋า · ฐานบวกไปแล้วในก้อนเดียวกัน)
      if (def.currency === "bia") this.host.money(p, -cost, "card_gacha");
      p.gc = plan.state;
      for (const [item, k] of gains) this.host.give(p, item, k);
      this.host.changed(p, false);
      const gold = await this.host.gold(p);
      if (!this.host.here(p)) return;
      const ok: ServerMsg = { t: "gc_result", reqId: id, b, results, gold: gold ?? 0, money: p.money, day, st: gcWire(plan.state, day) };
      bz.done.set(id, ok); if (bz.done.size > 20) bz.done.delete(bz.done.keys().next().value!);
      this.host.send(p, ok);
      if (def.currency === "gold") this.host.goldChanged(p);
      for (const r of plan.results) if (r.rank === "d") this.host.announce?.(`🃏 ${p.name} ได้การ์ดเทพ「${gcCard(r.card)?.name ?? r.card}」จากกาชาการ์ด!`);
    } finally { bz.busy = null; }
  }

  /** เลือกการ์ดเด่นของตู้ (การ์ดเทพ · ผู้ใช้สั่ง 2026-12-07) · บันทึกทันที แล้วส่ง gc_state ใหม่ */
  async feature(p: GcPlayer, banner: unknown, card: unknown, now: number): Promise<void> {
    const s = p.gc, db = this.host.db();
    if (!CARD_GACHA_ENABLED || s === null || !db) return this.err(p, "DISABLED");
    if (s === undefined) return this.err(p, "NOT_READY");
    const bz = this.bz(p);
    if (bz.busy || p.shopBusy) return this.err(p, "BUSY");
    bz.ft = (bz.ft ?? []).filter((t) => now - t < 10_000);   // แยกจากตัวนับสุ่ม
    if (bz.ft.length >= 8) return this.err(p, "RATE_LIMITED");
    bz.ft.push(now);
    const next = planGcFeature(s, banner, card);
    if (typeof next === "string") return this.err(p, next);
    const tag = "gc:feature";
    bz.busy = tag;
    try { await db.batch([db.prepare("UPDATE characters SET card_gacha = ? WHERE user_id = ?").bind(gcJson(next), p.userId)]); }
    catch (e) { console.error("[gc] feature failed", p.name, e); return this.err(p, "SAVE_FAILED"); }
    finally { bz.busy = null; }
    if (!this.host.here(p)) return;
    p.gc = next;
    console.info("[gc] feature", p.name, String(banner), String(card));
    await this.open(p, now);
  }

  /** ใส่การ์ด (รหัสปกติ) · หักใบผูกตัวละครก่อน · ช่องมีการ์ดอยู่ = คืนใบเดิมเข้ากระเป๋า เสีย 100K */
  async equip(p: GcPlayer, card: unknown, now: number): Promise<void> {
    const s = p.gc, db = this.host.db();
    if (!CARD_GACHA_ENABLED || s === null || !db) return this.err(p, "DISABLED");
    if (s === undefined) return this.err(p, "NOT_READY");
    const bz = this.bz(p);
    if (p.dead || bz.busy || p.shopBusy || this.host.otherBusy(p)) return this.err(p, "BUSY");
    const c = gcCard(card); if (!c || c.id !== card) return this.err(p, "BAD_REQUEST");
    const raw = (i: string) => p.inv.get(i) ?? 0, locks = p.quests.locks;
    const plan = planGcEquip(s, c.id, cardTotal(c.id, raw), p.money, isLockedIn(locks, c.id) && isLockedIn(locks, boundCardId(c.id)));
    if (typeof plan === "string") return this.err(p, plan);
    // หักใบไหน: ใบผูกตัวละครก่อน (ไม่ล็อก) แล้วค่อยใบปกติ
    const [use] = cardSplit(c.id, 1, (i) => (isLockedIn(locks, i) ? 0 : raw(i)));
    if (!use) return this.err(p, "BAG_LOCKED");
    const item = use[0], next: GcState = { ...s, eq: { ...plan.eq, [plan.slot]: item } };
    return this.commitEq(p, db, next, "equip", { slot: plan.slot, card: item, old: plan.old, cost: plan.cost }, [[item, -1], ...(plan.old ? [[plan.old, 1] as [string, number]] : [])], now);
  }
  async unequip(p: GcPlayer, slot: unknown, now: number): Promise<void> {
    const s = p.gc, db = this.host.db();
    if (!CARD_GACHA_ENABLED || s === null || !db) return this.err(p, "DISABLED");
    if (s === undefined) return this.err(p, "NOT_READY");
    const bz = this.bz(p);
    if (p.dead || bz.busy || p.shopBusy || this.host.otherBusy(p)) return this.err(p, "BUSY");
    const plan = planGcUnequip(s, slot, p.money);
    if (typeof plan === "string") return this.err(p, plan);
    return this.commitEq(p, db, { ...s, eq: plan.eq }, "unequip", { slot: plan.slot, old: plan.old, cost: plan.cost }, [[plan.old, 1]], now);
  }
  private async commitEq(p: GcPlayer, db: PDb, next: GcState, op: "equip" | "unequip", d: { slot: string; card?: string; old: string | null; cost: number }, invDelta: [string, number][], now: number): Promise<void> {
    const bz = this.bz(p), raw = (i: string) => p.inv.get(i) ?? 0;
    const stmts: PStmt[] = [
      db.prepare("UPDATE characters SET money = ?, card_gacha = ? WHERE user_id = ?").bind(p.money - d.cost, gcJson(next), p.userId),
      ...invDelta.map(([item, k]) => db.prepare("INSERT INTO inventory (user_id, item, count) VALUES (?, ?, ?) ON CONFLICT (user_id, item) DO UPDATE SET count = excluded.count").bind(p.userId, item, Math.max(0, raw(item) + k))),
      db.prepare("INSERT INTO card_gacha_log (user_id, name, op, cost, detail, at) VALUES (?, ?, ?, ?, ?, ?)").bind(p.userId, p.name, op, d.cost, JSON.stringify(d), now),
    ];
    const tag = `gc:${op}`;
    bz.busy = tag; p.shopBusy = tag;
    try { await db.batch(stmts); }
    catch (e) { console.error("[gc]", op, "failed", p.name, e); return this.err(p, "SAVE_FAILED"); }
    finally { bz.busy = null; if (p.shopBusy === tag) p.shopBusy = null; }
    console.info("[gc]", op, p.name, JSON.stringify(d));
    if (!this.host.here(p)) return;
    if (d.cost) this.host.money(p, -d.cost, "card_gacha_unequip");
    for (const [item, k] of invDelta) { if (k > 0) this.host.give(p, item, k); else p.inv.set(item, Math.max(0, raw(item) + k)); }
    p.gc = next;
    this.host.changed(p, true);
    const day = thaiDayKey(now);
    this.host.send(p, { t: "gc_done", op, slot: d.slot, ...(d.card ? { card: d.card } : {}), ...(d.old ? { old: d.old } : {}), money: p.money, st: gcWire(next, day), day });
  }
}
