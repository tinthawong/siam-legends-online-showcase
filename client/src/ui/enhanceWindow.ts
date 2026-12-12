// หน้าต่างช่างตีบวกแบบใหม่ (ผู้ใช้สั่ง 2026-11-01 · แพ็ก blacksmith_pack): หัว NPC + แถบของที่มี → หน้าหลักการ์ดงาน 2 กลุ่ม → หน้าย่อยในหน้าต่างเดิม (ปุ่ม "กลับไปเลือกงาน")
// หน้าย่อย: ตีบวก · เลื่อนคุณภาพ (ส้ม → แดง) · เคลือบธาตุ · ย้ายตีบวก = เวทีเตาหลอมซ้าย + ตารางอุปกรณ์ขวา · รีออฟ = ช่องโชว์ + แถวออฟ (รีแถวนี้ / ล็อค + รีทั้งหมด) + ตารางชิ้นที่มีออฟ · ใส่/ถอดการ์ด = เปิดสมุดสะสม
// server เป็นผู้ตัดสินทุกอย่าง: ตัวเลข/อัตรา/วัสดุ/กติกาตอนพลาด มาจาก enhanceModel (planEnhance / planApplyElement / forgeConfig / planMove ตัวเดียวกับ server) ไม่เปลี่ยนตัวเลข
// กันส่งซ้ำ: ตีบวก/เคลือบธาตุใช้เครื่องสถานะเดิม (reqId ใหม่ทุกครั้ง · 8 วิ ส่ง reqId เดิมซ้ำครั้งเดียว) · เลื่อนคุณภาพ/ย้ายตีบวกรอผลทีละรายการ ไม่ส่งซ้ำ (หมดเวลา = แจ้งให้ตรวจกระเป๋า)
// ลดการเคลื่อนไหว (devicePrefs): ไม่มีแสง/เด้ง/สั่น ผลบอกด้วยข้อความและสัญลักษณ์ ▲ ■ ▼ ◆ ไม่พึ่งสีอย่างเดียว
import { ENH, ENHANCE_MAX, ENHANCE_MIN_GAP_MS, enhanceCapOf, enhanceQOf, failDrops } from "../../../shared/enhanceConfig";
import { ITEMS, RED_STONE, pooledCount, slotIcon } from "../../../shared/items";
import type { InvItem, PlayerStats } from "../../../shared/protocol";
import { cardTotal } from "../../../shared/cardConfig";
import { SLOTS, rollTierOf, slotsFor } from "../../../shared/equipment";
import { ELEMENTS, type Element } from "../../../shared/elementConfig";
import { QUALITY_GLOW } from "../../../shared/gearRoll";
import { Q_COLOR_NAME, Q_ORANGE, Q_RED, SMELT_ERROR_TEXT, UPGRADE_MONEY, UPGRADE_STEP, pickUpgradeStone, upgradeStone } from "../../../shared/forgeConfig";
import { createItemSlot } from "./itemSlot";
import { REROLL_ALL_ITEM, REROLL_ERROR_TEXT, REROLL_LINE_ITEM, REROLL_LOCK_ITEM, REROLL_TIERS, lineCap, lineTier, planReroll, rerollCost, type RerollReq } from "../../../shared/rerollConfig";
import { LINE_LABEL, type RollKind } from "../../../shared/gearRoll";
import { rollLineText } from "../../../shared/gearText";
import { getReduceMotion } from "./devicePrefs";
import { SMITH_CSS } from "./enhanceStyles";
import { PLUK_CSS } from "./plukStyles";
import { YAN_CSS } from "./yanStyles";
import { YAN_BY_ID, YAN_CAT, YAN_COST, YAN_ERR_TH, YAN_ITEM, YAN_PITY, YAN_SHOP, YAN_TIER, YAN_TIERS, YAN_POOL, yanKindOf, yanPct, yanQuality, yanQualityName, yanShopPrice, yanText, type YanDef, type YanKind, type YanRoll } from "../../../shared/yantraConfig";
import { PLUK_CRAFT, PLUK_ERR_TH, PLUK_ITEM, PLUK_LEVELS, PLUK_LUCK_PER_FAIL, PLUK_MAX, plukCost, plukCraftMax, plukPct, plukRate, plukableItem, plukableSlot } from "../../../shared/plukConfig";
import { EQUIP } from "../../../shared/equipment";
import { ELEMENT_STYLE } from "./slotTheme";
import {
  BLOCK_HINT, ELEMENT_BLOCK_HINT, ELEMENT_NAME, ERROR_TEXT, MOVE_BLOCK_HINT, MOVE_ERROR_TEXT, MOVE_TIMEOUT_MS, MOVE_YANTRAS, canEnhanceItem, canMoveFrom, canStart, charmCount, confirmText,
  elementQuote, elementResultView, enhanceItems, equipSlotOf, flowDismiss, flowError, flowResult, flowStart, flowStartElement, flowTick, isWeaponItem, itemLabel, moveQOf, moveQuote, moveTargets,
  nameOf, newFlow, newReqId, quote, resultView, scrollItemOf, tableOfItem, hasOff, REROLL_TIMEOUT_MS,
  cardDefOf, CARD_ERROR_TEXT, CARD_INSERT_BIA_PER_STAR, CARD_SLOT_EQUIP, CARD_SLOT_NAME, CARD_TIMEOUT_MS, cardInsertCost, UNCARD_ITEM, UNELEM_BIA, UNELEM_ERROR_TEXT, UNELEM_ITEM, bagCards, cardFits, cardOf, hasCardSlot, planCardInsert, planCardRemove, unelemQuote,
  type PlukMsg, type PlukSend, type YanMsg, type YanSend, type CardDef, type CardMsg, type CardSend, type UnelemMsg, type RerollMsg, type RerollSend, type AnyReq, type ElementErrorMsg, type ElementResultMsg, type EnhItem, type ErrorMsg, type Flow, type ForgeMsg, type ForgeReq, type MoveErrorMsg, type MoveReq, type MoveResultMsg, type ResultMsg, type ResultView,
} from "./enhanceModel";

export interface EnhanceHooks {
  /** ส่งข้อความ enhance / apply_element / forge_up / enhance_move / reroll_line / reroll_all ไป server */
  send(m: AnyReq | ForgeReq | MoveReq | RerollSend | CardSend | PlukSend | YanSend): void;
  /** ไม่ได้รับคำตอบเลย (หมดเวลา): ให้ผู้เรียกแจ้งเตือน/ขอข้อมูลกระเป๋าใหม่ */
  onGiveUp?(): void;
  /** ทดสอบแทนค่าได้ */
  now?(): number;
  newReqId?(): string;
  /** เวลาขั้นต่ำที่แสดง "กำลังตีบวก" ก่อนโชว์ผล (ms) · ลดการเคลื่อนไหว = 0 */
  minForgeMs?: number;
  /** ความถี่ตรวจหมดเวลา (ms) */
  tickMs?: number;
  /** ตีออโต้: เว้นจังหวะหลังได้ผลก่อนตีครั้งต่อไป (ms · ค่าเริ่ม 600 · ไม่ถี่กว่า ENHANCE_MIN_GAP_MS ของ server เสมอ) */
  autoGapMs?: number;
}
export type SmithPage = "home" | "enhance" | "grade" | "element" | "move" | "pluk" | "yan" | "reroll" | "card" | "uncard" | "unelem";
export interface EnhanceWindow {
  /** เปิดหน้าต่าง: ระบุชิ้น = เข้าหน้าตีบวกที่ชิ้นนั้นเลย · ไม่ระบุ = หน้าหลัก (เลือกงาน) · page = เปิดหน้าย่อยที่ระบุ */
  open(instId?: string, page?: SmithPage, card?: string): void;
  setInv(items: InvItem[]): void;
  update(s: PlayerStats): void;
  onResult(m: ResultMsg | ElementResultMsg): void;
  onError(m: ErrorMsg | ElementErrorMsg): void;
  /** ผลเลื่อนคุณภาพ (forge_result / forge_error) */
  onForge(m: ForgeMsg): void;
  /** ผลย้ายตีบวก (enhance_move_result / enhance_move_error) */
  onMove(m: MoveResultMsg | MoveErrorMsg): void;
  /** ผลรีออฟ (reroll_result / reroll_error) */
  onReroll(m: RerollMsg): void;
  /** ผลใส่/ถอดการ์ด (card_result / card_error) */
  onCard(m: CardMsg): void;
  /** ผลถอดธาตุ (unelem_result / unelem_error) */
  onUnelem(m: UnelemMsg): void;
  /** ผลปลุกเสก/หลอมหินปลุกเสก (pluk_result / pluk_error) */
  onPluk(m: PlukMsg): void;
  /** ลงยันต์ (yan_state / yan_result / yan_error) */
  onYan(m: YanMsg): void;
  /** หยุดตีออโต้จากภายนอก (หลุดการเชื่อมต่อ ฯลฯ) */
  stopAuto(reason: string): void;
  /** สำหรับเทสต์ */
  state(): { auto: { on: boolean; run: boolean; to: number; n: number; ok: number; bad: number; msg: string }; cPending: boolean; uPending: boolean; cardPick: string | null; ueKeep: boolean; phase: Flow["phase"]; selId: string | null; goDisabled: boolean; overlay: "none" | "forging" | "result"; log: number; err: string | null; tab: SmithPage; page: SmithPage; confirm: boolean; selEl: Element | null; fPending: boolean; mPending: boolean; rPending: boolean; locks: number[]; moveFrom: string | null; moveTo: string | null; dialog: string | null; toast: string | null };
  destroy(): void;
}

const S = "/ui/smith/";
let cssDone = false;
function ensureCss() {
  if (cssDone || typeof document === "undefined") return;
  cssDone = true;
  const st = document.createElement("style");
  st.id = "smith-style"; st.textContent = SMITH_CSS + PLUK_CSS + YAN_CSS;
  document.head.appendChild(st);
}
const fmt = (n: number) => n.toLocaleString("en-US");
const h = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = "", text?: string) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const img = (src: string, cls = "", alt = "") => { const i = h("img", cls) as HTMLImageElement; i.src = src; i.alt = alt; i.draggable = false; return i; };
const btn = (cls: string, text?: string) => { const b = h("button", cls, text) as HTMLButtonElement; b.type = "button"; return b; };
const clean = (s: string) => s.replace(/\s*\(ชั่วคราว\)/, "");
/** ไอคอนของในแถบ/วัตถุดิบ: ใช้ภาพจากแพ็ก (มีให้) · นอกนั้นไอคอนไอเทมของเกม */
const PACK_ICON: Record<string, string> = { [ENH.matItem.A]: "icon_steel", [ENH.matItem.B]: "icon_core", [ENH.protectCharm]: "yan_guard", [ENH.luckCharm]: "yan_luck", reroll_scroll: "scroll_all", [RED_STONE]: "red_stone", yan_unelem: "yan_unelem", yan_uncard: "yan_uncard" };
/** รูปการ์ด (ชุด 89 ใบ · /sprites/cards/<slug>.webp) */
const cardImg = (c: CardDef) => `/sprites/cards/${c.slug}.webp`;
const starsText = (n: number) => "★".repeat(Math.max(1, Math.min(6, n)));
const iconOf = (item: string): string => {
  if (item === "money") return `${S}icon_bia.webp`;
  const base = item.replace(/_cb$/, "");
  if (PACK_ICON[base]) return `${S}${PACK_ICON[base]}.webp`;
  const sc = /^yantra_(\w+)$/.exec(base); if (sc) return `${S}scroll_el_${sc[1]}.webp`;
  return slotIcon(ITEMS[base]).iconUrl ?? "";
};
const SLOT_NAME: Record<string, string> = { ...Object.fromEntries(SLOTS.map((s) => [s.key, s.name])), head_top: "หมวก", armor: "เกราะ", accessory: "เครื่องประดับ" };
const qColor = (q: number) => Q_COLOR_NAME[q] ?? "ขาว";
const qGlow = (q: number) => QUALITY_GLOW[q] ?? "#d8d2c8";
type Filter = "all" | "w" | "a" | "o";
/** ระดับค่าออฟ 0..3 (ธรรมดา/ดี/ดีมาก/สูงสุด) → คลาสสีหลอด/ตัวเลข + อัญมณี gem_t1..t4 */
const TIER_KEY = ["t-low", "t-mid", "t-high", "t-max"] as const;
const gemOf = (t: number) => `${S}gem_t${Math.max(0, Math.min(3, t)) + 1}.webp`;
/** หน่วยของแถว (% หรือไม่มี) อ่านจาก rollLineText ตัวเดียวกับทูลทิป ไม่เขียนกติกาซ้ำ */
const unitOf = (k: RollKind) => (rollLineText({ k, v: 0 }).endsWith("%") ? "%" : "");

/** ป๊อปอัพ "ได้รับ" กลางจอ (รูปหิน + ชื่อ) · กดตกลง/คลิกนอกกรอบ/รอ 4 วิ = ปิด (ใช้กับระบบหลอมเดิม) */
export function gotStonePopup(item: string) {
  if (typeof document === "undefined") return;
  document.getElementById("en-got")?.remove();
  const def = ITEMS[item], ov = document.createElement("div");
  ov.id = "en-got";
  ov.style.cssText = "position:fixed;inset:0;z-index:95;display:flex;align-items:center;justify-content:center;background:rgba(10,4,2,.45);font-family:var(--font-ui,Sarabun),sans-serif";
  ov.innerHTML = `<div style="min-width:240px;padding:18px 26px 16px;border-radius:14px;text-align:center;background:linear-gradient(#fff8e2,#f3dfae);border:3px solid #c08a2a;box-shadow:0 0 0 2px #6e3a0a,0 10px 30px rgba(0,0,0,.55),0 0 24px rgba(255,200,80,.6);color:#4a1c08">
    <div style="font:800 20px/1.2 inherit;color:#9a2a10;letter-spacing:.04em">ได้รับ</div>
    <img src="/sprites/items/${def?.icon ?? "gem-green"}-64.png" alt="" style="width:96px;height:96px;margin:8px auto 4px;display:block;filter:drop-shadow(0 0 10px rgba(255,220,120,.9))">
    <div style="font:700 17px/1.3 inherit">${(def?.name ?? item).replace(/[&<>]/g, "")} ×1</div>
    <button type="button" style="margin-top:12px;min-width:120px;height:38px;border-radius:19px;border:2px solid #8a5a10;background:linear-gradient(#fff3b0,#f2c24a 50%,#d38d14);color:#5a2a00;font:800 16px/1 inherit;cursor:pointer">ตกลง</button></div>`;
  const close = () => { clearTimeout(t); ov.remove(); };
  const t = setTimeout(close, 4000);
  ov.addEventListener("click", (e) => { if (e.target === ov || (e.target as HTMLElement).tagName === "BUTTON") close(); });
  document.body.appendChild(ov);
}

/** ผลที่แสดงในหน้าต่าง (ตีบวก/เคลือบธาตุ มาจาก flow · เลื่อนคุณภาพ/ย้ายตีบวก ตั้งตรงนี้) */
interface ResDlg { tone: ResultView["tone"]; ribbon: string; mark: string; title: string; sub: string; items: { it: EnhItem; plus?: number; up?: boolean }[]; costs: { icon: string; text: string }[] }

