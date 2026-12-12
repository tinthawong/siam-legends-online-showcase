// สถานะการ์ดเควสเด้งเอง (ไม่มี DOM — ทดสอบด้วยโหนดได้ tools/test_quest_auto_ui.ts) · server ตัดสินทุกอย่าง ที่นี่แค่จัดคิว/ปุ่มกดซ้ำไม่ได้/ข้อความผิดพลาด
// ลำดับการ์ด: เควสสำเร็จ (รอรับรางวัล) มาก่อนเควสใหม่ · แสดงทีละใบ ที่เหลือเป็นป้ายตัวเลข · การ์ดค้างได้ CARD_MS แล้วยุบเข้าแผงติดตาม (ไม่หาย)
import type { ClientMsg, InvItem, ServerMsg } from "../../../shared/protocol";
import type { QuestErrorCode } from "../../../shared/questAuto";

export interface QaPrefs { card: boolean; offer: boolean; done: boolean; auto: boolean; /** รับเควสแล้วให้บอทนำไปทำ (ตีมอน/เก็บของ) */ bot: boolean }
export const QA_DEFAULTS: QaPrefs = { card: true, offer: true, done: true, auto: false, bot: true };

/** ค่าตั้งที่ "มีผลจริง": suppress() เป็นจริง = ทุกสวิตช์เควสเด้งเองเป็นปิด (ตัวทับชั่วคราว เช่นผู้ชำนาญ MMORPG) · ค่าที่ผู้เล่นตั้ง (stored) ไม่ถูกแก้/ไม่ถูกบันทึกทับ
 *  ไม่มี suppress = คืน stored ตัวเดิม (พฤติกรรมเดิมทุกอย่าง) */
export function effectiveQaPrefs(stored: QaPrefs, suppress?: () => boolean): QaPrefs {
  if (!suppress) return stored;
  const SW = new Set<string | symbol>(["card", "offer", "done", "auto", "bot"]);
  return new Proxy(stored, { get: (t, k) => (SW.has(k) && suppress() ? false : (t as unknown as Record<string | symbol, unknown>)[k]) });
}
export const QA = {
  /** การ์ดค้างได้นานสุด (ms) แล้วยุบเข้าแผงติดตาม */
  CARD_MS: 10_000,
  /** หลังตี/ถูกตี ต้องสงบกี่ ms ถึงเด้งการ์ด */
  CALM_MS: 1_200,
  /** รอ server ตอบนานสุด (ms) แล้วปลดล็อกปุ่ม (กันค้างถ้าข้อความหาย) */
  BUSY_MS: 6_000,
  /** แสดงผลลัพธ์/ข้อผิดพลาดบนการ์ดนานเท่าไร */
  RESULT_MS: 1_500,
  ERROR_MS: 3_600,
  /** RATE_LIMITED: ล็อกปุ่มรับ/รับรางวัลกี่ ms */
  RATE_COOL_MS: 3_000,
};

export const ERROR_TEXT: Record<QuestErrorCode, string> = {
  NOT_COMPLETE: "ยังทำเควสไม่ครบ",
  ALREADY_CLAIMED: "เควสนี้รับรางวัลไปแล้ว",
  INVENTORY_FULL: "กระเป๋าเต็ม เก็บของออกก่อนแล้วกดรับรางวัลใหม่",
  BAD_REQUEST: "ทำรายการนี้ไม่ได้ในตอนนี้",
  RATE_LIMITED: "กดเร็วเกินไป รอสักครู่แล้วลองใหม่",
};

type Rewards = { exp: number; money: number; items: InvItem[] };
export type Card =
  /** got = รางวัลที่เพิ่งรับจากเควสก่อนหน้า (เด้งเควสต่อไปทันที พร้อมสรุปรางวัลบนใบเดียวกัน) */
  | { kind: "complete"; id: string; got?: Rewards }
  | { kind: "offer"; id: string; got?: Rewards; /** เควสต่อไปที่ server รับให้แล้ว (ยังไม่ได้เริ่มทำ) → ปุ่ม นำไป */ started?: boolean }
  | { kind: "result"; id: string; rewards: { exp: number; money: number; items: InvItem[] } }
  | { kind: "error"; id: string; code: QuestErrorCode };

