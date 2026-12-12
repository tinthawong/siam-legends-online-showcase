// หน้าตีบวก: ตรรกะล้วน (ไม่มี DOM — ทดสอบด้วย node ได้ tools/test_enhance_ui.ts)
// ตัวเลขทั้งหมด (ราคา อัตรา วัสดุ ค่าก่อน→หลัง เหตุผลที่กดไม่ได้) มาจาก shared/enhanceConfig.ts ตัวเดียวกับ server (planEnhance) · server เป็นผู้ตัดสินผลจริง
import { EQUIP, slotsFor, type SlotKey } from "../../../shared/equipment";
import {
  ENH, ENHANCE_MAX, failDrops, enhanceCapOf, enhanceQOf, enhanceCost, enhanceHpPct, enhanceMats, enhanceTableOf, enhancedStat, planEnhance, tierMultOf, tierOf,
  type EnhanceErrorCode, type EnhanceOutcome, type EnhanceSpent, type EnhanceTable,
} from "../../../shared/enhanceConfig";
import { ITEMS } from "../../../shared/items";
import { ELEMENTS, asElement, type Element } from "../../../shared/elementConfig";
import { ELEMENT_NAME, itemLabel, planApplyElement, type ElementErrorCode } from "../../../shared/elementScroll";
import type { ClientMsg, InvItem, ItemRef, PlayerStats, ServerMsg } from "../../../shared/protocol";
import { rollStatMul, scaleStat, type GearRoll } from "../../../shared/gearRoll";
import { CARDS_ENABLED, CARD_BY_ID, cardDefOf, cardTotal, CARD_ERROR_TEXT, CARD_INSERT_BIA_PER_STAR, CARD_SLOT_EQUIP, CARD_SLOT_NAME, UNCARD_ITEM, cardInsertCost, socketCount, type CardDef, type CardErrorCode } from "../../../shared/cardConfig";
import { UNELEM_BIA, UNELEM_ERROR_TEXT, UNELEM_ITEM, planUnelement, scrollOfElement, type UnelemPlan } from "../../../shared/unelementConfig";
import { MOVE_ERROR_TEXT, MOVE_YANTRAS, MOVE_YANTRA_OF_Q, ENHANCE_MOVE_COST_PER_LV, planMove, type MoveErrorCode, type MovePlan } from "../../../shared/enhanceMoveConfig";

// ---------- รายการชิ้นที่เลือกได้ ----------
export interface EnhItem { id: string; item: string; enhance: number; slot: SlotKey | null; element?: Element | null; q?: number; roll?: GearRoll | null; cards?: (string | null)[] | null }   // q/roll = คุณภาพ/ค่าสุ่ม (แท็บหลอม/เลื่อนขั้น) · cards = การ์ดในช่อง (ItemRef.cards)
export const nameOf = (item: string) => ITEMS[item]?.name ?? item;
/** ตีบวกได้ตามช่องของไอเทมนี้ (ตารางอาวุธ/เกราะ) — เครื่องประดับ/ของที่ไม่มีค่าในชีตอุปกรณ์ = ไม่ได้ */
export const canEnhanceItem = (item: string): boolean => { const e = EQUIP[item]; return !!e && enhanceTableOf(e.slot) !== null; };
export const tableOfItem = (item: string): EnhanceTable | null => { const e = EQUIP[item]; return e ? enhanceTableOf(e.slot) : null; };

/** อุปกรณ์ทุกชิ้นของผู้เล่น (ที่สวมอยู่ก่อน แล้วในกระเป๋า) จาก inv (inst รายชิ้น) + stats (equip/equipInst) */
export function enhanceItems(inv: InvItem[], self: Pick<PlayerStats, "equip" | "equipInst"> | null): EnhItem[] {
  const out: EnhItem[] = [];
  if (self?.equipInst) {
    for (const [slot, ref] of Object.entries(self.equipInst) as [SlotKey, ItemRef | undefined][]) {
      const item = self.equip[slot];
      if (ref && item) out.push({ id: ref.id, item, enhance: ref.enhance, slot, element: asElement(ref.element), q: ref.roll?.q ?? 0, roll: ref.roll ?? null, cards: ref.cards ?? null });
    }
  }
  const bag: EnhItem[] = [];
  for (const it of inv) {
    if (ITEMS[it.item]?.kind !== "equip") continue;
    for (const r of it.inst ?? []) bag.push({ id: r.id, item: it.item, enhance: r.enhance, slot: null, element: asElement(r.element), q: r.roll?.q ?? 0, roll: r.roll ?? null, cards: r.cards ?? null });
  }
  bag.sort((a, b) => Number(canEnhanceItem(b.item)) - Number(canEnhanceItem(a.item)) || nameOf(a.item).localeCompare(nameOf(b.item), "th") || b.enhance - a.enhance || (a.id < b.id ? -1 : 1));
  out.push(...bag);
  return out;
}

