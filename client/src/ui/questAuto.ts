// การ์ดเควสเด้ง + แผงติดตามเควส (ระบบเควสเด้งเอง) — DOM ล้วน ใช้ฟอนต์/ตัวแปรจาก fonts/typography.css (--font-ui)
// ตรรกะคิว/ปุ่ม/ข้อความผิดพลาดอยู่ questAutoState.ts (ไม่มี DOM · มีเทสต์) · server ตัดสินทุกอย่าง ที่นี่ส่งแค่ quest_accept / quest_claim
// สวิตช์ "การ์ดเควสเด้ง" ปิด = ไม่มีการ์ด/แผงติดตามใหม่ กลับไปใช้ป้ายนำทางเดิม (#quest-guide) และตัวย่อเควสเดิม
import { ITEMS, slotIcon } from "../../../shared/items";
import { MOBS } from "../../../shared/game";
import { NPCS, QUESTS, canAccept, questExpReward, type QuestDef, type QuestLog } from "../../../shared/quests";
import { getMap } from "../../../shared/map";
import type { ClientMsg, InvItem, ServerMsg } from "../../../shared/protocol";
import { ERROR_TEXT, QA, QA_DEFAULTS, QaState, effectiveQaPrefs, type QaPrefs } from "./questAutoState";
import { bottomLimit, chooseSlot, type Rect, type SlotEnv } from "./questTrackSlot";
import { questUiEnabled, type ActionKind, type TrackerRow } from "./questTrackerModel";
import { QT_BADGE_EVENT, QT_VISIBLE_EVENT, isTrackerHidden } from "./questTrackerVisible";
import { DEFAULT_CHROME, anchorMinH, collapseOnOutsideTap, expandedWidth, isFloating, readOpen, rowsMax, trackerMode, widthFor, writeOpen, type OpenStore } from "./questTrackerLayout";
import type { TrackerView } from "./questTrackerView";   // เฉพาะชนิด (ไม่โหลด CSS/ภาพของกล่องใหม่ถ้าไม่เปิดแฟล็ก)

export interface QaDeps {
  send(m: ClientMsg): void;
  /** ตัวทับชั่วคราว (ผู้ชำนาญ MMORPG): true = ปิดทุกอย่างของเควสเด้งเอง (การ์ด/เสนอ/สำเร็จ/รับรางวัลอัตโนมัติ/บอทนำเควส/กล่องติดตาม) · ค่าที่ผู้เล่นตั้งไว้ไม่ถูกแก้ ไม่ถูกบันทึกทับ */
  suppress?(): boolean;
  log(): QuestLog;
  inv(item: string): number;
  mapId(): string;
  /** เลเวลตัวละคร (ใช้แนะนำเควสต่อไปหลังส่งเควส) */
  level?(): number;
  /** กำลังตี/ถูกตี/auto อยู่ไหม (การ์ดไม่เด้งจนสงบ 3 วินาที) */
  fighting(): boolean;
  /** ปุ่ม "ไป": ใช้ระบบเดินอัตโนมัติเดิม (setGuideFocus + goToGuide) */
  go(questId: string): void;
  /** ปุ่ม "ไปทางออก" (เควสอยู่คนละแมพ): เดินไปใกล้ทางออกที่ไปแมพนั้น ไม่วาร์ปเอง · คืน false ถ้าไม่มีทางออกตรง */
  goExit(mapId: string): boolean;
  openDrawer(): void;
  /** บอทนำทำเควส (ui/questBot.ts): เริ่ม/หยุด/เควสที่กำลังทำ */
  startBot(questId: string): void;
  stopBot(): void;
  botActive(): string | null;
  /** ใช้เวลาจริงของเกม/ทดสอบ (ค่าเริ่มต้น performance.now) */
  now?(): number;
}

const PREF_KEY = "questAutoPrefs";
export function loadQaPrefs(): QaPrefs {
  try {
    const p = JSON.parse(localStorage.getItem(PREF_KEY) ?? "null");
    if (p && typeof p === "object") return { card: p.card !== false, offer: p.offer !== false, done: p.done !== false, auto: p.auto === true, bot: p.bot !== false };
  } catch { /* ใช้ค่าเริ่มต้น */ }
  return { ...QA_DEFAULTS };
}
const savePrefs = (p: QaPrefs) => { try { localStorage.setItem(PREF_KEY, JSON.stringify(p)); } catch { /* ไม่มีที่เก็บ = ใช้แค่รอบนี้ */ } };
const TRACK_KEY = "questTrackOpen";
const loadOpen = () => { try { return localStorage.getItem(TRACK_KEY) !== "0"; } catch { return true; } };

/** เควสที่ server เสนอ/รับให้เอง (รับระยะไกลได้) — นอกนั้นต้องเดินไปคุย NPC รับเอง */
const remote = (q: QuestDef | undefined) => !!q && !!q.autoOffer && !q.needNpc;
const fmt = (n: number) => n.toLocaleString("th-TH");
const reduced = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = "", parent?: HTMLElement, text?: string) => {
  const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; parent?.appendChild(e); return e;
};

/** เป้าหมายเควสเป็นข้อความสั้น เช่น "กำจัดหนูนาตัวโต 10 ตัว" */
export function objectiveText(q: QuestDef): string {
  if (q.type === "kill") return `กำจัด${MOBS[q.target]?.name ?? q.target} ${q.count} ตัว`;
  if (q.type === "collect") return `เก็บ${ITEMS[q.target]?.name ?? q.target} ${q.count} ชิ้น`;
  return `คุยกับ${NPCS[q.target]?.name ?? "NPC"}`;
}
/** แมพที่ทำเควสนี้ได้ (ไม่ระบุ = ทุกแมพ/ไม่รู้) */
export const questMap = (q: QuestDef): string | null => q.offerWhen?.map ?? NPCS[q.npc]?.map ?? null;

