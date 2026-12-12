// ชิ้นส่วนหน้าต่างกลาง (UI Kit) ตามดีไซน์ art/_incoming/ui/theme/ui_kit.html · DOM ล้วน เข้าถึงด้วยคีย์บอร์ดได้ · สี/ขนาด/ภาพมาจากธีม (uiTheme.ts) เท่านั้น
// หน้าต่างเดิมของเกมยังไม่ถูกย้ายมาใช้ (ย้ายทีละบานในงานถัดไป พร้อมสวิตช์ flag)
import { ensureUiTheme } from "./uiTheme";

type Child = Node | string;
function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = "", ...kids: Child[]): HTMLElementTagNameMap[K] {
  ensureUiTheme();
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  for (const k of kids) e.append(k);
  return e;
}
let uid = 0;
const X_SVG = '<svg viewBox="0 0 14 14" aria-hidden="true"><path d="M2 2l10 10M12 2L2 12" stroke="#ffe9a8" stroke-width="2.6" stroke-linecap="round"/></svg>';

// ---------------------------------------------------------------- Window
export interface WindowOpts {
  title?: string;                   // ป้ายชื่อกลางบน (หน้าต่างกระเป๋าไม่ใช้ป้ายแต่ใช้แท็บ)
  icon?: "bag" | "emblem" | string; // ไอคอนประจำหน้าต่างมุมซ้ายบน (คีย์ในธีม หรือ URL ภาพ)
  content?: Child[];
  width?: number;                   // px สูงสุด (ไม่ใส่ = ตามเนื้อหา)
  inline?: boolean;                 // true = ไม่ลอย (ใช้ในหน้าทดสอบ)
  closable?: boolean;               // ปุ่มปิดมุมขวา (ค่าตั้งต้น true)
  onClose?: () => void;
}
const stack: { win: HTMLElement; close: () => void; from: Element | null }[] = [];
let keyBound = false;

/** ปุ่มลัดของเกม (C/I/G/B/M, Alt+…, 1/2 ฯลฯ) ไม่ทำงานตอนมีหน้าต่างเปิด · Esc ปิดบานบนสุดแล้วคืนโฟกัส · พิมพ์ในช่องกรอก/เลื่อน/Tab ทำงานปกติ */
function bindKeys() {
  if (keyBound) return;
  keyBound = true;
  window.addEventListener("keydown", (e) => {
    const top = stack[stack.length - 1];
    if (!top) return;
    if (e.key === "Escape") { e.preventDefault(); e.stopImmediatePropagation(); top.close(); return; }
    const t = e.target as HTMLElement | null;
    const typing = !!t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName);
    if (typing || e.key === "Tab" || e.key.startsWith("Arrow") || e.key === "Enter" || e.key === " " || e.key === "Home" || e.key === "End") return;
    e.stopImmediatePropagation();   // กันแป้นลัดเกม (ผู้ฟังระดับ window ฝั่งเกมไม่ได้ยิน)
  }, true);
}