// ---------- ใบเสนอราคา: ทุกอย่างที่หน้าจอต้องโชว์สำหรับชิ้นที่เลือก ----------
export interface Have { money: number; count(item: string): number }
export interface StatLine { label: string; before: number; after: number; changed: boolean }
export interface Quote {
  canEnhance: boolean;
  k: number; to: number; maxed: boolean;
  table: EnhanceTable | null;
  tier: string; mult: number;
  cost: number;
  mats: { item: string; count: number; have: number }[];                  // ทุกอุปกรณ์ใช้เหล็กกล้า + แก่นเสริมแกร่ง (ผู้ใช้สั่ง 2026-10-20)
  moneyHave: number;
  luck: { item: string; have: number; usable: boolean; on: boolean };       // usable = อัตราเดิมยังไม่ถึง 100% · on = ติ๊กและจะถูกใช้จริง
  protect: { item: string; have: number; usable: boolean; on: boolean };    // usable = ระดับ ≥ failDropFrom (มีโอกาสลดระดับ)
  rate: number; keep: number; drop: number;                                   // % (รวมกัน 100)
  stats: StatLine[];                                                           // ค่าก่อน → หลัง (ถ้าสำเร็จ) ตามช่อง
  noChange: boolean;                                                           // ไม่มีค่าไหนเพิ่มเมื่อสำเร็จ → โชว์ "ไม่เปลี่ยนแปลง"
  blocked: EnhanceErrorCode | null;                                            // เหตุผลที่กดไม่ได้ = code เดียวกับที่ server จะตอบ
}

/** บัตร VIP หมดอายุเมื่อ (ms) → ค่าตีบวกเบี้ย −20% (main.ts ตั้งจาก mall_state · server ตัดสินจริง) */
let vipUntil = 0;
export const setEnhanceVipUntil = (until: number): void => { vipUntil = until; };