type Busy = { kind: "accept" | "claim"; at: number };

export class QaState {
  prefs: QaPrefs;
  /** เควสที่ server เสนอแล้วยังไม่ตอบ (ตามลำดับที่ได้รับ) */
  offers: string[] = [];
  /** เควสต่อไปที่ server รับให้เองแล้วหลังส่งเควส (quest_reward.next) → เด้งการ์ดให้เริ่มทำ/ข้าม */
  nexts: string[] = [];
  /** เควสที่ทำครบรอรับรางวัล */
  ready: string[] = [];
  progress = new Map<string, number>();
  busy = new Map<string, Busy>();
  /** รับรางวัลไม่ได้เพราะกระเป๋าเต็ม (ปุ่มปิดจนกว่ากระเป๋าเปลี่ยน) */
  full = new Set<string>();
  /** เควสต่อไปที่ฝั่งหน้าจอแนะนำ (เควสแบบต้องไปคุย NPC: server ไม่เสนอเอง) เด้งการ์ดให้ไปรับ */
  suggest(id: string) { if (!this.offers.includes(id)) this.offers.push(id); this.collapsed.delete(id); }
  addNext(id: string) { if (!this.nexts.includes(id)) this.nexts.push(id); this.collapsed.delete(id); }
  /** ตัดเควสที่รออยู่ที่ไม่ควรค้างแล้ว: ready ที่ส่งไปแล้ว / nexts ที่ไม่ได้ทำอยู่ */
  pruneRun(isDone: (id: string) => boolean, isActive: (id: string) => boolean) {
    this.ready = this.ready.filter((x) => !isDone(x));
    this.nexts = this.nexts.filter((x) => isActive(x) && !isDone(x));
  }
  /** ตัดข้อเสนอที่ไม่ต้องค้างแล้ว (เช่น รับเควสแล้ว) */
  prune(drop: (id: string) => boolean) { this.offers = this.offers.filter((x) => !drop(x)); }
  /** แตะการ์ดสรุปรางวัลเพื่อปิดทันที */
  dismissResult() { this.result = null; }
  /** ผู้เล่นกด ภายหลัง / การ์ดหมดเวลา → ไม่เด้งการ์ดอีกในรอบนี้ (ยังอยู่ในแผงติดตาม) */
  collapsed = new Set<string>();
  private result: { id: string; rewards: { exp: number; money: number; items: InvItem[] }; until: number } | null = null;
  private error: { id: string; code: QuestErrorCode; until: number } | null = null;
  private coolUntil = 0;
  private fightUntil = 0;
  /** การ์ดที่กำลังแสดงอยู่ + เวลาเริ่ม (นับ CARD_MS) */
  private shown: { key: string; since: number } | null = null;

  constructor(prefs: QaPrefs = { ...QA_DEFAULTS }) { this.prefs = prefs; }

  /** ข้อความนี้คือการรับเควสสำเร็จไหม (quest_progress ที่ตามหลังการกดรับ) — เรียกก่อน onMsg ใช้สั่งบอทเริ่มนำทำเควส */
  acceptedBy(m: ServerMsg): boolean { return m.t === "quest_progress" && this.busy.get(m.id)?.kind === "accept"; }

