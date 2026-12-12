// เคอร์เซอร์เมาส์ของเกม (ผู้ใช้สั่ง 2026-10-30 · แพ็กสำเร็จรูป game_cursors_pack: ต้นฉบับ art/ui/game_cursors/ · ไฟล์ client/public/cursors/ · ห้ามแก้ภาพ)
// เคอร์เซอร์ของระบบ (CSS cursor) ไม่วาดในแคนวาส · 32 px + 64 px จอความละเอียดสูง (image-set) · จุดคลิกตาม hotspots.json (พิกัดภาพ 32 px)
// จอสัมผัส = ไม่ทำอะไร · ตั้งค่า "เคอร์เซอร์เกม" ปิด = เคอร์เซอร์ปกติของระบบ (localStorage gameCursor = "0")
export type CursorKind = "default" | "pointer" | "attack" | "talk" | "loot" | "disabled";
const HOT: Record<CursorKind, [number, number]> = { default: [1, 0], pointer: [2, 0], attack: [1, 0], talk: [1, 4], loot: [6, 6], disabled: [1, 0] };
const FALLBACK: Record<CursorKind, string> = { default: "auto", pointer: "pointer", attack: "crosshair", talk: "pointer", loot: "grab", disabled: "not-allowed" };
const KEY = "gameCursor";

const coarse = (): boolean => { try { return matchMedia("(pointer: coarse)").matches && !matchMedia("(any-pointer: fine)").matches; } catch { return false; } };
export const gameCursorPref = (): boolean => { try { return localStorage.getItem(KEY) !== "0"; } catch { return true; } };
export const gameCursorsOn = (): boolean => gameCursorPref() && !coarse();
export function setGameCursorPref(on: boolean): void { try { localStorage.setItem(KEY, on ? "1" : "0"); } catch { /* ไม่มีที่เก็บ */ } applyHtmlCursors(); window.dispatchEvent(new Event("game-cursor-change")); }

const url = (k: CursorKind, px: 32 | 64) => `url("/cursors/cursor_${k}_${px}.png")`;
const plain = (k: CursorKind) => `${url(k, 32)} ${HOT[k][0]} ${HOT[k][1]}, ${FALLBACK[k]}`;
const hiDpi = (k: CursorKind, pfx = "") => `${pfx}image-set(${url(k, 32)} 1x, ${url(k, 64)} 2x) ${HOT[k][0]} ${HOT[k][1]}, ${FALLBACK[k]}`;
let best: ((k: CursorKind) => string) | null = null;
/** ค่า CSS cursor ที่เบราว์เซอร์นี้รับได้ (image-set ก่อน · ไม่รองรับ = ภาพ 32 px) — ใช้กับแคนวาส Phaser (style.cursor) */
export function cursorCss(k: CursorKind): string {
  if (!best) {
    const ok = (v: string) => { try { return CSS.supports("cursor", v); } catch { return false; } };
    best = ok(hiDpi("default")) ? (x) => hiDpi(x) : ok(hiDpi("default", "-webkit-")) ? (x) => hiDpi(x, "-webkit-") : plain;
  }
  return best(k);
}

/** UI ที่เป็น HTML: ทั้งเกม = default · ปุ่ม/ลิงก์/แท็บที่กดได้ = pointer · ปุ่ม disabled = disabled · ช่องพิมพ์ใช้เคอร์เซอร์พิมพ์ตามเดิม */
const decl = (k: CursorKind) => `cursor:${plain(k)} !important;cursor:${hiDpi(k, "-webkit-")} !important;cursor:${hiDpi(k)} !important;`;
const CSS_TEXT = `
html.gcur, html.gcur body { ${decl("default")} }
html.gcur :is(button, a[href], [role="button"], [role="tab"], [role="menuitem"], [role="switch"], summary, label, select, .cm-btn, [data-tip], .ilk, .st-sw, input[type="checkbox"], input[type="radio"], input[type="range"]):not(:disabled):not([aria-disabled="true"]) { ${decl("pointer")} }
html.gcur :is(button, input, select):disabled, html.gcur [aria-disabled="true"] { ${decl("disabled")} }
html.gcur :is(input[type="text"], input[type="search"], input[type="number"], input[type="email"], input[type="password"], input:not([type]), textarea) { cursor: text !important; }
`;
let styleEl: HTMLStyleElement | null = null;
export function applyHtmlCursors(): void {
  if (!styleEl) { styleEl = document.createElement("style"); styleEl.id = "game-cursors"; styleEl.textContent = CSS_TEXT; document.head.appendChild(styleEl); }
  document.documentElement.classList.toggle("gcur", gameCursorsOn());
}