export function createWindow(o: WindowOpts = {}) {
  const id = `uw-${++uid}`;
  const body = el("div", "uw-body", ...(o.content ?? []));
  const win = el("section", `uw-win${o.inline ? "" : " fixed"}${o.title ? " has-plaque" : ""}`);
  win.tabIndex = -1;
  win.setAttribute("role", "dialog");
  if (o.title) { win.setAttribute("aria-labelledby", `${id}-t`); } else win.setAttribute("aria-label", "หน้าต่าง");
  if (o.width) win.style.width = `min(${o.width}px, calc(100vw - 8px))`;
  if (o.title) {
    const h = el("h1"); h.id = `${id}-t`; h.textContent = o.title;
    win.append(Object.assign(el("div", "uw-plaque"), {}));
    (win.lastElementChild as HTMLElement).append(h);
  }
  if (o.icon) {
    const img = el("img", "uw-badge-ico") as HTMLImageElement;
    img.alt = ""; img.draggable = false;
    img.src = o.icon.includes("/") ? o.icon : `/assets/ui/theme/icons/${o.icon}_128.png`;
    img.srcset = o.icon.includes("/") ? "" : `/assets/ui/theme/icons/${o.icon}_128.png 1x, /assets/ui/theme/icons/${o.icon}_512.png 4x`;
    if (!img.srcset) img.removeAttribute("srcset");
    win.append(img);
  }
  const closeBtn = el("button", "uw-close"); closeBtn.type = "button"; closeBtn.setAttribute("aria-label", "ปิด"); closeBtn.innerHTML = X_SVG;
  if (o.closable !== false) win.append(closeBtn);
  win.append(body);
  if (!o.inline) win.hidden = true;

  const api = {
    el: win, body,
    get isOpen() { return !win.hidden && stack.some((s) => s.win === win); },
    open() {
      if (api.isOpen) return;
      bindKeys();
      stack.push({ win, close: api.close, from: document.activeElement });
      if (!win.isConnected) document.body.appendChild(win);
      win.hidden = false;
      win.focus({ preventScroll: true });
    },
    close() {
      const i = stack.findIndex((s) => s.win === win);
      if (i < 0) { win.hidden = !o.inline; return; }
      const [s] = stack.splice(i, 1);
      win.hidden = true;
      (s.from as HTMLElement | null)?.focus?.({ preventScroll: true });   // คืนโฟกัสให้ปุ่มที่เปิด
      o.onClose?.();
    },
    setTitle(t: string) { const h = win.querySelector(".uw-plaque h1"); if (h) h.textContent = t; },
  };
  closeBtn.onclick = () => api.close();
  return api;
}
/** มีหน้าต่าง UI Kit เปิดอยู่ไหม (ระบบอื่นใช้เลี่ยงรับแป้น/คลิกพื้นหลัง) */
export const anyWindowOpen = () => stack.length > 0;

// ---------------------------------------------------------------- ชิ้นส่วนเล็ก
export const sectionHeader = (text: string) => el("div", "uw-sec", el("span", "", text));
export const panel = (...kids: Child[]) => el("div", "uw-panel", ...kids);
export const row = (...kids: Child[]) => el("div", "uw-row", ...kids);
/** ช่องค่า (กรอบทอง) · bonus = ช่องโบนัสสีเขียวพื้นจาง */
export const valueBox = (text: string | number, bonus = false) => el("span", `uw-box${bonus ? " bonus" : ""}`, String(text));

export interface ButtonOpts { variant?: "main" | "ghost" | "enhance"; small?: boolean; disabled?: boolean; onClick?: () => void; ariaLabel?: string; }
export function button(text: string, o: ButtonOpts = {}) {
  const b = el("button", `uw-btn${o.variant === "main" ? " main" : o.variant === "enhance" ? " enhance" : ""}${o.small ? " sm" : ""}`, text);
  b.type = "button"; b.disabled = !!o.disabled;
  if (o.ariaLabel) b.setAttribute("aria-label", o.ariaLabel);
  if (o.onClick) b.onclick = o.onClick;
  return b;
}
/** เหรียญแดงขอบทอง (+ / −) */
export function coinButton(sign: "+" | "−", onClick?: () => void, ariaLabel?: string, disabled = false) {
  const b = el("button", "uw-coin", sign); b.type = "button"; b.disabled = disabled;
  b.setAttribute("aria-label", ariaLabel ?? (sign === "+" ? "เพิ่ม" : "ลด"));
  if (onClick) b.onclick = onClick;
  return b;
}

/** แท็บ (role=tablist) เลื่อนด้วยลูกศรซ้าย/ขวา Home/End */
export function tabs(items: { key: string; label: string }[], selected: string, onChange: (key: string) => void, ariaLabel = "แท็บ") {
  const box = el("div", "uw-tabs"); box.setAttribute("role", "tablist"); box.setAttribute("aria-label", ariaLabel);
  const btns = items.map((it) => {
    const b = el("button", "uw-tab", it.label); b.type = "button"; b.setAttribute("role", "tab"); b.dataset.key = it.key;
    b.setAttribute("aria-selected", String(it.key === selected)); b.tabIndex = it.key === selected ? 0 : -1;
    b.onclick = () => select(it.key, true);
    box.append(b); return b;
  });
  function select(key: string, fire: boolean) {
    btns.forEach((b) => { const on = b.dataset.key === key; b.setAttribute("aria-selected", String(on)); b.tabIndex = on ? 0 : -1; });
    if (fire) onChange(key);
  }
  box.addEventListener("keydown", (e) => {
    const i = btns.findIndex((b) => b.tabIndex === 0);
    const go = e.key === "ArrowRight" ? i + 1 : e.key === "ArrowLeft" ? i - 1 : e.key === "Home" ? 0 : e.key === "End" ? btns.length - 1 : -1;
    if (go < 0) return;
    e.preventDefault(); const n = (go + btns.length) % btns.length; select(btns[n].dataset.key!, true); btns[n].focus();
  });
  return Object.assign(box, { select: (k: string) => select(k, false) });
}

