// hotkey ยา: ผู้เล่นเลือกได้ว่าปุ่มยาเลือด (Q) / ปุ่มยา SP (E) ที่มีอยู่แล้วบนจอ จะใช้ยาตัวไหน (เช่น ยาแดงใหญ่)
// ไม่สร้างปุ่มใหม่ — แค่เปลี่ยนไอเทมของ 2 ปุ่มเดิม · ตั้งจากกระเป๋า (ปุ่ม "เพิ่ม hotkey") หรือ คอมลากยาจากกระเป๋าไปวางที่ช่อง
// เก็บใน localStorage ของเครื่อง · server ยังตัดสินการกินเอง ({t:"use"}) เหมือนเดิม
import { ITEMS } from "../../../shared/items";

export type PotionSlot = "hp" | "sp";
export const SLOT_DEFAULT: Record<PotionSlot, string> = { hp: "potion_red", sp: "potion_sky" };
export const SLOT_LABEL: Record<PotionSlot, string> = { hp: "ปุ่มยาเลือด", sp: "ปุ่มยา SP" };
export const SLOT_KEY: Record<PotionSlot, string> = { hp: "Q", sp: "E" };
const KEY = "qs.potion";

/** ยานี้ใส่ปุ่มไหนได้ (ยาเติมเลือด → hp · ยาเติม SP → sp · อื่น ๆ = null) */
export const slotOfItem = (item: string): PotionSlot | null => {
  const d = ITEMS[item];
  if (!d || d.kind === "equip") return null;
  return d.heal ? "hp" : d.sp ? "sp" : null;
};
export const hotkeyable = (item: string): boolean => slotOfItem(item) !== null;
/** key ช่องกระเป๋า ("ชนิด" หรือ "ชนิด#รหัส") → ชนิดไอเทม */
export const itemOfBagKey = (key: string | undefined): string | null => { if (!key) return null; const i = key.indexOf("#"); return i < 0 ? key : key.slice(0, i); };

export type SlotItems = Record<PotionSlot, string>;
export function parseSlots(raw: string | null): SlotItems {
  let a: Record<string, unknown> = {};
  try { const p = JSON.parse(raw ?? "null"); if (p && typeof p === "object") a = p as Record<string, unknown>; } catch { a = {}; }
  const pick = (s: PotionSlot): string => { const v = a[s]; return typeof v === "string" && slotOfItem(v) === s ? v : SLOT_DEFAULT[s]; };
  return { hp: pick("hp"), sp: pick("sp") };
}
/** ตั้งยา item ให้ปุ่มของมัน (ผิดชนิด = ไม่เปลี่ยน) */
export function withItem(cur: SlotItems, item: string): SlotItems {
  const s = slotOfItem(item);
  return s ? { ...cur, [s]: item } : cur;
}

let cur: SlotItems | null = null;
let enabled = false;
const listeners = new Set<() => void>();
const read = (): SlotItems => { try { return parseSlots(localStorage.getItem(KEY)); } catch { return parseSlots(null); } };
export const slotItems = (): SlotItems => (cur ??= read());
export const slotItem = (s: PotionSlot): string => slotItems()[s];
export function setSlotItem(item: string): void {
  const next = withItem(slotItems(), item);
  if (next === cur) return;
  cur = next;
  try { localStorage.setItem(KEY, JSON.stringify(cur)); } catch { /* ไม่มี storage = ข้าม */ }
  listeners.forEach((f) => f());
}
export const resetSlot = (s: PotionSlot): void => setSlotItem(SLOT_DEFAULT[s]);
export const onSlotsChange = (f: () => void): void => { listeners.add(f); };
/** ปุ่มสกิลชุดใหม่เรียกตอนติดตั้งปุ่มยา (ไม่มีปุ่มยา = ไม่แสดงปุ่ม "เพิ่ม hotkey") */
export const enableHotkeys = (): void => { enabled = true; };
export const canAddHotkey = (item: string): boolean => enabled && hotkeyable(item);

