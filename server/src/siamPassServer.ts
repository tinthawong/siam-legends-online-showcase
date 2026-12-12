// Siam Pass ฝั่ง server (shared/siamPass.ts = ค่าและกติกา) · MapRoom ส่งเหตุการณ์/ข้อความเข้ามาที่นี่ผ่าน SpHost (ไม่แตะ private ของ MapRoom)
// ความทนทาน:
//  · พรีเมียม/ขั้นที่ซื้อ = แถว mall_log (หักทองด้วย buyStatements ก้อนเดียวกับร้านทอง · ซื้อพรีเมียมครั้งเดียวต่อฤดูต่อตัวละคร) อ่านใหม่ทุกครั้งที่เข้าเกม
//  · รับรางวัล = D1 batch เดียว: ทอง (gold + ?) + เบี้ย + quests JSON (ทำเครื่องหมายรับแล้ว) + กองของในกระเป๋า → สำเร็จแล้วค่อยแก้หน่วยความจำ (ล้ม = ไม่มีอะไรเปลี่ยน รับใหม่ได้)
//  · จบฤดู: ตอนเข้าเกมครั้งแรกหลังจบ (หรือเหตุการณ์แรกที่เห็นว่าฤดูเปลี่ยน) รวมช่องที่ถึงแล้วแต่ไม่ได้กดรับ → ทองเข้าบัญชี + สถานะฤดูใหม่ (คำสั่งเดียว) → ของ/เบี้ยส่งจดหมาย
import { econ } from "./econLog";
import { matRoom } from "../../shared/bagLimit";
import { ITEMS } from "../../shared/items";
import type { QuestLog } from "../../shared/quests";
import type { ServerMsg } from "../../shared/protocol";
import {
  SPASS_ENABLED, SPASS_PLUS_NAMEPLATE_ITEM, SPASS_PLUS_PRICE, SPASS_PREM_PRICE, SPASS_TIERS, SPASS_TIER_PRICE, spMissions, spWingItem,
  missionPts, nextDailyReset, nextSeason, nextWeeklyReset, seasonAt, seasonById, spCanClaim, spClaimMission, spClaimable, spCount, spInTier, spLogin,
  spMarkClaimed, spNew, spProgress, spRewardName, spRewards, spSum, spTier, spTotal, type SpEv, type SpLane, type SpReward, type SpassState, type SpassView,
} from "../../shared/siamPass";
import { buyStatements } from "./mallStore";
import { sendMail } from "./mailStore";
import type { PDb, PStmt } from "./premiumStore";

/** ส่วนของ Player ที่ระบบพาสใช้ (MapRoom.Player ใช้ได้ตรง ๆ) */
export interface SpPlayer { id: string; userId: string; name?: string; quests: QuestLog; inv: Map<string, number>; money: number }
export interface SpHost<P extends SpPlayer> {
  db(): PDb | null;
  online(p: P): boolean;
  send(p: P, msg: ServerMsg): void;
  give(p: P, item: string, n: number): void;
  owner(p: P): Promise<string>;
  /** หลังของ/เบี้ยเปลี่ยน: ส่ง inv + stats (+ เควสเก็บของ) */
  invChanged(p: P): void;
  /** หลังทองเปลี่ยนใน DB: อัปเดตแถบทอง/ร้านทอง */
  goldChanged(p: P): Promise<void>;
  /** ได้เต่ายักษ์ศึก: ส่งสถานะสัตว์ขี่ */
  turtleGranted(p: P): void;
}
interface Cache { syncAt: number; loaded: boolean; sid: number; prem: 0 | 1 | 2; lv: number; gold: number | null; busy: boolean; done: Map<string, string>; times: number[] }

export const premProduct = (sid: number): string => `spass_s${sid}`;
export const tierProduct = (sid: number): string => `spass_s${sid}_lv`;
const fmt = (n: number) => n.toLocaleString("en-US");

export class SiamPassSrv<P extends SpPlayer> {
  private cache = new WeakMap<P, Cache>();
  constructor(private h: SpHost<P>) {}