export function quote(it: EnhItem, have: Have, opts: { luck: boolean; protect: boolean }): Quote {
  const vip = vipUntil > Date.now();
  const e = EQUIP[it.item], table = tableOfItem(it.item), k = it.enhance;
  const cap = enhanceCapOf(enhanceQOf(it.item, it.roll?.q ?? it.q ?? 0)), maxed = k >= cap, kk = Math.min(k, ENHANCE_MAX - 1);
  const mats = enhanceMats(kk, e?.slot ?? ""), cost = enhanceCost(it.item, kk, vip);
  const luckUsable = !maxed && ENH.rate[kk] < 100, protectUsable = !maxed && failDrops(k);
  const luckOn = opts.luck && luckUsable, protectOn = opts.protect && protectUsable;
  const matHave = Object.fromEntries(mats.map((m) => [m.item, have.count(m.item)])), luckHave = charmCount(have, ENH.luckCharm), protectHave = charmCount(have, ENH.protectCharm);
  // เหตุผลที่กดไม่ได้: ใช้ planEnhance ตัวเดียวกับ server (เงื่อนไขตรวจก่อนสุ่ม ไม่ขึ้นกับเลขสุ่ม)
  const plan = planEnhance({ item: it.item, slot: e?.slot ?? "", level: k, money: have.money, q: it.roll?.q ?? it.q ?? 0, vip, matHave, luckHave, protectHave, luck: opts.luck, protect: opts.protect }, 0);
  let rate = 0, keep = 0, drop = 0;
  if (!maxed && table) {
    rate = Math.min(100, ENH.rate[kk] + (luckOn ? ENH.luckBonus : 0));
    const fail = 100 - rate;
    if (failDrops(k) && !protectOn) drop = fail; else keep = fail;
  }
  const stats: StatLine[] = [];
  if (e && table && !maxed) {
    // อาวุธ: ATK (+ MATK ถ้ามี) · เกราะ/ชุด: DEF/MDEF ค่าดิบ (ชุดอุปกรณ์ฐาน) หรือ % (ชิ้นเก่า) + MAX HP % จากการตีบวก
    const lines: [string, number][] = table === "weapon" ? [["ATK", e.atk], ["MATK", e.matk ?? 0]]
      : table === "accessory" ? [["ATK", e.atk], ["MATK", e.matk ?? 0], ["DEF", e.def ?? 0], ["MDEF", e.mdef ?? 0], ["MAX HP", e.maxHp ?? 0], ["MAX SP", e.maxSp ?? 0], ["FLEE", e.flee ?? 0], ...(Object.entries(e.bonus ?? {}) as [string, number][]).map(([k, v]) => [k.toUpperCase(), v] as [string, number])]
      : [["DEF", e.def ?? 0], ["MDEF", e.mdef ?? 0], ["DEF %", e.defPct], ["MDEF %", e.mdefPct]];
    const m = rollStatMul(it.roll), scaled = new Set(["ATK", "MATK", "DEF", "MDEF", "MAX HP", "MAX SP", "FLEE"]);   // ค่าหลักคูณคุณภาพก่อนตีบวก (เหมือน gearOf) · โบนัสค่าพลัง/ % ไม่คูณ
    for (const [label, raw] of lines) {
      const base = table !== "armor" || label === "DEF" || label === "MDEF" ? (scaled.has(label) && it.roll ? scaleStat(raw, m) : raw) : raw;
      if (!(base > 0)) continue;
      const before = enhancedStat(base, table, k), after = enhancedStat(base, table, k + 1);
      stats.push({ label, before, after, changed: after !== before });
    }
    if (table === "armor") { const hb = enhanceHpPct(table, k), ha = enhanceHpPct(table, k + 1); stats.push({ label: "MAX HP %", before: hb, after: ha, changed: ha !== hb }); }
  }
  return {
    canEnhance: table !== null, k, to: Math.min(k + 1, cap), maxed, table,
    tier: tierOf(it.item), mult: tierMultOf(it.item), cost,
    mats: mats.map((m) => ({ ...m, have: matHave[m.item] ?? 0 })), moneyHave: have.money,
    luck: { item: ENH.luckCharm, have: luckHave, usable: luckUsable, on: luckOn },
    protect: { item: ENH.protectCharm, have: protectHave, usable: protectUsable, on: protectOn },
    rate, keep, drop, stats, noChange: stats.every((s) => !s.changed),
    blocked: plan.ok ? null : plan.code,
  };
}

// ---------- ข้อความ ----------
export const ERROR_TEXT: Record<EnhanceErrorCode | ElementErrorCode | "NO_REPLY", string> = {
  NOT_WEAPON: "ใส่ธาตุได้เฉพาะอาวุธ",
  NO_SCROLL: "ม้วนคาถาไม่พอ",
  SAME_ELEMENT: "มีธาตุนี้อยู่แล้ว",
  NEEDS_CONFIRM: "ต้องยืนยันก่อนใส่ธาตุทับธาตุเดิม",
  NOT_FOUND: "ไม่พบอุปกรณ์ชิ้นนี้ (อาจถูกย้ายไปแล้ว)",
  MAX_LEVEL: "ตีบวกถึงเพดานของขั้นนี้แล้ว (เลื่อนขั้นเพื่อตีบวกต่อ)",
  NO_MONEY: "เบี้ยไม่พอ",
  NO_MATERIAL: "วัตถุดิบไม่พอ",
  NO_CHARM: "ยันต์ไม่พอ",
  BAD_REQUEST: "ตีบวกชิ้นนี้ไม่ได้",
  RATE_LIMITED: "กดเร็วเกินไป รอสักครู่แล้วลองใหม่",
  BUSY: "กำลังทำรายการก่อนหน้าอยู่ รอสักครู่",
  SAVE_FAILED: "บันทึกไม่สำเร็จ ของไม่เสีย ลองใหม่อีกครั้ง",
  NO_REPLY: "ไม่ได้รับคำตอบจากเซิร์ฟเวอร์ ตรวจกระเป๋าแล้วลองใหม่",
};
/** เหตุผลสั้น ๆ บนปุ่มตีบวกเมื่อกดไม่ได้ */
export const BLOCK_HINT: Partial<Record<EnhanceErrorCode, string>> = { NO_MONEY: "เบี้ยไม่พอ", NO_MATERIAL: "วัตถุดิบไม่พอ", NO_CHARM: "ยันต์ไม่พอ", MAX_LEVEL: "สูงสุดแล้ว", BAD_REQUEST: "ตีบวกไม่ได้", NOT_FOUND: "ไม่พบชิ้นนี้" };

