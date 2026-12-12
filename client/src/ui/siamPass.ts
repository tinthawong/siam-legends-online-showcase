// หน้าต่าง Siam Pass (แพ็ก siam_pass/design-reference.html · ผู้ใช้สั่ง 2026-11-01) · คลาส spass- ใต้ #spass-ov
// ที่นี่แค่แสดงผลจากสถานะที่ server ส่ง (spass_state) และส่งคำขอ (spass_claim / spass_claim_all / spass_mission / spass_buy / spass_buy_lv)
// ตารางรางวัล/ภารกิจ/ราคาอ่านจาก shared/siamPass.ts (ไฟล์เดียวกับ server) · ไม่มีตัวเลขสมมติในหน้านี้
import "./siamPass.css";
import type { ClientMsg, ServerMsg } from "../../../shared/protocol";
import { ITEMS, slotIcon } from "../../../shared/items";
import { MALL_PRODUCTS } from "../../../shared/mallConfig";
import { nameplateByItem } from "../../../shared/mallConfig";
import {
  SPASS_DAILY_PREM_MULT, SPASS_PLUS_NAMEPLATE_ITEM, SPASS_PLUS_PRICE, SPASS_PLUS_SKIP, SPASS_PREM_PRICE, SPASS_TIERS, SPASS_TIER_PRICE, SPASS_TIER_PTS,
  spRare, spRewardName, spRewardReady, spRewards, spWingName, type SpCat, type SpLane, type SpReward, type SpassView,
} from "../../../shared/siamPass";
import S2 from "../../../shared/data/siam_pass_s2.json";
import { openSpwTry } from "./spassWingTry";
import { openSpassTry, spTryTabOf } from "./spassTry";
import { mountLiveIcons } from "../weaponSkin/rewardIcon";
import type { CharFrameFn } from "./wingPreview";

type SpMsg = Extract<ServerMsg, { t: "spass_state" | "spass_got" | "spass_err" }>;
export interface SiamPassDeps { send(m: ClientMsg): void; toast(text: string): void; gold(): number | null; /** ท่ายืนตัวเรา (ปุ่มลองใส่ปีกขั้น 50) */ charFrame?: CharFrameFn }
export interface SiamPassApi { handle(m: SpMsg): void; open(): void; close(): void; toggle(): void; isOpen(): boolean }

const A = "/ui/spass/";
const fmt = (n: number) => Math.round(n).toLocaleString("en-US");
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const GOLD_IC = "/ui/gold/gold_128.png", BIA_IC = "/ui/questbook2/cowrie.webp", WING_IC = `${A}icons/wing_phoenix_preview.webp`, TURTLE_IC = `${A}turtle.webp`;
const SPW_ART = "/sprites/wings/spass/red_hi.webp";
const MS_ICON: Record<string, string> = { mi_login: "mi_login", mi_hunt: "mi_hunt", mi_skill: "mi_skill", mi_enh: "mi_enh", mi_party: "mi_party", mi_tower: "mi_tower", mi_dungeon: "mi_dungeon", mi_boss: "mi_boss", mi_craft: "mi_craft", mi_fish: "mi_fish", mi_mine: "mi_mine", mi_heart: "mi_heart" };
const reqId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;

const SW2_ART = "/ui/spass/s2/wing.webp";   // ปีกสายน้ำ (ฤดู 2): ภาพปีกเต็มสีครามน้ำลึก
function rwIcon(r: SpReward, wing: string | null, sid = 1): { src: string; px: boolean } {
  if (r.kind === "gold") return { src: GOLD_IC, px: false };
  if (r.kind === "money") return { src: BIA_IC, px: false };
  if (r.kind === "turtle") return { src: TURTLE_IC, px: true };
  if (r.kind === "wing") { const d = wing ? ITEMS[wing] : undefined; return d ? { src: sid === 2 ? SW2_ART : SPW_ART, px: false } : { src: WING_IC, px: true }; }   // ปีกหงส์เพลิง: ภาพปีกเต็ม (สีแดง) แทนไอคอน 64 px
  const d = ITEMS[r.item ?? ""]; return { src: slotIcon(d).iconUrl ?? "", px: !!d?.pixel };
}
const qtyText = (r: SpReward) => (r.kind === "turtle" || r.kind === "wing" ? "ถาวร" : `×${fmt(r.qty)}`);
/** ข้อความประจำฤดู (ปุ่มซื้อ/รายละเอียด) · ฤดู 2 อ่านจาก shared/data/siam_pass_s2.json */
function seasonInfo(sid: number): { tier1: string; colors: number; tk: { free: string; prem: string; plus: string }; hi: string; premGold: number } {
  const t1 = spRewards(1, "p", sid)[0];
  if (sid === 2) return { tier1: t1 ? spRewardName(t1, sid) : "", colors: S2.wings.colors.length, tk: { free: "/ui/spass/s2/tk_free.webp", prem: "/ui/spass/s2/tk_prem.webp", plus: "/ui/spass/s2/tk_prem.webp" },
    hi: "การ์ดปลาอานนท์มหานที สกินอาวุธคลื่นมหานที สัตว์เลี้ยงปลาตะเพียนทองน้อย กรอบชื่อสายน้ำ ฉายาเจ้ามหานที หินแดง และอื่น ๆ", premGold: S2.totals.premiumGold };
  return { tier1: t1 ? spRewardName(t1, sid) : "", colors: 6, tk: { free: `${A}icons/tk_free.webp`, prem: `${A}icons/tk_prem.webp`, plus: `${A}icons/tk_premplus.webp` }, hi: "หินแดง ยันต์ล็อครีออฟ ยันต์ย้ายตีบวกม่วง ยันต์ถอดการ์ด ยันต์ถอดธาตุ ทอง และอื่น ๆ", premGold: 0 };
}