  private c(p: P): Cache {
    let c = this.cache.get(p);
    if (!c) { c = { syncAt: 0, loaded: false, sid: 0, prem: 0, lv: 0, gold: null, busy: false, done: new Map(), times: [] }; this.cache.set(p, c); }
    return c;
  }
  private err(p: P, text: string) { this.h.send(p, { t: "spass_err", text }); }

  /** อ่านพรีเมียม/ขั้นที่ซื้อ (mall_log ของตัวละคร) + ทอง · ล้ม = null */
  private async loadMall(p: P, sid: number): Promise<{ prem: 0 | 1 | 2; lv: number; gold: number | null } | null> {
    const db = this.h.db();
    if (!db) return null;
    try {
      const owner = await this.h.owner(p);
      const rows = await db.prepare("SELECT product, SUM(qty) AS n FROM mall_log WHERE user_id = ? AND product IN (?, ?) GROUP BY product").bind(owner, premProduct(sid), tierProduct(sid)).all<{ product: string; n: number }>();
      let prem: 0 | 1 | 2 = 0, lv = 0;
      for (const r of rows.results) { if (r.product === premProduct(sid)) prem = (r.n | 0) >= 2 ? 2 : (r.n | 0) >= 1 ? 1 : 0; else if (r.product === tierProduct(sid)) lv = Math.max(0, r.n | 0); }
      const g = await db.prepare("SELECT gold FROM characters WHERE user_id = ?").bind(p.userId).first<{ gold: number }>();
      return { prem, lv, gold: g ? g.gold | 0 : null };
    } catch (e) { console.error("[spass] load failed", String(e)); return null; }
  }
  private async refresh(p: P, sid: number): Promise<boolean> {
    const r = await this.loadMall(p, sid);
    if (!r) return false;
    const c = this.c(p);
    c.loaded = true; c.sid = sid; c.prem = r.prem; c.lv = r.lv; c.gold = r.gold;
    return true;
  }

  /** เข้าเกม/วาป: จบฤดูเก่า (ส่งของค้าง) → นับล็อกอินวันนี้ → ส่งสถานะ (ป้ายแดงที่ปุ่มเมนู) */
  async welcome(p: P, now = Date.now()): Promise<void> {
    if (!SPASS_ENABLED) return;
    await this.sync(p, now);
    if (!this.h.online(p)) return;
    const cur = seasonAt(now);
    if (cur) await this.refresh(p, cur.id);
    const st = p.quests.spass;
    if (cur && st?.s === cur.id && spLogin(st, now)) { /* นับแล้ว · ป้ายแดงไปกับสถานะ */ }
    if (this.h.online(p)) this.sendState(p, now);
  }

  /** ฤดูเปลี่ยน: จบฤดูเก่า (ทอง + สถานะใหม่ในคำสั่งเดียว แล้วส่งจดหมาย) · ยังไม่มีสถานะ = สร้างของฤดูปัจจุบัน */
  async sync(p: P, now = Date.now()): Promise<void> {
    const c = this.c(p);
    if (c.busy) return;
    const cur = seasonAt(now), st = p.quests.spass;
    if (st && st.s !== 0 && st.s !== cur?.id) {
      const old = seasonById(st.s);
      if (old && old.end > now) return;   // ฤดูเก่ายังไม่จบ (เวลาเครื่องเพี้ยน) = ไม่ทำอะไร
      c.busy = true;
      try { await this.closeSeason(p, st, cur?.id ?? 0, now); } finally { c.busy = false; }
    } else if (!st && cur) p.quests.spass = spNew(cur.id);
    else if (st && st.s === 0 && cur) p.quests.spass = { ...spNew(cur.id), ...(st.mail ? { mail: st.mail } : {}) };
    if (p.quests.spass?.mail && this.h.online(p)) await this.flushMail(p, now);
  }