const CSS = `
#qs-pick { position: fixed; inset: 0; z-index: 3100; display: flex; align-items: center; justify-content: center; background: rgba(0,0,0,.55); font-family: 'Sarabun', sans-serif; }
#qs-pick .qs-card { max-height: calc(100dvh - 32px); overflow-y: auto; width: min(320px, calc(100vw - 32px)); padding: 14px; border-radius: 16px; border: 2px solid #e8c36a; background: #3a1214; color: #fff0c8; box-shadow: 0 8px 30px rgba(0,0,0,.6); }
#qs-pick h4 { margin: 0 0 4px; font-size: 16px; text-align: center; } #qs-pick p { margin: 0 0 10px; font-size: 12px; opacity: .85; text-align: center; }
#qs-pick button { width: 100%; min-height: 46px; margin-bottom: 8px; border-radius: 12px; border: 2px solid #e8c36a; font: 700 14px 'Sarabun', sans-serif; cursor: pointer; background: #a8201f; color: #fff0c8; }
#qs-pick button.g { background: #f7e3a8; color: #7a1515; } #qs-pick button:disabled { opacity: .45; }
#qs-tray { position: fixed; z-index: 2300; left: 50%; top: 10px; transform: translateX(-50%); display: flex; gap: 8px; align-items: center; padding: 8px 12px; border-radius: 14px; border: 2px solid #e8c36a; background: rgba(40,14,16,.92); color: #fff0c8; font: 600 12px 'Sarabun', sans-serif; pointer-events: none; }
#qs-tray .qs-drop { min-width: 96px; padding: 6px 8px; border-radius: 10px; border: 2px dashed #e8c36a; text-align: center; opacity: .45; } #qs-tray .qs-drop.ok { opacity: 1; pointer-events: auto; } #qs-tray .qs-drop.hot { background: #a8201f; border-style: solid; }
#qs-tray b { display: block; font-size: 13px; color: #ffd35a; } #qs-tray small { display: block; font-size: 10px; opacity: .9; white-space: nowrap; }
#qs-ghost { position: fixed; z-index: 2400; width: 40px; height: 40px; margin: -20px 0 0 -20px; pointer-events: none; opacity: .9; } #qs-ghost img { width: 100%; height: 100%; image-rendering: pixelated; }
`;
const css = () => { if (!document.getElementById("qs-css")) { const st = document.createElement("style"); st.id = "qs-css"; st.textContent = CSS; document.head.appendChild(st); } };

// ---------- hotkey สกิล: เลือกว่าสกิลอยู่ช่องไหนของแถบสกิล (ปุ่มสกิลชุดใหม่ลงทะเบียนตัวเองตอนติดตั้ง) ----------
type SkillSlotApi = {
  has(id: string): boolean; open(id: string): void; inBar?(id: string): boolean;
  /** แตะปุ่มบนแถบสกิล: เลือกสกิลที่จะใส่ช่องนี้ (รวมสกิลที่ยังไม่ได้ใส่ช่อง เช่น สกิลสาย) */
  openAt?(id: string): void;
  /** สกิลขั้นสูง (สาย) ที่เรียนแล้วแต่ไม่ได้ใส่ช่อง เพราะช่องเต็มด้วยสกิลขั้นต่ำ (ชื่อ) */
  promotable?(): string[];
  /** ใส่สกิลขั้นสูงแทนสกิลขั้นต่ำ (ตามโควตา) */
  promote?(): void;
  /** ชุดสกิลที่ใส่ช่องอยู่ (ลำดับ = ช่อง) · null = ไม่มีระบบชุดสกิล */
  loadoutIds?(): string[] | null;
  /** ใส่ชุดสกิลทั้งชุด (ส่ง skill_loadout · server ตรวจเอง) */
  applyLoadout?(ids: string[]): void;
  cls?(): string | null;
};
let skillApi: SkillSlotApi | null = null;
export const registerSkillSlots = (a: SkillSlotApi): void => { skillApi = a; };
export const openSkillSlotAt = (id: string): void => { (skillApi?.openAt ?? skillApi?.open)?.(id); };
export const promotableSkills = (): string[] => skillApi?.promotable?.() ?? [];
export const promoteSkills = (): void => { skillApi?.promote?.(); };
export const currentLoadout = (): string[] | null => skillApi?.loadoutIds?.() ?? null;
export const applySkillLoadout = (ids: string[]): void => { skillApi?.applyLoadout?.(ids); };
export const skillClass = (): string | null => skillApi?.cls?.() ?? null;
/** สกิลนี้ใส่ช่องอยู่ไหม (ชุดสกิล โจมตี 6 / บัฟ 2) · ไม่รู้ = true */
export const skillInBar = (id: string): boolean => skillApi?.inBar?.(id) ?? true;
/** สกิลนี้อยู่ในแถบสกิลและจัดช่องได้ไหม (หน้าต่างสกิลใช้ตัดสินว่าจะแสดงปุ่ม) */
export const canSetSkillSlot = (id: string): boolean => !!skillApi?.has(id);
export const openSkillSlotPicker = (id: string): void => { skillApi?.open(id); };

