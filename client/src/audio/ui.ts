// UI ปรับเสียง: (1) หมวด "เสียง" ในหน้าตั้งค่า (2) ปุ่มลอยเล็ก ๆ ตอนยังไม่เข้าเกม (หน้าล็อกอิน/สร้างตัวละคร) เพื่อปิดเพลงได้ · ไม่แก้ index.html
import type { AudioManager, Bus } from "./manager";

const ICON_ON = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 6h2.5l3-2.5v9L5 10H2.5z"/><path d="M10.5 5.5a3.5 3.5 0 0 1 0 5M12.3 3.7a6 6 0 0 1 0 8.6"/></svg>';
const ICON_OFF = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 6h2.5l3-2.5v9L5 10H2.5z"/><path d="M11 6l3.5 4M14.5 6L11 10"/></svg>';

const CSS = `
#snd-fab{position:fixed;left:calc(10px + env(safe-area-inset-left));bottom:calc(10px + env(safe-area-inset-bottom));z-index:var(--z-popup,10);display:flex;flex-direction:column;align-items:flex-start;gap:6px;font-family:var(--font-ui,system-ui,sans-serif)}
#snd-fab[hidden]{display:none}
#snd-fab .snd-btn{width:44px;height:44px;border-radius:50%;border:2px solid #c99a3a;background:#3d0710;color:#fcd267;display:grid;place-items:center;padding:0;cursor:pointer;box-shadow:0 2px 6px rgba(0,0,0,.45)}
#snd-fab .snd-btn svg{width:22px;height:22px}
#snd-fab .snd-btn.wait{animation:snd-pulse 1.4s ease-in-out infinite}
#snd-fab .snd-hint{position:absolute;left:54px;bottom:8px;padding:5px 10px;border-radius:14px;background:rgba(61,7,16,.92);border:1px solid #c99a3a;color:#fcd267;font-size:13px;font-weight:700;white-space:nowrap;pointer-events:none}
#snd-fab .snd-hint[hidden]{display:none}
@keyframes snd-pulse{0%,100%{box-shadow:0 2px 6px rgba(0,0,0,.45),0 0 0 0 rgba(252,210,103,.7)}50%{box-shadow:0 2px 6px rgba(0,0,0,.45),0 0 0 10px rgba(252,210,103,0)}}
@media (prefers-reduced-motion:reduce){#snd-fab .snd-btn.wait{animation:none}}
#snd-fab .snd-pop{background:#fffaf0;color:#2a1a0c;border:2px solid #c99a3a;border-radius:12px;padding:8px 12px;width:min(260px,calc(100vw - 20px));box-shadow:0 4px 14px rgba(0,0,0,.5)}
#snd-fab .snd-pop[hidden]{display:none}
#snd-fab .snd-pop, #snd-fab .snd-pop .st-row{color:#2a1a0c}
.snd-ctl .snd-row{display:flex;align-items:center;justify-content:space-between;gap:10px;min-height:40px;font-size:15px}
.snd-ctl .snd-row b{min-width:3.2em;text-align:right;font-weight:600}
.snd-ctl input[type=range]{width:100%;min-height:32px;accent-color:#a3303a}
.snd-ctl input[type=checkbox]{width:22px;height:22px;accent-color:#a3303a}
`;
function ensureStyle(): void {
  if (document.getElementById("snd-style")) return;
  const s = document.createElement("style"); s.id = "snd-style"; s.textContent = CSS; document.head.appendChild(s);
}

const ROWS: Array<{ bus: Bus; label: string }> = [
  { bus: "master", label: "เสียงรวม" }, { bus: "sfx", label: "เสียงเอฟเฟกต์" }, { bus: "bgm", label: "เพลง" },
];
const pct = (v: number) => `${Math.round(v * 100)}%`;