  private async closeSeason(p: P, st: SpassState, nextSid: number, now: number): Promise<void> {
    const db = this.h.db();
    if (!db) return;
    const m = await this.loadMall(p, st.s);
    if (!m) return;   // อ่านไม่ได้ = ลองใหม่ครั้งหน้า (ไม่ตัดสิทธิ์)
    const tier = spTier(spTotal(st.pt, m.lv, m.prem === 2));
    const list = spClaimable(st, tier, m.prem > 0).flatMap((x) => spRewards(x.tier, x.lane, st.s)), wingItem = spWingItem(st.s);
    let gold = 0, money = 0, turtle = false;
    const items: { item: string; qty: number }[] = [];
    for (const r of spSum(list)) {
      if (r.kind === "gold") gold += r.qty;
      else if (r.kind === "money") money += r.qty;
      else if (r.kind === "turtle") turtle = true;
      else if (r.kind === "wing" && wingItem) items.push({ item: wingItem, qty: r.qty });
      else if (r.kind === "item" && r.item && ITEMS[r.item]) items.push({ item: r.item, qty: r.qty });
    }
    const next: SpassState = { ...spNew(nextSid), ...(items.length || money > 0 ? { mail: { s: st.s, money, items } } : {}) };
    const q: QuestLog = { ...p.quests, spass: next, ...(turtle ? { turtle: true } : {}) };
    try {
      await db.batch([db.prepare("UPDATE characters SET gold = gold + ?, quests = ? WHERE user_id = ?").bind(gold, JSON.stringify(q), p.userId)]);
    } catch (e) { console.error("[spass] close season failed", String(e)); return; }
    p.quests.spass = next;
    if (turtle) { p.quests.turtle = true; this.h.turtleGranted(p); }
    console.info("[spass] จบฤดู", st.s, p.userId.slice(0, 8), "ขั้น", tier, "ทอง", gold, "เบี้ย", money, "ของ", items.length);
    if (gold > 0) { await this.h.goldChanged(p); this.h.send(p, { t: "notice", text: `Siam Pass ฤดูกาลที่ ${st.s} จบแล้ว · ทอง ${fmt(gold)} จากรางวัลที่ยังไม่ได้รับเข้าบัญชีแล้ว` }); }
  }

  /** ส่งของค้างจากฤดูที่จบแล้วเข้าจดหมาย (สำเร็จแล้วลบรายการ · ล้ม = ลองใหม่ตอนเข้าเกมครั้งหน้า) */
  private async flushMail(p: P, now: number): Promise<void> {
    const st = p.quests.spass, pend = st?.mail, db = this.h.db();
    if (!st || !pend || !db) return;
    const body = ["รางวัล Siam Pass ที่ถึงขั้นแล้วแต่ยังไม่ได้กดรับ", ...pend.items.map((i) => `${ITEMS[i.item]?.name ?? i.item} ×${fmt(i.qty)}`), ...(pend.money ? [`เบี้ย ${fmt(pend.money)}`] : [])].join("\n");
    const id = await sendMail(db, p.userId, { title: `รางวัล Siam Pass ฤดูกาลที่ ${pend.s}`, body, from: "Siam Pass", money: pend.money, items: pend.items }, now);
    if (id === null) return;
    if (p.quests.spass?.mail === pend) delete p.quests.spass.mail;
    if (this.h.online(p)) this.h.send(p, { t: "notice", text: `รางวัล Siam Pass ฤดูกาลที่ ${pend.s} ที่ยังไม่ได้รับ ส่งเข้าจดหมายแล้ว` });
  }

  /** เหตุการณ์ในเกม (นับภารกิจ) · ฤดูเปลี่ยนระหว่างเล่น = จบฤดูก่อน (ครั้งนี้ไม่นับ) */
  count(p: P, ev: SpEv, n = 1, now = Date.now(), key?: string): void {
    if (!SPASS_ENABLED || n <= 0) return;
    const cur = seasonAt(now);
    if (cur && !p.quests.spass) p.quests.spass = spNew(cur.id);   // เพิ่งเข้าฤดูแรก (ไม่ต้องอ่าน DB)
    const st = p.quests.spass;
    if (!cur || !st || st.s !== cur.id) {   // ฤดูเปลี่ยนระหว่างเล่น: จบฤดูเก่า (ไม่เกินนาทีละครั้ง) · ครั้งนี้ไม่นับ
      const c = this.c(p);
      if (st && (st.s !== 0 || cur) && now - c.syncAt > 60_000) { c.syncAt = now; void this.sync(p, now).then(() => { if (this.h.online(p)) this.sendState(p, now); }); }
      return;
    }
    const done = spCount(st, ev, n, now, key);
    if (!done.length) return;
    this.h.send(p, { t: "notice", text: `ภารกิจ Siam Pass สำเร็จ: ${done.map((m) => m.name).join(", ")} · กดรับแต้มที่หน้า Siam Pass` });
    this.sendState(p, now);
  }

