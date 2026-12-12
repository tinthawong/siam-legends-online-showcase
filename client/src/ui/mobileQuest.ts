// หน้าต่างเควสแบบใหม่เฉพาะมือถือ/จอสัมผัส (แนวนอน): แท็บ "กำลังทำ/เสร็จแล้ว" · รายการเควสซ้าย · รายละเอียดขวา (เป้าหมาย+แถบความคืบหน้า+รางวัล+ปุ่ม)
// แทนลิ้นชักเควสเดิมใน #quest-panel (ข้อมูล/คำสั่งเดิมทั้งหมดผ่าน QuestUiDeps: ไปทำ = navigate · รับรางวัล = detail → ป๊อปอัพรางวัลเดิม) · server ตัดสินทุกอย่างเหมือนเดิม
// เปิดอัตโนมัติเมื่อ (pointer: coarse) · ?mquest=0 ปิด · ?mquest=1 บังคับเปิด (ทดสอบบนคอม)
import { ITEMS, slotIcon } from "../../../shared/items";
import { MOBS } from "../../../shared/game";
import { NPCS, QUESTS, type QuestDef } from "../../../shared/quests";
import { createItemSlot } from "./itemSlot";
import { attachCloseX } from "./closeX";
import { miniPickId, progressFrac, type QuestUiDeps } from "./questUi";

export function mobileQuestEnabled(search: string = location.search): boolean {
  const q = new URLSearchParams(search).get("mquest");
  if (q === "0") return false;
  if (q === "1") return true;
  try { return matchMedia("(pointer: coarse)").matches; } catch { return false; }
}

