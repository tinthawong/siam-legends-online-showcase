// โหมดประหยัดเครื่อง (มือถือสเปคต่ำ/แลค/แครช): ลดงานที่เกมวาด
//   • จำกัด 30 FPS (ใช้ตอนสร้างเกม · เปลี่ยนค่าแล้วต้องรีเฟรชถึงมีผล)
//   • วาดผู้เล่นอื่นเฉพาะที่ใกล้ที่สุด LITE_CROWD คน (ผู้เล่นเยอะ = DOM ป้ายชื่อ/สไปรต์เยอะ = เครื่องช้าหนัก) · ไม่ใช่โหมดนี้ = ไม่จำกัด
//   • body.lite: CSS ปิดของตกแต่งหนัก (blur/เงา)
// เปิดได้ 3 ทาง: ผู้เล่นเปิดเองในตั้งค่า (lite=1) · อัตโนมัติเมื่อตรวจพบว่าเกมเคยหยุดทำงานกลางคัน (crash guard) · ?lite=1 ที่ URL
// ปิดเอง (lite=0) ชนะอัตโนมัติเสมอ
const KEY = "lite", AUTO_KEY = "liteAuto", MARK = "bootMark", ST_KEY = "liteSeenNote", PC_RESET = "pcPrefReset1";
export const LITE_FPS = 30;
export const LITE_CROWD = 20;

/** PC (ไม่ใช่จอสัมผัส): โหมดประหยัด/จำกัด FPS ปิดเป็นค่าเริ่มต้น · ไม่เปิดให้เองตอนตรวจเจอแครช (ผู้ใช้สั่ง 2026-10-25) */
export const isPc = (): boolean => { try { return !matchMedia("(pointer: coarse)").matches; } catch { return true; } };
const read = (k: string): string | null => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k: string, v: string | null) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* ไม่มีที่เก็บ: ข้าม */ } };

/** ผู้เล่นตั้งเอง: "1" เปิด · "0" ปิด · ไม่มี = ตามอัตโนมัติ */
export const litePref = (): "1" | "0" | null => { const v = read(KEY); return v === "1" || v === "0" ? v : null; };
export function liteOn(): boolean {
  try { const q = new URLSearchParams(location.search).get("lite"); if (q === "1") return true; if (q === "0") return false; } catch { /* ไม่มี location */ }
  const p = litePref();
  if (p) return p === "1";
  return read(AUTO_KEY) === "1";
}
export function setLitePref(on: boolean | null) {
  write(KEY, on === null ? null : on ? "1" : "0");
  if (on !== null) write(AUTO_KEY, null);   // ผู้เล่นตัดสินแล้ว: ล้างค่าอัตโนมัติ
  applyLiteClass();
  window.dispatchEvent(new Event("lite-change"));
}
/** รายละเอียดภาพ ต่ำ (ผู้ใช้สั่ง 2026-10-30 · หน้าต่างเตือน FPS): ตัดของตกแต่ง/เลขดาเมจน้อยลงเหมือนโหมดประหยัดเครื่อง แต่ไม่ล็อก FPS · มีผลทันที */
export const gfxLowOn = (): boolean => read("gfxLow") === "1";
export function setGfxLow(on: boolean) { write("gfxLow", on ? "1" : null); applyLiteClass(); window.dispatchEvent(new Event("gfx-pref-change")); }
/** ภาพแบบเบา (โหมดประหยัดเครื่อง หรือ รายละเอียดภาพต่ำ) */
export const lowGfx = (): boolean => liteOn() || gfxLowOn();
/** FPS สูงสุด 30 (มีผลทันที: main.ts ฟัง gfx-pref-change แล้วตั้งเพดาน FPS ของเกม) */
export const fps30On = (): boolean => read("fps30") === "1";
export function setFps30(on: boolean) { write("fps30", on ? "1" : null); window.dispatchEvent(new Event("gfx-pref-change")); }
/** ซ่อนเอฟเฟกต์สกิลของคนอื่น (ยังเห็นตัว/ชื่อ · ต่างจาก ซ่อนผู้เล่นอื่น ที่ซ่อนทั้งตัว) · มีผลทันที */
export const hideOthersFxOn = (): boolean => read("hideOthersFx") === "1";
export function setHideOthersFx(on: boolean) { write("hideOthersFx", on ? "1" : null); window.dispatchEvent(new Event("gfx-pref-change")); }
/** ซ่อนชื่อผู้เล่นอื่น (ทั้งป้าย: ชื่อ/กิลด์/ฉายา/ป้าย GM/VIP/หลอดเลือด) · ตัวเอง/เป้าหมาย/เพื่อนร่วมปาร์ตี้ยังเห็น · ui/worldLabels.ts อ่านค่าตอน gfx-pref-change */
export const hideOtherNamesOn = (): boolean => read("hideOtherNames") === "1";
export function setHideOtherNames(on: boolean) { write("hideOtherNames", on ? "1" : null); window.dispatchEvent(new Event("gfx-pref-change")); }
/** ซ่อนฉายาผู้เล่นอื่น (บรรทัดฉายา + คำย่อกิลด์ · ชื่อยังอยู่) */
export const hideOtherTitlesOn = (): boolean => read("hideOtherTitles") === "1";
export function setHideOtherTitles(on: boolean) { write("hideOtherTitles", on ? "1" : null); window.dispatchEvent(new Event("gfx-pref-change")); }
export function applyLiteClass() { document.body?.classList.toggle("lite", lowGfx()); }
/** ซ่อนผู้เล่นอื่น (ตัว/ชื่อ/สกิล/เอฟเฟกต์ของคนอื่น) เพื่อให้เล่นลื่น · ผู้เล่นเปิดเองในตั้งค่า เก็บในเครื่อง */
export const hideOthersOn = (): boolean => read("hideOthers") === "1";
/** ลานบอสโลก: เครื่องกระตุก = ซ่อนตัวผู้เล่นที่อยู่ไกลอัตโนมัติ (เหลือเงา+ชื่อ · ผู้ใช้สั่ง 2026-10-30) · ค่าเริ่มต้นเปิด */
export const autoLeanOn = (): boolean => read("autoLean") !== "0";
export function setAutoLean(on: boolean) { write("autoLean", on ? null : "0"); }
export function setHideOthers(on: boolean) { write("hideOthers", on ? "1" : null); window.dispatchEvent(new Event("hide-others-change")); }
/** จำนวนผู้เล่นอื่นที่วาดสูงสุด (0 = ไม่จำกัด) */
export const crowdCap = (): number => (liteOn() ? LITE_CROWD : 0);

