import LAYOUT from "../../shared/data/inventory-layout.json";
import { ANON_SPEED_PCT } from "../../shared/mountConfig";
import { ITEMS, slotIcon, itemInTab, type BagTabKind, type ItemKind } from "../../shared/items";
import { stackChunks } from "../../shared/bagLimit";
import { EQUIP } from "../../shared/equipment";
import { enhanceTableOf } from "../../shared/enhanceConfig";
import { ELEMENT_NAME, itemLabel } from "../../shared/elementScroll";
import type { InvItem, ItemRef } from "../../shared/protocol";
import { createItemSlot, itemSlotEnabled } from "./ui/itemSlot";
import { BAG_ASSET, BAG_GEO, bagWindowEnabled, formatMoney, placeBox, showGold } from "./ui/bagTheme";
import { createBagScroll, type BagCell } from "./ui/bagScroll";
import { button, detailCard } from "./ui/theme/uiKit";
import { canAddHotkey, openHotkeyPicker } from "./ui/quickSlots";
import { ELEMENT_STYLE } from "./ui/slotTheme";
import { attachItemTooltip, openItemSheet, type SheetAction } from "./ui/itemTooltipHook";
import { attachCloseX } from "./ui/closeX";
import { askDiscard, askDiscardMany } from "./ui/discardItem";
import { isLocked, toggleLocked } from "./itemLock";
import { cmpAuto, cmpQuality } from "./ui/bagSort";

// หน้ากระเป๋าจากภาพ ui/inventory-panel.webp (docs/ui-controls.md)
// พิกัดใน shared/data/inventory-layout.json เป็นพิกเซลของภาพเต็ม → แปลงเป็น % ของกรอบ ย่อขยายตามภาพได้เอง
// แถบเลื่อนทองถูกลบออกจากภาพแล้ว (ต้นฉบับอยู่ art/ui/) วาดใหม่เป็น ui/inventory-thumb.webp ขยับตามหน้าที่อยู่

const [W, H] = LAYOUT.size;
const PER_PAGE = LAYOUT.slots.length;
// ตำแหน่งแถบเลื่อน (วัดจากภาพ): ขอบบนต่ำสุด / สูงสุดที่ขยับได้
const THUMB = { x: 806, w: 32, h: 356, top: 318, bottom: 759 };

const TABS: { name: string; kind: BagTabKind | null }[] = [
  { name: "ทั้งหมด", kind: null },
  { name: "ใช้ได้", kind: "use" },
  { name: "อุปกรณ์", kind: "equip" },
  { name: "วัตถุดิบ", kind: "material" },
  { name: "มอล", kind: "mall" },
];

const pct = (v: number, of: number) => `${(v / of) * 100}%`;
function place(el: HTMLElement, x: number, y: number, w: number, h: number) {
  el.style.left = pct(x, W);
  el.style.top = pct(y, H);
  el.style.width = pct(w, W);
  el.style.height = pct(h, H);
}

export interface Inventory {
  setItems(items: InvItem[]): void;
  setMoney(money: number): void;
  /** เงินเติม "ทอง" (แผ่นขวา แสดงเมื่อเปิดสวิตช์ showGold) ตอนนี้เกมยังไม่มีข้อมูลนี้ → ไม่เรียก = 0 */
  setGold?(gold: number): void;
}

const KIND_TH: Record<string, string> = { use: "ของใช้", equip: "อุปกรณ์", material: "วัตถุดิบ", quest: "ไอเท็มเควส" };

/**
 * root = <section id="bag"> (ว่างเปล่า) — เปิด/ปิดโดย main.ts
 * onUse: แตะไอเท็มที่ใช้ได้ · onEquip: แตะอุปกรณ์ (ใส่) · onClose: กดปุ่มกระเป๋าในกรอบ · onQuest: กดปุ่มเควส (เปิดรายการเควส)
 */
