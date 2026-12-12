// ที่นี่แค่แสดงผลและส่งความตั้งใจ (ach_open / ach_equip) · server ตัดสินทุกอย่างแล้วส่ง ach_state กลับ
// รายการที่ซ่อน (ระบบในเกมยังไม่มี) ไม่แสดงและไม่นับในยอด X / Y (shared/achievements.ts ACH_VISIBLE) · หมวดที่ไม่มีรายการแสดงเลย = ไม่มีปุ่มกรอง
import "./achievementWindow.css";
import { ACH_BY_ID, ACH_CATEGORIES, ACH_RARITY_NAMES, ACH_VISIBLE, thaiShortDate, type AchDef, type AchWire } from "../../../shared/achievements";
import type { ClientMsg, ServerMsg } from "../../../shared/protocol";
import { plateHtml } from "./titlePlate";

export interface AchWindowDeps { send(m: ClientMsg): void; toast(text: string): void; name(): string; portrait(): string }
export interface AchWindowApi { handle(m: Extract<ServerMsg, { t: "ach_state" }>): void; open(): void; close(): void; toggle(): void; isOpen(): boolean }

const U = "/ui/achievement/", M = "/ui/mount/";
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const fmt = (n: number) => n.toLocaleString("en-US");
const iconUrl = (f: string) => `${U}icons/${f.replace(/\.png$/i, "")}.webp`;
const ttl = (a: AchDef, w = 150) => (a.plate ? plateHtml(a.plate, a.title, w) : `<span class="ach-tt ach-r${a.rarity}">「${esc(a.title)}」</span>`);   // ฉายาบอสดันเจี้ยน = ป้ายภาพ