export interface ResultView { tone: "ok" | "keep" | "drop" | "shield"; mark: string; title: string; sub: string }
/** ข้อความผลตีบวก — มีสัญลักษณ์นำหน้า (▲ ■ ▼ ◆) บอกผลได้ไม่ต้องพึ่งสี */
export function resultView(r: { outcome: EnhanceOutcome; from: number; to: number }, name: string): ResultView {
  switch (r.outcome) {
    case "success": return { tone: "ok", mark: "▲", title: "สำเร็จ!", sub: `${name} +${r.from} → +${r.to}` };
    case "fail_keep": return { tone: "keep", mark: "■", title: "ล้มเหลว", sub: `ระดับยังคงเดิม +${r.to}` };
    case "fail_drop": return { tone: "drop", mark: "▼", title: "ล้มเหลว", sub: `ระดับลดเหลือ +${r.to} (จาก +${r.from})` };
    case "fail_protected": return { tone: "shield", mark: "◆", title: "ล้มเหลว · ยันต์กันไว้", sub: `ยันต์กันลดระดับทำงาน ระดับยังคง +${r.to}` };
  }
}
export const spentText = (s: EnhanceSpent): string => [
  `เบี้ย ${s.money.toLocaleString("en-US")}`, ...s.mats.map((m) => `${nameOf(m.item)} ×${m.count}`),
  ...(s.luck ? [`${nameOf(ENH.luckCharm)} ×1`] : []), ...(s.protect ? [`${nameOf(ENH.protectCharm)} ×1`] : []),
].join(" · ");

// ---------- ใส่ธาตุ (ม้วนคาถาธาตุ) ----------
/** ม้วนคาถาของธาตุนี้ (รหัสไอเทมเดิม yantra_<ธาตุ> — ITEMS ที่ scroll = ธาตุ) */
export const scrollItemOf = (el: Element): string => Object.keys(ITEMS).find((k) => ITEMS[k].scroll === el && !ITEMS[k].charBound) ?? `yantra_${el}`;
/** ยันต์/ม้วนคาถาที่มี = แบบปกติ + แบบผูกตัวละคร (รางวัลรายวัน · server ใช้แบบผูกก่อน) */
export const charmCount = (have: { count: (item: string) => number }, item: string): number => have.count(item) + have.count(`${item}_cb`);
/** ม้วนคาถาธาตุที่จะส่งให้ server: มีแบบผูกตัวละคร = ใช้อันนั้นก่อน */
const scrollToUse = (el: Element, have: { count: (item: string) => number }): string => { const s = scrollItemOf(el); return have.count(`${s}_cb`) > 0 ? `${s}_cb` : s; };
export const isWeaponItem = (item: string): boolean => EQUIP[item]?.slot === "weapon";
export interface ElementOption {
  element: Element; scroll: string; name: string; have: number;
  /** ปุ่มธาตุนี้กดไม่ได้เพราะ: NO_SCROLL (ไม่มีม้วน) / SAME_ELEMENT (มีธาตุนี้อยู่แล้ว) / NOT_WEAPON */
  blocked: ElementErrorCode | null;
}
export interface ElementQuote {
  isWeapon: boolean;
  current: Element | null;
  options: ElementOption[];
  selected: Element | null;
  /** เหตุผลที่กดใส่ธาตุไม่ได้ (ตรงกับ code ที่ planApplyElement ของ server จะให้ เมื่อส่ง confirmReplace แล้ว) · null = กดได้ */
  blocked: ElementErrorCode | null;
  /** ต้องขึ้นหน้ายืนยันก่อนส่ง (อาวุธมีธาตุอื่นอยู่ และกดได้) */
  needsConfirm: boolean;
  before: string;   // "เคียว +3 (ไม่มีธาตุ)"
  after: string;    // "(ไฟ)"
}
export function elementQuote(it: EnhItem, have: Have, selected: Element | null): ElementQuote {
  const isWeapon = isWeaponItem(it.item), current = asElement(it.element);
  const options: ElementOption[] = ELEMENTS.map((el) => {
    const scroll = scrollToUse(el, have), n = charmCount(have, scrollItemOf(el));
    const plan = planApplyElement({ weapon: isWeapon, current, scrollElement: el, scrollHave: n, confirmReplace: true });
    return { element: el, scroll, name: ITEMS[scroll]?.name ?? scroll, have: n, blocked: plan.ok ? null : plan.code };
  });
  const sel = selected && options.find((o) => o.element === selected) ? selected : null;
  const opt = sel ? options.find((o) => o.element === sel)! : null;
  const blocked: ElementErrorCode | null = !isWeapon ? "NOT_WEAPON" : opt ? opt.blocked : "BAD_REQUEST";
  const nm = nameOf(it.item), curTxt = current ? ELEMENT_NAME[current] : "ไม่มีธาตุ";
  return {
    isWeapon, current, options, selected: sel, blocked, needsConfirm: !blocked && !!current && !!sel && current !== sel,
    before: `${itemLabel(nm, it.enhance)} (${curTxt})`, after: sel ? `(${ELEMENT_NAME[sel]})` : "(เลือกธาตุ)",
  };
}
/** เหตุผลสั้น ๆ บนปุ่ม/ธาตุที่กดไม่ได้ */
export const ELEMENT_BLOCK_HINT: Partial<Record<ElementErrorCode | "NONE", string>> = { NO_SCROLL: "ไม่มีม้วนคาถา", SAME_ELEMENT: "มีธาตุนี้อยู่แล้ว", NOT_WEAPON: "ใส่ธาตุได้เฉพาะอาวุธ", BAD_REQUEST: "เลือกม้วนคาถาก่อน" };
/** ข้อความหน้ายืนยันใส่ทับ */
export const confirmText = (from: Element, to: Element) => `ใส่ธาตุ${ELEMENT_NAME[to]}ทับธาตุ${ELEMENT_NAME[from]}? ธาตุเดิมจะหายไป ใช้ม้วนคาถา 1 ใบ`;
export function elementResultView(r: ElementResultMsg, name: string): ResultView {
  return { tone: "ok", mark: "✦", title: "ใส่ธาตุสำเร็จ!", sub: `${name} ${r.from ? `ธาตุ${ELEMENT_NAME[r.from]} → ` : ""}ธาตุ${ELEMENT_NAME[r.to]}` };
}
export const elementSpentText = (r: ElementResultMsg): string => `${nameOf(r.scroll)} ×1`;
export { itemLabel, ELEMENT_NAME };