  view(p: P, now = Date.now()): SpassView {
    const cur = seasonAt(now), c = this.c(p), st = p.quests.spass, on = !!cur && st?.s === cur.id;
    const prem = on && c.sid === cur!.id ? c.prem : 0, lv = on && c.sid === cur!.id ? c.lv : 0;
    const total = on ? spTotal(st!.pt, lv, prem === 2) : 0;
    const ns = cur ? undefined : nextSeason(now), sid = cur?.id ?? ns?.id ?? 0;
    return {
      on, sid, name: (cur ?? ns)?.name ?? "", start: (cur ?? ns)?.start ?? 0, end: (cur ?? ns)?.end ?? 0, now,
      ...(ns ? { nextStart: ns.start } : {}),
      total, tier: spTier(total), inTier: spInTier(total), prem,
      f: on ? [...st!.f] : [], p: on ? [...st!.p] : [],
      missions: spMissions(sid).filter((m) => !m.hidden).map((m) => { const pr = on ? spProgress(st!, m, now) : { n: 0, c: false }; return { id: m.id, cat: m.cat, name: m.name, icon: m.icon, need: m.need, n: pr.n, pts: missionPts(m, prem > 0), c: pr.c }; }),
      resetD: nextDailyReset(now), resetW: nextWeeklyReset(now), gold: c.gold, wing: spWingItem(sid),
    };
  }
  sendState(p: P, now = Date.now()) { this.h.send(p, { t: "spass_state", s: this.view(p, now) }); }

  /** เปิดหน้าต่าง: อ่านพรีเมียม/ทองใหม่แล้วส่งสถานะ */
  async open(p: P, now = Date.now()): Promise<void> {
    if (!SPASS_ENABLED) return;
    await this.sync(p, now);
    const cur = seasonAt(now);
    if (cur) await this.refresh(p, cur.id);
    if (this.h.online(p)) this.sendState(p, now);
  }

  /** กดรับแต้มภารกิจ (ไม่ต้องเขียน DB ทันที · บันทึกพร้อมรอบ save ปกติ) */
  claimMission(p: P, id: unknown, now = Date.now()): void {
    const cur = seasonAt(now), st = p.quests.spass, c = this.c(p);
    if (!SPASS_ENABLED || !cur || st?.s !== cur.id) { this.err(p, "ยังไม่อยู่ในช่วงฤดูกาล"); return; }
    const before = spTier(spTotal(st.pt, c.lv, c.prem === 2));
    const r = spClaimMission(st, id, now, c.prem > 0);
    if (typeof r === "string") { this.err(p, r === "CLAIMED" ? "รับแต้มภารกิจนี้แล้ว" : r === "NOT_DONE" ? "ภารกิจยังไม่ครบ" : "ไม่พบภารกิจนี้"); this.sendState(p, now); return; }
    const after = spTier(spTotal(st.pt, c.lv, c.prem === 2));
    this.h.send(p, { t: "spass_got", title: "", items: [], pts: r, ...(after > before ? { tierUp: after } : {}) });
    this.sendState(p, now);
  }

  /** รับรางวัลช่องเดียว / ทั้งหมดที่รับได้ */
  async claim(p: P, tier: unknown, lane: unknown, now = Date.now()): Promise<void> { await this.claimList(p, { tier: Number(tier), lane: lane === "p" ? "p" : lane === "f" ? "f" : ("x" as SpLane) }, now); }
  async claimAll(p: P, now = Date.now()): Promise<void> { await this.claimList(p, null, now); }

