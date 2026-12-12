// กระเป๋าแบบใหม่เฉพาะมือถือ/จอสัมผัส (ออกแบบใหม่แนวนอน): แถบหมวดซ้าย · ค้นหา/เรียง/สลับตารางกับรายการ · ตารางเลื่อนได้เต็มพื้นที่ · ท้ายหน้าบอกจำนวน
// ใช้ชุดสีทอง-รักดำของเกม (ไม่ใช้ภาพกรอบใหญ่ จึงยืดตามจอได้) · คืนอินเทอร์เฟซเดียวกับ createInventory (setItems/setMoney/setGold) จึงสลับกันได้ใน main.ts
// เปิดอัตโนมัติเมื่อ (pointer: coarse) · ?mbag=0 ปิด (กลับกระเป๋าเดิม) · ?mbag=1 บังคับเปิด (ใช้ทดสอบบนคอม) · ข้อมูล/คำสั่งที่ส่ง server เหมือนเดิมทุกอย่าง
import { ITEMS, slotIcon, itemInTab, type BagTabKind, type ItemKind } from "../../../shared/items";
import { ANON_SPEED_PCT } from "../../../shared/mountConfig";
import { stackChunks } from "../../../shared/bagLimit";
import { EQUIP } from "../../../shared/equipment";
import { enhanceTableOf } from "../../../shared/enhanceConfig";
import { ELEMENT_NAME, itemLabel } from "../../../shared/elementScroll";
import type { InvItem, ItemRef } from "../../../shared/protocol";
import type { Inventory } from "../inventory";
import { createItemSlot } from "./itemSlot";
import { BAG_ASSET, formatMoney } from "./bagTheme";
import { button, detailCard } from "./theme/uiKit";
import { canAddHotkey, openHotkeyPicker } from "./quickSlots";
import { cmpAuto, cmpQuality } from "./bagSort";
import { isLocked, toggleLocked } from "../itemLock";
import { QUEST_SYSTEM_ENABLED } from "../../../shared/questRewardConfig";
import { ELEMENT_STYLE } from "./slotTheme";
import { openItemSheet, type SheetAction } from "./itemTooltipHook";
import { attachCloseX } from "./closeX";
import { askDiscard, askDiscardMany } from "./discardItem";

export function mobileBagEnabled(search: string = location.search): boolean {
  const q = new URLSearchParams(search).get("mbag");
  if (q === "0") return false;
  if (q === "1") return true;
  try { return matchMedia("(pointer: coarse)").matches; } catch { return false; }
}

const SVG = (d: string) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const TABS: { name: string; kind: BagTabKind | null; icon: string }[] = [
  { name: "ทั้งหมด", kind: null, icon: SVG('<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>') },
  { name: "ใช้ได้", kind: "use", icon: SVG('<path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 1.8 3h10.4a2 2 0 0 0 1.8-3l-5-9V3"/><path d="M7.5 15h9"/>') },
  { name: "อุปกรณ์", kind: "equip", icon: SVG('<path d="M14 4l6 0 0 6-9 9-3-3z"/><path d="M5 19l3-3M3 21l2-2"/>') },
  { name: "วัตถุดิบ", kind: "material", icon: SVG('<path d="M12 3l8 4v10l-8 4-8-4V7z"/><path d="M4 7l8 4 8-4M12 11v10"/>') },
  { name: "มอล", kind: "mall", icon: SVG('<path d="M5 8h14l-1 12H6z"/><path d="M9 8a3 3 0 0 1 6 0"/>') },
];
const SORTS = [{ id: "latest", name: "ล่าสุด" }, { id: "auto", name: "อัตโนมัติ" }, { id: "quality", name: "คุณภาพ" }, { id: "name", name: "ชื่อ" }, { id: "count", name: "จำนวน" }] as const;
type SortId = (typeof SORTS)[number]["id"];
const KIND_TH: Record<string, string> = { use: "ของใช้", equip: "อุปกรณ์", material: "วัตถุดิบ", quest: "ไอเท็มเควส" };

