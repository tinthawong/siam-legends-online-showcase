// ฝังการ์ดลงสมุดมอน ฝั่ง server (แพ็ก card_book_embed 2026-11-04 · กติกา shared/cardBook.ts · ตัวเลข shared/cardBookConfig.ts)
// • สถานะต่อตัวละคร: characters.card_book (JSON · migration 0056) โหลดตอนเข้าแมพ · คอลัมน์ยังไม่มี = ปิดเงียบ ๆ (ไม่มีค่าพลังสมุด ปุ่มขึ้น "ยังไม่เปิด")
// • ทุกคำสั่ง (ฝัง/ฝังทั้งหมด/ย่อย/ย่อยเกิน/แลก/ล็อก/เห็นคำแนะนำ) คิดใหม่จากของจริงในหน่วยความจำ (client ส่งแค่ความตั้งใจ)
//   → บันทึก card_book + จำนวนการ์ด/ไอเทมในกระเป๋า + log ใน db.batch เดียว (อะตอมมิก) → สำเร็จแล้วค่อยแก้หน่วยความจำ
// • การ์ดผูกตัวละคร (<การ์ด>_cb · ได้จากแลกผง): นับรวมกับใบปกติ หักใบผูกก่อน · แลกการ์ดได้เป็นใบผูกเสมอ (planBuy)
// • กันกดรัว: ทำได้ทีละคำสั่งต่อผู้เล่น (busy) · ระหว่างรอ DB คำสั่งอื่นของสมุดตอบ BUSY
//   และตั้ง p.shopBusy = "cbook" (ล็อกรวมของ/เบี้ย ร่วมกับคลัง/ตลาด/จดหมาย/เทรด/หลอม) การ์ดออกจากกระเป๋าทางอื่นระหว่างรอไม่ได้
// • การ์ดที่ล็อกในกระเป๋า (QuestLog.locks · ใบปกติหรือใบผูก) = เหมือนล็อกในสมุด: ฝัง/ย่อยใบเดียวตอบ BAG_LOCKED · ฝังทั้งหมด/ย่อยเกินข้าม
import { CARD_BY_ID, boundCardId, cardSplit, cardTotal } from "../../shared/cardConfig";
import { CARD_BOOK_ENABLED } from "../../shared/cardBookConfig";
import {
  BOOK_ERR_TEXT, NO_BOOK_MODS, pageByKey, addDust, applyEmbeds, bookMods, bookTotals, cardBookJson, cardBookWire, parseCardBook,
  planBuy, planDust, planDustExtra, planEmbed, planEmbedAll, type BookErr, type BookMods, type CardBookState, type CardBookWire, type EmbedStep,
} from "../../shared/cardBook";
import { ITEMS } from "../../shared/items";
import { isLockedIn } from "../../shared/itemLock";
import type { ClientMsg, ServerMsg } from "../../shared/protocol";
import type { PDb, PStmt } from "./premiumStore";
import { UPSERT_STACK_SQL } from "./saveDiff";

