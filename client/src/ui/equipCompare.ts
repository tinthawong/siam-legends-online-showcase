// บล็อก "เทียบกับของที่สวมอยู่" สำหรับการ์ดรายละเอียดอุปกรณ์ในกระเป๋า (ใช้เมื่อไม่ได้เปิด bottom sheet/ทูลทิป) · ข้อมูลเดียวกับทูลทิป (tooltipModel.compareRows)
// ตั้งตัวอ่านเลเวล/ของที่สวมอยู่ครั้งเดียวจาก main.ts (setCompareContext)
import type { ItemRef } from "../../../shared/protocol";
import { compareRows, type TipContext } from "./tooltipModel";

let getCtx: () => TipContext | null = () => null;
export const setCompareContext = (f: () => TipContext | null): void => { getCtx = f; };

/** คืนบล็อกเทียบ (null = ไม่มีให้เทียบ) · สไตล์ในตัว ไม่พึ่ง CSS อื่น */
export function compareBlock(item: string, ref: ItemRef | null): HTMLElement | null {
  const ctx = getCtx();
  if (!ctx) return null;
  const r = compareRows({ item, ref, ctx });
  if (!r) return null;
  const box = document.createElement("div");
  box.style.cssText = "margin:6px 0 4px;padding:6px 10px;border-radius:8px;background:rgba(0,0,0,.28);border:1px solid rgba(255,230,160,.28);font-size:13px;line-height:1.55";
  const hd = document.createElement("div"); hd.style.cssText = "opacity:.8;margin-bottom:2px";
  hd.textContent = `เทียบกับที่สวมอยู่${r.oldName ? `: ${r.oldName}` : " (ช่องว่าง)"}`;
  box.appendChild(hd);
  for (const x of r.rows) {
    const d = x.now - x.old, row = document.createElement("div"); row.style.cssText = "display:flex;justify-content:space-between;gap:10px";
    const l = document.createElement("span"); l.textContent = `${x.label} ${x.old}${x.unit} → ${x.now}${x.unit}`;
    const v = document.createElement("b"); v.textContent = d === 0 ? "เท่ากัน" : `${d > 0 ? "▲" : "▼"} ${Math.abs(Math.round(d * 100) / 100)}${x.unit}`;
    v.style.color = d === 0 ? "#cfd6f0" : d > 0 ? "#7ee08a" : "#ff8a8a";
    row.append(l, v); box.appendChild(row);
  }
  return box;
}