  private async claimList(p: P, one: { tier: number; lane: SpLane } | null, now: number): Promise<void> {
    const cur = seasonAt(now), st = p.quests.spass, c = this.c(p), db = this.h.db();
    if (!SPASS_ENABLED || !cur || st?.s !== cur.id) { this.err(p, "ยังไม่อยู่ในช่วงฤดูกาล"); return; }
    if (c.busy) { this.err(p, "กำลังทำรายการก่อนหน้า"); return; }
    if (!db) { this.err(p, "ระบบยังไม่พร้อม ลองใหม่อีกครั้ง"); return; }
    c.busy = true;
    try {
      if (!c.loaded || c.sid !== cur.id) { if (!(await this.refresh(p, cur.id))) { this.err(p, "ระบบยังไม่พร้อม ลองใหม่อีกครั้ง"); return; } }
      const tier = spTier(spTotal(st.pt, c.lv, c.prem === 2)), prem = c.prem > 0;
      let picks: { tier: number; lane: SpLane }[];
      if (one) {
        const ok = spCanClaim(st, one.tier, one.lane, tier, prem);
        if (ok !== true) { this.err(p, ok === "CLAIMED" ? "รับรางวัลนี้แล้ว" : ok === "LOCKED_TIER" ? `ถึงขั้น ${one.tier} ก่อนถึงจะรับได้` : ok === "LOCKED_PREM" ? "ต้องปลดล็อก Siam Pass พรีเมียมก่อน" : ok === "SOON" ? "รางวัลนี้เร็ว ๆ นี้" : "ข้อมูลไม่ถูกต้อง"); this.sendState(p, now); return; }
        picks = [one];
      } else picks = spClaimable(st, tier, prem);
      if (!picks.length) { this.err(p, "ยังไม่มีรางวัลที่รับได้"); return; }
      const rewards = picks.flatMap((x) => spRewards(x.tier, x.lane, st.s)), wingItem = spWingItem(st.s);
      let gold = 0, money = 0, turtle = false;
      const stacks = new Map<string, number>();
      for (const r of rewards) {
        if (r.kind === "gold") gold += r.qty;
        else if (r.kind === "money") money += r.qty;
        else if (r.kind === "turtle") turtle = true;
        else { const item = r.kind === "wing" ? wingItem : r.item; if (item && ITEMS[item]) stacks.set(item, (stacks.get(item) ?? 0) + r.qty); }
      }
      // สถานะหลังรับ (ยังไม่แตะหน่วยความจำ) → เขียน DB ก้อนเดียว
      const nextSt: SpassState = { ...st, f: [...st.f], p: [...st.p] };
      for (const x of picks) spMarkClaimed(nextSt, x.tier, x.lane);
      const q: QuestLog = { ...p.quests, spass: nextSt, ...(turtle ? { turtle: true } : {}) };
      const inv = [...stacks].map(([item, n]) => { const have = p.inv.get(item) ?? 0; return { item, countAfter: have + Math.min(n, matRoom(item, have)) }; });
      const stmts: PStmt[] = [
        db.prepare("UPDATE characters SET gold = gold + ?, money = ?, quests = ? WHERE user_id = ?").bind(gold, p.money + money, JSON.stringify(q), p.userId),
        ...inv.map((i) => db.prepare("INSERT INTO inventory (user_id, item, count) VALUES (?, ?, ?) ON CONFLICT (user_id, item) DO UPDATE SET count = excluded.count").bind(p.userId, i.item, i.countAfter)),
      ];
      try { await db.batch(stmts); } catch (e) { console.error("[spass] claim failed", String(e)); this.err(p, "รับรางวัลไม่สำเร็จ ลองใหม่อีกครั้ง (ของไม่หาย)"); return; }
      for (const x of picks) spMarkClaimed(st, x.tier, x.lane);
      for (const [item, n] of stacks) this.h.give(p, item, n);
      p.money += money; econ("siampass", money);
      if (turtle && !p.quests.turtle) { p.quests.turtle = true; this.h.turtleGranted(p); this.h.send(p, { t: "notice", text: "ได้เต่ายักษ์ศึก (สัตว์ขี่ถาวร) · กด R หรือปุ่มสัตว์ขี่เพื่อขี่" }); }
      if (stacks.size || money) this.h.invChanged(p);
      if (gold > 0) { if (c.gold !== null) c.gold += gold; await this.h.goldChanged(p); }
      if (!this.h.online(p)) return;
      this.h.send(p, { t: "spass_got", title: one ? `ได้รับรางวัล ขั้น ${one.tier}` : `ได้รับรางวัล ${picks.length} รายการ`, items: spSum(rewards) });
      this.sendState(p, now);
    } finally { c.busy = false; }
  }

