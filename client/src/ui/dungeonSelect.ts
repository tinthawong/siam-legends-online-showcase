// หน้าเลือกดันเจี้ยน (ดีไซน์ผู้ใช้ art/dungeon/ui_pack · 2026-10-21): รายการซ้าย · แผงภาพบอส + เลเวลเข้า/บอส/รางวัล · ปุ่มระดับ · ปุ่มเข้าดันเจี้ยน
// ข้อมูลจริงจาก shared/dungeon.ts (ไม่ใช้ค่าจำลองในแพ็ก: เลเวล/ตั๋ว/รอบรายวัน) · ไม่จำกัดรอบ = ช่องข้างปุ่มระดับแสดงเลเวลเข้าแทนจำนวนครั้ง
// แท็บ "หาปาร์ตี้" = หน้าห้องปาร์ตี้เดิม (dungeonWindow) ของดันเจี้ยนที่เลือก · "สถิติการเคลียร์" ยังไม่มีระบบเก็บสถิติ
// "หอกระจกราชสีห์" = ช่องล็อก เร็ว ๆ นี้ (ผู้ใช้เลือก) · CSS จากต้นแบบ client/src/ui/dungeonSelectMarkup.ts (tools/import_dungeon_ui.py)
import { DGS_CSS } from "./dungeonSelectMarkup";
import { DUNGEON_DEFS, DUNGEON_STONE_RED_PCT, TIER_STONES_REMOVED } from "../../../shared/dungeon";

const P = "/ui/dungeon/v2/";
interface Dg { id: string; name: string; boss: string; tiers: { label: string; lv: number; reward?: string }[]; bg: string; img?: string; splash?: boolean; nw?: boolean; lock?: boolean; soon?: boolean; thumb: string }
export interface DungeonSelectDeps {
  level: () => number;
  /** เข้าคนเดียว (dg = mirror/tiger · diff = ป้ายระดับ) */
  onEnter: (dg: string, diff: string) => void;
  /** หน้าห้องปาร์ตี้ของดันเจี้ยนนี้ */
  onFind: (dg: string) => void;
  onQuick: () => void;
  toast: (t: string) => void;
}