/** มูลค่าโดยประมาณของแถวพรีเมียม (ทองในแถว + ราคาร้านทองของไอเทมที่ขายแยก) */
function premiumValue(sid: number): number {
  let v = 0;
  for (let t = 1; t <= SPASS_TIERS; t++) for (const r of spRewards(t, "p", sid)) {
    if (r.kind === "gold") v += r.qty;
    else if (r.kind === "item" && r.item) {
      const base = r.item.replace(/_cb$/, "");
      const pr = MALL_PRODUCTS.find((p) => p.grant.length === 1 && (p.grant[0].item === base || p.grant[0].item === r.item));
      if (pr) v += (pr.price / Math.max(1, pr.grant[0].count)) * r.qty;
    }
  }
  return Math.round(v / 10) * 10;
}

export function createSiamPass(d: SiamPassDeps): SiamPassApi {
  const ov = document.createElement("div"); ov.id = "spass-ov"; ov.hidden = true; document.body.appendChild(ov);
  let V: SpassView | null = null, skew = 0;   // skew = เวลา server − เวลาเครื่อง
  let tab: "rw" | SpCat = "rw", firstRender = true, lastEl: HTMLElement | null = null, timer = 0, toastT = 0, scrollX = -1;
  const $ = <T extends HTMLElement>(id: string) => ov.querySelector<T>(`#${id}`);
  const now = () => Date.now() + skew;

  const toast = (m: string) => { const t = ov.querySelector<HTMLElement>(".spass-toast"); if (!t) { d.toast(m); return; } t.textContent = m; t.classList.add("spass-on"); clearTimeout(toastT); toastT = window.setTimeout(() => t.classList.remove("spass-on"), 1900); };
  const flyAt = (el: Element | null, txt: string) => {
    if (!el) return; const r = el.getBoundingClientRect(), f = document.createElement("div"); f.className = "spass-float"; f.textContent = txt;
    f.style.left = `${r.left + r.width / 2 - 30}px`; f.style.top = `${r.top}px`; ov.appendChild(f); setTimeout(() => f.remove(), 1100);
  };
  const dur = (ms: number) => {
    ms = Math.max(0, ms); const dd = Math.floor(ms / 86_400_000), h = Math.floor(ms / 3_600_000) % 24, m = Math.floor(ms / 60_000) % 60, s = Math.floor(ms / 1000) % 60;
    return dd > 0 ? `${dd} วัน ${h} ชม.` : `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };
  const prem = () => (V?.prem ?? 0) > 0;
  const sid = () => V?.sid || 1;
  const rwName = (r: SpReward) => spRewardName(r, sid());
  const gold = () => V?.gold ?? d.gold();

  type CellSt = "got" | "lockl" | "lockp" | "soon" | "ready";
  const cellState = (t: number, lane: SpLane): CellSt => {
    const v = V!;
    if ((lane === "f" ? v.f : v.p).includes(t)) return "got";
    if (t > v.tier) return "lockl";
    if (lane === "p" && !prem()) return "lockp";
    if (!spRewardReady(t, lane, sid())) return "soon";
    return "ready";
  };
  const readyCount = () => { if (!V?.on) return 0; let n = 0; for (let t = 1; t <= SPASS_TIERS; t++) for (const l of ["f", "p"] as const) if (cellState(t, l) === "ready") n++; return n; };
  const msReady = (cat: SpCat) => (V?.on ? V.missions.filter((m) => m.cat === cat && !m.c && m.n >= m.need).length : 0);

  // ---------- ส่วนหัว ----------
  function headerHtml(): string {
    const v = V!, top = v.tier >= SPASS_TIERS;
    const tm = v.on ? `⏳ เหลือ <b id="spass-tm">${dur(v.end - now())}</b>` : v.nextStart ? `เริ่ม <b id="spass-tm">${dur(v.nextStart - now())}</b>` : "ยังไม่มีฤดูกาลเปิด";
    if (v.sid === 2) {   // ฤดู 2: ภาพหัวปลาอานนท์ (ปลาซ้าย ว่างกลางวางเกจ) + ป้ายโลโก้ขวาบน เขียน "Siam Pass" / "ฤดูกาล 2" ด้วยโค้ด
      return `<section class="spass-hero spass-s2h">
      <div class="spass-s2pl"><div class="spass-s2plq"><span><b>Siam Pass</b><small>ฤดูกาล ${v.sid}</small></span></div><span class="spass-s2nm">${esc(v.name)}</span><span class="spass-tm">${tm}</span></div>
      <div class="spass-lvbox"><div class="spass-lvb" id="spass-lvb"><div><small>ขั้น</small><b>${v.tier}</b></div></div>
        <div class="spass-xp"><div class="spass-t"><span>${top ? "ถึงขั้นสูงสุดแล้ว" : `อีก ${fmt(SPASS_TIER_PTS - v.inTier)} แต้มถึงขั้น ${v.tier + 1}`}</span><span>${top ? "ตันแล้ว" : `${fmt(v.inTier)} / ${fmt(SPASS_TIER_PTS)}`}</span></div>
        <div class="spass-gauge"><div class="spass-gf" style="--w:${top ? 100 : (v.inTier / SPASS_TIER_PTS) * 100}%"></div></div>
        <div class="spass-hint">ทำภารกิจพาสเพื่อรับแต้ม ครบ ${fmt(SPASS_TIER_PTS)} แต้มขึ้น 1 ขั้น · สูงสุด ${SPASS_TIERS} ขั้น</div></div></div>
    </section>`;
    }
    return `<section class="spass-hero">
      <div class="spass-season"><small>${v.sid ? `ฤดูกาลที่ ${v.sid}` : "Siam Pass"}</small><div class="spass-logo"><h2>${esc(v.name || "Siam Pass")}</h2></div><span class="spass-tm">${tm}</span></div>
      <div class="spass-lvbox"><div class="spass-lvb" id="spass-lvb"><div><small>ขั้น</small><b>${v.tier}</b></div></div>
        <div class="spass-xp"><div class="spass-t"><span>${top ? "ถึงขั้นสูงสุดแล้ว" : `อีก ${fmt(SPASS_TIER_PTS - v.inTier)} แต้มถึงขั้น ${v.tier + 1}`}</span><span>${top ? "ตันแล้ว" : `${fmt(v.inTier)} / ${fmt(SPASS_TIER_PTS)}`}</span></div>
        <div class="spass-gauge"><div class="spass-gf" style="--w:${top ? 100 : (v.inTier / SPASS_TIER_PTS) * 100}%"></div></div>
        <div class="spass-hint">ทำภารกิจพาสเพื่อรับแต้ม ครบ ${fmt(SPASS_TIER_PTS)} แต้มขึ้น 1 ขั้น · สูงสุด ${SPASS_TIERS} ขั้น</div></div></div>
    </section>`;
  }
  function stripHtml(): string {
    const v = V!, p = v.prem, si = seasonInfo(sid());
    const pinfo = p || !v.on ? "" : `<div><img class="spass-tki" src="${si.tk.prem}" alt=""><span><b>Siam Pass พรีเมียม</b><br><span class="spass-v">มูลค่ารวมประมาณ ${fmt(premiumValue(sid()))} <img src="${GOLD_IC}" alt="ทอง"> · ซื้อ ${fmt(SPASS_PREM_PRICE)} <img src="${GOLD_IC}" alt="ทอง"></span></span></div>
      <button class="spass-big" data-act="buy">ซื้อ Siam Pass</button>
      <details><summary>ดูรายละเอียด</summary><ul><li>ปลดแถวพรีเมียม ${SPASS_TIERS} ขั้น รับย้อนหลังขั้นที่ผ่านมาแล้วได้ทันที</li><li>ขั้น 1: ${esc(si.tier1)}</li><li>ขั้น ${SPASS_TIERS}: ${esc(spWingName(sid()))} (ปีกถาวร${v.wing ? ` · สลับได้ ${si.colors} สี` : " · เร็ว ๆ นี้"})</li><li>${esc(si.hi)}</li><li>แต้มภารกิจรายวัน +${Math.round((SPASS_DAILY_PREM_MULT - 1) * 100)}%</li><li>ซื้อได้ครั้งเดียวต่อฤดูกาล รางวัลที่ถึงขั้นแล้วแต่ไม่ได้กดรับ จะส่งเข้าจดหมายเมื่อจบฤดูกาล</li></ul></details>`;
    const pb = `<img src="${p === 2 ? si.tk.plus : p ? si.tk.prem : si.tk.free}" alt=""><span><b><span class="spass-lb">สถานะพาส :</span> ${p === 2 ? "Siam Pass พรีเมียม+" : p ? "Siam Pass พรีเมียม" : "พาสฟรี"}</b><em>${p ? "รับรางวัลได้ทั้งสองแถว" : "รับได้เฉพาะแถวฟรี"}</em></span>`;
    return `<div class="spass-strip"><div class="spass-pinfo">${pinfo}</div><div class="spass-pbox">${pb}</div></div>`;
  }
  function tabsHtml(): string {
    const b = (id: string, label: string, n: number) => `<button class="${tab === id ? "spass-on" : ""}" data-tab="${id}">${label} <span class="spass-dot" ${n ? "" : "hidden"}>${n}</span></button>`;
    return `<nav class="spass-tabs">${b("rw", "รางวัล", readyCount())}${b("d", '<span><span class="spass-lgo">ภารกิจ</span>รายวัน</span>', msReady("d"))}${b("w", '<span><span class="spass-lgo">ภารกิจ</span>รายสัปดาห์</span>', msReady("w"))}${b("s", '<span><span class="spass-lgo">ภารกิจ</span>ฤดูกาล</span>', msReady("s"))}</nav>`;
  }

  // ---------- แท็บรางวัล ----------
  function cellHtml(t: number, lane: SpLane): string {
    const rs = spRewards(t, lane, sid()), r = rs[0], st = cellState(t, lane), ms = t % 10 === 0;
    if (!r) return `<div class="spass-cell spass-${lane}"></div>`;
    const ic = rwIcon(r, V!.wing, sid()), tt = sid() === 2 ? spTryTabOf(r.item, r.kind === "wing") : null, names = rs.map((x) => `${rwName(x)} ${qtyText(x)}`).join(" + ");
    const tip = `${names}${st === "lockp" ? " · ต้องปลดล็อกพรีเมียม" : st === "lockl" ? ` · ปลดที่ขั้น ${t}` : st === "soon" ? " · เร็ว ๆ นี้" : ""}`;
    // ไอคอนของลองใส่ (ฤดู 2) = กดแล้วเปิดแท็บลองใส่ (ยกเว้นพร้อมรับ = รับรางวัล) · ป้าย "ลอง" เป็นปุ่มแยกข้างปุ่มช่อง (ไม่ซ้อน button ใน button) ห่อด้วย div ขนาดเท่าช่อง
    const cell = `<button class="spass-cell spass-${lane} spass-${st}${ms ? " spass-mst" : ""}" data-t="${t}" data-ln="${lane}"${tt ? ` data-tt="${tt}" style="cursor:pointer"` : ""} title="${esc(tip)}" aria-label="${esc(`ขั้น ${t} ${tip}`)}">${tt === "skin" ? `<canvas class="spass-live" width="108" height="108" data-wsk-live="tw_wave" role="img" aria-label="${esc(rwName(r))}"></canvas>` : `<img class="${ic.px ? "spass-px" : ""}" src="${ic.src}" alt="${esc(rwName(r))}">`}<span class="spass-q">${st === "soon" ? "เร็ว ๆ นี้" : qtyText(r)}</span>${rs.length > 1 ? `<span class="spass-n2">+${rs.length - 1}</span>` : ""}</button>`;
    return tt ? `<div style="position:relative;display:grid">${cell}<button type="button" class="spass-trytag" data-try="${tt}" style="border:0" title="ลองใส่" aria-label="ลองใส่ ${esc(rwName(r))}">ลอง</button></div>` : cell;
  }
  function rewardsHtml(): string {
    const v = V!, n = readyCount(), cols: string[] = [];
    for (let t = 1; t <= SPASS_TIERS; t++) cols.push(`<div class="spass-col${t <= v.tier ? " spass-done" : ""}${t === v.tier ? " spass-cur" : ""}" id="spass-c${t}"><div class="spass-lvn"><span>${t}</span></div>${cellHtml(t, "f")}${cellHtml(t, "p")}</div>`);
    const w = rwIcon({ kind: "wing", qty: 1 }, v.wing, sid()), si = seasonInfo(sid());
    return `<div class="spass-trbox"><span class="spass-crb"></span><span class="spass-glo"></span><div class="spass-trk">
      <div class="spass-lanes"><div></div><div class="spass-lane spass-f">ฟรี<small>ทุกคน</small></div><div class="spass-lane spass-p${prem() ? "" : " spass-lock"}">พรีเมียม<small>${prem() ? "ปลดแล้ว" : "ล็อกอยู่"}</small></div>
        <button class="spass-rbtn spass-bl" data-act="buylv" ${v.on && v.tier < SPASS_TIERS ? "" : "disabled"}><img src="${A}ui/buy_lv.webp" alt="">ซื้อขั้น</button></div>
      <div class="spass-mid"><div class="spass-scroll" id="spass-sc"><div class="spass-cols"><div class="spass-trline"><i style="width:${Math.max(0, v.tier ? (v.tier - 1) * 92 + 46 : 0)}px"></i></div>${cols.join("")}</div></div>
        <div class="spass-trnav"><div><button class="spass-rbtn spass-nv" data-go="1">◀<span class="spass-nl"> ขั้นแรก</span></button><button class="spass-rbtn spass-nv spass-gold" data-go="cur">ขั้นปัจจุบัน</button><button class="spass-rbtn spass-nv" data-go="${SPASS_TIERS}"><span class="spass-nl">ขั้น ${SPASS_TIERS} </span>▶</button></div></div></div>
      <aside class="spass-aside"><div class="spass-pv"${v.wing ? ' data-act="try" title="ลองใส่ปีก" style="cursor:pointer"' : ""}><span class="spass-tag">รางวัลขั้น ${SPASS_TIERS}</span><img src="${w.src}" alt="">${v.wing ? "" : '<span class="spass-soonb">เร็ว ๆ นี้</span>'}</div>
        <div class="spass-pvn"><b>${esc(spRewardName({ kind: "wing", qty: 1 }, sid()))}</b><span>ปีกถาวร (พรีเมียม)${v.wing ? ` · ${si.colors} สี` : ""}</span></div>${v.wing ? `<button class="spass-rbtn spass-tryb" data-act="try">${sid() === 2 ? "ลองใส่รางวัล" : "ลองใส่ปีก"}</button>` : ""}
        <div class="spass-clm"><span>พร้อมรับ ${n} รายการ</span><button class="spass-rbtn spass-grn" data-act="all" ${n ? "" : "disabled"}>รับทั้งหมด${n ? ` (${n})` : ""}</button></div></aside>
    </div></div>`;
  }
  const MT: Record<SpCat, string> = { d: "ภารกิจรายวัน", w: "ภารกิจรายสัปดาห์", s: "ภารกิจฤดูกาล" };
  const resetText = (cat: SpCat) => (cat === "d" ? `รีเซ็ตทุกวัน 04:00 · อีก ${dur(V!.resetD - now())}` : cat === "w" ? `รีเซ็ตทุกวันจันทร์ 04:00 · อีก ${dur(V!.resetW - now())}` : "ทำได้ถึงสิ้นฤดูกาล");
  function missionsHtml(cat: SpCat): string {
    const L = V!.missions.filter((m) => m.cat === cat), got = L.reduce((a, m) => a + (m.c ? m.pts : 0), 0), all = L.reduce((a, m) => a + m.pts, 0);
    const bonus = cat === "d" && prem();
    return `<div class="spass-trbox spass-ms"><span class="spass-crb"></span><span class="spass-glo"></span>
      <div class="spass-mhead"><span>${MT[cat]} · ได้แล้ว ${fmt(got)} / ${fmt(all)} แต้ม${bonus ? ` (พรีเมียม +${Math.round((SPASS_DAILY_PREM_MULT - 1) * 100)}%)` : ""}</span><small id="spass-reset">${resetText(cat)}</small></div>
      <div class="spass-mlist">${L.map((m) => {
        const ok = m.n >= m.need;
        return `<div class="spass-mc${m.c ? " spass-done" : ok ? " spass-ready" : ""}"><img class="spass-mic" src="${A}missions/${MS_ICON[m.icon] ?? "mi_hunt"}.webp" alt=""><b class="spass-mt" title="${esc(m.name)}">${esc(m.name)}</b><span class="spass-xpv"><img src="${A}icons/menu_siam_pass_small.webp" alt="">+${fmt(m.pts)}</span><div class="spass-pb"><i style="width:${Math.min(100, (m.n / m.need) * 100)}%"></i></div><span class="spass-pc">${fmt(Math.min(m.n, m.need))} / ${fmt(m.need)}</span><button class="spass-mbtn ${m.c ? "spass-d" : ok ? "spass-r" : "spass-no"}" data-m="${m.id}" ${ok && !m.c ? "" : "disabled"}>${m.c ? "รับแล้ว" : ok ? "รับ" : "<small>ไม่ครบ</small>"}</button></div>`;
      }).join("")}</div>
      <p class="spass-note2">ภารกิจนับอัตโนมัติขณะเล่น · กดรับแต้มแล้วแถบขั้นด้านบนจะเพิ่มทันที</p></div>`;
  }

  // ---------- วาด ----------
  const jumpTo = (t: number, smooth: boolean) => {
    const sc = $<HTMLElement>("spass-sc"), c = $<HTMLElement>(`spass-c${Math.max(1, Math.min(SPASS_TIERS, t))}`);
    if (!sc || !c) return;
    const step = c.offsetWidth + 8, left = Math.max(0, c.offsetLeft - Math.floor((sc.clientWidth / step - 1) / 2) * step);
    sc.scrollTo({ left: Math.round(left / step) * step, behavior: smooth ? "smooth" : "auto" });
  };
  function render() {
    if (ov.hidden) return;
    const keepY = ov.querySelector<HTMLElement>(".spass-inner")?.scrollTop ?? 0;
    const sc0 = $<HTMLElement>("spass-sc"); if (sc0) scrollX = sc0.scrollLeft;
    let body: string;
    if (!V) body = `<div class="spass-off">กำลังโหลด...</div>`;
    else body = `${headerHtml()}${stripHtml()}${tabsHtml()}<section>${!V.on ? `<div class="spass-trbox"><span class="spass-crb"></span><div class="spass-off">${V.nextStart ? `Siam Pass ${V.sid ? `ฤดูกาลที่ ${V.sid} ` : ""}เริ่ม ${new Date(V.nextStart).toLocaleString("th-TH", { timeZone: "Asia/Bangkok", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })} น.` : "ยังไม่มีฤดูกาลเปิดอยู่"}</div></div>` : tab === "rw" ? rewardsHtml() : missionsHtml(tab)}</section>`;
    const dlg = ov.querySelector(".spass-dlgbg");
    ov.innerHTML = `<div class="spass-win" role="dialog" aria-label="Siam Pass"><div class="spass-cream"></div><div class="spass-fr"></div><div class="spass-inner">${body}</div>
      <div class="spass-plaque">Siam Pass</div><button class="spass-close" data-act="close" aria-label="ปิด"></button></div><div class="spass-toast" role="status"></div>`;
    if (dlg) ov.querySelector(".spass-win")!.appendChild(dlg);   // หน้าซื้อที่เปิดค้างอยู่
    const inner = ov.querySelector<HTMLElement>(".spass-inner"); if (inner) inner.scrollTop = keepY;
    mountLiveIcons(ov, { scale: 2, bg: true });   // ไอคอนสกินอาวุธคลื่นมหานที (ขั้น 20 พรีเมียม) วาดสด · หยุดเองเมื่อพ้นจอ/ปิดหน้าต่าง
    if (V?.on && tab === "rw") requestAnimationFrame(() => { if (firstRender || scrollX < 0) jumpTo(V!.tier || 1, false); else { const sc = $<HTMLElement>("spass-sc"); if (sc) sc.scrollLeft = scrollX; } firstRender = false; });
  }
  const tick = () => {
    if (ov.hidden || !V) return;
    const tm = $<HTMLElement>("spass-tm"); if (tm) tm.textContent = dur((V.on ? V.end : V.nextStart ?? 0) - now());
    const rs = $<HTMLElement>("spass-reset"); if (rs && tab !== "rw") rs.textContent = resetText(tab);
    if (V.on && now() >= Math.min(V.resetD, V.end) + 1500 && !(tick as { asked?: boolean }).asked) { (tick as { asked?: boolean }).asked = true; d.send({ t: "spass_open" }); }   // ข้ามรอบรีเซ็ต: ขอสถานะใหม่
  };
  const bounce = () => { const b = $<HTMLElement>("spass-lvb"); if (!b) return; b.classList.remove("spass-up"); void b.offsetWidth; b.classList.add("spass-up"); };

  // ---------- pop-up รับรางวัล ----------
  function rewardPop(list: SpReward[], title: string) {
    const one = list.length === 1, w = V?.wing ?? null;
    const p = document.createElement("div"); p.className = `spass-rwp${one ? " spass-one" : ""}`;
    p.innerHTML = `<div class="spass-box" role="dialog" aria-label="${esc(title)}"><div class="spass-burst"></div><div class="spass-ttl">${esc(title)}</div><div class="spass-its">${list.map((r, i) => {
      const rare = spRare(r), ic = rwIcon(r, w, sid()), qt = r.kind === "turtle" || r.kind === "wing" ? "ถาวร" : fmt(r.qty);
      const sl = `<div class="spass-sl"><img src="${ic.src}" alt=""${ic.px ? ' style="image-rendering:pixelated"' : ""}>${rare ? '<span class="spass-nw">ใหม่</span>' : ""}<span class="spass-q">${qt.length > 3 || qt === "ถาวร" ? "" : "×"}${qt}</span></div>`;
      return `<div class="spass-it${rare ? " spass-rare" : ""}" style="animation-delay:${0.15 + i * 0.07}s">${one ? `<div class="spass-ped">${sl}</div>` : sl}<span class="spass-nm">${esc(rwName(r))}</span></div>`;
    }).join("")}</div><button class="spass-okb2">รับรางวัล</button></div>`;
    p.querySelector(".spass-okb2")!.addEventListener("click", () => p.remove());
    p.addEventListener("click", (e) => { if (e.target === p) p.remove(); });
    ov.appendChild(p);
  }

  // ---------- หน้าซื้อ ----------
  function closeDlg() { ov.querySelector(".spass-dlgbg")?.remove(); }
  function openBuy() {
    if (!V?.on || prem()) return;
    let pick: "p" | "pp" = "p";
    const bg = document.createElement("div"); bg.className = "spass-dlgbg";
    const draw = () => {
      const cost = pick === "p" ? SPASS_PREM_PRICE : SPASS_PLUS_PRICE, g = gold(), can = g === null || g >= cost;
      const back = (extra: number) => { let n = 0; for (let t = 1; t <= Math.min(SPASS_TIERS, V!.tier + extra); t++) if (!V!.p.includes(t) && spRewardReady(t, "p", sid())) n++; return n; };
      const si = seasonInfo(sid());
      const np = nameplateByItem(SPASS_PLUS_NAMEPLATE_ITEM)?.name ?? "กรอบชื่อ";
      bg.innerHTML = `<div class="spass-dlg" role="dialog" aria-label="ปลดล็อก Siam Pass พรีเมียม"><h3>ปลดล็อก Siam Pass พรีเมียม</h3><div class="spass-opts">
        <button class="spass-op${pick === "p" ? " spass-on" : ""}" data-o="p"><img class="spass-tki" src="${si.tk.prem}" alt=""><b>Siam Pass พรีเมียม</b><span class="spass-pr"><img src="${GOLD_IC}" alt="">${fmt(SPASS_PREM_PRICE)} ทอง</span><ul><li>ปลดแถวรางวัลพรีเมียมทั้ง ${SPASS_TIERS} ขั้น</li><li class="spass-hl">รับย้อนหลังได้ทันที ${back(0)} ขั้น</li><li>ขั้น 1: ${esc(si.tier1)}</li><li>แต้มภารกิจรายวัน +${Math.round((SPASS_DAILY_PREM_MULT - 1) * 100)}%</li></ul></button>
        <button class="spass-op${pick === "pp" ? " spass-on" : ""}" data-o="pp"><span class="spass-rib">คุ้มสุด</span><img class="spass-tki" src="${si.tk.plus}" alt=""><b>Siam Pass พรีเมียม+</b><span class="spass-pr"><img src="${GOLD_IC}" alt="">${fmt(SPASS_PLUS_PRICE)} ทอง</span><ul><li>ทุกอย่างของ Siam Pass พรีเมียม</li><li class="spass-hl">ข้ามทันที +${SPASS_PLUS_SKIP} ขั้น (เป็นขั้น ${Math.min(SPASS_TIERS, V!.tier + SPASS_PLUS_SKIP)})</li><li class="spass-hl">รับย้อนหลังได้ทันที ${back(SPASS_PLUS_SKIP)} ขั้น</li><li>${esc(np)}</li></ul></button></div>
        <p class="spass-note">${g === null ? "" : `มีทอง ${fmt(g)} · `}${can ? (g === null ? `ใช้ ${fmt(cost)} ทอง` : `ใช้ ${fmt(cost)} ทอง เหลือ ${fmt(g - cost)}`) : '<b class="spass-bad">ทองไม่พอ</b>'} · ซื้อได้ครั้งเดียวต่อฤดูกาล</p>
        <div class="spass-row"><button class="spass-nob" data-n>ยกเลิก</button><button class="spass-okb" data-y ${can ? "" : "disabled"}>ซื้อ ${fmt(cost)} ทอง</button></div></div>`;
    };
    bg.addEventListener("click", (e) => {
      const t = e.target as HTMLElement;
      if (t === bg || t.closest("[data-n]")) { bg.remove(); return; }
      const o = t.closest<HTMLElement>("[data-o]"); if (o) { pick = o.dataset.o === "pp" ? "pp" : "p"; draw(); return; }
      const y = t.closest<HTMLButtonElement>("[data-y]"); if (y && !y.disabled) { y.disabled = true; d.send({ t: "spass_buy", reqId: reqId(), plus: pick === "pp" }); bg.remove(); tab = "rw"; }
    });
    draw(); closeDlg(); ov.querySelector(".spass-win")?.appendChild(bg);
  }
  function openBuyLv() {
    if (!V?.on || V.tier >= SPASS_TIERS) return;
    let n = 1;
    const bg = document.createElement("div"); bg.className = "spass-dlgbg";
    const draw = () => {
      const max = SPASS_TIERS - V!.tier; n = Math.max(1, Math.min(max, n));
      const cost = n * SPASS_TIER_PRICE, g = gold(), can = g === null || g >= cost;
      bg.innerHTML = `<div class="spass-dlg" role="dialog" aria-label="ซื้อขั้น"><h3>ซื้อขั้น Siam Pass</h3><p class="spass-note" style="font-size:15px;color:var(--ink)">ขั้น ${V!.tier} ❯ <b>ขั้น ${V!.tier + n}</b> · ขั้นละ ${fmt(SPASS_TIER_PRICE)} ทอง</p>
        <div class="spass-row"><button class="spass-ghost" data-a="-1" aria-label="ลด">−</button><b style="font-size:22px;min-width:60px;text-align:center">${n}</b><button class="spass-ghost" data-a="1" aria-label="เพิ่ม">+</button><button class="spass-ghost" data-a="10">+10</button></div>
        <p class="spass-note">ใช้ ${fmt(cost)} ทอง${g === null ? "" : ` · มี ${fmt(g)}`} ${can ? "" : '<b class="spass-bad">ทองไม่พอ</b>'} · แต้มที่สะสมในขั้นปัจจุบันไม่หาย</p>
        <div class="spass-row"><button class="spass-nob" data-n>ยกเลิก</button><button class="spass-okb" data-y ${can ? "" : "disabled"}>ซื้อ ${n} ขั้น</button></div></div>`;
    };
    bg.addEventListener("click", (e) => {
      const t = e.target as HTMLElement;
      if (t === bg || t.closest("[data-n]")) { bg.remove(); return; }
      const a = t.closest<HTMLElement>("[data-a]"); if (a) { n += Number(a.dataset.a); draw(); return; }
      const y = t.closest<HTMLButtonElement>("[data-y]"); if (y && !y.disabled) { y.disabled = true; d.send({ t: "spass_buy_lv", reqId: reqId(), n }); bg.remove(); }
    });
    draw(); closeDlg(); ov.querySelector(".spass-win")?.appendChild(bg);
  }

  // ---------- ปุ่ม ----------
  ov.addEventListener("click", (e) => {
    const t = e.target as HTMLElement;
    if (t === ov) { api.close(); return; }
    if (t.closest(".spass-dlgbg") || t.closest(".spass-rwp")) return;
    const a = t.closest<HTMLButtonElement>("[data-act]");
    if (a?.dataset.act === "close") { api.close(); return; }
    if (!V) return;
    const tb = t.closest<HTMLElement>("[data-tab]"); if (tb) { tab = tb.dataset.tab as typeof tab; firstRender = true; render(); return; }
    const go = t.closest<HTMLElement>("[data-go]"); if (go) { jumpTo(go.dataset.go === "cur" ? V.tier || 1 : Number(go.dataset.go), true); return; }
    const tg = t.closest<HTMLElement>("[data-try]");
    if (tg) { openSpassTry(ov.querySelector<HTMLElement>(".spass-win")!, d.charFrame, tg.dataset.try as Parameters<typeof openSpassTry>[2]); return; }   // ลองใส่ของชิ้นนั้น (ฤดู 2)
    const c = t.closest<HTMLElement>(".spass-cell[data-t]");
    if (c) {
      const tier = Number(c.dataset.t), lane = c.dataset.ln as SpLane, st = cellState(tier, lane);
      if (c.dataset.tt && st !== "ready") openSpassTry(ov.querySelector<HTMLElement>(".spass-win")!, d.charFrame, c.dataset.tt as Parameters<typeof openSpassTry>[2]);   // ไอคอนของลองใส่ (ยังรับไม่ได้/รับแล้ว) = เปิดแท็บลองใส่ของชิ้นนั้น (สัตว์ขี่/การ์ด/กรอบชื่อ/ฉายา/ปีก/สกินอาวุธ) · พร้อมรับ = รับรางวัล
      else if (st === "got") toast("รับรางวัลนี้แล้ว");
      else if (st === "lockl") toast(`ถึงขั้น ${tier} ก่อนถึงจะรับได้`);
      else if (st === "lockp") openBuy();
      else if (st === "soon") toast("รางวัลนี้เร็ว ๆ นี้");
      else { lastEl = c; c.classList.add("spass-pop"); d.send({ t: "spass_claim", tier, lane }); }
      return;
    }
    const m = t.closest<HTMLButtonElement>("[data-m]"); if (m) { if (!m.disabled) { lastEl = m; m.disabled = true; d.send({ t: "spass_mission", id: m.dataset.m! }); } return; }
    if (!a || a.disabled) return;
    if (a.dataset.act === "buy") openBuy();
    else if (a.dataset.act === "buylv") openBuyLv();
    else if (a.dataset.act === "all") { a.disabled = true; d.send({ t: "spass_claim_all" }); }
    else if (a.dataset.act === "try") { const host = ov.querySelector<HTMLElement>(".spass-win")!; if (sid() === 2) openSpassTry(host, d.charFrame, "wing"); else openSpwTry(host, d.charFrame); }   // ลองใส่ปีกขั้น 50 (client อย่างเดียว)
    else if (a.dataset.act === "tryall") openSpassTry(ov.querySelector<HTMLElement>(".spass-win")!, d.charFrame, "wing");
  });
  ov.addEventListener("keydown", (e) => { e.stopPropagation(); if (e.key === "Escape") { if (ov.querySelector(".spass-rwp,.spass-dlgbg")) ov.querySelector(".spass-rwp,.spass-dlgbg")!.remove(); else api.close(); } });
  ov.addEventListener("keyup", (e) => e.stopPropagation());
  window.addEventListener("keydown", (e) => { if (e.key === "Escape" && !ov.hidden && !ov.contains(document.activeElement)) api.close(); });

  const api: SiamPassApi = {
    handle(m) {
      if (m.t === "spass_state") {
        const prevTier = V?.tier ?? null;
        V = m.s; skew = m.s.now - Date.now(); (tick as { asked?: boolean }).asked = false;
        if (!ov.hidden) { render(); if (prevTier !== null && V.tier > prevTier) bounce(); }
        return;
      }
      if (ov.hidden) { if (m.t === "spass_err") d.toast(m.text); return; }
      if (m.t === "spass_err") { toast(m.text); return; }
      // spass_got
      if (m.pts) flyAt(lastEl, `+${fmt(m.pts)} แต้ม`);
      if (m.tierUp) { setTimeout(bounce, 50); toast(`ขึ้นขั้น Siam Pass ${m.tierUp}! มีรางวัลใหม่ให้รับ`); }
      if (m.items.length) { flyAt(lastEl, `+${rwName(m.items[0])}`); rewardPop(m.items, m.title || `ได้รับรางวัล ${m.items.length} รายการ`); }
      lastEl = null;
    },
    open() {
      ov.hidden = false; firstRender = true; scrollX = -1; render();
      d.send({ t: "spass_open" });
      clearInterval(timer); timer = window.setInterval(tick, 1000);
    },
    close() { ov.hidden = true; clearInterval(timer); timer = 0; ov.innerHTML = ""; },
    toggle() { if (ov.hidden) api.open(); else api.close(); },
    isOpen: () => !ov.hidden,
  };
  return api;
}
