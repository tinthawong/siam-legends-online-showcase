// บอทฟาร์มของผู้ชำนาญ (ขั้น B1) — ส่วนต่อกับหน้าจอ: แถบสถานะ "แตะเพื่อหยุด" + Screen Wake Lock + ตัวจับเวลา tick · ตรรกะอยู่ veteranBotCore.ts
// โหลดด้วย dynamic import เฉพาะเมื่อ ?veteranbot ไม่ใช่ 0 และผู้เล่นเลือกเส้นทาง "ผู้ชำนาญ" (main chunk ไม่มีไฟล์นี้)
import "./veteranBot.css";
import { chooseSlot, type Rect, type SlotEnv } from "./questTrackSlot";
import { compactBarSlot } from "./compactBarSlot";
import { createVeteranBot, type VeteranBot, type VeteranBotDeps } from "./veteranBotCore";
import { LIMITS, TAP_TEXT, WARN_TEXT, barText } from "./veteranBotModel";

export interface VeteranBotHandle { bot: VeteranBot; bar: HTMLButtonElement; destroy(): void }

const FINAL_SHOW_MS = 12_000;   // ข้อความหยุด/เสร็จ ค้างบนแถบกี่ ms

/** รวบรวมกรอบ HUD ที่แถบต้องหลบ (เหมือนแผงติดตามเควส: questTrackSlot.chooseSlot) */
export function slotEnvFromDom(width: number): SlotEnv {
  const rectOf = (e: Element | null): Rect | null => {
    if (!e || !e.getClientRects().length) return null;
    const b = e.getBoundingClientRect(); return b.width > 0 && b.height > 0 ? [b.left, b.top, b.right, b.bottom] : null;
  };
  const stack: Rect[] = [], fixed: Rect[] = [];
  const add = (id: string, selector?: string) => {
    const r = rectOf(selector ? document.querySelector(selector) : document.getElementById(id)); if (!r) return;
    const leftTop = (r[0] + r[2]) / 2 <= innerWidth / 2 && r[1] < innerHeight / 2;
    (leftTop ? stack : fixed).push(r);
  };
  add("hud-card", "#hud-card .hc"); add("hud-status"); add("coin-menu"); add("minimap-wrap"); add("status-bar");
  for (const id of ["chat", "chat-coin", "joystick", "attack-btn", "auto-btn", "skill-bar", "hud-exp"]) { const r = rectOf(document.getElementById(id)); if (r) fixed.push(r); }
  const desktop = !(innerWidth <= 560 || innerHeight <= 450);
  return { vw: innerWidth, vh: innerHeight, stack, fixed, width, minH: 56, leftEdge: 12, desktopTop: desktop ? Math.round(innerHeight * 0.33) : null };
}

const COMPACT_AVOID = ["#hud-card .hc", "#ch-exp", "#coin-menu .cm-grid > .cm-btn", "#cm-panel:not([hidden])", "#minimap-wrap", "#quest-guide", "#qa-track", "#party-ui", "#chat-coin", "#ch-chat.show", "#chat-feed", "#joystick", "#attack-btn", "#auto-btn", "#skill-bar .skill-btn", "#status-bar", "#status-hud"];