  private reqOk(p: P, reqId: unknown, now: number): string | null {
    const c = this.c(p);
    if (typeof reqId !== "string" || reqId.length < 1 || reqId.length > 64) { this.err(p, "คำขอไม่ถูกต้อง"); return null; }
    const prev = c.done.get(reqId);
    if (prev) { this.err(p, prev); return null; }   // คำขอซ้ำ: ไม่หักซ้ำ
    if (c.busy) { this.err(p, "กำลังทำรายการก่อนหน้า"); return null; }
    c.times = c.times.filter((t) => now - t < 10_000);
    if (c.times.length >= 8) { this.err(p, "ทำรายการถี่เกินไป รอสักครู่"); return null; }
    c.times.push(now);
    return reqId;
  }
  private remember(p: P, reqId: string, text: string) { const d = this.c(p).done; d.set(reqId, text); if (d.size > 40) d.delete(d.keys().next().value!); }

  /** ซื้อพรีเมียม (plus = พรีเมียม+) · ครั้งเดียวต่อฤดูต่อตัวละคร (mall_log once) */
  async buy(p: P, reqIdRaw: unknown, plus: boolean, now = Date.now()): Promise<void> {
    const cur = seasonAt(now), st = p.quests.spass, c = this.c(p), db = this.h.db();
    if (!SPASS_ENABLED || !cur || st?.s !== cur.id) { this.err(p, "ยังไม่อยู่ในช่วงฤดูกาล"); return; }
    if (!db) { this.err(p, "ระบบยังไม่พร้อม ลองใหม่อีกครั้ง"); return; }
    const reqId = this.reqOk(p, reqIdRaw, now);
    if (!reqId) return;
    c.busy = true;
    try {
      if (!(await this.refresh(p, cur.id))) { this.err(p, "ระบบยังไม่พร้อม ลองใหม่อีกครั้ง"); return; }
      if (c.prem > 0) { this.err(p, "ซื้อ Siam Pass ฤดูกาลนี้ไปแล้ว"); this.sendState(p, now); return; }
      const cost = plus ? SPASS_PLUS_PRICE : SPASS_PREM_PRICE;
      if (c.gold !== null && c.gold < cost) { this.err(p, "ทองไม่พอ"); return; }
      const np = plus && ITEMS[SPASS_PLUS_NAMEPLATE_ITEM] ? SPASS_PLUS_NAMEPLATE_ITEM : null;
      const inv = np ? [{ item: np, countAfter: (p.inv.get(np) ?? 0) + 1 }] : [];
      let res: { meta?: { changes?: number } }[];
      try { res = await db.batch(buyStatements(db, { userId: p.userId, owner: await this.h.owner(p), req: `spass:${reqId}:${p.userId.slice(0, 8)}`, product: `spass_s${cur.id}`, qty: plus ? 2 : 1, cost, now, once: true, inv })); }
      catch (e) { console.error("[spass] buy failed", String(e)); this.err(p, "ซื้อไม่สำเร็จ ลองใหม่อีกครั้ง (ทองไม่หาย)"); return; }
      if ((res[0]?.meta?.changes ?? 0) < 1) { await this.refresh(p, cur.id); this.err(p, c.prem > 0 ? "ซื้อ Siam Pass ฤดูกาลนี้ไปแล้ว" : "ทองไม่พอ"); this.sendState(p, now); return; }
      const before = spTier(spTotal(st.pt, c.lv, c.prem === 2));
      c.prem = plus ? 2 : 1;
      if (c.gold !== null) c.gold -= cost;
      if (np) { this.h.give(p, np, 1); this.h.invChanged(p); }
      const text = plus ? `ปลดล็อก Siam Pass พรีเมียม+ แล้ว! ข้ามไปขั้น ${spTier(spTotal(st.pt, c.lv, true))}${np ? ` · ได้${ITEMS[np].name} (กระเป๋า แท็บมอล)` : ""}` : "ปลดล็อก Siam Pass พรีเมียมแล้ว! รับรางวัลย้อนหลังได้เลย";
      this.remember(p, reqId, "ซื้อไปแล้ว");
      await this.h.goldChanged(p);
      if (!this.h.online(p)) return;
      this.h.send(p, { t: "notice", text });
      const after = spTier(spTotal(st.pt, c.lv, c.prem === 2));
      this.h.send(p, { t: "spass_got", title: "", items: [], ...(after > before ? { tierUp: after } : {}) });
      this.sendState(p, now);
    } finally { c.busy = false; }
  }