/** ป้ายสถานะทรงกลม (color = สี CSS เช่น var(--uw-water)) */
export function pill(text: string, color?: string) { const p = el("span", "uw-pill", text); if (color) p.style.setProperty("--c", color); return p; }
/** แถบ HP/SP/EXP (percent 0–100) */
export function bar(percent: number, kind: "hp" | "sp" | "exp" = "hp") {
  const b = el("div", `uw-bar ${kind}`, el("i")); b.setAttribute("role", "progressbar");
  const v = Math.max(0, Math.min(100, percent)); b.setAttribute("aria-valuenow", String(Math.round(v))); b.setAttribute("aria-valuemin", "0"); b.setAttribute("aria-valuemax", "100");
  b.style.setProperty("--p", `${v}%`); return b;
}

// ---------------------------------------------------------------- Dialog (ยืนยัน พื้นครีม)
export interface DialogOpts { title: string; text?: string; okText?: string; cancelText?: string; danger?: boolean; }
/** กล่องยืนยัน: คืน true เมื่อกดตกลง · Esc/ยกเลิก = false · ปุ่มลัดของเกมไม่ทำงานระหว่างเปิด · คืนโฟกัสเมื่อปิด */
export function confirmDialog(o: DialogOpts): Promise<boolean> {
  ensureUiTheme(); bindKeys();
  return new Promise((resolve) => {
    const from = document.activeElement as HTMLElement | null;
    const id = `uw-d-${++uid}`;
    const ok = button(o.okText ?? "ตกลง", { variant: "main" }), no = button(o.cancelText ?? "ยกเลิก");
    const h = el("h3", "", o.title); h.id = id;
    const dlg = el("div", "uw-dialog", h, ...(o.text ? [el("p", "", o.text)] : []), el("div", "acts", no, ok));
    dlg.setAttribute("role", "alertdialog"); dlg.setAttribute("aria-modal", "true"); dlg.setAttribute("aria-labelledby", id);
    const back = el("div", "uw-back", dlg); document.body.appendChild(back);
    const entry = { win: back, close: () => done(false), from };
    stack.push(entry);
    const done = (v: boolean) => { const i = stack.indexOf(entry); if (i >= 0) stack.splice(i, 1); back.remove(); from?.focus?.({ preventScroll: true }); resolve(v); };
    ok.onclick = () => done(true); no.onclick = () => done(false);
    back.addEventListener("pointerdown", (e) => { if (e.target === back) done(false); });
    dlg.addEventListener("keydown", (e) => {   // วนโฟกัสในกล่อง
      if (e.key !== "Tab") return;
      const f = [no, ok]; const i = f.indexOf(document.activeElement as HTMLButtonElement);
      e.preventDefault(); f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
    });
    (o.danger ? no : ok).focus();
  });
}

// ---------------------------------------------------------------- Tooltip / DetailCard (พื้นดำลงรัก)
export interface CardOpts { title: string; subtitle?: string; lines?: string[]; cond?: string; icon?: Node; }
export function detailCard(o: CardOpts) {
  const card = el("div", "uw-tip");
  const head = el("div", "", el("h3", "", o.title));
  if (o.icon) head.prepend(o.icon);
  card.append(head);
  if (o.subtitle) card.append(el("div", "sub", o.subtitle));
  for (const l of o.lines ?? []) card.append(el("p", "", l));
  if (o.cond) card.append(el("p", "cond", o.cond));
  return card;
}
let tipEl: HTMLElement | null = null;
/** แสดงการ์ดลอยใกล้ตำแหน่ง (x,y) ในจอ · hideTooltip() ซ่อน */
export function showTooltip(card: HTMLElement, x: number, y: number) {
  hideTooltip();
  card.classList.add("float"); document.body.appendChild(card); tipEl = card;
  const r = card.getBoundingClientRect();
  card.style.left = `${Math.max(6, Math.min(x + 12, innerWidth - r.width - 6))}px`;
  card.style.top = `${Math.max(6, Math.min(y + 12, innerHeight - r.height - 6))}px`;
}
export function hideTooltip() { tipEl?.remove(); tipEl = null; }