export function startVeteranBot(deps: Omit<VeteranBotDeps, "onChange"> & { onChange?: () => void }, opts: { parent?: HTMLElement; autoStart?: boolean } = {}): VeteranBotHandle {
  document.getElementById("vbot-bar")?.remove();   // เข้าเกมซ้ำ ไม่ให้ซ้อนสองชุด
  const bar = document.createElement("button");
  bar.id = "vbot-bar"; bar.className = "vb"; bar.type = "button"; bar.hidden = true; bar.setAttribute("aria-live", "polite");
  const t1 = document.createElement("span"); t1.className = "vb-t";
  const t2 = document.createElement("span"); t2.className = "vb-w";
  const tap = document.createElement("span"); tap.className = "vb-x";
  bar.append(t1, t2, tap);
  (opts.parent ?? document.body).appendChild(bar);

  // ---- Screen Wake Lock: ขอตอนบอททำงาน ไม่รองรับ/ปฏิเสธ = เงียบ ไม่ error · ปล่อยเมื่อบอทหยุด ----
  let lock: { release?: () => Promise<void> | void; addEventListener?: (e: string, f: () => void) => void } | null = null;
  let wanting = false;
  const acquire = async () => {
    try {
      const wl = (navigator as unknown as { wakeLock?: { request(t: "screen"): Promise<NonNullable<typeof lock>> } }).wakeLock;
      if (!wl || lock) return;
      const l = await wl.request("screen");
      if (!wanting) { try { await l.release?.(); } catch { /* ignore */ } return; }
      lock = l; l.addEventListener?.("release", () => { lock = null; });
    } catch { /* ไม่รองรับ/ปฏิเสธ */ }
  };
  const release = () => { wanting = false; const l = lock; lock = null; try { void l?.release?.(); } catch { /* ignore */ } };
  const onVis = () => { if (document.visibilityState === "visible" && wanting && !lock) void acquire(); };   // แท็บกลับมาเห็น: ขอใหม่ (ระบบปล่อยให้เองตอนซ่อน)
  document.addEventListener("visibilitychange", onVis);

  let hideAt = 0, timer = 0;
  const bot = createVeteranBot({
    ...deps,
    onChange: () => {
      render();
      const run = bot.running();
      if (run && !wanting) { wanting = true; void acquire(); } else if (!run && wanting) release();
      deps.onChange?.();
    },
  } as VeteranBotDeps);

  function render() {
    const v = bot.view(), run = bot.running();
    bar.className = `vb ${v.phase}`;
    t1.textContent = barText(v);
    t2.textContent = run ? WARN_TEXT : "";
    tap.textContent = run ? TAP_TEXT : "";
    bar.disabled = !run;
    bar.setAttribute("aria-label", run ? `${barText(v)} ${TAP_TEXT}` : barText(v));
    if (v.phase === "idle") { bar.hidden = true; return; }
    if (!run && !hideAt) hideAt = performance.now() + FINAL_SHOW_MS;
    bar.hidden = false;
    place();
  }
  /** วางในที่ว่างที่ไม่ทับ HUD (ใช้ตัวเลือกช่องเดียวกับแผงติดตามเควส) ไม่พอ = กลางบนใต้แถบสถานะ */
  function place() {
    if (bar.hidden) return;
    const compact = document.body.classList.contains("compact-hud");
    bar.classList.toggle("vb-c", compact);
    if (compact) {   // compact-hud (มือถือ): แถบเล็กในที่ว่างที่ไม่ทับการ์ด/เมนู/EXP/มินิแมพ/ชิปเควส/ปาร์ตี้/ปุ่มควบคุม (compactBarSlot)
      const w = Math.min(innerWidth - 12, 320);
      bar.style.width = `${w}px`;
      const rs: Rect[] = [];
      for (const sel of COMPACT_AVOID) document.querySelectorAll(sel).forEach((e) => { if (e === bar || !e.getClientRects().length) return; const b = e.getBoundingClientRect(); if (b.width > 0 && b.height > 0) rs.push([b.left, b.top, b.right, b.bottom]); });
      const s = compactBarSlot(rs, innerWidth, innerHeight, w, bar.offsetHeight || 44);
      bar.style.left = `${s.left}px`; bar.style.top = `${s.top}px`;
      return;
    }
    const w = Math.min(innerWidth - 24, 360);
    const slot = chooseSlot(slotEnvFromDom(w)), bw = slot.fits ? Math.min(w, slot.width) : w;
    bar.style.width = `${Math.round(bw)}px`;
    if (slot.fits) { bar.style.left = `${Math.round(slot.left)}px`; bar.style.top = `${Math.round(slot.top)}px`; }
    else { bar.style.left = `${Math.round((innerWidth - w) / 2)}px`; bar.style.top = "42px"; }
  }
  bar.onclick = () => bot.stopByUser();
  const onResize = () => place();
  window.addEventListener("resize", onResize);
  timer = window.setInterval(() => {
    bot.tick();
    if (!bot.running()) { if (hideAt && performance.now() > hideAt) { bar.hidden = true; hideAt = 0; } }
    else place();
  }, LIMITS.TICK_MS);

  if (opts.autoStart !== false) bot.start();
  return { bot, bar, destroy() { clearInterval(timer); window.removeEventListener("resize", onResize); document.removeEventListener("visibilitychange", onVis); release(); bar.remove(); } };
}