  /** ข้อความจาก server → ผลที่ต้องส่งกลับ (เช่นรับรางวัลอัตโนมัติ) */
  onMsg(m: ServerMsg, now: number): ClientMsg[] {
    const out: ClientMsg[] = [];
    switch (m.t) {
      case "quest_offer":
        if (!this.offers.includes(m.id)) this.offers.push(m.id);
        break;
      case "quest_progress":
        this.progress.set(m.id, m.n);
        if (this.busy.get(m.id)?.kind === "accept") this.busy.delete(m.id);
        this.offers = this.offers.filter((x) => x !== m.id);   // ได้ความคืบหน้า = รับแล้ว
        this.collapsed.delete(m.id);
        break;
      case "quest_complete":
        if (!this.ready.includes(m.id)) this.ready.push(m.id);
        this.offers = this.offers.filter((x) => x !== m.id);
        this.collapsed.delete(m.id);
        if (this.prefs.auto && now >= this.coolUntil && !this.full.has(m.id) && !this.busy.has(m.id)) { this.busy.set(m.id, { kind: "claim", at: now }); out.push({ t: "quest_claim", id: m.id }); }
        break;
      case "quest_reward": {   // ส่งเควสผ่านทางไหนก็ตาม (การ์ด/ป้ายเดิม/NPC) → ล้างสถานะ "รอรับรางวัล" และเด้งเควสต่อไป
        this.ready = this.ready.filter((x) => x !== m.id); this.progress.delete(m.id); this.busy.delete(m.id); this.full.delete(m.id); this.collapsed.delete(m.id);
        this.offers = this.offers.filter((x) => x !== m.id);
        for (const n of m.next ?? []) this.addNext(n);
        if (!(this.result && this.result.id === m.id)) this.result = { id: m.id, rewards: { exp: m.exp, money: m.money, items: m.items }, until: now + QA.RESULT_MS };
        break;
      }
      case "quest_claimed":
        this.ready = this.ready.filter((x) => x !== m.id);
        this.progress.delete(m.id); this.busy.delete(m.id); this.full.delete(m.id); this.collapsed.delete(m.id);
        this.result = { id: m.id, rewards: m.rewards, until: now + QA.RESULT_MS };
        break;
      case "quest_error": {
        const b = this.busy.get(m.id);
        this.busy.delete(m.id);
        if (m.code === "ALREADY_CLAIMED") { this.ready = this.ready.filter((x) => x !== m.id); this.offers = this.offers.filter((x) => x !== m.id); }
        if (m.code === "INVENTORY_FULL") this.full.add(m.id);
        if (m.code === "RATE_LIMITED") this.coolUntil = now + QA.RATE_COOL_MS;
        if (m.code === "BAD_REQUEST" && b?.kind === "accept") this.offers = this.offers.filter((x) => x !== m.id);   // เสนอแล้วรับไม่ได้ (เงื่อนไขเปลี่ยน): เลิกค้างไว้
        this.error = { id: m.id, code: m.code, until: now + QA.ERROR_MS };
        break;
      }
    }
    return out;
  }

  /** ผู้เล่นออกจากแมพ/เชื่อมต่อใหม่: server เสนอใหม่เอง ล้างสถานะที่ผูกกับการเชื่อมต่อเดิม */
  reset() {
    this.offers = []; this.nexts = []; this.ready = []; this.progress.clear(); this.busy.clear(); this.full.clear(); this.collapsed.clear();
    this.result = null; this.error = null; this.shown = null; this.coolUntil = 0;
  }

  /** กระเป๋าเปลี่ยน → ปลดล็อกปุ่มรับรางวัลที่ติดกระเป๋าเต็ม */
  inventoryChanged() { this.full.clear(); }

  /** บอกว่ากำลังสู้อยู่ (ตี/ถูกตี/auto) — ไม่เด้งการ์ดจนสงบ CALM_MS */
  fighting(now: number) { this.fightUntil = now + QA.CALM_MS; }

  isBusy(id: string, now: number): boolean {
    const b = this.busy.get(id);
    if (!b) return false;
    if (now - b.at > QA.BUSY_MS) { this.busy.delete(id); return false; }
    return true;
  }
  /** ปุ่มกดได้ไหม (กดซ้ำไม่ได้ระหว่างรอ server · RATE_LIMITED ล็อกชั่วคราว · กระเป๋าเต็มปิดปุ่มรับรางวัล) */
  canAct(id: string, kind: "accept" | "claim", now: number): boolean {
    if (this.isBusy(id, now) || now < this.coolUntil) return false;
    if (kind === "claim" && (this.full.has(id) || !this.ready.includes(id))) return false;
    if (kind === "accept" && !this.offers.includes(id)) return false;
    return true;
  }

