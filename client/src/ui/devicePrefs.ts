// ค่าตั้งที่ขึ้นกับอุปกรณ์ + ลดการเคลื่อนไหว (หน้าตั้งค่า) · เก็บใน localStorage ของเครื่อง ไม่ส่ง server
// คีย์เดิมที่ผู้เล่นเคยบันทึก (fx, bot, tone, vignette, hudLayout, zoomLevel) ไม่แตะ · คีย์ใหม่ทั้งหมดอยู่ที่นี่

export type DeviceKind = "mobile" | "desktop";
export interface CtlPrefs { joy: boolean; atk: boolean; op: number }

const read = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* ไม่มีที่เก็บ = ใช้แค่รอบนี้ */ } };

/** มือถือ = ใช้นิ้ว (pointer: coarse) ไม่สนขนาดจอ (แท็บเล็ตจอใหญ่ก็นับ) · คอมเมาส์ล้วน = desktop */
export const detectDevice = (): DeviceKind => (matchMedia("(pointer: coarse)").matches ? "mobile" : "desktop");

/** ค่าตั้งต้นของจอยและปุ่มโจมตีตามอุปกรณ์: มือถือเปิด คอมปิด */
export const CTL_DEFAULT: Record<DeviceKind, CtlPrefs> = {
  mobile: { joy: true, atk: true, op: 100 },
  desktop: { joy: false, atk: false, op: 100 },
};
export const OP_MIN = 40, OP_MAX = 100;
/** ขนาด UI (%): ปุ่มควบคุม/แถบสถานะ/เมนู/แชท/หน้าต่าง · เก็บแยกตามอุปกรณ์ (ui.mobile / ui.desktop) */
export const UI_MIN = 70, UI_MAX = 120, UI_DEFAULT = 100;
const ctlKey = (d: DeviceKind) => `ctl.${d}`;

export function loadCtl(d: DeviceKind = detectDevice()): CtlPrefs {
  const def = CTL_DEFAULT[d];
  try {
    const p = JSON.parse(read(ctlKey(d)) ?? "null");
    if (!p || typeof p !== "object") return { ...def };
    const op = Number(p.op);
    return {
      joy: typeof p.joy === "boolean" ? p.joy : def.joy,
      atk: typeof p.atk === "boolean" ? p.atk : def.atk,
      op: Number.isFinite(op) ? Math.max(OP_MIN, Math.min(OP_MAX, Math.round(op))) : def.op,
    };
  } catch { return { ...def }; }
}
export const saveCtl = (c: CtlPrefs, d: DeviceKind = detectDevice()) => write(ctlKey(d), JSON.stringify(c));

const uiKey = (d: DeviceKind) => `ui.${d}`;
export function loadUiScale(d: DeviceKind = detectDevice()): number {
  const v = Number(read(uiKey(d)));
  return Number.isFinite(v) && read(uiKey(d)) !== null ? Math.max(UI_MIN, Math.min(UI_MAX, Math.round(v))) : UI_DEFAULT;
}
export const saveUiScale = (v: number, d: DeviceKind = detectDevice()) => write(uiKey(d), String(Math.max(UI_MIN, Math.min(UI_MAX, Math.round(v)))));
/** ใส่ขนาด UI ลงหน้าจอ: ตัวแปร --ui-s (CSS ใน index.html ใช้ scale: var(--ui-s)) */
export function applyUiScale(pct: number = loadUiScale()) {
  const st = document.documentElement.style;
  // 100% = ไม่ตั้งตัวแปรเลย: CSS ใช้ scale: none (scale ค่าอื่นสร้าง containing block ให้ลูก position: fixed เช่นปุ่มสกิล → หาย)
  if (pct === 100) { st.removeProperty("--ui-s"); st.removeProperty("--ui-w"); return; }
  st.setProperty("--ui-s", String(pct / 100));
  st.setProperty("--ui-w", String(Math.min(1, pct / 100)));   // หน้าต่างเดิมย่อได้อย่างเดียว กันล้นจอ
}

/** การ์ดข้อมูลตัวละคร (HP/SP): เปิดเป็นค่าตั้งต้นทั้งสองอุปกรณ์ · คีย์ card.mobile / card.desktop */
const cardKey = (d: DeviceKind) => `card.${d}`;
export const loadCard = (d: DeviceKind = detectDevice()): boolean => read(cardKey(d)) !== "0";
export const saveCard = (on: boolean, d: DeviceKind = detectDevice()) => write(cardKey(d), on ? "1" : "0");
export function applyCard(on: boolean = loadCard()) { document.body.classList.toggle("card-off", !on); }

/** ใส่ค่าลงหน้าจอ: แสดง/ซ่อนจอยกับปุ่มโจมตี + ความทึบ */
export function applyCtl(c: CtlPrefs = loadCtl()) {
  const joy = document.getElementById("joystick"), atk = document.getElementById("attack-btn");
  if (joy) joy.hidden = !c.joy;
  if (atk) atk.hidden = !c.atk;
  document.documentElement.style.setProperty("--ctl-op", String(c.op / 100));
}

const RM = "reduceMotion";
const rmMedia = () => matchMedia("(prefers-reduced-motion: reduce)");
/** ลดการเคลื่อนไหว: ค่าที่ผู้เล่นตั้ง (1/0) > prefers-reduced-motion ของระบบ */
export const getReduceMotion = (): boolean => { const v = read(RM); return v === null ? rmMedia().matches : v === "1"; };
export const setReduceMotion = (on: boolean) => write(RM, on ? "1" : "0");
/** ยังไม่เคยตั้งเอง = ตามระบบอยู่ */
export const reduceMotionFollowsSystem = () => read(RM) === null;
export function applyReduceMotion() {
  document.body.classList.toggle("reduce-motion", getReduceMotion());
  window.dispatchEvent(new Event("reduce-motion-change"));   // เอฟเฟกต์แมพ (GameScene.syncAmbient) สร้างใหม่ตามค่าทันที
}
/** จอสั่น/ตัวสั่นตอนตี: 0 เมื่อลดการเคลื่อนไหว (GameScene อ่านทุกครั้งที่สั่น) */
export const shakeScale = () => (document.body.classList.contains("reduce-motion") ? 0 : 1);

/** หมวดที่กางอยู่ (จำข้ามรอบ) */
const OPEN = "settingsOpen";
export function loadOpenSections(def: string[]): string[] {
  try { const p = JSON.parse(read(OPEN) ?? "null"); return Array.isArray(p) ? p.filter((x) => typeof x === "string") : def; } catch { return def; }
}
export const saveOpenSections = (ids: string[]) => write(OPEN, JSON.stringify(ids));

/** คีย์ที่ปุ่มรีเซ็ตล้าง (ไม่รวม chatPrefs และ toneNoticeSeen) */
export const RESET_KEYS = ["fx", "bot", "tone", "vignette", "hudLayout", "zoomLevel", "ctl.mobile", "ctl.desktop", "card.mobile", "card.desktop", "ui.mobile", "ui.desktop", "nm.mob", "mob.names", "nm.self", "nm.other", "bossfx.low", "mapFx", RM, OPEN];
export function resetAllPrefs() { for (const k of RESET_KEYS) { try { localStorage.removeItem(k); } catch { /* ignore */ } } }
