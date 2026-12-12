// ตารางไอเทมของกระเป๋าแบบเลื่อนได้จริง: กล่องเลื่อนแนวตั้ง (ซ่อนแถบเนทีฟ) + แถบเลื่อนของเกม (ลูกศร ▲▼ ราง ตัวเลื่อนทอง)
// รองรับ: ลากนิ้ว (เลื่อนเนทีฟ มีแรงเฉื่อย) · ล้อเมาส์ · ลากตัวเลื่อน · แตะรางเลื่อนทีละหน้า · ลูกศร · คีย์บอร์ด (ลูกศร PageUp/PageDown Home/End เมื่อโฟกัสอยู่)
// ขยับเกิน 8px = เลื่อน ไม่นับเป็นเลือกช่อง · overscroll-behavior: contain + หยุดล้อ/นิ้วไม่ให้ไหลไปซูม/ขยับกล้องของเกม
import { createItemSlot, type SlotProps } from "./itemSlot";
import { BAG_ASSET, BAG_CSS, BAG_GEO, BAG_SIZE, placeBox } from "./bagTheme";

export interface BagCell { key: string; slot: Omit<SlotProps, "onClick" | "selected" | "size">; selected?: boolean; onPick?: (cell: BagCell, el: HTMLElement) => void }
export interface BagScroll {
  el: HTMLElement; rail: HTMLElement;
  setCells(cells: BagCell[], selectedKey: string | null): void;
  scrollToTop(): void;
  /** ตำแหน่งช่องของ key (พิกเซลจริงของจอ) ไว้วางกล่องรายละเอียด */
  rectOf(key: string): DOMRect | null;
  /** องค์ประกอบช่องของ key (ผูกทูลทิป) */
  cellEl(key: string): HTMLElement | null;
  /** สำหรับหน้าทดสอบ */
  info(): { cells: number; rows: number; cellPx: number; scrollTop: number; max: number; thumbPx: number; thumbVisible: boolean };
  onScrolled: (() => void) | null;
}

let cssDone = false;
function ensureCss() {
  if (cssDone || typeof document === "undefined") return;
  cssDone = true;
  const st = document.createElement("style"); st.id = "bag-css"; st.textContent = BAG_CSS; document.head.appendChild(st);
}
const reduced = () => { try { return matchMedia("(prefers-reduced-motion: reduce)").matches; } catch { return false; } };

