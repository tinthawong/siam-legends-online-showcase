// HUD มือถือแบบใหม่ (?hud2=1): ตามแบบ hud_closed.html / hud_menu_open.html (ออกแบบที่ 1600×720)
// หลักการ: ทุกขนาดในแบบเป็น "หน่วยแบบ" · 1 หน่วย = --u px = min(กว้าง/1600, สูง/720) · ตำแหน่งยึดมุมจอ (ซ้ายบน/ขวาบน/ขวาล่าง ...)
// ส่วนข้อมูล/พฤติกรรมใช้ของเดิมทั้งหมด: ปุ่มเมนูย้ายจากเมนูเหรียญเดิม (กดแล้วเรียกตรรกะเดิม) · ที่นี่จัดหน้าตา/ตำแหน่งเท่านั้น
import { groupMenuPanel } from "../menuGroups";
import type { Look } from "../../../../shared/appearance";
import type { PlayerStats } from "../../../../shared/protocol";
import { makePortrait } from "../hudCard";
import { mountHud2Chat, type Hud2ChatDeps } from "./hud2Chat";
import { CARD_EXP_PCT } from "../../../../shared/mallConfig";
import { buttonsFor, type ActionKind, type TrackerRow } from "../questTrackerModel";
import "./hud2.css";

const MIN_U = 0.38;   // เล็กกว่านี้ตัวหนังสือเล็กเกินอ่าน (จอเตี้ยมากเช่น Safari ที่มีแถบเบราว์เซอร์)
export interface Hud2Target { name: string; level: number | null; hp: number; maxHp: number }
export interface Hud2 { stats(s: PlayerStats): void; vip(until: number): void; target(t: Hud2Target | null): void; quests(rows: readonly TrackerRow[]): void; destroy(): void }
export interface Hud2Opts { name: string; look: Look; chat?: Hud2ChatDeps }

const CLS_TH: Record<string, string> = { muay: "นักมวย", gun: "นักปืน", mage: "นักบุญ", twinblade: "ดาบคู่" };
const fmt = (n: number) => Math.max(0, Math.round(n)).toLocaleString("en-US");
const el = (tag: string, cls: string, parent?: Element, text?: string): HTMLElement => { const e = document.createElement(tag); e.className = cls; if (text !== undefined) e.textContent = text; parent?.appendChild(e); return e; };

/** เมนูขวาบน: แถว 6 ปุ่ม (สกิล สเตตัส กระเป๋า อุปกรณ์ แผนที่ + เพิ่มเติม) · แผง "เพิ่มเติม" 3 คอลัมน์ ตามแบบ */
const MENU_ROW = ["spellbook", "emblem", "bag", "storage", "map"];
const MENU_MORE = ["notice", "announce", "mail", "gacha", "cardgacha", "party", "elephant", "friends", "referral", "chest", "mall", "market", "topup", "dungeon", "duel", "pet", "bot", "discord", "gear"];