export function createEnhanceWindow(root: HTMLElement, hooks: EnhanceHooks): EnhanceWindow {
  ensureCss();
  const now = hooks.now ?? Date.now, reqIdOf = hooks.newReqId ?? newReqId;
  // โครงหน้าต่างใหม่: เก็บปุ่มปิดเดิม (main.ts ผูก onclick ไว้แล้ว) ทิ้งกรอบ frame-lacquer เดิม
  const closeBtn = root.querySelector<HTMLButtonElement>(".panel-close") ?? (() => { const b = btn("panel-close"); b.setAttribute("aria-label", "ปิด"); return b; })();
  closeBtn.classList.remove("fl-x"); closeBtn.classList.add("smith-x");
  root.classList.remove("frame-lacquer"); root.classList.add("smith");
  root.setAttribute("aria-label", "ช่างตีบวก");
  const fr = h("div", "smith-fr"); fr.appendChild(h("div", "smith-cream"));
  const inner = h("div", "smith-in");
  const head = h("div", "smith-head"), body = h("div", "smith-body");
  inner.append(head, body);
  const plaque = h("div", "smith-plaque", "ช่างตีบวก");
  const dlgw = h("div", "smith-dlgw"); dlgw.hidden = true;
  const toastEl = h("div", "smith-toast"); toastEl.setAttribute("role", "status"); toastEl.setAttribute("aria-live", "polite");
  root.replaceChildren(fr, inner, plaque, closeBtn, dlgw, toastEl);

  let inv: InvItem[] = [];
  let self: PlayerStats | null = null;
  let items: EnhItem[] = [];
  let page: SmithPage = "home";
  let selId: string | null = null;
  let filter: Filter = "all";
  let useLuck = false, useProt = false;
  let selEl: Element | null = null;
  let confirm: null | "element" | "move" | "rline" | "rall" | "grade" | "card" | "uncard" | "unelem" | "pluk" | "plukCraft" | "yanRoll" | "yanBuy" = null;
  let rLine = 0;                                                   // แถวที่จะ "รีแถวนี้" (หน้ายืนยัน)
  const locks = new Set<number>();                                 // แถวที่ล็อคไว้สำหรับ "รีทั้งหมด" (ล้างเมื่อเปลี่ยนชิ้น/ออกจากหน้า/รีทั้งหมดสำเร็จ)
  let rPending: { reqId: string; inst: string; mode: "line" | "all" } | null = null;   // รีออฟ รอผล (ไม่ส่งซ้ำ)
  let flash: Set<number> | null = null;                            // แถวที่เพิ่งสุ่มใหม่ (แสงวาบ)
  let toastMsg: string | null = null;
  let moveFrom: string | null = null, moveTo: string | null = null;
  let flow: Flow = newFlow();
  let fPending: { reqId: string; at: number } | null = null;   // เลื่อนคุณภาพ (forge_up) รอผล
  let mPending: { reqId: string; from: string; to: string } | null = null;   // ย้ายตีบวก รอผล
  let note: { tone: "err"; text: string } | null = null;          // ข้อผิดพลาดของเลื่อนคุณภาพ/ย้ายตีบวก
  let res: ResDlg | null = null;                                   // ผลของเลื่อนคุณภาพ/ย้ายตีบวก (กดตกลงปิด)
  let fx: "ok" | "bad" | "out" | null = null;                              // แสงที่ทั่งตอนโชว์ผล
  let log = 0;
  let overlayKind: "none" | "forging" | "result" = "none";
  let forgeTimer = 0, tickTimer = 0, gTimer = 0, mTimer = 0, rTimer = 0, toastTimer = 0, flashTimer = 0;
  let goBtn: HTMLButtonElement | null = null;
  let showAfter = 0;
  // ตีออโต้ (client ล้วน · แต่ละครั้ง = ข้อความ enhance ปกติ 1 ครั้ง ผ่าน flow เดิม · server ตรวจทุกอย่าง + rate limit ENHANCE_MIN_GAP_MS)
  // ช่องติ๊กหยุดตีออโต้จำไว้ในเครื่อง (ผู้เล่นแจ้ง 2026-11-13: ตีแตกแล้วหยุดทุกครั้ง ต้องกดใหม่ · เอาติ๊กออกครั้งเดียวแล้วจำ)
  const auPref = (k: string, d: boolean): boolean => { try { const v = localStorage.getItem(`smith.au.${k}`); return v === null ? d : v === "1"; } catch { return d; } };
  const auSave = (k: string, v: boolean) => { try { localStorage.setItem(`smith.au.${k}`, v ? "1" : "0"); } catch { /* ไม่มี storage */ } };
  const AU = { on: false, to: 0, stopG: auPref("stopG", false), stopD: auPref("stopD", true), run: false, n: 0, ok: 0, bad: 0, bia: 0, msg: "", inst: null as string | null, reqs: new Set<string>(), last: "" };
  let auTimer = 0, lastSend = 0;
  // เลื่อนคุณภาพ: ระหว่างรอผลแสงแดงเต้น + ล็อกปุ่มอย่างน้อย ~1 วิ · สถิติที่ลองในรอบนี้
  let gHoldUntil = 0, gHoldTimer = 0;
  const GLOG = { n: 0, ok: 0 };
  // ใส่/ถอดการ์ด · ถอดธาตุ (รอผลทีละรายการ ไม่ส่งซ้ำ)
  let cardPick: string | null = null;
  let cPending: { reqId: string; op: "insert" | "remove"; inst: string; card: string } | null = null;
  let uPending: { reqId: string; inst: string; keep: boolean; from: Element } | null = null;
  let ueKeep = false;
  let ueGone: { inst: string; from: Element } | null = null;          // ถอดธาตุเพิ่งสำเร็จ: ป้าย "ธาตุX ❯ ไม่มีธาตุแล้ว"
  let cTimer = 0, uTimer = 0, fxTimer = 0;
  // ปลุกเสก (shared/plukConfig.ts): รอผลทีละรายการ · kQty = ปุ่มจำนวนหลอม ×1 / ×10 / สูงสุด (0)
  let kPending: { reqId: string; inst: string; from: number } | null = null;
  let kcPending: { reqId: string; n: number } | null = null;
  let kQty: 1 | 10 | 0 = 1, kCraftN = 0, kFail = false, kTimer = 0, kFailT = 0;
  // ลงยันต์ (shared/yantraConfig.ts): สถานะจาก server (yan_state) · yNew = ยันต์ที่สุ่มได้รอเลือก (ปิดหน้าต่าง = คงยันต์เดิม)
  let yPity = 0, yBought = 0, yTimer = 0, yTab: "odds" | "eq" = "odds", yCat = "all", yQ = "";
  let yNew: YanRoll | null = null, yPendInst: string | null = null;
  /** สุ่มยันต์ออโต้ (ผู้ใช้สั่ง 2026-11-11): สุ่มจนได้ระดับ to ขึ้นไป · ไม่ถึง = คงยันต์เดิมอัตโนมัติ · ผ้ายันต์/เบี้ยหมด = หยุด */
  const YA = { on: false, run: false, to: "e" as YanDef["t"], n: 0, msg: "", inst: null as string | null, timer: 0 };
  const yRank = (t: YanDef["t"]) => YAN_TIERS.indexOf(t);
  let yPending: { reqId: string; inst: string } | null = null, yBuyPending: { reqId: string } | null = null, yPickPending: { reqId: string; keep: boolean } | null = null;

  const rawCount = (item: string) => inv.find((i) => i.item === item)?.count ?? 0;
  const have = () => ({ money: self?.money ?? 0, count: (item: string) => pooledCount(item, rawCount) });   // ของช่างตีบวกแบบผูกตัวละคร (รางวัลล็อกอิน) นับรวม เหมือน server
  const count = (item: string) => have().count(item);
  const charms = (item: string) => charmCount(have(), item);
  const sel = () => items.find((i) => i.id === selId) ?? null;
  const byId = (id: string | null) => (id ? items.find((i) => i.id === id) ?? null : null);
  const reduce = () => getReduceMotion();
  const busy = () => !canStart(flow) || !!fPending || !!mPending || !!rPending || !!cPending || !!uPending || !!kPending || !!kcPending || !!yPending || !!yBuyPending || !!yPickPending;
  /** ล็อกการเลือกชิ้น/ตัวเลือก: รอผลอยู่ หรือกำลังตีออโต้ */
  const locked = () => busy() || AU.run;
  /** แสงผลบนเวทีครั้งเดียว: ล้างค่าเองหลังอนิเมชันจบ (ไม่ให้แสงเล่นซ้ำตอนหน้าวาดใหม่) */
  const flashFx = (k: "ok" | "bad" | "out", ms = 1200) => { fx = k; clearTimeout(fxTimer); fxTimer = window.setTimeout(() => { fx = null; }, ms); };
  function toast(msg: string) {
    toastMsg = msg; toastEl.textContent = msg; toastEl.classList.add("on");
    clearTimeout(toastTimer); toastTimer = window.setTimeout(() => { toastMsg = null; toastEl.classList.remove("on"); }, 2200);
  }
  const slotEl = (it: EnhItem, over?: Partial<EnhItem>) => {
    const x = { ...it, ...over }, def = ITEMS[x.item];
    return createItemSlot({ name: def?.name ?? x.item, ...slotIcon(def), enhance: x.enhance, element: x.element ?? undefined, quality: x.q ?? 0, size: "fill" }, "div").el;
  };
  function refreshItems() {
    items = enhanceItems(inv, self);
    if (selId && !items.some((i) => i.id === selId)) selId = null;
    if (moveFrom && !items.some((i) => i.id === moveFrom)) moveFrom = null;
    if (moveTo && !items.some((i) => i.id === moveTo)) moveTo = null;
  }

  // ---------- หัว: NPC + แถบของที่มี (จากกระเป๋าจริง) ----------
  function renderHead() {
    head.replaceChildren();
    const npc = h("div", "smith-npc"); npc.appendChild(img(`${S}npc_smith_face.webp`, "", "ช่างตีบวก"));
    const tt = h("div"); tt.append(h("h2", "", "ช่างตีบวก"), h("p", "", "ตีบวก เลื่อนคุณภาพ ย้ายตีบวก รีออฟ ใส่การ์ด และเคลือบหรือถอดธาตุ เลือกงานด้านล่าง"));
    const w = h("div", "smith-wallet"); w.setAttribute("aria-label", "ของที่มี");
    const coin = (icon: string, n: number, label: string) => { const c = h("span", `smith-coin${n ? "" : " zero"}`); c.append(img(icon), `${fmt(n)} ${label}`); c.title = `${label} มี ${fmt(n)}`; w.appendChild(c); };
    coin(`${S}icon_bia.webp`, self?.money ?? 0, "เบี้ย");
    coin(`${S}icon_steel.webp`, count(ENH.matItem.A), clean(nameOf(ENH.matItem.A)));
    coin(`${S}icon_core.webp`, count(ENH.matItem.B), clean(nameOf(ENH.matItem.B)));
    coin(`${S}yan_guard.webp`, charms(ENH.protectCharm), "ยันต์กันลดระดับ");
    coin(`${S}yan_luck.webp`, charms(ENH.luckCharm), "ยันต์เสริมโชค");
    coin(`${S}scroll_all.webp`, count(REROLL_ALL_ITEM), "ยันต์รีออฟ");      // นับแบบเดียวกับ server (planReroll)
    coin(`${S}scroll_line.webp`, count(REROLL_LINE_ITEM), "ยันต์รีแถว");
    coin(`${S}yan_lock.webp`, count(REROLL_LOCK_ITEM), "ยันต์ล็อครีออฟ");
    coin(`${S}red_stone.webp`, count(RED_STONE), "หินแดง");
    coin(`${S}pluk_stone.webp`, count(PLUK_ITEM), "หินปลุกเสก");
    coin(`${S}pha_yant.webp`, count(YAN_ITEM), "ผ้ายันต์");
    coin(`${S}yan_unelem.webp`, count(UNELEM_ITEM), "ยันต์ถอดธาตุ");
    coin(`${S}yan_uncard.webp`, count(UNCARD_ITEM), "ยันต์ถอดการ์ด");
    head.append(npc, tt, w);
  }

  // ---------- หน้าหลัก: การ์ดงาน ----------
  const upRate = UPGRADE_STEP[Q_ORANGE]?.rate ?? 0;
  const JOBS: { grp: "pow" | "mod"; page: SmithPage; icon: string; name: string; desc: string; tag: string; tagIcon?: string; badge?: boolean }[] = [
    { grp: "pow", page: "enhance", icon: "ico_enh", name: "ตีบวก", desc: "เพิ่มค่าบวกอุปกรณ์ ใช้เหล็กกล้า แก่นเสริมแกร่ง และเบี้ย มียันต์กันลดระดับ และตีออโต้", tag: "วัตถุดิบ + เบี้ย" },
    { grp: "pow", page: "grade", icon: "ico_grade", name: "เลื่อนคุณภาพ", desc: `เลื่อนอุปกรณ์สีส้มขึ้นเป็นสีแดง ใช้หินแดง + ${fmt(UPGRADE_MONEY)} เบี้ย โอกาสสำเร็จ ${upRate}%`, tag: "หินแดง", tagIcon: "red_stone" },
    { grp: "pow", page: "move", icon: "ico_move", name: "ย้ายตีบวก", desc: "ย้ายค่าบวกจากชิ้นเดิมไปชิ้นใหม่ช่องเดียวกัน ใช้ยันต์ตามสีของชิ้นใหม่", tag: "ยันต์ย้ายตีบวก" },
    { grp: "pow", page: "pluk", icon: "ico_pluk", name: "ปลุกเสก", desc: "ปลุกเสกอุปกรณ์ขั้น 1 ถึง 5 ทุกขั้นเพิ่มค่าพื้นฐานทั้งชิ้น พลาดแล้วขั้นไม่ลด", tag: "หินปลุกเสก", tagIcon: "pluk_stone" },
    { grp: "mod", page: "yan", icon: "ico_yan", name: "ลงยันต์", desc: "ลงยันต์ศักดิ์สิทธิ์ลงอาวุธ (57 แบบ) หรือชุด หมวก ผ้าคลุม รองเท้า (ยันต์ป้องกัน 17 แบบ) สุ่มแล้วเลือกคงยันต์เดิมหรือใช้ยันต์ใหม่", tag: "ผ้ายันต์", tagIcon: "pha_yant" },
    { grp: "mod", page: "reroll", icon: "ico_reroll", name: "รีออฟ", desc: "สุ่มออปชั่นใหม่ทั้งชิ้น หรือเลือกรีทีละแถว", tag: "ยันต์รีออฟ · ยันต์รีแถว" },
    { grp: "mod", page: "card", icon: "ico_card", name: "ใส่การ์ด", desc: "ใส่การ์ดมอนลงช่องการ์ดของอุปกรณ์", tag: "การ์ดมอน + เบี้ย" },
    { grp: "mod", page: "uncard", icon: "ico_uncard", name: "ถอดการ์ด", desc: "ถอดการ์ดคืนกระเป๋า อุปกรณ์ไม่เสีย", tag: "ยันต์ถอดการ์ด", tagIcon: "yan_uncard" },
    { grp: "mod", page: "element", icon: "ico_elem", name: "เคลือบธาตุ", desc: "ใช้ม้วนคาถาธาตุทำให้อาวุธเป็นธาตุนั้น", tag: "ม้วนคาถาธาตุ" },
    { grp: "mod", page: "unelem", icon: "ico_elem", name: "ถอดธาตุ", desc: "ล้างธาตุออกจากอาวุธ เลือกได้ว่าจะเก็บม้วนคาถาคืนหรือไม่", tag: "ยันต์ถอดธาตุ", tagIcon: "yan_unelem", badge: true },
  ];
  function renderHome() {
    const g = h("div", "smith-groups smith-scroll");
    const grp = (key: "pow" | "mod", title: string, sub: string, gc: string) => {
      const sec = h("section", "smith-grp"); sec.style.setProperty("--gc", gc);
      const t = h("h3", "", title); t.appendChild(h("small", "", sub)); sec.appendChild(t);
      const tiles = h("div", "smith-tiles");
      for (const j of JOBS.filter((x) => x.grp === key)) {
        const b = btn("smith-tile"); b.style.setProperty("--gc", gc); b.dataset.job = j.page;
        const ic = h("span", `ic${j.badge ? " unel" : ""}`); ic.appendChild(img(`${S}${j.icon}.webp`));   // ถอดธาตุ: ไอคอนเคลือบธาตุจาง + ป้ายลบแดงที่มุม (ไม่มีไอคอนแยกในแพ็ก)
        const em = h("em"); if (j.tagIcon) em.appendChild(img(`${S}${j.tagIcon}.webp`)); em.append(j.tag);
        b.append(ic, h("b", "", j.name), h("span", "d", j.desc), em);
        b.title = j.name;
        const p = j.page; b.onclick = () => go(p);
        tiles.appendChild(b);
      }
      sec.appendChild(tiles); g.appendChild(sec);
    };
    grp("pow", "เพิ่มพลัง", "ทำให้ชิ้นเดิมแรงขึ้น", "#c8932f");
    grp("mod", "ปรับแต่ง", "ออปชั่นพิเศษ การ์ด และธาตุ", "#7a4fb0");
    body.appendChild(g);
  }
  /** เปิดหน้าย่อย: เลือกชิ้นที่เหมาะกับหน้านั้นให้เอง */
  function go(p: SmithPage, card?: string) {
    if (AU.run) stopAuto(p === "home" ? "หยุดเพราะกลับไปเลือกงาน" : "หยุดเพราะเปิดหน้าอื่น");
    if (YA.run && p !== "yan") yStopAuto(p === "home" ? "หยุดเพราะกลับไปเลือกงาน" : "หยุดเพราะเปิดหน้าอื่น");   // สุ่มยันต์ออโต้: ออกจากหน้า = หยุดทันที (เดิมรอรอบถัดไป · กลับมาชิ้นเดิมเร็ว ๆ = สุ่มต่อเอง)
    if (busy()) return;
    page = p; filter = "all"; useLuck = false; useProt = false; selEl = null; confirm = null; note = null; fx = null; locks.clear(); flash = null; ueGone = null;
    const cur = sel();
    if (p === "card") {
      if (card !== undefined) cardPick = cardTotal(card, count) > 0 ? card : null;
      if (cardPick && cardTotal(cardPick, count) < 1) cardPick = null;
      const fits = (i: EnhItem) => hasCardSlot(i.item) && !cardOf(i) && (!cardPick || cardFits(cardPick, i.item));
      if (!(cur && hasCardSlot(cur.item) && (card === undefined || fits(cur)))) selId = items.find((i) => i.slot && fits(i))?.id ?? items.find(fits)?.id ?? items.find((i) => i.slot && hasCardSlot(i.item))?.id ?? items.find((i) => hasCardSlot(i.item))?.id ?? null;
      const now = sel(); if (cardPick && now && !cardFits(cardPick, now.item)) cardPick = null;
    }
    if (p === "uncard" && !(cur && cardOf(cur))) selId = items.find((i) => i.slot && cardOf(i))?.id ?? items.find((i) => cardOf(i))?.id ?? null;
    if (p === "unelem" && !(cur && isWeaponItem(cur.item) && cur.element)) selId = items.find((i) => i.slot && isWeaponItem(i.item) && i.element)?.id ?? items.find((i) => isWeaponItem(i.item) && i.element)?.id ?? null;
    if (p === "reroll" && !(cur && hasOff(cur))) selId = items.find((i) => i.slot && hasOff(i))?.id ?? items.find(hasOff)?.id ?? null;
    if (p === "enhance" && !(cur && canEnhanceItem(cur.item))) selId = items.find((i) => i.slot && canEnhanceItem(i.item))?.id ?? items.find((i) => canEnhanceItem(i.item))?.id ?? null;
    if (p === "grade" && !(cur && upgradeStone(cur.item, cur.q ?? 0))) selId = items.find((i) => i.slot && upgradeStone(i.item, i.q ?? 0))?.id ?? items.find((i) => upgradeStone(i.item, i.q ?? 0))?.id ?? null;
    if (p === "element" && !(cur && isWeaponItem(cur.item))) selId = items.find((i) => i.slot && isWeaponItem(i.item))?.id ?? items.find((i) => isWeaponItem(i.item))?.id ?? null;
    if (p === "pluk" && !(cur && plukable(cur))) selId = items.find((i) => i.slot && plukable(i))?.id ?? items.find(plukable)?.id ?? null;
    if (p === "yan") { if (!(cur && yanable(cur))) selId = items.find((i) => i.slot && isWeaponItem(i.item))?.id ?? items.find((i) => isWeaponItem(i.item))?.id ?? items.find(yanable)?.id ?? null; hooks.send({ t: "yan_state" }); }
    if (p === "move") {
      const f = byId(moveFrom);
      if (!(f && canMoveFrom(f))) { moveFrom = items.find((i) => i.slot && canMoveFrom(i))?.id ?? items.find(canMoveFrom)?.id ?? null; moveTo = null; }
    }
    renderAll();
    body.scrollTop = 0;
  }

  // ---------- ส่วนประกอบหน้าย่อย ----------
  function subFrame(): { en: HTMLElement; left: HTMLElement; stgc: HTMLElement; ctl: HTMLElement; pick: HTMLElement } {
    const sub = h("div", "smith-sub");
    const hd = h("div", "smith-subhd");
    const back = btn("smith-back", "กลับไปเลือกงาน"); back.id = "smith-back"; back.disabled = busy() && !AU.run;   // ตีออโต้: กดกลับได้ (หยุดตีทันที)
    back.onclick = () => {
      const wasAuto = AU.run;
      if (wasAuto) { stopAuto("หยุดเพราะกลับไปเลือกงาน"); toast("หยุดตีออโต้แล้ว"); }
      if (YA.run) { yStopAuto("หยุดเพราะกลับไปเลือกงาน"); toast("หยุดสุ่มออโต้แล้ว"); }   // สุ่มยันต์ออโต้: เดิมไม่หยุด (กลับเข้าหน้าเดิมเร็ว ๆ = สุ่มต่อเอง)
      if (busy() && !wasAuto) return;   // ตีออโต้: คำขอที่ค้างอยู่ได้ผลแล้วขึ้นหน้าผลตามปกติ
      page = "home"; confirm = null; note = null; fx = null; locks.clear(); flash = null; ueGone = null; renderAll();
    };
    hd.appendChild(back);
    const en = h("div", "smith-en"), left = h("div", "smith-left"), stgc = h("div", "smith-stgc"), ctl = h("div", "smith-ctl"), pick = h("div", "smith-pick");
    left.append(stgc, ctl); en.append(left, pick); sub.append(hd, en); body.appendChild(sub);
    return { en, left, stgc, ctl, pick };
  }
  function stage(cls = ""): HTMLElement {
    const s = h("div", `smith-stg${cls ? ` ${cls}` : ""}`);
    if (fx && !reduce()) s.classList.add(fx, "hit");
    if (overlayKind === "forging" && !reduce()) s.classList.add("work");
    s.appendChild(h("div", "fx"));
    return s;
  }
  function piece(s: HTMLElement, it: EnhItem, over?: Partial<EnhItem>) { const p = h("div", "smith-piece"); p.appendChild(slotEl(it, over)); s.appendChild(p); }
  function label(s: HTMLElement, name: string, from: string, to: string | null, color?: string) {
    const l = h("div", "smith-lv"); l.appendChild(h("span", "nm", name));
    if (from) l.appendChild(h("span", "", from));
    if (to !== null) { l.appendChild(h("span", "ar", "❯")); const b = h("b", "", to); if (color) b.style.color = color; l.appendChild(b); }
    s.appendChild(l);
  }
  function emptyStage(s: HTMLElement, text: string) { s.appendChild(h("div", "smith-empty", text)); }
  /** แถบโอกาสสำเร็จ (ui_chance_frame + ไส้ลาวา ui_chance_fill · ตัวเลข % กลางวงกลมซ้าย) · ส่วนที่ยันต์เสริมโชคเพิ่ม = แถบเขียวเรืองต่อท้าย */
  function gauge(base: number, rate: number, label = ""): HTMLElement {
    const g = h("div", "smith-ch"), tr = h("div", "tr"), f = h("i", "f");
    f.style.width = `${Math.max(0, Math.min(100, base))}%`; tr.appendChild(f);
    if (rate > base) { const gl = h("i", "smith-gl"); gl.style.left = `${base}%`; gl.style.width = `${Math.min(100, rate) - base}%`; tr.appendChild(gl); }
    g.append(tr, h("b", "pct", `${rate}%`));
    if (label) g.appendChild(h("span", "lab", label));
    g.setAttribute("role", "img"); g.setAttribute("aria-label", `โอกาสสำเร็จ ${rate}%`); g.title = `โอกาสสำเร็จ ${rate}%`;
    return g;
  }
  /** ป้ายวัตถุดิบ/ค่าใช้จ่าย (ui_cost_plate · ไอคอนกลางช่องกลมซ้าย · ของไม่พอ = ตัวเลขแดง) */
  function req(rows: { icon?: string; name: string; val: string; short: boolean; tag?: string }[]): HTMLElement {
    const r = h("div", `smith-req n${rows.length}`); r.style.setProperty("--n", String(rows.length));
    for (const x of rows) {
      const d = h("div", "smith-cost"); if (x.icon) d.appendChild(img(x.icon, "ic")); else d.classList.add("noic");
      const k = h("span", "k"); k.appendChild(h("span", "t", x.name)); if (x.tag) k.appendChild(h("span", "tmp", x.tag));
      d.append(k, h("b", x.short ? "no" : "", x.val)); d.title = `${x.name} ${x.val}${x.short ? " (ไม่พอ)" : ""}`; r.appendChild(d);
    }
    return r;
  }
  function goButton(text: string, hint: string, disabled: boolean, fn: () => void, cls = ""): HTMLButtonElement {
    const b = btn(`smith-big${cls ? ` ${cls}` : ""}`); b.id = "en-go"; b.append(text); if (hint) b.appendChild(h("small", "", hint));
    b.disabled = disabled; b.onclick = fn; goBtn = b; return b;
  }
  function errLine(into: HTMLElement) {
    const t = flow.phase === "error" && flow.error ? ERROR_TEXT[flow.error] : note?.text;
    if (!t) return;
    const e = h("p", "smith-err", t); e.setAttribute("role", "alert"); into.appendChild(e);
  }
  /** ความสูงแถว = ความกว้างช่องจริง (--cell): Chrome ไม่นับ aspect-ratio ตอนคิดแถวของตารางที่เลื่อนได้ แถวหดเหลือ 44px ช่องทับกัน (ผู้ใช้แจ้ง 2026-11-01) */
  function fitRows(g: HTMLElement, ratio = 1) {
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => {
      if (!g.isConnected) { ro.disconnect(); return; }
      const cs = getComputedStyle(g), cols = cs.gridTemplateColumns.split(" ").filter(Boolean).length || 1;
      const w = (g.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - (cols - 1) * parseFloat(cs.columnGap || "0")) / cols;
      const cur = parseFloat(g.style.getPropertyValue("--cell")) || 0, v = w * ratio;
      if (w > 0 && Math.abs(v - cur) >= 1) g.style.setProperty("--cell", `${v.toFixed(2)}px`);   // ต่างไม่ถึง 1px ไม่ตั้ง (กันวนซูมเข้าออก · ผู้ใช้แจ้ง 2026-11-01)
    });
    ro.observe(g);
  }
  /** ตารางอุปกรณ์ขวา: แท็บกรอง (หรือป้ายหัวข้อเดียว) + ช่องอุปกรณ์ */
  function grid(pick: HTMLElement, list: EnhItem[], o: { title?: string; tabs?: boolean; picked: (it: EnhItem) => boolean; dim?: (it: EnhItem) => boolean; deny?: (it: EnhItem) => string | null; onPick: (it: EnhItem) => void; empty: string; key: string; two?: boolean; elDot?: boolean; attr?: string; cardMark?: boolean }) {
    const bar = h("div", "smith-ptabs");
    if (o.tabs) {
      for (const [f, t] of [["all", "ทั้งหมด"], ["w", "อาวุธ"], ["a", "เกราะ"], ["o", "อื่นๆ"]] as [Filter, string][]) {
        const b = btn("", t); b.dataset.f = f; b.setAttribute("aria-pressed", String(filter === f));
        b.onclick = () => { filter = f; renderAll(); }; bar.appendChild(b);
      }
    } else bar.appendChild(h("span", "", o.title ?? ""));
    const gEl = h("div", `smith-grid ${o.two ? "two" : "fill"}`); gEl.dataset.key = o.key; gEl.setAttribute("role", "list"); gEl.setAttribute("data-nodrag", "");
    fitRows(gEl);
    const shown = o.tabs ? list.filter((i) => { const t = tableOfItem(i.item); return filter === "all" || (filter === "w" ? t === "weapon" : filter === "a" ? t === "armor" : t !== "weapon" && t !== "armor"); }) : list;
    for (const it of shown) {
      const b = btn(`smith-it${o.dim?.(it) ? " off" : ""}`); b.dataset.id = it.id; if (o.attr) b.setAttribute(o.attr, it.id);
      b.setAttribute("aria-pressed", String(o.picked(it)));
      const lab = `${itemLabel(nameOf(it.item), it.enhance, it.element)} · ${qColor(it.q ?? 0)}${it.slot ? " (ใส่อยู่)" : ""}`;
      b.setAttribute("aria-label", lab); b.title = lab;
      b.appendChild(slotEl(it, o.elDot ? { element: null } : undefined));
      if (it.slot) b.appendChild(h("span", "w", "ใส่อยู่"));
      if (it.roll?.p) b.appendChild(h("span", "smith-pkd", `✦${it.roll.p}`));   // ปลุกเสกแล้ว: ป้าย ✦N มุมขวาบน
      if (o.elDot && it.element) b.appendChild(img(`${S}scroll_el_${it.element}.webp`, "eldot"));
      if (o.cardMark) { const c = cardOf(it), sk = h("span", `sk${c ? " f" : ""}`); sk.title = c ? `ใส่${cardDefOf(c)?.name ?? "การ์ด"}แล้ว` : "ช่องการ์ดว่าง"; b.appendChild(sk); b.setAttribute("aria-label", `${lab} · ${c ? "ใส่การ์ดแล้ว" : "ช่องการ์ดว่าง"}`); }
      b.onclick = () => {
        if (AU.run) { toast("หยุดตีออโต้ก่อนเปลี่ยนอุปกรณ์"); return; }
        if (busy()) return;
        const d = o.deny?.(it); if (d) { toast(d); return; }
        o.onPick(it);
      };
      gEl.appendChild(b);
    }
    if (!shown.length) gEl.appendChild(h("p", "smith-hint", o.empty));
    pick.append(bar, gEl);
    return gEl;
  }

  // ---------- หน้าตีบวก ----------
  function renderEnhance() {
    const { stgc, ctl, pick } = subFrame();
    const it = sel();
    const s = stage(); stgc.appendChild(s);
    grid(pick, items, { tabs: true, key: "enh", picked: (x) => x.id === selId, dim: (x) => !canEnhanceItem(x.item), onPick: (x) => { if (selId !== x.id) { AU.to = 0; AU.n = 0; AU.msg = ""; AU.on = false; } selId = x.id; useLuck = false; useProt = false; renderAll(); }, empty: "ยังไม่มีอุปกรณ์ที่ตรงกับตัวกรอง" });
    if (!it) { emptyStage(s, "เลือกอุปกรณ์จากตารางด้านขวา"); ctl.appendChild(goButton("ตีบวก", "เลือกอุปกรณ์ก่อน", true, start)); return; }
    const q = quote(it, have(), { luck: useLuck, protect: useProt });
    const nm = nameOf(it.item);
    const shownTo = flow.phase === "showing" && flow.result && flow.result.t === "enhance_result" && flow.result.inst === it.id ? flow.result.to : null;
    piece(s, it, shownTo !== null ? { enhance: shownTo } : undefined);
    if (!q.canEnhance) { label(s, nm, `+${it.enhance}`, null); ctl.appendChild(h("p", "smith-note", "ชิ้นนี้ตีบวกไม่ได้")); ctl.appendChild(goButton("ตีบวก", "ตีบวกไม่ได้", true, start)); return; }
    if (q.maxed) label(s, nm, `+${q.k}`, "(สูงสุด)");
    else label(s, nm, `+${q.k}`, `+${q.to}`);
    s.appendChild(h("span", "badge", q.tier));
    const kk = Math.min(q.k, ENHANCE_MAX - 1), base = q.maxed ? 0 : Math.min(100, ENH.rate[kk]);
    ctl.appendChild(gauge(base, q.maxed ? 0 : q.rate, q.maxed ? "ถึงเพดานแล้ว" : q.drop > 0 ? `พลาดลด 1 ระดับ ${q.drop}%` : ""));
    ctl.appendChild(req([
      ...q.mats.map((m) => ({ icon: iconOf(m.item), name: clean(nameOf(m.item)), val: `${fmt(m.have)} / ${m.count}`, short: m.have < m.count, tag: ITEMS[m.item]?.temp ? "ชั่วคราว" : undefined })),
      { icon: `${S}icon_bia.webp`, name: "เบี้ย", val: fmt(q.cost), short: q.moneyHave < q.cost },
    ]));
    // ตีออโต้: ยันต์ติ๊กล่วงหน้าได้ถ้าช่วงที่จะตีไปถึงมีโอกาสลดระดับ (ใช้จริงเฉพาะตอนถึงช่วงนั้น · server ไม่หักถ้าไม่จำเป็น)
    const cap = enhanceCapOf(enhanceQOf(it.item, it.roll?.q ?? it.q ?? 0));
    if (!AU.run) AU.to = Math.max(it.enhance + 1, Math.min(cap, AU.to > it.enhance ? AU.to : Math.max(10, it.enhance + 1)));
    const autoRisk = AU.on && !q.maxed && failDrops(Math.max(it.enhance, AU.to - 1));
    const tal = h("div", "smith-tal");
    const charm = (cls: "p" | "l", icon: string, title: string, sub: string, usable: boolean, n: number, on: boolean, set: (v: boolean) => void) => {
      const ok = usable && n > 0, lab = h("label", `${cls}${on && ok ? " on" : ""}${ok ? "" : " dis"}`);
      const cb = h("input") as HTMLInputElement; cb.type = "checkbox"; cb.checked = on && ok; cb.disabled = !ok || locked();
      cb.onchange = () => { set(cb.checked); renderAll(); };
      const t = h("span"); t.append(h("span", "t1", `${title} `), `(${n})`); t.appendChild(h("small", "", sub)); lab.title = `${title} มี ${n} · ${sub}`;
      lab.append(cb, img(icon), t); return lab;
    };
    tal.append(
      charm("p", `${S}yan_guard.webp`, "ยันต์กันลดระดับ", q.protect.usable ? "พลาดแล้วไม่ลดบวก" : autoRisk ? "ใช้เมื่อถึงช่วงลดระดับ" : "ไม่จำเป็นในช่วงนี้", q.protect.usable || autoRisk, q.protect.have, useProt, (v) => { useProt = v; }),
      charm("l", `${S}yan_luck.webp`, "ยันต์เสริมโชค", q.luck.usable ? `โอกาสสำเร็จ +${ENH.luckBonus}%` : "อัตราเต็มอยู่แล้ว", q.luck.usable || (AU.on && !q.maxed), q.luck.have, useLuck, (v) => { useLuck = v; }),
    );
    ctl.appendChild(tal);
    if (!q.maxed) {
      const rule = q.drop > 0 ? `พลาดแล้วลด 1 ระดับ ${q.drop}%` : q.keep > 0 ? `พลาดแล้วค่าบวกคงเดิม${q.protect.on ? " (ยันต์กันไว้)" : ""}` : "สำเร็จแน่นอน";
      const st = q.noChange ? "" : q.stats.filter((x) => x.changed).map((x) => `${x.label} ${x.before} ❯ ${x.after}`).join(" · ");
      ctl.appendChild(h("p", "smith-odds", st ? `${rule} · ${st}` : rule));
    }
    ctl.appendChild(autoBox(it, q.maxed, cap));
    errLine(ctl);
    if (AU.run) { ctl.appendChild(goButton("หยุดตีออโต้", `ตีไปจนถึง +${AU.to}`, false, () => { stopAuto("หยุดเอง"); toast("หยุดตีออโต้แล้ว"); renderAll(); }, "stop")); return; }
    const hint = flow.phase === "pending" ? "กำลังตีบวก…" : q.blocked ? (BLOCK_HINT[q.blocked] ?? "") : "";
    ctl.appendChild(goButton(AU.on ? `ตีออโต้ถึง +${AU.to}` : "ตีบวก", hint, busy() || q.blocked !== null, AU.on ? autoStart : start));
  }
  /** กล่องตีออโต้ (เหนือปุ่มตีบวก): ติ๊ก + เป้าหมาย +N (−/+) + หยุดเมื่อยันต์กันลดระดับหมด + สรุปสด */
  function autoBox(it: EnhItem, maxed: boolean, cap: number): HTMLElement {
    const box = h("div", `smith-auto${AU.on ? " on" : ""}${AU.run ? " run" : ""}`);
    const ac = h("label", "ac"), cb = h("input") as HTMLInputElement; cb.type = "checkbox"; cb.id = "smith-aon"; cb.checked = AU.on; cb.disabled = maxed || locked();
    cb.onchange = () => { AU.on = cb.checked; AU.n = 0; AU.msg = ""; AU.to = 0; renderAll(); };   // เป้าหมายกลับเป็นค่าเริ่ม (+10 หรือเพดาน)
    ac.append(cb, h("b", "", "ตีออโต้"));
    const ato = h("div", "ato"); ato.appendChild(h("span", "", "ตีไปจนถึง"));
    const minus = btn("ab", "−"), plus = btn("ab", "+"); minus.id = "smith-am"; plus.id = "smith-ap";
    minus.setAttribute("aria-label", "ลดเป้าหมาย"); plus.setAttribute("aria-label", "เพิ่มเป้าหมาย");
    minus.disabled = !AU.on || locked() || AU.to <= it.enhance + 1; plus.disabled = !AU.on || locked() || AU.to >= cap;
    minus.onclick = () => { if (AU.to > it.enhance + 1) { AU.to--; renderAll(); } };
    plus.onclick = () => { if (AU.to < cap) { AU.to++; renderAll(); } };
    const tv = h("b", "tv", `+${AU.to}`); tv.title = `เป้าหมาย +${AU.to} (สูงสุด +${cap})`;
    ato.append(minus, tv, plus);
    box.append(ac, ato);
    if (AU.on) {
      const as = h("label", "as"), sg = h("input") as HTMLInputElement; sg.type = "checkbox"; sg.id = "smith-asg"; sg.checked = AU.stopG; sg.disabled = locked();
      sg.onchange = () => { AU.stopG = sg.checked; auSave("stopG", sg.checked); };
      as.append(sg, "หยุดเมื่อยันต์กันลดระดับหมด"); box.appendChild(as);
      const ad = h("label", "as"), sd = h("input") as HTMLInputElement; sd.type = "checkbox"; sd.id = "smith-asd"; sd.checked = AU.stopD; sd.disabled = locked();
      sd.onchange = () => { AU.stopD = sd.checked; auSave("stopD", sd.checked); };
      ad.append(sd, "หยุดเมื่อระดับลดลง"); box.appendChild(ad);
    }
    if (AU.n || AU.msg) {
      const lg = h("div", "alog"); lg.setAttribute("role", "status");
      if (AU.run) lg.appendChild(h("i", "spin"));
      lg.append("ตีไป ", h("b", "", String(AU.n)), " ครั้ง · สำเร็จ ", h("b", "g", String(AU.ok)), " · พลาด ", h("b", "r", String(AU.bad)), " · ใช้เบี้ย ", h("b", "", fmt(AU.bia)));
      if (AU.msg) lg.appendChild(h("em", "", AU.msg));
      box.appendChild(lg);
    }
    return box;
  }
  // ---------- หน้าเลื่อนคุณภาพ (ส้ม → แดง · แพ็ก v2: ตอนนี้ ❯❯ ถ้าสำเร็จ + แถบโอกาส + หน้ายืนยัน · ข้อความ forge_up / forge_result เดิม) ----------
  const isRed = (i: EnhItem) => (i.q ?? 0) === Q_RED && !!ITEMS[i.item] && !!slotsFor(i.item).length;
  function renderGrade() {
    const { stgc, ctl, pick } = subFrame();
    const list = items.filter((i) => upgradeStone(i.item, i.q ?? 0) !== null || isRed(i)).sort((a, b) => Number(isRed(a)) - Number(isRed(b)));   // ส้มก่อน แดงจาง
    const it = sel(), up = it ? upgradeStone(it.item, it.q ?? 0) : null;
    const s = stage("mv gr"); stgc.classList.add("mv"); stgc.appendChild(s);
    if (fPending && !reduce()) s.classList.add("go");
    grid(pick, list, { title: "อุปกรณ์สีส้ม", key: "grade", picked: (x) => x.id === selId, dim: isRed, deny: (x) => (isRed(x) ? `${nameOf(x.item)} เป็นสีแดงแล้ว` : null), onPick: (x) => { selId = x.id; note = null; renderAll(); }, empty: "ยังไม่มีอุปกรณ์สีส้มที่เลื่อนคุณภาพได้" });
    const row = h("div", "smith-mvrow");
    const card = (x: EnhItem | null, lab: string, q: number, ghost: string) => {
      const c = h("div", "smith-mvc"); c.appendChild(h("small", "", lab));
      if (x) { const sl = h("div", "sl"); sl.appendChild(slotEl(x, { q })); c.append(sl, h("b", "", nameOf(x.item))); const pp = h("span", "smith-pp", `${qColor(q)}${x.enhance ? ` +${x.enhance}` : ""}`); pp.style.color = qGlow(q); c.appendChild(pp); }
      else c.append(h("div", "ghost", "?"), h("b", "", ghost));
      return c;
    };
    const arw = h("div", "smith-arw", "❯❯"); arw.setAttribute("aria-hidden", "true");
    const red = it && isRed(it);
    row.append(card(it && (up || red) ? it : null, "ตอนนี้", it?.q ?? Q_ORANGE, "เลือกของสีส้มทางขวา"), arw, card(it && (up || red) ? it : null, red ? "เป็นสีแดงแล้ว" : "ถ้าสำเร็จ", Q_RED, "สีแดง"));
    s.appendChild(row);
    s.appendChild(img(`${S}red_stone.webp`, "rsfly"));
    const rate = up?.rate ?? upRate;
    const gg = gauge(rate, rate, `สำเร็จ ${rate}% · ไม่สำเร็จ ${100 - rate}%`); if (fPending && !reduce()) gg.classList.add("go"); ctl.appendChild(gg);
    const useId = up ? pickUpgradeStone(up, count) ?? up.id : RED_STONE, haveStone = count(useId), money = self?.money ?? 0, moneyOk = money >= UPGRADE_MONEY;
    ctl.appendChild(req([
      { icon: iconOf(useId), name: clean(nameOf(useId)), val: `${fmt(haveStone)} / 1`, short: haveStone < 1 },
      { icon: `${S}icon_bia.webp`, name: "เบี้ย", val: fmt(UPGRADE_MONEY), short: !moneyOk },
    ]));
    ctl.appendChild(h("p", "smith-odds", "สำเร็จ: เป็นสีแดง ค่าบวก ออปชั่น การ์ด และธาตุอยู่ครบ · ไม่สำเร็จ: เสียหินแดงกับเบี้ย อุปกรณ์ไม่แตก ไม่ลดค่าบวก ยังเป็นสีส้ม"));
    errLine(ctl);
    const hint = fPending ? "กำลังเลื่อนคุณภาพ…" : !it ? "เลือกอุปกรณ์สีส้มก่อน" : !up ? "เลื่อนได้เฉพาะสีส้ม" : haveStone < 1 ? `${clean(nameOf(useId))}ไม่พอ` : !moneyOk ? "เบี้ยไม่พอ" : `${clean(nameOf(useId))} ×1 + ${fmt(UPGRADE_MONEY)} เบี้ย`;
    ctl.appendChild(goButton("เลื่อนเป็นสีแดง", hint, busy() || !it || !up || haveStone < 1 || !moneyOk, () => { if (!busy() && canGrade()) { confirm = "grade"; renderAll(); } }));
    if (GLOG.n) { const gl = h("p", "smith-glog"); gl.append(`ลองไปแล้ว ${GLOG.n} ครั้ง · `, h("b", "ok", `สำเร็จ ${GLOG.ok}`), " · ", h("b", "no", `ไม่สำเร็จ ${GLOG.n - GLOG.ok}`)); ctl.appendChild(gl); }
  }
  const canGrade = () => { const it = sel(), up = it ? upgradeStone(it.item, it.q ?? 0) : null; return !!it && !!up && count(pickUpgradeStone(up, count) ?? up.id) >= 1 && (self?.money ?? 0) >= UPGRADE_MONEY; };

  // ---------- หน้าปลุกเสก (shared/plukConfig.ts · แพ็ก blacksmith ชุดใหม่ 2026-11-09) ----------
  /** กลางช่องดาว 5 ช่องบนราง star_rail (% ของความกว้าง · ตามแพ็ก) */
  const PK_STAR_X = [22.79, 36.35, 49.92, 63.54, 77.05];
  const plukable = (i: EnhItem) => plukableItem(i.item, EQUIP[i.item]?.slot);   // อาวุธ + ชุด หมวก ผ้าคลุม รองเท้า + เครื่องประดับ (2026-11-12)
  function renderPluk() {
    const { stgc, ctl, pick } = subFrame();
    const list = items.filter(plukable), cur = sel(), it = cur && plukable(cur) ? cur : null;
    const lv = it?.roll?.p ?? 0, fails = it?.roll?.pl ?? 0, max = lv >= PLUK_MAX;
    const s = stage("pkx"); stgc.appendChild(s);
    if (kPending && !reduce()) s.classList.add("work");
    if (it) { piece(s, it); label(s, `${nameOf(it.item)} ปลุกเสก`, String(lv), max ? "สูงสุด" : String(lv + 1)); } else emptyStage(s, "เลือกอาวุธ ชุด หรือเครื่องประดับทางขวา");
    if (kFail && !reduce()) s.appendChild(img(`${S}fx_fail_smoke.webp`, "smith-pkfail"));
    grid(pick, list, { title: "อาวุธ ชุด และเครื่องประดับ", key: "pluk", picked: (x) => x.id === selId, onPick: (x) => { selId = x.id; note = null; kFail = false; renderAll(); }, empty: "ไม่มีอาวุธ ชุด หรือเครื่องประดับในกระเป๋า" });
    const stars = h("div", `smith-pkrail${max ? " max" : ""}`); stars.setAttribute("aria-label", `ปลุกเสกขั้น ${lv} จาก ${PLUK_MAX}`);
    for (let i = 0; i < PLUK_MAX; i++) { const st = h("i", i < lv ? "on" : i === lv && !max ? "nx" : ""); st.style.left = `${PK_STAR_X[i]}%`; stars.appendChild(st); }
    ctl.appendChild(stars);
    const bon = h("div", "smith-pkbonus"), bs = h("span"); bs.append("ค่าพื้นฐานทั้งชิ้น ", h("b", "", `+${plukPct(lv)}%`));
    if (!max) bs.append(" ❯ ", h("b", "", `+${plukPct(lv + 1)}%`));
    bon.appendChild(bs); ctl.appendChild(bon);
    const base = it && !max ? PLUK_LEVELS[lv].rate : 0, rate = it && !max ? plukRate(lv, fails) : 0;
    ctl.appendChild(gauge(base, rate, max ? "ปลุกเสกเต็มขั้นแล้ว" : fails ? `สะสมโชค +${fails * PLUK_LUCK_PER_FAIL}%` : ""));
    const stones = count(PLUK_ITEM), cost = plukCost(lv), money = self?.money ?? 0;
    const pr = h("div", "smith-pkreq");
    const mat = (icon: string, name: string, val: string, no: boolean) => { const d = h("div", "smith-pkm"); d.append(img(icon), h("span", "", name), h("b", no ? "no" : "", val)); d.title = `${name} ${val}`; pr.appendChild(d); };
    mat(`${S}pluk_stone.webp`, "หินปลุกเสก", `${fmt(stones)} / 1`, stones < 1);
    mat(`${S}icon_bia.webp`, "เบี้ย", max ? "-" : fmt(cost), !max && money < cost);
    ctl.appendChild(pr);
    const red = count(RED_STONE), cmax = plukCraftMax(red, money), qn = kQty === 0 ? cmax : cmax >= kQty ? kQty : 0, shown = Math.max(1, qn || (kQty || 1));
    const cr = h("div", "smith-pkcraft"); cr.appendChild(h("div", "smith-pkct", "หลอมหินปลุกเสก"));
    const ln = h("span"); ln.append(img(`${S}red_stone.webp`), ` หินแดง ×${PLUK_CRAFT.red * shown} ❯ `, img(`${S}pluk_stone.webp`), ` หินปลุกเสก ×${shown} `, h("small", "", `(มีหินแดง ${fmt(red)})`));
    cr.appendChild(ln);
    const qq = h("div", "smith-pkq");
    for (const [v, t] of [[1, "×1"], [10, "×10"], [0, "สูงสุด"]] as [1 | 10 | 0, string][]) { const b = btn(kQty === v ? "on" : "", t); b.onclick = () => { if (busy()) return; kQty = v; renderAll(); }; qq.appendChild(b); }
    cr.appendChild(qq);
    const cb = btn("smith-pkbtn"); cb.append(img(`${S}btn_craft_pluk.webp`), h("b", "", "หลอมหิน")); cb.setAttribute("aria-label", `หลอมหินปลุกเสก ${shown} ก้อน`);
    cb.disabled = busy() || qn < 1; cb.onclick = () => { if (!busy() && qn >= 1) { kCraftN = qn; confirm = "plukCraft"; renderAll(); } };
    cr.appendChild(cb);
    cr.appendChild(h("small", "smith-pkfee", `ค่าหลอม ${fmt(PLUK_CRAFT.money)} เบี้ยต่อก้อน · โอกาส ${PLUK_CRAFT.bonusPct}% ได้พรศักดิ์สิทธิ์ รับเพิ่มอีก 1 ก้อน`));
    ctl.appendChild(cr);
    ctl.appendChild(h("p", "smith-odds", `พลาดแล้วขั้นไม่ลด ของไม่แตก เสียหินปลุกเสกและเบี้ย · พลาดแต่ละครั้งโอกาสครั้งถัดไป +${PLUK_LUCK_PER_FAIL}%`));
    errLine(ctl);
    const hint = kPending ? "กำลังปลุกเสก…" : kcPending ? "กำลังหลอมหิน…" : !it ? "เลือกอุปกรณ์ก่อน" : max ? "ปลุกเสกเต็มขั้นแล้ว" : stones < 1 ? "หินปลุกเสกไม่พอ หลอมจากหินแดงด้านบน" : money < cost ? "เบี้ยไม่พอ" : "";
    ctl.appendChild(goButton("ปลุกเสก", hint, busy() || !it || max || stones < 1 || money < cost, () => { if (!busy()) { confirm = "pluk"; renderAll(); } }));
  }
  function startPluk() {
    const it = sel(); confirm = null;
    if (!it || busy() || (it.roll?.p ?? 0) >= PLUK_MAX) { renderAll(); return; }
    const reqId = reqIdOf();
    kPending = { reqId, inst: it.id, from: it.roll?.p ?? 0 }; note = null; kFail = false;
    hooks.send({ t: "pluk_up", reqId, inst: it.id }); renderAll();
    clearTimeout(kTimer);
    kTimer = window.setTimeout(() => { if (kPending && kPending.reqId === reqId) { kPending = null; note = { tone: "err", text: "ไม่ได้รับคำตอบ ตรวจกระเป๋าแล้วลองใหม่" }; renderAll(); hooks.onGiveUp?.(); } }, 8000);
  }
  function startPlukCraft() {
    const n = kCraftN; confirm = null;
    if (busy() || n < 1) { renderAll(); return; }
    const reqId = reqIdOf();
    kcPending = { reqId, n }; note = null;
    hooks.send({ t: "pluk_craft", reqId, n }); renderAll();
    clearTimeout(kTimer);
    kTimer = window.setTimeout(() => { if (kcPending && kcPending.reqId === reqId) { kcPending = null; note = { tone: "err", text: "ไม่ได้รับคำตอบ ตรวจกระเป๋าแล้วลองใหม่" }; renderAll(); hooks.onGiveUp?.(); } }, 8000);
  }
  /** หน้าหลอมหิน (~2.3 วิ) และหน้าปลุกเสกสำเร็จ (~2.6 วิ): แตะเพื่อข้าม · ลดการเคลื่อนไหว = ไปหน้าผลเลย · จัดกลางส่วนที่มองเห็นของหน้าต่าง */
  const PKSP = Array.from({ length: 8 }, (_, i) => `${S}fx_spark_${i + 1}.webp`);
  function pkCenter(d: HTMLElement) {
    const r = d.getBoundingClientRect(), st = d.querySelector<HTMLElement>(".smith-pkfx-stage"); if (!st) return;
    const vt = Math.max(r.top, 0), vb = Math.min(r.bottom, innerHeight), sh = st.offsetHeight;
    d.style.placeItems = "start center"; st.style.marginTop = `${Math.max(8, Math.min(r.height - sh - 30, (vt + vb) / 2 - r.top - sh / 2))}px`;
  }
  function pkOverlay(d: HTMLElement, ms: number, onOk: () => void) {
    root.appendChild(d); pkCenter(d);
    const fin = () => d.classList.add("done");
    const t = reduce() ? 0 : window.setTimeout(fin, ms);
    if (reduce()) fin();
    d.addEventListener("click", (e) => {
      if (!d.classList.contains("done")) { clearTimeout(t); fin(); return; }
      if ((e.target as HTMLElement).closest(".smith-pkfx-ok")) { d.remove(); onOk(); }
    });
  }
  function craftFx(got: number, bonus: number) {
    const d = h("div", `smith-pkfx${bonus ? " lucky" : ""}`); d.setAttribute("role", "dialog"); d.setAttribute("aria-label", "หลอมหินปลุกเสกสำเร็จ");
    d.innerHTML = `<div class="smith-pkfx-bg"></div><div class="smith-pkfx-stage"><div class="smith-pkfx-yan"></div><div class="smith-pkfx-ring">${Array.from({ length: 10 }, (_, i) => `<img class="smith-pkfx-st" src="${S}red_stone.webp" alt="" style="--a:${i * 36}deg;--d:${(i * 0.07).toFixed(2)}s">`).join("")}</div>`
      + `<div class="smith-pkfx-core"></div><div class="smith-pkfx-flash"></div><div class="smith-pkfx-out"><div class="smith-pkfx-rays"></div><img class="smith-pkfx-gem" src="${S}pluk_stone.webp" alt="">`
      + `${Array.from({ length: 14 }, (_, i) => `<i class="smith-pkfx-sp" style="--a:${(i * 25.7).toFixed(1)}deg;--d:${((i % 5) * 0.12).toFixed(2)}s;--img:url(${PKSP[i % 8]})"></i>`).join("")}</div>`
      + `<div class="smith-pkfx-txt"><div class="smith-pkfx-cap">หลอมสำเร็จ</div><div class="smith-pkfx-got">ได้รับ หินปลุกเสก <b>×${got}</b></div>${bonus ? `<div class="smith-pkfx-luck">พรศักดิ์สิทธิ์! ได้เพิ่ม +${bonus}</div>` : ""}<button type="button" class="smith-pkfx-ok">รับของ</button></div><div class="smith-pkfx-skip">แตะเพื่อข้าม</div></div>`;
    pkOverlay(d, 2300, () => { renderAll(); toast(`ได้หินปลุกเสก ${got} ก้อน`); });
  }
  function winFx(it: EnhItem | null, lv: number, fromPct: number, toPct: number) {
    const d = h("div", "smith-pkfx smith-pkw"); d.setAttribute("role", "dialog"); d.setAttribute("aria-label", "ปลุกเสกสำเร็จ");
    const yan = Array.from({ length: 8 }, (_, i) => `<img src="${S}fx_yan_${i + 1}.webp" alt="" style="--a:${i * 45}deg">`).join("");
    const leaves = Array.from({ length: 16 }, (_, i) => `<img class="smith-pkw-leaf" src="${S}fx_leaf_${(i % 8) + 1}.webp" alt="" style="--x:${(i * 37) % 100}%;--d:${((i * 0.23) % 1.6).toFixed(2)}s;--r:${(i % 2 ? 1 : -1) * (200 + i * 30)}deg;--s:${(0.7 + (i % 3) * 0.25).toFixed(2)}">`).join("");
    const sp = Array.from({ length: 16 }, (_, i) => `<i class="smith-pkfx-sp smith-pkw-sp" style="--a:${i * 22.5}deg;--d:${((i % 4) * 0.1).toFixed(1)}s;--img:url(${PKSP[i % 8]})"></i>`).join("");
    const stars = Array.from({ length: PLUK_MAX }, (_, i) => `<i style="left:${PK_STAR_X[i]}%" class="${i + 1 < lv ? "on" : i + 1 === lv ? "new" : ""}"></i>`).join("");
    d.innerHTML = `<div class="smith-pkfx-bg"></div><div class="smith-pkfx-stage"><div class="smith-pkfx-yan"></div><div class="smith-pkw-yr">${yan}</div><div class="smith-pkw-thread"><img src="${S}fx_thread.webp" alt=""></div><div class="smith-pkw-beam"></div>`
      + `<div class="smith-pkw-item"><div class="smith-pkw-halo"></div></div><img class="smith-pkw-stone" src="${S}pluk_stone.webp" alt=""><div class="smith-pkfx-flash"></div><div class="smith-pkw-rays"></div>${sp}${leaves}<div class="smith-pkw-stars${lv >= PLUK_MAX ? " max" : ""}">${stars}</div>`
      + `<div class="smith-pkfx-txt"><div class="smith-pkfx-cap">ปลุกเสกสำเร็จ</div><div class="smith-pkfx-got"></div><div class="smith-pkw-bon">ค่าพื้นฐานทั้งชิ้น <s>+${fromPct}%</s> ❯ <b>+${toPct}%</b></div>${lv >= PLUK_MAX ? `<div class="smith-pkfx-luck">ปลุกเสกเต็มขั้น!</div>` : ""}<button type="button" class="smith-pkfx-ok">รับพร</button></div><div class="smith-pkfx-skip">แตะเพื่อข้าม</div></div>`;
    const holder = d.querySelector<HTMLElement>(".smith-pkw-item");
    if (holder && it) { const sl = slotEl(it); sl.classList.add("ism"); holder.appendChild(sl); }
    const got = d.querySelector<HTMLElement>(".smith-pkfx-got"); if (got) got.textContent = `${it ? nameOf(it.item) : "อุปกรณ์"} ปลุกเสก ${lv}`;
    pkOverlay(d, 2600, () => { renderAll(); });
  }

  // ---------- หน้าลงยันต์ (shared/yantraConfig.ts · แพ็ก blacksmith_pack 2 · yanPanel) ----------
  const YS = `${S}yan/`;
  const yIcon = (d: YanDef, cls = "") => { const s = h("span", `smith-yico${cls ? ` ${cls}` : ""}`); s.dataset.t = d.t; s.appendChild(img(`${YS}yan_${d.id}.webp`)); return s; };
  /** การ์ดยันต์แนวนอน (yc3): ป้ายหัว · ไอคอนในช่อง slot_<ระดับ> · ชื่อ + ป้ายระดับ/หมวด · ผล · หลอดค่า */
  function yanCard(y: YanRoll | null, head: string, kind: "cur" | "old" | "new") {
    const d = y ? YAN_BY_ID.get(y.i) ?? null : null;
    const c = h("div", `smith-yc3 t-${d?.t ?? "n"}${kind === "new" ? " new" : ""}`);
    c.appendChild(h("div", `smith-yhd${kind === "new" ? " new" : ""}`, head));
    const body = h("div", "smith-ybody");
    if (!d || !y) {
      const g = h("span", "smith-yico big ghost", "?"); g.dataset.t = "n";
      const t = h("div", "smith-ytxt"); t.append(h("b", "", "ยังไม่มียันต์"), h("p", "", "กดลงยันต์เพื่อสุ่ม"));
      body.append(g, t); c.appendChild(body); return c;
    }
    const f = yanQuality(d, y.v), t = h("div", "smith-ytxt"), nm = h("div", "smith-ynm");
    nm.append(h("b", "", d.name), h("i", `smith-tg t-${d.t}`, YAN_TIER[d.t].name), h("i", "smith-tg cat", YAN_CAT[d.c]));
    const vr = h("div", "smith-yvr"), gg = h("div", `smith-ygauge${f >= 0.999 ? " max" : ""}`), gi = h("i");
    gi.style.setProperty("--w", `${Math.max(6, f * 100)}%`); gg.appendChild(gi);
    const sp = h("span"); sp.append(`${y.v} `, h("small", "", `(${d.a}~${d.b})`), " ", h("b", "", yanQualityName(d, y.v)));
    vr.append(gg, sp);
    t.append(nm, h("p", "", yanText(d, y.v)), vr);
    body.append(yIcon(d, "big"), t); c.appendChild(body);
    return c;
  }
  function yanTable(cur: YanRoll | null, kind: YanKind): HTMLElement {
    const pool = YAN_POOL[kind];
    const wrap = h("div", "smith-ytw");
    const fl = h("div", "smith-yfilter");
    const q = h("input") as HTMLInputElement; q.type = "search"; q.placeholder = "ค้นหายันต์หรือความสามารถ"; q.value = yQ; q.setAttribute("aria-label", "ค้นหายันต์");
    q.oninput = () => { yQ = q.value; const pos = q.selectionStart ?? yQ.length; renderAll(); const n = root.querySelector<HTMLInputElement>(".smith-yfilter input"); n?.focus(); n?.setSelectionRange(pos, pos); };
    const chips = h("div", "smith-ychips");
    if (yCat !== "all" && !pool.some((y) => y.c === yCat)) yCat = "all";   // สลับอาวุธ↔ชุด: หมวดที่ตารางนี้ไม่มี = ทั้งหมด
    for (const [k, t] of [["all", "ทั้งหมด"], ...Object.entries(YAN_CAT)] as [string, string][]) {
      const n = k === "all" ? pool.length : pool.filter((y) => y.c === k).length; if (!n) continue;
      const b = btn(yCat === k ? "on" : "", t); b.setAttribute("aria-pressed", String(yCat === k));
      b.appendChild(h("small", "", String(n)));
      b.onclick = () => { yCat = k; renderAll(); }; chips.appendChild(b);
    }
    fl.append(q, chips);
    const tb = h("div", "smith-ytable"), s = yQ.trim();
    const list = pool.filter((y) => (yCat === "all" || y.c === yCat) && (!s || (y.name + y.fx).includes(s)));
    for (const t of YAN_TIERS) {
      const rows = list.filter((y) => y.t === t); if (!rows.length) continue;
      const all = pool.filter((y) => y.t === t).length, tr = YAN_TIER[t];
      const box = h("div", "smith-ytier"); box.style.setProperty("--tc", tr.color);
      const th = h("div", "smith-yth"); th.append(h("b", "", tr.name), h("span", "", `รวม ${tr.pct}% · ${all} แบบ · แบบละ ${+(tr.pct / all).toFixed(3)}%`)); box.appendChild(th);
      for (const y of rows) {
        const r = h("div", `smith-yrow${cur?.i === y.id ? " mine" : ""}`), tx = h("div", "smith-ytx"), b = h("b", "", y.name);
        b.appendChild(h("small", "", YAN_CAT[y.c])); tx.append(b, h("span", "", y.fx.replace("{v}", `${y.a}~${y.b}`)));
        r.append(yIcon(y), tx, h("em", "", `${+yanPct(y, kind).toFixed(3)}%`)); box.appendChild(r);
      }
      tb.appendChild(box);
    }
    if (!tb.childElementCount) tb.appendChild(h("p", "smith-odds", "ไม่พบยันต์ที่ค้นหา"));
    tb.appendChild(h("p", "smith-odds", `${kind === "a" ? "ตารางยันต์ป้องกันของชุด หมวก ผ้าคลุม รองเท้า · " : "ตารางยันต์ของอาวุธ · "}ทั้งหมด ${pool.length} แบบ · ใส่ยันต์ชนิดเดียวกันหลายชิ้น นับชิ้นที่ค่าดีสุด · ค่าในยันต์สุ่มในช่วงที่บอก ค่าต่ำออกบ่อยกว่าค่าสูง · ครั้งที่ ${YAN_PITY} ถ้ายังไม่ได้ล้ำค่า การันตีล้ำค่าหรือตำนาน`));
    wrap.append(fl, tb);
    return wrap;
  }
  const yanable = (i: EnhItem) => yanKindOf(EQUIP[i.item]?.slot) !== null;   // อาวุธ + เกราะ หมวก ผ้าคลุม รองเท้า (2026-11-12)
  const yanKindItem = (i: EnhItem | null | undefined): YanKind => (i ? yanKindOf(EQUIP[i.item]?.slot) ?? "w" : "w");
  function renderYan() {
    const { stgc, ctl, pick } = subFrame();
    const list = items.filter(yanable);
    if (yPendInst && byId(yPendInst)) selId = yPendInst;   // มียันต์ใหม่รอเลือก: ล็อคที่ชิ้นนั้น
    const cur0 = sel(), it = cur0 && yanable(cur0) ? cur0 : null;
    const cur = it?.roll?.y ?? null, cd = cur ? YAN_BY_ID.get(cur.i) : undefined;
    const s = stage("yst"); stgc.appendChild(s);
    if (it) { piece(s, it); if (cd) s.appendChild(img(`${YS}yan_${cd.id}.webp`, "smith-ystamp")); label(s, itemLabel(nameOf(it.item), it.enhance), "", null); } else emptyStage(s, "เลือกอาวุธหรือชุดทางขวา");
    const cards = h("div", "smith-ycards");
    if (yNew && it && yPendInst === it.id) cards.append(yanCard(cur, "ยันต์เดิม", "old"), img(`${YS}arrow.webp`, "smith-yarw"), yanCard(yNew, "ยันต์ใหม่", "new"));
    else cards.appendChild(yanCard(cur, "ยันต์ที่ลงอยู่", "cur"));
    ctl.appendChild(cards);
    // ขวา: แท็บ ตารางยันต์ / เลือกอาวุธ
    const tabs = h("div", "smith-ptabs");
    for (const [k, t] of [["odds", "ตารางยันต์"], ["eq", "เลือกอุปกรณ์"]] as ["odds" | "eq", string][]) { const b = btn("", t); b.setAttribute("aria-pressed", String(yTab === k)); b.onclick = () => { yTab = k; renderAll(); }; tabs.appendChild(b); }
    if (yTab === "odds") { pick.append(tabs, yanTable(cur, yanKindItem(it ?? cur0))); }
    else {
      const g = h("div", "smith-ytabwrap"); pick.appendChild(g);
      grid(g, list, { title: "", key: "yan", picked: (x) => x.id === selId, onPick: (x) => { if (YA.run) { toast("หยุดสุ่มออโต้ก่อนเปลี่ยนอุปกรณ์"); return; } if (yNew) { toast("เลือกยันต์ก่อนเปลี่ยนชิ้น"); return; } selId = x.id; note = null; renderAll(); }, empty: "ไม่มีอาวุธหรือชุดในกระเป๋า" });
      g.querySelector(".smith-ptabs")?.replaceWith(tabs);
      g.querySelectorAll<HTMLElement>(".smith-it").forEach((b) => { const x = byId(b.dataset.id ?? null), yd = x?.roll?.y ? YAN_BY_ID.get(x.roll.y.i) : undefined; if (yd) b.appendChild(img(`${YS}yan_${yd.id}.webp`, "smith-yandot")); });
    }
    if (yNew && it && yPendInst === it.id) {
      const ch = h("div", "smith-ychoose");
      const k = goButton("คงยันต์เดิม", "", busy(), () => pickYan(true), "alt"); k.id = "en-ykeep";
      const t2 = goButton("ใช้ยันต์ใหม่", "", busy(), () => pickYan(false)); t2.id = "en-ytake";
      ch.append(k, t2); ctl.appendChild(ch); errLine(ctl); return;
    }
    const cloth = count(YAN_ITEM), money = self?.money ?? 0;
    ctl.appendChild(req([{ icon: `${S}pha_yant.webp`, name: "ผ้ายันต์", val: `${fmt(cloth)} / 1`, short: cloth < 1 }, { icon: `${S}icon_bia.webp`, name: "เบี้ย", val: fmt(YAN_COST), short: money < YAN_COST }]));
    const price = yanShopPrice(yBought), full = yBought >= YAN_SHOP.maxPerDay;
    const buy = h("div", "smith-ybuy"), bt = h("span");
    bt.append(full ? "ซื้อผ้ายันต์ครบจำนวนของวันนี้แล้ว " : "ซื้อผ้ายันต์ ผืนถัดไป ", ...(full ? [] : [h("b", "", fmt(price)), " เบี้ย "]), h("small", "", `(วันนี้ซื้อแล้ว ${yBought}/${YAN_SHOP.maxPerDay} · ราคาขึ้น 25% ทุกผืน)`));
    const bb = btn("", "ซื้อ 1 ผืน"); bb.id = "en-ybuy"; bb.disabled = busy() || full || money < price; bb.onclick = () => { if (!busy()) { confirm = "yanBuy"; renderAll(); } };
    buy.append(img(`${S}pha_yant.webp`), bt, bb); ctl.appendChild(buy);
    const pt = h("div", "smith-ypity"), gq = h("div", "smith-gauge2"), gi = h("i"); gi.style.setProperty("--w", `${(yPity / YAN_PITY) * 100}%`); gq.appendChild(gi);
    pt.append(h("span", "", "การันตียันต์ล้ำค่าขึ้นไป"), gq, h("b", "", `อีก ${Math.max(1, YAN_PITY - yPity)} ครั้ง`)); ctl.appendChild(pt);
    ctl.appendChild(h("p", "smith-odds", it && yanKindItem(it) === "a" ? "ชุดสุ่มจากตารางยันต์ป้องกัน 17 แบบ · สุ่มแล้วเลือกได้ว่าจะใช้ยันต์ใหม่หรือคงยันต์เดิม · 1 ชิ้นลงได้ 1 ยันต์" : "สุ่มแล้วเลือกได้ว่าจะใช้ยันต์ใหม่หรือคงยันต์เดิม · 1 ชิ้นลงได้ 1 ยันต์"));
    errLine(ctl);
    const hint = yPending ? "กำลังลงยันต์…" : yBuyPending ? "กำลังซื้อผ้ายันต์…" : !it ? "เลือกอาวุธหรือชุดก่อน" : cloth < 1 ? "ผ้ายันต์ไม่พอ" : money < YAN_COST ? "เบี้ยไม่พอ" : "";
    ctl.appendChild(yAutoBox());
    if (YA.run) { ctl.appendChild(goButton("หยุดสุ่มออโต้", `สุ่มจนได้${YAN_TIER[YA.to].name}ขึ้นไป`, false, () => { yStopAuto("หยุดเอง"); renderAll(); }, "stop")); return; }
    if (YA.on) { ctl.appendChild(goButton(`สุ่มออโต้ถึง${YAN_TIER[YA.to].name}`, hint, busy() || !it || cloth < 1 || money < YAN_COST, yStartAuto)); return; }
    ctl.appendChild(goButton(cur ? "สุ่มยันต์ใหม่" : "ลงยันต์", hint, busy() || !it || cloth < 1 || money < YAN_COST, () => { if (!busy()) { confirm = "yanRoll"; renderAll(); } }));
  }
  function yAutoBox(): HTMLElement {
    const box = h("div", `smith-auto${YA.on ? " on" : ""}${YA.run ? " run" : ""}`);
    const ac = h("label", "ac"), cb = h("input") as HTMLInputElement; cb.type = "checkbox"; cb.id = "smith-yaon"; cb.checked = YA.on; cb.disabled = YA.run;
    cb.onchange = () => { YA.on = cb.checked; YA.n = 0; YA.msg = ""; renderAll(); };
    ac.append(cb, h("b", "", "สุ่มออโต้"));
    box.appendChild(ac);
    if (YA.on) {
      const ato = h("div", "ato yato"); ato.appendChild(h("span", "", "จนได้"));
      for (const t of ["g", "r", "e", "l"] as YanDef["t"][]) {
        const b = btn("smith-yat", YAN_TIER[t].name); b.id = `smith-yat-${t}`; b.setAttribute("aria-pressed", String(YA.to === t)); b.disabled = YA.run;
        b.style.setProperty("--tc", t === "n" || t === "g" ? "#3f9a5a" : YAN_TIER[t].color);
        b.onclick = () => { YA.to = t; renderAll(); }; ato.appendChild(b);
      }
      ato.appendChild(h("span", "", "ขึ้นไป"));
      box.appendChild(ato);
    }
    if (YA.n || YA.msg) {
      const lg = h("div", "alog"); lg.setAttribute("role", "status");
      if (YA.run) lg.appendChild(h("i", "spin"));
      lg.append("สุ่มไป ", h("b", "", String(YA.n)), " ครั้ง · ไม่ถึงเป้า = คงยันต์เดิมให้อัตโนมัติ");
      if (YA.msg) lg.appendChild(h("em", "", YA.msg));
      box.appendChild(lg);
    }
    return box;
  }
  function yStartAuto() {
    const it = sel(); if (!it || !yanable(it) || busy() || YA.run || !YA.on || yNew) return;
    YA.run = true; YA.n = 0; YA.msg = ""; YA.inst = it.id; renderAll(); yAutoStep();
  }
  function yStopAuto(msg: string) { clearTimeout(YA.timer); if (!YA.run) return; YA.run = false; YA.msg = msg; }
  /** สุ่มครั้งถัดไป หรือหยุดพร้อมเหตุผล (ตรวจก่อนส่ง · server ตรวจซ้ำ) */
  function yAutoStep() {
    if (!YA.run) return;
    const it = sel();
    if (!it || it.id !== YA.inst || page !== "yan" || root.hidden) { yStopAuto("หยุดเพราะออกจากหน้าลงยันต์"); renderAll(); return; }
    if (count(YAN_ITEM) < 1) { yStopAuto("ผ้ายันต์หมด"); renderAll(); toast("หยุดสุ่มออโต้: ผ้ายันต์หมด"); return; }
    if ((self?.money ?? 0) < YAN_COST) { yStopAuto("เบี้ยไม่พอ"); renderAll(); toast("หยุดสุ่มออโต้: เบี้ยไม่พอ"); return; }
    if (busy() || yNew) { clearTimeout(YA.timer); YA.timer = window.setTimeout(yAutoStep, 300); return; }
    startYan();
  }
  const yAutoNext = () => { clearTimeout(YA.timer); YA.timer = window.setTimeout(yAutoStep, reduce() ? 250 : 450); };
  function yTimeout(reqId: string, kind: "roll" | "buy" | "pick") {
    clearTimeout(yTimer);
    yTimer = window.setTimeout(() => {
      const p = kind === "roll" ? yPending : kind === "buy" ? yBuyPending : yPickPending;
      if (p && p.reqId === reqId) { yPending = null; yBuyPending = null; yPickPending = null; yStopAuto("ไม่ได้รับคำตอบ"); note = { tone: "err", text: "ไม่ได้รับคำตอบ ตรวจกระเป๋าแล้วลองใหม่" }; renderAll(); hooks.onGiveUp?.(); }
    }, 8000);
  }
  function startYan() {
    const it = sel(); confirm = null;
    if (!it || !yanable(it) || busy()) { renderAll(); return; }
    const reqId = reqIdOf(); yPending = { reqId, inst: it.id }; note = null;
    hooks.send({ t: "yan_roll", reqId, inst: it.id }); renderAll(); yTimeout(reqId, "roll");
  }
  function startYanBuy() {
    confirm = null; if (busy()) { renderAll(); return; }
    const reqId = reqIdOf(); yBuyPending = { reqId }; note = null;
    hooks.send({ t: "yan_buy", reqId, n: 1 }); renderAll(); yTimeout(reqId, "buy");
  }
  function pickYan(keep: boolean) {
    if (busy() || !yNew) return;
    const reqId = reqIdOf(); yPickPending = { reqId, keep }; note = null;
    hooks.send({ t: "yan_pick", reqId, keep }); renderAll(); yTimeout(reqId, "pick");
  }
  /** หน้าสุ่มยันต์ (~2.3 วิ · แตะข้าม): วงยันต์ · ไอคอนสลับเร็ว · การ์ดยันต์เด้งพร้อมรัศมีสีระดับ */
  function yanRollFx(y: YanRoll, onOk: () => void, kind: YanKind = "w") {
    const d0 = YAN_BY_ID.get(y.i); if (!d0) { onOk(); return; }
    const d = h("div", `smith-pkfx smith-yfx t-${d0.t}`); d.setAttribute("role", "dialog"); d.setAttribute("aria-label", `ได้${d0.name}`);
    d.style.setProperty("--tc", YAN_TIER[d0.t].color);
    const shuf = [...YAN_POOL[kind]].sort(() => Math.random() - 0.5).slice(0, 13).map((z) => `<img src="${YS}yan_${z.id}.webp" alt="">`).join("");
    d.innerHTML = `<div class="smith-pkfx-bg"></div><div class="smith-pkfx-stage"><div class="smith-pkfx-yan"></div><div class="smith-yfx-shuf">${shuf}</div><div class="smith-pkfx-flash"></div>`
      + `<div class="smith-pkfx-out"><div class="smith-pkfx-rays"></div><div class="smith-yfx-card"><img src="${YS}yan_${d0.id}.webp" alt=""></div></div>`
      + `<div class="smith-pkfx-txt"><div class="smith-yfx-tier"></div><div class="smith-pkfx-cap"></div><div class="smith-yfx-fx"></div><button type="button" class="smith-pkfx-ok">ดูผล</button></div><div class="smith-pkfx-skip">แตะเพื่อข้าม</div></div>`;
    d.querySelector(".smith-yfx-tier")!.textContent = `${YAN_TIER[d0.t].name} · ${YAN_CAT[d0.c]}`;
    d.querySelector(".smith-pkfx-cap")!.textContent = d0.name;
    const fxt = d.querySelector(".smith-yfx-fx")!; fxt.append(yanText(d0, y.v), h("small", "", `ช่วงค่า ${d0.a}~${d0.b} · ได้ค่า${yanQualityName(d0, y.v)}`));
    pkOverlay(d, 2300, onOk);
  }

  // ---------- หน้าเคลือบธาตุ (ระบบใส่ธาตุเดิม · ม้วนคาถาธาตุ → อาวุธ) ----------
  function renderElement() {
    const { stgc, ctl, pick } = subFrame();
    const list = items.filter((i) => isWeaponItem(i.item));
    const it = sel();
    const s = stage(); stgc.appendChild(s);
    grid(pick, list, { title: "อาวุธ", key: "el", elDot: true, picked: (x) => x.id === selId, onPick: (x) => { selId = x.id; selEl = null; renderAll(); }, empty: "ยังไม่มีอาวุธ" });
    if (!it || !isWeaponItem(it.item)) {
      emptyStage(s, it ? ERROR_TEXT.NOT_WEAPON : "เลือกอาวุธจากตารางด้านขวา");
      ctl.appendChild(goButton("เคลือบธาตุ", it ? ELEMENT_BLOCK_HINT.NOT_WEAPON ?? "" : "เลือกอาวุธก่อน", true, () => startElement(false)));
      return;
    }
    const q = elementQuote(it, have(), selEl);
    const shownEl = flow.phase === "showing" && flow.result && flow.result.t === "apply_element_result" && flow.result.inst === it.id ? flow.result.to : null;
    piece(s, it, shownEl ? { element: shownEl } : undefined);
    const want = q.selected ?? shownEl;
    label(s, itemLabel(nameOf(it.item), it.enhance), q.current ? `ธาตุ${ELEMENT_NAME[q.current]}` : "ไม่มีธาตุ", want ? `ธาตุ${ELEMENT_NAME[want]}` : "เลือกธาตุ", want ? ELEMENT_STYLE[want].color : undefined);
    if (want) s.querySelector<HTMLElement>(".fx")!.style.background = `radial-gradient(circle at 50% 44%, ${ELEMENT_STYLE[want].color}, transparent 46%)`;
    ctl.appendChild(h("p", "smith-sec", "เลือกม้วนคาถาธาตุ"));
    const els = h("div", "smith-els"); els.setAttribute("role", "radiogroup"); els.setAttribute("aria-label", "ม้วนคาถาธาตุ");
    for (const o of q.options) {
      const b = btn("smith-elb"); b.dataset.el = o.element; b.setAttribute("role", "radio");
      b.style.setProperty("--c", ELEMENT_STYLE[o.element].color);
      b.disabled = busy() || o.blocked !== null;
      b.setAttribute("aria-checked", String(q.selected === o.element)); b.setAttribute("aria-pressed", String(q.selected === o.element));
      const t = h("span"); t.style.cssText = "display:flex;flex-direction:column;align-items:center;line-height:1.2";
      t.append(h("b", "", ELEMENT_NAME[o.element]), h("small", "", o.blocked === "SAME_ELEMENT" ? "ธาตุเดิม" : `มี ${o.have}`));
      b.append(img(`${S}scroll_el_${o.element}.webp`), t);
      b.title = `${o.name} มี ${o.have} ใบ${o.blocked ? ` · ${ELEMENT_BLOCK_HINT[o.blocked] ?? ""}` : ""}`;
      b.onclick = () => { if (busy()) return; selEl = o.element; renderAll(); };
      els.appendChild(b);
    }
    ctl.appendChild(els);
    ctl.appendChild(h("p", "smith-odds", `เคลือบสำเร็จ 100% · อาวุธเปลี่ยนเป็นธาตุที่เลือก${q.current ? " (ธาตุเดิมจะถูกแทนที่ ต้องยืนยันก่อน)" : ""}`));
    errLine(ctl);
    const opt = q.options.find((o) => o.element === q.selected);
    const hint = flow.phase === "pending" ? "กำลังเคลือบ…" : q.blocked ? (ELEMENT_BLOCK_HINT[q.blocked] ?? "") : `${opt?.name ?? "ม้วนคาถา"} ×1`;
    ctl.appendChild(goButton(q.selected ? `เคลือบธาตุ${ELEMENT_NAME[q.selected]}` : "เคลือบธาตุ", hint, busy() || q.blocked !== null, () => startElement(false)));
  }

  // ---------- หน้าย้ายตีบวก (ระบบใหม่ · server ตัดสิน) ----------
  function renderMove() {
    const { stgc, ctl, pick } = subFrame();
    const A = byId(moveFrom), B = byId(moveTo);
    const mq = moveQuote(A, B, have());
    const s = stage("mv"); stgc.classList.add("mv"); pick.classList.add("mv"); stgc.appendChild(s);
    const row = h("div", "smith-mvrow");
    const card = (x: EnhItem | null, lab: string, plus: string, plusUp?: string) => {
      const c = h("div", "smith-mvc"); c.appendChild(h("small", "", lab));
      if (x) { const sl = h("div", "sl"); sl.appendChild(slotEl(x)); c.append(sl, h("b", "", nameOf(x.item))); const pp = h("span", "smith-pp", plus); if (plusUp) { pp.append(" ❯ "); pp.appendChild(h("b", "", plusUp)); } c.appendChild(pp); }   // smith-pp: "pp" เฉย ๆ ชนคลาส .pp ของหน้าต่างปาร์ตี้ (position:fixed) ป้ายลอยไปมุมซ้ายบน (ผู้ใช้แจ้ง 2026-11-01)
      else { c.append(h("div", "ghost", "?"), h("b", "", lab === "ชิ้นเดิม" ? "เลือกชิ้นเดิมทางขวา" : "เลือกชิ้นใหม่ทางขวา")); }
      return c;
    };
    const arw = h("div", "smith-arw", "❯❯"); arw.setAttribute("aria-hidden", "true");
    row.append(card(A, "ชิ้นเดิม", A ? `+${A.enhance}` : "", A && B ? "+0" : undefined), arw, card(B, "ชิ้นใหม่", B ? `+${B.enhance}` : "", A && B ? `+${A.enhance}` : undefined));
    s.appendChild(row);
    if (A && B) {
      const r = h("div", "smith-res");
      const line = (x: EnhItem, from: number, to: number, up: boolean) => { const d = h("div"); d.append(`${nameOf(x.item)} `); const b = h("b", "", `+${from} ❯ `); b.appendChild(h("span", up ? "up" : "", `+${to}`)); d.appendChild(b); d.title = `${nameOf(x.item)} +${from} ❯ +${to}`; return d; };
      r.append(line(A, A.enhance, 0, false), line(B, B.enhance, A.enhance, true));
      stgc.appendChild(r);
    }
    const yName = mq.yantra ? nameOf(mq.yantra) : "ยันต์ย้ายตีบวก";
    ctl.appendChild(req([
      { icon: mq.yantra ? iconOf(mq.yantra) : `/sprites/items/yan-move-wht-64.png`, name: yName, val: mq.yantra ? `${mq.yantraHave} / 1` : "-", short: !!mq.yantra && mq.yantraHave < 1 },
      { icon: `${S}icon_bia.webp`, name: "เบี้ย", val: A ? fmt(mq.cost) : "-", short: !!A && mq.moneyHave < mq.cost },
    ]));
    ctl.appendChild(h("p", "smith-odds", "สำเร็จ 100% · ชิ้นเดิมกลับเป็น +0 · ใช้ยันต์สีเดียวกับคุณภาพของชิ้นใหม่"));
    errLine(ctl);
    const hint = mPending ? "กำลังย้าย…" : mq.blocked ? (MOVE_BLOCK_HINT[mq.blocked] ?? MOVE_ERROR_TEXT[mq.blocked as keyof typeof MOVE_ERROR_TEXT] ?? "") : "";
    ctl.appendChild(goButton("ย้ายตีบวก", hint, busy() || mq.blocked !== null, () => { if (!busy() && !moveQuote(byId(moveFrom), byId(moveTo), have()).blocked) { confirm = "move"; renderAll(); } }));
    // ยันต์ย้ายตีบวก 6 สี (สีที่ต้องใช้มีกรอบทอง)
    const yg = h("div", "smith-ygrid"); yg.setAttribute("aria-label", "ยันต์ย้ายตีบวกที่มี");
    for (const y of MOVE_YANTRAS) {
      const n = count(y.item), c = h("div", `smith-yc${n < 1 ? " zero" : ""}${mq.yantra === y.item ? " need" : ""}`); c.style.setProperty("--yc", qGlow(y.q));
      c.title = `${y.name} มี ${n}`;
      const t = h("span"); t.append(qColor(y.q)); t.appendChild(h("b", "", String(n)));
      c.append(img(`/sprites/items/${y.icon}-64.png`), t); yg.appendChild(c);
    }
    ctl.appendChild(yg);
    // ขวา: เลือกชิ้นใหม่ (สูงสุด 2 แถว) + เปลี่ยนชิ้นเดิม (ที่มีค่าบวก)
    const slotName = A ? SLOT_NAME[equipSlotOf(A.item) ?? ""] ?? "" : "";
    grid(pick, moveTargets(A, items), { title: A ? `เลือกชิ้นใหม่ (${slotName})` : "เลือกชิ้นใหม่", key: "mvto", two: true, attr: "data-to", picked: (x) => x.id === moveTo, onPick: (x) => { moveTo = moveTo === x.id ? null : x.id; note = null; renderAll(); }, empty: A ? "ไม่มีอุปกรณ์ช่องเดียวกัน" : "เลือกชิ้นเดิมก่อน (ด้านล่าง)" });
    grid(pick, items.filter(canMoveFrom), { title: "ชิ้นเดิม (ที่มีค่าบวก)", key: "mvfrom", attr: "data-from", picked: (x) => x.id === moveFrom, onPick: (x) => { if (moveFrom !== x.id) { moveFrom = x.id; moveTo = null; } note = null; renderAll(); }, empty: "ยังไม่มีอุปกรณ์ที่มีค่าบวก" });
  }
  // ---------- ใส่การ์ด / ถอดการ์ด (แพ็ก v2 · ทุกชิ้น 1 ช่อง · กติกา/ราคา shared/cardConfig.ts · server ตัดสิน) ----------
  /** เวทีแท่นการ์ด (ui_card_altar ไม่ยืด): ไอคอนอุปกรณ์ลอยบนแท่นซ้าย · การ์ดเสียบกรอบขวา (ว่าง = ui_card_slot_empty) */
  function altar(s: HTMLElement, it: EnhItem, card: string | null) {
    const nm = h("div", "smith-ename", itemLabel(nameOf(it.item), it.enhance)); nm.appendChild(h("small", "", `${qColor(it.q ?? 0)} · ${SLOT_NAME[slotsFor(it.item)[0] ?? ""] ?? ""}`)); s.appendChild(nm);
    const al = h("div", "smith-altar"), ped = h("div", "ped"), eq = h("div", "eq"); eq.appendChild(slotEl(it)); ped.appendChild(eq);
    const cw = h("div", `cw${card ? "" : " empty"}`), c = card ? cardDefOf(card) : undefined;
    if (c) { cw.appendChild(img(cardImg(c), "", c.name)); cw.title = c.name; } else { cw.appendChild(img(`${S}ui_card_slot_empty.webp`, "", "ช่องการ์ดว่าง")); cw.title = "ช่องการ์ดว่าง"; }
    al.append(ped, cw); s.appendChild(al);
  }
  /** ป้ายรายละเอียดการ์ด (ui_card_info ไม่ยืด): รูปการ์ดซ้าย · ชื่อ + ดาวบนริบบิ้น · ค่าสเตตัสบนพื้นครีม */
  function cardInfo(c: CardDef | null, msg: string, bad = ""): HTMLElement {
    const box = h("div", "smith-cinfo"), rib = h("div", "rib"), tx = h("div", `tx${c ? "" : " msg"}`);
    if (c) {
      const pic = h("div", "pic"); pic.appendChild(img(cardImg(c), "", c.name)); box.appendChild(pic);
      rib.append(h("span", "cn", c.name), h("span", `st${c.stars >= 6 ? " s6" : ""}`, starsText(c.stars))); rib.title = `${c.name} ${c.stars} ดาว · ใส่${CARD_SLOT_NAME[c.slot]}`;
      for (const f of c.fx) tx.appendChild(h("span", "", f));
      if (bad) tx.appendChild(h("span", "bad", bad));
    } else { rib.append("ยังไม่ได้เลือกการ์ด"); tx.appendChild(h("span", "", msg)); }
    box.append(rib, tx); return box;
  }
  const cardErr = (code: string): string => (code === "PICK" ? "" : CARD_ERROR_TEXT[code as keyof typeof CARD_ERROR_TEXT] ?? "");
  /** ชนิดช่องการ์ดที่ชิ้นนี้รับ (ชื่อที่ผู้เล่นเห็น) */
  const cardSlotNameOf = (item: string): string => { const s0 = slotsFor(item); const k = (Object.entries(CARD_SLOT_EQUIP) as [keyof typeof CARD_SLOT_NAME, readonly string[]][]).find(([, a]) => s0.some((x) => a.includes(x)))?.[0]; return k ? CARD_SLOT_NAME[k] : ""; };
  function renderCard() {
    const { stgc, ctl, pick } = subFrame();
    const it = sel(), eqList = items.filter((i) => hasCardSlot(i.item));
    if (cardPick && cardTotal(cardPick, count) < 1) cardPick = null;
    const s = stage("cd"); stgc.classList.add("cdc"); stgc.appendChild(s);
    const slotName = it ? cardSlotNameOf(it.item) : "";
    grid(pick, eqList, { title: "อุปกรณ์", key: "cdeq", two: true, cardMark: true, picked: (x) => x.id === selId, onPick: (x) => { selId = x.id; if (cardPick && !cardFits(cardPick, x.item)) cardPick = null; note = null; renderAll(); }, empty: "ยังไม่มีอุปกรณ์" });
    // การ์ดในกระเป๋า: ใส่ชิ้นนี้ได้ก่อน (ดาวมากก่อน) · ใส่ไม่ได้จาง
    const bar = h("div", "smith-ptabs"); bar.appendChild(h("span", "", it ? `การ์ดในกระเป๋า (ใส่${slotName}ได้)` : "การ์ดในกระเป๋า"));
    const cg = h("div", "smith-grid smith-cgrid fill"); cg.dataset.key = "cards"; cg.setAttribute("role", "list"); cg.setAttribute("data-nodrag", ""); fitRows(cg, 1.47);
    const fitN = (id: string) => (it && !cardFits(id, it.item) ? 1 : 0);
    const cards = bagCards(inv).sort((a, b) => fitN(a.def.id) - fitN(b.def.id) || b.def.stars - a.def.stars || a.def.name.localeCompare(b.def.name, "th"));
    for (const { def: c, n, bound } of cards) {
      const fit = !it || cardFits(c.id, it.item), b = btn(`smith-cc${fit ? "" : " no"}`); b.dataset.card = c.id;
      b.setAttribute("aria-pressed", String(cardPick === c.id)); const lab = `${c.name} ${c.stars} ดาว · ใส่${CARD_SLOT_NAME[c.slot]} · มี ${n}${bound ? ` (ผูกตัวละคร ${bound} ใช้ก่อน)` : ""}`; b.title = lab; b.setAttribute("aria-label", lab);
      b.append(img(cardImg(c), "", ""), h("span", "n", String(n)));
      b.onclick = () => { if (busy()) return; if (it && !fit) { toast(`การ์ดนี้ใส่ได้เฉพาะ${CARD_SLOT_NAME[c.slot]}`); return; } cardPick = c.id; note = null; renderAll(); };
      cg.appendChild(b);
    }
    if (!cards.length) cg.appendChild(h("p", "smith-hint", "ยังไม่มีการ์ดในกระเป๋า (ได้จากการล่ามอน)"));
    pick.append(bar, cg);
    if (!it) { emptyStage(s, "เลือกอุปกรณ์จากตารางด้านขวา"); ctl.appendChild(goButton("ใส่การ์ด", "เลือกอุปกรณ์ก่อน", true, () => {})); return; }
    const cur = cardOf(it);
    altar(s, it, cur);
    const c = cardPick ? cardDefOf(cardPick) ?? null : null;
    ctl.appendChild(cardInfo(c, `เลือกการ์ดทางขวา ขึ้นก่อนเฉพาะการ์ดที่ใส่${slotName}ได้`, c && !cardFits(c.id, it.item) ? `ใส่ได้เฉพาะ${CARD_SLOT_NAME[c.slot]}` : ""));
    const pl = planCardInsert(it, cardPick, have()), cost = c ? cardInsertCost(c.id) : 0;
    ctl.appendChild(req([
      { icon: `${S}icon_bia.webp`, name: "เบี้ย", val: c ? fmt(cost) : "-", short: !!c && (self?.money ?? 0) < cost },
      { icon: cur ? cardImg(cardDefOf(cur)!) : `${S}ui_card_slot_empty.webp`, name: "ช่องการ์ด", val: cur ? "เต็ม" : "ว่าง", short: !!cur },
    ]));
    ctl.appendChild(h("p", "smith-odds", `ใส่สำเร็จ 100% · การ์ดผูกกับอุปกรณ์ ถอดออกต้องใช้ยันต์ถอดการ์ด · ค่าเบี้ยตามดาวการ์ด ดาวละ ${fmt(CARD_INSERT_BIA_PER_STAR)}`));
    errLine(ctl);
    const text = cPending ? "กำลังใส่การ์ด…" : cur ? CARD_ERROR_TEXT.SLOT_FULL : !c ? "เลือกการ์ดทางขวา" : pl.ok ? `ใส่${c.name}` : cardErr(pl.code) || "ใส่การ์ดไม่ได้";
    ctl.appendChild(goButton(text, pl.ok ? `${fmt(pl.cost)} เบี้ย` : "", busy() || !pl.ok, () => { if (!busy() && planCardInsert(sel(), cardPick, have()).ok) { confirm = "card"; renderAll(); } }, "wrap"));
  }
  function renderUncard() {
    const { stgc, ctl, pick } = subFrame();
    const list = items.filter((i) => !!cardOf(i));
    if (!(sel() && (cardOf(sel()) || fx === "out"))) selId = list.find((i) => i.slot)?.id ?? list[0]?.id ?? selId;   // ชิ้นที่เลือกไม่มีการ์ด (และไม่ใช่เพิ่งถอด): เลือกชิ้นแรกที่มีการ์ด
    const it = sel();
    const s = stage("cd"); stgc.classList.add("cdc"); stgc.appendChild(s);
    grid(pick, list, { title: "อุปกรณ์ที่ใส่การ์ด", key: "uncd", cardMark: true, picked: (x) => x.id === selId, onPick: (x) => { selId = x.id; note = null; renderAll(); }, empty: "ยังไม่มีอุปกรณ์ที่ใส่การ์ด" });
    const cur = it ? cardOf(it) : null;
    if (it && (cur || fx === "out")) altar(s, it, cur);
    else emptyStage(s, list.length ? "เลือกอุปกรณ์ที่ใส่การ์ดไว้ทางขวา" : "ไม่มีอุปกรณ์ที่ใส่การ์ดไว้");
    const c = cur ? cardDefOf(cur) ?? null : null;
    ctl.appendChild(cardInfo(c, list.length ? "เลือกอุปกรณ์ที่ใส่การ์ดไว้ทางขวา" : "ยังไม่มีอุปกรณ์ที่ใส่การ์ดไว้"));
    const n = count(UNCARD_ITEM), pl = planCardRemove(it && cur ? it : null, have());
    ctl.appendChild(req([
      { icon: `${S}yan_uncard.webp`, name: "ยันต์ถอดการ์ด", val: `${fmt(n)} / 1`, short: n < 1 },
      { icon: c ? cardImg(c) : undefined, name: "การ์ดที่ถอด", val: c ? "คืนกระเป๋า" : "-", short: false },
    ]));
    ctl.appendChild(h("p", "smith-odds", "ถอดสำเร็จ 100% · การ์ดกลับเข้ากระเป๋า เอาไปใส่ชิ้นอื่นได้ · อุปกรณ์ไม่เสีย ค่าบวกและออปชั่นอยู่ครบ · ไม่ใช้เบี้ย"));
    errLine(ctl);
    const text = cPending ? "กำลังถอดการ์ด…" : !c ? "ไม่มีการ์ดให้ถอด" : pl.ok ? `ถอด${c.name}` : cardErr(pl.code) || "ถอดการ์ดไม่ได้";
    ctl.appendChild(goButton(text, pl.ok ? "ยันต์ถอดการ์ด ×1" : "", busy() || !pl.ok, () => { const x = sel(); if (!busy() && x && planCardRemove(x, have()).ok) { confirm = "uncard"; renderAll(); } }, "wrap"));
  }
  function sendCard(op: "insert" | "remove") {
    const it = sel(); confirm = null;
    if (!it || busy()) { renderAll(); return; }
    const card = op === "insert" ? cardPick : cardOf(it);
    const pl = op === "insert" ? planCardInsert(it, cardPick, have()) : planCardRemove(it, have());
    if (!pl.ok || !card) { note = { tone: "err", text: (pl.ok ? "" : cardErr(pl.code)) || CARD_ERROR_TEXT.BAD_REQUEST }; renderAll(); return; }
    const reqId = reqIdOf();
    cPending = { reqId, op, inst: it.id, card }; note = null; fx = null;
    hooks.send(op === "insert" ? { t: "card_insert", reqId, card, inst: it.id, idx: 0 } : { t: "card_remove", reqId, inst: it.id, idx: 0 });
    renderAll();
    clearTimeout(cTimer);   // ไม่ส่งซ้ำ · หมดเวลา = ให้ตรวจกระเป๋า
    cTimer = window.setTimeout(() => { if (cPending && cPending.reqId === reqId) { cPending = null; note = { tone: "err", text: ERROR_TEXT.NO_REPLY }; hooks.onGiveUp?.(); renderAll(); } }, CARD_TIMEOUT_MS);
  }
  // ---------- ถอดธาตุ (แพ็ก v2 · shared/unelementConfig.ts · server ตัดสิน) ----------
  function renderUnelem() {
    const { stgc, ctl, pick } = subFrame();
    const list = items.filter((i) => isWeaponItem(i.item)).sort((a, b) => Number(!a.element) - Number(!b.element));
    const it = sel(), el = it?.element ?? null, gone = it && ueGone && ueGone.inst === it.id && !el ? ueGone.from : null;
    const s = stage("un"); stgc.appendChild(s);
    grid(pick, list, { title: "อาวุธที่มีธาตุ", key: "unel", elDot: true, picked: (x) => x.id === selId, dim: (x) => !x.element, deny: (x) => (x.element ? null : `${nameOf(x.item)} ยังไม่มีธาตุ`), onPick: (x) => { selId = x.id; ueGone = null; note = null; renderAll(); }, empty: "ยังไม่มีอาวุธ" });
    if (!it || !isWeaponItem(it.item)) emptyStage(s, list.some((i) => i.element) ? "เลือกอาวุธที่มีธาตุทางขวา" : "ยังไม่มีอาวุธที่มีธาตุ");
    else {
      piece(s, it, { element: null });
      const shown = el ?? gone;
      if (shown) s.style.setProperty("--elc", ELEMENT_STYLE[shown].color);
      if (el) { const p = s.querySelector<HTMLElement>(".smith-piece"); if (p) p.style.filter = `drop-shadow(0 0 18px ${ELEMENT_STYLE[el].color})`; }
      if (gone && fx === "ok") s.appendChild(img(`${S}scroll_el_${gone}.webp`, "orb"));
      const l = h("div", "smith-lv"); l.appendChild(h("span", "nm", itemLabel(nameOf(it.item), it.enhance)));
      if (el) { const b = h("b", "", `ธาตุ${ELEMENT_NAME[el]}`); b.style.color = ELEMENT_STYLE[el].color; l.append(b, h("span", "ar", "❯"), h("span", "", "ไม่มีธาตุ")); }
      else if (gone) l.append(h("s", "", `ธาตุ${ELEMENT_NAME[gone]}`), h("span", "ar", "❯"), h("b", "", "ไม่มีธาตุแล้ว"));
      else l.appendChild(h("span", "", "ไม่มีธาตุ"));
      s.appendChild(l);
    }
    const um = h("div", "smith-umode"); um.setAttribute("role", "radiogroup"); um.setAttribute("aria-label", "วิธีถอดธาตุ");
    const mode = (keep: boolean, tag: string, title: string, desc: string) => {
      const b = btn(`smith-um${ueKeep === keep ? " on" : ""}`); b.dataset.um = keep ? "1" : "0"; b.setAttribute("role", "radio"); b.setAttribute("aria-checked", String(ueKeep === keep)); b.disabled = busy();
      b.append(h("span", `tg${keep ? " g" : ""}`, tag), h("b", "", title), h("span", "d", desc));
      if (keep) b.appendChild(img(`${S}yan_unelem.webp`, "ym"));
      b.onclick = () => { if (busy()) return; ueKeep = keep; note = null; renderAll(); };
      return b;
    };
    um.append(
      mode(false, "ม้วนสลาย", "ถอดธรรมดา", "จ่ายเบี้ยอย่างเดียว ธาตุหายไป ม้วนคาถาที่เคลือบไว้ไม่คืน"),
      mode(true, "ได้ม้วนคืน", "ถอดเก็บคัมภีร์", `ใช้ยันต์ถอดธาตุ ×1 เพิ่ม ได้ม้วนคาถา${el ? `ธาตุ${ELEMENT_NAME[el]}` : "ธาตุเดิม"}คืน 1 ใบ`),
    );
    ctl.appendChild(um);
    const n = count(UNELEM_ITEM), money = self?.money ?? 0;
    ctl.appendChild(req([
      { icon: `${S}icon_bia.webp`, name: "เบี้ย", val: fmt(UNELEM_BIA), short: money < UNELEM_BIA },
      { icon: `${S}yan_unelem.webp`, name: "ยันต์ถอดธาตุ", val: ueKeep ? `${fmt(n)} / 1` : `มี ${fmt(n)}`, short: ueKeep && n < 1 },
    ]));
    ctl.appendChild(h("p", "smith-odds", "สำเร็จ 100% · อาวุธกลับเป็นไม่มีธาตุ เคลือบธาตุใหม่ได้ทันที · ค่าบวก ออปชั่น และการ์ดไม่หาย"));
    errLine(ctl);
    const pl = unelemQuote(it && isWeaponItem(it.item) ? it : null, ueKeep, have());
    const text = uPending ? "กำลังถอดธาตุ…" : pl.ok ? `ถอดธาตุ${ELEMENT_NAME[pl.from]}${ueKeep ? " (เก็บคัมภีร์)" : ""}` : pl.code === "PICK" ? "เลือกอาวุธทางขวา" : UNELEM_ERROR_TEXT[pl.code];
    ctl.appendChild(goButton(text, pl.ok ? `${fmt(pl.cost)} เบี้ย${ueKeep ? " + ยันต์ถอดธาตุ ×1" : ""}` : "", busy() || !pl.ok, () => { if (!busy() && unelemQuote(sel(), ueKeep, have()).ok) { confirm = "unelem"; renderAll(); } }, "wrap"));
  }
  function sendUnelem() {
    const it = sel(); confirm = null;
    if (!it || busy()) { renderAll(); return; }
    const pl = unelemQuote(it, ueKeep, have());
    if (!pl.ok) { note = { tone: "err", text: pl.code === "PICK" ? "เลือกอาวุธก่อน" : UNELEM_ERROR_TEXT[pl.code] }; renderAll(); return; }
    const reqId = reqIdOf();
    uPending = { reqId, inst: it.id, keep: ueKeep, from: pl.from }; note = null; fx = null; ueGone = null;
    hooks.send({ t: "element_remove", reqId, inst: it.id, keep: ueKeep });
    renderAll();
    clearTimeout(uTimer);
    uTimer = window.setTimeout(() => { if (uPending && uPending.reqId === reqId) { uPending = null; note = { tone: "err", text: ERROR_TEXT.NO_REPLY }; hooks.onGiveUp?.(); renderAll(); } }, CARD_TIMEOUT_MS);
  }

  // ---------- หน้ารีออฟ (server ตัดสิน · กติกา/ราคา/ค่าตัน = shared/rerollConfig.ts) ----------
  function renderReroll() {
    const { en, left, pick } = subFrame();
    en.classList.add("rr"); left.replaceChildren();
    grid(pick, items.filter(hasOff), { tabs: true, key: "rr", picked: (x) => x.id === selId, onPick: (x) => { if (selId !== x.id) { selId = x.id; locks.clear(); flash = null; } note = null; renderAll(); }, empty: "ยังไม่มีอุปกรณ์ที่มีออฟ" });
    const it = sel(), roll = it && hasOff(it) ? it.roll! : null;
    const rr = h("div", "smith-rr"), show = h("div", "smith-show"), opts = h("div", "smith-opts");
    rr.append(show, opts); left.appendChild(rr);
    if (!it || !roll) {
      show.appendChild(h("div", "nm", "เลือกอุปกรณ์ที่มีออฟจากตารางด้านขวา"));
      opts.appendChild(h("p", "smith-note", "รีออฟได้เฉพาะอุปกรณ์ที่มีออฟ (ออปชั่นพิเศษ)"));
      errLine(opts);
      opts.appendChild(goButton("รีทั้งหมด", "เลือกอุปกรณ์ก่อน", true, () => {}));
      return;
    }
    for (const i of [...locks]) if (!roll.x[i]) locks.delete(i);
    // ช่องโชว์ซ้าย: ไอคอนบนแท่น · ชื่อ · คุณภาพ/ขั้น/จำนวนแถว · เบี้ยต่อครั้ง
    const eq = h("div", "eq"); eq.appendChild(slotEl(it)); show.appendChild(eq);
    const nm = h("div", "nm", itemLabel(nameOf(it.item), it.enhance)); nm.appendChild(h("small", "", `${qColor(roll.q)} · T${rollTierOf(it.item)} · ${roll.x.length} ออปชั่น`)); show.appendChild(nm);
    show.appendChild(h("p", "sodds", `ค่าเบี้ยต่อครั้ง ${fmt(rerollCost(it.item))} เบี้ย`));
    show.title = `${itemLabel(nameOf(it.item), it.enhance)} · ${qColor(roll.q)}${it.slot ? " (ใส่อยู่)" : ""}`;
    // แถวออฟ: ชื่อ · อัญมณีระดับ + ค่า / ค่าสูงสุด · หลอด · ยันต์ล็อค · รีแถวนี้
    roll.x.forEach((l, i) => {
      const cap = lineCap(it.item, roll.q, l.k), t = lineTier(l.v, cap), u = unitOf(l.k), on = locks.has(i);
      const row = h("div", `smith-opt ${TIER_KEY[t]}${on ? " locked" : ""}${flash?.has(i) && !reduce() ? " flash" : ""}`); row.dataset.idx = String(i);
      const vl = h("span", "vl"), val = h("span", "val");
      val.append(img(gemOf(t), "gem", REROLL_TIERS[t].name), `+${l.v}${u}`); val.appendChild(h("small", "", ` / ${cap}${u}`));
      const vg = h("div", "smith-vg"), f = h("div", "smith-vgf"); f.style.setProperty("--w", `${Math.max(0, Math.min(100, (l.v / cap) * 100))}%`); vg.appendChild(f);
      vg.setAttribute("role", "img"); vg.setAttribute("aria-label", `${REROLL_TIERS[t].name} ${l.v} จาก ${cap}`);
      vl.append(val, vg);
      const lk = btn(`smith-lk${on ? " on" : ""}`); lk.dataset.lock = String(i); lk.setAttribute("aria-pressed", String(on));
      lk.title = on ? "ปลดล็อคแถวนี้" : "ล็อคแถวนี้ตอนรีทั้งหมด (ยันต์ล็อครีออฟ 1 ใบ)"; lk.setAttribute("aria-label", `${on ? "ปลดล็อค" : "ล็อค"}แถว ${LINE_LABEL[l.k]}`);
      lk.appendChild(img(`${S}yan_lock.webp`, "", "")); lk.disabled = busy();
      lk.onclick = () => toggleLock(i, roll.x.length);
      const lp = planReroll(it.item, roll, { mode: "line", idx: i }, have());
      const rb = btn("smith-rbtn"); rb.dataset.line = String(i);
      const rf = h("span", "f"); rf.append(img(`${S}scroll_line.webp`), "รีแถวนี้"); rb.appendChild(rf);
      rb.disabled = busy() || !lp.ok; rb.title = lp.ok ? `รีแถวนี้ (ยันต์รีแถว ×1 + ${fmt(lp.cost)} เบี้ย)` : REROLL_ERROR_TEXT[lp.code];
      rb.setAttribute("aria-label", `รีแถว ${LINE_LABEL[l.k]}`);
      rb.onclick = () => { if (busy() || !planReroll(it.item, roll, { mode: "line", idx: i }, have()).ok) return; rLine = i; confirm = "rline"; renderAll(); };
      row.append(h("span", "nm", LINE_LABEL[l.k]), vl, lk, rb);
      row.title = `${rollLineText(l)} / ${cap}${u} · ${REROLL_TIERS[t].name}`;
      opts.appendChild(row);
    });
    // แถบโอกาสที่สุ่มได้ + ปุ่มรีทั้งหมด
    const foot = h("div", "smith-rfoot"), tiers = h("div", "smith-tiers"); tiers.appendChild(h("span", "tl", "โอกาสที่สุ่มได้"));
    REROLL_TIERS.forEach((x, i) => { const c = h("span", `tc ${TIER_KEY[i]}`), tx = h("span", "", x.name); tx.appendChild(h("b", "", x.pct)); c.append(img(gemOf(i)), tx); tiers.appendChild(c); });
    const req: RerollReq = { mode: "all", locks: [...locks].sort((a, b) => a - b) };
    const ap = planReroll(it.item, roll, req, have());
    const hint = rPending ? "กำลังรีออฟ…" : !ap.ok ? REROLL_ERROR_TEXT[ap.code] : `ยันต์รีออฟ ×1${locks.size ? ` + ยันต์ล็อค ×${locks.size}` : ""} · ${fmt(ap.cost)} เบี้ย`;
    foot.append(tiers, goButton("รีทั้งหมด", hint, busy() || !ap.ok, () => { const c = sel(); if (busy() || !c?.roll || !planReroll(c.item, c.roll, { mode: "all", locks: [...locks] }, have()).ok) return; confirm = "rall"; renderAll(); }));
    opts.appendChild(foot);
    const info = h("div", "smith-info"), im = h("span", "im"); im.appendChild(img(`${S}yan_lock.webp`));
    info.append(im, `กดยันต์ล็อคข้างแถวที่ชอบก่อนกด "รีทั้งหมด" แถวนั้นจะไม่เปลี่ยน (ล็อคได้ ${Math.max(0, roll.x.length - 1)} แถว)`);
    opts.appendChild(info);
    errLine(opts);
  }
  /** ล็อค/ปลดล็อคแถว: ล็อคได้สูงสุด จำนวนแถว - 1 · ยันต์ล็อคไม่พอห้ามล็อคเพิ่ม (server ตรวจซ้ำตอนรี) */
  function toggleLock(i: number, n: number) {
    if (busy()) return;
    if (locks.has(i)) locks.delete(i);
    else if (locks.size >= n - 1) { toast(REROLL_ERROR_TEXT.BAD_LOCK); return; }
    else if (locks.size >= count(REROLL_LOCK_ITEM)) { toast(REROLL_ERROR_TEXT.NO_LOCK); return; }
    else locks.add(i);
    note = null; renderAll();
  }
  function startReroll(mode: "line" | "all") {
    const it = sel(), roll = it?.roll;
    if (!it || !roll || page !== "reroll" || busy()) { confirm = null; renderAll(); return; }
    const req: RerollReq = mode === "line" ? { mode, idx: rLine } : { mode, locks: [...locks].sort((a, b) => a - b) };
    const p = planReroll(it.item, roll, req, have());
    confirm = null;
    if (!p.ok) { note = { tone: "err", text: REROLL_ERROR_TEXT[p.code] }; renderAll(); return; }
    const reqId = reqIdOf();
    rPending = { reqId, inst: it.id, mode }; note = null; flash = null;
    hooks.send(mode === "line" ? { t: "reroll_line", reqId, inst: it.id, idx: rLine } : { t: "reroll_all", reqId, inst: it.id, locks: [...(req.locks ?? [])] });
    renderAll();
    // ไม่ส่งซ้ำ (server ไม่จำผลของ reqId · ส่งซ้ำ = อาจรีซ้ำ) · หมดเวลา = ให้ตรวจกระเป๋า
    clearTimeout(rTimer);
    rTimer = window.setTimeout(() => { if (rPending && rPending.reqId === reqId) { rPending = null; note = { tone: "err", text: ERROR_TEXT.NO_REPLY }; hooks.onGiveUp?.(); renderAll(); } }, REROLL_TIMEOUT_MS);
  }
  /** ตาราง "เลือกชิ้นใหม่" สูงสุด 2 แถว: วัดขนาดช่องจริงแล้วตั้งความสูง */
  function fitTwo() {
    const rows = typeof matchMedia === "function" && matchMedia("(max-height: 500px) and (orientation: landscape)").matches ? 1 : 2;   // มือถือแนวนอนจอเตี้ย: แถวเดียว
    root.querySelectorAll<HTMLElement>(".smith-grid.two").forEach((g) => {
      const c = g.querySelector<HTMLElement>(".smith-it");
      g.style.maxHeight = c ? `${c.offsetHeight * rows + 8 * (rows - 1) + 11}px` : "";
    });
  }

  // ---------- หน้ายืนยัน / ผล (ภาพ ui_dlg ในหน้าต่าง · ไม่ใช้ confirm ของเบราว์เซอร์) ----------
  const cSlot = (it: EnhItem | null, label: string, plus?: number, up?: boolean, iconUrl?: string) => {
    const c = h("div", "smith-cslot"), sf = h("div", "sf");
    if (it) { const d = h("div"); d.appendChild(slotEl(it, plus !== undefined ? { enhance: 0 } : undefined)); sf.appendChild(d); }
    else if (iconUrl) sf.appendChild(img(iconUrl));
    if (plus !== undefined) sf.appendChild(h("span", `cp${up ? " up" : ""}`, `+${plus}`));
    c.append(sf, h("small", "", label)); return c;
  };
  const cChip = (icon: string, text: string, no = false) => { const c = h("span", `smith-cchip${no ? " no" : ""}`); c.append(img(icon), text); return c; };
  function dialog(o: { ribbon: string; tone?: string; items?: HTMLElement[]; line?: HTMLElement | string; text?: string; costs?: HTMLElement[]; ok: { id: string; text: string; fn: () => void }; cancel?: { id: string; fn: () => void }; label: string }) {
    dlgw.hidden = false;
    const d = h("div", `smith-dlg${o.tone ? ` ${o.tone}` : ""}`); d.setAttribute("role", "alertdialog"); d.setAttribute("aria-modal", "true"); d.setAttribute("aria-label", o.label);
    d.append(h("div", "smith-crib", o.ribbon), h("div", "smith-cdiv"));
    if (o.items?.length) {
      const ci = h("div", "smith-citems");
      o.items.forEach((x, i) => { if (i) ci.appendChild(h("span", "smith-carr", "❯❯")); ci.appendChild(x); });
      d.appendChild(ci);
    }
    if (o.line) d.appendChild(typeof o.line === "string" ? h("div", "cline", o.line) : o.line);
    if (o.text) d.appendChild(h("p", "", o.text));
    if (o.costs?.length) { const cc = h("div", "smith-ccost"); cc.append(...o.costs); d.appendChild(cc); }
    const row = h("div", "smith-crow");
    let no: HTMLButtonElement | null = null;
    if (o.cancel) { no = btn("n", "ยกเลิก"); no.id = o.cancel.id; no.onclick = o.cancel.fn; row.appendChild(no); }
    const yes = btn("y", o.ok.text); yes.id = o.ok.id; yes.onclick = o.ok.fn; row.appendChild(yes);
    d.appendChild(row);
    dlgw.replaceChildren(d);
    (no ?? yes).focus({ preventScroll: true });   // หน้ายืนยัน: ค่าเริ่มต้นปลอดภัย = ยกเลิก
  }
  function renderDialog() {
    dlgw.replaceChildren(); dlgw.hidden = true;
    // ผลตีบวก/เคลือบธาตุ (รอเวลาขั้นต่ำให้เวทีได้ตีก่อน)
    if (flow.phase === "showing" && flow.result && now() >= showAfter && !(AU.run && flow.result.reqId === AU.last)) {
      overlayKind = "result";
      const r = flow.result, it = byId(r.inst);
      if (r.t === "apply_element_result") {
        const v = elementResultView(r, it ? itemLabel(nameOf(it.item), it.enhance) : "อาวุธ");
        const line = h("div", "cline"); line.append(h("span", "mk", v.mark), v.title);
        dialog({ ribbon: "เคลือบธาตุ", tone: v.tone, label: v.title, items: it ? [cSlot({ ...it, element: r.to }, nameOf(it.item))] : [], line, text: v.sub,
          costs: [cChip(iconOf(r.scroll), `${nameOf(r.scroll)} ×1`)], ok: { id: "en-ok", text: "ตกลง", fn: dismiss } });
      } else {
        const v = resultView(r, it ? nameOf(it.item) : "อุปกรณ์");
        const line = h("div", "cline"); line.append(h("span", "mk", v.mark), v.title);
        const costs = [cChip(`${S}icon_bia.webp`, `${fmt(r.spent.money)} เบี้ย`), ...r.spent.mats.map((m) => cChip(iconOf(m.item), `${clean(nameOf(m.item))} ×${m.count}`)),
          ...(r.spent.luck ? [cChip(`${S}yan_luck.webp`, "ยันต์เสริมโชค ×1")] : []), ...(r.spent.protect ? [cChip(`${S}yan_guard.webp`, "ยันต์กันลดระดับ ×1")] : [])];
        dialog({ ribbon: "ผลการตีบวก", tone: v.tone, label: v.title, items: it ? [cSlot({ ...it, enhance: r.to }, nameOf(it.item), r.to, r.outcome === "success")] : [], line, text: v.sub, costs, ok: { id: "en-ok", text: "ตกลง", fn: dismiss } });
      }
      return;
    }
    if (flow.phase === "pending") overlayKind = "forging"; else if (flow.phase !== "showing") overlayKind = "none";
    // ผลเลื่อนคุณภาพ/ย้ายตีบวก
    if (res) {
      const r = res;
      const line = h("div", "cline"); line.append(h("span", "mk", r.mark), r.title);
      dialog({ ribbon: r.ribbon, tone: r.tone, label: r.title, items: r.items.map((x) => cSlot({ ...x.it, enhance: x.plus ?? x.it.enhance }, nameOf(x.it.item), x.plus, x.up)), line, text: r.sub,
        costs: r.costs.map((c) => cChip(c.icon, c.text)), ok: { id: "en-ok", text: "ตกลง", fn: () => { res = null; fx = null; renderAll(); } } });
      return;
    }
    if (confirm === "element") {
      const it = sel(), q = it && selEl ? elementQuote(it, have(), selEl) : null;
      if (!(it && q && q.needsConfirm && q.current && q.selected && canStart(flow))) { confirm = null; return; }
      const opt = q.options.find((o) => o.element === q.selected)!;
      dialog({ ribbon: "เคลือบธาตุทับ", label: "ยืนยันเคลือบธาตุทับ", items: [cSlot(it, itemLabel(nameOf(it.item), it.enhance))], line: `ธาตุ${ELEMENT_NAME[q.current]} ❯ ธาตุ${ELEMENT_NAME[q.selected]}`, text: confirmText(q.current, q.selected),
        costs: [cChip(iconOf(opt.scroll), `${opt.name} ×1`)], ok: { id: "en-cf-yes", text: "ยืนยัน", fn: () => startElement(true) }, cancel: { id: "en-cf-no", fn: () => { confirm = null; renderAll(); } } });
      return;
    }
    if (confirm === "rline" || confirm === "rall") {
      const it = sel(), roll = it && hasOff(it) ? it.roll! : null;
      if (!it || !roll || busy() || page !== "reroll") { confirm = null; return; }
      const cancel = { id: "en-cf-no", fn: () => { confirm = null; renderAll(); } };
      const slot = cSlot(it, itemLabel(nameOf(it.item), it.enhance));
      if (confirm === "rline") {
        const l = roll.x[rLine], p = planReroll(it.item, roll, { mode: "line", idx: rLine }, have());
        if (!l || !p.ok) { confirm = null; return; }
        const cap = lineCap(it.item, roll.q, l.k), u = unitOf(l.k), line = h("div", "cline");
        line.append(img(gemOf(lineTier(l.v, cap)), "gem"), `${LINE_LABEL[l.k]} +${l.v}${u} / ${cap}${u}`);
        dialog({ ribbon: "รีแถว", label: "ยืนยันรีแถว", items: [slot], line, text: "แถวนี้สุ่มชนิดและค่าใหม่ แถวอื่นไม่เปลี่ยน",
          costs: [cChip(`${S}scroll_line.webp`, "ยันต์รีแถว ×1"), cChip(`${S}icon_bia.webp`, `${fmt(p.cost)} เบี้ย`)], ok: { id: "en-cf-yes", text: "ยืนยัน", fn: () => startReroll("line") }, cancel });
      } else {
        const p = planReroll(it.item, roll, { mode: "all", locks: [...locks] }, have());
        if (!p.ok) { confirm = null; return; }
        dialog({ ribbon: "รีทั้งหมด", label: "ยืนยันรีทั้งหมด", items: [slot], text: locks.size ? `ล็อคไว้ ${locks.size} แถว แถวที่ล็อคจะไม่เปลี่ยน` : "ทุกแถวจะสุ่มใหม่ รวมแถวที่ดีอยู่แล้ว",
          costs: [cChip(`${S}scroll_all.webp`, "ยันต์รีออฟ ×1"), ...(locks.size ? [cChip(`${S}yan_lock.webp`, `ยันต์ล็อค ×${locks.size}`)] : []), cChip(`${S}icon_bia.webp`, `${fmt(p.cost)} เบี้ย`)],
          ok: { id: "en-cf-yes", text: "ยืนยัน", fn: () => startReroll("all") }, cancel });
      }
      return;
    }
    if (confirm === "grade") {
      const it = sel(), up = it ? upgradeStone(it.item, it.q ?? 0) : null;
      if (!it || !up || busy() || !canGrade() || page !== "grade") { confirm = null; return; }
      const useId = pickUpgradeStone(up, count) ?? up.id;
      dialog({ ribbon: "เลื่อนคุณภาพ", label: "ยืนยันเลื่อนคุณภาพ", items: [cSlot(it, `${nameOf(it.item)} สี${qColor(it.q ?? 0)}`), cSlot({ ...it, q: up.to }, `${nameOf(it.item)} สี${qColor(up.to)}`)],
        text: `โอกาสสำเร็จ ${up.rate}% · ไม่สำเร็จเสียหินแดงและเบี้ย อุปกรณ์ไม่แตก ไม่ลดค่าบวก`,
        costs: [cChip(iconOf(useId), `${clean(nameOf(useId))} ×1`), cChip(`${S}icon_bia.webp`, `${fmt(UPGRADE_MONEY)} เบี้ย`)],
        ok: { id: "en-cf-yes", text: "ยืนยัน", fn: startGrade }, cancel: { id: "en-cf-no", fn: () => { confirm = null; renderAll(); } } });
      return;
    }
    if (confirm === "card" || confirm === "uncard") {
      const it = sel(), ins = confirm === "card";
      const card = ins ? cardPick : it ? cardOf(it) : null, c = card ? cardDefOf(card) : undefined;
      const pl = ins ? planCardInsert(it, cardPick, have()) : planCardRemove(it, have());
      if (!it || !c || !pl.ok || busy()) { confirm = null; return; }
      const cardSlot = cSlot(null, ins ? c.name : `${c.name} คืนกระเป๋า`, undefined, undefined, cardImg(c)); cardSlot.classList.add("card");
      dialog({ ribbon: ins ? "ใส่การ์ด" : "ถอดการ์ด", label: ins ? "ยืนยันใส่การ์ด" : "ยืนยันถอดการ์ด",
        items: ins ? [cardSlot, cSlot(it, itemLabel(nameOf(it.item), it.enhance))] : [cSlot(it, itemLabel(nameOf(it.item), it.enhance)), cardSlot],
        text: ins ? "การ์ดจะผูกกับอุปกรณ์ ถอดออกต้องใช้ยันต์ถอดการ์ด" : "การ์ดกลับเข้ากระเป๋า อุปกรณ์ไม่เสีย",
        costs: ins ? [cChip(`${S}icon_bia.webp`, `${fmt(pl.cost)} เบี้ย`)] : [cChip(`${S}yan_uncard.webp`, "ยันต์ถอดการ์ด ×1")],
        ok: { id: "en-cf-yes", text: "ยืนยัน", fn: () => sendCard(ins ? "insert" : "remove") }, cancel: { id: "en-cf-no", fn: () => { confirm = null; renderAll(); } } });
      return;
    }
    if (confirm === "unelem") {
      const it = sel(), pl = unelemQuote(it, ueKeep, have());
      if (!it || !pl.ok || busy()) { confirm = null; return; }
      const nm = ELEMENT_NAME[pl.from], before = cSlot(it, `${nameOf(it.item)} ธาตุ${nm}`), after = cSlot({ ...it, element: null }, `${nameOf(it.item)} ไม่มีธาตุ`);
      const its = [before, after];
      if (ueKeep) { const sc = cSlot(null, `ม้วนคาถาธาตุ${nm} +1`, undefined, undefined, `${S}scroll_el_${pl.from}.webp`); its.push(sc); }
      dialog({ ribbon: "ถอดธาตุ", label: "ยืนยันถอดธาตุ", items: its,
        text: ueKeep ? `ได้ม้วนคาถาธาตุ${nm}คืน 1 ใบ` : `ธาตุ${nm}จะหายไป ม้วนคาถาไม่คืน`,
        costs: [cChip(`${S}icon_bia.webp`, `${fmt(pl.cost)} เบี้ย`), ...(ueKeep ? [cChip(`${S}yan_unelem.webp`, "ยันต์ถอดธาตุ ×1")] : [])],
        ok: { id: "en-cf-yes", text: "ยืนยัน", fn: sendUnelem }, cancel: { id: "en-cf-no", fn: () => { confirm = null; renderAll(); } } });
      return;
    }
    if (confirm === "yanRoll") {
      const it = sel(), cur = it?.roll?.y ? YAN_BY_ID.get(it.roll.y.i) : undefined;
      if (!it || busy()) { confirm = null; return; }
      dialog({ ribbon: cur ? "สุ่มยันต์ใหม่" : "ลงยันต์", label: cur ? "ยืนยันสุ่มยันต์ใหม่" : "ยืนยันลงยันต์", items: [cSlot(it, itemLabel(nameOf(it.item), it.enhance))],
        text: cur ? `ยันต์เดิม: ${cur.name} · สุ่มแล้วเลือกเก็บอันไหนก็ได้` : "สุ่มยันต์ 1 ยันต์ลงชิ้นนี้",
        costs: [cChip(`${S}pha_yant.webp`, "ผ้ายันต์ ×1", count(YAN_ITEM) < 1), cChip(`${S}icon_bia.webp`, `${fmt(YAN_COST)} เบี้ย`, (self?.money ?? 0) < YAN_COST)],
        ok: { id: "en-cf-yes", text: cur ? "สุ่มยันต์" : "ลงยันต์", fn: startYan }, cancel: { id: "en-cf-no", fn: () => { confirm = null; renderAll(); } } });
      return;
    }
    if (confirm === "yanBuy") {
      const pr = yanShopPrice(yBought);
      dialog({ ribbon: "ซื้อผ้ายันต์", label: "ยืนยันซื้อผ้ายันต์", items: [cSlot(null, "ผ้ายันต์ ×1", undefined, undefined, `${S}pha_yant.webp`)],
        text: `ใช้ ${fmt(pr)} เบี้ย ซื้อผ้ายันต์ 1 ผืน${yBought + 1 < YAN_SHOP.maxPerDay ? ` · ผืนถัดไปราคา ${fmt(yanShopPrice(yBought + 1))}` : ""}`,
        costs: [cChip(`${S}icon_bia.webp`, `${fmt(pr)} เบี้ย`, (self?.money ?? 0) < pr)],
        ok: { id: "en-cf-yes", text: "ซื้อ", fn: startYanBuy }, cancel: { id: "en-cf-no", fn: () => { confirm = null; renderAll(); } } });
      return;
    }
    if (confirm === "pluk") {
      const it = sel(), lv = it?.roll?.p ?? 0;
      if (!it || lv >= PLUK_MAX || busy()) { confirm = null; return; }
      const rate = plukRate(lv, it.roll?.pl ?? 0), cost = plukCost(lv);
      dialog({ ribbon: "ปลุกเสก", label: "ยืนยันปลุกเสก", items: [cSlot(it, itemLabel(nameOf(it.item), it.enhance))], line: `ปลุกเสก ${lv} ❯ ${lv + 1} · โอกาสสำเร็จ ${rate}%`,
        text: `ค่าพื้นฐานทั้งชิ้น +${plukPct(lv)}% ❯ +${plukPct(lv + 1)}% · พลาดแล้วขั้นไม่ลด ของไม่แตก`,
        costs: [cChip(`${S}pluk_stone.webp`, "หินปลุกเสก ×1", count(PLUK_ITEM) < 1), cChip(`${S}icon_bia.webp`, `${fmt(cost)} เบี้ย`, (self?.money ?? 0) < cost)],
        ok: { id: "en-cf-yes", text: "ปลุกเสก", fn: startPluk }, cancel: { id: "en-cf-no", fn: () => { confirm = null; renderAll(); } } });
      return;
    }
    if (confirm === "plukCraft") {
      const n = kCraftN;
      if (n < 1 || busy()) { confirm = null; return; }
      dialog({ ribbon: "หลอมหินปลุกเสก", label: "ยืนยันหลอมหินปลุกเสก",
        items: [cSlot(null, `หินแดง ×${PLUK_CRAFT.red * n}`, undefined, undefined, `${S}red_stone.webp`), cSlot(null, `หินปลุกเสก ×${n}`, undefined, undefined, `${S}pluk_stone.webp`)],
        text: `ใช้หินแดงผูกตัวละครก่อน · มีโอกาส ${PLUK_CRAFT.bonusPct}% ต่อก้อนได้พรศักดิ์สิทธิ์ รับเพิ่มอีก 1 ก้อน`,
        costs: [cChip(`${S}red_stone.webp`, `หินแดง ×${PLUK_CRAFT.red * n}`), cChip(`${S}icon_bia.webp`, `${fmt(PLUK_CRAFT.money * n)} เบี้ย`)],
        ok: { id: "en-cf-yes", text: "หลอมหิน", fn: startPlukCraft }, cancel: { id: "en-cf-no", fn: () => { confirm = null; renderAll(); } } });
      return;
    }
    if (confirm === "move") {
      const A = byId(moveFrom), B = byId(moveTo), mq = moveQuote(A, B, have());
      if (!(A && B && !mq.blocked && mq.yantra) || busy()) { confirm = null; return; }
      dialog({ ribbon: "ย้ายตีบวก", label: "ยืนยันย้ายตีบวก", items: [cSlot(A, nameOf(A.item), A.enhance), cSlot(B, nameOf(B.item), A.enhance, true)], text: "ชิ้นเดิมกลับเป็น +0 ค่าบวกเดิมของชิ้นใหม่ถูกแทนที่ สำเร็จ 100%",
        costs: [cChip(iconOf(mq.yantra), `${nameOf(mq.yantra)} ×1`), cChip(`${S}icon_bia.webp`, `${fmt(mq.cost)} เบี้ย`)],
        ok: { id: "en-cf-yes", text: "ยืนยัน", fn: startMove }, cancel: { id: "en-cf-no", fn: () => { confirm = null; renderAll(); } } });
    }
  }
  function dismiss() { flow = flowDismiss(flow); fx = null; renderAll(); }

  // ---------- การทำงาน ----------
  const startTick = () => { clearInterval(tickTimer); tickTimer = window.setInterval(tick, hooks.tickMs ?? 1000); };
  function start(): boolean {
    const it = sel(); if (!it || page !== "enhance" || busy()) return false;
    const q = quote(it, have(), { luck: useLuck, protect: useProt });
    if (q.blocked) return false;
    const r = flowStart(flow, now(), reqIdOf(), it.id, q.luck.on, q.protect.on);
    if (!r) return false;                             // กำลังรอผล/แสดงผลอยู่: ไม่ส่งซ้ำ
    flow = r.flow; fx = null; lastSend = Date.now(); if (AU.run) AU.reqs.add(r.send.reqId);
    hooks.send(r.send); renderAll(); startTick();
    return true;
  }
  // ---------- ตีออโต้ ----------
  /** เริ่มตีออโต้: ตีทีละครั้งด้วยคำขอตีบวกปกติ (flow เดิม) จนถึงเป้าหมาย/ของหมด/ผู้เล่นหยุด */
  function autoStart() {
    const it = sel(); if (!it || page !== "enhance" || busy() || AU.run || !AU.on) return;
    AU.run = true; AU.n = 0; AU.ok = 0; AU.bad = 0; AU.bia = 0; AU.msg = ""; AU.inst = it.id; AU.reqs.clear();
    renderAll();   // ปุ่มเปลี่ยนเป็น "หยุดตีออโต้" ทันที (ครั้งแรกอาจรอ rate limit ก่อนส่ง)
    autoStep();
  }
  /** ตีครั้งถัดไป หรือหยุดพร้อมเหตุผล (ตรวจก่อนส่งทุกครั้ง · server ตรวจซ้ำ) */
  function autoStep() {
    if (!AU.run) return;
    const it = sel();
    if (!it || it.id !== AU.inst || page !== "enhance" || root.hidden) { stopAuto("หยุดเพราะออกจากหน้าตีบวก"); renderAll(); return; }
    const cap = enhanceCapOf(enhanceQOf(it.item, it.roll?.q ?? it.q ?? 0));
    const end = (msg: string, t: string) => { stopAuto(msg); renderAll(); toast(t); };
    if (it.enhance >= AU.to) { end(`ถึง +${it.enhance} แล้ว`, `ตีออโต้เสร็จ ${nameOf(it.item)} +${it.enhance}`); return; }
    if (it.enhance >= cap) { end("ถึงเพดานของชิ้นนี้แล้ว", "หยุดตีออโต้: ถึงเพดานของชิ้นนี้แล้ว"); return; }
    if (useLuck && charms(ENH.luckCharm) < 1) useLuck = false;          // ยันต์หมดกลางทาง: ตีต่อโดยไม่ใช้ (กฎเดิม: ติ๊กได้เฉพาะเมื่อมีของ)
    if (AU.stopG && failDrops(it.enhance) && charms(ENH.protectCharm) < 1) { end("ยันต์กันลดระดับหมด", "หยุดตีออโต้: ยันต์กันลดระดับหมด"); return; }
    if (useProt && charms(ENH.protectCharm) < 1) useProt = false;
    const q = quote(it, have(), { luck: useLuck, protect: useProt });
    if (q.blocked) { const m = BLOCK_HINT[q.blocked] ?? ERROR_TEXT[q.blocked]; end(m, `หยุดตีออโต้: ${m}`); return; }
    // เว้นจังหวะให้เห็นแสงผล และไม่ถี่กว่า rate limit ของ server (ENHANCE_MIN_GAP_MS)
    const wait = lastSend + ENHANCE_MIN_GAP_MS + 60 - Date.now();
    if (wait > 0) { clearTimeout(auTimer); auTimer = window.setTimeout(autoStep, wait); return; }
    if (!start()) { stopAuto("ตีต่อไม่ได้"); renderAll(); }
  }
  function stopAuto(msg: string) {
    clearTimeout(auTimer);
    if (!AU.run) return;
    AU.run = false; AU.msg = msg;
    if (flow.phase === "showing" && flow.result && flow.result.reqId === AU.last) { flow = flowDismiss(flow); overlayKind = "none"; }   // ผลครั้งล่าสุดแสดงบนเวทีไปแล้ว ไม่ต้องขึ้นหน้าผล
  }
  /** เคลือบธาตุ: อาวุธมีธาตุอื่นอยู่ = ขึ้นหน้ายืนยันก่อน (ส่ง confirmReplace เฉพาะเมื่อกดยืนยัน) */
  function startElement(confirmed: boolean) {
    const it = sel(); if (!it || page !== "element") return;
    const q = elementQuote(it, have(), selEl);
    if (q.blocked || !q.selected) return;
    if (q.needsConfirm && !confirmed) { if (canStart(flow)) { confirm = "element"; renderAll(); } return; }
    const opt = q.options.find((o) => o.element === q.selected)!;
    const r = flowStartElement(flow, now(), reqIdOf(), it.id, opt.scroll, confirmed && q.needsConfirm);
    if (!r) return;
    confirm = null; flow = r.flow; fx = null; hooks.send(r.send); renderAll(); startTick();
  }
  function startGrade() {
    const it = sel(), up = it ? upgradeStone(it.item, it.q ?? 0) : null;
    confirm = null;
    if (!it || !up || busy() || !canGrade()) { renderAll(); return; }
    const reqId = reqIdOf();
    fPending = { reqId, at: now() }; note = null; fx = null; overlayKind = "forging";
    gHoldUntil = Date.now() + (hooks.minForgeMs ?? (reduce() ? 0 : 1000));   // แสงแดงเต้น + ล็อกปุ่มอย่างน้อย ~1 วิ
    hooks.send({ t: "forge_up", reqId, inst: it.id }); renderAll();
    clearTimeout(gTimer);
    gTimer = window.setTimeout(() => { if (fPending && fPending.reqId === reqId) { fPending = null; overlayKind = "none"; note = { tone: "err", text: "ไม่ได้รับคำตอบ ตรวจกระเป๋าแล้วลองใหม่" }; hooks.onGiveUp?.(); renderAll(); } }, 10_000);
  }
  function startMove() {
    const A = byId(moveFrom), B = byId(moveTo);
    if (!A || !B || busy() || moveQuote(A, B, have()).blocked) { confirm = null; renderAll(); return; }
    const reqId = reqIdOf();
    mPending = { reqId, from: A.id, to: B.id }; confirm = null; note = null; fx = null; overlayKind = "forging";
    hooks.send({ t: "enhance_move", reqId, from: A.id, to: B.id }); renderAll();
    // ไม่ส่งซ้ำ (server ไม่จำผลของ reqId นี้ · ส่งซ้ำแล้วอาจได้ข้อผิดพลาดทั้งที่ย้ายสำเร็จ) · หมดเวลา = ให้ตรวจกระเป๋า
    clearTimeout(mTimer);
    mTimer = window.setTimeout(() => { if (mPending && mPending.reqId === reqId) { mPending = null; overlayKind = "none"; note = { tone: "err", text: ERROR_TEXT.NO_REPLY }; hooks.onGiveUp?.(); renderAll(); } }, MOVE_TIMEOUT_MS);
  }
  function tick() {
    const r = flowTick(flow, now());
    if (r.action === "none") return;
    flow = r.flow;
    if (r.action === "resend" && flow.req) hooks.send(flow.req);   // reqId เดิม: server ตอบผลเดิมโดยไม่หักซ้ำ
    if (r.action === "giveup") { clearInterval(tickTimer); if (AU.run) stopAuto(ERROR_TEXT.NO_REPLY); hooks.onGiveUp?.(); renderAll(); }
  }
  function stopTick() { if (flow.phase !== "pending") clearInterval(tickTimer); }

  // ---------- วาดทั้งหน้าต่าง (คงตำแหน่งเลื่อนเดิม) ----------
  function renderAll() {
    const keep = new Map<string, number>();
    root.querySelectorAll<HTMLElement>(".smith-grid[data-key]").forEach((g) => keep.set(g.dataset.key!, g.scrollTop));
    const bTop = body.scrollTop, gTop = body.querySelector(".smith-groups")?.scrollTop ?? 0, lTop = body.querySelector(".smith-left")?.scrollTop ?? 0, cTop = body.querySelector(".smith-ctl")?.scrollTop ?? 0;
    root.classList.toggle("smith-rm", reduce());
    goBtn = null;
    renderHead();
    body.replaceChildren();
    if (page === "home") renderHome();
    else if (page === "enhance") renderEnhance();
    else if (page === "grade") renderGrade();
    else if (page === "element") renderElement();
    else if (page === "reroll") renderReroll();
    else if (page === "card") renderCard();
    else if (page === "uncard") renderUncard();
    else if (page === "unelem") renderUnelem();
    else if (page === "pluk") renderPluk();
    else if (page === "yan") renderYan();
    else renderMove();
    renderDialog();
    fitTwo();
    body.scrollTop = bTop;
    const gg = body.querySelector(".smith-groups"); if (gg) gg.scrollTop = gTop;
    const ll = body.querySelector(".smith-left"); if (ll) ll.scrollTop = lTop;
    const cc = body.querySelector(".smith-ctl"); if (cc) cc.scrollTop = cTop;
    root.querySelectorAll<HTMLElement>(".smith-grid[data-key]").forEach((g) => { const v = keep.get(g.dataset.key!); if (v) g.scrollTop = v; });
  }
  /** ค่าที่หน้าจอใช้จริง: ไม่เปลี่ยน = ไม่วาดใหม่ (ข้อความ stats/inv เข้าถี่ ๆ ทำให้หน้าเด้ง) */
  const SIG_ITEMS = [YAN_ITEM, PLUK_ITEM, `${PLUK_ITEM}_cb`, `${RED_STONE}_cb`, ENH.matItem.A, ENH.matItem.B, ENH.protectCharm, ENH.luckCharm, REROLL_ALL_ITEM, REROLL_LINE_ITEM, REROLL_LOCK_ITEM, RED_STONE, ...MOVE_YANTRAS.map((y) => y.item), ...ELEMENTS.map((e) => scrollItemOf(e)), UNCARD_ITEM, UNELEM_ITEM].flatMap((k) => [k, `${k}_cb`]);
  const invSig = (list: InvItem[], money: number) => JSON.stringify([money, enhanceItems(list, self).map((i) => [i.id, i.enhance, i.element ?? null, i.slot ?? null, i.q ?? 0, i.roll?.x ?? null, i.cards ?? null, i.roll?.p ?? 0, i.roll?.pl ?? 0, i.roll?.y ?? null]), SIG_ITEMS.map((k) => list.find((i) => i.item === k)?.count ?? 0), bagCards(list).map((c) => [c.def.id, c.n, c.bound])]);
  let lastSig = "";
  const onResize = () => { if (!root.hidden) fitTwo(); };
  addEventListener("resize", onResize);
  // ตีออโต้หยุดเมื่อหน้าต่างถูกปิด/ซ่อน (ปุ่ม X · Esc · เปิดหน้าต่างอื่นทับ) และเมื่อหลุดการเชื่อมต่อ (main.ts ยิง net-lost)
  const hideObs = new MutationObserver(() => {
    if (root.hidden && AU.run) { stopAuto("หยุดเพราะปิดหน้าต่าง"); renderAll(); }
    if (root.hidden && YA.run) yStopAuto("หยุดเพราะปิดหน้าต่าง");
    if (root.hidden && yNew && !yPickPending) { const reqId = reqIdOf(); hooks.send({ t: "yan_pick", reqId, keep: true }); yNew = null; yPendInst = null; }   // ปิดหน้าต่างตอนรอเลือก = คงยันต์เดิม (สเปก)
  });
  hideObs.observe(root, { attributes: true, attributeFilter: ["hidden"] });
  const onLost = () => { if (AU.run || YA.run) { if (AU.run) stopAuto("หยุดเพราะหลุดการเชื่อมต่อ"); if (YA.run) yStopAuto("หยุดเพราะหลุดการเชื่อมต่อ"); renderAll(); } };
  document.addEventListener("net-lost", onLost);
  // ปุ่ม X ปิดได้ทุกหน้า ยกเว้นระหว่างรอผลเลื่อนคุณภาพ (capture ก่อน onclick ของ main.ts)
  closeBtn.addEventListener("click", (e) => { if (fPending) { e.stopImmediatePropagation(); e.preventDefault(); toast("รอผลเลื่อนคุณภาพสักครู่"); return; } if (AU.run) { stopAuto("หยุดเพราะปิดหน้าต่าง"); renderAll(); } }, true);

  const api: EnhanceWindow = {
    open(instId, p, card) {
      refreshItems();
      if (AU.run) stopAuto("หยุดเพราะเปิดหน้าอื่น");
      useLuck = false; useProt = false; selEl = null; confirm = null; note = null;
      if (!busy() && !res && flow.phase !== "showing") {
        locks.clear(); flash = null;
        if (instId !== undefined && items.some((i) => i.id === instId) && (p !== "reroll" || hasOff(byId(instId)!))) { selId = instId; page = p ?? "enhance"; filter = "all"; ueGone = null; if (card !== undefined) cardPick = cardTotal(card, count) > 0 ? card : null; }
        else if (p) { page = "home"; go(p, card); }
        else page = "home";
      }
      lastSig = invSig(inv, self?.money ?? 0);
      renderAll();
    },
    // ซ่อนอยู่: ไม่สร้าง DOM ใหม่ทุกครั้งที่ของ/เบี้ยเปลี่ยน (open() ดึงรายการใหม่เอง · ตรวจ FPS ตก 2026-11-15)
    setInv(next) { inv = next; if (root.hidden && !fPending && !mPending && !rPending) return; refreshItems(); const sg = invSig(inv, self?.money ?? 0); if (sg === lastSig && flow.phase === "idle" && !fPending && !mPending && !rPending) return; lastSig = sg; renderAll(); },
    update(s) { self = s; if (root.hidden && !fPending && !mPending && !rPending) return; refreshItems(); const sg = invSig(inv, self.money); if (sg === lastSig && flow.phase === "idle" && !fPending && !mPending && !rPending) return; lastSig = sg; renderAll(); },
    onResult(m) {
      const f = flowResult(flow, m);
      if (!f) return;
      flow = f; stopTick(); log++;
      fx = m.t === "apply_element_result" || m.outcome === "success" ? "ok" : "bad";
      if (m.t === "enhance_result" && AU.reqs.has(m.reqId)) {   // ตีออโต้: นับผล · ไม่ขึ้นหน้าผล โชว์แสงบนเวทีแล้วตีต่อ
        AU.reqs.delete(m.reqId); AU.last = m.reqId; AU.n++; if (m.outcome === "success") AU.ok++; else AU.bad++; AU.bia += m.spent.money;
        if (AU.run && AU.stopD && m.outcome === "fail_drop") stopAuto(`ระดับลดลงเป็น +${m.to} หยุดตีออโต้`);   // ไม่ตีต่อหลังลดระดับ (ผู้เล่นแจ้ง 2026-11-12: ตีออโต้ไม่ได้ติ๊กยันต์กัน +19 ลดเหลือ +6) · ช่องติ๊ก "หยุดเมื่อระดับลดลง" ค่าเริ่มติ๊กไว้ เอาออกได้ (ผู้ใช้สั่ง 2026-11-12)
        if (AU.run) {
          overlayKind = "result"; flashFx(fx === "ok" ? "ok" : "bad", 1000); renderAll();
          clearTimeout(auTimer);
          auTimer = window.setTimeout(() => { if (!AU.run) return; flow = flowDismiss(flow); overlayKind = "none"; autoStep(); }, hooks.autoGapMs ?? (reduce() ? 300 : 600));
          return;
        }
      }
      const wait = hooks.minForgeMs ?? (reduce() ? 0 : 600);
      showAfter = now() + wait;
      overlayKind = "forging";
      if (wait > 0) { const keepFx = fx; fx = null; renderAll(); fx = keepFx; clearTimeout(forgeTimer); forgeTimer = window.setTimeout(renderAll, wait); } else renderAll();
    },
    onError(m) {
      const f = flowError(flow, m);
      if (!f) return;
      flow = f; stopTick();
      if (AU.run) { stopAuto(ERROR_TEXT[m.code] ?? "ตีบวกไม่สำเร็จ"); toast(`หยุดตีออโต้: ${ERROR_TEXT[m.code] ?? ""}`); }
      renderAll();
    },
    onForge(m) {
      if (!fPending || m.reqId !== fPending.reqId) return;
      const wait = gHoldUntil - Date.now();
      if (wait > 0) { clearTimeout(gHoldTimer); gHoldTimer = window.setTimeout(() => api.onForge(m), wait); return; }   // ยังไม่ครบเวลาแสงเต้น: รอแล้วค่อยโชว์ผล
      fPending = null; clearTimeout(gTimer); overlayKind = "none";
      if (m.t === "forge_error") { note = { tone: "err", text: SMELT_ERROR_TEXT[m.code] ?? "ทำรายการไม่สำเร็จ" }; renderAll(); return; }
      if (m.kind === "stone" || m.kind === "smelt") { gotStonePopup(m.stone); renderAll(); return; }   // ระบบหลอม (ปิดอยู่) เผื่อไว้
      log++; GLOG.n++; if (m.success) GLOG.ok++;
      const it = byId(m.inst ?? null);
      const from = m.from ?? 0, to = m.to ?? 0;
      fx = m.success ? "ok" : "bad";
      const costs = [{ icon: iconOf(m.stone), text: `${clean(nameOf(m.stone))} ×1` }, { icon: `${S}icon_bia.webp`, text: `${fmt(UPGRADE_MONEY)} เบี้ย` }];
      res = m.success
        ? { tone: "ok", ribbon: "เลื่อนคุณภาพ", mark: "▲", title: "เลื่อนคุณภาพสำเร็จ!", sub: `${it ? nameOf(it.item) : "อุปกรณ์"} ${qColor(from)} ❯ ${qColor(to)} · ค่าบวก ออปชั่น การ์ด ธาตุอยู่ครบ`, items: it ? [{ it: { ...it, q: to } }] : [], costs }
        : { tone: "drop", ribbon: "เลื่อนคุณภาพ", mark: "▼", title: "ไม่สำเร็จ", sub: `อุปกรณ์ไม่แตก ไม่ลดค่าบวก ยังเป็นสี${qColor(from)}`, items: it ? [{ it }] : [], costs };
      renderAll();
    },
    onMove(m) {
      if (!mPending || m.reqId !== mPending.reqId) return;
      const pend = mPending; mPending = null; clearTimeout(mTimer); overlayKind = "none";
      if (m.t === "enhance_move_error") { note = { tone: "err", text: MOVE_ERROR_TEXT[m.code] ?? "ย้ายตีบวกไม่สำเร็จ" }; renderAll(); return; }
      log++;
      const A = byId(m.from) ?? byId(pend.from), B = byId(m.to) ?? byId(pend.to);
      fx = "ok";
      res = { tone: "ok", ribbon: "ย้ายตีบวก", mark: "▲", title: "ย้ายตีบวกสำเร็จ!", sub: `${B ? nameOf(B.item) : "ชิ้นใหม่"} ได้ +${m.level} · ชิ้นเดิมกลับเป็น +0`,
        items: [...(A ? [{ it: A, plus: 0 }] : []), ...(B ? [{ it: B, plus: m.level, up: true }] : [])],
        costs: [{ icon: iconOf(m.yantra), text: `${nameOf(m.yantra)} ×1` }, { icon: `${S}icon_bia.webp`, text: `${fmt(m.cost)} เบี้ย` }] };
      moveTo = null; if (A && !A.enhance) moveFrom = null;   // ชิ้นเดิมกลับ +0 แล้ว: ให้เลือกชิ้นเดิมใหม่
      renderAll();
    },
    onReroll(m) {
      if (!rPending || m.reqId !== rPending.reqId) return;
      const pend = rPending; rPending = null; clearTimeout(rTimer);
      if (m.t === "reroll_error") { note = { tone: "err", text: REROLL_ERROR_TEXT[m.code] ?? "รีออฟไม่สำเร็จ" }; renderAll(); return; }
      log++; note = null;
      if (pend.mode === "all") locks.clear(); else for (const i of m.changed) locks.delete(i);   // รีแถวที่ล็อคไว้ = ออฟเปลี่ยนแล้ว ปลดล็อคแถวนั้น
      flash = new Set(m.changed); clearTimeout(flashTimer); flashTimer = window.setTimeout(() => { flash = null; }, 900);
      const it = byId(m.inst) ?? byId(pend.inst);
      const top = it ? m.changed.map((i) => m.roll.x[i]).find((l) => l && l.v >= lineCap(it.item, m.roll.q, l.k)) : undefined;
      renderAll();
      toast(top ? `ได้ค่าสูงสุด ${LINE_LABEL[top.k]} +${top.v}${unitOf(top.k)}!` : "รีออฟเรียบร้อย");
    },
    onCard(m) {
      if (!cPending || m.reqId !== cPending.reqId) return;
      const pend = cPending; cPending = null; clearTimeout(cTimer);
      if (m.t === "card_error") { note = { tone: "err", text: CARD_ERROR_TEXT[m.code] ?? "ทำรายการไม่สำเร็จ" }; renderAll(); return; }
      log++; note = null;
      const it = byId(m.inst) ?? byId(pend.inst), c = cardDefOf(m.card);
      if (m.op === "insert") { flashFx("ok"); if (cardPick && cardTotal(cardPick, count) < 1) cardPick = null; }
      else flashFx("out");
      renderAll();
      toast(m.op === "insert" ? `ใส่${c?.name ?? "การ์ด"}ลง${it ? nameOf(it.item) : "อุปกรณ์"}แล้ว` : `ถอด${c?.name ?? "การ์ด"}คืนกระเป๋าแล้ว`);
    },
    onUnelem(m) {
      if (!uPending || m.reqId !== uPending.reqId) return;
      const pend = uPending; uPending = null; clearTimeout(uTimer);
      if (m.t === "unelem_error") { note = { tone: "err", text: UNELEM_ERROR_TEXT[m.code] ?? "ถอดธาตุไม่สำเร็จ" }; renderAll(); return; }
      log++; note = null;
      const from = (ELEMENTS as readonly string[]).includes(m.from) ? (m.from as Element) : pend.from;
      ueGone = { inst: m.inst, from }; flashFx("ok");
      renderAll();
      const it = byId(m.inst);
      toast(m.keep ? `ถอดธาตุ${ELEMENT_NAME[from]}แล้ว ได้ม้วนคาถาธาตุ${ELEMENT_NAME[from]}คืน` : `ถอดธาตุ${ELEMENT_NAME[from]}ออกจาก${it ? nameOf(it.item) : "อาวุธ"}แล้ว`);
    },
    onYan(m) {
      if (m.t === "yan_state") {
        yPity = m.pity; yBought = m.bought;
        if (m.pend) { yNew = m.pend.y; yPendInst = m.pend.inst; } else if (!yPickPending) { yNew = null; yPendInst = null; }   // server ไม่มีที่รอเลือก (เข้าใหม่/วาป) = ล้าง ไม่ค้างปุ่มเลือก
        if (page === "yan" && !root.hidden) renderAll(); return;
      }
      if (m.t === "yan_error") {
        const mine = [yPending, yBuyPending, yPickPending].some((x) => x && x.reqId === m.reqId);
        if (!mine) return;
        yPending = null; yBuyPending = null; yPickPending = null; clearTimeout(yTimer);
        if (m.code === "NO_PENDING") { yNew = null; yPendInst = null; }
        if (YA.run) yStopAuto(YAN_ERR_TH[m.code] ?? "ทำรายการไม่สำเร็จ");
        note = { tone: "err", text: YAN_ERR_TH[m.code] ?? "ทำรายการไม่สำเร็จ" }; renderAll(); return;
      }
      if (m.kind === "buy") {
        if (!yBuyPending || m.reqId !== yBuyPending.reqId) return;
        yBuyPending = null; clearTimeout(yTimer); yBought = m.bought; note = null; renderAll(); toast(`ได้ผ้ายันต์ ${m.n} ผืน`); return;
      }
      if (m.kind === "pick") {
        if (!yPickPending || m.reqId !== yPickPending.reqId) return;
        yPickPending = null; clearTimeout(yTimer); yNew = null; yPendInst = null; note = null;
        const d = m.y ? YAN_BY_ID.get(m.y.i) : undefined;
        if (!m.keep) flashFx("ok", 1200);
        if (YA.run) { renderAll(); yAutoNext(); return; }   // สุ่มออโต้: คงยันต์เดิมแล้วสุ่มต่อ (ไม่ขึ้นข้อความทุกครั้ง)
        renderAll(); toast(m.keep ? "คงยันต์เดิม" : `ลง${d?.name ?? "ยันต์"}แล้ว`); return;
      }
      if (!yPending || m.reqId !== yPending.reqId) {   // ผลมาช้า (หมดเวลาไปแล้ว): server รอเลือกอยู่ → แสดงตัวเลือก ไม่ค้าง BUSY
        if (!m.applied) { yNew = m.y; yPendInst = m.inst; if (root.hidden) { hooks.send({ t: "yan_pick", reqId: reqIdOf(), keep: true }); yNew = null; yPendInst = null; } else renderAll(); }
        return;
      }
      yPending = null; clearTimeout(yTimer); log++; note = null; yPity = m.pity;
      if (!m.applied && root.hidden) { hooks.send({ t: "yan_pick", reqId: reqIdOf(), keep: true }); return; }   // ปิดหน้าต่างระหว่างสุ่ม = คงยันต์เดิม
      if (YA.run) {   // สุ่มออโต้: ถึงเป้า = หยุดแล้วให้ผู้เล่นเลือก (หรือลงแล้วถ้าอาวุธยังไม่มียันต์) · ไม่ถึง = คงยันต์เดิมแล้วสุ่มต่อ
        YA.n++;
        const d = YAN_BY_ID.get(m.y.i), hit = !!d && yRank(d.t) >= yRank(YA.to);
        if (!hit) {
          if (m.applied) { renderAll(); yAutoNext(); return; }   // อาวุธยังไม่มียันต์: ครั้งแรกลงทันทีตามกติกาเดิม แล้วสุ่มต่อ
          const reqId = reqIdOf(); yPickPending = { reqId, keep: true }; yNew = m.y; yPendInst = m.inst;
          hooks.send({ t: "yan_pick", reqId, keep: true }); renderAll(); yTimeout(reqId, "pick"); return;
        }
        yStopAuto(`ได้${d!.name} (${YAN_TIER[d!.t].name}) ใน ${YA.n} ครั้ง`);
      }
      if (!m.applied) { yNew = m.y; yPendInst = m.inst; }
      renderAll();
      const done = () => { const d = YAN_BY_ID.get(m.y.i); if (m.applied) { flashFx("ok", 1200); toast(`ลง${d?.name ?? "ยันต์"}แล้ว`); } renderAll(); };
      if (reduce()) done(); else yanRollFx(m.y, done, yanKindItem(byId(m.inst)));
    },
    onPluk(m) {
      if (m.t === "pluk_error") {
        if (!((kPending && m.reqId === kPending.reqId) || (kcPending && m.reqId === kcPending.reqId))) return;
        kPending = null; kcPending = null; clearTimeout(kTimer);
        note = { tone: "err", text: PLUK_ERR_TH[m.code] ?? "ทำรายการไม่สำเร็จ" }; renderAll(); return;
      }
      if (m.kind === "craft") {
        if (!kcPending || m.reqId !== kcPending.reqId) return;
        kcPending = null; clearTimeout(kTimer); log++; note = null;
        renderAll(); craftFx(m.got, m.bonus); return;
      }
      if (!kPending || m.reqId !== kPending.reqId) return;
      kPending = null; clearTimeout(kTimer); log++; note = null;
      if (m.success) { renderAll(); winFx(byId(m.inst), m.to, plukPct(m.from), plukPct(m.to)); return; }
      kFail = true; flashFx("bad", 1300); renderAll();
      clearTimeout(kFailT); kFailT = window.setTimeout(() => { kFail = false; if (page === "pluk" && !root.hidden) renderAll(); }, 1400);
      toast("ปลุกเสกไม่สำเร็จ ขั้นคงเดิม");
    },
    stopAuto(reason) { if (!AU.run) return; stopAuto(reason); renderAll(); },
    state: () => ({ auto: { on: AU.on, run: AU.run, to: AU.to, n: AU.n, ok: AU.ok, bad: AU.bad, msg: AU.msg }, cPending: !!cPending, uPending: !!uPending, cardPick, ueKeep, phase: flow.phase, selId, goDisabled: goBtn ? goBtn.disabled : true, overlay: overlayKind, log, err: flow.error ?? note?.text ?? null, tab: page, page, confirm: !!confirm, selEl, fPending: !!fPending, mPending: !!mPending, rPending: !!rPending, locks: [...locks].sort((a, b) => a - b), moveFrom, moveTo, dialog: dlgw.hidden ? null : (dlgw.querySelector(".smith-crib")?.textContent ?? ""), toast: toastMsg, yan: { run: YA.run, on: YA.on, pend: !!yNew, pick: !!yPickPending, roll: !!yPending } }),
    destroy() { clearInterval(tickTimer); clearTimeout(forgeTimer); clearTimeout(gTimer); clearTimeout(mTimer); clearTimeout(rTimer); clearTimeout(toastTimer); clearTimeout(flashTimer); clearTimeout(auTimer); clearTimeout(gHoldTimer); clearTimeout(cTimer); clearTimeout(uTimer); clearTimeout(fxTimer); clearTimeout(kTimer); clearTimeout(kFailT); clearTimeout(yTimer); clearTimeout(YA.timer); AU.run = false; YA.run = false; removeEventListener("resize", onResize); hideObs.disconnect(); document.removeEventListener("net-lost", onLost); },
  };
  return api;
}