// ---------- เครื่องสถานะการส่งคำขอ (กันส่งซ้ำ) ----------
export const ENH_TIMEOUT_MS = 8000;
export type Phase = "idle" | "pending" | "showing" | "error";
export interface EnhanceReq { t: "enhance"; reqId: string; inst: string; luck?: boolean; protect?: boolean }
export interface ResultMsg { t: "enhance_result"; reqId: string; inst: string; from: number; to: number; outcome: EnhanceOutcome; spent: EnhanceSpent }
export interface ErrorMsg { t: "enhance_error"; reqId: string; code: EnhanceErrorCode }
export interface ApplyElementReq { t: "apply_element"; reqId: string; inst: string; scroll: string; confirmReplace?: boolean }
export interface ElementResultMsg { t: "apply_element_result"; reqId: string; inst: string; from: Element | null; to: Element; scroll: string }
export interface ElementErrorMsg { t: "apply_element_error"; reqId: string; code: ElementErrorCode }
export type ForgeReq = Extract<ClientMsg, { t: "forge_smelt" | "forge_up" | "forge_stone" }>;
export type ForgeMsg = Extract<ServerMsg, { t: "forge_result" | "forge_error" }>;
export type AnyReq = EnhanceReq | ApplyElementReq;
export interface Flow {
  phase: Phase;
  req: AnyReq | null;      // คำขอที่กำลังรอผล (pending)
  sentAt: number;
  resent: boolean;             // ส่ง reqId เดิมซ้ำไปแล้วหนึ่งครั้ง (server จำผลไว้ ไม่หักซ้ำ)
  result: ResultMsg | ElementResultMsg | null;    // ผลที่กำลังแสดง (showing)
  error: EnhanceErrorCode | ElementErrorCode | "NO_REPLY" | null;
}
export const newFlow = (): Flow => ({ phase: "idle", req: null, sentAt: 0, resent: false, result: null, error: null });
/** กดได้เมื่อ idle หรือ error เท่านั้น (pending/showing = ปิดปุ่ม ส่งซ้ำไม่ได้) */
export const canStart = (f: Flow) => f.phase === "idle" || f.phase === "error";

