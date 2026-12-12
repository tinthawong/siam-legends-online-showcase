// หน้าต่างกระเป๋า + อุปกรณ์ ดีไซน์ใหม่ (art/_incoming/bag-design/*.dc.html: PC 1440×810 · มือถือแนวตั้ง 390×844 · มือถือแนวนอน 844×390)
// ตรรกะเดิมของเกมไม่เปลี่ยน: server ตัดสินทุกอย่าง (ใช้/สวม/ถอด/ทิ้ง/ตีบวก/ร้านขาย) หน้านี้แค่แสดงผลและส่งความตั้งใจผ่าน hooks เดิมของ main.ts
// วาดกล่องขนาดตามดีไซน์ (px) แล้วย่อให้พอดีจอด้วย scale · ?bag=old = กระเป๋ารุ่นก่อน (inventory.ts / mobileBag.ts)
// ไม่ทำตามดีไซน์ 2 จุดเพราะเกมยังไม่มีระบบ: "ย่อยอุปกรณ์" (ปุ่มนั้นใช้เป็นโหมด "ทิ้งหลายชิ้น" แทน) และ "โหมดขายเลือกหลายชิ้น" (ปุ่มขายเปิดร้านแม่ค้ายาเดิม)
import { slotBg } from "./rarityBg";
import { ANON_SPEED_PCT } from "../../../shared/mountConfig";
import { PETS } from "../../../shared/petConfig";
import { WB_WINGS, WB_WING_DROP_BONUS, WB_WING_HP_PCT } from "../../../shared/worldBoss";
import { HW_WINGS, HW_WING_PCT } from "../../../shared/halloweenGacha";
import { LOY_WINGS, loyWingStatText } from "../../../shared/loyEvent";
import { GACHA_WINGS, wgBonusText } from "../../../shared/wingGacha";
import { ITEMS, SPASS_S2_SOON, slotIcon, itemInTab, type BagTabKind } from "../../../shared/items";
import { EQUIP, SLOTS, isTwoHanded, type SlotKey } from "../../../shared/equipment";
import { enhanceTableOf, tierOf } from "../../../shared/enhanceConfig";
import { isWbw } from "../../../shared/worldBossWeapons";
import { BOSS_DROP_DEFS } from "../../../shared/bossDropItems";
import { ELEMENT_NAME, itemLabel } from "../../../shared/elementScroll";
import { CARD_SLOT_NAME, cardDefOf, isBoundCard } from "../../../shared/cardConfig";
import { rollLineText } from "../../../shared/gearText";
import { QUALITY_NAMES } from "../../../shared/gearRoll";
import { BAG_SLOT_PRODUCT, gearBagMax } from "../../../shared/bagLimit";
/** บัตร VIP หมดอายุเมื่อ (ms) → เพดานช่องอุปกรณ์ 250 (main.ts ตั้งจาก mall_state) */
let vipUntil = 0;
/** หน้ากระเป๋าที่เปิดอยู่: วาดแถบจำนวนช่องใหม่ (ซื้อ VIP/ขยายกระเป๋าตอนกระเป๋าเปิดค้าง) */
let capRefresh: (() => void) | null = null;
export const setBagVipUntil = (until: number): void => { vipUntil = until; capRefresh?.(); };
let bagPacks = 0;
/** จำนวนชุดขยายกระเป๋าที่ซื้อ (mall_state.counts) */
export const setBagPacks = (counts: Record<string, number> | undefined): void => { bagPacks = counts?.[BAG_SLOT_PRODUCT] ?? 0; capRefresh?.(); };
import type { Look } from "../../../shared/appearance";
import type { InvItem, ItemRef, PlayerStats } from "../../../shared/protocol";
import type { Inventory } from "../inventory";
import { recolorSprite } from "../recolor";
import { IDLE_FPS, IDLE_FRAMES, idleDirs, idleFrameUrl } from "../sprites";
import { isLocked, toggleLocked } from "../itemLock";
import { cmpAuto, cmpQuality } from "./bagSort";
import { formatMoney } from "./bagTheme";
import { askDiscard, askDiscardMany } from "./discardItem";
import { canAddHotkey, openHotkeyPicker } from "./quickSlots";
import { attachItemTooltip, openItemSheet, type SheetAction } from "./itemTooltipHook";
import { baseLines } from "./equipWindow";
import { compareRows, type CompareResult } from "./tooltipModel";
import { DV_META, format } from "./statWindow";
import { SPW_BONUS_TEXT, SPW_COLORS, SPW_COLOR_INFO, SPW_ITEM, type SpwColor, SW2_BONUS_TEXT, SW2_COLORS, SW2_COLOR_INFO, SW2_ITEM, type Sw2Color } from "../../../shared/spassWing";

export const bagDesignEnabled = (search: string = location.search): boolean => { try { return new URLSearchParams(search).get("bag") !== "old"; } catch { return true; } };

export interface BagDesignHooks {
  onUse(item: string, inst?: string, n?: number): void;
  onEquip(item: string, inst?: string, slot?: SlotKey): void;
  onUnequip(slot: SlotKey): void;
  onAuto(): void;
  onClose(): void;
  onMoney(): void;
  onEnhance?(instId: string): void;
  /** ปุ่มทอง "ตีบวก" ข้างแท็บ: เปิดหน้าตีบวก/หลอม (ผู้ใช้สั่ง 2026-10-20) */
  onEnhanceWin?(): void;
  onDiscard?(item: string, count: number, inst?: string): void;
  /** ปุ่ม "ขาย": เปิดร้านแม่ค้ายา (ซื้อ/ขาย) จากที่ไหนก็ได้ */
  onSell?(): void;
  /** ปุ่มทองใหญ่ "ซื้อยา" ข้างปุ่มตีบวก: เปิดร้านแม่ค้ายาหน้าซื้อ (ผู้ใช้สั่ง 2026-10-21) */
  onBuyPotion?(): void;
  look: Look;
  /** ภาพตัวละครจริงจากฉากเกม (สกินชุด/ปีก/อาวุธ/สัตว์ขี่) · false = ยังไม่มี ใช้ภาพตัวพื้นฐานแทน */
  portrait?(w: number, h: number, feet: number, cb: (img: HTMLImageElement) => void): boolean;
  /** ปีก Siam Pass: สีที่สวมอยู่ (null = ไม่ได้สวม) + เลือกสี (ส่ง spw_color ให้ server · เปลี่ยนสีแล้วสวมให้ด้วย) */
  spwWorn?(): SpwColor | null;
  onSpwColor?(c: SpwColor): void;
  /** ปีกสายน้ำ (Siam Pass ฤดู 2): สีที่สวมอยู่ + เลือกสี 4 สี (ส่ง spw_color เดิม · server แยกตามชื่อสี) */
  sw2Worn?(): Sw2Color | null;
  onSw2Color?(c: Sw2Color): void;
}
export interface BagDesign extends Inventory { update(s: PlayerStats): void }

const A = "/ui/stats2/";
const COWRIE = "/ui/shop/cowrie.png", GOLD = "/ui/gold/gold_128.png";
const RAR: [string, string][] = [["ปกติ", "#a08e78"], ["ดี", "#3b8fe0"], ["ดีเยี่ยม", "#9a4be0"], ["ยอด", "#e67e22"], ["เขียว", "#3fa34d"], ["แดง", "#e03a3a"]];   // กรอบช่องตามคุณภาพ (แดง: ผู้ใช้สั่ง 2026-10-31 "อยากให้มีขอบสีด้วย")
const rarOf = (ref: ItemRef | null): [string, string] => { const q = ref?.roll?.q ?? 0; return [QUALITY_NAMES[q] ?? RAR[q]?.[0] ?? "ปกติ", RAR[q]?.[1] ?? RAR[0][1]]; };
const TABS: { name: string; kind: BagTabKind | null }[] = [{ name: "ทั้งหมด", kind: null }, { name: "ใช้ได้", kind: "use" }, { name: "อุปกรณ์", kind: "equip" }, { name: "วัตถุดิบ", kind: "material" }, { name: "มอลล์", kind: "mall" }];
const SORTS: [string, string][] = [["got", "ตามที่ได้มา"], ["type", "ตามประเภท"], ["rar", "ตามความหายาก"], ["count", "ตามจำนวน"], ["tier", "ตาม T"]];
const KIND_TH: Record<string, string> = { use: "ใช้ได้", equip: "อุปกรณ์", material: "วัตถุดิบ", quest: "ไอเท็มเควส" };
const KIND_RANK: Record<string, number> = { equip: 0, use: 1, material: 2, quest: 3 };
const EQ_ORDER: { key: SlotKey; label: string; side: "L" | "R" }[] = [
  { key: "head_top", label: "ศีรษะบน", side: "L" }, { key: "armor", label: "ลำตัว", side: "R" },   // หัวกลาง/หัวล่าง เอาออกจากเกม (ผู้ใช้สั่ง 2026-10-19)
  { key: "weapon", label: "มือขวา", side: "L" }, { key: "shield", label: "มือซ้าย", side: "R" }, { key: "garment", label: "ผ้าคลุม", side: "L" }, { key: "shoes", label: "รองเท้า", side: "R" },
  { key: "acc1", label: "เครื่องประดับ 1", side: "L" }, { key: "acc2", label: "เครื่องประดับ 2", side: "R" },
];
const STAT_ROWS: { cell: string; label: string; icon: string }[] = [
  { cell: "ATK", label: "ATK", icon: "i-atk" }, { cell: "DEF", label: "DEF", icon: "i-def" }, { cell: "MATK", label: "MATK", icon: "i-matk" }, { cell: "MDEF", label: "MDEF", icon: "i-mdef" },
  { cell: "HIT", label: "HIT", icon: "i-hit" }, { cell: "FLEE", label: "FLEE", icon: "i-flee" }, { cell: "CRITICAL", label: "CRI", icon: "i-cri" }, { cell: "ASPD", label: "ASPD", icon: "i-aspd" },
  { cell: "MAX HP", label: "MAX HP", icon: "i-hp" }, { cell: "MAX SP", label: "MAX SP", icon: "i-sp" },
];

type Mode = "pc" | "mobile" | "land";
const DESIGN: Record<Mode, { w: number; h: number }> = { pc: { w: 1440, h: 810 }, mobile: { w: 390, h: 844 }, land: { w: 452, h: 366 } };

const CSS = `
#bag.bd { position: fixed; inset: 0; z-index: var(--z-win, 6); pointer-events: none; font-family: var(--font, "Sarabun", sans-serif); color: #3f150e; }
#bag.bd[hidden] { display: none; }
.bd-wrap { position: absolute; pointer-events: auto; touch-action: manipulation; }
.bd-box { position: absolute; left: 0; top: 0; transform-origin: 0 0; overflow: hidden; }
.bd * { box-sizing: border-box; }
.bd button, .bd input, .bd select { font-family: inherit; }
.bd button { cursor: pointer; }
.bd .slot:hover { filter: brightness(1.12); } .bd .lift:hover { filter: brightness(1.08); } .bd .lift:active { transform: translateY(2px); }
.bd button:focus-visible, .bd input:focus-visible, .bd select:focus-visible { outline: 3px solid #f3c74e; outline-offset: 2px; }
.bd .rays { background: repeating-conic-gradient(from 0deg at 50% 80%, #f3cf7c 0deg 9deg, #fae5b2 9deg 18deg); }
.bd .plaque { background: url(${A}plaque.png) center/100% 100% no-repeat; }
.bd .frame { position: absolute; inset: 0; border-style: solid; border-color: transparent; border-image: url(${A}frame.png) 19% round; pointer-events: none; image-rendering: pixelated; }
.bd .scroll { overflow-y: auto; scrollbar-width: thin; scrollbar-color: #c9922f #f1e3c6; }
.bd .hscroll { overflow-x: auto; scrollbar-width: none; } .bd .hscroll::-webkit-scrollbar { display: none; }
.bd input[type=search]::-webkit-search-cancel-button { cursor: pointer; }
@media (prefers-reduced-motion: reduce) { .bd .lift:active { transform: none; } }
`;
let cssDone = false;

