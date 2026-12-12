// ทิ้งของในกระเป๋า: กล่องยืนยันก่อนส่งทุกครั้ง (ของที่ทิ้งแล้วเอากลับไม่ได้) · ของซ้อนกองเลือกจำนวนได้ · server ตรวจสิทธิ์ซ้ำเอง (shared/protocol.ts "discard")
import { button, confirmDialog } from "./theme/uiKit";

const mk = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = "", text = ""): HTMLElementTagNameMap[K] => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };

/** ถามผู้เล่นว่าจะทิ้งกี่ชิ้น · คืนจำนวน (0 = ยกเลิก) · count = จำนวนที่มี (อุปกรณ์/ชิ้นเดียว = 1) */
export async function askDiscard(name: string, count: number, note = ""): Promise<number> {
  if (count <= 1) {
    const ok = await confirmDialog({ title: `ทิ้ง ${name}?`, text: `${note ? note + " " : ""}ของที่ทิ้งแล้วเอากลับไม่ได้`, okText: "ทิ้ง", cancelText: "ยกเลิก", danger: true });
    return ok ? 1 : 0;
  }
  return new Promise((resolve) => {
    let n = 1;
    const back = mk("div", "uw-back"), dlg = mk("div", "uw-dialog");
    dlg.setAttribute("role", "alertdialog"); dlg.setAttribute("aria-modal", "true");
    const val = mk("b", "", "1"); val.style.cssText = "min-width:64px;text-align:center;font-size:22px";
    const set = (v: number) => { n = Math.max(1, Math.min(count, v)); val.textContent = String(n); };
    const row = mk("div", "acts"); row.style.cssText = "justify-content:center;align-items:center;margin:8px 0";
    const minus = button("−", { onClick: () => set(n - 1) }), plus = button("+", { onClick: () => set(n + 1) }), all = button(`ทั้งหมด (${count})`, { onClick: () => set(count) });
    row.append(minus, val, plus, all);
    const acts = mk("div", "acts");
    const done = (v: number) => { back.remove(); resolve(v); };
    acts.append(button("ยกเลิก", { onClick: () => done(0) }), button("ทิ้ง", { variant: "main", onClick: () => done(n) }));
    dlg.append(mk("h3", "", `ทิ้ง ${name}?`), mk("p", "", `เลือกจำนวนที่จะทิ้ง (มี ${count} ชิ้น) · ของที่ทิ้งแล้วเอากลับไม่ได้`), row, acts);
    back.appendChild(dlg);
    back.addEventListener("pointerdown", (e) => { if (e.target === back) done(0); });
    back.addEventListener("keydown", (e) => { if (e.key === "Escape") { e.stopPropagation(); done(0); } });
    document.body.appendChild(back);
    (acts.firstElementChild as HTMLElement | null)?.focus();
  });
}

/** ยืนยันทิ้งหลายรายการพร้อมกัน (โหมดเลือกหลายชิ้น) · rows = ชื่อ + จำนวนชิ้นที่จะทิ้ง (ของซ้อนกอง = ทั้งกอง) */
export async function askDiscardMany(rows: { name: string; count: number }[]): Promise<boolean> {
  if (!rows.length) return false;
  const shown = rows.slice(0, 6).map((r) => `${r.name}${r.count > 1 ? ` ×${r.count}` : ""}`).join(" · ");
  const more = rows.length > 6 ? ` และอีก ${rows.length - 6} รายการ` : "";
  return confirmDialog({ title: `ทิ้ง ${rows.length} รายการ?`, text: `${shown}${more} · ของซ้อนกองจะทิ้งทั้งกอง ของที่ทิ้งแล้วเอากลับไม่ได้`, okText: "ทิ้งทั้งหมด", cancelText: "ยกเลิก", danger: true });
}