/** เริ่มคำขอ: reqId ใหม่ทุกครั้งที่กด · null = ยังเริ่มไม่ได้ (กำลังรอผล/แสดงผลอยู่) */
export function flowStart(f: Flow, now: number, reqId: string, inst: string, luck: boolean, protect: boolean): { flow: Flow; send: EnhanceReq } | null {
  if (!canStart(f)) return null;
  const send: EnhanceReq = { t: "enhance", reqId, inst, ...(luck ? { luck: true } : {}), ...(protect ? { protect: true } : {}) };
  return { flow: { phase: "pending", req: send, sentAt: now, resent: false, result: null, error: null }, send };
}
/** เริ่มคำขอใส่ธาตุ (ม้วนคาถา scroll = รหัสไอเทม) · เครื่องสถานะ/ล็อกเดียวกับตีบวก · confirmReplace ส่งเฉพาะเมื่อผู้เล่นกดยืนยันใส่ทับ */
export function flowStartElement(f: Flow, now: number, reqId: string, inst: string, scroll: string, confirmReplace: boolean): { flow: Flow; send: ApplyElementReq } | null {
  if (!canStart(f)) return null;
  const send: ApplyElementReq = { t: "apply_element", reqId, inst, scroll, ...(confirmReplace ? { confirmReplace: true } : {}) };
  return { flow: { phase: "pending", req: send, sentAt: now, resent: false, result: null, error: null }, send };
}
/** ได้ผล: ต้องตรงกับคำขอที่รออยู่ (reqId) ไม่งั้นทิ้ง */
export function flowResult(f: Flow, m: ResultMsg | ElementResultMsg): Flow | null {
  if (f.phase !== "pending" || !f.req || f.req.reqId !== m.reqId) return null;
  return { phase: "showing", req: null, sentAt: 0, resent: false, result: m, error: null };
}
export function flowError(f: Flow, m: ErrorMsg | ElementErrorMsg): Flow | null {
  if (f.phase !== "pending" || !f.req || f.req.reqId !== m.reqId) return null;
  return { phase: "error", req: null, sentAt: 0, resent: false, result: null, error: m.code };
}
/** ผู้เล่นกดตกลงบนผลลัพธ์ → กลับ idle */
export const flowDismiss = (f: Flow): Flow => (f.phase === "showing" ? newFlow() : f);
/** ครบเวลา: ครั้งแรกส่ง reqId เดิมซ้ำ (ได้ผลเดิมจาก server ถ้าเคยทำแล้ว) · ครั้งที่สองยอมแพ้ */
export function flowTick(f: Flow, now: number): { flow: Flow; action: "none" | "resend" | "giveup" } {
  if (f.phase !== "pending" || !f.req || now - f.sentAt < ENH_TIMEOUT_MS) return { flow: f, action: "none" };
  if (!f.resent) return { flow: { ...f, resent: true, sentAt: now }, action: "resend" };
  return { flow: { phase: "error", req: null, sentAt: 0, resent: false, result: null, error: "NO_REPLY" }, action: "giveup" };
}
// ---------- ย้ายตีบวก (ผู้ใช้สั่ง 2026-11-01 · แพ็ก blacksmith_pack) · server ตัดสิน (MapRoom.enhanceMove) ----------
export interface MoveReq { t: "enhance_move"; reqId: string; from: string; to: string }
export type MoveResultMsg = Extract<ServerMsg, { t: "enhance_move_result" }>;
export type MoveErrorMsg = Extract<ServerMsg, { t: "enhance_move_error" }>;
/** ช่องอุปกรณ์ (ตาม EQUIP) ที่ใช้เทียบ "ช่องเดียวกัน" */
export const equipSlotOf = (item: string): string | undefined => EQUIP[item]?.slot;
/** ชิ้นเดิมที่ย้ายได้: มีค่าบวก + เป็นอุปกรณ์ที่มีช่อง */
export const canMoveFrom = (it: EnhItem): boolean => it.enhance > 0 && !!equipSlotOf(it.item);
/** ชิ้นใหม่ที่เลือกได้: ช่องเดียวกับชิ้นเดิม ไม่ใช่ชิ้นเดียวกัน */
export const moveTargets = (from: EnhItem | null, list: EnhItem[]): EnhItem[] => (from ? list.filter((i) => i.id !== from.id && equipSlotOf(i.item) === equipSlotOf(from.item)) : []);
/** คุณภาพที่ใช้คิดสียันต์/เพดาน (อาวุธบอส = แดง) */
export const moveQOf = (it: EnhItem): number => enhanceQOf(it.item, it.roll?.q ?? it.q ?? 0);
export interface MoveQuote {
  /** ยันต์ที่ต้องใช้ (สีตามคุณภาพของชิ้นใหม่) · null = ยังไม่เลือกชิ้นใหม่ */
  yantra: string | null; yantraHave: number;
  level: number; cost: number; moneyHave: number;
  /** เหตุผลที่กดไม่ได้ (code เดียวกับ server) · "PICK" = ยังเลือกไม่ครบ */
  blocked: MoveErrorCode | "PICK" | null;
}
export function moveQuote(from: EnhItem | null, to: EnhItem | null, have: Have): MoveQuote {
  const yantra = to ? MOVE_YANTRA_OF_Q[moveQOf(to)] ?? MOVE_YANTRA_OF_Q[0] : null;
  const level = from?.enhance ?? 0;
  const base = { yantra, yantraHave: yantra ? have.count(yantra) : 0, level, cost: level * ENHANCE_MOVE_COST_PER_LV, moneyHave: have.money };
  if (!from || !to) return { ...base, blocked: "PICK" };
  if (from.id === to.id) return { ...base, blocked: "SAME_ITEM" };
  const plan: MovePlan = planMove({ item: from.item, enhance: from.enhance, q: from.roll?.q ?? from.q, slot: equipSlotOf(from.item) }, { item: to.item, enhance: to.enhance, q: to.roll?.q ?? to.q, slot: equipSlotOf(to.item) }, have);
  return { ...base, blocked: plan.ok ? null : plan.code };
}
export const MOVE_BLOCK_HINT: Partial<Record<MoveErrorCode | "PICK", string>> = { PICK: "เลือกชิ้นเดิมและชิ้นใหม่", NO_YANTRA: "ยันต์ย้ายตีบวกไม่พอ", NO_MONEY: "เบี้ยไม่พอ", OVER_CAP: "เกินเพดานของชิ้นใหม่", SLOT_MISMATCH: "ต้องเป็นช่องเดียวกัน", NO_ENHANCE: "ชิ้นเดิมไม่มีค่าบวก", SAME_ITEM: "เลือกซ้ำกัน", DISABLED: "ยังไม่เปิด" };
export const MOVE_TIMEOUT_MS = 10_000;
// ---------- รีออฟที่ช่างตีบวก (ผู้ใช้สั่ง 2026-11-01 · แพ็ก blacksmith_pack "หน้ารีออฟ") · กติกา/ราคา/ค่าตัน = shared/rerollConfig.ts · server ตัดสิน (MapRoom.smithReroll) ----------
export type RerollSend = Extract<ClientMsg, { t: "reroll_line" | "reroll_all" }>;
export type RerollMsg = Extract<ServerMsg, { t: "reroll_result" | "reroll_error" }>;
/** ชิ้นที่รีออฟได้: มีออฟอย่างน้อย 1 แถว */
export const hasOff = (it: EnhItem): boolean => !!it.roll && Array.isArray(it.roll.x) && it.roll.x.length > 0;
export const REROLL_TIMEOUT_MS = 10_000;
export { MOVE_ERROR_TEXT, MOVE_YANTRAS, MOVE_YANTRA_OF_Q, ENHANCE_MOVE_COST_PER_LV };

