// หน้าต่างอุปกรณ์แบบใหม่ (ฝั่งหน้าจออย่างเดียว): ช่องสวมใส่ 10 ช่อง + ตัวละครกลาง (ท่ายืน) + ค่าที่ได้จากอุปกรณ์ 10 ค่า · กรอบ/ป้ายหัวข้อ/ปุ่มปิดเหมือนหน้าค่าพลัง
// - การสวม/ถอดส่งผ่านข้อความเดิม equip {item} / unequip {slot} ให้ server ตัดสิน หน้าจอเปลี่ยนตามที่ server ตอบ (stats/inv) เท่านั้น ไม่เปลี่ยนเอง
// - ของต่ำกว่าเลเวลที่ใส่ได้: แสดงป้ายแดงเป็นข้อมูลบอก "แต่ยังสวมได้" (server ยังไม่บังคับ ห้ามให้หน้าจอบล็อกเอง) · การบังคับจริง/สายอาชีพ รอระบบอาชีพ
// - ส่วนเพิ่มจากอุปกรณ์: derive() ตัวเดียวกับ server 2 ครั้ง (มี/ไม่มีอุปกรณ์) หาส่วนต่าง · แสดงเมื่อค่าที่คำนวณฝั่งหน้าจอตรงกับ derived ที่ server ส่ง ไม่ตรง = ซ่อนส่วนเพิ่ม (ไม่เดาสูตร)
// - ซ่อน (ยังไม่มีระบบ/คำสั่ง server): ใส่อัตโนมัติ ถอดทั้งหมด ช่างตีบวก ส่อง แท็บสกิน ชุดทุกอาชีพ ช่องยันต์เคลือบ · ข้อมูลที่ยังไม่มี (ระดับสี +N ออฟชัน สายอาชีพ) ไม่แสดงและไม่พัง
import STAT_LAYOUT from "../../../shared/data/stat-panel-layout.json";
import type { InvItem, ItemRef, PlayerStats } from "../../../shared/protocol";
import { enhanceTableOf } from "../../../shared/enhanceConfig";
import { ELEMENT_NAME, itemLabel } from "../../../shared/elementScroll";
import type { Element } from "../../../shared/elementConfig";
import { derive, type Derived } from "../../../shared/game";
import { QUALITY_NAMES } from "../../../shared/gearRoll";
import { GEAR_SET_ENABLED } from "../../../shared/gearSetConfig";
import { SET_OF } from "../../../shared/gearSets";
import { rollLineText, setBonusText } from "../../../shared/gearText";
import { EQUIP, NO_GEAR, SLOTS, equipDeniedFor, equipDeniedText, gearOf, isTwoHanded, levelsOfInst, rollsOfInst, setsOf, slotsFor, type SlotKey } from "../../../shared/equipment";
import { EQUIP_WEARABLE_ENABLED } from "../../../shared/equipmentConfig";
import { ITEMS, slotIcon } from "../../../shared/items";
import type { Look } from "../../../shared/appearance";
import { recolorSprite } from "../recolor";
import { IDLE_FRAMES, IDLE_FPS, idleDirs, idleFrameUrl } from "../sprites";
import { createItemSlot } from "./itemSlot";
import { attachItemTooltip } from "./itemTooltipHook";
import { DV_META, format } from "./statWindow";
import { STAT_ASSET, STAT_CELL_ORDER, STAT_SIZE } from "./statTheme";
import { EQUIP_ASSET, EQUIP_CSS, EQUIP_SIZE, EQUIP_SLOTS, SIL } from "./equipTheme";

export interface EquipWindowHooks {
  onEquip(item: string, inst?: string, slot?: SlotKey): void;
  onUnequip(slot: SlotKey): void;
  /** สวมใส่อัตโนมัติ (server เลือกชิ้นที่ค่ารวมดีสุดต่อช่อง) — ไม่ส่ง = ไม่มีปุ่ม */
  onAuto?(): void;
  /** เปิดหน้าตีบวกที่ชิ้นนี้ (ปุ่มแสดงเฉพาะอุปกรณ์ที่ตีบวกได้) */
  onEnhance?(instId: string): void;
}
export interface EquipWindow {
  update(s: PlayerStats): void;
  setInv(items: InvItem[]): void;
  /** สำหรับหน้าทดสอบ */
  state(): { worn: number; popOpen: SlotKey | null; diffs: boolean };
  openSlot(key: SlotKey | null): void;
}

