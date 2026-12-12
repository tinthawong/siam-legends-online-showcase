// หน้าต่าง "บัฟที่กำลังมีผล" (ผู้ใช้สั่ง 2026-11-04): กดที่ป้ายบัฟข้างการ์ดตัวละคร → รวมทุกอย่างที่มีผลกับตัวเองไว้ที่เดียว พร้อมค่าและเวลาเหลือ
// แสดงผลอย่างเดียว (server ตัดสินทุกอย่าง) · โมเดลอยู่ buffPanelModel.ts · ความสูงพอดีจอเกมด้วย fitWindow (ไม่ใช้ 100vh)
import { buildBuffRows, type BuffRow } from "./buffPanelModel";
import type { Chip } from "./statusUiModel";
import type { PerkWire } from "../../../shared/perkModel";
import { boostSnapshot } from "./expEvent";
import { fitWindow } from "./fitWindow";
import { statusIconUrl } from "./statusIcons";
import { skillIconFile } from "./skillIcons";
import { getCurrentChannel } from "../channel";
import { isPkChannel, PK_DROP_MULT, PK_EXP_MULT } from "../../../shared/channelConfig";
import { CARD_DROP_PCT, CARD_EXP_PCT, CARD_MONEY_PCT, DROP_TICKET_MULT, EXP_TICKET_PCT } from "../../../shared/mallConfig";

const CSS = `
#buff-panel { position: fixed; z-index: 45; width: min(360px, calc(100vw - 16px)); display: flex; flex-direction: column; border-radius: 12px; overflow: hidden;
  background: rgba(30, 14, 6, 0.95); border: 1px solid #b8893a; box-shadow: 0 6px 22px rgba(0, 0, 0, 0.6); color: #fff4d8;
  font-family: var(--font-ui, Sarabun, system-ui, sans-serif); line-height: 1.3; user-select: none; -webkit-user-select: none; }
#buff-panel[hidden] { display: none; }
#buff-panel .bp-hd { display: flex; align-items: center; gap: 8px; padding: 8px 8px 8px 12px; background: linear-gradient(#5a2a10, #3a1a08); border-bottom: 1px solid #b8893a; flex: none; }
#buff-panel .bp-hd h2 { margin: 0; flex: 1; font-size: 15px; font-weight: 700; color: #ffd35a; }
#buff-panel .bp-x { width: 32px; height: 32px; border: 1px solid #b8893a; border-radius: 8px; background: #2a140a; color: #ffe9a8; font-size: 18px; line-height: 1; cursor: pointer; }
#buff-panel .bp-list { overflow-y: auto; overscroll-behavior: contain; padding: 4px 0; flex: 1 1 auto; min-height: 0; }
#buff-panel .bp-row { display: grid; grid-template-columns: 28px 1fr auto; gap: 2px 8px; align-items: center; padding: 6px 12px; border-bottom: 1px solid rgba(184, 137, 58, 0.18); }
#buff-panel .bp-row:last-child { border-bottom: 0; }
#buff-panel .bp-ic { grid-row: span 2; width: 28px; height: 28px; border-radius: 50%; background: #2a140a; border: 2px solid var(--bp-c, #6fd88a); display: flex; align-items: center; justify-content: center; font-size: 12px; font-weight: 700; color: var(--bp-c, #6fd88a); overflow: hidden; box-sizing: border-box; }
#buff-panel .bp-ic img { width: 100%; height: 100%; border-radius: 50%; }
#buff-panel .bp-nm { font-size: 14px; font-weight: 700; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
#buff-panel .bp-tm { font-size: 13px; font-weight: 700; color: #ffd35a; font-variant-numeric: tabular-nums; text-align: right; white-space: nowrap; }
#buff-panel .bp-val { font-size: 13px; color: #c9f5d2; min-width: 0; }
#buff-panel .bp-sub { font-size: 12px; color: #d8c49a; text-align: right; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 11em; }
#buff-panel .bp-row.g-debuff { --bp-c: #ff8a7a; } #buff-panel .bp-row.g-debuff .bp-val { color: #ffd2c8; }
#buff-panel .bp-row.g-card, #buff-panel .bp-row.g-event { --bp-c: #a0ff3c; }
#buff-panel .bp-row.g-vip, #buff-panel .bp-row.g-guild, #buff-panel .bp-row.g-wing { --bp-c: #ffd35a; }
#buff-panel .bp-row.g-pk { --bp-c: #ff6a5a; }
#buff-panel .bp-empty { padding: 18px 12px; text-align: center; color: #d8c49a; font-size: 14px; }
`;
const GLYPH: Record<string, string> = { card: "บ", vip: "V", event: "ก", pk: "PK", guild: "กิ", wing: "ปี", skill: "บั", debuff: "ดี" };

export interface BuffPanelDeps { skills: () => Chip[]; perks: () => readonly PerkWire[]; buffIcon: (k: string) => string | null | undefined; anchor: () => HTMLElement | null }
export interface BuffPanel { open(): void; close(): void; toggle(): void; isOpen(): boolean; destroy(): void }

