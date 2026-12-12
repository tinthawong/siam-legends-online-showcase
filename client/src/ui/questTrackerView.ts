// ตัววาดกล่องเควสแบบใหม่ (ค่าเริ่มต้น · ?questui=0 = กล่องเดิม) — วาดลงในองค์ประกอบที่ส่งมา (#qa-track ในเกม / กล่องในหน้าพรีวิว) จากแถวที่ questAuto.ts เตรียมให้
// ไม่รู้จัก QaState/server/protocol: รับ TrackerRow[] แล้วแจ้งกลับด้วย onAction(id, action) · ตรรกะปุ่ม/ข้อความอยู่ questTrackerModel.ts (มีเทสต์)
// หน้าตา = questTracker.css (.qt-* / --qt-*)
import "./questTracker.css";
import { EMPTY_TEXT, badgeOf, buttonsFor, compactTag, nextSelection, progressPct, ribbonFor, type ActionKind, type SelectionState, type TrackerRow } from "./questTrackerModel";

export interface TrackerHandlers {
  /** กดปุ่มของเควส id (claim/accept/go/goNpc/goExit/startBot/stopBot) — ผู้เรียกส่งต่อให้ตรรกะเดิม */
  onAction(id: string, action: ActionKind): void;
  /** กดปุ่มพับ/ขยาย (ผู้เรียกเก็บสถานะ open แล้วเรียก update ใหม่) */
  onToggle(): void;
}
export interface TrackerView {
  update(rows: readonly TrackerRow[], open: boolean): void;
  /** เควสที่แสดงเต็มอยู่ตอนนี้ */
  selected(): string | null;
  /** ความสูงของกรอบ+หัวที่กินพื้นที่ (กล่องทั้งใบ − ส่วนเนื้อหา) · พับอยู่/ยังไม่วาด = 0 (ใช้ตอนคำนวณความสูงสูงสุดของเนื้อหา) */
  chrome(): number;
  /** ความสูงกล่องทั้งใบถ้าเนื้อหาไม่ถูกจำกัดความสูง (กรอบ+หัว + เนื้อหาเต็ม) · ไม่ขึ้นกับว่าตอนนี้วางอยู่ช่องไหน (ต่างจาก offsetHeight ที่ลดลงเมื่อช่องเตี้ย) — ใช้ตัดสินว่ากล่องจะชนปุ่มข้างเคียงไหม · พับอยู่/ยังไม่วาด = ความสูงจริง */
  natural(): number;
}

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = "", parent?: HTMLElement, text?: string) => {
  const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; parent?.appendChild(e); return e;
};

export function createTrackerView(root: HTMLElement, h: TrackerHandlers): TrackerView {
  root.classList.add("qt");
  let rows: readonly TrackerRow[] = [], open = true, sel: SelectionState = { selected: null, ready: [] };

  const render = (picked: string | null = null) => {
    sel = nextSelection(rows, sel, picked);
    root.classList.toggle("collapsed", !open);
    root.replaceChildren();
    root.onclick = !open ? () => h.onToggle() : null;   // พับอยู่ = แตะที่ไหนในแถบก็ขยาย (พื้นที่กดทั้งแถบ ≥ 44px)
    const head = el("div", "qt-head", root);
    el("span", "qt-title", head, "เควส");
    if (rows.length) { const bd = badgeOf(rows), b = el("span", `qt-badge${bd.attn ? " attn" : ""}`, head, String(bd.n)); b.setAttribute("aria-label", bd.attn ? `${bd.n} เควสที่ต้องจัดการ` : `${bd.n} เควส`); }
    const fold = el("button", "qt-fold", head); fold.type = "button"; fold.setAttribute("aria-label", open ? "พับเควส" : "ขยายเควส"); fold.setAttribute("aria-expanded", String(open));
    fold.onclick = (e) => { e.stopPropagation(); h.onToggle(); };   // กันชนกับแตะทั้งแถบตอนพับ (ไม่ให้สลับสองรอบ)
    const body = el("div", "qt-body", root);
    if (!rows.length) { el("div", "qt-empty", body, EMPTY_TEXT); return; }
    for (const r of rows) {
      if (r.id !== sel.selected) {
        el("div", "qt-div", body);
        const row = el("button", "qt-row", body); row.type = "button"; row.dataset.id = r.id;
        const tag = compactTag(r);
        el("span", "qt-nm", row, r.name);
        el("span", tag.tone === "ok" ? "qt-ck" : tag.tone === "new" ? "qt-nw" : "qt-ct", row, tag.text);
        row.onclick = () => render(r.id);   // แตะแถวย่อ = สลับตัวที่แสดงเต็ม (เฉพาะหน้าจอ ไม่ส่งอะไรไป server)
        continue;
      }
      const q = el("div", "qt-q", body); q.dataset.id = r.id; q.dataset.state = r.state;
      const name = el("div", "qt-name", q); el("span", "", name, r.name);
      const rb = ribbonFor(r); if (rb) el("span", `qt-rb${rb.tone === "new" ? " qt-new" : ""}`, name, rb.text);
      const sub = el("div", "qt-sub", q);
      el("span", r.away ? "qt-away" : "", sub, r.objective);
      if (!r.talk) el("span", "qt-cnt", sub, `${r.state === "ready" ? r.total : r.cur}/${r.total}`);
      if (!r.talk) { const tr = el("div", "qt-track", q), fill = el("div", `qt-fill${r.state === "ready" ? " ok" : ""}`, tr); fill.style.width = `calc(${progressPct(r)}% - 2px)`; }
      const specs = buttonsFor(r), btns = el("div", "qt-btns", q);
      for (const s of specs) {
        const b = el("button", `qt-btn ${s.kind === "claim" ? "p claim" : s.kind}${s.kind === "claim" && !s.disabled ? " glow" : ""}${s.kind === "s" && specs.length === 1 ? " solo" : ""}`, btns, s.label);
        b.type = "button"; b.disabled = s.disabled; b.dataset.action = s.action;
        b.onclick = () => h.onAction(r.id, s.action);
      }
    }
  };

  return {
    update(next, isOpen) { rows = next; open = isOpen; render(); },
    selected: () => sel.selected,
    natural: () => { const b = root.querySelector<HTMLElement>(".qt-body"); return b && b.getClientRects().length ? Math.max(root.offsetHeight, root.offsetHeight - b.offsetHeight + b.scrollHeight) : root.offsetHeight; },
    chrome: () => { const b = root.querySelector<HTMLElement>(".qt-body"); return b && b.getClientRects().length ? Math.max(0, root.offsetHeight - b.offsetHeight) : 0; },
  };
}