/**
 * ตรวจเกมหยุดทำงานกลางคัน (iOS แสดง "A problem repeatedly occurred" = หน้าถูกฆ่า โค้ดจับไม่ได้):
 * ตอนโหลดจดเวลาไว้ · ถ้าปิดหน้าปกติ (pagehide) หรือเล่นนิ่งครบ 45 วิ = ล้างจด · รอบหน้าเจอจดค้าง = รอบที่แล้วน่าจะแครช → เปิดโหมดประหยัดให้เอง
 * ผู้เล่นปิดโหมดเอง (lite=0) = ไม่เปิดให้
 * คืน true = เพิ่งเปิดอัตโนมัติรอบนี้ (ให้แสดงข้อความแจ้ง)
 */
export function initCrashGuard(): boolean {
  let turnedOn = false;
  if (isPc() && read(PC_RESET) !== "1") { write(KEY, null); write(AUTO_KEY, null); write("fpsCap", null); write("fpsCapOff", null); write(PC_RESET, "1"); }   // PC: ปิดโหมดประหยัด/จำกัด FPS ที่เปิดค้างไว้ให้ครั้งเดียว (เปิดเองใหม่ได้)
  const prev = Number(read(MARK) ?? 0);
  const crashed = prev > 0 && Date.now() - prev < 15 * 60_000;
  if (crashed && !isPc() && litePref() !== "0" && read(AUTO_KEY) !== "1") { write(AUTO_KEY, "1"); turnedOn = true; }   // PC ไม่เปิดให้เอง
  if (crashed) sendCrash(read(CR_KEY));   // รอบก่อนหน้าแครช: ส่งร่องรอยสุดท้ายก่อนแครชขึ้นเซิร์ฟเวอร์ (ดูใน wrangler tail: [diag] kind=crash)
  checkDeath(crashed);   // หน้าเกมดับหลัง 45 วิแรก (kind=death)
  write(CR_KEY, null); crumbs = [];
  installCrumbs();
  write(MARK, String(Date.now()));
  const clear = () => write(MARK, null);
  window.addEventListener("pagehide", () => { clear(); write(SESS_KEY, null); });
  window.setTimeout(clear, 45_000);
  applyLiteClass();
  return turnedOn;
}
/**
 * หน้าเกมดับกลางคัน (เล่นนานเท่าไรก็ได้ · ต่างจาก crash ที่จับเฉพาะ 45 วิแรก): จดชีพจรทุก 15 วิ (เริ่ม/ล่าสุด/หน่วยความจำ/แท็บเปิดอยู่ไหม) ปิดหน้าปกติ = ล้าง
 * เปิดใหม่ภายใน 10 นาทีแล้วเจอชีพจรค้าง = รอบก่อนดับ → ส่ง kind=death (เล่นไปกี่วิก่อนดับ · หน่วยความจำ · แท็บอยู่เบื้องหลังไหม) ไว้ไล่สาเหตุเด้งบนมือถือ (ผู้ใช้แจ้ง 2026-10-25)
 */