// ---------- ใส่/ถอดการ์ด (แพ็ก blacksmith v2 · ผู้ใช้เลือก 2026-11-01) · กติกา/ราคา = shared/cardConfig.ts · server ตัดสิน (MapRoom.cardInsert / cardRemove) ----------
export type CardSend = Extract<ClientMsg, { t: "card_insert" | "card_remove" | "element_remove" }>;
export type CardMsg = Extract<ServerMsg, { t: "card_result" | "card_error" }>;
export type UnelemMsg = Extract<ServerMsg, { t: "unelem_result" | "unelem_error" }>;
/** ปลุกเสก/หลอมหินปลุกเสก (shared/plukConfig.ts) */
export type PlukMsg = Extract<ServerMsg, { t: "pluk_result" | "pluk_error" }>;
export type PlukSend = Extract<ClientMsg, { t: "pluk_up" | "pluk_craft" }>;
/** ลงยันต์ (shared/yantraConfig.ts) */
export type YanMsg = Extract<ServerMsg, { t: "yan_state" | "yan_result" | "yan_error" }>;
export type YanSend = Extract<ClientMsg, { t: "yan_state" | "yan_roll" | "yan_pick" | "yan_buy" }>;
export const CARD_TIMEOUT_MS = 10_000;
/** การ์ดที่ใส่อยู่ในช่องเดียวของชิ้นนี้ (ช่อง 0 · ทุกชิ้น 1 ช่อง socketCount) · null = ช่องว่าง */
export const cardOf = (it: Pick<EnhItem, "cards"> | null | undefined): string | null => it?.cards?.find((c): c is string => !!cardDefOf(c)) ?? null;   // รวมใบผูกตัวละคร (<การ์ด>_cb)
/** ชิ้นนี้มีช่องการ์ด (อุปกรณ์ที่สวมได้ทุกชิ้น) */
export const hasCardSlot = (item: string): boolean => socketCount() > 0 && slotsFor(item).some((s) => Object.values(CARD_SLOT_EQUIP).some((a) => a.includes(s)));
/** การ์ดใบนี้ใส่ชิ้นนี้ได้ไหม (ตัวเดียวกับ server cardFitsItem: ชนิดช่องการ์ด ↔ ช่องที่ชิ้นนี้ใส่ได้) */
export const cardFits = (card: string, item: string): boolean => { const c = cardDefOf(card); return !!c && !c.bookOnly && slotsFor(item).some((s) => CARD_SLOT_EQUIP[c.slot].includes(s)); };
/** การ์ดในกระเป๋า (จำนวน > 0) · ใบผูกตัวละคร (<การ์ด>_cb) รวมกับใบปกติตามรหัสปกติ (server ใส่ใบผูกก่อน) · bound = ในนั้นเป็นใบผูกกี่ใบ */
export const bagCards = (inv: InvItem[]): { def: CardDef; n: number; bound: number }[] => {
  const out = new Map<string, { def: CardDef; n: number; bound: number }>();
  for (const i of inv) {
    const d = i.count > 0 ? cardDefOf(i.item) : undefined;
    if (!d || d.bookOnly) continue;
    const r = out.get(d.id) ?? { def: d, n: 0, bound: 0 };
    r.n += i.count; if (i.item !== d.id) r.bound += i.count;
    out.set(d.id, r);
  }
  return [...out.values()];
};
export type CardPlan = { ok: true; cost: number } | { ok: false; code: CardErrorCode | "PICK" };
/** ตรวจก่อนส่ง (ลำดับเดียวกับ server cardInsert) · PICK = ยังไม่เลือกการ์ด */
export function planCardInsert(it: EnhItem | null, card: string | null, have: Have): CardPlan {
  if (!CARDS_ENABLED) return { ok: false, code: "DISABLED" };
  if (!it) return { ok: false, code: "NOT_FOUND" };
  if (!card) return { ok: false, code: "PICK" };
  if (!cardDefOf(card)) return { ok: false, code: "BAD_REQUEST" };
  if (cardTotal(cardDefOf(card)!.id, have.count) < 1) return { ok: false, code: "NO_CARD" };   // ใบปกติ + ใบผูกตัวละคร (เหมือน server)
  if (!cardFits(card, it.item)) return { ok: false, code: "WRONG_SLOT" };
  if (cardOf(it)) return { ok: false, code: "SLOT_FULL" };
  const cost = cardInsertCost(card);
  if (have.money < cost) return { ok: false, code: "NO_MONEY" };
  return { ok: true, cost };
}
/** ตรวจก่อนถอด (ลำดับเดียวกับ server cardRemove) */
export function planCardRemove(it: EnhItem | null, have: Have): CardPlan {
  if (!CARDS_ENABLED) return { ok: false, code: "DISABLED" };
  if (!it) return { ok: false, code: "NOT_FOUND" };
  if (!cardOf(it)) return { ok: false, code: "NO_SLOT_CARD" };
  if (have.count(UNCARD_ITEM) < 1) return { ok: false, code: "NO_UNCARD" };
  return { ok: true, cost: 0 };
}
/** ถอดธาตุ: planUnelement ตัวเดียวกับ server */
export const unelemQuote = (it: EnhItem | null, keep: boolean, have: Have): UnelemPlan | { ok: false; code: "PICK" } =>
  it ? planUnelement({ weapon: isWeaponItem(it.item), element: it.element ?? null, keep, money: have.money, yantraHave: have.count(UNELEM_ITEM) }) : { ok: false, code: "PICK" };
export { CARD_BY_ID, cardDefOf, CARD_ERROR_TEXT, CARD_INSERT_BIA_PER_STAR, CARD_SLOT_EQUIP, CARD_SLOT_NAME, UNCARD_ITEM, cardInsertCost, UNELEM_BIA, UNELEM_ITEM, UNELEM_ERROR_TEXT, scrollOfElement };
export type { CardDef };

export const newReqId = (): string =>
  typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `r${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