export function createBuffPanel(d: BuffPanelDeps): BuffPanel {
  if (!document.getElementById("buff-panel-css")) { const st = document.createElement("style"); st.id = "buff-panel-css"; st.textContent = CSS; document.head.appendChild(st); }
  const root = document.createElement("div");
  root.id = "buff-panel"; root.hidden = true; root.setAttribute("role", "dialog"); root.setAttribute("aria-label", "บัฟที่กำลังมีผล");
  root.innerHTML = `<div class="bp-hd"><h2>บัฟที่กำลังมีผล</h2><button type="button" class="bp-x" aria-label="ปิด">×</button></div><div class="bp-list"></div>`;
  document.body.appendChild(root);
  const list = root.querySelector<HTMLElement>(".bp-list")!;
  root.querySelector<HTMLButtonElement>(".bp-x")!.addEventListener("click", () => close());
  for (const ev of ["pointerdown", "mousedown", "touchstart", "wheel"] as const) root.addEventListener(ev, (e) => e.stopPropagation(), { passive: true });   // ไม่ให้ฉากเกมรับคลิก/ลาก/ซูม
  let timer = 0, unfit: (() => void) | null = null, sig = "";
  const times = new Map<string, HTMLElement>();

  const iconOf = (r: BuffRow): string | null => {
    if (!r.skillKey) return null;
    const st = statusIconUrl(r.skillKey);
    if (st) return st;
    if (r.group === "debuff") return null;
    const id = r.ic ?? d.buffIcon(r.skillKey);
    return id ? skillIconFile(id, 48) : null;
  };
  const render = () => {
    const b = boostSnapshot();
    const rows = buildBuffRows({
      now: Date.now(), skew: b.skew, skills: d.skills(), perks: d.perks(), expEvent: b.expEvent, dropEvent: b.dropEvent,
      expTicketUntil: b.expTicketUntil, dropTicketUntil: b.dropTicketUntil, vipUntil: b.vipUntil, pk: isPkChannel(getCurrentChannel()),
      pct: { expTicket: EXP_TICKET_PCT, dropTicketMult: DROP_TICKET_MULT, vipExp: CARD_EXP_PCT, vipDrop: CARD_DROP_PCT, vipMoney: CARD_MONEY_PCT, pkExp: PK_EXP_MULT, pkDrop: PK_DROP_MULT },
    });
    const k = rows.map((r) => `${r.key}|${r.name}|${r.value}|${r.sub ?? ""}|${r.ic ?? ""}`).join(",");
    if (k !== sig) {   // รายการเปลี่ยน = สร้างใหม่ · ไม่เปลี่ยน = อัปเดตแค่เวลา
      sig = k; list.textContent = ""; times.clear();
      if (!rows.length) { const e = document.createElement("div"); e.className = "bp-empty"; e.textContent = "ไม่มีบัฟที่กำลังมีผล"; list.appendChild(e); }
      for (const r of rows) {
        const row = document.createElement("div"); row.className = `bp-row g-${r.group}`; row.dataset.key = r.key;
        const ic = document.createElement("span"); ic.className = "bp-ic";
        const url = iconOf(r);
        if (url) { const im = document.createElement("img"); im.src = url; im.alt = ""; im.draggable = false; ic.appendChild(im); } else ic.textContent = GLYPH[r.group] ?? "";
        const nm = document.createElement("span"); nm.className = "bp-nm"; nm.textContent = r.name;
        const tm = document.createElement("span"); tm.className = "bp-tm";
        const val = document.createElement("span"); val.className = "bp-val"; val.textContent = r.value || (r.group === "debuff" ? "ดีบัฟ" : "");
        const sub = document.createElement("span"); sub.className = "bp-sub"; sub.textContent = r.sub ?? ""; if (r.sub) sub.title = r.sub;
        row.append(ic, nm, tm, val, sub); list.appendChild(row); times.set(r.key, tm);
      }
    }
    for (const r of rows) { const t = times.get(r.key); if (t && t.textContent !== r.time) t.textContent = r.time; }
  };
  const place = () => {
    const a = d.anchor()?.getBoundingClientRect(), w = root.offsetWidth || 340;
    let left = a && a.width > 0 ? a.left : (innerWidth - w) / 2, top = a && a.height > 0 ? a.bottom + 6 : 60;
    left = Math.max(8, Math.min(innerWidth - w - 8, left));
    const avail = innerHeight - top - 8;
    if (avail < 200) top = Math.max(8, Math.round(innerHeight * 0.08));   // ใต้ป้ายไม่มีที่ (จอเตี้ย) = ขึ้นไปด้านบน
    root.style.left = `${Math.round(left)}px`; root.style.top = `${Math.round(top)}px`;
  };
  const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" && !root.hidden) { e.stopImmediatePropagation(); e.preventDefault(); close(); } };
  const onDown = (e: PointerEvent) => { if (!root.hidden && !root.contains(e.target as Node) && !(d.anchor()?.contains(e.target as Node))) close(); };
  const onResize = () => { if (!root.hidden) place(); };

  function open() {
    if (!root.hidden) return;
    root.hidden = false; sig = "";
    render(); place();
    unfit = fitWindow(root, { margin: () => (parseFloat(root.style.top) || 0) + 8 });
    document.addEventListener("keydown", onKey, true);
    document.addEventListener("pointerdown", onDown, true);
    addEventListener("resize", onResize);
    timer = window.setInterval(render, 1000);
  }
  function close() {
    if (root.hidden) return;
    root.hidden = true;
    clearInterval(timer); timer = 0; unfit?.(); unfit = null;
    document.removeEventListener("keydown", onKey, true);
    document.removeEventListener("pointerdown", onDown, true);
    removeEventListener("resize", onResize);
  }
  return {
    open, close, toggle: () => (root.hidden ? open() : close()), isOpen: () => !root.hidden,
    destroy() { close(); root.remove(); },
  };
}
