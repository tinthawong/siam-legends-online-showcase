// จอยเกมแพด (Gamepad API · Xbox/PS/มาตรฐาน): สติ๊กซ้าย = เดิน (ใช้ทางเดียวกับจอยสติ๊กบนจอ) · ไม่ได้ส่งอะไรตรงไป server
// A = โจมตี/เก็บของ · B = แดช · X/Y/LB/RB = สกิลช่อง 1–4 (ส่งคีย์ 1–4 เข้าระบบเดิม) · D-pad ซ้าย/ขวา = ช่องสกิล 5/6
const DEADZONE = 0.35;
const SKILL_BTNS: Record<number, string> = { 2: "Digit1", 3: "Digit2", 4: "Digit3", 5: "Digit4", 14: "Digit5", 15: "Digit6" };   // X, Y, LB, RB, D-pad ซ้าย, D-pad ขวา

export interface PadHandlers {
  move(dir: { dx: number; dy: number } | null): void;
  attack(): void;
  dash(): void;
}

export function bindGamepad(h: PadHandlers): () => void {
  if (typeof navigator === "undefined" || !navigator.getGamepads) return () => {};
  let raf = 0, moving = false;
  const prev = new Map<number, boolean[]>();
  const tick = () => {
    raf = requestAnimationFrame(tick);
    const pad = Array.from(navigator.getGamepads()).find((g) => g && g.connected);
    if (!pad) { if (moving) { moving = false; h.move(null); } return; }
    const x = pad.axes[0] ?? 0, y = pad.axes[1] ?? 0, m = Math.hypot(x, y);
    if (m >= DEADZONE) { moving = true; h.move({ dx: x / m, dy: y / m }); }
    else if (moving) { moving = false; h.move(null); }
    const was = prev.get(pad.index) ?? [];
    const now = pad.buttons.map((b) => b.pressed);
    const edge = (i: number) => !!now[i] && !was[i];
    if (edge(0)) h.attack();
    if (edge(1)) h.dash();
    for (const [i, code] of Object.entries(SKILL_BTNS)) if (edge(Number(i))) document.body.dispatchEvent(new KeyboardEvent("keydown", { code, key: code.slice(-1), bubbles: true }));
    prev.set(pad.index, now);
  };
  raf = requestAnimationFrame(tick);
  return () => cancelAnimationFrame(raf);
}
