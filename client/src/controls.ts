// จอยสติ๊ก + ปุ่มโจมตี (docs/ui-controls.md) — แสดงทั้งมือถือและคอม (ผู้ใช้ตัดสินใจ)
// เป็น DOM ซ้อนบน canvas ภาพวาดความละเอียดสูง ย่อด้วยเบราว์เซอร์ (ไม่ใช้ pixelated)

const KNOB_RANGE = 0.3; // ลูกแก้วลากได้ไม่เกินขอบกระจก: รัศมีกระจก ≈ 30% ของความกว้างฐาน
const DEADZONE = 0.25;  // ลากน้อยกว่านี้ (สัดส่วนของรัศมีที่ลากได้) ยังไม่เดิน

/**
 * onMove(dx, dy) ทิศที่ลาก (ความยาว 1) หรือ null = ปล่อยนิ้ว / ยังไม่พ้นระยะเริ่มเดิน
 */
export function bindJoystick(root: HTMLElement, onMove: (dir: { dx: number; dy: number } | null) => void) {
  const knob = root.querySelector<HTMLElement>(".joy-knob")!;
  let pointer: number | null = null;
  let active = false;

  const set = (x: number, y: number) => { knob.style.transform = `translate(calc(-50% + ${x}px), calc(-50% + ${y}px))`; };
  const update = (e: PointerEvent) => {
    const r = root.getBoundingClientRect();
    const max = r.width * KNOB_RANGE;
    let x = e.clientX - (r.left + r.width / 2), y = e.clientY - (r.top + r.height / 2);
    const d = Math.hypot(x, y);
    if (d > max) { x *= max / d; y *= max / d; }
    set(x, y);
    if (d >= max * DEADZONE) { active = true; onMove({ dx: x / Math.hypot(x, y), dy: y / Math.hypot(x, y) }); }
    else if (active) { active = false; onMove(null); }
  };
  const release = (e: PointerEvent) => {
    if (e.pointerId !== pointer) return;
    pointer = null;
    root.classList.remove("held");
    set(0, 0); // ดีดกลับกลาง
    if (active) { active = false; onMove(null); }
  };

  root.addEventListener("pointerdown", (e) => {
    if (pointer !== null) return;
    e.preventDefault();
    pointer = e.pointerId;
    root.setPointerCapture(e.pointerId);
    root.classList.add("held");
    update(e);
  });
  root.addEventListener("pointermove", (e) => { if (e.pointerId === pointer) update(e); });
  root.addEventListener("pointerup", release);
  root.addEventListener("pointercancel", release);
}

/** ปุ่มโจมตี: กดแล้วสลับเป็นภาพกดค้างจนกว่าจะปล่อย */
export function bindAttackButton(btn: HTMLButtonElement, onPress: () => void) {
  const img = btn.querySelector("img")!;
  const up = () => { img.src = "/ui/attack-button.webp"; };
  btn.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    img.src = "/ui/attack-button-pressed.webp";
    onPress();
  });
  for (const ev of ["pointerup", "pointercancel", "pointerleave"]) btn.addEventListener(ev, up);
  // โหลดภาพกดค้างไว้ก่อน จะได้ไม่กะพริบตอนกดครั้งแรก
  new Image().src = "/ui/attack-button-pressed.webp";
}