let cssDone = false;
function ensureCss() {
  if (cssDone || typeof document === "undefined") return;
  cssDone = true;
  const st = document.createElement("style");
  st.id = "ew-style"; st.textContent = EQUIP_CSS;
  document.head.appendChild(st);
}
const d = (n: number) => `${((n / 765) * 100).toFixed(3)}cqw`;
const calm = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
const SLOT_NAME = Object.fromEntries(EQUIP_SLOTS.map((s) => [s.key, s.label])) as Record<SlotKey, string>;
const KIND_TH: Record<string, string> = { equip: "อุปกรณ์" };
const same = (a: Derived, b: Derived) => (Object.keys(a) as (keyof Derived)[]).every((k) => Math.abs((a[k] ?? 0) - (b[k] ?? 0)) < 1e-9);

/** รายการค่าฐานของอุปกรณ์ (จากข้อมูลสมดุล) เป็นบรรทัดสั้น ๆ */
export function baseLines(item: string): string[] {
  const e = EQUIP[item];
  if (!e) return [];
  const out: string[] = [];
  if (e.atk) out.push(`ATK +${e.atk}`);
  if (e.defPct) out.push(`DEF ${e.defPct}%`);
  if (e.mdefPct) out.push(`MDEF ${e.mdefPct}%`);
  // ชุดอุปกรณ์ฐาน (สวิตช์เปิดเท่านั้น): ค่าดิบ — DEF/MDEF รวมทุกชิ้นแล้วแปลงเป็น % ในหน้าค่าพลัง
  if (e.def) out.push(`DEF ${e.def}`);
  if (e.mdef) out.push(`MDEF ${e.mdef}`);
  if (e.matk) out.push(`MATK +${e.matk}`);
  if (e.maxHp) out.push(`MaxHP +${e.maxHp}`);
  if (e.maxSp) out.push(`MaxSP +${e.maxSp}`);
  if (e.flee) out.push(`FLEE +${e.flee}`);
  for (const [k, v] of Object.entries(e.bonus)) if (v) out.push(`${k.toUpperCase()} ${v > 0 ? "+" : ""}${v}`);
  return out;
}