export function createInventory(root: HTMLElement, onUse: (item: string) => void, onEquip: (item: string, inst?: string) => void, onClose: () => void, onQuest: () => void,
  onMoney: () => void, onSettings: () => void, onEnhance?: (instId: string) => void, onDiscard?: (item: string, count: number, inst?: string) => void, onSell?: () => void): Inventory {
  let items: InvItem[] = [];
  let tab = 0;
  let page = 0;
  let selected: string | null = null;   // ช่องที่เลือกอยู่ (ช่องไอเทมใหม่)
  const NEW = bagWindowEnabled();       // ?inv=classic = หน้ากระเป๋าเดิม (แบ่งหน้า 24 ช่อง) · ค่าตั้งต้น = ตารางเลื่อนได้ + ช่องใหม่

  root.classList.add("inv");
  const img = document.createElement("img");
  img.className = "inv-bg";
  img.src = NEW ? BAG_ASSET.frame : BAG_ASSET.frameClassic;
  img.alt = "";
  img.draggable = false;
  root.appendChild(img);

  const tabEls = TABS.map((t, i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "inv-tab";
    b.textContent = t.name;
    const r = LAYOUT.tabs[i];
    place(b, r.cx - r.w / 2, r.cy - r.h / 2, r.w, r.h);
    b.onclick = () => { tab = i; page = 0; scroller?.scrollToTop(); hideDetail(); render(); };
    root.appendChild(b);
    return b;
  });

  // เลือกหลายชิ้นเพื่อทิ้ง: กด "เลือกหลายชิ้น" → แตะของที่ต้องการ (ติ๊กไฮไลต์) → "ทิ้ง (N)" ยืนยันครั้งเดียว · ของเควส/อุปกรณ์ที่ไม่มี instance เลือกไม่ได้
  let multi = false; const picked = new Set<string>();
  let dirty = false;   // ของเปลี่ยนตอนกระเป๋าปิด: ยังไม่วาด (วาดตอนเปิด) ลดงานและการโหลดไอคอนซ้ำ
  const canPick = (it: InvItem, ref: ItemRef | null) => { const def = ITEMS[it.item], eq = EQUIP[it.item]; return !isLocked(it.item, ref?.id) && !!onDiscard && !!def && def.kind !== "quest" && (!eq || !!ref); };
  if (NEW && onDiscard) {
    const mb = document.createElement("button"); mb.type = "button"; mb.className = "inv-sort"; mb.textContent = "เลือกหลายชิ้น";
    place(mb, 475, 250, 156, 46);
    const go = document.createElement("button"); go.type = "button"; go.className = "inv-sort"; go.hidden = true; go.style.background = "rgba(150,30,30,.95)";
    place(go, 300, 250, 166, 46);
    const refresh = () => { mb.textContent = multi ? "ยกเลิกเลือก" : "เลือกหลายชิ้น"; go.hidden = !multi || picked.size === 0; go.textContent = `ทิ้ง (${picked.size})`; };
    mb.onclick = () => { multi = !multi; picked.clear(); hideDetail(); refresh(); render(); };
    new MutationObserver(() => {
      if (multi || picked.size) { multi = false; picked.clear(); hideDetail(); refresh(); dirty = false; if (!root.hidden) render(); else dirty = true; return; }
      if (!root.hidden && dirty) { dirty = false; render(); }
    }).observe(root, { attributes: true, attributeFilter: ["hidden"] });   // เปิด/ปิดกระเป๋า = ยกเลิกโหมดเลือกหลายชิ้น (กันเผลอทิ้งของ)
    go.onclick = async () => {
      const rows = cellKeys(items.filter((it) => ITEMS[it.item])).filter((k) => picked.has(k.key));   // ทุกหมวด (เลือกข้ามแท็บได้)
      if (!rows.length || !(await askDiscardMany(rows.map((k) => ({ name: ITEMS[k.it.item].name, count: k.ref ? 1 : k.it.count }))))) return;
      for (const k of rows) onDiscard(k.it.item, k.ref ? 1 : k.it.count, k.ref?.id);
      multi = false; picked.clear(); refresh();
    };
    root.append(mb, go);
    (root as HTMLElement & { _multiRefresh?: () => void })._multiRefresh = refresh;
  }
  if (NEW && onSell) {   // ปุ่ม "ขายของ": เปิดร้านแม่ค้ายาจากที่ไหนก็ได้
    const sl = document.createElement("button");
    sl.type = "button"; sl.className = "inv-sort"; sl.textContent = "ขายของ"; sl.title = "เปิดร้านแม่ค้ายา (ซื้อ/ขาย) จากที่ไหนก็ได้";
    place(sl, 150, 250, 140, 46);
    sl.onclick = () => onSell();
    root.appendChild(sl);
  }
  if (NEW) {   // ปุ่มจัดเรียงคลัง: แถบว่างใต้แท็บ ฝั่งขวา · กดวนโหมดเรียง
    const sb = document.createElement("button");
    sb.type = "button"; sb.className = "inv-sort"; sb.textContent = "จัดเรียง";
    place(sb, 640, 250, 152, 46);
    sb.onclick = () => { sortMode = (sortMode + 1) % SORTS.length; sb.textContent = sortMode ? `เรียง: ${SORTS[sortMode]}` : "จัดเรียง"; scroller?.scrollToTop(); render(); };
    root.appendChild(sb);
  }

  const slotEls = NEW ? [] : LAYOUT.slots.map((r) => {
    const s = document.createElement("div");
    s.className = "inv-slot";
    place(s, r.x, r.y, r.w, r.h);
    root.appendChild(s);
    return s;
  });

  const thumb = document.createElement("img");
  thumb.className = "inv-thumb";
  thumb.src = "/ui/inventory-thumb.webp";
  thumb.alt = "";
  thumb.draggable = false;
  if (!NEW) root.appendChild(thumb);

  const circle = (c: { cx: number; cy: number; r: number }, label: string, fn: () => void) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "inv-hit";
    b.setAttribute("aria-label", label);
    place(b, c.cx - c.r, c.cy - c.r, c.r * 2, c.r * 2);
    b.onclick = fn;
    root.appendChild(b);
    return b;
  };
  if (!NEW) {
    circle(LAYOUT.pageUp, "หน้าก่อน", () => { if (page > 0) { page--; render(); } });
    circle(LAYOUT.pageDown, "หน้าถัดไป", () => { if (page < pages() - 1) { page++; render(); } });
  }

  const money = document.createElement("div");
  money.className = "inv-money";
  place(money, LAYOUT.moneyBar.x, LAYOUT.moneyBar.y, LAYOUT.moneyBar.w, LAYOUT.moneyBar.h);
  money.title = "แตะเพื่อเปิดร้าน";
  money.onclick = onMoney;
  root.appendChild(money);
  // แผ่นเงินแบบใหม่: ซ้าย "เบี้ย" (ไอคอนหอยเบี้ย) · ขวา "ทอง" (เงินเติม) เกมยังไม่มีข้อมูลทอง → ซ่อนในบิลด์ปล่อยจริง เปิดเฉพาะ dev/?showGold=1 แล้วแสดง 0
  let goldText: HTMLElement | null = null;
  if (NEW) {
    money.className = "bg-plate";
    placeBox(money, BAG_GEO.left.text);
    const cw = document.createElement("div");
    cw.className = "bg-plate-icon";
    placeBox(cw, BAG_GEO.left.icon);
    cw.innerHTML = `<img src="${BAG_ASSET.cowrie.src}" srcset="${BAG_ASSET.cowrie.set}" sizes="30px" alt="" draggable="false" />`;
    root.appendChild(cw);
    if (showGold()) {
      goldText = document.createElement("div");
      goldText.className = "bg-plate";
      placeBox(goldText, BAG_GEO.right.text);
      goldText.textContent = "0";
      goldText.title = "ทอง (เงินเติม)";
      const gw = document.createElement("div");
      gw.className = "bg-plate-icon";
      placeBox(gw, BAG_GEO.right.icon);
      gw.innerHTML = `<img src="${BAG_ASSET.goldBars.src}" srcset="${BAG_ASSET.goldBars.set}" alt="" draggable="false" />`;
      root.append(gw, goldText);
    }
  }

  // ตารางไอเทมแบบเลื่อนได้ (โหมดใหม่) + กล่องรายละเอียดที่ลอยข้างช่อง
  const scroller = NEW ? createBagScroll(root) : null;
  const detailBox = document.createElement("div");
  detailBox.className = "bg-detail";
  detailBox.hidden = true;
  if (NEW) root.appendChild(detailBox);
  function hideDetail() { detailBox.hidden = true; }
  if (scroller) scroller.onScrolled = hideDetail;
  if (NEW) root.addEventListener("pointerdown", (e) => { const t = e.target as HTMLElement; if (!t.closest(".bg-detail, .bg-cell")) hideDetail(); });

  // แถบรายละเอียดไอเท็มที่แตะ (ใต้ช่องเก็บของ เหนือแถบเงิน) CSS แสดงเฉพาะจอแคบที่ชื่อในช่องเล็กจนซ่อนไว้
  const detail = document.createElement("div");
  detail.className = "inv-detail";
  const detailText = document.createElement("span");
  detail.appendChild(detailText);
  place(detail, 156, 1160, 623, 50);
  if (!NEW) root.appendChild(detail);

  // ปุ่มล่าง: ปุ่มที่ยังไม่มีหน้าปลายทาง กดแล้วไม่เกิดอะไร
  const NAV: Record<string, [string, (() => void) | null]> = {
    bag: ["กระเป๋า", onClose],
    consumables: ["ของใช้ได้", () => { tab = 1; page = 0; render(); }],
    quest: ["เควส", onQuest],
    settings: ["ตั้งค่า", onSettings],
    menu: ["เมนู", null],
  };
  for (const n of LAYOUT.navButtons) {
    const [label, fn] = NAV[n.id] ?? [n.id, null];
    circle(n, label, fn ?? (() => {}));
  }

  // จัดเรียงคลัง (ปุ่ม "จัดเรียง" กดวนโหมด): 0 = ตามลำดับเดิม · 1 = ประเภท→ชื่อ · 2 = ชื่อ · 3 = จำนวนมากก่อน (เรียงฝั่ง client เท่านั้น ไม่แตะของจริง)
  const SORTS = ["ตามลำดับ", "อัตโนมัติ", "คุณภาพ", "ประเภท", "ชื่อ", "จำนวน"];
  const KIND_RANK: Record<string, number> = { equip: 0, use: 1, material: 2, quest: 3 };
  let sortMode = 0;
  const cmpName = (a: InvItem, b: InvItem) => ITEMS[a.item].name.localeCompare(ITEMS[b.item].name, "th");
  const shown = () => {
    const kind = TABS[tab].kind;
    const out = items.filter((it) => ITEMS[it.item] && itemInTab(ITEMS[it.item], kind));
    if (sortMode === 3) out.sort((a, b) => (KIND_RANK[ITEMS[a.item].kind] ?? 9) - (KIND_RANK[ITEMS[b.item].kind] ?? 9) || cmpName(a, b));
    else if (sortMode === 4) out.sort(cmpName);
    else if (sortMode === 5) out.sort((a, b) => b.count - a.count || cmpName(a, b));
    return out;
  };
  const pages = () => Math.max(1, Math.ceil(shown().length / PER_PAGE));

  // อุปกรณ์ที่มี inst (item-instance) แสดงหนึ่งช่องต่อหนึ่งชิ้น (คีย์ช่อง = "ชนิด#รหัสชิ้น") ของซ้อนกองคีย์ = ชนิดเหมือนเดิม
  const splitKey = (key: string) => { const i = key.indexOf("#"); return i < 0 ? { itemId: key, instId: null as string | null } : { itemId: key.slice(0, i), instId: key.slice(i + 1) }; };
  type CellKey = { it: InvItem; ref: ItemRef | null; key: string };
  /** โหมดอัตโนมัติ/คุณภาพ: เรียงระดับช่อง (รวมแต่ละชิ้นของอุปกรณ์ชนิดเดียวกัน) · โหมดอื่นคงลำดับ shown() */
  const sortCells = (cells: CellKey[]): CellKey[] => (sortMode === 1 ? [...cells].sort((x, y) => cmpAuto({ item: x.it.item, ref: x.ref }, { item: y.it.item, ref: y.ref })) : sortMode === 2 ? [...cells].sort((x, y) => cmpQuality({ item: x.it.item, ref: x.ref }, { item: y.it.item, ref: y.ref })) : cells);
  const cellKeys = (list: InvItem[]): CellKey[] => sortCells(list.flatMap((it): CellKey[] => (ITEMS[it.item]?.kind === "equip" && it.inst?.length ? it.inst.map((r) => ({ it, ref: r, key: `${it.item}#${r.id}` })) : stackChunks(it.count).map((n, i) => ({ it: i === 0 && n === it.count ? it : { ...it, count: n }, ref: null, key: i === 0 ? it.item : `${it.item}~${i}` })))));   // ของซ้อนได้: กองละ 999 (BAG_STACK_SIZE)

  /** ถามยืนยันแล้วส่งคำสั่งทิ้ง (อุปกรณ์ทีละชิ้นด้วย inst · ของซ้อนกองเลือกจำนวน) */
  async function discard(itemId: string, count: number, ref: ItemRef | null) {
    const def = ITEMS[itemId]; if (!def || !onDiscard) return;
    const note = ref && ref.enhance > 0 ? `ชิ้นนี้ตีบวก +${ref.enhance} แล้ว` : "";
    const n = await askDiscard(ref ? itemLabel(def.name, ref.enhance, ref.element) : def.name, count, note);
    if (n > 0) onDiscard(itemId, n, ref?.id);
  }

  function showDetail(key: string) {
    const { itemId, instId } = splitKey(key);
    const it = items.find((x) => x.item === itemId), def = ITEMS[itemId];
    const ref = instId ? it?.inst?.find((r) => r.id === instId) ?? null : null;
    if (!it || !def || !scroller || (instId && !ref)) { hideDetail(); return; }
    const eq = EQUIP[itemId];
    const note = def.heal ? `เติมเลือด ${def.heal}${def.sp ? ` · SP ${def.sp}` : ""}` : def.vipDays ? `ใช้แล้ว VIP +${def.vipDays >= 1 ? `${def.vipDays} วัน` : `${Math.round(def.vipDays * 24)} ชม.`} (ต่อจากวันหมดเดิม)` : def.sp ? `เติม SP ${def.sp}` : def.roosterRent ? (def.roosterDays === 0 ? "ใช้แล้วได้ไก่ชนยักษ์ถาวร · กด R เพื่อขี่" : `ใช้แล้วได้ไก่ชนยักษ์ ${def.roosterDays ?? 7} วัน (ต่อจากวันหมดเดิม) · กด R เพื่อขี่`) : def.buffaloPass ? "ใช้แล้วได้ควายศึกถาวร · กด R เพื่อขี่" : def.elephPass ? "ใช้แล้วได้ช้างเผือกน้อยถาวร · กด R เพื่อขี่" : def.achTitle ? "ใช้แล้วได้ฉายา「เจ้ามหานที」ถาวร (ใส่ให้เลย) · เปลี่ยน/ถอดได้ที่หน้าความสำเร็จ" : def.anonPass ? `ใช้แล้วได้สัตว์ขี่ปลาอานนท์ถาวร (เดินเร็วขึ้น ${ANON_SPEED_PCT}%) · กด R เพื่อขี่` : def.dropTicket ? "ใช้แล้วดรอป x2 เพิ่มเวลา 1 ชม. (นับเฉพาะตอนออนไลน์)" : def.rerollScroll ? "ใช้แล้วเปิดช่างตีบวก หน้ารีออฟ (สุ่มออฟใหม่ให้อุปกรณ์ที่มีออฟ)" : def.renameCard ? "ใช้แล้วตั้งชื่อตัวละครใหม่ (ชื่อซ้ำไม่ได้)" : def.genderCard ? "ใช้แล้วสลับเพศตัวละคร ชาย↔หญิง (สีผม/สีตาเดิม)" : def.expPassMs ? `ใช้แล้ว EXP x2 ${Math.round(def.expPassMs / 86_400_000)} วัน (นับเวลาจริง ออฟไลน์ก็เดิน)` : def.expTicket ? "ใช้แล้ว EXP +50% เพิ่มเวลา 2 ชม. (นับเฉพาะตอนออนไลน์)" : def.scroll ? "ใช้ที่หน้าตีบวก → ใส่ธาตุให้อาวุธ" : eq ? "อุปกรณ์ สวมใส่ได้" : def.kind === "material" ? "วัตถุดิบ" : def.kind === "quest" ? "ไอเท็มเควส" : "";
    const el = def.scroll && ELEMENT_STYLE[def.scroll as keyof typeof ELEMENT_STYLE] ? `ธาตุ${ELEMENT_STYLE[def.scroll as keyof typeof ELEMENT_STYLE].name}` : "";
    // ?tooltip=1 บนจอสัมผัส: อุปกรณ์เปิด bottom sheet แทนการ์ด (ปุ่มเรียก handler เดิม) · ไม่ใช่เคสนี้ = การ์ดเดิมทุกอย่าง
    if (eq) {
      const lockedNow = isLocked(itemId, ref?.id);
      const sheetActs: SheetAction[] = [{ label: "สวมใส่", main: true, run: () => onEquip(itemId, ref?.id) }, { label: lockedNow ? "ปลดล็อก" : "ล็อก (กันขาย)", run: () => { toggleLocked(itemId, ref?.id); render(); } }];
      if (ref && onEnhance && enhanceTableOf(eq.slot) !== null) sheetActs.push({ label: "ตีบวก", tone: "enhance", run: () => onEnhance(ref.id) });
      if (onDiscard && ref && !lockedNow) sheetActs.push({ label: "ทิ้ง", run: () => void discard(itemId, 1, ref) });
      if (openItemSheet({ item: itemId, ref, hint: "" }, sheetActs)) { hideDetail(); return; }
    }
    const card = detailCard({ title: itemLabel(def.name, ref?.enhance ?? 0, ref?.element), subtitle: [KIND_TH[def.kind] ?? "", el].filter(Boolean).join(" · "), lines: [ref ? `ระดับตีบวก +${ref.enhance}` : `จำนวน ×${it.count}`, ...(ref?.element ? [`ธาตุ: ${ELEMENT_NAME[ref.element]}`] : []), ...(note ? [note] : [])] });
    const act = def.heal || def.sp || def.expTicket || def.expPassMs || def.dropTicket || def.wingToggle || def.wskinToggle || def.costumeToggle || def.saddle || def.roosterRent || def.buffaloPass || def.elephPass || def.anonPass || def.achTitle || def.genderCard || def.renameCard || def.rerollScroll || def.vipDays || def.classCard ? { label: "ใช้", fn: () => onUse(itemId) } : eq ? { label: "สวมใส่", fn: () => onEquip(itemId, ref?.id) } : null;
    if (eq) void import("./ui/equipCompare").then((m) => { const cmp = m.compareBlock(itemId, ref); if (cmp && card.isConnected) { const acts = card.querySelector(".acts"); if (acts) card.insertBefore(cmp, acts); else card.appendChild(cmp); } });   // เทียบกับของที่สวมอยู่ (โหลดตอนใช้ ไม่ให้โค้ดทูลทิปอยู่ใน main chunk)
    const lockedNow = isLocked(itemId, ref?.id);
    const canDiscard = !!onDiscard && def.kind !== "quest" && (!eq || !!ref) && !lockedNow;
    // ปุ่ม "ทิ้ง" ยังไม่แสดง: เซิร์ฟเวอร์ยังไม่มีคำสั่งทิ้งไอเทม (ดูรายงาน) เมื่อมีแล้วต้องผ่าน confirmDialog ทุกครั้ง
    {
      const acts = document.createElement("div");
      acts.className = "acts";
      if (act) acts.appendChild(button(act.label, { variant: "main", onClick: () => { act.fn(); hideDetail(); } }));
      // ปุ่มตีบวก: เฉพาะอุปกรณ์ที่มี instance และตีบวกได้ตามช่อง (เปิดหน้าตีบวกที่ชิ้นนี้)
      if (ref && eq && onEnhance && enhanceTableOf(eq.slot) !== null) acts.appendChild(button("ตีบวก", { variant: "enhance", onClick: () => { onEnhance(ref.id); hideDetail(); } }));
      acts.appendChild(button(lockedNow ? "ปลดล็อก" : "ล็อก", { onClick: () => { toggleLocked(itemId, ref?.id); render(); showDetail(key); } }));   // ล็อก = กันขาย/ทิ้งพลาด
      if (canAddHotkey(itemId)) acts.appendChild(button("เพิ่ม hotkey", { onClick: () => { hideDetail(); openHotkeyPicker(itemId); } }));   // มือถือ: ใส่เป็นปุ่มลัดบนจอ
      if (canDiscard) acts.appendChild(button("ทิ้ง", { onClick: () => { hideDetail(); void discard(itemId, ref ? 1 : it.count, ref); } }));
      card.appendChild(acts);
    }
    detailBox.replaceChildren(card);
    detailBox.hidden = false;
    const r = scroller.rectOf(key), rr = root.getBoundingClientRect();
    if (!r) { hideDetail(); return; }
    const w = detailBox.offsetWidth, h = detailBox.offsetHeight;
    const x = Math.max(4, Math.min(r.left - rr.left + r.width / 2 - w / 2, rr.width - w - 4));
    let y = r.bottom - rr.top + 6;
    if (y + h > rr.height - 4) y = Math.max(4, r.top - rr.top - h - 6);
    detailBox.style.left = `${x}px`; detailBox.style.top = `${y}px`;
  }

  function renderNew() {
    const list = shown();
    tabEls.forEach((b, i) => { b.classList.toggle("on", i === tab); b.setAttribute("aria-pressed", String(i === tab)); });
    const keys = cellKeys(list);
    const cols = 4, cells: BagCell[] = keys.map(({ it, ref, key }) => {
      const def = ITEMS[it.item], eq = EQUIP[it.item];
      const hint = def.heal || def.sp || def.expTicket || def.expPassMs || def.dropTicket || def.wingToggle || def.wskinToggle || def.costumeToggle || def.saddle || def.roosterRent || def.buffaloPass || def.elephPass || def.anonPass || def.achTitle || def.genderCard || def.renameCard || def.rerollScroll || def.vipDays || def.classCard ? " · แตะเพื่อดูรายละเอียด/ใช้" : eq ? " · แตะเพื่อดูรายละเอียด/สวมใส่" : "";
      return {
        key,
        slot: { name: def.name, ...slotIcon(def), element: ref ? ref.element : def.scroll, enhance: ref ? ref.enhance : undefined, quality: ref?.roll?.q, itemLocked: isLocked(it.item, ref?.id), quantity: !ref && it.count > 1 ? it.count : undefined, title: ref ? `${itemLabel(def.name, ref.enhance, ref.element)}${hint}` : `${def.name} ×${it.count}${hint}` },
        selected: multi ? picked.has(key) : undefined,
        onPick: (c) => {
          if (multi) { if (canPick(it, ref)) { if (picked.has(c.key)) picked.delete(c.key); else picked.add(c.key); (root as HTMLElement & { _multiRefresh?: () => void })._multiRefresh?.(); } render(); return; }
          selected = c.key; render(); showDetail(c.key);
        },
      };
    });
    // เติมช่องว่างให้เต็มกรอบที่มองเห็นอย่างน้อย (ของน้อยแล้วไม่ต้องเลื่อน) · เกมไม่มีเพดานจำนวนช่อง จึงเติมแค่ให้เต็มแถว
    const sc = scroller!.el, fit = sc.clientWidth ? Math.floor(sc.clientHeight / (sc.clientWidth / cols)) : 5;
    const rows = Math.max(Math.max(4, fit), Math.ceil(cells.length / cols));
    while (cells.length < rows * cols) cells.push({ key: `__empty${cells.length}`, slot: { name: "", empty: true } });
    const selOk = !!selected && keys.some((k) => k.key === selected);
    scroller!.setCells(cells, multi ? null : selOk ? selected : null);
    for (const { it, ref, key } of keys) { const c = scroller!.cellEl(key); if (c) attachItemTooltip(c, () => ({ item: it.item, ref })); }   // ?tooltip=1 เท่านั้น (ปิดอยู่ = ไม่ทำอะไร)
    if (!detailBox.hidden) { if (selOk && selected) showDetail(selected); else hideDetail(); }
  }

  function render() {
    if (NEW) { renderNew(); return; }
    const list = shown();
    const n = pages();
    page = Math.min(page, n - 1);
    tabEls.forEach((b, i) => {
      b.classList.toggle("on", i === tab);
      b.setAttribute("aria-pressed", String(i === tab));
    });

    slotEls.forEach((s, i) => {
      const it = list[page * PER_PAGE + i];
      s.replaceChildren();
      s.onclick = null;
      s.onpointerdown = null;
      s.className = "inv-slot";
      s.removeAttribute("title");
      if (!it) return;
      const def = ITEMS[it.item];
      const eq = EQUIP[it.item];
      s.title = `${def.name} ×${it.count}${def.heal ? ` · กดเพื่อกิน (เติมเลือด ${def.heal}${def.sp ? ` · SP ${def.sp}` : ""})` : def.sp ? ` · กดเพื่อกิน (เติม SP ${def.sp})` : eq ? " · กดเพื่อใส่" : ""}`;
      const note = def.heal ? `เติมเลือด ${def.heal}${def.sp ? ` · SP ${def.sp}` : ""}` : def.vipDays ? `ใช้แล้ว VIP +${def.vipDays >= 1 ? `${def.vipDays} วัน` : `${Math.round(def.vipDays * 24)} ชม.`} (ต่อจากวันหมดเดิม)` : def.sp ? `เติม SP ${def.sp}` : def.roosterRent ? (def.roosterDays === 0 ? "ใช้แล้วได้ไก่ชนยักษ์ถาวร · กด R เพื่อขี่" : `ใช้แล้วได้ไก่ชนยักษ์ ${def.roosterDays ?? 7} วัน (ต่อจากวันหมดเดิม) · กด R เพื่อขี่`) : def.buffaloPass ? "ใช้แล้วได้ควายศึกถาวร · กด R เพื่อขี่" : def.elephPass ? "ใช้แล้วได้ช้างเผือกน้อยถาวร · กด R เพื่อขี่" : def.achTitle ? "ใช้แล้วได้ฉายา「เจ้ามหานที」ถาวร (ใส่ให้เลย) · เปลี่ยน/ถอดได้ที่หน้าความสำเร็จ" : def.anonPass ? `ใช้แล้วได้สัตว์ขี่ปลาอานนท์ถาวร (เดินเร็วขึ้น ${ANON_SPEED_PCT}%) · กด R เพื่อขี่` : def.dropTicket ? "ใช้แล้วดรอป x2 เพิ่มเวลา 1 ชม. (นับเฉพาะตอนออนไลน์)" : def.rerollScroll ? "ใช้แล้วเปิดช่างตีบวก หน้ารีออฟ (สุ่มออฟใหม่ให้อุปกรณ์ที่มีออฟ)" : def.renameCard ? "ใช้แล้วตั้งชื่อตัวละครใหม่ (ชื่อซ้ำไม่ได้)" : def.genderCard ? "ใช้แล้วสลับเพศตัวละคร ชาย↔หญิง (สีผม/สีตาเดิม)" : def.expPassMs ? `ใช้แล้ว EXP x2 ${Math.round(def.expPassMs / 86_400_000)} วัน (นับเวลาจริง ออฟไลน์ก็เดิน)` : def.expTicket ? "ใช้แล้ว EXP +50% เพิ่มเวลา 2 ชม. (นับเฉพาะตอนออนไลน์)" : def.scroll ? "ใช้ที่หน้าตีบวก → ใส่ธาตุให้อาวุธ" : eq ? "อุปกรณ์ แตะเพื่อสวมใส่" : def.kind === "material" ? "วัตถุดิบ" : def.kind === "quest" ? "ไอเท็มเควส" : "";
      s.onpointerdown = () => { detailText.textContent = `${def.name} ×${it.count}${note ? ` — ${note}` : ""}`; };
      if (itemSlotEnabled()) {
        // ช่องไอเทมใหม่ (ui/itemSlot.ts) เต็มกรอบที่วางตามพิกัดภาพ · ?slot=classic = กลับช่องเดิม
        const act = def.heal || def.sp || def.expTicket || def.expPassMs || def.dropTicket || def.wingToggle || def.wskinToggle || def.costumeToggle || def.saddle || def.roosterRent || def.buffaloPass || def.elephPass || def.anonPass || def.achTitle || def.genderCard || def.renameCard || def.rerollScroll || def.vipDays || def.classCard ? () => onUse(it.item) : eq ? () => onEquip(it.item) : null;
        const slot = createItemSlot({
          name: def.name, ...slotIcon(def), element: def.scroll, quantity: it.count > 1 ? it.count : undefined,
          selected: selected === it.item, size: "fill", title: s.title,
          onClick: () => { selected = it.item; detailText.textContent = `${def.name} ×${it.count}${note ? ` — ${note}` : ""}`; if (act) act(); else render(); },
        });
        s.appendChild(slot.el);
        return;
      }
      if (def.icon) {
        const icon = document.createElement("img");
        icon.src = `/sprites/items/${def.icon}-64.png`;
        if (def.pixel) icon.style.imageRendering = "pixelated"; // ภาพพิกเซลจริง ขยายไม่เกลี่ยสี
        icon.alt = def.name;
        icon.draggable = false;
        s.appendChild(icon);
      } else {
        // ไอเท็มที่ยังไม่มีภาพ แสดงชื่อแทน
        const name = document.createElement("small");
        name.textContent = def.name;
        s.appendChild(name);
      }
      if (it.count > 1) {
        const c = document.createElement("span");
        c.className = "n";
        c.textContent = String(it.count);
        s.appendChild(c);
      }
      if (def.heal || def.sp || def.expTicket || def.expPassMs || def.dropTicket || def.wingToggle || def.wskinToggle || def.costumeToggle || def.saddle || def.roosterRent || def.buffaloPass || def.elephPass || def.anonPass || def.achTitle || def.genderCard || def.renameCard || def.rerollScroll || def.vipDays || def.classCard) {
        s.classList.add("usable");
        s.onclick = () => onUse(it.item);
      } else if (eq) {
        s.classList.add("usable");
        s.onclick = () => onEquip(it.item);
      }
    });

    const top = n > 1 ? THUMB.top + ((THUMB.bottom - THUMB.top) * page) / (n - 1) : THUMB.top;
    place(thumb, THUMB.x, top, THUMB.w, THUMB.h);
  }

  attachCloseX(root, onClose);   // ปุ่มปิด X มุมขวาบน (เดิมกระเป๋าไม่มีปุ่มปิด: ต้องแตะปุ่มกระเป๋าล่างกรอบ/แตะนอกกรอบ ซึ่งบนมือถือไม่มีที่ว่างให้แตะนอก)
  new MutationObserver(() => { if (!root.hidden && dirty) { dirty = false; render(); } }).observe(root, { attributes: true, attributeFilter: ["hidden"] });   // เปิดกระเป๋า = วาดของที่เปลี่ยนตอนปิดอยู่
  render();
  return {
    setItems(next) { items = next; if (root.hidden) { dirty = true; return; } render(); },
    setMoney(v) {
      if (NEW) { money.textContent = formatMoney(v); money.title = `${Math.max(0, Math.floor(v)).toLocaleString("en-US")} เบี้ย (แตะเพื่อเปิดร้าน)`; }
      else money.textContent = v.toLocaleString("th-TH");
    },
    setGold(v) { if (goldText) { goldText.textContent = formatMoney(v); goldText.title = `${Math.max(0, Math.floor(v)).toLocaleString("en-US")} ทอง`; } },
  };
}