export function createBagScroll(root: HTMLElement): BagScroll {
  ensureCss();
  const sc = document.createElement("div");
  sc.className = "bg-sc"; sc.tabIndex = 0; sc.setAttribute("role", "region"); sc.setAttribute("aria-label", "รายการไอเทมในกระเป๋า (เลื่อนด้วยลูกศร PageUp PageDown)");
  placeBox(sc, BAG_GEO.scroll);
  const grid = document.createElement("div");
  grid.className = "bg-grid";
  sc.appendChild(grid);

  const rail = document.createElement("div");
  rail.className = "bg-rail fits";
  placeBox(rail, BAG_GEO.rail);
  const up = document.createElement("button"), down = document.createElement("button");
  for (const [b, cls, label] of [[up, "up", "เลื่อนขึ้น"], [down, "down", "เลื่อนลง"]] as const) { b.type = "button"; b.className = `bg-arrow ${cls}`; b.setAttribute("aria-label", label); }
  const track = document.createElement("div"); track.className = "bg-track";
  const thumb = document.createElement("div"); thumb.className = "bg-thumb"; thumb.setAttribute("role", "scrollbar"); thumb.setAttribute("aria-orientation", "vertical"); thumb.setAttribute("aria-label", "ตัวเลื่อนกระเป๋า");
  track.appendChild(thumb);
  rail.append(up, track, down);
  root.append(sc, rail);

  let cells: BagCell[] = [];
  let lastSig = "";   // ข้อมูลช่องชุดล่าสุด: ถ้าไม่เปลี่ยน (เซิร์ฟเวอร์ส่งกระเป๋าซ้ำบ่อยตอนฟาร์ม) ไม่สร้างใหม่ — ไม่งั้นการเลื่อน (โดยเฉพาะแรงเฉื่อยบนมือถือ) สะดุดเด้งขึ้นบนสุด
  const els = new Map<string, HTMLElement>();
  const api: BagScroll = {
    el: sc, rail, onScrolled: null,
    setCells(next, selectedKey) {
      const sig = JSON.stringify([next.map((c) => [c.key, c.slot, c.selected]), selectedKey]);
      if (sig === lastSig && grid.childElementCount === next.length) { cells = next; layout(); return; }
      lastSig = sig;
      const top = sc.scrollTop;
      cells = next; els.clear();
      const frag = document.createDocumentFragment();   // สร้างครบก่อนแล้วสลับทีเดียว (เดิมล้างตารางก่อน → ความสูงยุบ → scrollTop ถูกรีเซ็ตเป็น 0 ตอนอ่านขนาดช่อง)
      for (const c of next) {
        const wrap = document.createElement("div");
        wrap.className = "bg-cell";
        if (!c.slot.empty) wrap.dataset.bagKey = c.key;   // ให้ลากไอเทมไปวางเป็น hotkey (quickSlots)
        const empty = !!c.slot.empty;
        const s = createItemSlot({ ...c.slot, size: "fill", selected: !empty && (c.selected ?? c.key === selectedKey), onClick: empty || !c.onPick ? undefined : () => c.onPick!(c, wrap) }, empty ? "div" : "button");
        wrap.appendChild(s.el);
        frag.appendChild(wrap);
        if (!empty) els.set(c.key, wrap);
      }
      grid.replaceChildren(frag);
      sc.scrollTop = top;
      layout();
    },
    scrollToTop() { sc.scrollTop = 0; layout(); },
    rectOf(key) { return els.get(key)?.getBoundingClientRect() ?? null; },
    cellEl(key) { return els.get(key) ?? null; },
    info() {
      const cell = grid.firstElementChild as HTMLElement | null;
      return { cells: cells.length, rows: Math.ceil(cells.length / BAG_SIZE.columns), cellPx: cell ? cell.getBoundingClientRect().width : 0, scrollTop: sc.scrollTop,
        max: sc.scrollHeight - sc.clientHeight, thumbPx: thumb.getBoundingClientRect().height, thumbVisible: !rail.classList.contains("fits") };
    },
  };

  // ---- แถบเลื่อน: ความสูงตัวเลื่อน = สัดส่วนที่มองเห็น (ต่ำสุด 36px) · ตำแหน่งตามการเลื่อน · ซ่อนเมื่อของพอดีกรอบ
  const max = () => Math.max(0, sc.scrollHeight - sc.clientHeight);
  const rowPx = () => { const c = grid.firstElementChild as HTMLElement | null; return c ? c.getBoundingClientRect().height + (grid.children[BAG_SIZE.columns] ? (grid.children[BAG_SIZE.columns] as HTMLElement).getBoundingClientRect().top - c.getBoundingClientRect().top - c.getBoundingClientRect().height : 0) : 90; };
  function layout() {
    const m = max(), fits = m <= 1;
    rail.classList.toggle("fits", fits);
    up.disabled = fits || sc.scrollTop <= 0; down.disabled = fits || sc.scrollTop >= m - 1;
    if (fits) return;
    const tr = track.clientHeight, ch = sc.clientHeight, sh = sc.scrollHeight;
    const hh = Math.min(tr, Math.max(BAG_SIZE.thumbMinPx, (tr * ch) / sh));
    thumb.style.height = `${hh}px`;
    thumb.style.top = `${(tr - hh) * (sc.scrollTop / m)}px`;
    thumb.setAttribute("aria-valuenow", String(Math.round((sc.scrollTop / m) * 100))); thumb.setAttribute("aria-valuemin", "0"); thumb.setAttribute("aria-valuemax", "100");
  }
  sc.addEventListener("scroll", () => { layout(); api.onScrolled?.(); }, { passive: true });
  if (typeof ResizeObserver !== "undefined") new ResizeObserver(() => layout()).observe(sc);
  const by = (dy: number) => { const r = reduced(); sc.scrollBy({ top: dy, behavior: r ? "auto" : "smooth" }); if (r) layout(); };

  // ลูกศร: เลื่อนทีละ ~1 แถว (≈90px ที่ขนาดตัวอย่าง)
  up.addEventListener("click", () => by(-rowPx() * BAG_SIZE.arrowStepRows));
  down.addEventListener("click", () => by(rowPx() * BAG_SIZE.arrowStepRows));
  // แตะรางเลื่อน = เลื่อนทีละหน้าไปทางที่แตะ
  track.addEventListener("pointerdown", (e) => {
    if (e.target === thumb || rail.classList.contains("fits")) return;
    const r = thumb.getBoundingClientRect();
    by((e.clientY < r.top ? -1 : 1) * sc.clientHeight * BAG_SIZE.pageFrac);
  });
  // ลากตัวเลื่อน (pointer capture ใช้ได้ทั้งเมาส์/นิ้ว)
  let drag: { y: number; top: number } | null = null;
  thumb.addEventListener("pointerdown", (e) => { e.preventDefault(); e.stopPropagation(); try { thumb.setPointerCapture(e.pointerId); } catch { /* ไม่มีตัวชี้จริง */ } drag = { y: e.clientY, top: sc.scrollTop }; });
  thumb.addEventListener("pointermove", (e) => {
    if (!drag) return;
    const room = Math.max(1, track.clientHeight - thumb.offsetHeight);
    sc.scrollTop = drag.top + ((e.clientY - drag.y) * max()) / room;
  });
  const endDrag = () => { drag = null; };
  thumb.addEventListener("pointerup", endDrag); thumb.addEventListener("pointercancel", endDrag);

  // คีย์บอร์ดเมื่อโฟกัสที่กล่องเลื่อน: ไม่ให้แป้นไปถึงแป้นลัดของเกม
  sc.addEventListener("keydown", (e) => {
    const k = e.key;
    const dy = k === "ArrowDown" ? rowPx() : k === "ArrowUp" ? -rowPx() : k === "PageDown" ? sc.clientHeight * BAG_SIZE.pageFrac : k === "PageUp" ? -sc.clientHeight * BAG_SIZE.pageFrac : 0;
    if (dy) { e.preventDefault(); by(dy); }
    else if (k === "Home") { e.preventDefault(); sc.scrollTo({ top: 0 }); }
    else if (k === "End") { e.preventDefault(); sc.scrollTo({ top: max() }); }
    if (dy || k === "Home" || k === "End") e.stopPropagation();
  });
  // ล้อเมาส์/นิ้วบนหน้าต่างนี้ไม่ไหลไปซูมหรือขยับกล้องของเกม (ตัวกล่องเลื่อนเองยังเลื่อนตามปกติ)
  for (const el of [sc, rail]) {
    el.addEventListener("wheel", (e) => e.stopPropagation(), { passive: true });
    el.addEventListener("touchmove", (e) => e.stopPropagation(), { passive: true });
  }
  rail.addEventListener("wheel", (e) => { sc.scrollTop += e.deltaY; }, { passive: true });

  // ขยับเกิน 8px = กำลังเลื่อน → การคลิกที่ตามมาไม่เลือกช่อง
  let down0: { x: number; y: number } | null = null, moved = false;
  sc.addEventListener("pointerdown", (e) => { down0 = { x: e.clientX, y: e.clientY }; moved = false; }, true);
  sc.addEventListener("pointermove", (e) => { if (down0 && Math.hypot(e.clientX - down0.x, e.clientY - down0.y) > BAG_SIZE.moveSlopPx) moved = true; }, true);
  sc.addEventListener("click", (e) => { if (moved) { e.stopPropagation(); e.preventDefault(); moved = false; } }, true);
  return api;
}