export function createAchievementWindow(d: AchWindowDeps): AchWindowApi {
  document.getElementById("ach-ov")?.remove();
  const ov = document.createElement("div");
  ov.id = "ach-ov"; ov.hidden = true; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-modal", "true"); ov.setAttribute("aria-label", "ความสำเร็จ");
  ov.innerHTML = `<div class="ach-win">
    <div class="ach-plaque" style="background-image:url(${M}title_plaque.png)">ความสำเร็จ</div>
    <button type="button" class="ach-x" data-act="close" aria-label="ปิด" style="background-image:url(${M}btn_close.png)"></button>
    <div class="ach-hd">
      <div class="ach-pv"><img class="ach-pv-img" alt="" draggable="false"><div class="ach-np"></div></div>
      <div class="ach-cur"><small>ฉายาที่ใส่</small><div class="ach-cur-t"></div></div>
      <div class="ach-cnt"><div><b class="ach-cnt-n">0</b> <span>/ <i class="ach-cnt-t">0</i></span></div><small>ฉายาไว้โชว์ ไม่เพิ่มพลัง</small></div>
    </div>
    <div class="ach-chips" role="tablist"></div>
    <div class="ach-scroll"><div class="ach-grid"></div></div>
  </div>`;
  document.body.appendChild(ov);
  const $ = <T extends HTMLElement>(s: string) => ov.querySelector<T>(s)!;
  let st: AchWire | null = null, filter = "all";

  const done = (a: AchDef) => !!st && st.u[String(a.id)] !== undefined;
  const cur = (a: AchDef) => Math.min(a.goal, (a.metric && st?.m[a.metric]) || 0);
  const listOf = (k: string) => (k === "all" ? ACH_VISIBLE : k === "got" ? ACH_VISIBLE.filter(done) : ACH_VISIBLE.filter((a) => a.cat === k));

  function chips() {
    const tabs: [string, string, string | null][] = [["all", "ทั้งหมด", null], ["got", "ปลดแล้ว", null], ...ACH_CATEGORIES.filter((c) => ACH_VISIBLE.some((a) => a.cat === c.key)).map((c): [string, string, string | null] => [c.key, c.name, c.icon])];
    $(".ach-chips").innerHTML = tabs.map(([k, n, ic]) => {
      const L = listOf(k), dn = L.filter(done).length;
      return `<button type="button" class="ach-chip${filter === k ? " ach-on" : ""}" data-k="${k}" role="tab" aria-selected="${filter === k}">${ic ? `<img src="${iconUrl(ic)}" alt="">` : ""}${esc(n)} <em>${k === "got" ? dn : `${dn}/${L.length}`}</em></button>`;
    }).join("");
  }
  function head() {
    const eq = st?.eq != null ? ACH_BY_ID.get(st.eq) : undefined;
    $(".ach-cur-t").innerHTML = eq ? ttl(eq) : '<span class="ach-none">ยังไม่ได้ใส่ฉายา</span>';
    $(".ach-np").innerHTML = (eq ? (eq.plate ? `<div>${plateHtml(eq.plate, eq.title, 170)}</div>` : `<div class="ach-tt ach-r${eq.rarity}">「${esc(eq.title)}」</div>`) : "") + `<div class="ach-nm">${esc(d.name())}</div>`;
    $(".ach-cnt-n").textContent = String(ACH_VISIBLE.filter(done).length);
    $(".ach-cnt-t").textContent = String(ACH_VISIBLE.length);
  }
  function grid() {
    const L = listOf(filter).slice();
    const pct = (a: AchDef) => cur(a) / a.goal;
    L.sort((x, y) => Number(done(y)) - Number(done(x)) || (done(x) ? 0 : pct(y) - pct(x)) || x.id - y.id);
    $(".ach-grid").innerHTML = L.length ? L.map((a) => {
      const ok = done(a), eq = st?.eq === a.id, lim = a.rarity === 4, c = cur(a);
      return `<div class="ach-card${ok ? "" : " ach-lock"}${eq ? " ach-eq" : ""}${lim ? " ach-lim" : ""}${a.plate ? " ach-pl" : ""}">
        ${a.plate ? "" : `<img class="ach-ic" src="${iconUrl(a.icon)}" alt="">`}
        <div class="ach-body"><div class="ach-nm2">${esc(a.name)}${lim ? '<span class="ach-lim-tag">CBT</span>' : ""}</div>
        <div class="ach-cd">${esc(a.cond)}${lim ? " · หมดช่วงแล้วรับไม่ได้อีก" : ""}</div>
        ${a.plate ? `<div class="ach-tl">${ttl(a, 190)}</div>` : `<div class="ach-tl">ฉายา ${ttl(a)} · <span class="ach-rk ach-r${a.rarity}">${ACH_RARITY_NAMES[a.rarity]}</span></div>`}
        ${ok ? `<div class="ach-dt">ปลดเมื่อ ${thaiShortDate(st!.u[String(a.id)])}</div>` : `<div class="ach-pb"><i style="width:${(c / a.goal) * 100}%"></i><span>${fmt(c)} / ${fmt(a.goal)}</span></div>`}</div>
        ${ok ? `<button type="button" class="ach-bt${eq ? " ach-off" : ""}" data-id="${a.id}">${eq ? "ถอดฉายา" : "ใส่ฉายา"}</button>` : ""}
      </div>`;
    }).join("") : '<div class="ach-empty">ยังไม่มีฉายาในหมวดนี้</div>';
  }
  const render = () => { if (!ov.hidden) { chips(); head(); grid(); } };

  ov.addEventListener("click", (e) => {
    const t = e.target as HTMLElement;
    if (t === ov || t.closest("[data-act=close]")) { api.close(); return; }
    const ch = t.closest<HTMLElement>(".ach-chip");
    if (ch) { filter = ch.dataset.k ?? "all"; chips(); grid(); $(".ach-scroll").scrollTop = 0; return; }
    const b = t.closest<HTMLButtonElement>(".ach-bt");
    if (b && st) { const id = Number(b.dataset.id); d.send({ t: "ach_equip", id: st.eq === id ? null : id }); }
  });
  ov.addEventListener("keydown", (e) => { e.stopPropagation(); if (e.key === "Escape") api.close(); });
  ov.addEventListener("keyup", (e) => e.stopPropagation());
  window.addEventListener("keydown", (e) => { if (e.key === "Escape" && !ov.hidden) api.close(); });

  const api: AchWindowApi = {
    handle(m) {
      const prev = st?.eq ?? null;
      st = m.s;
      if (ov.hidden) return;
      render();
      if (prev !== st.eq) { const a = st.eq != null ? ACH_BY_ID.get(st.eq) : undefined; d.toast(a ? `ใส่ฉายา「${a.title}」` : "ถอดฉายาแล้ว"); }
    },
    open() {
      ov.hidden = false;
      const img = $<HTMLImageElement>(".ach-pv-img"), src = d.portrait();
      if (img.getAttribute("src") !== src) img.src = src;
      render(); $(".ach-scroll").scrollTop = 0;
      d.send({ t: "ach_open" });
    },
    close() { ov.hidden = true; },
    toggle() { if (ov.hidden) api.open(); else api.close(); },
    isOpen: () => !ov.hidden,
  };
  return api;
}