export function createEquipWindow(root: HTMLElement, look: Look, hooks: EquipWindowHooks): EquipWindow {
  ensureCss();
  const Z = EQUIP_SIZE;
  let last: PlayerStats | null = null;
  let inv: InvItem[] = [];
  let selKey: SlotKey | null = null;
  let diffsOn = false;

  // ---- โครง: กรอบสะอาด + ป้ายหัวข้อ + ปุ่มปิด (ใช้ปุ่มปิดเดิมของหน้าต่าง ผูกกับ toggle ใน main.ts แล้ว)
  const closeBtn = root.querySelector<HTMLElement>(".panel-close");
  root.replaceChildren();
  root.classList.add("ew-on");
  root.classList.remove("gold-panel-theme");
  const frame = document.createElement("img");
  frame.className = "sp-frame"; frame.src = EQUIP_ASSET.frame; frame.alt = ""; frame.draggable = false;
  root.appendChild(frame);
  const [PW, PH] = STAT_LAYOUT.size;
  type Box = { x: number; y: number; w: number; h: number };
  const place = <T extends HTMLElement>(el: T, b: Box): T => {
    el.style.left = `${(b.x / PW) * 100}%`; el.style.top = `${(b.y / PH) * 100}%`; el.style.width = `${(b.w / PW) * 100}%`; el.style.height = `${(b.h / PH) * 100}%`;
    return el;
  };
  const label = (cls: string, b: Box, text: string) => { const el = document.createElement("div"); el.className = `sp-box ${cls}`; el.textContent = text; root.appendChild(place(el, b)); };
  label("sp-title", STAT_LAYOUT.title, "อุปกรณ์");
  label("sp-head", STAT_LAYOUT.leftHeader, "สวมใส่");
  label("sp-head", STAT_LAYOUT.rightHeader, "ค่าที่ได้จากอุปกรณ์");
  if (closeBtn) {
    closeBtn.textContent = ""; closeBtn.classList.add("sp-close");
    const cl = STAT_LAYOUT.close;
    place(closeBtn, { x: cl.cx - cl.r, y: cl.cy - cl.r, w: cl.r * 2, h: cl.r * 2 });
    root.appendChild(closeBtn);
  }
  const wrap = document.createElement("div");
  wrap.className = "ew";
  root.appendChild(wrap);

  // ---- ช่องสวมใส่ 10 ช่อง + ชื่อช่อง
  const slotEls = new Map<SlotKey, HTMLButtonElement>();
  for (const sl of EQUIP_SLOTS) {
    const x = Z.colX[sl.col], y = Z.rowY0 + sl.row * Z.rowPitch;
    const b = document.createElement("button");
    b.type = "button"; b.className = "ew-slot";
    b.style.left = d(x); b.style.top = d(y);
    b.addEventListener("click", (e) => { e.stopPropagation(); open(sl.key); });
    attachItemTooltip(b, () => { const own = last?.equip[sl.key], twoH = sl.key === "shield" && !own && isTwoHanded(last?.equip.weapon); const item = own ?? (twoH ? last?.equip.weapon : undefined); return item ? { item, ref: last?.equipInst?.[twoH ? "weapon" : sl.key] ?? null, hint: twoH ? "อาวุธสองมือ (ใช้ช่องโล่ด้วย)" : "คลิกเพื่อเปลี่ยน / ถอด" } : null; });   // ?tooltip=1 เท่านั้น
    wrap.appendChild(b);
    slotEls.set(sl.key, b);
    const lab = document.createElement("div");
    lab.className = "ew-lab"; lab.textContent = sl.label;
    lab.style.left = d(x); lab.style.top = d(y + Z.slot + Z.labelGap);
    wrap.appendChild(lab);
  }

  // ---- ตัวละครกลาง: ท่ายืนของผู้เล่น (สีผม/ตาตามตัวละคร) · ลดการเคลื่อนไหว = ภาพนิ่ง
  const charBox = document.createElement("div");
  charBox.className = "ew-char";
  charBox.style.left = d(Z.char.x); charBox.style.top = d(Z.char.y); charBox.style.width = d(Z.char.w); charBox.style.height = d(Z.char.h);
  const cv = document.createElement("canvas");
  cv.width = 64; cv.height = 64;
  cv.style.width = d(64 * Z.charScale); cv.style.height = d(64 * Z.charScale);
  charBox.appendChild(cv);
  wrap.appendChild(charBox);
  const frames: HTMLCanvasElement[] = [];
  let fi = 0;
  const draw = () => { const f = frames[fi % Math.max(1, frames.length)]; const g = cv.getContext("2d"); if (f && g) { g.clearRect(0, 0, 64, 64); g.drawImage(f, 0, 0); } };
  if (idleDirs(look.gender).includes("south")) {
    let loaded = 0;
    for (let i = 0; i < IDLE_FRAMES; i++) {
      const img = new Image();
      img.onload = () => { frames[i] = recolorSprite(img, look); if (++loaded === IDLE_FRAMES) draw(); else if (i === 0) draw(); };
      img.src = `/${idleFrameUrl(look.gender, "south", i)}`;
    }
    if (!calm()) window.setInterval(() => { if (root.hidden || !frames.length) return; fi = (fi + 1) % IDLE_FRAMES; draw(); }, 1000 / IDLE_FPS);
  }

  // ---- ค่าที่ได้จากอุปกรณ์ 10 ช่อง (ตำแหน่ง/ไอคอนเดียวกับหน้าค่าพลัง)
  type Cell = { name: string; v: HTMLElement; diff: HTMLElement };
  const cells: Cell[] = [];
  STAT_CELL_ORDER.forEach((name, i) => {
    const meta = DV_META[name], col = i % 2, r = Math.floor(i / 2);
    const el = document.createElement("div");
    el.className = "ew-cell";
    el.style.left = d(STAT_SIZE.cells.xs[col]); el.style.width = d(STAT_SIZE.cells.w[col]); el.style.top = d(STAT_SIZE.cells.y + r * STAT_SIZE.cells.pitch);
    el.innerHTML = `<img src="${STAT_ASSET.derivedIcon(meta.icon)}" alt="" draggable="false" /><span class="ew-cname">${name}</span><span class="ew-cval"><b></b><small></small></span>`;
    wrap.appendChild(el);
    cells.push({ name, v: el.querySelector("b")!, diff: el.querySelector("small")! });
  });
  const count = document.createElement("div");
  count.className = "ew-count"; count.setAttribute("role", "status");
  wrap.appendChild(count);
  if (hooks.onAuto) {
    const au = document.createElement("button"); au.type = "button"; au.className = "ew-auto"; au.textContent = "สวมอัตโนมัติ"; au.title = "เลือกของในกระเป๋าที่ทำให้ค่ารวมดีที่สุดมาสวมให้ทุกช่อง";
    au.addEventListener("click", (e) => { e.stopPropagation(); hooks.onAuto?.(); });
    wrap.appendChild(au);
  }

  // ---- กล่องรายละเอียด/เปลี่ยนเป็น
  const pop = document.createElement("div");
  pop.className = "ew-pop"; pop.hidden = true; pop.setAttribute("role", "dialog");
  wrap.appendChild(pop);
  const lvOf = (item: string) => EQUIP[item]?.level ?? 0;
  const tooLow = (item: string) => !!last && lvOf(item) > last.level;
  /** สวิตช์เปิด: ตระกูลอาวุธที่ยังไม่เปิดให้ใช้ (server ปฏิเสธตอนสวม) */
  const classClosed = (item: string) => { const w = equipDeniedFor(item, Number.MAX_SAFE_INTEGER, last?.cls); return w === "CLASS" || w === "NO_CLASS"; };
  /** ข้อความท้ายป้ายเลเวล: สวิตช์ปิด = ยังสวมได้ (เหมือนเดิม) · เปิด = server ไม่ให้สวมใหม่ */
  const lowNote = EQUIP_WEARABLE_ENABLED ? "สวมใหม่ไม่ได้" : "ตอนนี้ยังสวมได้";

  function itemSlotEl(item: string | undefined, name: string, enhance?: number, element?: Element | null, quality?: number) {
    const def = item ? ITEMS[item] : undefined;
    return createItemSlot({ name: def?.name ?? name, ...slotIcon(def), enhance, element: element ?? undefined, quality, size: "fill" }, "div").el;
  }
  function renderSlots() {
    if (!last) return;
    for (const sl of EQUIP_SLOTS) {
      const b = slotEls.get(sl.key)!, item = last.equip[sl.key];
      b.replaceChildren();
      b.classList.toggle("sel", selKey === sl.key);
      const twoH = sl.key === "shield" && !item && isTwoHanded(last.equip.weapon) ? last.equip.weapon! : null;   // ปืนยาว/ดาบคู่: ช่องโล่แสดงอาวุธเดียวกัน (จาง)
      b.classList.toggle("twoh", !!twoH);
      const def = item ? ITEMS[item] : undefined;
      if (twoH && ITEMS[twoH]) {
        const en = last.equipInst?.weapon?.enhance ?? 0;
        b.appendChild(itemSlotEl(twoH, ITEMS[twoH].name, en, last.equipInst?.weapon?.element, last.equipInst?.weapon?.roll?.q));
        b.setAttribute("aria-label", `${sl.label}: ใช้สองมือ (${ITEMS[twoH].name})`);
        b.title = `${ITEMS[twoH].name} (สองมือ)`;
      } else if (item && def) {
        const en = last.equipInst?.[sl.key]?.enhance ?? 0, eel = last.equipInst?.[sl.key]?.element;
        b.appendChild(itemSlotEl(item, def.name, en, eel, last.equipInst?.[sl.key]?.roll?.q));
        if (tooLow(item)) { const t = document.createElement("span"); t.className = "lvbad"; t.textContent = `Lv.${lvOf(item)}`; b.appendChild(t); }
        b.setAttribute("aria-label", `${sl.label}: ${itemLabel(def.name, en, eel)}${tooLow(item) ? ` (ต้องการเลเวล ${lvOf(item)})` : ""}`);
        b.title = def.name;
      } else {
        const s = document.createElement("span");
        s.className = "sil";
        const file = EQUIP_ASSET.silhouetteFile[sl.key];
        s.innerHTML = file ? `<img src="${file}" alt="" draggable="false" />` : SIL[sl.sil];
        b.appendChild(s);
        b.setAttribute("aria-label", `${sl.label}: ว่าง`);
        b.title = sl.label;
      }
    }
    count.textContent = `สวมอยู่ ${SLOTS.filter((s) => last!.equip[s.key]).length}/${SLOTS.length}`;
  }

  function renderCells() {
    if (!last) return;
    const s = last, gear = gearOf(s.equip, levelsOfInst(s.equipInst), undefined, undefined, rollsOfInst(s.equipInst)), withG = derive(s.level, s.stats, gear);
    diffsOn = same(withG, s.derived);   // ตรงกับที่ server คิด = ใช้ส่วนต่างได้
    const none = derive(s.level, s.stats, NO_GEAR);
    for (const c of cells) {
      const cur = format(c.name, s.derived, s.maxHp, s.maxSp);
      c.v.textContent = cur.text;
      let txt = "";
      if (diffsOn) {
        const a = format(c.name, withG, withG.maxHp, withG.maxSp), b = format(c.name, none, none.maxHp, none.maxSp);
        const dm = Math.round((a.main - b.main) * 10 ** a.dec) / 10 ** a.dec;
        if (dm > 0) txt = `+${a.dec ? dm.toFixed(a.dec) : dm}`;
      }
      c.diff.textContent = txt;
    }
  }

  /** ตัวเลือกสลับ: อุปกรณ์ที่มี instance แสดงรายชิ้น (พร้อม +N) ของที่ไม่มี instance แสดงตามชนิดเหมือนเดิม · ชนิดเดียวกับที่สวมอยู่ก็เลือกได้ถ้าเป็นคนละชิ้น */
  type Cand = { item: string; ref: ItemRef | null };
  function candidates(key: SlotKey): Cand[] {
    const out: Cand[] = [];
    for (const i of inv) {
      if (!(i.count > 0) || !ITEMS[i.item] || !slotsFor(i.item).includes(key)) continue;
      if (i.inst?.length) for (const r of i.inst) out.push({ item: i.item, ref: r });
      else if (i.item !== last?.equip[key]) out.push({ item: i.item, ref: null });
    }
    return out;
  }
  function renderPop() {
    if (!selKey || !last) { pop.hidden = true; return; }
    const key = selKey, item = last.equip[key], def = item ? ITEMS[item] : undefined;
    pop.replaceChildren();
    const h = document.createElement("h3");
    const curEnh = last.equipInst?.[key]?.enhance ?? 0, curEl = last.equipInst?.[key]?.element;
    h.textContent = itemLabel(def?.name ?? SLOT_NAME[key], def ? curEnh : 0, def ? curEl : null);
    pop.appendChild(h);
    const sub = document.createElement("div");
    sub.className = "sub";
    sub.textContent = def ? `${KIND_TH[def.kind] ?? def.kind} · ${SLOT_NAME[key]}` : "ว่าง";
    pop.appendChild(sub);
    if (item && def) {
      const e = EQUIP[item];
      if (e) {
        const pill = document.createElement("span");
        const low = tooLow(item);
        pill.className = `pill${low ? " bad" : ""}`;
        pill.textContent = low ? `ต้องการเลเวล ${e.level}` : `ใส่ได้ตั้งแต่เลเวล ${e.level}`;
        pop.appendChild(pill);
        if (low) { const hnt = document.createElement("div"); hnt.className = "hint"; hnt.textContent = `เลเวลยังไม่ถึง (${lowNote})`; pop.appendChild(hnt); }
        if (classClosed(item)) { const hnt = document.createElement("div"); hnt.className = "hint"; hnt.textContent = equipDeniedText(equipDeniedFor(item, Number.MAX_SAFE_INTEGER, last?.cls)!, item); pop.appendChild(hnt); }
      }
      if (curEnh > 0) { const l = document.createElement("div"); l.className = "ln"; l.textContent = `ระดับตีบวก +${curEnh}`; pop.appendChild(l); }
      if (curEl) { const l = document.createElement("div"); l.className = "ln"; l.textContent = `ธาตุ: ${ELEMENT_NAME[curEl]}`; pop.appendChild(l); }
      for (const ln of baseLines(item)) { const l = document.createElement("div"); l.className = "ln"; l.textContent = ln; pop.appendChild(l); }
      // คุณภาพ/บรรทัดพิเศษจากค่าสุ่ม + เซ็ตอุปกรณ์ที่เปิดอยู่ (เฉพาะเมื่อเปิดระบบเซ็ต/มีค่าสุ่ม)
      const extra: string[] = [];
      const curRoll = last.equipInst?.[key]?.roll;
      if (curRoll) { extra.push(`คุณภาพ${QUALITY_NAMES[curRoll.q] ?? ""} (ค่าหลัก ×${curRoll.m})`); for (const x of curRoll.x) extra.push(rollLineText(x)); }
      if (GEAR_SET_ENABLED) for (const s of setsOf(last.equip)) { const d = SET_OF(s.tier); if (d) extra.push(`${s.name} ${s.count}/4 · ${setBonusText(d.b2)}${s.four ? ` · ${setBonusText(d.b4)}` : ""}`); }
      for (const t of extra) { const l = document.createElement("div"); l.className = "ln"; l.textContent = t; pop.appendChild(l); }
    }
    const list = candidates(key);
    const pt = document.createElement("div");
    pt.className = "pl-title"; pt.textContent = "เปลี่ยนเป็น";
    pop.appendChild(pt);
    if (!list.length) { const e = document.createElement("div"); e.className = "hint"; e.textContent = "ไม่มีอุปกรณ์ในกระเป๋าที่ใส่ช่องนี้ได้"; pop.appendChild(e); }
    else {
      const pl = document.createElement("div");
      pl.className = "plist";
      for (const it of list) {
        const cdef = ITEMS[it.item]!, b = document.createElement("button");
        b.type = "button"; b.className = `ew-cand${tooLow(it.item) || classClosed(it.item) ? " bad" : ""}`;
        b.title = `${itemLabel(cdef.name, it.ref?.enhance ?? 0, it.ref?.element)}${tooLow(it.item) ? ` · ต้องการเลเวล ${lvOf(it.item)} (${lowNote})` : ""}${classClosed(it.item) ? " · สายนี้ยังไม่เปิดให้ใช้" : ""}`;
        b.setAttribute("aria-label", b.title);
        b.appendChild(itemSlotEl(it.item, cdef.name, it.ref?.enhance, it.ref?.element, it.ref?.roll?.q));
        if (tooLow(it.item)) { const t = document.createElement("span"); t.className = "lvbad"; t.textContent = `Lv.${lvOf(it.item)}`; b.appendChild(t); }
        b.addEventListener("click", () => { hooks.onEquip(it.item, it.ref?.id, key); close(); });
        attachItemTooltip(b, () => ({ item: it.item, ref: it.ref ?? null, hint: "คลิกเพื่อสวมใส่" }));
        pl.appendChild(b);
      }
      pop.appendChild(pl);
    }
    const acts = document.createElement("div");
    acts.className = "acts";
    if (item) {
      const u = document.createElement("button");
      u.type = "button"; u.className = "pbtn m"; u.textContent = "ถอด";
      u.addEventListener("click", () => { hooks.onUnequip(key); close(); });
      acts.appendChild(u);
      const ref = last.equipInst?.[key], e = EQUIP[item];
      if (hooks.onEnhance && ref && e && enhanceTableOf(e.slot) !== null) {
        const en = document.createElement("button");
        en.type = "button"; en.className = "pbtn"; en.textContent = "ตีบวก";
        en.addEventListener("click", () => { hooks.onEnhance!(ref.id); close(); });
        acts.appendChild(en);
      }
    }
    const c = document.createElement("button");
    c.type = "button"; c.className = "pbtn"; c.textContent = "ปิด";
    c.addEventListener("click", close);
    acts.appendChild(c);
    pop.appendChild(acts);
    pop.hidden = false;
    // ตำแหน่ง: ช่องซ้าย → กล่องอยู่ขวาช่อง · ช่องขวา → อยู่ซ้ายช่อง · ไม่ล้นแผ่นครีม (ล่างสุดที่ ~y 449 ของดีไซน์)
    const sl = EQUIP_SLOTS.find((x) => x.key === key)!;
    const x = sl.col === 0 ? Z.colX[0] + Z.slot + Z.pop.gap : Z.colX[1] - Z.pop.w - Z.pop.gap;
    let y = Z.rowY0 + sl.row * Z.rowPitch;
    const scale = root.getBoundingClientRect().width / 765 || 1;
    const hh = pop.getBoundingClientRect().height / scale;
    y = Math.max(139, Math.min(y, 452 - hh));
    pop.style.left = d(x); pop.style.top = d(y);
  }
  function open(key: SlotKey | null) {
    selKey = selKey === key ? null : key;
    renderSlots(); renderPop();
  }
  function close() { selKey = null; renderSlots(); renderPop(); }
  // แตะที่อื่นในหน้าต่าง = ปิดกล่อง
  wrap.addEventListener("click", (e) => { if (selKey && !(e.target as HTMLElement).closest(".ew-pop, .ew-slot")) close(); });
  root.addEventListener("click", (e) => { if (selKey && !(e.target as HTMLElement).closest(".ew")) close(); });

  return {
    update(s) { last = s; renderSlots(); renderCells(); if (selKey) renderPop(); },
    setInv(items) { inv = items; if (selKey) renderPop(); },
    state: () => ({ worn: last ? SLOTS.filter((s) => last!.equip[s.key]).length : 0, popOpen: selKey, diffs: diffsOn }),
    openSlot(key) { if (key === null) close(); else { selKey = null; open(key); } },
  };
}