/** ส่วนของ Player ที่ระบบนี้ใช้ (MapRoom.Player ตรงตามโครงสร้าง) */
export interface CbPlayer {
  id: string; userId: string; name: string; dead: boolean;
  inv: Map<string, number>;
  quests: { cardSeen?: string[]; locks?: string[] };
  /** ล็อกรวมของ/เบี้ย (MapRoom.Player.shopBusy) · สมุดตั้ง "cbook" ระหว่างบันทึก */
  shopBusy?: string | null;
  /** undefined = ยังไม่โหลด · null = ใช้ไม่ได้ (ยังไม่มีคอลัมน์) */
  cbook?: CardBookState | null;
  cbookMods?: BookMods;
}
export interface CbHost {
  db(): PDb | undefined;
  send(p: CbPlayer, msg: ServerMsg): void;
  /** ยังอยู่ในห้องนี้ (async กลับมาแล้วผู้เล่นออก/วาป = ไม่แก้หน่วยความจำ) */
  here(p: CbPlayer): boolean;
  /** กำลังทำรายการอื่นที่ใช้กระเป๋า (ใส่การ์ด/ตีบวก/ซื้อของ) */
  otherBusy(p: CbPlayer): boolean;
  /** ให้ของ (ผ่าน give ของ MapRoom: บันทึกการ์ดที่เคยได้ด้วย) */
  give(p: CbPlayer, item: string, n: number): void;
  /** ค่าพลังสมุดเปลี่ยน/กระเป๋าเปลี่ยน: คิดค่าใหม่ ส่ง inv + stats + book_state */
  changed(p: CbPlayer, statsChanged: boolean): void;
}
/** card_book_log เก็บไว้ 90 วัน · ลบของเก่าแบบสุ่มโอกาส (เหมือน referral_seen) แยกคำสั่ง ไม่ถ่วง/ไม่ทำให้คำสั่งหลักล้ม */
export const CBOOK_LOG_KEEP_MS = 90 * 86_400_000;
export const CBOOK_LOG_PRUNE_CHANCE = 0.002;
export type CbMsg = Extract<ClientMsg, { t: "cbook_embed" | "cbook_embed_all" | "cbook_dust" | "cbook_dust_extra" | "cbook_buy" | "cbook_lock" | "cbook_tut" }>;

export class CardBookSrv {
  private busy = new Set<string>();
  constructor(private host: CbHost, private rand: () => number = Math.random) {}
  /** ลบ log เก่ากว่า 90 วัน (โอกาส CBOOK_LOG_PRUNE_CHANCE ต่อคำสั่งที่สำเร็จ) */
  private prune(db: PDb, now: number): void {
    if (this.rand() >= CBOOK_LOG_PRUNE_CHANCE) return;
    void db.prepare("DELETE FROM card_book_log WHERE at < ?").bind(now - CBOOK_LOG_KEEP_MS).first().catch((e) => console.error("[cbook] log prune failed", e));
  }

  isBusy(p: CbPlayer): boolean { return this.busy.has(p.id); }
  /** ค่าที่ใส่เข้าสูตรค่าตัวละคร (ยังไม่โหลด/ปิด = ศูนย์) */
  mods(p: CbPlayer): BookMods { return p.cbookMods ?? NO_BOOK_MODS; }
  private refreshMods(p: CbPlayer): void { p.cbookMods = CARD_BOOK_ENABLED && p.cbook ? bookMods(bookTotals(p.cbook)) : NO_BOOK_MODS; }
  wire(p: CbPlayer): CardBookWire | undefined { return CARD_BOOK_ENABLED && p.cbook ? cardBookWire(p.cbook) : undefined; }

  /** เข้าแมพ: โหลดสถานะ → ค่าพลังสมุดเข้าตัวละคร · ส่ง cbook (จุดแดงปุ่มสมุดบน HUD) */
  async welcome(p: CbPlayer): Promise<void> {
    if (!CARD_BOOK_ENABLED) { p.cbook = null; return; }
    const db = this.host.db(); if (!db) { p.cbook = null; return; }
    let raw: unknown;
    try { raw = (await db.prepare("SELECT card_book FROM characters WHERE user_id = ?").bind(p.userId).first<{ card_book: string | null }>())?.card_book ?? null; }
    catch { p.cbook = null; return; }   // ยังไม่รัน migration 0056
    if (!this.host.here(p)) return;
    p.cbook = parseCardBook(raw);
    this.refreshMods(p);
    this.host.changed(p, true);
  }