export function mountDungeonSelect(deps: DungeonSelectDeps) {
  const st = document.createElement("style");
  st.textContent = DGS_CSS + `#dgs{position:fixed;inset:0;z-index:1900;overflow:auto;background:#0009!important;padding-block:18px 26px}#dgs[hidden]{display:none}#dgs .win{border-image-source:url(${P}frame_window.webp)}#dgs .rb{--rbn:url(${P}ribbon_title.webp)}#dgs .xb{--xb:url(${P}btn_close_round.png)}#dgs{--gem:url(${P}icon_gem.png);--bar:url(${P}scroll_bar_gold.png)}#dgs .note{display:none}#dgs .rw{margin:2px 0 0;font:600 11.5px/1.5 Sarabun;color:#ffe9a8;text-shadow:0 1px 2px #000}@media (max-width:600px){#dgs .sr{flex-direction:column;gap:4px;padding-bottom:8px}#dgs .sr .pill{position:static;transform:none}}`;
  document.head.appendChild(st);
  if (!document.getElementById("dg-font")) { const l = document.createElement("link"); l.id = "dg-font"; l.rel = "stylesheet"; l.href = "https://fonts.googleapis.com/css2?family=Pridi:wght@500;600;700&family=Sarabun:wght@400;500;600;700;800&display=swap"; document.head.appendChild(l); }
  const root = document.createElement("div"); root.id = "dgs"; root.hidden = true; root.setAttribute("role", "dialog"); root.setAttribute("aria-label", "เลือกดันเจี้ยน");
  root.innerHTML = `<main><div class="win" id="dgs-win"><button class="xb" data-a="close" aria-label="ปิด"></button><div class="sr"><div class="rb"><h1>เลือกดันเจี้ยน</h1></div><button class="pill" data-a="auto">🔗 จับคู่อัตโนมัติ</button></div><div class="tabs" role="tablist" data-r="tabs"></div><div class="body" data-r="body"></div></div></main><div class="toast" data-r="toast" role="status"></div>`;
  document.body.appendChild(root);
  const q = (s: string) => root.querySelector<HTMLElement>(s)!;

  const M = DUNGEON_DEFS.mirror, T = DUNGEON_DEFS.tiger;
  const DG: Dg[] = [
    { id: "mirror", name: M.name, boss: "จอมพลออร์คผลึกกระจก · บอสเปลี่ยนร่าง 6 ธาตุ", tiers: M.tiers.map((t) => ({ label: t.label, lv: t.minLevel })), bg: `${P}banner_maya.webp`, img: `${P}thumb_maya.webp`, thumb: `${P}thumb_maya.webp` },
    { id: "tiger", name: T.name, boss: "เจ้าพยัคฆ์ยันต์ทอง", nw: true, splash: true, bg: `${P}tiger_splash.webp`, thumb: `${P}thumb_tiger.webp`,
      tiers: T.tiers.filter((t) => t.open).map((t) => ({ label: t.label, lv: t.minLevel, reward: t.reward ? (TIER_STONES_REMOVED ? `${t.reward.money.toLocaleString("en-US")} เบี้ย + โอกาสหินแดง ${DUNGEON_STONE_RED_PCT}%` : `หินสีคละ ${t.reward.count} เม็ด (T${t.reward.tMin}–T${t.reward.tMax}) + ${t.reward.money.toLocaleString("en-US")} เบี้ย`) : undefined })) },
    { id: "lion", name: "หอกระจกราชสีห์", boss: "ราชสีห์แก้วเรือง", tiers: [], bg: `${P}banner_lion.webp`, thumb: `${P}thumb_lion.webp`, soon: true },
  ];
  for (let i = 0; i < 8; i++) DG.push({ id: "l" + i, name: "???", boss: "", tiers: [], bg: "", thumb: "", lock: true });
  const S = { tab: 0, dg: "tiger", diff: "ง่าย" as string };
  const cur = () => DG.find((d) => d.id === S.dg)!;
  const esc = (t: unknown) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
  let tt = 0;
  const toast = (t: string) => { const e = q('[data-r="toast"]'); e.textContent = t; e.classList.add("on"); clearTimeout(tt); tt = window.setTimeout(() => e.classList.remove("on"), 1700); };

  const list = () => DG.map((d) => d.lock ? `<div class="r lock" aria-disabled="true"><b>${d.name}</b><span class="pt">🔒</span></div>`
    : `<button class="r${d.soon ? " lock" : ""}" data-d="${d.id}" aria-pressed="${S.dg === d.id}">${d.nw ? '<span class="nw">ใหม่</span>' : d.soon ? '<span class="nw">เร็ว ๆ นี้</span>' : ""}<b>${esc(d.name)}</b><span class="pt"><img src="${d.thumb}" alt=""></span></button>`).join("");
  function main(): string {
    const d = cur(), lv = deps.level();
    if (!d.tiers.some((t) => t.label === S.diff)) S.diff = d.tiers[0]?.label ?? "";
    const tier = d.tiers.find((t) => t.label === S.diff);
    const lvs = d.tiers.map((t) => `${t.label} ${t.lv}`).join(" / ");
    const row = (t: { label: string; lv: number }) => `<div class="dr"><button class="db" data-df="${esc(t.label)}" aria-pressed="${S.diff === t.label}">${esc(t.label)}</button><span class="cn" title="เลเวลเข้า">${t.lv}</span></div>`;
    const ok = !!tier && lv >= tier.lv;
    return `<div class="pn ${d.splash ? "sp" : ""}" style="background-image:url(${d.bg})">${d.splash || !d.img ? "" : `<img class="boss" src="${d.img}" alt="${esc(d.boss)}">`}
      <div class="nm"><h2>${esc(d.name)}</h2><p><b>เลเวลเข้า :</b> ${lvs}<br><b>เควสก่อนหน้า :</b> -<br><b>วัสดุเข้า :</b> ไม่ต้องใช้ · เข้าได้ไม่จำกัด<br><b>บอส :</b> ${esc(d.boss)}</p>${tier?.reward ? `<p class="rw"><b>รางวัล (${esc(tier.label)}) :</b> ${esc(tier.reward)} · ไม่ให้ EXP</p>` : ""}</div>
      <div class="dbox"><div class="dl">ระดับ</div>${d.tiers.map(row).join("")}</div>
      <button class="go" data-a="go" ${ok ? "" : 'style="filter:grayscale(.6)"'}>${ok ? "เข้าดันเจี้ยน »" : `ต้องเลเวล ${tier?.lv ?? "-"}`}</button></div>`;
  }
  const stats = () => `<div class="sub"><h3>สถิติการเคลียร์</h3><p style="margin:0;color:var(--ink2)">ยังไม่มีระบบบันทึกสถิติการเคลียร์ (เร็ว ๆ นี้)</p></div>`;
  function render() {
    q('[data-r="tabs"]').innerHTML = ["เข้าดันเจี้ยน", "หาปาร์ตี้", "สถิติการเคลียร์"].map((t, i) => `<button class="tab" role="tab" aria-selected="${S.tab === i}" data-i="${i}">${t}</button>`).join("");
    const sc = root.querySelector<HTMLElement>(".list"), y = sc ? sc.scrollTop : 0;
    q('[data-r="body"]').innerHTML = `<div class="lw"><button class="arr" data-a="up" aria-label="เลื่อนขึ้น">▲</button><div class="list" data-r="ls">${list()}</div><button class="arr" data-a="dn" aria-label="เลื่อนลง">▼</button></div>${S.tab === 0 ? main() : stats()}`;
    const ls = q('[data-r="ls"]'); ls.scrollTop = y; thumb(); ls.addEventListener("scroll", thumb);
  }
  function thumb() {
    const l = root.querySelector<HTMLElement>('[data-r="ls"]'); if (!l) return; const lw = l.parentElement!;
    let tr = lw.querySelector<HTMLElement>(".tr"); if (!tr) { tr = document.createElement("div"); tr.className = "tr"; tr.innerHTML = '<div class="th"></div>'; lw.appendChild(tr); }
    const th = tr.firstChild as HTMLElement, H = tr.clientHeight, r = l.clientHeight / Math.max(1, l.scrollHeight), h = Math.max(30, H * r);
    th.style.height = h + "px"; th.style.top = ((H - h) * (l.scrollTop / Math.max(1, l.scrollHeight - l.clientHeight))) + "px";
  }
  root.addEventListener("click", (e) => {
    const t = e.target as HTMLElement;
    if (t === root || t.closest("main") === t) { close(); return; }
    const b = t.closest<HTMLElement>("button"); if (!b) return;
    const a = b.dataset.a;
    if (a === "close") { close(); return; }
    if (a === "auto") { close(); deps.onQuick(); return; }
    if (a === "up") { q('[data-r="ls"]').scrollBy(0, -86); return; }
    if (a === "dn") { q('[data-r="ls"]').scrollBy(0, 86); return; }
    if (b.dataset.i !== undefined) { const i = +b.dataset.i; if (i === 1) { close(); deps.onFind(cur().soon ? "tiger" : S.dg); return; } S.tab = i; render(); return; }
    if (b.dataset.d) { const d = DG.find((x) => x.id === b.dataset.d)!; if (d.soon) { toast(`${d.name} · เร็ว ๆ นี้`); return; } S.dg = d.id; render(); return; }
    if (b.dataset.df) { S.diff = b.dataset.df; render(); return; }
    if (a === "go") {
      const d = cur(), tier = d.tiers.find((x) => x.label === S.diff);
      if (!tier) return;
      if (deps.level() < tier.lv) { toast(`ต้องเลเวล ${tier.lv} ขึ้นไป`); return; }
      close(); deps.onEnter(d.id, tier.label);
    }
  });
  root.addEventListener("keydown", (e) => { e.stopPropagation(); if (e.key === "Escape") close(); });
  const close = () => { root.hidden = true; };
  return { open() { S.tab = 0; root.hidden = false; render(); }, close, isOpen: () => !root.hidden };
}