export function mountHud2(opts: Hud2Opts): Hud2 {
  const body = document.body, root = document.documentElement;
  body.classList.add("hud2", "hudbar");   // hudbar: coinMenu.layout ไม่ซ่อนปุ่มตัวที่ 6+ (แผงของเราเป็นตัวจัด)
  const setU = () => {
    const u = Math.max(MIN_U, Math.min(innerWidth / 1600, innerHeight / 720));
    root.style.setProperty("--us", String(Math.round(u * 1000) / 1000));
    root.style.setProperty("--u", `${Math.round(u * 1000) / 1000}px`);
  };
  setU();
  window.addEventListener("resize", setU);

  // ---- เมนูขวาบน (ย้ายปุ่มจาก #coin-menu เดิม) ----
  const nav = document.getElementById("coin-menu");
  const grid = nav?.querySelector<HTMLElement>(".cm-grid") ?? null;
  const bar = nav?.querySelector<HTMLElement>(".cm-bar") ?? null;
  let open = false, more: HTMLButtonElement | null = null, moreBadge: HTMLElement | null = null, panel: HTMLElement | null = null;
  const byId = new Map<string, HTMLElement>();
  const collect = () => { nav?.querySelectorAll<HTMLElement>(".cm-btn[data-cm]").forEach((b) => { if (b.dataset.cm !== "more") byId.set(b.dataset.cm!, b); }); };
  const paintMoreBadge = () => {
    if (!moreBadge || !panel) return;
    let n = 0, dot = false;
    for (const c of Array.from(panel.children)) {
      const b = (c as HTMLElement).querySelector<HTMLElement>(".cm-badge");
      if (!b || b.hidden) continue;
      const v = Number((b.textContent ?? "").replace(/[^0-9]/g, ""));
      if (Number.isFinite(v) && v > 0) n += v; else dot = true;
    }
    const text = n > 0 ? String(n) : dot ? "" : null;
    const hide = text === null || open;
    moreBadge.hidden = hide; moreBadge.classList.toggle("dot", !hide && text === "");
    if (!hide) moreBadge.textContent = text ?? "";
  };
  const setOpen = (v: boolean) => {
    open = v; if (!panel || !more || !nav) return;
    panel.hidden = !open; nav.classList.toggle("cm-open", open); more.classList.toggle("on", open); more.setAttribute("aria-expanded", String(open));
    paintMoreBadge();
  };
  const build = () => {
    if (!nav || !grid) return;
    collect();
    if (!more) {
      more = document.createElement("button"); more.type = "button"; more.className = "cm-btn cm-more"; more.dataset.cm = "more";
      more.setAttribute("aria-label", "เพิ่มเติม"); more.setAttribute("aria-haspopup", "true"); more.setAttribute("aria-expanded", "false"); more.setAttribute("aria-controls", "cm-panel");
      const base = document.createElement("span"); base.className = "cm-base";
      const dots = document.createElement("span"); dots.className = "cm-dots"; dots.setAttribute("aria-hidden", "true");
      const label = document.createElement("span"); label.className = "cm-label"; label.textContent = "เพิ่มเติม";
      moreBadge = document.createElement("span"); moreBadge.className = "cm-badge"; moreBadge.hidden = true;
      more.append(base, dots, label, moreBadge);
      more.onclick = () => setOpen(!open);
      panel = document.createElement("div"); panel.id = "cm-panel"; panel.className = "cm-panel"; panel.setAttribute("role", "group"); panel.setAttribute("aria-label", "เมนูเพิ่มเติม"); panel.hidden = true;
      panel.addEventListener("click", (e) => { if ((e.target as Element).closest(".cm-btn")) setTimeout(() => setOpen(false), 0); });
      nav.appendChild(panel);
    }
    const rowNodes = MENU_ROW.map((id) => byId.get(id)).filter((e): e is HTMLElement => !!e);
    rowNodes.push(more);
    rowNodes.forEach((n, i) => { if (grid.children[i] !== n) grid.insertBefore(n, grid.children[i] ?? null); });
    for (const id of MENU_MORE) {
      const el = id === "gear" ? bar?.querySelector<HTMLElement>(".cm-gear") : byId.get(id);
      if (el && el.parentElement !== panel) panel!.appendChild(el);
    }
    groupMenuPanel(panel!);   // จัดเป็นหมวดมีหัวข้อ (ui/menuGroups.ts)
    paintMoreBadge();
  };
  build();
  // ปุ่มปลดล็อก (hidden ของ .cm-btn เปลี่ยน) → จัดแถว/แผงใหม่ · ไม่ฟังการเปลี่ยนของ panel/badge (กันวนลูป: จัดแถวเองทำให้เกิดการเปลี่ยนซ้ำ)
  const mo = nav ? new MutationObserver((recs) => { if (recs.some((r) => (r.target as HTMLElement).classList?.contains("cm-btn") && (r.target as HTMLElement).dataset.cm !== "more")) { paintMoreBadge(); build(); } }) : null;
  mo?.observe(nav!, { attributes: true, attributeFilter: ["hidden"], subtree: true });
  const onDown = (e: PointerEvent) => { if (open && panel && more && !panel.contains(e.target as Node) && !more.contains(e.target as Node)) setOpen(false); };
  document.addEventListener("pointerdown", onDown, true);
  const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" && open) { setOpen(false); e.stopImmediatePropagation(); e.preventDefault(); } };
  window.addEventListener("keydown", onKey, true);

  // ---- การ์ดตัวละคร (ซ้ายบน) + แถบ EXP ล่างจอ: สร้างใหม่ตามแบบ · ข้อมูลจาก stats() ----
  document.getElementById("h2-card")?.remove(); document.getElementById("h2-exp")?.remove(); document.getElementById("h2-exp-t")?.remove();
  const card = el("div", "", document.body); card.id = "h2-card"; card.setAttribute("role", "group"); card.setAttribute("aria-label", "ข้อมูลตัวละคร");
  const por = el("div", "h2-por", card); el("div", "h2-ring", card);
  const row = el("div", "h2-row", card), nameEl = el("span", "h2-name", row, opts.name), vipEl = el("span", "h2-vip", row, `EXP +${CARD_EXP_PCT}%`), lvEl = el("span", "h2-lv", row, "Lv.1");
  vipEl.hidden = true;
  let vipTimer = 0;
  const mkBar = (kind: string) => { const b = el("div", `h2-bar ${kind}`, card); b.setAttribute("role", "progressbar"); const fill = el("i", "", b); const txt = el("span", "", b); return { b, fill, txt }; };
  const hp = mkBar("hp"), sp = mkBar("sp");
  makePortrait(opts.look).then((c) => { por.replaceChildren(c); }).catch(() => { /* คงพื้นเรียบ */ });
  const expBar = el("div", "", document.body); expBar.id = "h2-exp"; const expFill = el("i", "", expBar);
  const expTxt = el("div", "", document.body); expTxt.id = "h2-exp-t"; expTxt.textContent = "EXP 0%";
  const pctOf = (c: number, m: number) => (m > 0 ? Math.max(0, Math.min(100, (c / m) * 100)) : 0);

  // ---- แถบเป้าหมาย (กลางบน): ชื่อ + เลเวล + % เลือด ----
  document.getElementById("h2-target")?.remove();
  const tb = el("div", "", document.body); tb.id = "h2-target"; tb.hidden = true;
  const tTop = el("div", "h2-t-top", tb), tName = el("span", "", tTop), tPct = el("span", "h2-t-pct", tTop);
  const tFill = el("i", "", el("div", "h2-t-bar", tb));

  // ---- กล่องเควส (ซ้าย ใต้การ์ด): แถวชุดเดียวกับกล่องเควสเดิม (questAuto ส่งมาทางเหตุการณ์ qt-rows) ปุ่ม → qt-action ----
  document.getElementById("h2-quest")?.remove();
  const qp = el("div", "", document.body); qp.id = "h2-quest"; qp.hidden = true;
  const act = (id: string, action: ActionKind) => window.dispatchEvent(new CustomEvent("qt-action", { detail: { id, action } }));
  const renderQuests = (rows: readonly TrackerRow[]) => {
    qp.replaceChildren(); qp.hidden = rows.length === 0;
    if (!rows.length) return;
    el("div", "h2-q-title", qp, "เควสต์");
    rows.slice(0, 3).forEach((r, i) => {
      if (i > 0) el("div", "h2-q-div", qp);
      const specs = buttonsFor(r), main = specs[0];
      const line = el("div", `h2-q-row ${r.state}`, qp);
      el("span", "h2-q-name", line, r.state === "ready" ? `${r.name} ✓` : r.name);
      if (r.state === "ready" || r.state === "offer") {
        if (main) { const b = el("button", `h2-q-btn${r.state === "ready" ? " pulse" : ""}`, line, main.label) as HTMLButtonElement; b.type = "button"; b.disabled = main.disabled; b.onclick = () => act(r.id, main.action); }
      } else {
        el("span", "h2-q-cnt", line, r.talk ? "คุย" : `${r.cur}/${r.total}`);
        if (main && !main.disabled) { line.classList.add("tap"); line.onclick = () => act(r.id, main.action); }   // แตะแถว = ปุ่มหลักของเควส (นำไป/ไป/หยุดบอท)
        if (!r.talk) { const bar = el("div", "h2-q-bar", qp); const f = el("i", "", bar); f.style.width = `${Math.max(0, Math.min(100, Math.round((r.cur / Math.max(1, r.total)) * 100)))}%`; }
      }
    });
  };
  const onRows = (e: Event) => { renderQuests((e as CustomEvent<TrackerRow[]>).detail ?? []); };
  window.addEventListener("qt-rows", onRows);
  const chatUi = opts.chat ? mountHud2Chat(opts.chat) : null;

  const api_vip = (until: number) => { clearTimeout(vipTimer); const left = until - Date.now(); vipEl.hidden = !(left > 0); if (left > 0) vipTimer = window.setTimeout(() => api_vip(until), Math.min(left + 500, 2_000_000_000)); };
  return {
    target(t: Hud2Target | null) {
      if (!t || t.maxHp <= 0) { tb.hidden = true; return; }
      tb.hidden = false;
      const p = Math.max(0, Math.min(100, Math.round((t.hp / t.maxHp) * 100)));
      tName.textContent = t.level ? `${t.name} Lv.${t.level}` : t.name; tPct.textContent = `${p}%`; tFill.style.width = `${p}%`;
    },
    quests: renderQuests,
    /** บัตร VIP (EXP +20%): until = เวลาหมดอายุ (ms) · เลย/0 = ซ่อนป้าย */
    vip(until: number) {
      clearTimeout(vipTimer);
      const left = until - Date.now();
      vipEl.hidden = !(left > 0);
      if (left > 0) vipTimer = window.setTimeout(() => api_vip(until), Math.min(left + 500, 2_000_000_000));
    },
    stats(s: PlayerStats) {
      const cls = s.cls ? CLS_TH[s.cls] : "";
      lvEl.textContent = `Lv.${s.level}${cls ? ` · ${cls}` : ""}`;
      hp.fill.style.width = `${pctOf(s.hp, s.maxHp)}%`; hp.txt.textContent = `${fmt(s.hp)} / ${fmt(s.maxHp)}`; hp.b.classList.toggle("low", s.maxHp > 0 && s.hp / s.maxHp < 0.25);
      sp.fill.style.width = `${pctOf(s.sp, s.maxSp)}%`; sp.txt.textContent = `${fmt(s.sp)} / ${fmt(s.maxSp)}`;
      const xp = s.level >= 250 ? 100 : pctOf(s.exp, s.expNext);
      expFill.style.width = `${xp}%`; expTxt.textContent = s.level >= 250 ? "EXP MAX" : `EXP ${xp.toFixed(1)}%`;
      nameEl.title = opts.name;
    },
    destroy() {
      card.remove(); expBar.remove(); expTxt.remove(); tb.remove(); qp.remove(); chatUi?.destroy(); window.removeEventListener("qt-rows", onRows);
      window.removeEventListener("resize", setU); document.removeEventListener("pointerdown", onDown, true); window.removeEventListener("keydown", onKey, true); mo?.disconnect();
      body.classList.remove("hud2", "hudbar"); root.style.removeProperty("--u"); root.style.removeProperty("--us");
    },
  };
}