  async handle(p: CbPlayer, m: CbMsg, now: number): Promise<void> {
    if (m.t === "cbook_lock") return this.lock(p, m.card, !!m.on);
    if (m.t === "cbook_tut") return this.tutorial(p);
    // ผิดพลาด: ส่งแค่ cbook_error + ข้อความ (ไม่ส่งกระเป๋า/สมุดใหม่ทั้งชุด: ไม่มีอะไรเปลี่ยน · กดรัวจน BUSY ไม่ท่วม socket)
    const err = (code: BookErr) => { this.host.send(p, { t: "cbook_error", code }); this.host.send(p, { t: "notice", text: BOOK_ERR_TEXT[code] }); };
    if (!CARD_BOOK_ENABLED) return err("DISABLED");
    const s = p.cbook, db = this.host.db();
    if (s === null || !db) return err("DISABLED");
    if (s === undefined) return err("NOT_READY");
    if (p.dead || this.busy.has(p.id) || this.host.otherBusy(p)) return err("BUSY");
    // inv = จำนวนต่อรหัสการ์ดปกติ (ใบปกติ + ใบผูกตัวละคร) ใช้วางแผน · raw = จำนวนต่อรหัสไอเทมจริง ใช้บันทึก
    const raw = (id: string) => p.inv.get(id) ?? 0, inv = (id: string) => cardTotal(id, raw), seenL = p.quests.cardSeen ?? [], seen = (id: string) => seenL.includes(id);
    const locks = p.quests.locks, bagLock = (id: string) => isLockedIn(locks, id) || isLockedIn(locks, boundCardId(id));   // ล็อกในกระเป๋า (ใบปกติหรือใบผูก) = ไม่แตะ
    const next: CardBookState = JSON.parse(cardBookJson(s)) as CardBookState;
    const take = new Map<string, number>(), giveI = new Map<string, number>();
    let op: string, detail: unknown, steps: EmbedStep[] = [], dustGot = 0, cost = 0;
    switch (m.t) {
      case "cbook_embed": {
        const r = planEmbed(s, String(m.card ?? ""), inv, seen, bagLock);
        if (typeof r === "string") return err(r);
        steps = [r]; take.set(r.card, r.used); op = "embed"; detail = r; break;
      }
      case "cbook_embed_all": {
        const pg = pageByKey(m.page);
        if (!pg) return err("BAD_REQUEST");
        steps = planEmbedAll(s, pg, inv, seen, bagLock);
        if (!steps.length) return err("NOTHING");
        for (const st of steps) take.set(st.card, st.used);
        op = "embed_all"; detail = { page: pg.name, steps }; break;
      }
      case "cbook_dust": {
        const r = planDust(s, String(m.card ?? ""), Math.floor(Number(m.n ?? 1)), inv, bagLock);
        if (typeof r === "string") return err(r);
        take.set(r.card, r.count); dustGot = r.dust; op = "dust"; detail = r; break;
      }
      case "cbook_dust_extra": {
        const pg = pageByKey(m.page);
        if (!pg) return err("BAD_REQUEST");
        const plan = planDustExtra(s, pg, inv, bagLock);
        if (!plan.length) return err("NOTHING");
        for (const d of plan) { take.set(d.card, d.count); dustGot += d.dust; }
        op = "dust_extra"; detail = { page: pg.name, plan }; break;
      }
      case "cbook_buy": {
        const r = planBuy(s, String(m.key ?? ""));
        if (typeof r === "string") return err(r);
        if (!ITEMS[r.item]) return err("BAD_REQUEST");
        giveI.set(r.item, 1); cost = r.cost; op = "buy"; detail = r; break;
      }
      default: return err("BAD_REQUEST");
    }
    // การ์ดที่ใช้ (รหัสปกติ) → ไอเทมจริงที่หัก: ใบผูกตัวละครก่อน แล้วค่อยใบปกติ (ฝัง/ฝังทั้งหมด/ย่อย/ย่อยเกิน)
    const takeI = new Map<string, number>();
    for (const [card, n] of take) for (const [item, k] of cardSplit(card, n, raw)) takeI.set(item, (takeI.get(item) ?? 0) + k);
    const res = steps.length ? applyEmbeds(next, steps) : null;
    if (takeI.size) detail = { ...(detail as object), items: Object.fromEntries(takeI) };   // log: ไอเทมที่หักจริง (ใบผูก/ใบปกติ)
    if (dustGot) addDust(next, dustGot);
    if (cost) next.d -= cost;
    // บันทึก: card_book + จำนวนในกระเป๋า (ค่าสุทธิหลังทำ) + log · batch เดียว
    const stmts: PStmt[] = [db.prepare("UPDATE characters SET card_book = ? WHERE user_id = ?").bind(cardBookJson(next), p.userId)];
    for (const [item, n] of takeI) stmts.push(db.prepare(UPSERT_STACK_SQL).bind(p.userId, item, Math.max(0, raw(item) - n)));
    for (const [item, n] of giveI) stmts.push(db.prepare(UPSERT_STACK_SQL).bind(p.userId, item, raw(item) + n));
    stmts.push(db.prepare("INSERT INTO card_book_log (user_id, name, op, detail, dust_after, at) VALUES (?, ?, ?, ?, ?, ?)").bind(p.userId, p.name, op, JSON.stringify(detail).slice(0, 4000), next.d, Date.now()));
    this.busy.add(p.id); p.shopBusy = "cbook";
    try { await db.batch(stmts); }
    catch (e) { console.error("[cbook] save failed", op, p.name, e); return err("SAVE_FAILED"); }
    finally { this.busy.delete(p.id); if (p.shopBusy === "cbook") p.shopBusy = null; }
    this.prune(db, Date.now());
    console.info("[cbook]", op, p.name, JSON.stringify(detail).slice(0, 300), "dust", next.d);
    if (!this.host.here(p)) return;
    // หน่วยความจำ: หักจากค่าปัจจุบัน (ระหว่างรอ DB อาจเปลี่ยน) · ให้ของผ่าน give (บันทึก seen)
    for (const [item, n] of takeI) p.inv.set(item, Math.max(0, raw(item) - n));
    for (const [item, n] of giveI) this.host.give(p, item, n);
    p.cbook = next;
    this.refreshMods(p);
    this.host.changed(p, !!steps.length);
    this.host.send(p, {
      t: "cbook_done", op: op as "embed" | "embed_all" | "dust" | "dust_extra" | "buy",
      steps, dust: dustGot, cost, item: [...giveI.keys()][0], cards: [...take.values()].reduce((a, b) => a + b, 0),
      ...(res ? { lvFrom: res.lvFrom, lvTo: res.lvTo, unlocked: res.pagesUnlocked } : {}),
    });
  }