// ---------- จอยสติ๊กล่องหน (มือถือ · ไม่ fix ตำแหน่ง) ----------
const JOY_RING_KEY = "joy-ring";
/** โซนเริ่มจอย: ซ้ายล่างถึงซ้ายกลางจอ (ซ้าย 45% ของความกว้าง · ต่ำกว่า 35% ของความสูง) */
export const inJoyZone = (x: number, y: number, vw: number, vh: number): boolean => x < vw * 0.45 && y > vh * 0.35;
export const loadJoyRing = (): boolean => { try { return localStorage.getItem(JOY_RING_KEY) !== "0"; } catch { return true; } };   // เริ่มต้น = แสดงวงจางให้เห็นตำแหน่งจอย (ผู้เล่นมือถือคิดว่าจอยหาย) · ปิดได้ในตั้งค่า
export const saveJoyRing = (on: boolean) => { try { localStorage.setItem(JOY_RING_KEY, on ? "1" : "0"); } catch { /* ข้าม */ } };
/** เปิด/ปิดวงจางที่ให้เห็นตำแหน่งจอย (ค่าตั้งเริ่มต้น = ล่องหน) */
export function applyJoyRing(on: boolean = loadJoyRing()) { document.getElementById("joystick")?.classList.toggle("ring", on); }
/** มือถือใช้จอยล่องหน · คอมใช้จอยตายตัวเดิม (ลากด้วยเมาส์) */
export const floatingJoyWanted = (): boolean => matchMedia("(pointer: coarse)").matches;
let joyOwner: number | null = null;
/** นิ้วนี้เป็นของจอยล่องหนอยู่ไหม — GameScene ใช้ข้ามการแตะเพื่อเดิน */
export const joyOwns = (id: number | undefined): boolean => joyOwner !== null && joyOwner === id;

/**
 * แตะบน canvas ในโซนซ้ายล่าง→ซ้ายกลาง = เริ่มจอยที่ตรงนิ้วโป้ง · ลากเลยรัศมี = ทิศเดิน · ปล่อย = หยุด
 * ขนาดไม่ขึ้นกับ --ui-s (CSS .float) · คืนฟังก์ชันถอด
 */
export function bindFloatingJoystick(root: HTMLElement, onMove: (dir: { dx: number; dy: number } | null) => void): () => void {
  const knob = root.querySelector<HTMLElement>(".joy-knob")!;
  let ox = 0, oy = 0, active = false;
  root.classList.add("float");
  const set = (x: number, y: number) => { knob.style.transform = `translate(calc(-50% + ${x}px), calc(-50% + ${y}px))`; };
  const radius = () => root.getBoundingClientRect().width * KNOB_RANGE;
  const reset = () => {
    joyOwner = null; root.classList.remove("held"); set(0, 0);
    root.style.removeProperty("left"); root.style.removeProperty("top"); root.style.removeProperty("bottom");
    if (active) { active = false; onMove(null); }
  };
  const down = (e: PointerEvent) => {
    if (joyOwner !== null || root.hidden || !floatingJoyWanted() || e.pointerType === "mouse") return;
    if (!(e.target instanceof HTMLCanvasElement) || !inJoyZone(e.clientX, e.clientY, innerWidth, innerHeight)) return;
    joyOwner = e.pointerId; ox = e.clientX; oy = e.clientY;
    const w = root.getBoundingClientRect().width;
    root.style.setProperty("left", `${ox - w / 2}px`); root.style.setProperty("top", `${oy - (w * 529) / 512 / 2}px`); root.style.setProperty("bottom", "auto");
    root.classList.add("held"); set(0, 0);
  };
  const move = (e: PointerEvent) => {
    if (e.pointerId !== joyOwner) return;
    const max = radius();
    let x = e.clientX - ox, y = e.clientY - oy;
    const d = Math.hypot(x, y);
    if (d > max) { x *= max / d; y *= max / d; }
    set(x, y);
    if (d >= max * DEADZONE) { active = true; onMove({ dx: x / Math.hypot(x, y), dy: y / Math.hypot(x, y) }); }
    else if (active) { active = false; onMove(null); }
  };
  const up = (e: PointerEvent) => { if (e.pointerId === joyOwner) reset(); };
  addEventListener("pointerdown", down, true);
  addEventListener("pointermove", move, true);
  addEventListener("pointerup", up, true);
  addEventListener("pointercancel", up, true);
  return () => { removeEventListener("pointerdown", down, true); removeEventListener("pointermove", move, true); removeEventListener("pointerup", up, true); removeEventListener("pointercancel", up, true); reset(); };
}