/** ชุดควบคุม: ปิดเสียง + สไลเดอร์ 3 ช่อง (รหัส id ไม่ซ้ำเพราะใช้ prefix) */
export function buildControls(mgr: AudioManager, prefix: string): HTMLElement {
  const root = document.createElement("div"); root.className = "snd-ctl";
  const s = mgr.settings;
  const mute = document.createElement("label"); mute.className = "snd-row st-row";
  mute.innerHTML = `<span>ปิดเสียงทั้งหมด</span><input type="checkbox" id="${prefix}-mute"${prefix === "snd-set" ? ' class="st-sw"' : ""} />`;
  const mc = mute.querySelector("input")!; mc.checked = s.muted;
  mc.addEventListener("change", () => mgr.setMuted(mc.checked));
  root.appendChild(mute);
  const sync: Array<() => void> = [];
  for (const r of ROWS) {
    const row = document.createElement("div");
    row.innerHTML = `<div class="snd-row st-row st-static"><span>${r.label}</span><b id="${prefix}-${r.bus}-v">${pct(s[r.bus])}</b></div><input type="range" id="${prefix}-${r.bus}" class="st-range" min="0" max="100" step="5" value="${Math.round(s[r.bus] * 100)}" aria-label="${r.label}" />`;
    const rg = row.querySelector("input")!, out = row.querySelector("b")!;
    rg.addEventListener("input", () => mgr.setVolume(r.bus, Number(rg.value) / 100));
    rg.addEventListener("change", () => { if (r.bus !== "bgm") mgr.play("ui_click"); });   // ฟังตัวอย่างระดับเสียงที่ปรับ
    sync.push(() => { const v = mgr.settings[r.bus]; out.textContent = pct(v); if (document.activeElement !== rg) rg.value = String(Math.round(v * 100)); });
    root.appendChild(row);
  }
  sync.push(() => { mc.checked = mgr.settings.muted; });
  mgr.onChange(() => sync.forEach((f) => f()));
  return root;
}

/** เพิ่มหมวด "เสียง" ท้ายรายการในหน้าตั้งค่า · คืน false = ไม่พบหน้าตั้งค่า */
export function mountSettingsSection(mgr: AudioManager): boolean {
  const body = document.querySelector("#settings-panel .fl-body");
  if (!body || body.querySelector('[data-sec="sound"]')) return !!body;
  ensureStyle();
  const sec = document.createElement("details"); sec.className = "st-sec"; sec.dataset.sec = "sound";
  sec.innerHTML = `<summary><span class="fl-ico">${ICON_ON}</span>เสียง</summary>`;
  const b = document.createElement("div"); b.className = "st-b"; b.appendChild(buildControls(mgr, "snd-set")); sec.appendChild(b);
  const acc = body.querySelector('[data-sec="acc"]');
  if (acc) body.insertBefore(sec, acc); else body.appendChild(sec);
  return true;
}

/** ปุ่มลอยมุมซ้ายล่าง: เห็นเฉพาะตอนยังไม่เข้าเกม (#hud ซ่อน) */
export function mountFab(mgr: AudioManager): HTMLElement {
  ensureStyle();
  const fab = document.createElement("div"); fab.id = "snd-fab";
  const btn = document.createElement("button"); btn.type = "button"; btn.className = "snd-btn"; btn.setAttribute("aria-label", "ตั้งค่าเสียง"); btn.setAttribute("aria-expanded", "false");
  const pop = document.createElement("div"); pop.className = "snd-pop"; pop.hidden = true; pop.appendChild(buildControls(mgr, "snd-fab"));
  const icon = () => { btn.innerHTML = mgr.settings.muted ? ICON_OFF : ICON_ON; };
  icon(); mgr.onChange(icon);
  btn.addEventListener("click", () => { pop.hidden = !pop.hidden; btn.setAttribute("aria-expanded", String(!pop.hidden)); });
  // ยังไม่ปลดล็อกเสียง (เบราว์เซอร์ห้ามเล่นเสียงก่อนผู้ใช้แตะ/คลิก): ปุ่มเต้นเป็นจังหวะ + ป้าย "แตะเพื่อเปิดเสียง" จนกว่าจะปลดล็อก
  const hint = document.createElement("div"); hint.className = "snd-hint"; hint.textContent = "แตะเพื่อเปิดเสียง";
  const waiting = () => { const w = !mgr.isUnlocked; btn.classList.toggle("wait", w); hint.hidden = !w; return w; };
  if (waiting()) { const t = window.setInterval(() => { if (!waiting()) window.clearInterval(t); }, 400); }
  fab.append(pop, hint, btn);
  document.body.appendChild(fab);
  const hud = document.getElementById("hud");
  const sync = () => { fab.hidden = !!hud && !hud.hidden; };
  sync();
  if (hud) new MutationObserver(sync).observe(hud, { attributes: true, attributeFilter: ["hidden"] });
  return fab;
}