const SESS_KEY = "sessBeat";
function checkDeath(crashed: boolean) {
  try {
    const prev = JSON.parse(read(SESS_KEY) ?? "null") as { s: number; l: number; h: number | null; v: string } | null;
    if (prev && Date.now() - prev.l < 10 * 60_000) {
      void fetch("/api/diag", { method: "POST", headers: { "Content-Type": "application/json" }, keepalive: true, body: JSON.stringify({
        kind: "death", dur: Math.round((prev.l - prev.s) / 1000), gap: Math.round((Date.now() - prev.l) / 1000), heapMB: prev.h, vis: prev.v, lite: liteOn(),
        ua: navigator.userAgent.slice(0, 150), mem: (navigator as unknown as { deviceMemory?: number }).deviceMemory ?? null, crumbs: crashed ? null : JSON.parse(read(CR_KEY) ?? "null"),
      }) }).catch(() => undefined);
    }
  } catch { /* ข้าม */ }
  const start = Date.now();
  const beat = () => {
    const heap = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize;
    write(SESS_KEY, JSON.stringify({ s: start, l: Date.now(), h: heap ? Math.round(heap / 1048576) : null, v: document.visibilityState }));
  };
  beat(); window.setInterval(beat, 15_000);
}
/** ร่องรอย: จดการกระทำ/ข้อความล่าสุดลงเครื่องทันที (iOS ฆ่าหน้าโดยไม่ทันเขียนอะไร) · รอบถัดไปที่เปิดเกมใหม่ ถ้ารอบก่อนแครช จะส่งขึ้นเซิร์ฟเวอร์ให้ไล่สาเหตุ */
const CR_KEY = "crumbs", CR_MAX = 45;
let crumbs: string[] = [];
const t0 = Date.now();
let crumbWrite = 0;
export function crumb(s: string) {
  try {
    crumbs.push(`${((Date.now() - t0) / 1000).toFixed(1)}s ${s}`.slice(0, 80));
    if (crumbs.length > CR_MAX) crumbs.shift();
    // เขียนลงเครื่องไม่เกินทุก ~1.5 วิ (เดิมเขียนทุกครั้ง = งานบนเธรดหลักที่ถี่ตอนข้อความเข้ารัว ๆ / เครื่องช้าหน่วง) · แครชจริงเสียร่องรอยท้ายสุดไม่เกินช่วงนี้
    if (!crumbWrite) crumbWrite = window.setTimeout(() => { crumbWrite = 0; try { localStorage.setItem(CR_KEY, JSON.stringify(crumbs)); } catch { /* ข้าม */ } }, 1500);
  } catch { /* ไม่มีที่เก็บ: ข้าม */ }
}
const RX_SKIP = new Set(["move", "path", "hit", "mob_hp", "regen", "heal", "skill_hit", "pong", "boss_skill_hit", "boss_cut", "mob_move", "spawn", "despawn", "stats"]);
let lastRx = "";
export function crumbRx(t: string) { if (RX_SKIP.has(t) || t === lastRx) return; lastRx = t; crumb(`rx ${t}`); }
function describe(e: Event): string {
  const t = e.target as HTMLElement | null;
  if (!t || !t.tagName) return "?";
  const txt = (t.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 14);
  return `${t.tagName.toLowerCase()}${t.id ? "#" + t.id : ""}${typeof t.className === "string" && t.className ? "." + t.className.split(" ")[0] : ""}${txt ? ` "${txt}"` : ""}`;
}
function installCrumbs() {
  window.addEventListener("click", (e) => crumb(`click ${describe(e)}`), true);
  window.addEventListener("error", (e) => crumb(`err ${e.message}`), true);
  window.addEventListener("unhandledrejection", (e) => crumb(`rej ${String((e as PromiseRejectionEvent).reason)}`));
  document.addEventListener("visibilitychange", () => crumb(`vis ${document.visibilityState}`));
}
function sendCrash(prevCrumbs: string | null) {
  try {
    void fetch("/api/diag", { method: "POST", headers: { "Content-Type": "application/json" }, keepalive: true, body: JSON.stringify({
      kind: "crash", ua: navigator.userAgent.slice(0, 150), vp: `${innerWidth}x${innerHeight}@${devicePixelRatio}`, lite: liteOn(), standalone: (navigator as unknown as { standalone?: boolean }).standalone ?? null,
      mem: (navigator as unknown as { deviceMemory?: number }).deviceMemory ?? null, crumbs: prevCrumbs ? JSON.parse(prevCrumbs) : null,
    }) }).catch(() => undefined);
  } catch { /* ข้าม */ }
}
export const liteNoteSeen = (): boolean => read(ST_KEY) === "1";
export const markLiteNoteSeen = () => write(ST_KEY, "1");