type Css = string;
function h<K extends keyof HTMLElementTagNameMap>(tag: K, css: Css = "", ...kids: (Node | string | null | undefined | false)[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (css) e.style.cssText = css;
  for (const k of kids) if (k !== null && k !== undefined && k !== false) e.append(k as Node | string);
  return e;
}
const cls = <T extends HTMLElement>(e: T, c: string): T => { e.className = c; return e; };
const svg = (vb: string, inner: string, css: Css) => { const s = document.createElementNS("http://www.w3.org/2000/svg", "svg"); s.setAttribute("viewBox", vb); s.setAttribute("aria-hidden", "true"); s.style.cssText = css; s.innerHTML = inner; return s; };
const calm = () => { try { return matchMedia("(prefers-reduced-motion: reduce)").matches; } catch { return false; } };
/** ข้อมูลของชิ้น (ติดเป็น data-sig): หน้าตาเหมือนกันแต่ข้อมูลต่าง (การ์ด/ออฟ/จำนวน) = นับว่าเปลี่ยน · ปุ่มที่เก็บไว้ใช้ข้อมูลเดิมได้ */
const sigAttr = <T extends HTMLElement>(e: T, v: unknown): T => { e.dataset.sig = JSON.stringify(v ?? null); return e; };
/**
 * แทน old ด้วย next เฉพาะเมื่อต่างกันจริง (กันกระเป๋ากระพริบ · ผู้เล่นแจ้ง 2026-11-04 "กระเป๋ากระพริบ มึนหัว"):
 * server ส่ง inv/stats ถี่ (ตีมอน เก็บของ กินยา น้ำหนักเปลี่ยน) เดิมสร้างช่องใหม่ทั้งหมดทุกครั้ง = ภาพทุกช่องโหลด/ถอดรหัสใหม่ + แสงกรอบกาชาเริ่มใหม่
 * ช่องที่เปลี่ยนจริง: ย้ายภาพ (img) src เดิมมาใช้ต่อ ไม่ต้องถอดรหัสใหม่
 */
function patchNode(old: Element, next: Element): Element {
  if (old === next || old.outerHTML === next.outerHTML) return old;
  const pool = Array.from(old.querySelectorAll("img"));
  for (const im of Array.from(next.querySelectorAll("img"))) {
    const i = pool.findIndex((o) => o.getAttribute("src") === im.getAttribute("src") && o.getAttribute("srcset") === im.getAttribute("srcset"));
    if (i < 0) continue;
    const o = pool.splice(i, 1)[0]; o.style.cssText = im.style.cssText; o.alt = im.alt; im.replaceWith(o);
  }
  old.replaceWith(next); return next;
}
/** ลูกของ parent ให้เป็น kids โดยเก็บตัวที่เหมือนเดิมไว้ (ดู patchNode) */
function patchChildren(parent: Element, kids: Element[]): void {
  const cur = Array.from(parent.children);
  kids.forEach((k, i) => { const o = cur[i]; if (!o) parent.append(k); else patchNode(o, k); });
  for (let i = kids.length; i < cur.length; i++) cur[i].remove();
}

type Cell = { key: string; it: InvItem; ref: ItemRef | null };
const splitKey = (k: string) => { const i = k.indexOf("#"); return i < 0 ? { id: k, inst: null as string | null } : { id: k.slice(0, i), inst: k.slice(i + 1) }; };

const noteOf = (id: string): string => {
  const def = ITEMS[id], eq = EQUIP[id];
  if (!def) return "";
  return def.heal ? `เติมเลือด ${def.heal}${def.sp ? ` · SP ${def.sp}` : ""}` : def.vipDays ? `ใช้แล้ว VIP +${def.vipDays >= 1 ? `${def.vipDays} วัน` : `${Math.round(def.vipDays * 24)} ชม.`} (ต่อจากวันหมดเดิม)` : def.sp ? `เติม SP ${def.sp}` : def.roosterRent ? (def.roosterDays === 0 ? "ใช้แล้วได้ไก่ชนยักษ์ถาวร · กด R เพื่อขี่" : `ใช้แล้วได้ไก่ชนยักษ์ ${def.roosterDays ?? 7} วัน (ต่อจากวันหมดเดิม) · กด R เพื่อขี่`) : def.buffaloPass ? "ใช้แล้วได้ควายศึกถาวร · กด R เพื่อขี่" : def.elephPass ? "ใช้แล้วได้ช้างเผือกน้อยถาวร · กด R เพื่อขี่" : def.petCard && PETS.find((x) => x.id === def.petCard)?.cardDays ? `ใช้แล้วได้สัตว์เลี้ยง${PETS.find((x) => x.id === def.petCard)!.name} ${PETS.find((x) => x.id === def.petCard)!.cardDays} วัน (มีอยู่แล้ว = ต่ออายุ) · ช่วยเก็บของ · ดูที่หน้าสัตว์เลี้ยง (P)` : def.achTitle ? "ใช้แล้วได้ฉายา「เจ้ามหานที」ถาวร (ใส่ให้เลย) · เปลี่ยน/ถอดได้ที่หน้าความสำเร็จ" : def.anonPass ? `ใช้แล้วได้สัตว์ขี่ปลาอานนท์ถาวร (เดินเร็วขึ้น ${ANON_SPEED_PCT}%) · กด R เพื่อขี่` : def.dropTicket ? "ใช้แล้วดรอป x2 เพิ่มเวลา 1 ชม. (นับเฉพาะตอนออนไลน์)" : def.rerollScroll ? "ใช้แล้วเปิดช่างตีบวก หน้ารีออฟ (สุ่มออฟใหม่ให้อุปกรณ์ที่มีออฟ)"
    : def.renameCard ? "ใช้แล้วตั้งชื่อตัวละครใหม่ (ชื่อซ้ำไม่ได้)" : def.genderCard ? "ใช้แล้วสลับเพศตัวละคร ชาย↔หญิง (สีผม/สีตาเดิม)" : def.expPassMs ? `ใช้แล้ว EXP x2 ${Math.round(def.expPassMs / 86_400_000)} วัน (นับเวลาจริง ออฟไลน์ก็เดิน)` : def.expTicket ? "ใช้แล้ว EXP +50% เพิ่มเวลา 2 ชม. (นับเฉพาะตอนออนไลน์)"
    : def.scroll ? "ใช้ที่หน้าตีบวก → ใส่ธาตุให้อาวุธ" : eq ? baseLines(id).join(" · ") || "อุปกรณ์ สวมใส่ได้" : def.kind === "material" ? "วัตถุดิบ" : def.kind === "quest" ? "ไอเท็มเควส" : "";
};
/** ปีกกาชา (wing_<kind>_item): โบนัสตอนสวม — ทุกสเตตัส +% · ดรอป +% · EXP +% ตามระดับปีก · ไม่ใช่ปีกกาชา = "" */
/** การ์ด: "ใส่ในช่อง… · เอฟเฟกต์1 · เอฟเฟกต์2" · ไม่ใช่การ์ด = "" */
const cardFxOf = (id: string): string => { const c = cardDefOf(id); return c ? [`ใส่ใน${CARD_SLOT_NAME[c.slot]}`, ...c.fx, ...(isBoundCard(id) ? ["ผูกตัวละคร: ลงตลาด/เทรด/ฝากคลังไม่ได้ (ฝังสมุด/ย่อย/ใส่อุปกรณ์ได้)"] : [])].join(" · ") : ""; };   // ใบผูกตัวละคร = ได้จากแลกผง
const wingBonusOf = (id: string): string => {
  const w = GACHA_WINGS.find((x) => x.item === id);
  { const lw = LOY_WINGS.find((x) => x.item === id); if (lw) return `${loyWingStatText(lw)} · กิจกรรมลอยกระทง`; }   // ปีกลอยกระทง
  if (id === SPW_ITEM) return `${SPW_BONUS_TEXT} · Siam Pass`;   // ปีก Siam Pass (2026-11-21)
  if (id === SW2_ITEM) return `${SW2_BONUS_TEXT} · Siam Pass ฤดูกาล 2 · ฝังสมุดปีกได้ (ทอง)`;   // ปีกสายน้ำ
  if (SPASS_S2_SOON[id]) return "รางวัล Siam Pass ฤดูกาล 2 · เร็ว ๆ นี้ (ยังใช้ไม่ได้ เก็บไว้ในกระเป๋าก่อน)";   // ของที่ระบบยังไม่มา
  if (!w && HW_WINGS.some((x) => `wing_${x.kind}_item` === id)) return `HP สูงสุด +${HW_WING_PCT}% · INT +${HW_WING_PCT}%`;   // ปีกฮาโลวีน
  if (!w) return WB_WINGS.some((x) => x.item === id) ? `HP สูงสุด +${WB_WING_HP_PCT}% · ดรอป +${WB_WING_DROP_BONUS}%` : "";   // ปีกบอสโลก
  return `${wgBonusText(w.tier)}${w.limited ? " · ปีกลิมิเต็ด (กาชาชุดแรก)" : ""}`;   // ปีกกาชา HP +5% อย่างเดียว (ผู้ใช้สั่ง 2026-11-01 · เดิมโชว์สเตตัส/ดรอป/EXP ที่ตัดไปแล้ว)
};
/** กรอบของกาชา (ผู้ใช้สั่ง 2026-10-22): สีตามระดับปีก หายาก ฟ้า · มหากาพย์ ม่วง · ตำนาน ทองวิบวับ (แสงกวาด + เรืองเต้น) · ไม่ใช่ของกาชา = ไม่แตะ */
const WG_FRAME: Record<number, string> = { 3: "#5ab0ff", 4: "#b45aff", 5: "#ffcf3a" };
function gachaFrame(el: HTMLElement, id: string) {
  const w = GACHA_WINGS.find((x) => x.item === id);
  if (!w) return;
  el.style.borderColor = WG_FRAME[w.tier] ?? el.style.borderColor;
  if (w.tier !== 5) { el.style.boxShadow = `0 0 6px ${WG_FRAME[w.tier]}`; return; }
  if (!document.getElementById("wg-legend-css")) {
    const st = document.createElement("style"); st.id = "wg-legend-css";
    st.textContent = `.wg-legend{border-color:#ffcf3a!important;animation:wgLegGlow 1.4s ease-in-out infinite}
.wg-legend::after{content:"";position:absolute;inset:-40%;background:linear-gradient(115deg,transparent 40%,#fff6c8cc 50%,transparent 60%);transform:translateX(-70%);animation:wgLegShine 2.2s linear infinite;pointer-events:none;mix-blend-mode:screen}
@keyframes wgLegGlow{0%,100%{box-shadow:0 0 4px #ffcf3a,0 0 0 1px #fff3b0 inset}50%{box-shadow:0 0 14px #ffdf6a,0 0 0 2px #fff7cf inset}}
@keyframes wgLegShine{0%{transform:translateX(-70%)}60%,100%{transform:translateX(70%)}}
@media (prefers-reduced-motion:reduce){.wg-legend,.wg-legend::after{animation:none}}`;
    document.head.appendChild(st);
  }
  el.classList.add("wg-legend");
}
const usable = (id: string): boolean => { const d = ITEMS[id]; return !!d && !!(d.heal || d.sp || d.expTicket || d.expPassMs || d.dropTicket || d.wingToggle || d.wskinToggle || d.costumeToggle || d.saddle || d.roosterRent || d.buffaloPass || d.elephPass || d.anonPass || d.achTitle || d.npToggle || d.petCard || d.genderCard || d.renameCard || d.rerollScroll || d.vipDays || d.classCard || d.box); };   // box = กล่องเปิดได้ (กล่องสุ่มหอคอย)
/** ของแต่งตัวจากร้านทองที่ใส่/ถอดได้ (ปีก/สกินอาวุธ/กรอบชื่อ): ปุ่มเป็น "ถอด" เมื่อใส่อยู่ (ผู้ใช้สั่ง 2026-10-21) */
const toggleItem = (id: string): boolean => { const d = ITEMS[id]; return !!d && !!(d.wingToggle || d.wskinToggle || d.costumeToggle || d.npToggle); };
let wornOf: (item: string) => boolean = () => false;
let wornRerender: (() => void) | null = null;
/** main.ts: บอกว่าไอเทมแต่งตัวชิ้นไหนใส่อยู่ (GameScene.myCos) */
export const setBagWorn = (fn: (item: string) => boolean): void => { wornOf = fn; };
/** ใส่/ถอดของแต่งตัวแล้ว: วาดปุ่มในแผงรายละเอียดใหม่ */
export const bagWornChanged = (): void => { wornRerender?.(); };

export function createBagDesign(root: HTMLElement, hooks: BagDesignHooks): BagDesign {
  if (!cssDone) { cssDone = true; const st = document.createElement("style"); st.id = "bd-style"; st.textContent = CSS; document.head.appendChild(st); }
  root.classList.add("bd"); root.classList.remove("inv");

  let items: InvItem[] = [], money = 0, gold = 0, stats: PlayerStats | null = null;
  let tab = 0, q = "", sort = "got", view: "bag" | "equip" = "bag", sel: string | null = null, pickMode = false;
  const picked = new Set<string>();
  let mode: Mode = "pc", scale = 1;
  let dirty = true;
  let refs = {} as Refs;

  interface Refs { grid: HTMLElement; tabs: HTMLElement; detail: HTMLElement; mode: HTMLElement; used: HTMLElement; cap: HTMLElement; capFill: HTMLElement; moneyT: HTMLElement; goldT: HTMLElement; slotsEq: HTMLElement; stats: HTMLElement; worn: HTMLElement; viewBag?: HTMLElement; viewEq?: HTMLElement; pickBtn?: HTMLElement; sellBtn?: HTMLElement }

  // ---------- ข้อมูล ----------
  const cells = (): Cell[] => {
    const all = items.filter((it) => ITEMS[it.item]);
    const list = all.flatMap((it): Cell[] => (ITEMS[it.item].kind === "equip" && it.inst?.length ? it.inst.map((r) => ({ key: `${it.item}#${r.id}`, it, ref: r })) : [{ key: it.item, it, ref: null }]));
    return list;
  };
  const shown = (): Cell[] => {
    const kind = TABS[tab].kind;
    let out = cells().filter((c) => itemInTab(ITEMS[c.it.item], kind));
    if (q) out = out.filter((c) => ITEMS[c.it.item].name.includes(q));
    if (sort === "auto") out = [...out].sort((a, b) => cmpAuto({ item: a.it.item, ref: a.ref }, { item: b.it.item, ref: b.ref }));   // มือถือ: ปุ่มจัดเรียงอัตโนมัติ (อุปกรณ์→ยา→วัตถุดิบ→เควส ตามคุณภาพ/ตีบวก · เหมือน mobileBag)
    else if (sort === "rar") out = [...out].sort((a, b) => cmpQuality({ item: a.it.item, ref: a.ref }, { item: b.it.item, ref: b.ref }));
    else if (sort === "tier") out = [...out].sort((a, b) => tierNum(b.it.item) - tierNum(a.it.item) || (b.ref?.enhance ?? 0) - (a.ref?.enhance ?? 0) || ITEMS[a.it.item].name.localeCompare(ITEMS[b.it.item].name, "th"));
    else if (sort === "count") out = [...out].sort((a, b) => (b.ref ? 1 : b.it.count) - (a.ref ? 1 : a.it.count));
    else if (sort === "type") out = [...out].sort((a, b) => (KIND_RANK[ITEMS[a.it.item].kind] ?? 9) - (KIND_RANK[ITEMS[b.it.item].kind] ?? 9) || ITEMS[a.it.item].name.localeCompare(ITEMS[b.it.item].name, "th"));
    return out;
  };
  /** เกรด T ของอุปกรณ์ (เรียงสูง→ต่ำ): ของดรอปบอส = สูงสุด · ไม่ใช่อุปกรณ์ = ท้ายสุด */
  const tierNum = (id: string): number => { if (!EQUIP[id]) return -1; if (BOSS_DROP_DEFS.some((d) => d.item === id)) return 999; if (isWbw(id)) return 998; return Number(/\d+/.exec(tierOf(id))?.[0] ?? 0); };
  const countOf = (kind: BagTabKind | null) => cells().filter((c) => itemInTab(ITEMS[c.it.item], kind)).length;
  const canPick = (c: Cell) => { const def = ITEMS[c.it.item], eq = EQUIP[c.it.item]; return !!hooks.onDiscard && !isLocked(c.it.item, c.ref?.id) && !!def && def.kind !== "quest" && !def.charBound && (!eq || !!c.ref); };
  const eqRef = (k: SlotKey): { item: string; ref: ItemRef | null } | null => { const id = stats?.equip?.[k]; return id ? { item: id, ref: stats?.equipInst?.[k] ?? null } : null; };
  // ---------- เทียบกับของที่สวมอยู่ (ลูกศรเขียว ▲ ดีกว่า · แดง ▼ แย่กว่า) ----------
  const cmpCtx = () => ({ level: stats?.level ?? 1, equip: (stats?.equip ?? {}) as Record<string, string>, equipInst: stats?.equipInst as never });
  const cmpOf = (item: string, ref: ItemRef | null): CompareResult | null => { try { return stats ? compareRows({ item, ref, ctx: cmpCtx() as never }) : null; } catch { return null; } };
  /** น้ำหนักค่าเพื่อสรุปว่าชิ้นนี้ "ดีกว่า/แย่กว่า" โดยรวม (ค่าหลักของชิ้น + โบนัสค่าพลัง) · ชนิดค่าที่ไม่รู้จัก = 1 */
  const W: Record<string, number> = { ATK: 1, MATK: 1, DEF: 1, MDEF: 1, "MAX HP": 0.1, MAXHP: 0.1, "MAX SP": 0.2, MAXSP: 0.2, FLEE: 1, HIT: 0.5, CRIT: 2, STR: 3, AGI: 3, VIT: 3, INT: 3, DEX: 3, LUK: 3 };
  /** +1 ดีกว่าของที่สวมอยู่ · −1 แย่กว่า · 0 เท่ากัน/เทียบไม่ได้ (ช่องว่าง = ดีกว่าเสมอถ้ามีค่า) */
  const verdictOf = (item: string, ref: ItemRef | null): 1 | -1 | 0 => {
    if (!EQUIP[item]) return 0;
    const r = cmpOf(item, ref); if (!r) return 0;
    const score = r.rows.reduce((a, x) => a + (x.now - x.old) * (W[x.label.toUpperCase()] ?? 1), 0);
    return score > 0.0001 ? 1 : score < -0.0001 ? -1 : 0;
  };
  const arrowBadge = (v: 1 | -1) => h("span", `position:absolute;right:3px;top:3px;width:17px;height:17px;border-radius:5px;background:#000000b8;display:grid;place-items:center;font-size:11px;font-weight:900;line-height:1;color:${v > 0 ? "#5fe07a" : "#ff6b6b"};border:1px solid ${v > 0 ? "#2f8a45" : "#a03030"}`, v > 0 ? "▲" : "▼");
  const bagGear = () => cells().filter((c) => !!c.ref).length;

  // ---------- ชิ้นส่วนหน้าจอ ----------
  const lockIcon = () => svg("0 0 20 20", '<rect x="4" y="9" width="12" height="8" rx="2" fill="#f0c75a"/><path d="M7 9V7a3 3 0 0 1 6 0v2" stroke="#f0c75a" stroke-width="2" fill="none"/>', "width:14px;height:14px");

  function slotBtn(size: Css, border: string, ring: string, c: { item: string; ref: ItemRef | null; count?: number; locked?: boolean; label: string }, extra: Node[] = [], onclick?: () => void): HTMLButtonElement {
    const def = ITEMS[c.item], ico = slotIcon(def);
    const b = cls(h("button", `position:relative;${size};padding:0;border-radius:10px;border:3px solid ${border};background:${slotBg(c.item, c.ref?.roll?.q) ?? "#3a1a1e"};box-shadow:${ring};overflow:hidden`), "slot");   // พื้นหลังสีตามคุณภาพ (ui/rarityBg.ts)
    b.type = "button"; b.setAttribute("aria-label", c.label); b.title = c.label;
    if (ico.iconUrl) {
      const im = h("img", `position:absolute;left:8%;top:6%;width:84%;height:84%;object-fit:contain${ico.pixel ? ";image-rendering:pixelated" : ""}`); im.src = ico.iconUrl; if (ico.iconSrcset) im.srcset = ico.iconSrcset; im.alt = ""; im.draggable = false; b.append(im);
    } else b.append(h("span", "position:absolute;inset:3px;display:grid;place-items:center;text-align:center;font-size:10px;line-height:1.1;color:#f6ead0;overflow:hidden", def?.name ?? c.item));
    for (const n of extra) b.append(n);
    gachaFrame(b, c.item);   // ของกาชา: กรอบตามระดับ · ตำนานทองวิบวับ
    if (c.locked) b.append(h("span", "position:absolute;right:3px;top:22px;display:grid", lockIcon()));
    const lv = EQUIP[c.item]?.level;
    if (lv) b.append(h("span", "position:absolute;left:50%;bottom:2px;transform:translateX(-50%);padding:0 5px;border-radius:6px;background:#000000b0;color:#fff;font-size:10px;font-weight:800;line-height:1.35;white-space:nowrap;font-variant-numeric:tabular-nums", `Lv.${lv}`));
    if (c.ref && c.ref.enhance > 0) b.append(h("span", "position:absolute;left:3px;top:2px;padding:0 4px;border-radius:6px;background:#000000b0;color:#ffe08a;font-size:10px;font-weight:800;line-height:1.4", `+${c.ref.enhance}`));
    if (onclick) b.onclick = onclick;
    return b;
  }

  function pillTab(label: string, count: number, on: boolean, hgt: number, fs: number, go: () => void): HTMLButtonElement {
    const b = h("button", on
      ? `flex-shrink:0;height:${hgt}px;padding:0 14px;border-radius:999px;border:2px solid #f0c75a;background:#8e1c1c;color:#f8d77a;font-size:${fs}px;font-weight:800;display:flex;align-items:center;gap:6px;box-shadow:0 2px 0 #4a0f0a`
      : `flex-shrink:0;height:${hgt}px;padding:0 14px;border-radius:999px;border:2px solid #c9922f;background:#fffaf0;color:#5a1a0a;font-size:${fs}px;font-weight:800;display:flex;align-items:center;gap:6px`,
      label, h("span", `min-width:18px;padding:0 5px;border-radius:999px;background:${on ? "#f8d77a" : "#efdcb6"};color:${on ? "#5a1a0a" : "#7a5a40"};font-size:11px;line-height:1.5`, String(count)));
    b.type = "button"; b.setAttribute("role", "tab"); b.setAttribute("aria-selected", String(on)); b.onclick = go; return b;
  }
  const RED = (hgt: number) => `height:${hgt}px;padding:0 16px;border:2px solid #f0c75a;border-radius:10px;background:#b3211a;color:#ffe08a;font-size:15px;font-weight:800;text-shadow:0 1px 0 #3d0b07;box-shadow:0 0 0 2px #4a0f0a,0 3px 0 2px #4a0f0a;white-space:nowrap`;
  const SOFT = (hgt: number, fs = 14) => `height:${hgt}px;padding:0 14px;border:2px solid #c9922f;border-radius:10px;background:#efdcb6;color:#5a1a0a;font-size:${fs}px;font-weight:800;white-space:nowrap`;
  const btn = (css: Css, label: string, go: () => void, c = "lift"): HTMLButtonElement => { const b = cls(h("button", css, label), c); b.type = "button"; b.onclick = go; return b; };

  /** มือถือ/จอสัมผัส: แตะอุปกรณ์ = เปิดแผ่นข้อมูล (ทูลทิปเต็ม + ปุ่ม) แทนการชี้ด้วยเมาส์ · ไม่ใช่จอสัมผัส/ของไม่ใช่อุปกรณ์ = ไม่เปิด (ใช้การ์ดรายละเอียดด้านล่าง) */
  function openSheet(item: string, ref: ItemRef | null, slot: SlotKey | null) {
    const eq = EQUIP[item]; if (!eq) return;
    const acts: SheetAction[] = [];
    if (slot) acts.push({ label: "ถอด", main: true, run: () => { hooks.onUnequip(slot); sel = null; renderDetail(); } });
    else {
      const locked = isLocked(item, ref?.id);
      acts.push({ label: "สวมใส่", main: true, run: () => hooks.onEquip(item, ref?.id) });
      acts.push({ label: locked ? "ปลดล็อก" : "ล็อก (กันขาย)", run: () => { toggleLocked(item, ref?.id); renderGrid(); renderDetail(); } });
    }
    if (ref && hooks.onEnhance && enhanceTableOf(eq.slot) !== null) acts.push({ label: "ตีบวก", tone: "enhance", run: () => hooks.onEnhance!(ref.id) });
    if (!slot && ref && hooks.onDiscard && !isLocked(item, ref.id)) acts.push({ label: "ทิ้ง", run: async () => { const def = ITEMS[item]; const n = await askDiscard(itemLabel(def.name, ref.enhance, ref.element), 1, ref.enhance > 0 ? `ชิ้นนี้ตีบวก +${ref.enhance} แล้ว` : ""); if (n > 0) { hooks.onDiscard!(item, n, ref.id); sel = null; } } });
    openItemSheet({ item, ref, hint: "" }, acts);
  }

  // ---------- วาดส่วนที่เปลี่ยนบ่อย ----------
  function renderTabs() {
    const hgt = mode === "pc" ? 36 : mode === "mobile" ? 34 : 28, fs = mode === "pc" ? 14 : mode === "mobile" ? 13 : 12;
    const kids: HTMLElement[] = TABS.map((t, i) => pillTab(t.name, countOf(t.kind), tab === i, hgt, fs, () => { tab = i; renderTabs(); renderGrid(); }));
    if (hooks.onEnhanceWin) {   // ปุ่มทองใหญ่ "ตีบวก" ต่อท้ายแท็บ (ผู้ใช้สั่ง 2026-10-20)
      const eb = h("button", `flex:none;height:${hgt + 4}px;padding:0 ${Math.round(fs * 1.6)}px;margin-left:${mode === "pc" ? 10 : 4}px;border-radius:${hgt}px;border:2px solid #8a5a10;background:linear-gradient(#fff3b0,#f2c24a 50%,#d38d14);color:#5a2a00;font:800 ${fs + 3}px/1 var(--font-ui,Sarabun),sans-serif;letter-spacing:.02em;cursor:pointer;box-shadow:0 2px 0 #7a4a08,0 0 8px rgba(255,200,60,.55),inset 0 1px 0 #fffbe0;text-shadow:0 1px 0 #fff3c0`, "⚒ ตีบวก") as HTMLButtonElement;
      eb.type = "button"; eb.title = "เปิดหน้าตีบวก / หลอม"; eb.onclick = () => hooks.onEnhanceWin!();
      kids.push(eb);
    }
    if (hooks.onBuyPotion && mode === "pc") {   // ปุ่มทองใหญ่ "ซื้อยา" (ผู้ใช้สั่ง 2026-10-21) · หน้าตาเดียวกับปุ่มตีบวก · มือถือ/แนวนอนอยู่แถวเครื่องมือ (toolsRow) เพราะแถวแท็บเลื่อนข้างจนมองไม่เห็น
      const pb = h("button", `flex:none;height:${hgt + 4}px;padding:0 ${Math.round(fs * 1.6)}px;margin-left:${mode === "pc" ? 10 : 4}px;border-radius:${hgt}px;border:2px solid #8a5a10;background:linear-gradient(#fff3b0,#f2c24a 50%,#d38d14);color:#5a2a00;font:800 ${fs + 3}px/1 var(--font-ui,Sarabun),sans-serif;letter-spacing:.02em;cursor:pointer;box-shadow:0 2px 0 #7a4a08,0 0 8px rgba(255,200,60,.55),inset 0 1px 0 #fffbe0;text-shadow:0 1px 0 #fff3c0`, "🧪 ซื้อยา") as HTMLButtonElement;
      pb.type = "button"; pb.title = "เปิดร้านแม่ค้ายา (ซื้อยา)"; pb.onclick = () => hooks.onBuyPotion!();
      kids.push(pb);
    }
    patchChildren(refs.tabs, kids);
  }
  function renderGrid() {
    const cols = mode === "pc" ? 10 : mode === "mobile" ? 5 : 7, gap = mode === "pc" ? 8 : mode === "mobile" ? 6 : 4, countFs = mode === "pc" ? 11 : mode === "mobile" ? 10 : 9;
    const list = shown();
    const g = refs.grid, kids: Element[] = [];
    for (const c of list) {
      const def = ITEMS[c.it.item], [, rc] = rarOf(c.ref), on = sel === c.key && !pickMode, isPicked = pickMode && picked.has(c.key);
      const n = !c.ref && c.it.count > 1 ? c.it.count : 0;
      const extra: Node[] = [];
      if (n) extra.push(h("span", `position:absolute;right:2px;bottom:2px;padding:0 4px;border-radius:6px;background:#000000b0;color:#fff;font-size:${countFs}px;font-weight:800;line-height:1.4;font-variant-numeric:tabular-nums`, n >= 10000 ? `x${Math.floor(n / 100) / 10}k` : `x${n.toLocaleString("en-US")}`));
      if (isPicked) extra.push(h("span", "position:absolute;inset:0;background:#8e1c1c66;display:flex;align-items:flex-start;justify-content:flex-end;padding:3px", h("span", "width:22px;height:22px;border-radius:50%;background:#b3211a;border:2px solid #f0c75a;display:flex;align-items:center;justify-content:center", svg("0 0 20 20", '<path d="M4.5 10.5l3.5 3.5 7.5-8" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" fill="none"/>', "width:70%;height:70%"))));
      const dim = pickMode && !canPick(c);
      const vd = c.ref || EQUIP[c.it.item] ? verdictOf(c.it.item, c.ref) : 0;
      if (vd) extra.push(arrowBadge(vd));
      if (dim) extra.push(h("span", "position:absolute;inset:0;background:#f6ead0b8"));
      if (pickMode && !isPicked && !dim) extra.push(h("span", "position:absolute;right:4px;top:4px;width:20px;height:20px;border-radius:50%;border:2px solid #f6ead0;background:#00000055"));
      const label = c.ref ? itemLabel(def.name, c.ref.enhance, c.ref.element) : `${def.name}${n ? ` จำนวน ${n}` : ""}`;
      const sb = slotBtn("width:100%;aspect-ratio:1/1", !c.ref?.roll?.q && def.mall ? "#e0a82e" : rc,   // ของมอลล์ = กรอบทอง
        on ? "0 0 0 3px #f0c75a, 0 0 12px 2px #f0c75a" : "0 2px 0 #00000040", { item: c.it.item, ref: c.ref, locked: isLocked(c.it.item, c.ref?.id), label }, extra, () => {
        if (pickMode) { if (!canPick(c)) return; if (picked.has(c.key)) picked.delete(c.key); else picked.add(c.key); renderGrid(); renderMode(); return; }
        sel = c.key; renderGrid(); renderDetail(); openSheet(c.it.item, c.ref, null);
      });
      attachItemTooltip(sb, () => ({ item: c.it.item, ref: c.ref }));
      sigAttr(sb, [c.key, c.ref ?? c.it.count]);   // ช่องที่คงไว้ (patchChildren) ข้อมูลตรงกับปุ่ม/ทูลทิปเดิม
      kids.push(sb);
    }
    const minCells = mode === "pc" ? 40 : mode === "mobile" ? 40 : 28;
    for (let i = list.length; i < Math.max(minCells, Math.ceil(list.length / cols) * cols); i++) { const em = h("div", "aspect-ratio:1/1;border-radius:10px;background:#eadcbd;border:2px solid #d8c49c;box-shadow:inset 0 2px 4px #00000018"); em.setAttribute("aria-hidden", "true"); kids.push(em); }
    patchChildren(g, kids);
    g.style.gap = `${gap}px`;
    renderCap();
  }
  capRefresh = () => { try { renderCap(); } catch { /* ยังไม่ได้วาดหน้ากระเป๋า */ } };
  function renderCap() {
    const n = bagGear();
    const max = gearBagMax(vipUntil > Date.now(), bagPacks);
    refs.used.textContent = `${n} / ${max} ช่อง`; refs.capFill.style.width = `${Math.min(100, Math.round((n / max) * 100))}%`;
  }

  function detailInfo(): { item: string; ref: ItemRef | null; key: string; equippedSlot: SlotKey | null; count: number } | null {
    if (!sel) return null;
    if (sel.startsWith("eq:")) { const s = sel.slice(3) as SlotKey, e = eqRef(s); return e ? { item: e.item, ref: e.ref, key: sel, equippedSlot: s, count: 1 } : null; }
    const { id, inst } = splitKey(sel), it = items.find((x) => x.item === id);
    if (!it || !ITEMS[id]) return null;
    const ref = inst ? it.inst?.find((r) => r.id === inst) ?? null : null;
    if (inst && !ref) return null;
    return { item: id, ref, key: sel, equippedSlot: null, count: it.count };
  }
  function renderDetail() {
    const box = refs.detail;
    const d = detailInfo(), land = mode === "land", pc = mode === "pc";
    if (!d) { sel = null; box.style.display = "flex"; patchChildren(box, [h("div", `color:#7a5a40;font-size:${land ? 11 : 13}px;padding:${land ? 4 : 8}px`, "แตะไอเทมหรืออุปกรณ์เพื่อดูรายละเอียด")]); return; }
    const def = ITEMS[d.item], eq = EQUIP[d.item], [rn, rc] = rarOf(d.ref);
    const iconSz = pc ? 80 : land ? 42 : 56;
    const row = h("div", `display:flex;gap:12px;flex:1;min-width:0`);
    const ico = slotIcon(def);
    const ib = h("div", `width:${iconSz}px;height:${iconSz}px;flex-shrink:0;border-radius:12px;border:3px solid ${rc};background:#3a1a1e;position:relative;overflow:hidden`);
    gachaFrame(ib, d.item);
    if (ico.iconUrl) { const im = h("img", `position:absolute;left:8%;top:8%;width:84%;height:84%;object-fit:contain${ico.pixel ? ";image-rendering:pixelated" : ""}`); im.src = ico.iconUrl; if (ico.iconSrcset) im.srcset = ico.iconSrcset; im.alt = ""; ib.append(im); }
    const chips = h("div", "display:flex;gap:6px;flex-wrap:wrap");
    const chip = (t: string, bg: string, fg: string) => h("span", `height:20px;padding:0 8px;border-radius:999px;background:${bg};color:${fg};font-size:11px;font-weight:800;display:flex;align-items:center`, t);
    chips.append(chip(d.ref || eq ? rn : "ปกติ", d.ref || eq ? rc : RAR[0][1], "#fff"), chip(d.equippedSlot ? `สวมอยู่ · ${EQ_ORDER.find((s) => s.key === d.equippedSlot)?.label ?? ""}` : KIND_TH[def.kind] ?? "", "#efdcb6", "#5a1a0a"));
    const el = d.ref?.element ? `ธาตุ${ELEMENT_NAME[d.ref.element]}` : "";
    const lines: string[] = [];
    if (d.ref && d.ref.enhance > 0) lines.push(`ตีบวก +${d.ref.enhance}`);
    if (el) lines.push(el);
    const desc = noteOf(d.item);
    const info = h("div", "display:flex;flex-direction:column;gap:3px;min-width:0",
      h("strong", `font-size:${land ? 15 : 17}px;line-height:1.2;${land ? "white-space:nowrap;overflow:hidden;text-overflow:ellipsis" : "overflow-wrap:anywhere"}`, d.ref ? itemLabel(def.name, d.ref.enhance, d.ref.element) : def.name), chips,
      !land && desc ? h("span", "font-size:13px;color:#4a2a1a;overflow-wrap:anywhere", [...lines, desc].join(" · ")) : null,
      !land && d.ref?.roll?.x.length ? h("span", `font-size:13px;font-weight:700;color:${rc};overflow-wrap:anywhere`, `ออฟเสริม: ${d.ref.roll.x.map((l) => rollLineText(l)).join(" · ")}`) : null,
      cardFxOf(d.item) ? h("span", "font-size:13px;font-weight:700;color:#2f6b1f;overflow-wrap:anywhere", cardFxOf(d.item)) : null,   // การ์ด: แสดงความสามารถในกระเป๋าเลย ไม่ต้องเปิดสมุด (ผู้เล่นขอ 2026-11-04)
      wingBonusOf(d.item) ? h("span", "font-size:13px;font-weight:700;color:#7a3d0a;overflow-wrap:anywhere", wingBonusOf(d.item)) : h("span", "font-size:12px;color:#7a5a40", d.equippedSlot ? "" : d.ref ? "" : `มีอยู่ ${d.count.toLocaleString("en-US")} ชิ้น`));   // ปีกกาชา: แสดงโบนัสที่ได้ตอนสวมแทนจำนวน (ผู้ใช้สั่ง 2026-10-22)
    row.append(ib, info);
    if (d.item === SPW_ITEM && hooks.onSpwColor) {   // ปีก Siam Pass: เลือกสี 6 สี (ฟรี เปลี่ยนได้ทุกเมื่อ · แตะ = สวมสีนั้น)
      const cur = hooks.spwWorn?.() ?? null;
      const sw = h("div", "display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-top:3px", h("span", "font-size:12px;font-weight:800;color:#7a3d0a", cur ? `สีปีก: ${SPW_COLOR_INFO[cur].th}` : "เลือกสีปีก (แตะเพื่อสวม):"));
      for (const c of SPW_COLORS) {
        const ci = SPW_COLOR_INFO[c], on = c === cur;
        const b = h("button", `width:${land ? 24 : 28}px;height:${land ? 24 : 28}px;border-radius:50%;padding:0;cursor:pointer;background:${c === "black" ? "radial-gradient(circle at 35% 30%,#ff7a3a,#3a1010 45%,#120404)" : `radial-gradient(circle at 35% 30%,${ci.light},${ci.main} 60%)`};border:${on ? "3px solid #7a1a0c" : "2px solid #e2c88e"};box-shadow:${on ? "0 0 0 2px #fbe6a0" : "none"}`);
        b.setAttribute("aria-label", `สี${ci.th}`); b.title = ci.th; b.setAttribute("aria-pressed", String(on));
        b.addEventListener("click", (e) => { e.stopPropagation(); if (!on) hooks.onSpwColor!(c); });
        sw.append(b);
      }
      info.append(sw);
    }
    if (d.item === SW2_ITEM && hooks.onSw2Color) {   // ปีกสายน้ำ: เลือกสี 4 สี (ฟรี เปลี่ยนได้ทุกเมื่อ · แตะ = สวมสีนั้น)
      const cur = hooks.sw2Worn?.() ?? null;
      const sw = h("div", "display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-top:3px", h("span", "font-size:12px;font-weight:800;color:#7a3d0a", cur ? `สีปีก: ${SW2_COLOR_INFO[cur].th}` : "เลือกสีปีก (แตะเพื่อสวม):"));
      for (const c of SW2_COLORS) {
        const ci = SW2_COLOR_INFO[c], on = c === cur;
        const b = h("button", `width:${land ? 24 : 28}px;height:${land ? 24 : 28}px;border-radius:50%;padding:0;cursor:pointer;background:radial-gradient(circle at 35% 30%,${ci.c[1]},${ci.c[0]} 55%,${ci.c[2]});border:${on ? "3px solid #7a1a0c" : "2px solid #e2c88e"};box-shadow:${on ? "0 0 0 2px #fbe6a0" : "none"}`);
        b.setAttribute("aria-label", `สี${ci.th}`); b.title = ci.th; b.setAttribute("aria-pressed", String(on));
        b.addEventListener("click", (e) => { e.stopPropagation(); if (!on) hooks.onSw2Color!(c); });
        sw.append(b);
      }
      info.append(sw);
    }
    // เทียบกับของที่สวมอยู่ (เฉพาะอุปกรณ์ในกระเป๋า): ชิปแต่ละค่า ▲เขียว/▼แดง
    const cmp = !d.equippedSlot && eq ? cmpOf(d.item, d.ref) : null;
    if (cmp && !land) {
      const box2 = h("div", "display:flex;flex-wrap:wrap;gap:4px 6px;align-items:center;margin-top:2px", h("span", "font-size:12px;color:#7a5a40", `เทียบกับ${cmp.oldName ? ` ${cmp.oldName}` : "ช่องว่าง"}:`));
      for (const r of cmp.rows) {
        const df = Math.round((r.now - r.old) * 100) / 100; if (df === 0) continue;
        box2.append(h("span", `height:20px;padding:0 7px;border-radius:999px;font-size:11px;font-weight:800;display:flex;align-items:center;gap:3px;background:${df > 0 ? "#e3f6e6" : "#fde4e4"};color:${df > 0 ? "#1f7a36" : "#b3211a"};border:1px solid ${df > 0 ? "#8fd19e" : "#f0a0a0"}`, `${df > 0 ? "▲" : "▼"} ${r.label} ${Math.abs(df)}${r.unit}`));
      }
      if (box2.childElementCount > 1) info.append(box2);
    }
    const acts = h("div", "display:flex;gap:8px;align-items:center;flex-wrap:wrap;justify-content:flex-end");
    const bh = land ? 34 : 40;
    if (!d.equippedSlot && !d.ref && usable(d.item)) acts.append(btn(RED(bh), toggleItem(d.item) && wornOf(d.item) ? "ถอด" : "ใช้", () => hooks.onUse(d.item)));
    if (!d.equippedSlot && !d.ref && ITEMS[d.item]?.box && d.count > 1) { const k = Math.min(10, d.count); acts.append(btn(RED(bh), `เปิด ×${k}`, () => hooks.onUse(d.item, undefined, k))); }   // กล่องสุ่ม: เปิดทีละหลายใบ (ผู้เล่นขอ 2026-10-28)   // ของแต่งตัว: กดซ้ำ = ถอด (server สลับ)
    if (!d.equippedSlot && eq) acts.append(btn(RED(bh), "สวมใส่", () => hooks.onEquip(d.item, d.ref?.id)));
    if (d.equippedSlot) acts.append(btn(RED(bh), "ถอด", () => { hooks.onUnequip(d.equippedSlot!); sel = null; renderDetail(); }));
    if (d.ref && eq && hooks.onEnhance && enhanceTableOf(eq.slot) !== null) acts.append(btn(SOFT(bh), "ตีบวก", () => hooks.onEnhance!(d.ref!.id)));
    if (!d.equippedSlot) {
      const lockedNow = isLocked(d.item, d.ref?.id);
      acts.append(btn(SOFT(bh), lockedNow ? "ปลดล็อก" : "ล็อก", () => { toggleLocked(d.item, d.ref?.id); renderGrid(); renderDetail(); }));
      if (canAddHotkey(d.item)) acts.append(btn(SOFT(bh), "เพิ่ม hotkey", () => openHotkeyPicker(d.item)));
      if (hooks.onDiscard && def.kind !== "quest" && !def.charBound && (!eq || d.ref) && !lockedNow) {   // charBound: ของผูกตัวละครทิ้งไม่ได้
        acts.append(btn(`height:${bh}px;padding:0 12px;border:2px solid #b3211a;border-radius:10px;background:#fffaf0;color:#b3211a;font-size:14px;font-weight:800;white-space:nowrap`, "ทิ้ง", async () => {
          const n = await askDiscard(d.ref ? itemLabel(def.name, d.ref.enhance, d.ref.element) : def.name, d.ref ? 1 : d.count, d.ref && d.ref.enhance > 0 ? `ชิ้นนี้ตีบวก +${d.ref.enhance} แล้ว` : "");
          if (n > 0) { hooks.onDiscard!(d.item, n, d.ref?.id); sel = null; }
        }));
      }
    }
    box.style.display = "flex";
    sigAttr(acts, [d, wornOf(d.item), d.item === SPW_ITEM ? hooks.spwWorn?.() ?? null : d.item === SW2_ITEM ? hooks.sw2Worn?.() ?? null : null]);   // ปุ่มที่คงไว้ใช้ d เดิม = ต้องเป็นข้อมูลเดียวกัน
    patchChildren(box, [row, acts]);
  }
  function renderMode() {
    const bar = refs.mode; bar.replaceChildren();
    if (!pickMode) { bar.style.display = "none"; return; }
    bar.style.display = "flex";
    const rows = shownPicked();
    bar.append(h("div", "flex:1;min-width:160px;display:flex;flex-direction:column", h("strong", "font-size:16px", `ทิ้ง · เลือกแล้ว ${rows.length} รายการ`), h("span", "font-size:13px;color:#6d4a33", "แตะไอเทมเพื่อเลือก/ยกเลิก · ของที่ล็อกไว้เลือกไม่ได้")),
      btn(SOFT(mode === "land" ? 34 : 40), "ยกเลิก", () => { pickMode = false; picked.clear(); renderGrid(); renderMode(); refreshTools(); }),
      btn(RED(mode === "land" ? 34 : 40), "ทิ้งที่เลือก", async () => {
        const rs = shownPicked(); if (!rs.length) return;
        if (!(await askDiscardMany(rs.map((c) => ({ name: ITEMS[c.it.item].name, count: c.ref ? 1 : c.it.count }))))) return;
        for (const c of rs) hooks.onDiscard?.(c.it.item, c.ref ? 1 : c.it.count, c.ref?.id);
        pickMode = false; picked.clear(); renderGrid(); renderMode(); refreshTools();
      }));
  }
  const shownPicked = () => cells().filter((c) => picked.has(c.key));
  function refreshTools() {
    const pb = refs.pickBtn; if (!pb) return;
    pb.style.cssText = pickMode ? pb.dataset.on! : pb.dataset.off!; pb.setAttribute("aria-pressed", String(pickMode));
  }

  // ---------- อุปกรณ์ที่สวมใส่ ----------
  const frames: HTMLCanvasElement[] = []; let fi = 0, charCv: HTMLCanvasElement | null = null, raysEl: HTMLElement | null = null, raysMode: Mode | null = null;
  const PW = 128, PH = 112, PFEET = 14;   // ภาพตัวละครจริง: กว้างพอปีก/สัตว์ขี่ (ผู้เล่นขอให้เห็นสกินที่ใส่ 2026-11-02)
  let live = false, cvW = 0, cvH = 0;
  const sizeLive = () => { if (!charCv) return; charCv.width = PW; charCv.height = PH; const s = Math.min(cvW / PW, (cvH * 1.25) / PH); charCv.style.width = `${Math.round(PW * s)}px`; charCv.style.height = `${Math.round(PH * s)}px`; };
  const drawLive = () => {
    if (!hooks.portrait || !charCv || root.hidden) return;
    hooks.portrait(PW, PH, PFEET, (img) => { const g = charCv?.getContext("2d"); if (!g || !charCv) return; if (!live || charCv.width !== PW) { live = true; sizeLive(); } g.clearRect(0, 0, PW, PH); g.drawImage(img, 0, 0); });
  };
  if (hooks.portrait) window.setInterval(drawLive, calm() ? 600 : 250);   // ถ่ายจากฉากเฉพาะตอนกระเป๋าเปิด (root.hidden = ข้าม) · ภาพเล็ก 128×112 ไม่หนักเครื่อง
  const drawChar = () => { if (live) return; const f = frames[fi % Math.max(1, frames.length)]; const g = charCv?.getContext("2d"); if (f && g && charCv) { g.clearRect(0, 0, 64, 64); g.drawImage(f, 0, 0); } };
  if (idleDirs(hooks.look.gender).includes("south")) {
    let loaded = 0;
    for (let i = 0; i < IDLE_FRAMES; i++) { const img = new Image(); img.onload = () => { frames[i] = recolorSprite(img, hooks.look); if (++loaded === IDLE_FRAMES || i === 0) drawChar(); }; img.src = `/${idleFrameUrl(hooks.look.gender, "south", i)}`; }
    if (!calm()) window.setInterval(() => { if (root.hidden || !frames.length) return; fi = (fi + 1) % IDLE_FRAMES; drawChar(); }, 1000 / IDLE_FPS);
  }
  function renderEquip() {
    const small = mode === "land", sz = small ? 40 : 54, gap = small ? 5 : 6;
    const col = (side: "L" | "R") => {
      const c = h("div", `display:flex;flex-direction:column;gap:${gap}px;align-items:center`);
      for (const s of EQ_ORDER.filter((x) => x.side === side)) {
        const twoH = s.key === "shield" && !eqRef("shield") && isTwoHanded(eqRef("weapon")?.item);   // ปืนยาว/ดาบคู่: ช่องโล่แสดงอาวุธเดียวกัน (จาง)
        const e = twoH ? eqRef("weapon") : eqRef(s.key), on = sel === `eq:${s.key}`;
        const wrap = h("div", "display:flex;flex-direction:column;align-items:center;gap:1px");
        if (e) {
          const rc = (e.ref?.roll?.q ?? 0) > 0 ? rarOf(e.ref)[1] : null;   // ของมีคุณภาพ: กรอบช่องที่สวมเป็นสีตามคุณภาพ (ม่วง/ฟ้า/ส้ม/เขียว) · ธรรมดา = ทองเดิม
          const eb = slotBtn(`width:${sz}px;height:${sz}px`, rc ?? "#ffd23f", on ? `0 0 0 3px #fff3b0, 0 0 14px 3px ${rc ?? "#ffd23f"}` : rc ? `0 0 0 2px ${rc}, 0 0 10px 1px ${rc}99` : "0 0 0 2px #b8860b, 0 0 10px 1px #ffd23f99", { item: e.item, ref: e.ref, label: `${s.label} ${ITEMS[e.item]?.name ?? e.item}` }, [], () => { sel = `eq:${s.key}`; pickMode = false; picked.clear(); renderGrid(); renderDetail(); renderMode(); renderEquip(); openSheet(e.item, e.ref, s.key); });
          attachItemTooltip(eb, () => ({ item: e.item, ref: e.ref, ...(twoH ? { hint: "อาวุธสองมือ (ใช้ช่องโล่ด้วย)" } : {}) }));
          if (twoH) { eb.style.opacity = ".55"; eb.style.pointerEvents = "none"; eb.setAttribute("aria-label", `${s.label}: ใช้สองมือ`); }
          sigAttr(eb, [e, ITEMS[e.item]?.icon ?? ""]);
          wrap.append(eb);
        } else {
          const em = h("div", `width:${sz}px;height:${sz}px;border-radius:10px;border:2px dashed #c9b38a;background:#efe2c4;display:flex;align-items:center;justify-content:center`, svg("0 0 20 20", '<path d="M10 5v10M5 10h10" stroke="#c9b38a" stroke-width="2.4" stroke-linecap="round"/>', "width:40%;height:40%"));
          em.setAttribute("aria-label", `${s.label} ว่าง`); wrap.append(em);
        }
        if (!small) wrap.append(h("span", "font-size:11px;font-weight:700;color:#6d4a33;white-space:nowrap", s.label));
        c.append(wrap);
      }
      return c;
    };
    // ภาพตัวละคร: ใช้ช่อง/canvas เดิมต่อ (สร้างใหม่ = ว่างจนกว่า snapshot รอบถัดไปจะมา = ตัวละคร+ปีกกระพริบทุกครั้งที่ค่าพลังเปลี่ยน) · สร้างใหม่เฉพาะเมื่อเปลี่ยนขนาดหน้าจอ (mode)
    if (!raysEl || raysMode !== mode) {
      raysMode = mode;
      const rw = mode === "pc" ? 220 : mode === "mobile" ? 150 : 72, ch = mode === "pc" ? 150 : mode === "mobile" ? 128 : 84;
      raysEl = cls(h("div", `width:${rw}px;position:relative;border-radius:${small ? 8 : 12}px;border:2px solid #e2c88e;overflow:hidden;display:flex;align-items:flex-end;justify-content:center;padding-bottom:${small ? 12 : 22}px`,
        h("span", `position:absolute;bottom:${small ? 6 : 12}px;left:50%;width:${small ? 56 : 120}px;height:${small ? 12 : 22}px;margin-left:${small ? -28 : -60}px;border-radius:50%;background:#c99840;box-shadow:inset 0 -4px 0 #8a5f1c`)), "rays");
      charCv = document.createElement("canvas"); charCv.width = 64; charCv.height = 64; charCv.style.cssText = `position:relative;height:${ch}px;width:${ch}px;image-rendering:pixelated`; charCv.setAttribute("role", "img"); charCv.setAttribute("aria-label", "ตัวละครที่สวมอุปกรณ์");
      cvW = rw - 8; cvH = ch; if (live) sizeLive();
      raysEl.append(charCv); if (live) drawLive(); else drawChar();   // สร้างช่องใหม่: วาดทันที ไม่รอรอบถัดไป
    }
    patchChildren(refs.slotsEq, [col("L"), raysEl, col("R")]);
    refs.slotsEq.style.gap = small ? "6px" : "10px";
    refs.worn.textContent = String(EQ_ORDER.filter((s) => eqRef(s.key)).length);
  }
  function renderStats() {
    const s = refs.stats, kids: Element[] = [];
    if (!stats) { s.replaceChildren(); return; }
    const land = mode === "land", mob = mode === "mobile";
    for (const r of STAT_ROWS) {
      const f = format(r.cell, stats.derived, stats.maxHp, stats.maxSp);
      const row = h("div", `display:flex;align-items:center;gap:6px;font-size:${land ? 11 : mob ? 12 : 13}px;min-height:${land ? 21 : 24}px`);
      const im = h("img", `width:${land ? 16 : 20}px;height:${land ? 16 : 20}px;object-fit:contain`); im.src = `${A}${r.icon}.png`; im.alt = ""; im.draggable = false;
      row.append(im, h("strong", "flex:1", r.label), h("span", "font-weight:800;font-variant-numeric:tabular-nums;white-space:nowrap", f.text));
      row.title = DV_META[r.cell]?.tip ?? ""; kids.push(row);
    }
    patchChildren(s, kids);
  }
  function renderMoney() {
    refs.moneyT.textContent = formatMoney(money); refs.moneyT.parentElement!.title = `${Math.max(0, Math.floor(money)).toLocaleString("en-US")} เบี้ย (แตะเพื่อเปิดร้าน)`;
    refs.goldT.textContent = Math.max(0, Math.floor(gold)).toLocaleString("en-US");
  }

  // ---------- โครงหน้าต่างตามขนาด ----------
  function toolsRow(hgt: number, fs: number, wrapAll: boolean, autoOnly = false): HTMLElement {
    const row = h("div", `display:flex;gap:8px;align-items:center${wrapAll ? ";flex-wrap:wrap" : ""}`);
    const lab = h("label", `${wrapAll ? "flex:1 1 100%" : "flex:1"};min-width:0;position:relative;display:flex`);
    lab.append(h("span", "position:absolute;left:10px;top:50%;margin-top:-8px;width:16px;height:16px", svg("0 0 20 20", '<circle cx="9" cy="9" r="5.5" stroke="#7a5a40" stroke-width="2" fill="none"/><path d="M13.5 13.5L17 17" stroke="#7a5a40" stroke-width="2" stroke-linecap="round"/>', "width:16px;height:16px")));
    const inp = h("input", `width:100%;height:${hgt}px;padding:0 10px 0 32px;border:2px solid #c9922f;border-radius:10px;background:#fffaf0;color:#3f150e;font-size:${fs}px`); inp.type = "search"; inp.placeholder = "ค้นหาไอเทม"; inp.setAttribute("aria-label", "ค้นหาไอเทม"); inp.value = q;
    inp.oninput = () => { q = inp.value.trim(); renderGrid(); };
    lab.append(inp);
    const sel1 = h("select", `${wrapAll ? "flex:1;" : ""}height:${hgt}px;padding:0 8px;border:2px solid #c9922f;border-radius:10px;background:#fffaf0;color:#3f150e;font-size:${fs}px;font-weight:700`);
    sel1.setAttribute("aria-label", "จัดเรียง");
    for (const [v, t] of SORTS) { const o = h("option", "", t); o.value = v; sel1.append(o); }
    sel1.value = sort; sel1.onchange = () => { sort = sel1.value; renderGrid(); };
    const mk = (on: boolean): Css => on
      ? `height:${hgt}px;padding:0 12px;border:2px solid #f0c75a;border-radius:10px;background:#8e1c1c;color:#f8d77a;font-size:${fs}px;font-weight:800;display:flex;align-items:center;gap:6px;white-space:nowrap`
      : `height:${hgt}px;padding:0 12px;border:2px solid #c9922f;border-radius:10px;background:#efdcb6;color:#5a1a0a;font-size:${fs}px;font-weight:800;display:flex;align-items:center;gap:6px;white-space:nowrap`;
    const ico = (c: string) => svg("0 0 20 20", `<circle cx="10" cy="10" r="6.5" stroke="${c}" stroke-width="1.8" fill="none"/><path d="M10 6.5v7M12 8h-3a1.3 1.3 0 0 0 0 2.6h2a1.3 1.3 0 0 1 0 2.6H8" stroke="${c}" stroke-width="1.6" stroke-linecap="round" fill="none"/>`, "width:16px;height:16px");
    if (autoOnly) {   // มือถือ (ผู้ใช้สั่ง 2026-10-20): เหลือปุ่มเดียว "จัดเรียงอัตโนมัติ" แทนเมนูเลือกวิธีเรียง · กดอีกครั้ง = กลับตามที่ได้มา
      const ab = cls(h("button", mk(sort === "auto"), "จัดเรียงอัตโนมัติ"), "lift"); ab.type = "button"; ab.setAttribute("aria-pressed", String(sort === "auto"));
      ab.onclick = () => { sort = sort === "auto" ? "got" : "auto"; ab.style.cssText = mk(sort === "auto"); ab.setAttribute("aria-pressed", String(sort === "auto")); renderGrid(); };
      row.append(lab, ab);
    } else row.append(lab, sel1);
    if (hooks.onBuyPotion && wrapAll) {   // มือถือ/แนวนอน: ปุ่มทอง "ซื้อยา" ในแถวเครื่องมือ
      const gb = cls(h("button", `order:99;flex:1 1 100%;justify-content:center;height:${hgt + 4}px;padding:0 14px;border:2px solid #8a5a10;border-radius:${hgt}px;background:linear-gradient(#fff3b0,#f2c24a 50%,#d38d14);color:#5a2a00;font-size:${fs + 2}px;font-weight:800;display:flex;align-items:center;gap:6px;white-space:nowrap;cursor:pointer;box-shadow:0 2px 0 #7a4a08,0 0 8px rgba(255,200,60,.55),inset 0 1px 0 #fffbe0;text-shadow:0 1px 0 #fff3c0`, "🧪 ซื้อยา"), "lift");
      gb.type = "button"; gb.title = "เปิดร้านแม่ค้ายา (ซื้อยา)"; gb.onclick = () => hooks.onBuyPotion!();
      row.append(gb);
    }
    if (hooks.onSell) { const sb = cls(h("button", mk(false), ico("#5a1a0a"), "ขาย"), "lift"); sb.type = "button"; sb.title = "เปิดร้านแม่ค้ายา (ซื้อ/ขาย) จากที่ไหนก็ได้"; sb.onclick = () => hooks.onSell!(); row.append(sb); refs.sellBtn = sb; }
    if (hooks.onDiscard) {
      const trash = (c: string) => svg("0 0 20 20", `<path d="M4 6h12M8 6V4h4v2M6 6l1 10h6l1-10" stroke="${c}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`, "width:16px;height:16px");
      const pb = cls(h("button", mk(false), trash("#5a1a0a"), "ทิ้ง"), "lift"); pb.type = "button"; pb.title = "เลือกหลายชิ้นเพื่อทิ้ง";
      pb.dataset.off = mk(false); pb.dataset.on = mk(true);
      pb.onclick = () => { pickMode = !pickMode; picked.clear(); pb.replaceChildren(trash(pickMode ? "#f8d77a" : "#5a1a0a"), "ทิ้ง"); renderGrid(); renderMode(); refreshTools(); };
      pb.setAttribute("aria-pressed", "false"); row.append(pb); refs.pickBtn = pb;
    }
    return row;
  }
  function bottomRow(chip: number, iw: number, fs: number): HTMLElement {
    const row = h("div", "display:flex;align-items:center;gap:10px;flex-wrap:wrap");
    refs.used = h("span", "font-size:13px;font-weight:800;white-space:nowrap;font-variant-numeric:tabular-nums");
    refs.capFill = h("div", "width:0;height:100%;background:#3fa34d");
    row.append(h("div", "flex:1;min-width:150px;display:flex;align-items:center;gap:8px", refs.used, h("div", "flex:1;height:12px;border-radius:6px;background:#241010;border:2px solid #e6b54a;overflow:hidden", refs.capFill)));
    refs.moneyT = h("strong", `color:#ffe08a;font-size:${fs}px;font-variant-numeric:tabular-nums`);
    const mi = h("img", `width:${iw}px;height:auto`); mi.src = COWRIE; mi.alt = "เบี้ย";
    const mchip = cls(h("button", `display:flex;align-items:center;gap:6px;height:${chip}px;padding:0 12px 0 6px;background:#3d0b07;border:2px solid #e6b54a;border-radius:999px`, mi, refs.moneyT), "lift"); mchip.type = "button"; mchip.onclick = () => hooks.onMoney();
    refs.goldT = h("strong", `color:#ffe08a;font-size:${fs}px;font-variant-numeric:tabular-nums`);
    const gi = h("img", `width:${iw}px;height:auto`); gi.src = GOLD; gi.alt = "ทอง";
    const plus = cls(h("button", "width:26px;height:26px;padding:0;border-radius:50%;border:2px solid #f0c75a;background:#3fa34d;color:#fff;font-size:16px;font-weight:800;line-height:1", "+"), "lift"); plus.type = "button"; plus.setAttribute("aria-label", "เติมทอง"); plus.onclick = () => document.dispatchEvent(new CustomEvent("open-topup"));
    row.append(mchip, h("div", `display:flex;align-items:center;gap:6px;height:${chip}px;padding:0 4px 0 6px;background:#3d0b07;border:2px solid #e6b54a;border-radius:999px`, gi, refs.goldT, plus));
    return row;
  }
  const closeBtn = (sz: number) => { const b = h("button", `width:${sz}px;height:${sz}px;padding:0;border:0;background:url(${A}close.png) center/contain no-repeat;flex-shrink:0`); b.type = "button"; b.setAttribute("aria-label", "ปิดกระเป๋า"); b.onclick = () => hooks.onClose(); return b; };
  const plaque = (w: Css, hgt: number, fs: number) => cls(h("div", `${w};height:${hgt}px;display:flex;align-items:center;justify-content:center`, h("h1", `margin:0;font-family:var(--font-title,"Pridi",serif);font-weight:600;font-size:${fs}px;color:#f8d77a;text-shadow:0 2px 0 #3d0b07`, "กระเป๋า")), "plaque");
  const detailBox = (m: Mode) => h("div", `display:flex;flex-direction:${m === "mobile" ? "column" : "row"};gap:10px;padding:${m === "land" ? "6px 8px" : "10px 12px"};background:#fffaf0;border:2px solid #e2c88e;border-radius:12px;flex-wrap:${m === "land" ? "nowrap" : m === "pc" ? "wrap" : "nowrap"}`);
  const modeBox = (land: boolean) => h("div", `display:none;align-items:center;gap:10px;flex-wrap:wrap;padding:${land ? "8px 10px" : "10px 12px"};background:#fff3dd;border:2px solid #b3211a;border-radius:12px`);
  const gridBox = (cols: number, pad: number, radius: number) => {
    const g = h("div", `display:grid;grid-template-columns:repeat(${cols},minmax(0,1fr));align-content:start`);
    refs.grid = g;
    return cls(h("div", `flex:1;min-height:0;padding:${pad}px;background:#f1e3c6;border:2px solid #e2c88e;border-radius:${radius}px`, g), "scroll");
  };
  const statsBox = (cols: number, pad: string, gapCss: string) => { const s = h("div", `display:grid;grid-template-columns:repeat(${cols},minmax(0,1fr));${gapCss};padding:${pad};background:#efdcb6;border:2px solid #c9922f;border-radius:10px`); refs.stats = s; return s; };
  const autoBtn = (hgt: number, fs: number, pad: string) => { const b = btn(`height:${hgt}px;padding:${pad};border:2px solid #f0c75a;border-radius:10px;background:#f2b632;color:#5a1a0a;font-size:${fs}px;font-weight:800;box-shadow:0 3px 0 #7a4c06`, "สวมอัตโนมัติ", () => hooks.onAuto()); b.title = "เลือกของในกระเป๋าที่ทำให้ค่ารวมดีที่สุดมาสวมให้ทุกช่อง"; b.dataset.tut = "auto-equip"; return b; };   // data-tut: tutorial หลังรับชุดมือใหม่ชี้ปุ่มนี้

  function build(m: Mode): HTMLElement {
    refs = {} as Refs; mode = m;
    const { w, h: hh } = DESIGN[m];
    const box = cls(h("div", `width:${w}px;height:${hh}px;background:transparent;color:#3f150e`), "bd-box");
    refs.tabs = h("div", `display:flex;gap:6px;${m === "pc" ? "flex-wrap:wrap" : ""}`); refs.tabs.setAttribute("role", "tablist"); refs.tabs.setAttribute("aria-label", "หมวดไอเทม");
    refs.mode = modeBox(m === "land"); refs.detail = detailBox(m);
    refs.slotsEq = h("div", "display:flex;justify-content:center;align-items:stretch");
    refs.worn = h("span", "");
    if (m === "pc") {
      box.append(h("div", "position:absolute;inset:46px;background:#f6ead0;border-radius:6px"), cls(h("div", "border-width:64px"), "frame"));
      const header = h("header", "position:absolute;left:76px;right:70px;top:62px;height:60px;display:flex;align-items:center;gap:16px", plaque("width:300px", 58, 26), h("span", "font-size:14px;color:#6d4a33", "อุปกรณ์และไอเทมรวมอยู่หน้าเดียว · กดไอเทมเพื่อดูรายละเอียด"), h("div", "flex:1"), closeBtn(56));
      const left = h("section", "display:flex;flex-direction:column;gap:10px;min-width:0");
      left.setAttribute("aria-label", "อุปกรณ์ที่สวมใส่");
      left.append(h("div", "display:flex;align-items:center;gap:10px", h("h2", `margin:0;font-family:var(--font-title,"Pridi",serif);font-weight:600;font-size:19px;color:#7a1c14`, "อุปกรณ์ที่สวมใส่"), h("span", "flex:1;font-size:14px;font-weight:800", "สวมอยู่ ", refs.worn, "/10"), autoBtn(38, 14, "0 16px")), refs.slotsEq, statsBox(2, "8px 10px", "gap:4px 12px"));
      const right = h("section", "display:flex;flex-direction:column;gap:10px;min-width:0;min-height:0");
      right.setAttribute("aria-label", "ไอเทมในกระเป๋า");
      right.append(refs.tabs, toolsRow(40, 14, false), gridBox(10, 4, 12), refs.detail, refs.mode, bottomRow(36, 24, 15));
      box.append(header, h("main", "position:absolute;left:76px;right:76px;top:134px;bottom:72px;display:grid;grid-template-columns:430px minmax(0,1fr);gap:22px", left, right));
    } else if (m === "mobile") {
      box.append(h("div", "position:absolute;inset:24px 22px;background:#f6ead0;border-radius:4px"), cls(h("div", "border-width:34px"), "frame"));
      const col = h("div", "position:absolute;left:34px;right:34px;top:32px;bottom:34px;display:flex;flex-direction:column;gap:8px");
      col.append(h("header", "display:flex;align-items:center;gap:8px", h("div", "width:44px"), plaque("flex:1", 48, 20), closeBtn(44)));
      const vt = (label: string, v: "bag" | "equip") => { const b = h("button", "", label); b.type = "button"; b.setAttribute("role", "tab"); b.onclick = () => { view = v; applyView(); }; return b; };
      refs.viewBag = vt("ไอเทม", "bag"); refs.viewEq = vt("อุปกรณ์ที่สวมใส่", "equip");
      const tabsRow = h("div", "display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px", refs.viewBag, refs.viewEq); tabsRow.setAttribute("role", "tablist");
      col.append(tabsRow);
      const bagView = h("div", "flex:1;min-height:0;display:flex;flex-direction:column;gap:8px"); bagView.dataset.view = "bag";
      cls(refs.tabs, "hscroll"); refs.tabs.style.paddingBottom = "2px";
      bagView.append(refs.tabs, toolsRow(38, 14, true, true), gridBox(5, 4, 12), refs.detail, refs.mode);
      const eqView = cls(h("div", "flex:1;min-height:0;display:none;flex-direction:column;gap:10px"), "scroll"); eqView.dataset.view = "equip";
      eqView.append(h("div", "display:flex;align-items:center;justify-content:space-between", h("span", "font-size:14px;font-weight:800", "สวมอยู่ ", refs.worn, "/10"), autoBtn(38, 14, "0 16px")), refs.slotsEq, statsBox(2, "8px 10px", "gap:4px 12px"));
      col.append(bagView, eqView, bottomRow(36, 24, 15));
      box.append(col);
    } else {
      box.append(h("div", "position:absolute;inset:0;pointer-events:none"));
      const panel = h("div", "position:absolute;left:0;top:0;right:0;bottom:0;filter:drop-shadow(0 6px 14px #00000080)", h("div", "position:absolute;inset:14px;background:#f6ead0;border-radius:4px"), cls(h("div", "border-width:24px"), "frame"));
      const col = h("div", "position:absolute;left:24px;right:24px;top:20px;bottom:20px;display:flex;flex-direction:column;gap:5px");
      const vt = (label: string, v: "bag" | "equip") => { const b = h("button", "", label); b.type = "button"; b.setAttribute("role", "tab"); b.onclick = () => { view = v; applyView(); }; return b; };
      refs.viewBag = vt("กระเป๋า", "bag"); refs.viewEq = vt("อุปกรณ์", "equip");
      refs.viewEq.append(" ", refs.worn, "/10");
      const top = h("div", "display:flex;align-items:center;gap:6px", h("div", "flex:1;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:5px", refs.viewBag, refs.viewEq), closeBtn(34)); (top.firstChild as HTMLElement).setAttribute("role", "tablist");
      col.append(top);
      const bagView = h("div", "flex:1;min-height:0;display:flex;flex-direction:column;gap:5px"); bagView.dataset.view = "bag";
      cls(refs.tabs, "hscroll"); refs.tabs.style.paddingBottom = "2px";
      bagView.append(refs.tabs, toolsRow(30, 12, false, true), gridBox(7, 3, 8), refs.detail, refs.mode);
      const eqView = h("div", "flex:1;min-height:0;display:none;grid-template-columns:176px minmax(0,1fr);gap:8px"); eqView.dataset.view = "equip";
      eqView.append(refs.slotsEq, h("div", "display:flex;flex-direction:column;gap:5px;min-width:0", autoBtn(30, 12, "0 10px"), statsBox(1, "4px 8px", "gap:0")));
      col.append(bagView, eqView, bottomRow(28, 18, 13));
      panel.append(col); box.append(panel);
    }
    box.dataset.mode = m;
    return box;
  }
  function applyView() {
    if (mode === "pc") return;
    const bagView = root.querySelector<HTMLElement>('[data-view="bag"]'), eqView = root.querySelector<HTMLElement>('[data-view="equip"]');
    if (bagView) bagView.style.display = view === "bag" ? "flex" : "none";
    if (eqView) eqView.style.display = view === "equip" ? (mode === "land" ? "grid" : "flex") : "none";
    const sty = (on: boolean) => `height:${mode === "land" ? 32 : 40}px;border-radius:${mode === "land" ? 8 : 10}px;border:2px solid #c9922f;background:${on ? "#8e1c1c" : "#efdcb6"};color:${on ? "#f8d77a" : "#5a1a0a"};font-size:${mode === "land" ? 13 : 15}px;font-weight:800`;
    if (refs.viewBag) { refs.viewBag.style.cssText = sty(view === "bag"); refs.viewBag.setAttribute("aria-selected", String(view === "bag")); }
    if (refs.viewEq) { refs.viewEq.style.cssText = sty(view === "equip"); refs.viewEq.setAttribute("aria-selected", String(view === "equip")); }
    // หน้าอุปกรณ์ในมือถือ: การ์ดรายละเอียดของช่องที่แตะ แสดงใต้ช่อง (ย้ายการ์ดเดียวกันตามหน้าที่เปิดอยู่)
    const host = view === "equip" && eqView ? eqView : bagView;
    if (host && refs.detail.parentElement !== host && mode !== "land") { if (view === "equip") eqView!.insertBefore(refs.detail, refs.stats.parentElement === eqView ? refs.stats : null); else bagView!.insertBefore(refs.detail, refs.mode); }
  }

  // ---------- ขนาด/ตำแหน่ง ----------
  const modeNow = (): Mode => { const vw = innerWidth, vh = innerHeight; if (vh <= 520 && vw > vh) return "land"; if (vw <= 700 || vh > vw * 1.15) return "mobile"; return "pc"; };
  let wrap: HTMLElement | null = null, box: HTMLElement | null = null;
  function layout(force = false) {
    const m = modeNow();
    if (force || !box || mode !== m) {
      wrap?.remove();
      box = build(m); wrap = cls(h("div", "", box), "bd-wrap"); root.replaceChildren(wrap);
      renderAll();
    }
    const { w, h: hh } = DESIGN[m], vw = innerWidth, vh = innerHeight;
    if (m === "land") { scale = Math.max(0.5, Math.min(vh / 390, vw / 844)); const gap = 12 * scale; Object.assign(wrap!.style, { right: `${gap}px`, top: `${gap}px`, left: "", transform: "", width: `${w * scale}px`, height: `${Math.max(120, vh - gap * 2)}px` }); box!.style.height = `${Math.max(120, vh - gap * 2) / scale}px`; }
    else { scale = Math.max(0.4, Math.min((vw - 8) / w, (vh - 8) / hh, m === "mobile" ? 1.35 : 1)); Object.assign(wrap!.style, { left: `${(vw - w * scale) / 2}px`, top: `${(vh - hh * scale) / 2}px`, right: "", width: `${w * scale}px`, height: `${hh * scale}px` }); box!.style.height = `${hh}px`; }
    box!.style.transform = `scale(${scale})`;
    wrap!.classList.toggle("bd-land", m === "land");   // แนวนอนมือถือ (ลิ้นชักขวา): ปุ่มลอยอื่น (ชุด 1/2 · ui/presetToggle.ts) วางข้างลิ้นชัก
  }
  /** ไม่มีรายการที่เลือกอยู่ = เลือกชิ้นแรกให้ (การ์ดรายละเอียดตามดีไซน์ไม่ว่าง) */
  const ensureSel = () => { if (!detailInfo()) sel = shown()[0]?.key ?? null; };
  function renderAll() {
    ensureSel(); renderTabs(); renderGrid(); renderDetail(); renderMode(); renderEquip(); renderStats(); renderMoney(); refreshTools(); applyView();
  }
  const refresh = () => { if (root.hidden) { dirty = true; return; } dirty = false; if (!box) { layout(true); return; } ensureSel(); renderTabs(); renderGrid(); renderDetail(); renderEquip(); renderStats(); renderMoney(); };

  addEventListener("resize", () => { if (!root.hidden) layout(); });
  new MutationObserver(() => {
    if (root.hidden) { if (pickMode || picked.size) { pickMode = false; picked.clear(); } return; }   // ปิดกระเป๋า = ยกเลิกโหมดเลือกทิ้ง (กันเผลอทิ้งของ)
    layout(dirty || !box); if (dirty) { dirty = false; refresh(); }
  }).observe(root, { attributes: true, attributeFilter: ["hidden"] });
  if (!root.hidden) layout(true);

  // server ส่ง inv/stats ถี่ (ตอนตีมอน/เก็บของ) — วาดใหม่เฉพาะเมื่อข้อมูลเปลี่ยนจริง ไม่งั้นปุ่มที่กำลังกดถูกแทนที่กลางทาง (pointerdown→pointerup คนละปุ่ม = ไม่เกิด click · แตะแล้วไม่ติด)
  let itemsSig = "", statsSig = "";
  const sigOfItems = (l: InvItem[]) => l.map((i) => `${i.item}:${i.count}:${(i.inst ?? []).map((r) => `${r.id}.${r.enhance}.${r.element ?? ""}.${r.roll?.q ?? ""}`).join(",")}`).join("|");
  const sigOfStats = (st: PlayerStats) => JSON.stringify([st.equip, st.equipInst, st.derived, st.maxHp, st.maxSp, st.level, st.cls]);
  let spwIc = ITEMS[SPW_ITEM]?.icon, sw2Ic = ITEMS[SW2_ITEM]?.icon;   // ปีก Siam Pass: ไอคอนเปลี่ยนตามสีที่เลือก (GameScene.syncSpwIcon) = วาดช่องใหม่ด้วย
  wornRerender = () => { if (box && (ITEMS[SPW_ITEM]?.icon !== spwIc || ITEMS[SW2_ITEM]?.icon !== sw2Ic)) { spwIc = ITEMS[SPW_ITEM]?.icon; sw2Ic = ITEMS[SW2_ITEM]?.icon; renderGrid(); } if (box && !root.hidden) renderDetail(); };
  return {
    setItems(next) { const sg = sigOfItems(next); items = next; if (sg === itemsSig && box) return; itemsSig = sg; refresh(); },
    setMoney(v) { money = v; if (box && !root.hidden) renderMoney(); },
    setGold(v) { gold = v; if (box && !root.hidden) renderMoney(); },
    update(s) { const sg = sigOfStats(s); stats = s; if (sg === statsSig && box) return; statsSig = sg; if (box && !root.hidden) { renderEquip(); renderStats(); renderDetail(); } else dirty = true; },
  };
}