  /** ล็อก/ปลดล็อกการ์ดในสมุด (ไม่แตะกระเป๋า · บันทึกคอลัมน์เดียว) */
  private async lock(p: CbPlayer, card: unknown, on: boolean): Promise<void> {
    const s = p.cbook, db = this.host.db(), id = String(card ?? "");
    if (!CARD_BOOK_ENABLED || !s || !db || !CARD_BY_ID.has(id)) return;
    if (this.busy.has(p.id)) { this.host.send(p, { t: "cbook_error", code: "BUSY" }); return; }   // ผิดพลาด = ส่งแค่ cbook_error (ไม่ส่งกระเป๋า/สมุดทั้งชุด)
    const next: CardBookState = JSON.parse(cardBookJson(s)) as CardBookState;
    next.l = on ? [...new Set([...next.l, id])] : next.l.filter((x) => x !== id);
    this.busy.add(p.id);
    try { await db.prepare("UPDATE characters SET card_book = ? WHERE user_id = ?").bind(cardBookJson(next), p.userId).first(); }
    catch (e) { console.error("[cbook] lock save failed", e); this.host.send(p, { t: "notice", text: BOOK_ERR_TEXT.SAVE_FAILED }); return; }
    finally { this.busy.delete(p.id); }
    if (!this.host.here(p) || !p.cbook) return;
    p.cbook.l = next.l;
    this.host.changed(p, false);
  }
  /** เห็นคำแนะนำครั้งแรกแล้ว (ต่อตัวละคร) */
  private async tutorial(p: CbPlayer): Promise<void> {
    const s = p.cbook, db = this.host.db();
    if (!CARD_BOOK_ENABLED || !s || !db || s.t) return;
    if (this.busy.has(p.id)) { setTimeout(() => { if (this.host.here(p)) void this.tutorial(p); }, 800); return; }   // รอคำสั่งที่บันทึกอยู่ (ไม่ให้ทับกัน)
    s.t = 1;
    try { await db.prepare("UPDATE characters SET card_book = ? WHERE user_id = ?").bind(cardBookJson(s), p.userId).first(); }
    catch (e) { console.error("[cbook] tutorial save failed", e); }
  }
}
