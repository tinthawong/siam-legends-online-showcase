// จุดเกี่ยวทูลทิปไอเทมจุดเดียว (เล็ก ไม่มีข้อความ/CSS ของทูลทิป) — โค้ดจริงโหลดด้วย dynamic import เมื่อเปิด ?tooltip=1 เท่านั้น
// ย้ายไปหน้าอื่น/กระเป๋าแบบใหม่: เรียก attachItemTooltip(ช่อง, () => ({ item, ref })) บรรทัดเดียว
import type { ItemRef } from "../../../shared/protocol";
import type { TipContext } from "./tooltipModel";

export interface TipRequest { item: string; ref?: ItemRef | null; hint?: string; /** แทนข้อความเกรด (เช่น "Special" แทน T10) เฉพาะทูลทิปนี้ */ tierLabel?: string }
/** ปุ่มใน bottom sheet (มือถือ): run = handler เดิมของการ์ดกระเป๋า (สวมใส่/ตีบวก) · ปุ่ม "ปิด" ใส่ให้เองเสมอ */
export interface SheetAction { label: string; main?: boolean; tone?: "enhance"; run: () => void }
interface Controller { show(anchor: HTMLElement, req: TipRequest): void; hide(): void; sheet(req: TipRequest, actions: SheetAction[]): boolean }

let on = false;
let ctl: Controller | null = null;

/** เปิดใช้ (เรียกครั้งเดียวจาก main.ts เมื่อ tooltipEnabled) · getCtx = เลเวล + ของที่สวมอยู่ ณ ตอนชี้ */
export function enableItemTooltips(getCtx: () => TipContext): void {
  if (on) return;
  on = true;
  import("./itemTooltip").then((m) => { ctl = m.createItemTooltip(getCtx); });
}

/** ผูกทูลทิปกับองค์ประกอบ (เมาส์เท่านั้น: pointerType === "mouse") · ปิดอยู่ = ไม่ทำอะไร */
export function attachItemTooltip(el: HTMLElement, getReq: () => TipRequest | null): void {
  if (!on) return;
  el.addEventListener("pointerenter", (e) => {
    if (e.pointerType !== "mouse") return;
    const r = getReq();
    if (r) ctl?.show(el, r);
  });
  el.addEventListener("pointerleave", () => ctl?.hide());
  el.addEventListener("pointerdown", () => ctl?.hide());
}

/** แสดงทูลทิปที่องค์ประกอบทันที (ปุ่ม "ดูรายละเอียด" บนคอม) · ปิดอยู่/ยังโหลดไม่เสร็จ = คืน false */
export function showItemTip(anchor: HTMLElement, req: TipRequest): boolean {
  if (!on || !ctl) return false;
  ctl.show(anchor, req); return true;
}
export const hideItemTip = (): void => ctl?.hide();

const coarse = (): boolean => { try { return matchMedia("(pointer: coarse)").matches; } catch { return false; } };

/**
 * มือถือ/จอสัมผัส: แตะแล้วเปิด bottom sheet แทนการ์ดเดิม · คืน true = เปิดแล้ว (ผู้เรียกไม่ต้องวางการ์ดเดิม)
 * คืน false = ไม่ได้เปิด (ปิด flag / ยังโหลดไม่เสร็จ / เมาส์ / ไม่ใช่อุปกรณ์) → ผู้เรียกใช้พฤติกรรมเดิมต่อ
 */
export function openItemSheet(req: TipRequest, actions: SheetAction[]): boolean {
  if (!on || !ctl || !coarse()) return false;
  return ctl.sheet(req, actions);
}