const CSS = `
:root { --qa-top: calc(66px + env(safe-area-inset-top)); }
#qa-card, #qa-track { font-family: var(--font-ui); color: #f1e4c8; -webkit-tap-highlight-color: transparent; }
#qa-card[hidden], #qa-track[hidden] { display: none; }
body.qa-card-on #quest-guide { display: none !important; }       /* การ์ดแสดงอยู่ = ซ่อนป้ายนำทางเดิมไม่ให้ซ้อน */
body.qa-on .qm { display: none !important; }                      /* แผงติดตามใหม่แทนตัวย่อเควสเดิม (ปิดสวิตช์ = กลับมา) */
#qa-card { position: fixed; left: 0; right: 0; margin-inline: auto; top: var(--qa-top); z-index: var(--z-popup, 10); width: min(calc(100vw - 24px), 380px); box-sizing: border-box;
  display: grid; grid-template-columns: auto 1fr; gap: 6px 10px; padding: 10px 12px 10px 10px; border-radius: 14px;
  background: linear-gradient(180deg, #2d2117 0%, #18110c 100%); border: 1.5px solid #b88a34;
  box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.7), 0 6px 16px rgba(0, 0, 0, 0.6), inset 0 1px 0 rgba(255, 235, 190, 0.14), inset 0 0 18px rgba(var(--qa-glow, 233, 199, 106), 0.12);
  animation: qa-in 0.2s ease-out; }
body.coin-menu #qa-card { top: calc(var(--top-pad, 10px) + var(--hs-w, 260px) * 187 / 653 + 126px + 66px + env(safe-area-inset-top)); }
@media (max-width: 560px) { #qa-card { top: calc(var(--top-pad, 10px) + var(--hs-w, 260px) * 187 / 653 + var(--mb, 0px) + 68px + env(safe-area-inset-top)); } }
#qa-card[data-kind="complete"], #qa-card[data-kind="result"] { --qa-accent: #9fdc92; --qa-glow: 143, 209, 138; border-color: #6fae66; }
#qa-card[data-kind="offer"] { --qa-accent: #e9c76a; --qa-glow: 233, 199, 106; }
#qa-card[data-kind="error"] { --qa-accent: #ff9a8a; --qa-glow: 255, 140, 120; border-color: #b4574b; }
.qa-ic { grid-row: 1 / span 2; align-self: start; width: 40px; height: 40px; border-radius: 50%; display: grid; place-items: center; font-weight: 700; font-size: 22px;
  color: #2a1a06; background: radial-gradient(circle at 35% 30%, #fff1b8, var(--qa-accent, #e9c76a) 55%, #8a6420); box-shadow: 0 0 0 2px rgba(0, 0, 0, 0.55); }
.qa-body { min-width: 0; }
.qa-kick { font-size: 12px; font-weight: 700; line-height: 1.3; color: var(--qa-accent, #e9c76a); letter-spacing: 0.02em; }
.qa-title { font-size: 15px; font-weight: 700; line-height: 1.35; color: #fff4d6; overflow-wrap: anywhere; }
.qa-desc { font-size: 13px; line-height: 1.4; color: #d6c8a6; overflow-wrap: anywhere; }
.qa-chips { display: flex; flex-wrap: wrap; gap: 4px 6px; margin-top: 4px; }
.qa-chip { display: inline-flex; align-items: center; gap: 4px; padding: 1px 8px 1px 5px; min-height: 22px; border-radius: 999px; font-size: 12px; font-weight: 700; line-height: 1.3; color: #ffe39a; background: rgba(0, 0, 0, 0.38); box-shadow: inset 0 0 0 1px rgba(233, 199, 106, 0.35); }
.qa-chip img { width: 20px; height: 20px; image-rendering: auto; }
.qa-got { font-size: 12px; font-weight: 700; line-height: 1.35; color: #9fdc92; margin-bottom: 2px; overflow-wrap: anywhere; }
.qa-msg { margin-top: 4px; font-size: 12px; line-height: 1.4; color: #ffb0a2; min-height: 0; }
.qa-msg:empty { display: none; }
.qa-btns { grid-column: 1 / -1; display: flex; flex-wrap: wrap; gap: 6px; }
.qa-btn { position: relative; flex: 1 1 auto; min-height: 44px; padding: 0 14px; border-radius: 10px; border: 0; font: inherit; font-size: 14px; font-weight: 700; cursor: pointer; color: #f1e4c8; background: rgba(0, 0, 0, 0.45); box-shadow: inset 0 0 0 1.5px #8a6a2c; }
.qa-btn.main { flex: 2 1 auto; color: #2a1206; background: linear-gradient(180deg, #ffe08a, #f2c14e); box-shadow: inset 0 -3px 0 #a86b12, 0 2px 0 #12070a; font-size: 15px; }
#qa-card[data-kind="complete"] .qa-btn.main { background: linear-gradient(180deg, #c8f2b9, #7fcb6e); box-shadow: inset 0 -3px 0 #3d7a35, 0 2px 0 #0d1a0b; }
.qa-btn:disabled { opacity: 0.55; cursor: default; filter: saturate(0.6); }
.qa-btn:focus-visible { outline: 3px solid #fff; outline-offset: 2px; }
.qa-more { grid-column: 1 / -1; font-size: 12px; line-height: 1.3; color: #d6c8a6; text-align: center; }
.qa-more[hidden] { display: none; }
@keyframes qa-in { from { opacity: 0; transform: translateY(-8px); } }
@media (max-height: 450px) {
  /* จอเตี้ย (มือถือแนวนอน): การ์ดแถวเดียว ปุ่มเป็นตาราง 2 คอลัมน์ ชิดบนเพื่อไม่บังตัวละครกลางจอ */
  #qa-card, body.coin-menu #qa-card { top: calc(40px + env(safe-area-inset-top)); width: min(calc(100vw - 24px), 560px); grid-template-columns: auto 1fr auto; padding: 6px 10px 6px 8px; align-items: center; }
  .qa-ic { grid-column: 1; grid-row: 1 / span 2; width: 34px; height: 34px; font-size: 18px; } .qa-body { grid-column: 2; grid-row: 1; }
  .qa-btns { grid-column: auto; display: grid; grid-template-columns: 1fr 1fr; min-width: 200px; }
  .qa-btns[data-n="3"] .qa-btn.main { grid-column: 1 / -1; }
  .qa-kick { display: inline-block; margin-right: 6px; } .qa-title { display: inline; }
  .qa-btn { min-height: 44px; }
  .qa-btns { grid-column: 3; grid-row: 1 / span 2; }
  .qa-more { grid-column: 2; grid-row: 2; text-align: left; }
}
/* ---- แผงติดตาม ---- */
#qa-track { position: fixed; z-index: 5; width: min(60vw, 250px); box-sizing: border-box; border-radius: 12px; background: linear-gradient(180deg, rgba(45, 33, 23, 0.94), rgba(24, 17, 12, 0.94));
  border: 1.5px solid #8a6a2c; box-shadow: 0 3px 10px rgba(0, 0, 0, 0.55); }
.qa-th { position: relative; display: flex; align-items: center; gap: 6px; width: 100%; min-height: 44px; padding: 0 10px; border: 0; background: none; font: inherit; font-size: 14px; font-weight: 700; color: #f1e4c8; cursor: pointer; text-align: left; }
.qa-th svg { width: 12px; height: 12px; margin-left: auto; transition: transform 0.15s; }
.qa-th[aria-expanded="true"] svg { transform: rotate(90deg); }
.qa-badge { min-width: 20px; height: 20px; padding: 0 5px; box-sizing: border-box; border-radius: 10px; background: #d93a3a; color: #fff; font-size: 12px; font-weight: 700; line-height: 20px; text-align: center; box-shadow: 0 0 0 1.5px #2a1206; }
.qa-badge[hidden] { display: none; }
.qa-rows { display: flex; flex-direction: column; gap: 6px; padding: 0 8px 8px; max-height: min(44vh, 320px, var(--qa-rows-max, 320px)); overflow-y: auto; scrollbar-width: thin; }
.qa-rows[hidden] { display: none; }
.qa-row { padding: 6px 8px; border-radius: 8px; background: rgba(0, 0, 0, 0.35); box-shadow: inset 0 0 0 1px rgba(233, 199, 106, 0.22); }
.qa-row[data-state="ready"] { box-shadow: inset 0 0 0 1.5px #7fcb6e, 0 0 10px rgba(127, 203, 110, 0.45); animation: qa-glow 1.6s ease-in-out infinite; }
.qa-row[data-state="offer"] { box-shadow: inset 0 0 0 1.5px #e9c76a; }
.qa-rn { font-size: 13px; font-weight: 700; line-height: 1.35; color: #fff4d6; overflow-wrap: anywhere; }
.qa-ro { display: flex; justify-content: space-between; gap: 8px; font-size: 12px; line-height: 1.4; color: #d6c8a6; }
.qa-ro span:first-child { min-width: 0; overflow-wrap: anywhere; }
.qa-bar { height: 6px; margin: 3px 0 5px; border-radius: 3px; background: #120d08; box-shadow: inset 0 0 0 1px rgba(0, 0, 0, 0.7); overflow: hidden; }
.qa-bar i { display: block; height: 100%; background: linear-gradient(180deg, #ffe39a, #e9b949 55%, #b9831f); }
.qa-row[data-state="ready"] .qa-bar i { background: linear-gradient(180deg, #c8f2b9, #7fcb6e); }
.qa-rb { display: flex; gap: 6px; }
.qa-rb .qa-btn { min-height: 44px; font-size: 13px; padding: 0 10px; }
.qa-empty { padding: 4px 4px 2px; font-size: 12px; line-height: 1.4; color: #b5a888; }
@keyframes qa-glow { 50% { box-shadow: inset 0 0 0 1.5px #a6e698, 0 0 14px rgba(127, 203, 110, 0.7); } }
@media (prefers-reduced-motion: reduce) { #qa-card { animation: none; } .qa-row[data-state="ready"] { animation: none; } .qa-th svg { transition: none; } }
`;