/** หน้าต่างเลือกช่อง: รายการช่อง (บอกว่าใครอยู่) → onPick(index) · onReset = คืนลำดับเริ่มต้น */
export function openSlotChoice(o: { title: string; sub: string; slots: { label: string; who: string; current: boolean }[]; onPick(i: number): void; onReset?(): void; extra?: { label: string; onClick(): void } }): void {
  if (document.getElementById("qs-pick")) return;
  css();
  const ov = document.createElement("div"); ov.id = "qs-pick";
  const esc = (t: string) => t.replace(/[&<>]/g, (c) => (c === "&" ? "&amp;" : c === "<" ? "&lt;" : "&gt;"));
  ov.innerHTML = `<div class="qs-card"><h4>${esc(o.title)}</h4><p>${esc(o.sub)}</p>
    ${o.slots.map((s, i) => `<button type="button" data-i="${i}"${s.current ? " disabled" : ""}>${esc(s.label)} · ${esc(s.who)}${s.current ? " (ตอนนี้)" : ""}</button>`).join("")}
    ${o.extra ? `<button type="button" class="g" data-extra>${esc(o.extra.label)}</button>` : ""}${o.onReset ? '<button type="button" class="g" data-reset>คืนลำดับเริ่มต้น</button>' : ""}<button type="button" class="g" data-x>ปิด</button></div>`;
  ov.addEventListener("click", (e) => {
    const t = e.target as HTMLElement, b = t.closest<HTMLButtonElement>("[data-i]");
    if (b && !b.disabled) { o.onPick(Number(b.dataset.i)); ov.remove(); return; }
    if (t.closest("[data-reset]")) { o.onReset?.(); ov.remove(); return; }
    if (t.closest("[data-extra]")) { o.extra?.onClick(); ov.remove(); return; }
    if (t === ov || t.closest("[data-x]")) ov.remove();
  });
  document.body.appendChild(ov);
}

/** หน้าต่างยืนยัน: ตั้งยานี้เป็นปุ่มยาเลือด/SP · หรือคืนค่าเริ่มต้น */
export function openHotkeyPicker(item: string): void {
  const slot = slotOfItem(item);
  if (!enabled || !slot || document.getElementById("qs-pick")) return;
  css();
  const ov = document.createElement("div"); ov.id = "qs-pick";
  const cur0 = slotItem(slot), isCur = cur0 === item, isDef = cur0 === SLOT_DEFAULT[slot];
  ov.innerHTML = `<div class="qs-card"><h4>ตั้งเป็น ${SLOT_LABEL[slot]}</h4>
    <p>${SLOT_LABEL[slot]} (${SLOT_KEY[slot]}) ตอนนี้ใช้ ${ITEMS[cur0]?.name ?? cur0}<br>จะเปลี่ยนเป็น ${ITEMS[item].name}</p>
    <button type="button" data-ok${isCur ? " disabled" : ""}>${isCur ? "ใช้อยู่แล้ว" : `ใช้ ${ITEMS[item].name} ที่ปุ่มนี้`}</button>
    <button type="button" class="g" data-def${isDef ? " disabled" : ""}>คืนค่าเริ่มต้น (${ITEMS[SLOT_DEFAULT[slot]]?.name})</button>
    <button type="button" class="g" data-x>ปิด</button></div>`;
  ov.addEventListener("click", (e) => {
    const t = e.target as HTMLElement;
    if (t.closest("[data-ok]") && !isCur) { setSlotItem(item); ov.remove(); return; }
    if (t.closest("[data-def]") && !isDef) { resetSlot(slot); ov.remove(); return; }
    if (t === ov || t.closest("[data-x]")) ov.remove();
  });
  document.body.appendChild(ov);
}