  /** ซื้อขั้น n ขั้น (ขั้นละ SPASS_TIER_PRICE ทอง · แต้มในขั้นปัจจุบันไม่หาย · ไม่เกินขั้น 50) */
  async buyTiers(p: P, reqIdRaw: unknown, nRaw: unknown, now = Date.now()): Promise<void> {
    const cur = seasonAt(now), st = p.quests.spass, c = this.c(p), db = this.h.db();
    if (!SPASS_ENABLED || !cur || st?.s !== cur.id) { this.err(p, "ยังไม่อยู่ในช่วงฤดูกาล"); return; }
    if (!db) { this.err(p, "ระบบยังไม่พร้อม ลองใหม่อีกครั้ง"); return; }
    const n = Number(nRaw);
    if (!Number.isInteger(n) || n < 1 || n > SPASS_TIERS) { this.err(p, "จำนวนขั้นไม่ถูกต้อง"); return; }
    const reqId = this.reqOk(p, reqIdRaw, now);
    if (!reqId) return;
    c.busy = true;
    try {
      if (!(await this.refresh(p, cur.id))) { this.err(p, "ระบบยังไม่พร้อม ลองใหม่อีกครั้ง"); return; }
      const before = spTier(spTotal(st.pt, c.lv, c.prem === 2));
      if (before + n > SPASS_TIERS) { this.err(p, before >= SPASS_TIERS ? "ถึงขั้นสูงสุดแล้ว" : `ซื้อได้อีกไม่เกิน ${SPASS_TIERS - before} ขั้น`); this.sendState(p, now); return; }
      const cost = n * SPASS_TIER_PRICE;
      if (c.gold !== null && c.gold < cost) { this.err(p, "ทองไม่พอ"); return; }
      let res: { meta?: { changes?: number } }[];
      try { res = await db.batch(buyStatements(db, { userId: p.userId, owner: await this.h.owner(p), req: `spasslv:${reqId}:${p.userId.slice(0, 8)}`, product: tierProduct(cur.id), qty: n, cost, now, once: false, inv: [] })); }
      catch (e) { console.error("[spass] buy tiers failed", String(e)); this.err(p, "ซื้อไม่สำเร็จ ลองใหม่อีกครั้ง (ทองไม่หาย)"); return; }
      if ((res[0]?.meta?.changes ?? 0) < 1) { await this.refresh(p, cur.id); this.err(p, "ทองไม่พอ"); this.sendState(p, now); return; }
      c.lv += n;
      if (c.gold !== null) c.gold -= cost;
      this.remember(p, reqId, "ซื้อไปแล้ว");
      await this.h.goldChanged(p);
      if (!this.h.online(p)) return;
      const after = spTier(spTotal(st.pt, c.lv, c.prem === 2));
      this.h.send(p, { t: "notice", text: `ซื้อ ${n} ขั้น ตอนนี้อยู่ขั้น ${after}` });
      this.h.send(p, { t: "spass_got", title: "", items: [], tierUp: after });
      this.sendState(p, now);
    } finally { c.busy = false; }
  }
}

/** ข้อความรางวัล (ใช้ใน log/จดหมาย) */
export const rewardText = (list: SpReward[], sid = 1): string => list.map((r) => `${spRewardName(r, sid)} ×${fmt(r.qty)}`).join(" · ");
