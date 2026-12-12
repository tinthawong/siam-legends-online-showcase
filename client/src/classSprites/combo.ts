// ตัวนับคอมโบตีปกติ (ภาพเท่านั้น ไม่เกี่ยวกับสูตรดาเมจ — server ไม่รู้เรื่องท่า) ตรรกะล้วน เทสต์ด้วย node ได้
//  - หมุนท่า 1 → 2 → … → N → 1 …
//  - หลังท่าจบมี windowMs ให้ตีต่อ เกินแล้วกลับท่า 1
//  - รีเซ็ตเมื่อ: โดนตี / ใช้สกิล / แดช / เปลี่ยนเป้า
//  - ท่าที่เป็น meleeOnly (พานท้ายของปืน) เล่นเฉพาะเป้าอยู่ประชิด ไม่งั้นข้ามกลับท่า 1
//  - farRepeat (ฤๅษี): เป้าไกลเกินประชิด = เล่นท่านี้ซ้ำ ไม่หมุน
import type { ComboRules } from "./types";

export interface ComboCfg { combos: readonly string[]; rules: ComboRules; melee: number; windowMs: number }

export interface ComboState {
  last: number;               // เลขท่าที่เล่นล่าสุด (1-based) · 0 = เริ่มใหม่
  endAt: number;              // เวลาที่ท่าล่าสุดจบ
  target: string | null;
}

export const newCombo = (): ComboState => ({ last: 0, endAt: -Infinity, target: null });

/** รีเซ็ต: ท่าถัดไปเป็นท่า 1 (ไม่ล้างเป้า — เปลี่ยนเป้าตรวจตอนเลือกท่า) */
export function resetCombo(s: ComboState): void { s.last = 0; s.endAt = -Infinity; }

/** ท่าล่าสุดจบแล้ว ณ เวลา now (เริ่มนับหน้าต่าง) */
export function markEnd(s: ComboState, now: number): void { s.endAt = now; }

/**
 * เลือกท่าถัดไปตอนเริ่มตี · now = เวลาปัจจุบัน · dist = ระยะถึงเป้า (ช่อง, ระยะเชบิเชฟ)
 * อัปเดต state ให้ (last/target) แล้วคืนชื่อท่า เช่น "combo2"
 */
export function pickCombo(cfg: ComboCfg, s: ComboState, now: number, targetId: string, dist: number): string {
  const n = cfg.combos.length;
  if (s.target !== targetId) { resetCombo(s); s.target = targetId; }
  if (s.last > 0 && now - s.endAt > cfg.windowMs) s.last = 0;
  const far = dist > cfg.melee;
  let idx: number;
  if (far && cfg.rules.farRepeat) {
    idx = cfg.combos.indexOf(cfg.rules.farRepeat) + 1 || n;
  } else {
    idx = (s.last % n) + 1;
    if (far && cfg.rules.meleeOnly.includes(cfg.combos[idx - 1])) idx = 1;
  }
  s.last = idx;
  return cfg.combos[idx - 1];
}