/** คอม: ลากยาจากกระเป๋า (ช่องที่มี data-bag-key) ไปวางที่ช่อง Q/E ที่ขึ้นด้านบนจอ */
let dragMounted = false;
export function mountHotkeyDrag(): void {
  if (dragMounted) return;
  dragMounted = true;
  css();
  if (matchMedia("(pointer: coarse)").matches) return;
  let tray: HTMLDivElement | null = null, ghost: HTMLDivElement | null = null;
  let drag: { item: string; slot: PotionSlot; sx: number; sy: number; on: boolean } | null = null;
  const slotAt = (x: number, y: number): PotionSlot | null => (document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-qs-drop].ok")?.dataset.qsDrop as PotionSlot | undefined) ?? null;
  const end = () => { tray?.remove(); ghost?.remove(); tray = ghost = null; drag = null; };
  document.addEventListener("pointerdown", (e) => {
    if (!enabled || e.button !== 0) return;
    const cell = (e.target as HTMLElement | null)?.closest<HTMLElement>("[data-bag-key]");
    const item = itemOfBagKey(cell?.dataset.bagKey), slot = item ? slotOfItem(item) : null;
    if (item && slot) drag = { item, slot, sx: e.clientX, sy: e.clientY, on: false };
  }, true);
  document.addEventListener("pointermove", (e) => {
    if (!drag) return;
    if (!drag.on) {
      if (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 8) return;
      drag.on = true;
      tray = document.createElement("div"); tray.id = "qs-tray";
      tray.innerHTML = `<span>ลากมาวาง</span>` + (["hp", "sp"] as const).map((s) => `<div class="qs-drop${s === drag!.slot ? " ok" : ""}" data-qs-drop="${s}"><b>${SLOT_LABEL[s]} (${SLOT_KEY[s]})</b><small>${ITEMS[slotItem(s)]?.name ?? ""}</small></div>`).join("");
      document.body.appendChild(tray);
      ghost = document.createElement("div"); ghost.id = "qs-ghost"; const ic = ITEMS[drag.item]?.icon; ghost.innerHTML = `<img src="${ic ? `/sprites/items/${ic}-64.png` : ""}" alt="">`; document.body.appendChild(ghost);
    }
    if (ghost) { ghost.style.left = `${e.clientX}px`; ghost.style.top = `${e.clientY}px`; }
    const hit = slotAt(e.clientX, e.clientY);
    tray?.querySelectorAll<HTMLElement>(".qs-drop").forEach((el) => el.classList.toggle("hot", el.dataset.qsDrop === hit));
  }, true);
  document.addEventListener("pointerup", (e) => {
    if (!drag) return;
    const d0 = drag;
    if (d0.on) {
      if (slotAt(e.clientX, e.clientY) === d0.slot) setSlotItem(d0.item);
      const stop = (ev: Event) => { ev.stopPropagation(); ev.preventDefault(); };   // ลากเสร็จไม่ให้นับเป็นคลิก
      document.addEventListener("click", stop, { capture: true, once: true });
      setTimeout(() => document.removeEventListener("click", stop, true), 0);
    }
    end();
  }, true);
  document.addEventListener("pointercancel", end, true);
}