const CSS = `
.mquest { position: fixed; inset: 56px 0 8px 0; margin: auto; z-index: var(--z-win, 6); width: min(900px, calc(94vw / var(--ui-s, 1))); height: min(560px, calc((100vh - 64px) / var(--ui-s, 1))); scale: var(--ui-s, none); display: flex; flex-direction: column;
  box-sizing: border-box; padding: 8px; border-radius: 14px; border: 2px solid #c9962e; color: #fff4d6; font-family: var(--font, Kanit, sans-serif); user-select: none; -webkit-user-select: none;
  background: linear-gradient(180deg, #2c1b3f 0%, #1b1234 100%); box-shadow: inset 0 0 0 2px #5a1f2a, 0 14px 30px rgba(0, 0, 0, 0.55); }
.mquest[hidden] { display: none; }
.mq-head { display: flex; align-items: center; gap: 8px; padding: 0 44px 6px 2px; min-height: 36px; }
.mq-head h2 { margin: 0; font-size: 18px; font-weight: 700; color: #ffe9a8; display: flex; align-items: center; gap: 6px; white-space: nowrap; }
.mq-head h2 svg { width: 22px; height: 22px; }
.mq-sp { flex: 1; }
.mq-tabs { display: flex; gap: 6px; }
.mq-tab { height: 30px; padding: 0 14px; border-radius: 15px; border: 1px solid #8b6a24; background: #261a3a; color: #d9c79a; font: inherit; font-size: 13px; font-weight: 600; cursor: pointer; -webkit-tap-highlight-color: transparent; display: inline-flex; align-items: center; gap: 6px; }
.mq-tab.on { background: linear-gradient(180deg, #f2c75a, #c98f1f); color: #3a1d06; border-color: #ffe9a8; }
.mq-badge { min-width: 18px; height: 18px; padding: 0 5px; border-radius: 9px; background: #d63a3a; color: #fff; font-size: 11px; line-height: 18px; text-align: center; }
.mq-body { flex: 1; min-height: 0; display: flex; gap: 8px; }
.mq-list { width: 38%; max-width: 300px; flex: none; overflow-y: auto; overscroll-behavior: contain; -webkit-overflow-scrolling: touch; touch-action: pan-y; display: flex; flex-direction: column; gap: 6px; padding: 6px; border-radius: 10px; background: #e9dcc0; box-shadow: inset 0 2px 6px rgba(60, 35, 10, 0.4); }
.mq-row { flex: none; text-align: left; padding: 7px 9px; border-radius: 9px; border: 2px solid transparent; background: rgba(255, 255, 255, 0.5); color: #3a2410; font: inherit; cursor: pointer; -webkit-tap-highlight-color: transparent; }
.mq-row.on { border-color: #c9962e; background: #fff6dc; }
.mq-row b { display: block; font-size: 14px; line-height: 1.25; }
.mq-row small { display: flex; justify-content: space-between; gap: 6px; margin-top: 3px; font-size: 12px; color: #7a5a30; }
.mq-row small.ok { color: #1f7a3a; font-weight: 700; }
.mq-bar { height: 6px; margin-top: 5px; border-radius: 3px; background: rgba(60, 35, 10, 0.25); overflow: hidden; }
.mq-bar i { display: block; height: 100%; background: #3aa65a; border-radius: 3px; }
.mq-detail { flex: 1; min-width: 0; overflow-y: auto; overscroll-behavior: contain; -webkit-overflow-scrolling: touch; touch-action: pan-y; padding: 10px 12px; border-radius: 10px; background: #f0e4c6; color: #3a2410; box-shadow: inset 0 2px 6px rgba(60, 35, 10, 0.4); display: flex; flex-direction: column; gap: 8px; }
.mq-detail h3 { margin: 0; font-size: 17px; color: #5a1f2a; }
.mq-sub { font-size: 12px; color: #7a5a30; }
.mq-text { font-size: 14px; line-height: 1.45; }
.mq-obj { border-radius: 9px; background: #23194a; color: #fff4d6; padding: 8px 10px; }
.mq-obj .t { font-size: 12px; color: #ffe9a8; font-weight: 700; margin-bottom: 4px; }
.mq-obj .r { display: flex; align-items: center; justify-content: space-between; gap: 10px; font-size: 15px; font-weight: 600; }
.mq-obj .n { font-size: 20px; font-weight: 800; color: #ffe9a8; white-space: nowrap; }
.mq-obj .mq-bar { height: 8px; background: rgba(255, 255, 255, 0.18); }
.mq-rew { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.mq-rew .lbl { font-size: 12px; font-weight: 700; color: #7a5a30; width: 100%; }
.mq-chip { display: inline-flex; align-items: center; gap: 4px; height: 28px; padding: 0 10px; border-radius: 14px; background: #23194a; color: #fff4d6; font-size: 13px; font-weight: 600; }
.mq-it { display: inline-flex; align-items: center; gap: 4px; }
.mq-it .islot { width: 40px; height: 40px; }
.mq-it span { font-size: 13px; font-weight: 700; }
.mq-acts { margin-top: auto; display: flex; gap: 8px; flex-wrap: wrap; padding: 6px 0 2px; position: sticky; bottom: -10px; background: #f0e4c6; }
.mq-btn { min-height: 40px; padding: 0 18px; border-radius: 20px; border: 1px solid #8b6a24; background: #261a3a; color: #fff4d6; font: inherit; font-size: 15px; font-weight: 700; cursor: pointer; -webkit-tap-highlight-color: transparent; }
.mq-btn.main { background: linear-gradient(180deg, #f2c75a, #c98f1f); color: #3a1d06; border-color: #ffe9a8; }
.mq-btn.go { background: linear-gradient(180deg, #4da86a, #2f7a48); border-color: #bff0cc; }
.mq-empty { margin: auto; text-align: center; padding: 16px; font-size: 14px; color: #7a5a30; line-height: 1.5; }
.mq-empty b { display: block; font-size: 16px; color: #5a1f2a; margin-bottom: 4px; }
@media (orientation: portrait) { .mquest { height: min(calc((100vh - 64px) / var(--ui-s, 1)), 640px); } .mq-body { flex-direction: column; } .mq-list { width: auto; max-width: none; max-height: 38%; } }
@media (max-height: 420px) { .mq-head h2 { font-size: 16px; } .mq-tab { height: 26px; } .mq-detail { gap: 5px; padding: 8px 10px; } .mq-text { font-size: 13px; } }
`;
let cssIn = false;
const ensureCss = () => { if (cssIn) return; cssIn = true; const s = document.createElement("style"); s.id = "mquest-css"; s.textContent = CSS; document.head.appendChild(s); };
const mk = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = "", text = ""): HTMLElementTagNameMap[K] => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };

const objective = (q: QuestDef): string =>
  q.type === "talk" ? `ไปคุยกับ ${NPCS[q.target]?.name ?? ""}` : q.type === "kill" ? `ล่า ${MOBS[q.target]?.name ?? q.target}` : `เก็บ ${ITEMS[q.target]?.name ?? q.target}`;

/** root = <section id="quest-panel"> · คืน { render, select } เหมือนลิ้นชักเดิม */
export function createMobileQuest(root: HTMLElement, deps: QuestUiDeps) {
  ensureCss();
  let tab: "active" | "done" = "active", selected: string | null = null;

  root.className = "mquest";
  root.replaceChildren();
  root.setAttribute("role", "dialog");
  root.setAttribute("aria-label", "เควส");
  const head = mk("div", "mq-head");
  const title = mk("h2"); title.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 3h10a2 2 0 0 1 2 2v14l-3-2-2 2-2-2-2 2-2-2-3 2V5a2 2 0 0 1 2-2z"/><path d="M9 8h6M9 12h6"/></svg><span>เควส</span>';
  const tabs = mk("div", "mq-tabs");
  const tActive = mk("button", "mq-tab"), tDone = mk("button", "mq-tab");
  for (const b of [tActive, tDone]) b.type = "button";
  tActive.onclick = () => { tab = "active"; selected = null; render(); };
  tDone.onclick = () => { tab = "done"; selected = null; render(); };
  tabs.append(tActive, tDone);
  head.append(title, mk("span", "mq-sp"), tabs);
  const list = mk("div", "mq-list"), detail = mk("div", "mq-detail");
  const body = mk("div", "mq-body"); body.append(list, detail);
  root.append(head, body);
  const hudBtn = () => document.querySelector<HTMLButtonElement>('#menu button[data-panel="quest-panel"]');
  const close = () => { if (!root.hidden) hudBtn()?.click(); };   // ผ่านระบบเมนูเดิม (aria-expanded ต้องตรงกัน)
  attachCloseX(root, close);
  window.addEventListener("keydown", (e) => { if (e.key === "Escape" && !root.hidden) { e.stopImmediatePropagation(); e.preventDefault(); close(); } }, true);

  const rewardsOf = (q: QuestDef): HTMLElement => {
    const wrap = mk("div", "mq-rew"); wrap.appendChild(mk("div", "lbl", "รางวัล"));
    if (q.reward.exp) wrap.appendChild(mk("span", "mq-chip", `EXP ${q.reward.exp.toLocaleString("en-US")}`));
    if (q.reward.money) wrap.appendChild(mk("span", "mq-chip", `${q.reward.money.toLocaleString("en-US")} เบี้ย`));
    for (const r of q.reward.items) {
      const def = ITEMS[r.item]; if (!def) continue;
      const it = mk("span", "mq-it");
      it.appendChild(createItemSlot({ name: def.name, ...slotIcon(def), size: "small", title: def.name }, "div").el);
      it.appendChild(mk("span", "", `${def.name} ×${r.count}`));
      wrap.appendChild(it);
    }
    return wrap;
  };

  function renderDetail(q: QuestDef | null) {
    detail.replaceChildren();
    if (!q) { const e = mk("div", "mq-empty"); e.innerHTML = "<b>ยังไม่ได้เลือกเควส</b>แตะเควสทางซ้ายเพื่อดูรายละเอียด"; detail.appendChild(e); return; }
    const log = deps.log(), f = progressFrac(q, log, deps.inv), finished = tab === "done", ready = !finished && f.done;
    detail.appendChild(mk("h3", "", q.name));
    detail.appendChild(mk("div", "mq-sub", `ผู้ให้เควส: ${NPCS[q.npc]?.name ?? "-"} · เลเวลแนะนำ ${q.minLevel}`));
    detail.appendChild(mk("div", "mq-text", finished || ready ? q.text.done : q.text.progress || q.text.offer));
    const obj = mk("div", "mq-obj"); obj.appendChild(mk("div", "t", "เป้าหมาย"));
    const row = mk("div", "r"); row.appendChild(mk("span", "", objective(q)));
    const n = finished ? q.count : f.n, of = finished ? q.count : f.of;
    row.appendChild(mk("span", "n", q.type === "talk" ? (finished || ready ? "✓" : "0/1") : `${Math.min(n, of)}/${of}`));
    const bar = mk("div", "mq-bar"); const fill = mk("i"); fill.style.width = `${Math.round(Math.min(1, of ? (finished ? 1 : f.n / of) : 0) * 100)}%`; bar.appendChild(fill);
    obj.append(row, bar); detail.appendChild(obj);
    detail.appendChild(rewardsOf(q));
    const acts = mk("div", "mq-acts");
    if (finished) acts.appendChild(mk("span", "mq-sub", "ทำเควสนี้สำเร็จแล้ว"));
    else {
      if (ready && q.claim === "popup" && q.type !== "talk") { const b = mk("button", "mq-btn main", "รับรางวัล"); b.type = "button"; b.onclick = () => { deps.detail(q); close(); }; acts.appendChild(b); }
      else if (ready) acts.appendChild(mk("span", "mq-sub", `ไปส่งเควสที่ ${NPCS[q.turnIn]?.name ?? "NPC"}`));
      const go = mk("button", "mq-btn go", "เดินไปทำ"); go.type = "button"; go.onclick = () => { deps.focus(q.id); deps.navigate(q); close(); }; acts.appendChild(go);
    }
    detail.appendChild(acts);
  }

  function render() {
    const log = deps.log();
    const active = Object.keys(log.active).map((k) => QUESTS[k]).filter(Boolean);
    const done = log.done.map((k) => QUESTS[k]).filter(Boolean);
    const readyN = active.filter((q) => progressFrac(q, log, deps.inv).done && q.type !== "talk").length;
    tActive.replaceChildren(document.createTextNode("กำลังทำ"));
    if (readyN) tActive.appendChild(mk("span", "mq-badge", String(readyN)));
    tDone.textContent = `เสร็จแล้ว${done.length ? ` (${done.length})` : ""}`;
    tActive.classList.toggle("on", tab === "active"); tDone.classList.toggle("on", tab === "done");
    const shown = tab === "active" ? active : done;
    if (!selected || !shown.some((q) => q.id === selected)) {
      const mini = miniPickId();
      selected = (tab === "active" && mini && shown.some((q) => q.id === mini) ? mini : shown[0]?.id) ?? null;
    }
    list.replaceChildren();
    if (!shown.length) { const e = mk("div", "mq-empty"); e.innerHTML = tab === "active" ? "<b>ยังไม่มีเควส</b>คุยกับ NPC ที่มีเครื่องหมาย ! เหนือหัวเพื่อรับเควส" : "<b>ยังไม่มีเควสที่เสร็จ</b>"; list.appendChild(e); }
    for (const q of shown) {
      const f = progressFrac(q, log, deps.inv), ready = tab === "active" && f.done;
      const r = mk("button", `mq-row${q.id === selected ? " on" : ""}`); r.type = "button";
      r.appendChild(mk("b", "", q.name));
      const sm = mk("small", ready ? "ok" : "");
      sm.append(mk("span", "", objective(q)), mk("span", "", tab === "done" ? "✓" : ready ? (q.type === "talk" ? "ไปส่ง" : "พร้อมรับ") : q.type === "talk" ? "" : `${f.n}/${f.of}`));
      r.appendChild(sm);
      if (tab === "active" && q.type !== "talk") { const bar = mk("div", "mq-bar"), fill = mk("i"); fill.style.width = `${Math.round(Math.min(1, f.of ? f.n / f.of : 0) * 100)}%`; bar.appendChild(fill); r.appendChild(bar); }
      r.onclick = () => { selected = q.id; if (tab === "active") deps.focus(q.id); render(); };
      list.appendChild(r);
    }
    renderDetail(shown.find((q) => q.id === selected) ?? null);
  }

  // เปิด/ปิดตามแอตทริบิวต์ hidden (main.ts สลับ) · ขณะเปิดซ่อนจอยสติ๊กบนจอสัมผัส (body.qdrawer-open เหมือนลิ้นชักเดิม)
  new MutationObserver(() => { const open = !root.hidden; document.body.classList.toggle("qdrawer-open", open); if (open) render(); }).observe(root, { attributes: true, attributeFilter: ["hidden"] });
  if (!root.hidden) render();
  return { render, select(id: string | null) { selected = id; if (!root.hidden) render(); } };
}