const MB_CSS = `
.mbag { position: fixed; inset: 56px 0 8px 0; margin: auto; z-index: var(--z-win, 6); width: min(900px, calc(94vw / var(--ui-s, 1))); height: min(560px, calc((100vh - 64px) / var(--ui-s, 1))); scale: var(--ui-s, none); display: flex; flex-direction: column;
  box-sizing: border-box; padding: 8px; border-radius: 14px; border: 2px solid #c9962e; color: #fff4d6; font-family: var(--font, Kanit, sans-serif); user-select: none; -webkit-user-select: none;
  background: linear-gradient(180deg, #2c1b3f 0%, #1b1234 100%); box-shadow: inset 0 0 0 2px #5a1f2a, 0 14px 30px rgba(0, 0, 0, 0.55); }
.mbag[hidden] { display: none; }
.mb-head { display: flex; align-items: center; gap: 8px; padding: 0 44px 6px 2px; min-height: 36px; }
.mb-head h2 { margin: 0; font-size: 18px; font-weight: 700; letter-spacing: 0.3px; color: #ffe9a8; display: flex; align-items: center; gap: 6px; white-space: nowrap; }
.mb-head h2 svg { width: 22px; height: 22px; }
.mb-chip { display: inline-flex; align-items: center; gap: 6px; height: 28px; padding: 0 10px; border-radius: 14px; border: 1px solid #8b6a24; background: rgba(0, 0, 0, 0.35); color: #fff4d6; font: inherit; font-size: 13px; font-weight: 600; white-space: nowrap; }
.mb-chip img { width: 18px; height: 18px; object-fit: contain; }
.mb-sp { flex: 1; }
button.mb-chip { cursor: pointer; -webkit-tap-highlight-color: transparent; }
.mb-body { display: flex; flex: 1; min-height: 0; gap: 8px; }
.mb-rail { display: flex; flex-direction: column; gap: 6px; width: 86px; flex: none; overflow-y: auto; min-height: 0; }
.mb-rail { scrollbar-width: none; } .mb-rail::-webkit-scrollbar { display: none; }
.mb-tab { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; flex: 1; min-height: 44px; padding: 4px 2px; border-radius: 10px; border: 1px solid #5d4a2e; background: #261a3a; color: #d9c79a; font: inherit; font-size: 12px; font-weight: 600; cursor: pointer; -webkit-tap-highlight-color: transparent; }
.mb-tab svg { width: 20px; height: 20px; }
.mb-tab.on { background: linear-gradient(180deg, #f2c75a, #c98f1f); color: #3a1d06; border-color: #ffe9a8; }
.mb-main { position: relative; flex: 1; min-width: 0; min-height: 0; display: flex; flex-direction: column; gap: 6px; }
.mb-tools { display: flex; gap: 6px; align-items: center; }
.mb-search { flex: 1; min-width: 0; height: 32px; padding: 0 10px; border-radius: 8px; border: 1px solid #8b6a24; background: rgba(0, 0, 0, 0.35); color: #fff4d6; font: inherit; font-size: 14px; user-select: text; -webkit-user-select: text; }
.mb-search::placeholder { color: #a8946a; }
.mb-chip.on { background: #e9b949; color: #3a1c08; border-color: #fff3d0; font-weight: 700; }
.mb-sort { height: 32px; border-radius: 8px; border: 1px solid #8b6a24; background: #261a3a; color: #fff4d6; font: inherit; font-size: 13px; padding: 0 6px; }
.mb-view { display: flex; border: 1px solid #8b6a24; border-radius: 8px; overflow: hidden; flex: none; }
.mb-view button { width: 34px; height: 32px; padding: 0; border: 0; background: #261a3a; color: #d9c79a; cursor: pointer; display: grid; place-items: center; }
.mb-view button svg { width: 18px; height: 18px; }
.mb-view button.on { background: #c98f1f; color: #3a1d06; }
.mb-grid { flex: 1; min-height: 0; overflow-y: auto; overscroll-behavior: contain; -webkit-overflow-scrolling: touch; touch-action: pan-y; padding: 8px; border-radius: 10px; background: #e9dcc0; box-shadow: inset 0 2px 6px rgba(60, 35, 10, 0.4);
  display: grid; grid-template-columns: repeat(auto-fill, minmax(58px, 1fr)); gap: 6px; align-content: start; }
.mb-cell { position: relative; aspect-ratio: 1; min-width: 0; }
.mb-cell .islot { width: 100%; height: 100%; }
.mb-name { display: none; }
.mb-grid.list { grid-template-columns: 1fr; gap: 4px; }
.mb-grid.list .mb-cell { aspect-ratio: auto; display: flex; align-items: center; gap: 10px; height: 52px; padding: 2px 6px; border-radius: 8px; background: rgba(255, 255, 255, 0.35); }
.mb-grid.list .mb-cell .islot { width: 48px; height: 48px; flex: none; }
.mb-grid.list .mb-name { display: block; flex: 1; min-width: 0; color: #3a2410; font-size: 14px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.mb-grid.list .mb-name small { display: block; font-weight: 400; color: #7a5a30; font-size: 12px; }
.mb-foot { display: flex; align-items: center; justify-content: space-between; gap: 8px; font-size: 12px; color: #d9c79a; min-height: 20px; }
.mb-detail { position: absolute; z-index: 3; max-width: min(300px, 90%); }
.mb-detail[hidden] { display: none; }
@media (orientation: portrait) {
  .mbag { inset: 56px 0 8px 0; height: min(calc((100vh - 64px) / var(--ui-s, 1)), 640px); }
  .mb-body { flex-direction: column; }
  .mb-rail { flex-direction: row; width: auto; overflow-x: auto; overflow-y: hidden; }
  .mb-tab { flex: 1 0 64px; flex-direction: row; gap: 4px; min-height: 38px; }
}
@media (max-height: 420px) { .mb-foot { display: none; } .mb-head { padding-bottom: 4px; } .mb-head h2 { font-size: 16px; } .mb-chip { height: 24px; } .mb-tab { min-height: 36px; font-size: 11px; } .mb-tab svg { width: 16px; height: 16px; } .mb-grid { grid-template-columns: repeat(auto-fill, minmax(50px, 1fr)); gap: 5px; padding: 6px; } }
`;
let cssIn = false;
function ensureCss() { if (cssIn) return; cssIn = true; const s = document.createElement("style"); s.id = "mbag-css"; s.textContent = MB_CSS; document.head.appendChild(s); }