  accept(id: string, now: number): ClientMsg | null {
    if (!this.canAct(id, "accept", now)) return null;
    this.busy.set(id, { kind: "accept", at: now });
    return { t: "quest_accept", id };
  }
  claim(id: string, now: number): ClientMsg | null {
    if (!this.canAct(id, "claim", now)) return null;
    this.busy.set(id, { kind: "claim", at: now });
    return { t: "quest_claim", id };
  }
  /** รับทั้งหมด: เควสใหม่ทุกใบที่ค้างอยู่ (ส่งทีละข้อความ ผู้เรียกเว้นระยะ) */
  acceptAll(now: number, only: (id: string) => boolean = () => true): ClientMsg[] {
    const out: ClientMsg[] = [];
    for (const id of this.offers.filter(only)) { const m = this.accept(id, now); if (m) out.push(m); }
    return out;
  }
  /** ภายหลัง / ไว้ทีหลัง: ยุบการ์ดเข้าแผงติดตาม (ไม่ส่งอะไรให้ server — server เสนอใหม่ตอนเข้าแมพรอบถัดไป) */
  later(id: string) { this.collapsed.add(id); if (this.shown) this.shown = null; }

  /** การ์ดที่ควรแสดงตอนนี้ (null = ไม่มี) · ผลลัพธ์/ข้อผิดพลาดมาก่อน แล้วเควสสำเร็จ แล้วเควสใหม่ */
  current(now: number): Card | null {
    if (!this.prefs.card) return null;
    if (this.result && now >= this.result.until) this.result = null;
    if (this.error && now >= this.error.until) this.error = null;
    if (this.result && this.prefs.done) {
      const next = this.cardOf(now);   // มีเควสต่อไปรออยู่ → เด้งเลย (ไม่รอให้ผลลัพธ์หมดเวลา) แนบสรุปรางวัลที่เพิ่งได้
      if (next) return { ...next, got: this.result.rewards };
      return { kind: "result", id: this.result.id, rewards: this.result.rewards };
    }
    const cur = this.cardOf(now);
    if (this.error && (!cur || cur.id === this.error.id)) return { kind: "error", id: this.error.id, code: this.error.code };
    return cur;
  }
  private cardOf(now: number): Extract<Card, { kind: "complete" | "offer" }> | null {
    const calm = now >= this.fightUntil;   // เควสสำเร็จ (รอรับรางวัล) ขึ้นทันที ไม่รอสงบ · เควสใหม่/เควสต่อไปรอสงบ
    if (this.prefs.done) { const id = this.ready.find((x) => !this.collapsed.has(x)); if (id) return { kind: "complete", id }; }
    if (!calm) return null;
    if (this.prefs.offer) { const nx = this.nexts.find((x) => !this.collapsed.has(x)); if (nx) return { kind: "offer", id: nx, started: true }; }
    if (this.prefs.offer) { const id = this.offers.find((x) => !this.collapsed.has(x)); if (id) return { kind: "offer", id }; }
    return null;
  }
  /** จำนวนที่ยังรออยู่นอกจากใบที่แสดง ("และอีก N รายการรออยู่") */
  waiting(now: number): number {
    const cur = this.cardOf(now);
    if (!cur) return 0;
    const pend = (this.prefs.done ? this.ready.filter((x) => !this.collapsed.has(x)) : []).length + (this.prefs.offer ? this.offers.filter((x) => !this.collapsed.has(x)).length : 0);
    return Math.max(0, pend - 1);
  }
  /** ป้ายตัวเลขสีแดงที่แผงติดตาม: รอรับรางวัล + เควสใหม่ที่ยังไม่ตอบ (นับทั้งหมด ไม่ว่าจะยุบแล้วหรือไม่) */
  badge(): number { return this.ready.length + this.offers.length; }

  /** เรียกทุกครั้งที่วาด: นับเวลาการ์ด ครบ CARD_MS ยุบเข้าแผงติดตาม · คืน true ถ้าเปลี่ยนการ์ด (ต้องวาดใหม่) */
  tick(now: number): boolean {
    const c = this.cardOf(now);
    const key = c ? `${c.kind}:${c.id}` : "";
    let changed = false;
    if (!this.shown || this.shown.key !== key) { this.shown = key ? { key, since: now } : null; changed = true; }
    else if (c && now - this.shown.since >= QA.CARD_MS) { this.collapsed.add(c.id); this.shown = null; changed = true; }
    return changed;
  }
}
