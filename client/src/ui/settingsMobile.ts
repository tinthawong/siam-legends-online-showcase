// หน้าตั้งค่าบนมือถือแนวนอนตามแบบผู้ใช้ (settings_1..6 · 1540×692): แถบหมวดซ้าย 6 หมวด + เนื้อหาขวาทีละหมวด · ย่อทั้งก้อนให้พอดีจอ
// ใช้ DOM เดิมของหน้าตั้งค่า (ทุก id/ตัวจัดการเดิมยังอยู่ — แค่จัดวางใหม่ด้วย CSS + แถบหมวด) · เปิดอัตโนมัติ: จอสัมผัส + แนวนอน · ?setm=1 บังคับ (ทดสอบบนคอม)
import { SETTINGS_M_CSS } from "./settingsMobileCss";
const MAX_W = 1540, MAX_H = 692;

type Group = { id: string; label: string; secs: string[]; icon: string };
const ico = (d: string) => `<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" fill="none" stroke="#ffd96e" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const ICON = {
  quest: ico('<rect x="6" y="4.5" width="12" height="15" rx="2"/><path d="M9 9h6M9 12.5h6M9 16h3"/>'),
  gfx: ico('<path d="M12 3l2.2 6.8L21 12l-6.8 2.2L12 21l-2.2-6.8L3 12l6.8-2.2z"/>'),
  ctl: ico('<circle cx="12" cy="12" r="7.5"/><circle cx="12" cy="12" r="3.2"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/>'),
  show: ico('<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>'),
  chat: ico('<path d="M4 5h16v11H11l-4.5 3.5V16H4z"/><path d="M8 9.5h8M8 12.5h5"/>'),
  sound: ico('<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9a4 4 0 010 6M18 6.5a8 8 0 010 11"/>'),
  acc: ico('<circle cx="12" cy="8.5" r="3.6"/><path d="M5 20c0-4 3.2-6.2 7-6.2S19 16 19 20"/>'),
};
const GROUPS: Group[] = [
  { id: "quest", label: "เควส", secs: ["quest"], icon: ICON.quest },
  { id: "gfx", label: "กราฟิก", secs: ["gfx"], icon: ICON.gfx },
  { id: "ctl", label: "การควบคุม", secs: ["ctl"], icon: ICON.ctl },
  { id: "show", label: "การแสดงผล", secs: ["show"], icon: ICON.show },
  { id: "chat", label: "แชท & เสียง", secs: ["chat", "sound"], icon: ICON.chat },
  { id: "acc", label: "บัญชี", secs: ["acc"], icon: ICON.acc },
];
const SPAN2 = ["qa-pref-bot", "set-lite", "set-bossfx-low", "set-chat-open", "set-switch-char", "logout", "link-google", "link-email", "acc-info", "set-zoom-row", "set-hud-edit", "snd-set-mute"];

export function mountSettingsMobile(): void {
  const panel = document.getElementById("settings-panel");
  const body = panel?.querySelector<HTMLElement>(".fl-body");
  if (!panel || !body || panel.dataset.smMounted) return;
  const B: HTMLElement = body;
  panel.dataset.smMounted = "1";
  const st = document.createElement("style"); st.id = "settings-m-style"; st.textContent = SETTINGS_M_CSS; document.head.appendChild(st);
  const mq = typeof matchMedia === "function" ? matchMedia("(pointer: coarse) and (orientation: landscape)") : null;
  const force = /[?&]setm=1(&|$)/.test(location.search);
  const mob = () => force || (!!mq && mq.matches);
  let cur = new URLSearchParams(location.search).get("settab") ?? "quest";   // ?settab=gfx|ctl|show|chat|acc เปิดหมวดนั้นก่อน (ดู/ทดสอบ)
  const nav = document.createElement("nav"); nav.className = "sm-nav"; nav.setAttribute("role", "tablist");
  const head = document.createElement("div"); head.className = "sm-head";
  const sec = (id: string) => B.querySelector<HTMLDetailsElement>(`:scope > details.st-sec[data-sec="${id}"]`);

  const fit = () => panel.style.setProperty("--st-s", String(Math.max(0.3, Math.min((innerWidth - 8) / MAX_W, (innerHeight - 8) / MAX_H))));
  const circle = (svg: string, big = false) => { const d = document.createElement("div"); d.className = big ? "sm-ic big" : "sm-ic"; d.innerHTML = svg; return d; };

  /** ห่อ "แถวป้าย+ค่า" กับแถบเลื่อนที่ตามมาให้เป็นช่องเดียว · ปุ่มกล่องก็ห่อ (เส้นประใต้กล่องตามแบบ) — ทำครั้งเดียว ไม่กระทบ id/ตัวจัดการ (ย้ายโหนดเดิม) */
  function wrapCells() {
    for (const b of Array.from(B.querySelectorAll<HTMLElement>(".st-b"))) {
      for (const el of Array.from(b.children) as HTMLElement[]) {
        if (el.classList.contains("sm-cell")) continue;
        const next = el.nextElementSibling as HTMLElement | null;
        if (el.classList.contains("st-static") && next && next.matches("input.st-range")) {
          const c = document.createElement("div"); c.className = "sm-cell rng"; b.insertBefore(c, el); c.append(el, next);
        } else if (el.matches("button.st-btn") && ["tone-open", "set-ui-scale-reset", "set-chat-open", "set-switch-char"].includes(el.id)) {
          const c = document.createElement("div"); c.className = "sm-cell btn"; if (SPAN2.includes(el.id)) c.classList.add("s2"); b.insertBefore(c, el); c.appendChild(el);
        }
      }
    }
    for (const id of SPAN2) { const e = document.getElementById(id); const row = e?.closest(".st-row, #set-hud-edit, .sm-cell") ?? e; if (row && !row.classList.contains("sm-cell")) row.classList.add("s2"); }
  }
  /** หัวย่อย "แชท" / "เสียง" ในหมวดแชท & เสียง */
  function subHeads() {
    for (const [id, label, svg] of [["chat", "แชท", ICON.chat], ["sound", "เสียง", ICON.sound]] as const) {
      const s = sec(id); if (!s || s.querySelector(":scope > .sm-sub")) continue;
      const h = document.createElement("div"); h.className = "sm-sub"; h.append(circle(svg), Object.assign(document.createElement("span"), { textContent: label }), document.createElement("i"));
      const b = s.querySelector(".st-b"); s.insertBefore(h, b);
    }
  }
  function paintRanges() {
    if (!mob() || panel!.hidden) return;
    for (const r of Array.from(B.querySelectorAll<HTMLInputElement>("input.st-range"))) {
      const lo = Number(r.min || 0), hi = Number(r.max || 100), v = Number(r.value);
      r.style.setProperty("--p", `${hi > lo ? ((v - lo) / (hi - lo)) * 100 : 0}%`);
    }
  }
  function render() {
    const m = mob();
    panel!.classList.toggle("st-m", m);
    if (!m) return;
    fit(); wrapCells(); subHeads();
    const groups = GROUPS.filter((g) => g.secs.some((s) => sec(s)));
    if (!groups.some((g) => g.id === cur)) cur = groups[0]?.id ?? "quest";
    nav.replaceChildren();
    for (const g of groups) {
      const b = document.createElement("button"); b.type = "button"; b.className = `sm-tab${g.id === cur ? " on" : ""}`; b.setAttribute("role", "tab"); b.setAttribute("aria-selected", String(g.id === cur));
      b.append(circle(g.icon), Object.assign(document.createElement("span"), { textContent: g.label }));
      b.onclick = () => { cur = g.id; render(); };
      nav.appendChild(b);
    }
    const g = groups.find((x) => x.id === cur)!;
    head.replaceChildren(circle(g.icon, true), Object.assign(document.createElement("span"), { textContent: g.label }));
    if (nav.parentElement !== B) B.prepend(nav);
    if (head.parentElement !== B) B.insertBefore(head, nav.nextSibling);
    let row = 2;
    for (const s of Array.from(B.querySelectorAll<HTMLDetailsElement>(":scope > details.st-sec"))) {
      const on = g.secs.includes(s.dataset.sec ?? "") && !s.hidden;
      s.classList.toggle("sm-on", on); s.classList.remove("sm-r2", "sm-r3");
      if (on) { s.open = true; s.classList.add(row === 2 ? "sm-r2" : "sm-r3"); row++; }
    }
    paintRanges();
  }
  new MutationObserver((recs) => { if (recs.some((r) => Array.from(r.addedNodes).some((n) => n instanceof HTMLElement && n.matches?.("details.st-sec")))) render(); }).observe(B, { childList: true });
  new MutationObserver(() => { if (!panel.hidden) render(); }).observe(panel, { attributes: true, attributeFilter: ["hidden"] });
  mq?.addEventListener?.("change", render);
  addEventListener("resize", () => { if (mob()) fit(); });
  setInterval(paintRanges, 300);
  B.addEventListener("input", paintRanges);
  render();
}