const mk = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = "", text = ""): HTMLElementTagNameMap[K] => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };

/** root = <section id="bag"> · อาร์กิวเมนต์เหมือน createInventory */
export function createMobileBag(root: HTMLElement, onUse: (item: string) => void, onEquip: (item: string, inst?: string) => void, onClose: () => void, onQuest: () => void,
  onMoney: () => void, _onSettings: () => void, onEnhance?: (instId: string) => void, onDiscard?: (item: string, count: number, inst?: string) => void, onSell?: () => void): Inventory {
  ensureCss();
  let items: InvItem[] = [];
  let tab = 0, sort: SortId = "latest", query = "", list = false, selected: string | null = null;
  let multi = false; const picked = new Set<string>();   // เลือกหลายชิ้นเพื่อทิ้ง
  let dirty = false;   // ของเปลี่ยนตอนกระเป๋าปิดอยู่: ยังไม่สร้างตาราง (สร้างตอนเปิด) — เดิมสร้างภาพไอคอนทุกชิ้นใหม่ทุกครั้งที่ของเข้า/ออก แม้กระเป๋าปิด ทำให้เครื่องหน่วง/โหลดไอคอนซ้ำเป็นล้านครั้ง

  root.className = "mbag";
  root.replaceChildren();
  root.setAttribute("role", "dialog");
  root.setAttribute("aria-label", "กระเป๋า");

  // ---- หัว: ชื่อ · จำนวนชิ้น · เบี้ย (แตะ = เปิดร้าน) · เควส
  const head = mk("div", "mb-head");
  const title = mk("h2"); title.innerHTML = `${SVG('<path d="M7 8V6a5 5 0 0 1 10 0v2"/><rect x="4" y="8" width="16" height="13" rx="3"/><path d="M9 14h6"/>')}<span>กระเป๋า</span>`;
  const countChip = mk("span", "mb-chip", "0 ชิ้น");
  const moneyChip = mk("button", "mb-chip"); moneyChip.type = "button"; moneyChip.title = "แตะเพื่อเปิดร้าน"; moneyChip.onclick = onMoney;
  moneyChip.innerHTML = `<img src="${BAG_ASSET.cowrie.src}" srcset="${BAG_ASSET.cowrie.set}" sizes="18px" alt="" draggable="false" /><span>0</span>`;
  void onQuest; void QUEST_SYSTEM_ENABLED;   // ปุ่มเควสในกระเป๋าเอาออก (ผู้ใช้สั่ง 2026-10-14 · มีปุ่มเควสแยกอยู่แล้ว)
  const sellBtn = mk("button", "mb-chip", "ขายของ"); sellBtn.type = "button"; sellBtn.title = "เปิดร้านแม่ค้ายา (ซื้อ/ขาย) จากที่ไหนก็ได้"; sellBtn.hidden = !onSell;
  sellBtn.onclick = () => { if (onSell) { onSell(); } };
  head.append(title, mk("span", "mb-sp"), countChip, ...(onSell ? [sellBtn] : []), moneyChip);

  // ---- แถบหมวด
  const rail = mk("nav", "mb-rail");
  const tabEls = TABS.map((t, i) => {
    const b = mk("button", "mb-tab"); b.type = "button"; b.innerHTML = `${t.icon}<span>${t.name}</span>`;
    b.onclick = () => { tab = i; grid.scrollTop = 0; hideDetail(); render(); };
    rail.appendChild(b);
    return b;
  });

  // ---- เครื่องมือ: ค้นหา · เรียง · ตาราง/รายการ
  const search = mk("input", "mb-search"); search.type = "search"; search.placeholder = "ค้นหาไอเทม"; search.setAttribute("aria-label", "ค้นหาไอเทม"); search.autocomplete = "off";
  search.oninput = () => { query = search.value.trim().toLowerCase(); grid.scrollTop = 0; hideDetail(); render(); };
  // ปุ่มจัดเรียงอัตโนมัติปุ่มเดียว (แทนเมนูเลือกเรียง): กด = เรียงอุปกรณ์→ยา→วัตถุดิบ→เควส ตามคุณภาพ/ตีบวก · กดอีกครั้ง = กลับลำดับเดิม (ล่าสุดก่อน)
  const sortBtn = mk("button", "mb-chip", "จัดเรียงอัตโนมัติ"); sortBtn.type = "button"; sortBtn.setAttribute("aria-pressed", "false");
  sortBtn.onclick = () => { sort = sort === "auto" ? "latest" : "auto"; sortBtn.setAttribute("aria-pressed", String(sort === "auto")); sortBtn.classList.toggle("on", sort === "auto"); grid.scrollTop = 0; render(); };
  const view = mk("div", "mb-view");
  const vGrid = mk("button"); vGrid.type = "button"; vGrid.setAttribute("aria-label", "แสดงเป็นตาราง"); vGrid.innerHTML = SVG('<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>');
  const vList = mk("button"); vList.type = "button"; vList.setAttribute("aria-label", "แสดงเป็นรายการ"); vList.innerHTML = SVG('<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>');
  vGrid.onclick = () => { list = false; render(); }; vList.onclick = () => { list = true; render(); };
  view.append(vGrid, vList);
  const multiBtn = mk("button", "mb-chip", "เลือกหลายชิ้น"); multiBtn.type = "button"; multiBtn.hidden = !onDiscard;
  const goBtn = mk("button", "mb-chip", "ทิ้ง (0)"); goBtn.type = "button"; goBtn.hidden = true; goBtn.style.cssText = "background:rgba(140,30,30,.9);color:#fff";
  const refreshMulti = () => { multiBtn.textContent = multi ? "ยกเลิกเลือก" : "เลือกหลายชิ้น"; goBtn.hidden = !multi || picked.size === 0; goBtn.textContent = `ทิ้ง (${picked.size})`; };
  multiBtn.onclick = () => { multi = !multi; picked.clear(); hideDetail(); refreshMulti(); render(); };
  goBtn.onclick = async () => {
    const rows = allKeys().filter((k) => picked.has(k.key) && !isLocked(k.it.item, k.ref?.id));
    if (!rows.length || !(await askDiscardMany(rows.map((k) => ({ name: ITEMS[k.it.item].name, count: k.ref ? 1 : k.it.count }))))) return;
    for (const k of rows) onDiscard?.(k.it.item, k.ref ? 1 : k.it.count, k.ref?.id);
    multi = false; picked.clear(); refreshMulti();
  };
  const tools = mk("div", "mb-tools"); tools.append(search, sortBtn, view, multiBtn, goBtn);

  const grid = mk("div", "mb-grid"); grid.setAttribute("role", "list");
  const foot = mk("div", "mb-foot");
  const footL = mk("span"), footR = mk("span", "", "แตะไอเทมเพื่อดูรายละเอียด");
  foot.append(footL, footR);
  const detailBox = mk("div", "mb-detail"); detailBox.hidden = true;
  const main = mk("div", "mb-main"); main.append(tools, grid, foot, detailBox);
  const body = mk("div", "mb-body"); body.append(rail, main);
  root.append(head, body);
  attachCloseX(root, onClose);   // ปุ่ม X มุมขวาบน (ตัวช่วยกลางของเกม)

  const hideDetail = () => { detailBox.hidden = true; };
  grid.addEventListener("scroll", hideDetail, { passive: true });
  root.addEventListener("pointerdown", (e) => { const t = e.target as HTMLElement; if (!t.closest(".mb-detail, .mb-cell")) hideDetail(); });

  // ชิ้นอุปกรณ์ที่มี inst แสดงหนึ่งช่องต่อหนึ่งชิ้น (คีย์ = "ชนิด#รหัสชิ้น") ที่เหลือรวมเป็นช่องเดียวต่อชนิด — เหมือนกระเป๋าเดิม
  type Key = { it: InvItem; ref: ItemRef | null; key: string; name: string };
  const keysOf = (): Key[] => {
    const kind = TABS[tab].kind;
    const out: Key[] = [];
    for (const it of items) {
      const def = ITEMS[it.item];
      if (!def || !itemInTab(def, kind)) continue;
      const rows: Key[] = def.kind === "equip" && it.inst?.length ? it.inst.map((r) => ({ it, ref: r, key: `${it.item}#${r.id}`, name: itemLabel(def.name, r.enhance, r.element) })) : stackChunks(it.count).map((n, i) => ({ it: i === 0 && n === it.count ? it : { ...it, count: n }, ref: null, key: i === 0 ? it.item : `${it.item}~${i}`, name: def.name }));   // กองละ 999
      for (const r of rows) if (!query || r.name.toLowerCase().includes(query) || def.name.toLowerCase().includes(query)) out.push(r);
    }
    if (sort === "auto") out.sort((a, b) => cmpAuto({ item: a.it.item, ref: a.ref }, { item: b.it.item, ref: b.ref }));
    else if (sort === "quality") out.sort((a, b) => cmpQuality({ item: a.it.item, ref: a.ref }, { item: b.it.item, ref: b.ref }));
    else if (sort === "name") out.sort((a, b) => a.name.localeCompare(b.name, "th"));
    else if (sort === "count") out.sort((a, b) => (b.ref ? 1 : b.it.count) - (a.ref ? 1 : a.it.count));
    return out;
  };

  async function discard(k: Key, count: number) {
    const def = ITEMS[k.it.item]; if (!def || !onDiscard) return;
    const note = k.ref && k.ref.enhance > 0 ? `ชิ้นนี้ตีบวก +${k.ref.enhance} แล้ว` : "";
    if (isLocked(k.it.item, k.ref?.id)) return;   // ล็อกอยู่ = ทิ้งไม่ได้
    const n = await askDiscard(k.name, count, note);
    if (n > 0) onDiscard(k.it.item, n, k.ref?.id);
  }

  function showDetail(k: Key, cell: HTMLElement) {
    const def = ITEMS[k.it.item], eq = EQUIP[k.it.item], ref = k.ref;
    const note = def.heal ? `เติมเลือด ${def.heal}` : def.vipDays ? `ใช้แล้ว VIP +${def.vipDays >= 1 ? `${def.vipDays} วัน` : `${Math.round(def.vipDays * 24)} ชม.`} (ต่อจากวันหมดเดิม)` : def.sp ? `เติม SP ${def.sp}` : def.roosterRent ? (def.roosterDays === 0 ? "ใช้แล้วได้ไก่ชนยักษ์ถาวร · กด R เพื่อขี่" : `ใช้แล้วได้ไก่ชนยักษ์ ${def.roosterDays ?? 7} วัน (ต่อจากวันหมดเดิม) · กด R เพื่อขี่`) : def.buffaloPass ? "ใช้แล้วได้ควายศึกถาวร · กด R เพื่อขี่" : def.elephPass ? "ใช้แล้วได้ช้างเผือกน้อยถาวร · กด R เพื่อขี่" : def.achTitle ? "ใช้แล้วได้ฉายา「เจ้ามหานที」ถาวร (ใส่ให้เลย) · เปลี่ยน/ถอดได้ที่หน้าความสำเร็จ" : def.anonPass ? `ใช้แล้วได้สัตว์ขี่ปลาอานนท์ถาวร (เดินเร็วขึ้น ${ANON_SPEED_PCT}%) · กด R เพื่อขี่` : def.dropTicket ? "ใช้แล้วดรอป x2 เพิ่มเวลา 1 ชม. (นับเฉพาะตอนออนไลน์)" : def.rerollScroll ? "ใช้แล้วเปิดช่างตีบวก หน้ารีออฟ (สุ่มออฟใหม่ให้อุปกรณ์ที่มีออฟ)" : def.renameCard ? "ใช้แล้วตั้งชื่อตัวละครใหม่ (ชื่อซ้ำไม่ได้)" : def.genderCard ? "ใช้แล้วสลับเพศตัวละคร ชาย↔หญิง (สีผม/สีตาเดิม)" : def.expPassMs ? `ใช้แล้ว EXP x2 ${Math.round(def.expPassMs / 86_400_000)} วัน (นับเวลาจริง ออฟไลน์ก็เดิน)` : def.expTicket ? "ใช้แล้ว EXP +50% เพิ่มเวลา 2 ชม. (นับเฉพาะตอนออนไลน์)" : def.scroll ? "ใช้ที่หน้าตีบวก → ใส่ธาตุให้อาวุธ" : eq ? "อุปกรณ์ สวมใส่ได้" : def.kind === "material" ? "วัตถุดิบ" : def.kind === "quest" ? "ไอเท็มเควส" : "";
    const el = def.scroll && ELEMENT_STYLE[def.scroll as keyof typeof ELEMENT_STYLE] ? `ธาตุ${ELEMENT_STYLE[def.scroll as keyof typeof ELEMENT_STYLE].name}` : "";
    if (eq) {   // ?tooltip=1: อุปกรณ์เปิด bottom sheet (รายละเอียดเต็ม + ปุ่ม) แทนการ์ดเล็ก
      const lockedEq = isLocked(k.it.item, ref?.id);
      const acts: SheetAction[] = [{ label: "สวมใส่", main: true, run: () => onEquip(k.it.item, ref?.id) }, { label: lockedEq ? "ปลดล็อก" : "ล็อก (กันขาย)", run: () => { toggleLocked(k.it.item, ref?.id); render(); } }];
      if (ref && onEnhance && enhanceTableOf(eq.slot) !== null) acts.push({ label: "ตีบวก", tone: "enhance", run: () => onEnhance(ref.id) });
      if (onDiscard && ref && !lockedEq) acts.push({ label: "ทิ้ง", run: () => void discard(k, 1) });
      if (openItemSheet({ item: k.it.item, ref, hint: "" }, acts)) { hideDetail(); return; }
    }
    const card = detailCard({ title: itemLabel(def.name, ref?.enhance ?? 0, ref?.element), subtitle: [KIND_TH[def.kind] ?? "", el].filter(Boolean).join(" · "), lines: [ref ? `ระดับตีบวก +${ref.enhance}` : `จำนวน ×${k.it.count}`, ...(ref?.element ? [`ธาตุ: ${ELEMENT_NAME[ref.element]}`] : []), ...(note ? [note] : [])] });
    const act = def.heal || def.sp || def.expTicket || def.expPassMs || def.dropTicket || def.wingToggle || def.wskinToggle || def.costumeToggle || def.saddle || def.roosterRent || def.buffaloPass || def.elephPass || def.anonPass || def.achTitle || def.genderCard || def.renameCard || def.rerollScroll || def.vipDays || def.classCard ? { label: "ใช้", fn: () => onUse(k.it.item) } : eq ? { label: "สวมใส่", fn: () => onEquip(k.it.item, ref?.id) } : null;
    if (eq) void import("./equipCompare").then((m) => { const cmp = m.compareBlock(k.it.item, ref); if (cmp && card.isConnected) { const acts = card.querySelector(".acts"); if (acts) card.insertBefore(cmp, acts); else card.appendChild(cmp); } });   // เทียบกับของที่สวมอยู่ (โหลดตอนใช้ ไม่ให้โค้ดทูลทิปอยู่ใน main chunk)
    const lockedNow = isLocked(k.it.item, ref?.id);
    const canDiscard = !!onDiscard && def.kind !== "quest" && (!eq || !!ref) && !lockedNow;
    {
      const row = mk("div", "acts");
      if (act) row.appendChild(button(act.label, { variant: "main", onClick: () => { act.fn(); hideDetail(); } }));
      if (ref && eq && onEnhance && enhanceTableOf(eq.slot) !== null) row.appendChild(button("ตีบวก", { variant: "enhance", onClick: () => { onEnhance(ref.id); hideDetail(); } }));
      if (canAddHotkey(k.it.item)) row.appendChild(button("เพิ่ม hotkey", { onClick: () => { hideDetail(); openHotkeyPicker(k.it.item); } }));
      row.appendChild(button(lockedNow ? "ปลดล็อก" : "ล็อก", { onClick: () => { toggleLocked(k.it.item, ref?.id); hideDetail(); render(); } }));   // ล็อก = กันขาย/ทิ้งพลาด (เก็บในเครื่อง · ร้าน/ตลาดเคารพ)
      if (canDiscard) row.appendChild(button("ทิ้ง", { onClick: () => { hideDetail(); void discard(k, ref ? 1 : k.it.count); } }));
      card.appendChild(row);
    }
    detailBox.replaceChildren(card);
    detailBox.hidden = false;
    const r = cell.getBoundingClientRect(), mr = main.getBoundingClientRect(), w = detailBox.offsetWidth, h = detailBox.offsetHeight;
    const x = Math.max(4, Math.min(r.left - mr.left + r.width / 2 - w / 2, mr.width - w - 4));
    let y = r.bottom - mr.top + 6;
    if (y + h > mr.height - 4) y = Math.max(4, r.top - mr.top - h - 6);
    detailBox.style.left = `${x}px`; detailBox.style.top = `${y}px`;
  }

  const allKeys = (): Key[] => {   // ทุกหมวด ไม่กรองคำค้น (ใช้ตอนทิ้งที่เลือกไว้)
    const out: Key[] = [];
    for (const it of items) { const def = ITEMS[it.item]; if (!def) continue; if (def.kind === "equip" && it.inst?.length) for (const r of it.inst) out.push({ it, ref: r, key: `${it.item}#${r.id}`, name: def.name }); else stackChunks(it.count).forEach((n, i) => out.push({ it: i === 0 && n === it.count ? it : { ...it, count: n }, ref: null, key: i === 0 ? it.item : `${it.item}~${i}`, name: def.name })); }
    return out;
  };
  const canPick = (k: Key) => { const def = ITEMS[k.it.item]; return !isLocked(k.it.item, k.ref?.id) && !!onDiscard && def.kind !== "quest" && (!EQUIP[k.it.item] || !!k.ref); };

  /** เติมช่องว่างให้เต็มพื้นที่ที่มองเห็นอย่างน้อย (ตารางโหมดตารางเท่านั้น) */
  function fillEmpty(n: number) {
    if (list || !grid.clientWidth) return;
    const cols = getComputedStyle(grid).gridTemplateColumns.split(" ").length || 1;
    const first = grid.querySelector<HTMLElement>(".mb-cell");
    const cellH = first ? first.getBoundingClientRect().height + 6 : 64;
    const rows = Math.max(Math.ceil(grid.clientHeight / cellH), Math.ceil(n / cols));
    for (let i = n; i < rows * cols; i++) { const c = mk("div", "mb-cell"); c.setAttribute("aria-hidden", "true"); c.appendChild(createItemSlot({ name: "", empty: true, size: "fill" }, "div").el); grid.appendChild(c); }
  }

  let lastSig = "";   // เนื้อหาเดิมเป๊ะ = ไม่สร้างตารางใหม่ (กันเด้งขึ้นบนสุดตอนเลื่อน เมื่อเซิร์ฟเวอร์ส่งกระเป๋าซ้ำ)
  function render() {
    tabEls.forEach((b, i) => { b.classList.toggle("on", i === tab); b.setAttribute("aria-pressed", String(i === tab)); });
    vGrid.classList.toggle("on", !list); vList.classList.toggle("on", list);
    grid.classList.toggle("list", list);
    const keys = keysOf();
    const sig = JSON.stringify([keys.map((k) => [k.key, k.it.count, k.ref?.enhance, k.ref?.element, k.ref?.roll?.q, isLocked(k.it.item, k.ref?.id)]), selected, multi, [...picked], list, grid.clientWidth, tab]);   // ไม่รวมความสูง: มือถือเลื่อนแล้วแถบที่อยู่เบราว์เซอร์หดทำให้ความสูงเปลี่ยน → สร้างตารางใหม่กลางการเลื่อน (หยุดแรงเลื่อน/เด้งขึ้นบน)
    if (sig === lastSig && grid.childElementCount > 0) return;
    lastSig = sig;
    const keep = grid.scrollTop;
    grid.replaceChildren();
    for (const k of keys) {
      const def = ITEMS[k.it.item], eq = EQUIP[k.it.item], ref = k.ref;
      const hint = def.heal || def.sp || def.expTicket || def.expPassMs || def.dropTicket || def.wingToggle || def.wskinToggle || def.costumeToggle || def.saddle || def.roosterRent || def.buffaloPass || def.elephPass || def.anonPass || def.achTitle || def.genderCard || def.renameCard || def.rerollScroll || def.vipDays || def.classCard ? " · แตะเพื่อดูรายละเอียด/ใช้" : eq ? " · แตะเพื่อดูรายละเอียด/สวมใส่" : "";
      const cell = mk("div", "mb-cell"); cell.setAttribute("role", "listitem");
      const slot = createItemSlot({
        name: def.name, ...slotIcon(def), element: ref ? ref.element : def.scroll, enhance: ref ? ref.enhance : undefined, quality: ref?.roll?.q, mall: !!def.mall,
        itemLocked: isLocked(k.it.item, ref?.id), quantity: !ref && k.it.count > 1 ? k.it.count : undefined, selected: multi ? picked.has(k.key) : selected === k.key, size: "fill", title: `${k.name}${ref ? "" : ` ×${k.it.count}`}${hint}`,
        onClick: () => { if (multi) { if (canPick(k)) { if (picked.has(k.key)) picked.delete(k.key); else picked.add(k.key); refreshMulti(); } render(); return; } selected = k.key; render(); const c = grid.querySelector<HTMLElement>(`[data-k="${CSS.escape(k.key)}"]`); if (c) showDetail(k, c); },
      });
      cell.dataset.k = k.key;
      cell.appendChild(slot.el);
      const nm = mk("div", "mb-name", k.name); if (!ref) { const s = mk("small", "", `×${k.it.count}`); nm.appendChild(s); } else if (ref.enhance > 0) { nm.appendChild(mk("small", "", `+${ref.enhance}`)); }
      cell.appendChild(nm);
      grid.appendChild(cell);
    }
    fillEmpty(keys.length);
    grid.scrollTop = keep;
    const pieces = items.reduce((a, i) => a + (ITEMS[i.item] ? i.count : 0), 0), species = items.filter((i) => ITEMS[i.item]).length;
    countChip.textContent = `${pieces} ชิ้น`;
    footL.textContent = `${species} ชนิด · ${pieces} ชิ้น${keys.length !== species && (query || TABS[tab].kind) ? ` · แสดง ${keys.length}` : ""}`;
  }
  let lastW = -1;
  new ResizeObserver(() => { if (root.hidden) return; const w = grid.clientWidth; if (w === lastW) return; lastW = w; render(); }).observe(grid);   // เปลี่ยนเฉพาะความสูง (แถบเบราว์เซอร์) = ไม่วาดใหม่
  // เปิด/ปิดกระเป๋า = ยกเลิกโหมดเลือกหลายชิ้นเสมอ (เดิมโหมดค้างข้ามการปิด-เปิด ผู้เล่นเผลอทิ้งของมีค่า)
  new MutationObserver(() => {
    if (multi || picked.size) { multi = false; picked.clear(); refreshMulti(); hideDetail(); dirty = false; if (!root.hidden) render(); else dirty = true; return; }
    if (!root.hidden && dirty) { dirty = false; render(); }
  }).observe(root, { attributes: true, attributeFilter: ["hidden"] });

  render();
  return {
    setItems(next) { items = next; if (root.hidden) { dirty = true; return; } render(); },
    setMoney(v) { const s = moneyChip.querySelector("span"); if (s) s.textContent = formatMoney(v); moneyChip.title = `${Math.max(0, Math.floor(v)).toLocaleString("en-US")} เบี้ย (แตะเพื่อเปิดร้าน)`; },
    setGold() { /* เกมยังไม่มีเงินเติม */ },
  };
}