export function createQuestAuto(deps: QaDeps, initial: QaPrefs = loadQaPrefs()) {
  if (!document.getElementById("quest-auto-css")) { const st = document.createElement("style"); st.id = "quest-auto-css"; st.textContent = CSS; document.head.appendChild(st); }
  document.getElementById("qa-card")?.remove(); document.getElementById("qa-track")?.remove();
  const now = () => (deps.now ? deps.now() : performance.now());
  const stored = initial;   // ค่าที่ผู้เล่นตั้ง (เก็บ localStorage) — ตัวทับไม่แตะ
  const eff = effectiveQaPrefs(stored, deps.suppress);
  const state = new QaState(eff);
  let open = loadOpen();
  const cardEl = el("div", "", document.body); cardEl.id = "qa-card"; cardEl.hidden = true; cardEl.setAttribute("role", "dialog"); cardEl.setAttribute("aria-live", "polite");
  const trackEl = el("aside", "", document.body); trackEl.id = "qa-track"; trackEl.hidden = true; trackEl.setAttribute("aria-label", "เควส");
  let lastSig = "";

  // กล่องเควสแบบใหม่ (ค่าเริ่มต้น · ?questui=0 = กล่องเดิม): ไม่โหลดเมื่อ ?questui=0 · ใช้ข้อมูล/event/ตรรกะเดิมทั้งหมด (rowOf = ข้อมูลเดียวกับที่ renderTrack เดิมคำนวณ, trackAction = ปุ่มเดิมทีละปุ่ม)
  let tv: TrackerView | null = null;
  // สถานะพับ/ขยายของกล่องใหม่: จำตลอดเซสชัน (sessionStorage ครอบ try/catch ใน questTrackerLayout) · ค่าเริ่มต้น PC ขยาย / มือถือพับ
  const tvStore = (): OpenStore | null => { try { return typeof sessionStorage !== "undefined" ? sessionStorage : null; } catch { return null; } };
  const tvMode = () => trackerMode(innerWidth, innerHeight);
  const tvOpen = () => readOpen(tvStore(), tvMode());
  let tvPrevReady: string[] | null = null;
  // มือถือ: แตะนอกกล่องตอนขยาย = พับกลับ (แตะบนพื้นที่เกมไม่ส่งต่อให้เกมเดินไปด้วย · แตะปุ่ม/ลิงก์/ช่องกรอกยังทำงานตามปกติ)
  const onOutsideTap = (e: PointerEvent) => {
    if (!tv || trackEl.hidden) return;
    const m = tvMode(), o = tvOpen();
    if (!collapseOnOutsideTap(m, o, trackEl.contains(e.target as Node | null))) return;
    writeOpen(tvStore(), m, false); render(true);
    const t = e.target as Element | null;
    if (!t || !t.closest?.("button, a, input, select, textarea, [role=button]")) e.stopPropagation();
  };
  let tvPending = false;   // กำลังโหลดตัววาดกล่องใหม่: ยังไม่วาดกล่องเดิม (กันแวบ) · โหลดเสร็จ/พังแล้วค่อยวาด
  if (typeof location !== "undefined" && questUiEnabled(location.search)) {   // ไม่มี location (เทสต์ node) = กล่องเดิม
    tvPending = true;
    import("./questTrackerView").then((m) => { tv = m.createTrackerView(trackEl, { onAction: trackAction, onToggle: toggleOpen }); document.addEventListener("pointerdown", onOutsideTap, true); tvPending = false; trackEl.dataset.sig = ""; render(true); }).catch(() => { tvPending = false; trackEl.dataset.sig = ""; render(true); /* โหลดไม่ได้ = ใช้กล่องเดิม */ });
  }

  const apply = (m: ClientMsg | null) => { if (m) deps.send(m); render(true); };
  const rewardChips = (parent: HTMLElement, r: { exp: number; money: number; items: InvItem[] }) => {
    if (r.exp) el("span", "qa-chip", parent, `EXP ${fmt(r.exp)}`);
    if (r.money) el("span", "qa-chip", parent, `${fmt(r.money)} เบี้ย`);
    for (const it of r.items) {
      const def = ITEMS[it.item], c = el("span", "qa-chip", parent), ic = slotIcon(def).iconUrl;
      if (ic) { const im = el("img", "", c); im.src = ic; im.alt = ""; im.draggable = false; }
      c.append(`${def?.name ?? it.item} ×${it.count}`);
    }
  };

  function renderCard(sigParts: string[]) {
    { const lg = deps.log(); state.pruneRun((id) => lg.done.includes(id), (id) => id in lg.active); state.prune((id) => { const q = QUESTS[id]; return !!q && (id in lg.active || lg.done.includes(id)); }); }   // รับแล้ว (ที่ NPC หรือเควสคุยที่ไม่มี quest_progress) = เลิกค้างการ์ด
    const c = state.current(now());
    document.body.classList.toggle("qa-card-on", !!c);
    if (!c) { cardEl.hidden = true; sigParts.push("-"); return; }
    const q = QUESTS[c.id]; if (!q) { cardEl.hidden = true; return; }
    const busy = state.isBusy(c.id, now()), more = state.waiting(now());
    const sig = `${c.kind}:${c.id}:${busy}:${more}:${c.kind === "error" ? c.code : ""}:${c.kind === "complete" ? state.full.has(c.id) : ""}:${state.offers.length}:${"got" in c && c.got ? c.got.exp : ""}`;
    sigParts.push(sig);
    cardEl.hidden = false; cardEl.dataset.kind = c.kind;
    placeCard();
    if (cardEl.dataset.sig === sig) return;
    cardEl.dataset.sig = sig; cardEl.replaceChildren();
    const ic = el("div", "qa-ic", cardEl);
    if (c.kind === "complete" || c.kind === "result") ic.innerHTML = '<svg viewBox="0 0 16 16" width="22" height="22" aria-hidden="true"><path d="M3 8.5l3.2 3.2L13 4.6" stroke="currentColor" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>';   // เครื่องหมายถูกเป็น SVG ไม่พึ่งฟอนต์
    else ic.textContent = "!";
    const body = el("div", "qa-body", cardEl);
    if ((c.kind === "offer" || c.kind === "complete") && c.got) el("div", "qa-got", body, `ได้รับ ${[c.got.exp ? `EXP ${fmt(c.got.exp)}` : "", c.got.money ? `${fmt(c.got.money)} เบี้ย` : "", ...c.got.items.map((i) => `${ITEMS[i.item]?.name ?? i.item} ×${i.count}`)].filter(Boolean).join(" · ")}`);
    const started = c.kind === "offer" && !!c.started;
    el("div", "qa-kick", body, c.kind === "offer" ? (started ? "เควสต่อไป" : "เควสใหม่") : c.kind === "complete" ? "เควสสำเร็จ!" : c.kind === "result" ? "ได้รับรางวัลแล้ว" : "เกิดข้อผิดพลาด");
    el("div", "qa-title", body, q.name);
    const here = questMap(q);
    if (c.kind === "offer") {
      el("div", "qa-desc", body, `${objectiveText(q)}${here && here !== deps.mapId() ? ` · ที่${getMap(here).name}` : ""}`);
      const ch = el("div", "qa-chips", body); rewardChips(ch, { exp: questExpReward(q, deps.level?.() ?? 1), money: q.reward.money, items: q.reward.items });
    } else if (c.kind === "complete") {
      el("div", "qa-desc", body, objectiveText(q));
      const ch = el("div", "qa-chips", body); rewardChips(ch, { exp: questExpReward(q, deps.level?.() ?? 1), money: q.reward.money, items: q.reward.items });
      if (state.full.has(c.id)) el("div", "qa-msg", body, ERROR_TEXT.INVENTORY_FULL);
    } else if (c.kind === "result") {
      const ch = el("div", "qa-chips", body); rewardChips(ch, c.rewards);
    } else {
      el("div", "qa-msg", body, ERROR_TEXT[c.code]);
    }
    if (c.kind === "result") { cardEl.style.cursor = "pointer"; cardEl.onclick = () => { state.dismissResult(); render(true); }; } else { cardEl.style.cursor = ""; cardEl.onclick = null; }
    if (c.kind === "offer" || c.kind === "complete") {
      const btns = el("div", "qa-btns", cardEl); btns.dataset.n = c.kind === "offer" && state.offers.filter((x) => !state.collapsed.has(x)).length > 1 ? "3" : "2";
      const viaNpc = c.kind === "offer" && !started && !remote(q);   // เควสแบบต้องคุย NPC: ปุ่มพาเดินไปหา NPC (รับที่ NPC เอง)
      const main = el("button", "qa-btn main", btns, busy ? "กำลังดำเนินการ…" : started ? "นำไป" : viaNpc ? "ไปรับเควส" : c.kind === "offer" ? "รับเควส" : "รับรางวัล"); main.type = "button";
      main.disabled = busy || (c.kind === "complete" && state.full.has(c.id));
      main.onclick = () => { if (started) { deps.startBot(c.id); state.later(c.id); render(true); } else if (viaNpc) { deps.go(c.id); state.later(c.id); render(true); } else if (c.kind === "offer") apply(state.accept(c.id, now()));
        else { apply(state.claim(c.id, now())); state.later(c.id); render(true); }   // รับรางวัล: การ์ดหายทันที (ไม่รอ server ตอบ) แล้วขึ้นสรุปรางวัลสั้น ๆ เมื่อตอบกลับ
      };
      const later = el("button", "qa-btn", btns, c.kind === "offer" ? (c.got ? "ข้าม" : "ภายหลัง") : "ไว้ทีหลัง"); later.type = "button";
      later.onclick = () => { state.later(c.id); render(true); };
      if (c.kind === "offer" && state.offers.filter((x) => !state.collapsed.has(x) && remote(QUESTS[x])).length > 1) {
        const all = el("button", "qa-btn", btns, "รับทั้งหมด"); all.type = "button"; all.disabled = busy;
        all.onclick = () => { const msgs = state.acceptAll(now(), (id) => remote(QUESTS[id])); msgs.forEach((m, i) => setTimeout(() => deps.send(m), i * 180)); render(true); };   // เว้นระยะส่ง ไม่ชนการจำกัดอัตราของ server
      }
    }
    const moreEl = el("div", "qa-more", cardEl, `และอีก ${more} รายการรออยู่`); moreEl.hidden = more <= 0;
    placeCard();   // เนื้อหาเปลี่ยนความสูง → จัดกลางจอใหม่
  }

  /** รวบรวมกรอบของ HUD ที่แผงต้องหลบ (ดู questTrackSlot.ts): การ์ดตัวละคร/เมนูเหรียญ/มินิแมพ/แถบสถานะอยู่ฝั่งซ้ายบน = stack · แชท/จอย/AUTO/โจมตี/EXP/ของฝั่งขวา = fixed */
  function slotEnv(): SlotEnv {
    const rectOf = (e: Element | null): Rect | null => {
      if (!e || !e.getClientRects().length) return null;
      const b = e.getBoundingClientRect(); return b.width > 0 && b.height > 0 ? [b.left, b.top, b.right, b.bottom] : null;
    };
    const stack: Rect[] = [], fixed: Rect[] = [], fixedNoChat: Rect[] = [];
    const add = (id: string, selector?: string) => {
      const r = rectOf(selector ? document.querySelector(selector) : document.getElementById(id)); if (!r) return;
      const leftTop = (r[0] + r[2]) / 2 <= innerWidth / 2 && r[1] < innerHeight / 2;
      (leftTop ? stack : fixed).push(r); if (!leftTop) fixedNoChat.push(r);
    };
    // HUD กะทัดรัด: กรอบปาร์ตี้วางใต้ป้ายเควส (partyUi.placeCompact หลบป้ายเอง) ป้ายเควสไม่หลบกรอบ
    add("hud-card", "#hud-card .hc"); add("vipBadge"); add("exp-event"); add("ch-exp");   // ป้าย VIP/กิจกรรมใต้การ์ด (ผู้ใช้สั่ง 2026-10-30 "ไม่ทับเควส")
    if (!document.body.classList.contains("compact-hud")) add("party-ui"); add("hud-status"); add("coin-menu"); add("minimap-wrap"); add("ch-chip"); add("status-bar");
    for (const id of ["tunic-test", "weapon-test", "pants-test"]) add(id);
    for (const id of ["chat", "chat-coin", "joystick", "attack-btn", "auto-btn", "skill-bar", "hud-exp"]) { const r = rectOf(document.getElementById(id)); if (r) { fixed.push(r); if (id !== "chat" && id !== "chat-coin") fixedNoChat.push(r); } }
    const desktop = !(innerWidth <= 560 || innerHeight <= 450);
    return { vw: innerWidth, vh: innerHeight, stack, fixed, fixedNoChat, width: tv ? expandedWidth(innerWidth, innerHeight) : Math.min(innerWidth * 0.6, 250), minH: tv ? anchorMinH(tvMode()) : 100, leftEdge: 12 + safeLeft(), desktopTop: tv ? null : desktop ? Math.round(innerHeight * 0.33) : null };
  }
  // ขอบปลอดภัย (รอยบาก): วัดครั้งเดียวแล้วจำ ล้างค่าเมื่อจอเปลี่ยนขนาด · เดิมสร้าง div วัดทุก 0.25 วิ (บังคับ layout + กระตุ้นแถบเมนูให้คำนวณตาม · ผู้ใช้แจ้ง FPS ตก 2026-10-23)
  let safeL: number | null = null, safeB: number | null = null;
  const probe = (css: string, k: "width" | "height") => { const p = document.createElement("div"); p.dataset.cbProbe = "1"; p.style.cssText = `position:fixed;left:0;top:0;visibility:hidden;${css}`; document.body.appendChild(p); const v = p.getBoundingClientRect()[k]; p.remove(); return v; };
  const safeLeft = () => (safeL ??= probe("width:env(safe-area-inset-left,0px);height:0", "width"));
  const safeBottom = () => (safeB ??= probe("width:0;height:env(safe-area-inset-bottom,0px)", "height"));
  let placedAt = 0;   // วางแผงติดตามซ้ำ (วัดตำแหน่งทุกอย่างบนจอ) ได้ไม่ถี่กว่าทุก 1 วิ เว้นแต่เนื้อหาเปลี่ยน/จอเปลี่ยนขนาด

  /** การ์ดเด้งกลางจอ (ผู้ใช้สั่ง) · แผงติดตามอยู่ซ้ายตามเดิม */
  function placeCard() {
    cardEl.style.left = "0"; cardEl.style.right = "0"; cardEl.style.marginInline = "auto";
    cardEl.style.top = `${Math.max(8, Math.round((innerHeight - cardEl.offsetHeight) / 2))}px`;
  }

  function placeTrack() {
    // แผงติดตาม: คอลัมน์ซ้ายใต้การ์ด/เมนู หรือแถบบนขวาของการ์ดเมื่อซ้ายไม่พอ (จอเตี้ย) · หยุดเหนือแชท/จอย/EXP · การ์ดกลางจอเด้งมาทับ → เลื่อนลงใต้การ์ด
    const env = slotEnv();
    let slot = chooseSlot(env);
    // ไม่มีที่พอ (แชทกินช่วงกลาง) → ลองใต้แชท: ปุ่มเควสที่พับเป็นปุ่มเล็กพอดีใต้แชทได้ · ไม่พอก็คงช่องเดิม (เหมือนเดิม)
    const chatEl = document.getElementById("chat");
    if (tv && !slot.fits && chatEl && chatEl.getClientRects().length) {
      const cb = chatEl.getBoundingClientRect();
      if (slot.top < cb.bottom && slot.top + env.minH > cb.top) { const alt = chooseSlot({ ...env, desktopTop: cb.bottom + 8 }); if (alt.fits) slot = alt; }
    }
    // ปุ่มแชทที่พับอยู่ (มือถือเริ่มพับ) กินที่ซ้ายล่าง: ถ้าคอลัมน์ไม่เหลือที่ หรือกล่อง (ความสูงจริงตอนนี้) จะทับปุ่ม → วางข้างขวาปุ่มแชทแถวเดียวกันแทน
    const coinEl = document.getElementById("chat-coin");
    if (tv && coinEl && coinEl.getClientRects().length) {
      const cr = coinEl.getBoundingClientRect(), bw = Math.min(env.width, widthFor(innerWidth, innerHeight, tvOpen())), bh = Math.max(env.minH, tv ? tv.natural() : trackEl.offsetHeight || 0);   // ความสูงเต็มของกล่อง ไม่ใช่ความสูงที่ถูกบีบตามช่องที่วางอยู่ตอนนี้ (offsetHeight): ไม่งั้นช่องข้างปุ่มแชทเตี้ย → ไม่ชน → กลับช่องเดิม → สูงขึ้น → ชน → ... สลับตำแหน่งทุก 250ms (กระพริบ)
      const hitsCoin = slot.left < cr.right && slot.left + bw > cr.left && slot.top < cr.bottom && slot.top + bh > cr.top;
      if (!slot.fits || hitsCoin) {
        const alt = chooseSlot({ ...env, leftEdge: Math.round(cr.right) + 8, desktopTop: Math.round(cr.top) - 4, width: Math.min(bw, innerWidth - Math.round(cr.right) - 8 - 12) });
        if (alt.fits) slot = alt;
      }
    }
    let { top } = slot;
    if (!cardEl.hidden) {
      const c = cardEl.getBoundingClientRect(), w = slot.width, h = trackEl.offsetHeight || 60;
      if (slot.left < c.right && slot.left + w > c.left && top < c.bottom && top + h > c.top) top = c.bottom + 8;
    }
    if (tv) {   // กล่องใหม่: ความกว้างจริง (พับ/ขยาย) + ความสูงเนื้อหาสูงสุดจากที่ว่างจริง · มือถือแนวตั้งตอนขยายเป็นเลเยอร์ลอย (ถึงขอบล่างจอ)
      const m = tvMode(), o = tvOpen();
      trackEl.style.top = `${Math.round(top)}px`; trackEl.style.left = `${Math.round(slot.left)}px`; trackEl.style.right = "auto";
      const w = Math.round(Math.min(widthFor(innerWidth, innerHeight, o), slot.width)), fl = isFloating(m, o);
      trackEl.style.width = `${w}px`;
      trackEl.classList.toggle("qt-float", fl);
      const bottom = fl ? bottomLimit(env, slot.left, top, w, env.fixedNoChat) : slot.maxBottom;   // เลเยอร์ลอยทับแชทได้ แต่หยุดเหนือจอย/ปุ่มโจมตี/ปุ่มสกิล/EXP
      trackEl.style.setProperty("--qa-rows-max", `${rowsMax({ mode: m, open: o, top, slotMaxBottom: bottom, vh: innerHeight, safeBottom: safeBottom(), chrome: tv.chrome() || DEFAULT_CHROME })}px`);
      return;
    }
    trackEl.style.top = `${Math.round(top)}px`;
    trackEl.style.left = `${Math.round(slot.left)}px`;
    trackEl.style.right = "auto";
    trackEl.style.width = slot.mode === "band" ? `${Math.round(slot.width)}px` : "";   // คอลัมน์ซ้าย = ความกว้างปกติจาก CSS
    trackEl.style.setProperty("--qa-rows-max", `${Math.max(0, Math.floor(Math.min(slot.maxBottom, innerHeight - 12) - top - 44))}px`);   // แผงไม่ล้นลงไปทับของด้านล่าง (เลื่อนในแผงแทน)
  }

  function toggleOpen() { if (tv) { writeOpen(tvStore(), tvMode(), !tvOpen()); render(true); return; } open = !open; try { localStorage.setItem(TRACK_KEY, open ? "1" : "0"); } catch { /* ใช้แค่รอบนี้ */ } render(true); }

  /** ปุ่มของกล่องใหม่ → ตรรกะเดิมของปุ่มเดียวกันใน renderTrack (ไม่เพิ่มพฤติกรรมใหม่) */
  function trackAction(id: string, a: ActionKind) {
    const q = QUESTS[id]; if (!q) return;
    if (a === "claim") apply(state.claim(id, now()));
    else if (a === "accept") apply(state.accept(id, now()));
    else if (a === "go" || a === "goNpc") deps.go(id);
    else if (a === "goExit") { const where = questMap(q); if (where) deps.goExit(where); }
    else if (a === "startBot") { deps.startBot(id); render(true); }
    else if (a === "stopBot") { deps.stopBot(); render(true); }
  }

  window.addEventListener("qt-action", (e) => { const d = (e as CustomEvent<{ id: string; action: ActionKind }>).detail; if (d) trackAction(d.id, d.action); });   // ปุ่มในกล่องเควสของ HUD แบบใหม่ (hud2) → ตรรกะเดิม

  /** แถวของกล่องใหม่ — ค่าเดียวกับที่ renderTrack เดิมคำนวณ (ความคืบหน้า แมพ ข้อความเป้าหมาย) */
  function rowOf(id: string, st: "ready" | "offer" | "doing", n: number): TrackerRow {
    const q = QUESTS[id], lg = deps.log();
    const total = q.type === "talk" ? 1 : q.count;
    const cur = st === "ready" ? total : Math.min(total, state.progress.get(id) ?? (st === "offer" ? 0 : (q.type === "kill" ? lg.active[id] ?? 0 : deps.inv(q.target))));
    const where = questMap(q), away = !!where && where !== deps.mapId();
    const objective = away ? `อยู่ที่${getMap(where!).name}` : q.type === "kill" ? `กำจัด${MOBS[q.target]?.name ?? ""}` : q.type === "collect" ? `เก็บ${ITEMS[q.target]?.name ?? ""}` : objectiveText(q);
    return { id, name: q.name, state: st, objective, cur, total, talk: q.type === "talk", away, busy: state.isBusy(id, n), full: state.full.has(id), bot: deps.botActive() === id, viaNpc: st === "offer" && !remote(q) };
  }

  function renderTrack(sigParts: string[]) {
    const log = deps.log(), ids: { id: string; st: "ready" | "offer" | "doing" }[] = [];
    for (const id of state.ready) if (QUESTS[id]) ids.push({ id, st: "ready" });
    for (const id of Object.keys(log.active)) if (QUESTS[id] && !state.ready.includes(id)) ids.push({ id, st: "doing" });
    for (const id of state.offers) if (QUESTS[id] && !(id in log.active)) ids.push({ id, st: "offer" });
    ids.splice(1);   // แถบเควสแสดงเควสหลักอันเดียว (ผู้ใช้สั่ง 2026-11-01 แถบเกะกะบังจอ) · ลำดับ ครบรอรับ → กำลังทำ → เควสใหม่ · ที่เหลือดูในสมุดเควสต์
    const badge = state.badge();
    const n = now();
    if (tv) {   // เควสที่เพิ่งครบ: PC ขยายกล่องให้เห็นปุ่มรับรางวัล (มือถือไม่เด้งเลเยอร์ทับเกม ใช้เลขเตือนบนแถบหัวแทน) · ตัวที่ผู้ใช้เลือกเองไม่ถูกแย่ง (ในตัววาด)
      const rdy = ids.filter((r) => r.st === "ready").map((r) => r.id);
      if (rdy.some((id) => !(tvPrevReady ?? []).includes(id)) && tvMode() === "pc" && !tvOpen()) writeOpen(tvStore(), "pc", true);
      tvPrevReady = rdy;
    }
    const effOpen = tv ? tvOpen() : open;
    const sig = ids.map((r) => `${r.id}:${r.st}:${state.progress.get(r.id) ?? ""}:${state.isBusy(r.id, n)}:${state.full.has(r.id)}:${deps.botActive() === r.id}`).join("|") + `#${effOpen}#${badge}#${deps.mapId()}` + (tv ? `#${tvMode()}` : "");
    sigParts.push(sig);
    if (document.body.classList.contains("hud2")) window.dispatchEvent(new CustomEvent("qt-rows", { detail: ids.map((r) => rowOf(r.id, r.st, n)) }));   // HUD แบบใหม่ (hud2) วาดกล่องเควสเอง จากแถวชุดเดียวกัน
    if (document.body.dataset.qaBadge !== String(badge)) { document.body.dataset.qaBadge = String(badge); window.dispatchEvent(new Event(QT_BADGE_EVENT)); }   // ปุ่มเควสต์ในเมนูเหรียญใช้ขึ้นจุดแดงตอนกล่องถูกซ่อน
    const show = state.prefs.card && ids.length > 0 && !isTrackerHidden();   // ซ่อนทั้งกล่อง (สวิตช์ที่ปุ่มเควสต์) ไม่ใช่พับเป็นแถบ
    trackEl.hidden = !show || tvPending;   // รอตัววาดใหม่ = ซ่อนไว้ก่อน ไม่วาดกล่องเดิมแวบ
    if (!show || tvPending) return;
    if (trackEl.dataset.sig === sig && performance.now() - placedAt < 1000) return;   // ไม่มีอะไรเปลี่ยน: ไม่ต้องวัด/วางใหม่ทุก 0.25 วิ
    placedAt = performance.now();
    placeTrack();
    if (trackEl.dataset.sig === sig) return;
    if (tv) { trackEl.dataset.sig = sig; tv.update(ids.map((r) => rowOf(r.id, r.st, n)), effOpen); placeTrack(); return; }   // กล่องแบบใหม่ (ค่าเริ่มต้น · ?questui=0 = กล่องเดิม)
    trackEl.dataset.sig = sig; trackEl.replaceChildren();
    const head = el("button", "qa-th", trackEl); head.type = "button"; head.setAttribute("aria-expanded", String(open));
    head.append("เควส");
    const b = el("span", "qa-badge", head, String(badge)); b.hidden = badge <= 0;
    head.insertAdjacentHTML("beforeend", '<svg viewBox="0 0 7 11" aria-hidden="true"><path d="M1.6 1.4l4 4.1-4 4.1" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>');
    head.onclick = () => { open = !open; try { localStorage.setItem(TRACK_KEY, open ? "1" : "0"); } catch { /* ใช้แค่รอบนี้ */ } render(true); };
    const rows = el("div", "qa-rows", trackEl); rows.hidden = !open;
    for (const r of ids) {
      const q = QUESTS[r.id], row = el("div", "qa-row", rows); row.dataset.state = r.st;
      el("div", "qa-rn", row, q.name);
      const total = q.type === "talk" ? 1 : q.count, cur = r.st === "ready" ? total : Math.min(total, state.progress.get(r.id) ?? (r.st === "offer" ? 0 : (q.type === "kill" ? log.active[r.id] ?? 0 : deps.inv(q.target))));
      const where = questMap(q), away = !!where && where !== deps.mapId();
      const o = el("div", "qa-ro", row);
      el("span", "", o, away ? `อยู่ที่${getMap(where!).name}` : q.type === "kill" ? `กำจัด${MOBS[q.target]?.name ?? ""}` : q.type === "collect" ? `เก็บ${ITEMS[q.target]?.name ?? ""}` : objectiveText(q));
      if (q.type !== "talk") el("span", "", o, `${cur}/${total}`);
      const bar = el("div", "qa-bar", row); const fill = el("i", "", bar); fill.style.width = `${Math.round((cur / Math.max(1, total)) * 100)}%`;
      const rb = el("div", "qa-rb", row), busy = state.isBusy(r.id, n);
      const mk = (txt: string, cls: string, fn: () => void, dis = false) => { const x = el("button", `qa-btn ${cls}`, rb, txt); x.type = "button"; x.disabled = dis; x.onclick = fn; return x; };
      if (r.st === "ready") mk(busy ? "กำลังรับ…" : state.full.has(r.id) ? "กระเป๋าเต็ม" : "รับรางวัล", "main", () => apply(state.claim(r.id, now())), busy || state.full.has(r.id));
      else if (r.st === "offer" && !remote(q)) mk("ไปรับเควส", "main", () => deps.go(r.id));
      else if (r.st === "offer") mk(busy ? "กำลังรับ…" : "รับเควส", "main", () => apply(state.accept(r.id, now())), busy);
      else if (away) mk("ไปทางออก", "", () => { if (!deps.goExit(where!)) { /* ไม่มีทางออกตรง: ไม่ทำอะไร */ } }, false);
      else if (q.type === "talk") mk("ไป", "", () => deps.go(r.id));
      else if (deps.botActive() === r.id) mk("หยุดบอท", "", () => { deps.stopBot(); render(true); });
      else { mk("นำไป", "main", () => { deps.startBot(r.id); render(true); }); mk("ไป", "", () => deps.go(r.id)); }
    }
    if (!ids.length) el("div", "qa-empty", rows, "ยังไม่มีเควสที่กำลังทำ");
  }

  function render(force = false) {
    document.body.classList.toggle("qa-on", state.prefs.card);
    if (!state.prefs.card) { cardEl.hidden = true; trackEl.hidden = true; document.body.classList.remove("qa-card-on"); lastSig = ""; return; }
    const parts: string[] = [];
    state.tick(now());
    renderCard(parts); renderTrack(parts);
    const sig = parts.join("¦");
    if (force || sig !== lastSig) lastSig = sig;
  }

  const timer = window.setInterval(() => { if (deps.fighting()) state.fighting(now()); render(); }, 250);
  window.addEventListener("resize", () => { safeL = safeB = null; if (!cardEl.hidden) placeCard(); if (!trackEl.hidden) placeTrack(); });
  window.addEventListener(QT_VISIBLE_EVENT, () => render(true));
  window.addEventListener("hud-badges-change", () => { if (!trackEl.hidden) placeTrack(); });   // ป้าย VIP/กิจกรรมโผล่/หาย/ย้าย
  window.addEventListener("chatmodechange", () => { requestAnimationFrame(() => { if (!trackEl.hidden) placeTrack(); }); });   // รอให้กรอบปาร์ตี้วางใหม่ก่อน (แผงเควสหลบกรอบปาร์ตี้ตามตำแหน่งล่าสุด)

  return {
    state,
    /** ข้อความเควสเด้งจาก server (quest_offer/progress/complete/claimed/error) */
    onMsg(m: ServerMsg) {
      const accepted = state.acceptedBy(m);   // quest_progress ที่ตามหลังการกดรับ = รับสำเร็จ
      for (const out of state.onMsg(m, now())) deps.send(out);
      if (accepted && state.prefs.bot && m.t === "quest_progress") deps.startBot(m.id);   // รับแล้วให้บอทนำไปทำเลย
      render(true);
    },
    /** ส่งเควสสำเร็จ (quest_reward): เควสต่อไปในสายที่รับได้แล้วเด้งการ์ดให้ไปรับ (ที่ server รับให้เองแล้ว = m.next ไม่ซ้ำ) */
    afterReward(doneId: string, next: string[] = []) {
      setTimeout(() => {   // รอให้บันทึกเควสฝั่งหน้าจออัปเดตก่อน
        const lg = deps.log(), lv = deps.level?.() ?? 1;
        for (const q of Object.values(QUESTS)) if (q.requires.includes(doneId) && !remote(q) && !next.includes(q.id) && canAccept(q, lv, lg)) state.suggest(q.id);
        render(true);
      }, 800);
    },
    /** บอทเปลี่ยนสถานะ → วาดปุ่ม นำไป/หยุดบอท ใหม่ */
    refresh() { render(true); },
    /** เข้าแมพ/เชื่อมต่อใหม่: ล้างสถานะ (server ส่งเสนอ/ความคืบหน้าให้ใหม่ทันที) */
    reset() { state.reset(); render(true); },
    inventoryChanged() { state.inventoryChanged(); render(); },
    prefs: () => ({ ...stored }),
    setPrefs(p: Partial<QaPrefs>) { Object.assign(stored, p); savePrefs(stored); render(true); },
    /** การ์ดเด้งเปิดอยู่ไหม (ปิด = ใช้ป้ายนำทางเดิมทั้งหมด) */
    enabled: () => state.prefs.card,
    /** เควสนี้ถูกจัดการด้วยระบบเด้งเองหรือไม่ (ใช้ตัดสินว่าจะข้ามป๊อปอัปรางวัลเดิม) */
    handles: (id: string) => state.prefs.card && !!QUESTS[id]?.autoOffer && !QUESTS[id].needNpc,
    destroy() { clearInterval(timer); cardEl.remove(); trackEl.remove(); document.body.classList.remove("qa-card-on", "qa-on"); },
  };
}

export type QuestAuto = ReturnType<typeof createQuestAuto>;
export { QA, QA_DEFAULTS };
