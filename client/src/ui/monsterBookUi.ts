// สมุดมอนสเตอร์ & ดรอป: เปิดจากปุ่มในหน้าต่างแผนที่โลก · แท็บตามแมพ (แมพที่อยู่เปิดก่อน) · การ์ดมอน: เลเวล/HP/ATK/EXP/เบี้ย/ธาตุ + โอกาสดรอป
import { buildMonsterBook, fmtChance } from "../../../shared/monsterBook";

const EL_TH: Record<string, string> = { fire: "ไฟ", water: "น้ำ", wind: "ลม", earth: "ดิน", light: "แสง", dark: "มืด" };
const CSS = `
#mbook-ov { position: fixed; inset: 0; z-index: 61; display: grid; place-items: center; background: rgba(0,0,0,.6); }
#mbook-ov[hidden] { display: none; }
#mbook-ov .mb { width: min(640px, calc(100vw - 16px)); max-height: calc(100dvh - 20px); display: flex; flex-direction: column; border-radius: 14px; border: 2px solid var(--gold, #e9b949); outline: 1px solid var(--gold-deep, #9a6a1c); outline-offset: -6px; box-shadow: 0 16px 40px rgba(0,0,0,.6); background: radial-gradient(ellipse at 50% 0%, rgba(233,185,73,.12), transparent 55%), linear-gradient(180deg, var(--lacquer-2, #2a140e), var(--lacquer, #1a0d0a)); color: var(--ink, #fbf1dc); font-family: var(--font, sans-serif); }
#mbook-ov h2 { font-family: var(--font-title, inherit); font-weight: 700; margin: 0; padding: 12px 14px 4px; font-size: 19px; text-align: center; color: var(--gold-lite, #ffe39a); }
#mbook-ov .tabs { display: flex; gap: 6px; padding: 6px 10px; overflow-x: auto; }
#mbook-ov .tabs button { flex: none; min-height: 40px; padding: 0 12px; border-radius: 8px; border: 1px solid var(--gold-deep, #9a6a1c); background: rgba(255,255,255,.06); color: var(--ink, #fbf1dc); font: inherit; font-size: 13px; cursor: pointer; }
#mbook-ov .tabs button.on { border-color: var(--gold-lite, #ffe39a); background: rgba(255,216,74,.2); color: var(--gold-lite, #ffe39a); }
#mbook-ov .list { overflow: auto; padding: 4px 10px 10px; display: grid; gap: 8px; }
#mbook-ov .card { padding: 8px 10px; border-radius: 10px; border: 1px solid var(--gold-deep, #9a6a1c); background: rgba(255,255,255,.05); font-size: 13px; line-height: 1.45; }
#mbook-ov .card.boss { border-color: #ff9a2e; }
#mbook-ov .card b { font-size: 15px; color: var(--gold-lite, #ffe39a); } #mbook-ov .card .tag { margin-left: 6px; padding: 0 6px; border-radius: 6px; background: #7a2a2a; font-size: 11px; }
#mbook-ov .st { opacity: .9; } #mbook-ov .dr { margin-top: 4px; padding-top: 4px; border-top: 1px dashed var(--gold-deep, #9a6a1c); }
#mbook-ov .dr div { display: flex; justify-content: space-between; gap: 8px; } #mbook-ov .dr small { opacity: .65; }
#mbook-ov .foot { padding: 8px 10px; } #mbook-ov .foot button { width: 100%; min-height: 44px; border-radius: 10px; border: 1px solid var(--gold, #e9b949); background: rgba(0,0,0,.35); color: var(--ink, #fbf1dc); font: inherit; cursor: pointer; }
@media (max-width: 560px), (max-height: 500px) { #mbook-ov .mb { width: calc(100vw - 8px - env(safe-area-inset-left) - env(safe-area-inset-right)); max-height: calc(100dvh - 8px - env(safe-area-inset-top) - env(safe-area-inset-bottom)); } #mbook-ov .card { font-size: 12px; } #mbook-ov h2 { font-size: 16px; padding-top: 8px; } }
#mbook-open { margin: 6px 8px; min-height: 40px; padding: 0 14px; border-radius: 10px; border: 1px solid var(--gold, #e9b949); background: rgba(60,30,8,.8); color: #ffe9a8; font: inherit; cursor: pointer; }
`;

export function mountMonsterBook(opts: { host: HTMLElement; currentMap: () => string }) {
  const st = document.createElement("style"); st.textContent = CSS; document.head.appendChild(st);
  const book = buildMonsterBook();
  const ov = document.createElement("div"); ov.id = "mbook-ov"; ov.hidden = true; document.body.appendChild(ov);
  const esc = (s: string) => s.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]!);
  let cur = 0;
  const render = () => {
    const g = book[cur];
    ov.innerHTML = `<div class="mb" role="dialog" aria-label="สมุดมอนสเตอร์"><h2>สมุดมอนสเตอร์ &amp; ดรอป</h2>
      <div class="tabs">${book.map((b, i) => `<button type="button" data-i="${i}" class="${i === cur ? "on" : ""}">${esc(b.map)} <small>Lv.${b.lo}–${b.hi}</small></button>`).join("")}</div>
      <div class="list">${g ? g.mobs.map((m) => `<div class="card${m.boss ? " boss" : ""}"><b>${esc(m.name)}</b> Lv.${m.level}${m.boss ? '<span class="tag">บอส</span>' : ""}${m.element ? ` · ธาตุ${EL_TH[m.element] ?? m.element}` : ""}
        <div class="st">HP ${m.hp.toLocaleString("en-US")} · ATK ${m.atk} · EXP ${m.exp.toLocaleString("en-US")} · เบี้ย ${m.money[0] === m.money[1] ? m.money[0] : `${m.money[0]}–${m.money[1]}`}</div>
        <div class="dr">${m.drops.length ? m.drops.map((d) => `<div><span>${esc(d.label)}${d.note ? ` <small>${esc(d.note)}</small>` : ""}</span><b>${d.text ? esc(d.text) : fmtChance(d.chance)}</b></div>`).join("") : "<small>ไม่มีของดรอป</small>"}</div></div>`).join("") : ""}</div>
      <div class="foot"><button type="button" data-a="close">ปิด</button></div></div>`;
  };
  ov.addEventListener("click", (e) => {
    const t = e.target as HTMLElement, tab = t.closest<HTMLElement>("[data-i]");
    if (t === ov || t.dataset.a === "close") ov.hidden = true;
    else if (tab) { cur = Number(tab.dataset.i); render(); }
  });
  const open = () => {
    const i = book.findIndex((b) => b.map === opts.currentMap());
    if (i >= 0) cur = i;
    render(); ov.hidden = false;
  };
  const btn = document.createElement("button"); btn.type = "button"; btn.id = "mbook-open"; btn.textContent = "สมุดมอนสเตอร์ & ดรอป";
  btn.addEventListener("click", open);
  opts.host.appendChild(btn);
  return { open };
}
