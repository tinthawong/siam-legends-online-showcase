// หน้าต่างกาชาการ์ด (สเปก art/card_gacha/SPEC.md · ภาพตัวอย่าง _preview/*.png · 2026-11-12)
// ตู้เบี้ย / ตู้ทอง · ฉากการ์ดลอย · ปุ่มสุ่ม 1/10 · แถบการันตี · แท็บ คลังการ์ด / อัตราการสุ่ม / ค่าพลัง / ประวัติ
// ลำดับการสุ่ม: (ติ๊กแอนิเมชัน) การ์ดพุ่งรวม+สั่น+แฟลช → คัทซีนจอมืด (มีตำนาน/เทพ = ขึ้นทุกครั้ง) → หน้าผล (พลิกทีละใบ / ปิดแอนิเมชัน = เปิดพร้อมกัน)
// หน้าดูการ์ด: ลากหมุน (แรงเฉื่อย ปล่อยไว้หมุนช้า) + กล่องฝังสมุด + ปุ่ม ฝังสมุด / ใส่อุปกรณ์ / ย่อย
// client ส่งแค่ความตั้งใจ (gc_open / gc_pull / gc_equip / gc_unequip / cbook_embed / cbook_dust) · ผลทั้งหมดมาจาก server
import "./cardGacha.css";
import type { ClientMsg, ServerMsg } from "../../../shared/protocol";
import {
  GACHA_CARDS, GC_BANNER, GC_DEVA_LIMIT, GC_DUST_PER_CARD, GC_EFFECTIVE, GC_EQUIP_SLOTS, GC_NEED_PER_STAR, GC_RANKS, GC_RANK_COLOR, GC_RANK_NAME, GC_RANK_ORDER,
  GC_SLOT_NAME, GC_UNEQUIP_BIA, LOY_GC_CARDS, gcCard, gcCardsOf, gcCost, gcFxOf, gcRankOf, isLoyGcCard, type GcBanner, type GcFx, type GcRank,
} from "../../../shared/cardGachaConfig";
import { GC_ERR_TEXT, gcCardRates, gcFeaturedOf, type GcPullResult, type GcWire } from "../../../shared/cardGacha";
import { BOOK_ERR_TEXT, bookStatText, canEmbedCard, cardBookStat, confirmDust, needForNext, starOf, type CardBookWire } from "../../../shared/cardBook";
import { CARD_DROP, cardBaseId, type CardDef, type CardSlot } from "../../../shared/cardConfig";
import { CARD_HEAVEN_MULT } from "../../../shared/cardHeavenDrop";

export interface CardGachaDeps {
  send(m: ClientMsg): void;
  toast(t: string): void;
  isLocked(item: string): boolean;
  openBookCard?(cardId: string): void;
}
export interface CardGachaApi {
  handle(m: Extract<ServerMsg, { t: "gc_state" | "gc_result" | "gc_done" | "gc_err" }>): void;
  book(m: Extract<ServerMsg, { t: "book_state" }>): void;
  cbook(m: Extract<ServerMsg, { t: "cbook_done" | "cbook_error" }>): void;
  money(n: number): void;
  gold(n: number): void;
  /** card = เปิดหน้าดูการ์ดใบนี้ด้วย (การ์ดลอยกระทงจากกระเป๋า) */
  open(banner?: GcBanner, card?: string): void;
  close(): void;
  isOpen(): boolean;
}

type Tab = "coll" | "rates" | "stats" | "hist";
type PullRes = GcPullResult & { isNew: boolean };
const UI = "/ui/cardgacha/";
const BACK_RED = `${UI}ui/card_back_red.webp`, BACK_GOLD = `${UI}ui/card_back_gold.webp`;
const IC_BIA = "/ui/shop/cowrie.png", IC_GOLD = "/ui/shop/gold.png", IC_DUST = "/ui/cardbook/bk_dust.png";
const PREF_KEY = "cgAnim";
const thumb = (c: CardDef) => `/sprites/cards/${c.slug}.webp`;
const full = (c: CardDef) => `/sprites/cards/full/${c.slug}.webp`;
const backOf = (c: CardDef) => (gcRankOf(c) === "d" ? BACK_GOLD : BACK_RED);
const trim = (x: number) => String(+x.toFixed(2));
/** ชื่อค่าในตารางรวมการ์ดที่ใส่ (ลำดับแสดง · gcFxOf ใน shared/cardGachaConfig.ts = ค่าที่ server ใช้จริงใน recalc) · ใช้ MP แสดงเป็นลบ */
const GC_FX_ROWS: readonly [Exclude<keyof GcFx, "elemRes">, string][] = [
  ["atkPct", "ATK"], ["matkPct", "MATK"], ["critPct", "คริ"], ["critDmg", "ดาเมจคริ"], ["hpPct", "HP สูงสุด"], ["spPct", "MP สูงสุด"], ["defPct", "DEF"], ["fleePct", "หลบหลีก"],
  ["bossPct", "ดาเมจกับบอส"], ["skillPct", "ดาเมจสกิล"], ["reduce", "ลดดาเมจที่ได้รับ"], ["reflect", "สะท้อนดาเมจ"], ["leech", "ดูดเลือด"], ["cdr", "ลดคูลดาวน์"], ["spCost", "ใช้ MP"],
  ["healRecv", "ฮีลที่ได้รับ"], ["healGiven", "ฮีล"], ["regenPct", "ฟื้น HP"], ["spRegenPct", "ฟื้น SP"], ["aspdPct", "ความเร็วตี"], ["movePct", "SPD"],
  ["expPct", "EXP"], ["moneyPct", "เบี้ยที่ได้"], ["dropPct", "ดรอป"],
];
const EL_NAME: Readonly<Record<string, string>> = { fire: "ไฟ", water: "น้ำ", wind: "ลม", earth: "ดิน", light: "แสง", dark: "มืด" };
/** ตัวเลขย่อแบบภาพตัวอย่าง: 100M · 100K · 5,000 */
const fmtS = (n: number): string => (n >= 1e9 ? `${trim(n / 1e9)}B` : n >= 1e6 ? `${trim(n / 1e6)}M` : n >= 1e5 ? `${trim(n / 1e3)}K` : Math.floor(n).toLocaleString("en-US"));
const fmtN = (n: number): string => Math.floor(n).toLocaleString("en-US");
const pct = (x: number): string => `${+x.toFixed(4)}%`;
const rk = (r: GcRank) => `style="--rc:${GC_RANK_COLOR[r]}"`;
const esc = (s: string) => s.replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch] ?? ch);
const curIcon = (b: GcBanner) => (GC_BANNER[b].currency === "gold" ? IC_GOLD : IC_BIA);
const curName = (b: GcBanner) => (GC_BANNER[b].currency === "gold" ? "ทอง" : "เบี้ย");
// การ์ดมีชีวิต (ตามแบบ design-reference: .cd + fshine/rays/sp/em + glow ตามระดับ)
const rnd = (a: number, b: number) => (a + Math.random() * (b - a)).toFixed(2);
const spk = (n: number) => Array.from({ length: n }, () => `<b class="cg-sp" style="left:${rnd(5, 95)}%;top:${rnd(5, 90)}%;animation-delay:${rnd(0, 3)}s;animation-duration:${rnd(1.8, 3.4)}s;--s:${rnd(0.6, 1.4)}"></b>`).join("");
const emb = (n: number) => Array.from({ length: n }, () => `<b class="cg-em" style="left:${rnd(10, 90)}%;animation-delay:${rnd(0, 3)}s;animation-duration:${rnd(2.2, 4)}s;--dx:${Math.round(Math.random() * 30 - 15)}px"></b>`).join("");
/** ชั้นเอฟเฟกต์ซ้อนบนภาพการ์ด: แสงวาบตามรูปการ์ด (ทุกระดับ) · ล้ำค่า ประกาย 5 · ตำนาน สะเก็ดไฟ 8 + ประกาย 4 · เทพ รัศมีหมุน + ประกาย 9 */
const liveFx = (c: CardDef, src: string, rays = true): string => {
  const r = gcRankOf(c), pt = r === "d" ? spk(9) : r === "l" ? emb(8) + spk(4) : r === "e" ? spk(5) : "";
  return `${rays && r === "d" ? '<i class="cg-rays"></i>' : ""}<i class="cg-fsh" style="--m:url(${src})"></i>${pt ? `<div class="cg-pt">${pt}</div>` : ""}`;
};
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const preload = (src: string) => new Promise<void>((r) => { const i = new Image(); i.onload = i.onerror = () => r(); i.src = src; });

export function mountCardGacha(d: CardGachaDeps): CardGachaApi {
  // ---------- สถานะ (มาจาก server) ----------
  const S = {
    b: "coin" as GcBanner, tab: "coll" as Tab, st: null as GcWire | null, ready: false,
    money: 0, gold: 0, dust: 0, counts: {} as Record<string, number>, seen: new Set<string>(), book: null as CardBookWire | null,
    waiting: null as string | null, anim: false, animOn: true, bookBusy: false,
  };
  try { S.animOn = localStorage.getItem(PREF_KEY) !== "0"; } catch { /* ไม่มี storage */ }
  let waitTimer = 0, bookTimer = 0;

  // ---------- โครงหน้าต่าง ----------
  const root = document.createElement("div");
  root.id = "cg-root"; root.hidden = true;
  const sparks = Array.from({ length: 16 }, (_, i) => `<i style="left:${(i * 37 + 11) % 96 + 2}%;--t:${3.2 + (i % 5) * 0.7}s;--d:${-(i * 0.53).toFixed(2)}s"></i>`).join("");
  const fan = [-2, -1, 0, 1, 2].map((k, i) => `<div class="cg-fc${k === 0 ? " cg-mid" : Math.abs(k) === 1 ? " cg-side1" : ""}" style="--x:${k * 0.6};--y:${Math.abs(k) * 0.1 + (k === 0 ? -0.06 : 0)};--r:${k * 11}deg"><div class="cg-fci" style="--d:${-(i * 0.71).toFixed(2)}s"></div></div>`).join("");
  root.innerHTML = `
<div class="cg-win" role="dialog" aria-label="กาชาการ์ด">
  <header class="cg-hd"><img class="cg-hd-ic" src="${UI}ui/icon_card_gacha.webp" alt=""><h2>กาชาการ์ด</h2>
    <div class="cg-chips"><span class="cg-chip" title="เบี้ย"><img src="${IC_BIA}" alt=""><b data-v="money">0</b></span><span class="cg-chip" title="ทอง"><img src="${IC_GOLD}" alt=""><b data-v="gold">0</b></span><span class="cg-chip" title="ผงการ์ด"><img src="${IC_DUST}" alt=""><b data-v="dust">0</b></span></div>
    <button type="button" class="cg-x" data-act="close" aria-label="ปิด"></button></header>
  <div class="cg-body">
    <section class="cg-left cg-coin">
      <div class="cg-btabs"><button type="button" class="cg-btab" data-b="coin"><img src="${IC_BIA}" alt="">${GC_BANNER.coin.name}</button><button type="button" class="cg-btab" data-b="gold"><img src="${IC_GOLD}" alt="">${GC_BANNER.gold.name}</button></div>
      <div class="cg-desc"></div>
      <div class="cg-fan"><div class="cg-halo"></div><div class="cg-spark">${sparks}</div>${fan}</div>
      <div class="cg-pulls"><button type="button" class="cg-pb cg-p1" data-pull="1"><span><b>สุ่ม 1 ครั้ง</b><small></small></span></button><button type="button" class="cg-pb cg-p10" data-pull="10"><span><b>สุ่ม 10 ครั้ง</b><small></small></span></button></div>
      <div class="cg-guar"></div>
      <div class="cg-opts"><label><input type="checkbox" class="cg-animchk">เปิดแอนิเมชันเปิดการ์ด</label><span class="cg-daily"></span></div>
      <div class="cg-flash"></div>
    </section>
    <section class="cg-right">
      <div class="cg-pity"><div class="cg-pity-h"><b>การันตีตำนานขึ้นไป</b><span data-v="pl"></span></div><div class="cg-bar"><i data-v="plb"></i></div></div>
      <div class="cg-pity"><div class="cg-pity-h"><b>การันตีการ์ดเทพ</b><span data-v="pd"></span></div><div class="cg-bar"><i data-v="pdb"></i></div></div>
      <div class="cg-feat"></div>
      <div class="cg-tabs" role="tablist"><button type="button" class="cg-tab" data-tab="coll">คลังการ์ด</button><button type="button" class="cg-tab" data-tab="rates">อัตราการสุ่ม</button><button type="button" class="cg-tab" data-tab="stats">ค่าพลัง</button><button type="button" class="cg-tab" data-tab="hist">ประวัติ</button></div>
      <div class="cg-pane"></div>
    </section>
  </div>
</div>
<div class="cg-vw" hidden><div class="cg-vw-in"><div class="cg-vw-stage"><div class="cg-vw-glow"></div><div class="cg-vw-flip"><img class="cg-vw-front" alt=""><div class="cg-vw-fx"></div><img class="cg-vw-back" alt=""></div></div>
  <div class="cg-vw-side"><div class="cg-vw-info"></div><div class="cg-vw-btns"><button type="button" class="cg-btn cg-dark" data-act="vflip">พลิกการ์ด</button><button type="button" class="cg-btn" data-act="vclose">ปิด</button></div></div></div></div>
<div class="cg-dlg" hidden><div class="cg-dlg-box"><p></p><div class="cg-dlg-btns"><button type="button" class="cg-btn cg-dark" data-dlg="0">ยกเลิก</button><button type="button" class="cg-btn" data-dlg="1">ยืนยัน</button></div></div></div>
<div class="cg-toast" role="status"></div>`;
  document.body.appendChild(root);
  const $ = <T extends HTMLElement = HTMLElement>(s: string) => root.querySelector<T>(s)!;
  const left = $(".cg-left"), fanEl = $(".cg-fan"), pane = $(".cg-pane"), vw = $(".cg-vw"), dlg = $(".cg-dlg"), toastEl = $(".cg-toast");
  const animChk = $<HTMLInputElement>(".cg-animchk");
  animChk.checked = S.animOn;
  animChk.addEventListener("change", () => { S.animOn = animChk.checked; try { localStorage.setItem(PREF_KEY, S.animOn ? "1" : "0"); } catch { /* ไม่มี storage */ } });

  // ---------- ตัวช่วย ----------
  let toastT = 0;
  const toast = (t: string) => {
    if (root.hidden) { d.toast(t); return; }
    toastEl.textContent = t; toastEl.classList.add("cg-on"); clearTimeout(toastT); toastT = window.setTimeout(() => toastEl.classList.remove("cg-on"), 2600);
  };
  let dlgRes: ((v: boolean) => void) | null = null;
  const ask = (text: string, ok = "ยืนยัน"): Promise<boolean> => new Promise((res) => {
    dlgRes?.(false);
    dlg.querySelector("p")!.textContent = text; dlg.querySelector<HTMLElement>('[data-dlg="1"]')!.textContent = ok;
    dlg.hidden = false; dlgRes = res;
  });
  const endDlg = (v: boolean) => { dlg.hidden = true; const r = dlgRes; dlgRes = null; r?.(v); };
  const cnt = (id: string) => S.counts[id] ?? 0;
  const bagLocked = (id: string) => d.isLocked(id) && d.isLocked(`${id}_cb`);
  const eqSlotOf = (id: string): CardSlot | null => { const st = S.st; if (!st) return null; for (const s of GC_EQUIP_SLOTS) { const v = st.eq[s]; if (v && cardBaseId(v) === id) return s; } return null; };
  const everHad = (id: string) => S.seen.has(id) || cnt(id) > 0 || !!eqSlotOf(id);
  const busy = () => !!S.waiting || S.anim;
  const have = (b: GcBanner) => (GC_BANNER[b].currency === "gold" ? S.gold : S.money);
  const leftToday = (b: GcBanner) => { const cap = GC_BANNER[b].dailyCap; return cap == null ? Infinity : Math.max(0, cap - (S.st?.usedToday ?? 0)); };
  const stars5 = (n: number, cls = "cg-st5") => `<div class="${cls}">${[0, 1, 2, 3, 4].map((i) => `<i class="${i < n ? "cg-f" : ""}">★</i>`).join("")}</div>`;

  // ---------- วาด ----------
  function renderHeader() {
    $('[data-v="money"]').textContent = fmtS(S.money);
    $('[data-v="gold"]').textContent = S.gold >= 1e6 ? fmtS(S.gold) : fmtN(S.gold);
    $('[data-v="dust"]').textContent = fmtS(S.book?.d ?? S.dust);
  }
  function renderLeft() {
    const b = S.b, def = GC_BANNER[b];
    left.classList.toggle("cg-coin", b === "coin"); left.classList.toggle("cg-gold", b === "gold");
    root.querySelectorAll<HTMLButtonElement>(".cg-btab").forEach((x) => { x.classList.toggle("cg-on", x.dataset.b === b); x.disabled = busy(); });
    const ratio = Math.round(GC_BANNER.gold.rates.d / Math.max(0.0001, GC_BANNER.coin.rates.d));
    $(".cg-desc").textContent = b === "coin"
      ? `สุ่มด้วยเบี้ย มีการ์ดเทพด้วย${def.dailyCap != null ? ` จำกัด ${def.dailyCap} ครั้งต่อวัน` : ""}`
      : `สุ่มด้วยทอง โอกาสดีกว่า${GC_BANNER.coin.name} ${ratio} เท่า${def.dailyCap == null ? " ไม่จำกัดจำนวนครั้ง" : ""}`;
    for (const n of [1, 10] as const) {
      const btn = $<HTMLButtonElement>(`[data-pull="${n}"]`), cost = gcCost(b, n), lt = leftToday(b);
      btn.querySelector("small")!.innerHTML = `<img src="${curIcon(b)}" alt="">${fmtS(cost)}`;
      const why = !S.ready || !S.st ? "กำลังโหลด" : have(b) < cost ? `${curName(b)}ไม่พอ` : lt < n ? (lt <= 0 ? "ครบโควต้าวันนี้แล้ว" : `โควต้าวันนี้เหลือ ${lt} ครั้ง`) : "";
      btn.disabled = busy() || !!why; btn.title = why;
    }
    $(".cg-guar").textContent = `การันตี ${GC_RANK_NAME[def.guarantee10]}ขึ้นไป 1 ใบ`;
    const dly = $(".cg-daily");
    if (def.dailyCap == null) { dly.textContent = "ไม่จำกัดจำนวนครั้ง"; dly.classList.remove("cg-full"); }
    else { const used = Math.min(def.dailyCap, S.st?.usedToday ?? 0); dly.textContent = `สุ่มวันนี้ ${used}/${def.dailyCap}`; dly.classList.toggle("cg-full", used >= def.dailyCap); }
  }
  function renderPity() {
    const b = S.b, def = GC_BANNER[b], bs = S.st?.b[b] ?? { l: 0, d: 0, f: 0, n: 0 };
    const row = (key: string, done: number, cap: number) => {
      $(`[data-v="${key}"]`).textContent = `สุ่มมาแล้ว ${fmtN(done)} ครั้ง อีก ${fmtN(Math.max(1, cap - done))} ครั้งได้แน่`;
      $(`[data-v="${key}b"]`).style.width = `${Math.min(100, (done / cap) * 100)}%`;
    };
    row("pl", bs.l, def.pityLegendPlus); row("pd", bs.d, def.pityDeva);
    const fid = gcFeaturedOf(S.st, b), fc = gcCard(fid), feat = $(".cg-feat");
    // เลือกการ์ดเด่นเองได้ (ผู้ใช้สั่ง 2026-12-07 · ผู้เล่นขอ ได้แต่พระอินทร์)
    const opts = gcCardsOf("d").map((c) => `<option value="${c.id}"${c.id === fid ? " selected" : ""}>${esc(c.name)}</option>`).join("");
    const sel = `<select class="cg-fsel" aria-label="เลือกการ์ดเด่น" ${!S.ready || busy() ? "disabled" : ""}>${opts}</select>`;
    feat.innerHTML = !fc ? "" : `<span>การ์ดเด่น ${sel}</span> <span>${bs.f === 1 ? `เทพใบถัดไปได้${esc(fc.name)}แน่นอน` : `เทพใบถัดไป: 50% เป็น${esc(fc.name)}`}</span>`;
    feat.classList.toggle("cg-sure", bs.f === 1);
    root.querySelectorAll<HTMLElement>(".cg-tab").forEach((x) => x.classList.toggle("cg-on", x.dataset.tab === S.tab));
  }
  function renderPane() {
    const y = pane.scrollTop;
    pane.innerHTML = S.tab === "coll" ? paneColl() : S.tab === "rates" ? paneRates() : S.tab === "stats" ? paneStats() : paneHist();
    pane.scrollTop = y;
  }
  const inv = (id: string) => cnt(id), seenF = (id: string) => S.seen.has(id);
  function paneColl(): string {
    const got = GACHA_CARDS.filter((c) => everHad(c.id)).length;
    const need = GC_NEED_PER_STAR.join("/");
    let h = `<h3 class="cg-h3">คลังการ์ดของฉัน ${got}/${GACHA_CARDS.length}</h3><p class="cg-sub">ใส่อุปกรณ์ได้ 1 ใบต่อชิ้น หรือฝังในสมุดเพื่ออัปดาว ★1 ถึง ★5 (ใช้ ${need} ใบ) ใบเกินย่อยเป็นผงการ์ด</p>`;
    for (const r of GC_RANKS) {
      h += `<div class="cg-grp" ${rk(r)}>${GC_RANK_NAME[r]}</div><div class="cg-grid">`;
      for (const c of gcCardsOf(r)) {
        const n = cnt(c.id), had = everHad(c.id), sl = eqSlotOf(c.id), star = S.book ? starOf(S.book, c.id) : 0;
        const plus = !!S.book && canEmbedCard(S.book, c, inv, seenF, bagLocked);
        h += `<button type="button" class="cg-cc${had ? "" : " cg-none"}" data-view="${c.id}" aria-label="${esc(c.name)}"><div class="cg-cimg${had ? ` cg-live cg-t${r}` : ""}"><img src="${thumb(c)}" alt="" loading="lazy">${had ? liveFx(c, thumb(c)) : ""}`
          + `${plus ? '<i class="cg-plus">+</i>' : ""}${n > 0 ? `<b class="cg-cnt">×${n}</b>` : ""}${sl ? `<span class="cg-eqb">ใส่${GC_SLOT_NAME[sl]}</span>` : ""}${had ? "" : '<span class="cg-nogot">ยังไม่มี</span>'}</div>`
          + `${stars5(star)}<div class="cg-fx">${c.fx.map(esc).join("<br>")}</div></button>`;
      }
      h += "</div>";
    }
    const loy = LOY_GC_CARDS.filter((c) => everHad(c.id));   // การ์ดลอยกระทง (ได้จากกิจกรรม): โชว์เฉพาะใบที่เคยได้ · ใส่อุปกรณ์ได้ ฝังสมุด/ย่อยไม่ได้
    if (loy.length) {
      h += `<div class="cg-grp" style="--rc:#e0a03a">การ์ดลอยกระทง</div><div class="cg-grid">`;
      for (const c of loy) {
        const n = cnt(c.id), sl = eqSlotOf(c.id), r = gcRankOf(c);
        h += `<button type="button" class="cg-cc" data-view="${c.id}" aria-label="${esc(c.name)}"><div class="cg-cimg cg-live cg-t${r}"><img src="${thumb(c)}" alt="" loading="lazy">${liveFx(c, thumb(c))}`
          + `${n > 0 ? `<b class="cg-cnt">×${n}</b>` : ""}${sl ? `<span class="cg-eqb">ใส่${GC_SLOT_NAME[sl]}</span>` : ""}</div><div class="cg-fx">${c.fx.map(esc).join("<br>")}</div></button>`;
      }
      h += "</div>";
    }
    return h;
  }
  function paneRates(): string {
    const b = S.b, def = GC_BANNER[b], cur = curName(b);
    let h = `<h3 class="cg-h3">อัตราการสุ่ม: ${def.name}</h3><table class="cg-tbl" style="margin-top:6px"><thead><tr><th>ระดับ</th><th>การ์ด</th><th class="cg-r">โอกาส</th></tr></thead><tbody>`;
    for (const row of gcCardRates(b, gcFeaturedOf(S.st, b))) {
      const names = row.cards.map((x) => `${gcCard(x.id)?.name ?? ""}${x.featured ? " (เด่น)" : ""}`).join(", ");
      let sub: string;
      if (row.rank === "d") {
        const f = row.cards.find((x) => x.featured), o = row.cards.find((x) => !x.featured);
        sub = [f ? `${gcCard(f.id)?.name} ${pct(f.rate)}` : "", o ? `ใบอื่นใบละ ${pct(o.rate)}` : ""].filter(Boolean).join(" · ");
      } else sub = `ใบละ ${pct(row.cards[0]?.rate ?? 0)}`;
      h += `<tr><td><span class="cg-rk" ${rk(row.rank)}>${GC_RANK_NAME[row.rank]}</span></td><td>${names}<small>${sub}</small></td><td class="cg-r">${pct(row.rate)}</td></tr>`;
    }
    h += "</tbody></table>";
    const disc = Math.round((1 - def.cost10 / (def.cost1 * 10)) * 100), fc = gcCard(gcFeaturedOf(S.st, b));
    const price = (n: number) => (def.currency === "gold" ? fmtN(n) : fmtS(n));
    const rules = [
      `ราคา ${price(def.cost1)} ${cur}ต่อครั้ง หรือ ${price(def.cost10)} ${cur}ต่อ 10 ครั้ง${disc > 0 ? ` (ลด ${disc}%)` : ""}`,
      def.dailyCap != null ? `สุ่มได้ ${def.dailyCap} ครั้งต่อวัน (รีเซ็ตเที่ยงคืนเวลาไทย)` : "ไม่จำกัดจำนวนครั้งต่อวัน",
      `สุ่ม 10 ครั้ง การันตีระดับ${GC_RANK_NAME[def.guarantee10]}ขึ้นไป 1 ใบ`,
      `สุ่มครบ ${fmtN(def.pityLegendPlus)} ครั้งโดยไม่ได้ตำนานหรือเทพ ครั้งที่ ${fmtN(def.pityLegendPlus)} ได้ตำนานขึ้นไปแน่นอน`,
      `สุ่มครบ ${fmtN(def.pityDeva)} ครั้งโดยไม่ได้เทพ ครั้งที่ ${fmtN(def.pityDeva)} ได้เทพแน่นอน`,
      `ได้การ์ดเทพ: 50% เป็นการ์ดเด่น${fc ? ` (${fc.name})` : ""} ถ้าพลาด ใบเทพถัดไปเป็นการ์ดเด่นแน่นอน`,
      "เลือกการ์ดเด่นเองได้ (การ์ดเทพ 1 ใบต่อตู้) เปลี่ยนได้ตลอด ไม่เสียค่าใช้จ่าย",
      "ตัวนับการันตีแยกตู้ ไม่รีเซ็ตเมื่อเปลี่ยนรอบการ์ดเด่น",
    ];
    h += `<ul class="cg-rules">${rules.map((x) => `<li>${x}</li>`).join("")}</ul>`;
    const eff = GC_EFFECTIVE[b];
    h += `<p class="cg-eff">รวมการันตีแล้ว โอกาสเฉลี่ยจริง: ตำนาน ${eff.l} · เทพ ${eff.d}</p>`;
    const one = (p: number) => `${pct(p * 100)} (ราว 1 ใบต่อ ${fmtN(Math.round(1 / p))} ตัว)`;
    const lPlus = def.rates.l + def.rates.d;
    h += `<div class="cg-grp" style="--rc:#b07a3a">เทียบกับการ์ดสมุดมอน</div><table class="cg-tbl"><thead><tr><th>ได้จาก</th><th class="cg-r">โอกาสได้การ์ด</th></tr></thead><tbody>`
      + `<tr><td>สุ่ม${def.name} 1 ครั้ง</td><td class="cg-r">ได้ 1 ใบทุกครั้ง<small>ตำนานขึ้นไป ${pct(lPlus)}</small></td></tr>`
      + `<tr><td>ฆ่ามอนทั่วไป 1 ตัว (การ์ดมอน)</td><td class="cg-r">${one(CARD_DROP.n)}</td></tr>`
      + `<tr><td>ฆ่าบอสแมพ 1 ตัว (การ์ดบอส)</td><td class="cg-r">${one(CARD_DROP.b)}</td></tr>`
      + `<tr><td>ฆ่ามอนแดนสวรรค์ 1 ตัว</td><td class="cg-r">${one(CARD_DROP.n * CARD_HEAVEN_MULT)}</td></tr>`
      + `<tr><td>ฆ่าบอสแดนสวรรค์ 1 ตัว</td><td class="cg-r">${one(CARD_DROP.b * CARD_HEAVEN_MULT)}</td></tr></tbody></table>`;
    return h;
  }
  function paneStats(): string {
    const st = S.st;
    let h = `<h3 class="cg-h3">ช่องการ์ดในอุปกรณ์</h3><p class="cg-sub">ใส่ได้ช่องละ 1 ใบ การ์ดเทพใส่ได้ ${GC_DEVA_LIMIT} ใบต่อตัวละคร ถอดการ์ดคืนเสีย ${fmtS(GC_UNEQUIP_BIA)} เบี้ย</p><div class="cg-slots">`;
    for (const s of GC_EQUIP_SLOTS) {
      const c = gcCard(st?.eq[s]);
      h += c
        ? `<div class="cg-slot"><button type="button" class="cg-slot-c" data-view="${c.id}" aria-label="${esc(c.name)}"><img src="${thumb(c)}" alt=""></button><b>${GC_SLOT_NAME[s]}</b><div class="cg-fx">${c.fx.map(esc).join("<br>")}</div><button type="button" class="cg-sbtn" data-unequip="${s}" ${S.money < GC_UNEQUIP_BIA || busy() ? "disabled" : ""} title="${S.money < GC_UNEQUIP_BIA ? "เบี้ยไม่พอ" : ""}">ถอด ${fmtS(GC_UNEQUIP_BIA)}</button></div>`
        : `<div class="cg-slot"><div class="cg-slot-e">ว่าง</div><b>${GC_SLOT_NAME[s]}</b></div>`;
    }
    h += "</div>";
    {   // รวมการ์ดที่ใส่ทุกช่อง (ผู้เล่นแจ้ง 2026-11-21: ตารางเดิมมีแต่ค่าจากสมุด ไม่ตรงกับการ์ดที่ใส่)
      const fx = gcFxOf(st?.eq ?? {}), rows = GC_FX_ROWS.filter(([k]) => fx[k] > 0).map(([k, n]) => `<tr><td>${n}</td><td class="cg-r cg-up">${k === "spCost" ? "-" : "+"}${trim(fx[k])}%</td></tr>`)
        .concat(Object.entries(fx.elemRes).filter(([, v]) => (v ?? 0) > 0).map(([e, v]) => `<tr><td>ต้าน${EL_NAME[e] ?? e}</td><td class="cg-r cg-up">+${trim(v ?? 0)}%</td></tr>`));
      h += `<h3 class="cg-h3" style="margin-top:14px">ค่าพลังจากการ์ดที่ใส่ (รวมทุกช่อง)</h3>`
        + (rows.length ? `<table class="cg-tbl" style="margin-top:6px"><thead><tr><th>ค่าพลัง</th><th class="cg-r">รวม</th></tr></thead><tbody>${rows.join("")}</tbody></table>` : `<div class="cg-empty">ยังไม่ได้ใส่การ์ด</div>`);
    }
    const t = { atkPct: 0, critPct: 0, hpPct: 0, bossPct: 0 };
    if (S.book) for (const c of GACHA_CARDS) { const x = cardBookStat(c, starOf(S.book, c.id)); t.atkPct += x.atkPct; t.critPct += x.critPct; t.hpPct += x.hpPct; t.bossPct += x.bossPct; }
    const line = (n: string, v: number) => `<tr><td>${n}</td><td class="cg-r ${v > 0 ? "cg-up" : "cg-zero"}">+${trim(v)}%</td></tr>`;
    h += `<h3 class="cg-h3" style="margin-top:14px">ค่าพลังจากสมุด (ฝังแล้ว · แยกจากการ์ดที่ใส่ ได้ทั้งสองอย่าง)</h3><table class="cg-tbl" style="margin-top:6px"><thead><tr><th>ค่าพลัง</th><th class="cg-r">รวม</th></tr></thead><tbody>`
      + line("ATK/MATK", t.atkPct) + line("คริ", t.critPct) + line("HP สูงสุด", t.hpPct) + line("ดาเมจกับบอส", t.bossPct) + "</tbody></table>";
    return h;
  }
  function paneHist(): string {
    const h = [...(S.st?.h[S.b] ?? [])].reverse();
    if (!h.length) return `<h3 class="cg-h3">ประวัติ: ${GC_BANNER[S.b].name}</h3><div class="cg-empty">ยังไม่เคยสุ่มตู้นี้</div>`;
    const dt = (ms: number) => { const x = new Date(ms), p = (n: number) => String(n).padStart(2, "0"); return `${p(x.getDate())}/${p(x.getMonth() + 1)} ${p(x.getHours())}:${p(x.getMinutes())}`; };
    return `<h3 class="cg-h3">ประวัติ: ${GC_BANNER[S.b].name}</h3><p class="cg-sub">${h.length} รายการล่าสุด</p><ul class="cg-hist">${h.map(([t, id]) => {
      const c = gcCard(id); if (!c) return ""; const r = gcRankOf(c);
      return `<li><time>${dt(t)}</time><b>${esc(c.name)}</b><span class="cg-rk" ${rk(r)} style="--rc:${GC_RANK_COLOR[r]};color:${GC_RANK_COLOR[r]}">${GC_RANK_NAME[r]}</span></li>`;
    }).join("")}</ul>`;
  }
  function renderAll() { renderHeader(); renderLeft(); renderPity(); renderPane(); if (!vw.hidden) renderViewer(); }

  // ---------- คลิก ----------
  // เอียงการ์ดตามเมาส์ (คลังการ์ด + การ์ดที่เปิดแล้วในหน้าผล · แบบ: perspective 600 หมุน ±9° ขยาย 1.04)
  let tiltEl: HTMLElement | null = null;
  const untilt = () => { if (tiltEl) { tiltEl.style.transform = ""; tiltEl.classList.remove("cg-tilt"); tiltEl = null; } };
  root.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse") return;   // ขยับเสมอแม้ตั้งค่าลดการเคลื่อนไหว (ผู้ใช้สั่ง 2026-11-13)
    const el = (e.target as HTMLElement).closest<HTMLElement>(".cg-cimg.cg-live, .cg-rc.cg-open");
    if (el !== tiltEl) untilt();
    if (!el) return;
    const b = el.getBoundingClientRect(), x = (e.clientX - b.left) / b.width - 0.5, y = (e.clientY - b.top) / b.height - 0.5;
    tiltEl = el; el.classList.add("cg-tilt");
    el.style.transform = `perspective(600px) rotateY(${(x * 18).toFixed(1)}deg) rotateX(${(-y * 18).toFixed(1)}deg) scale(1.04)`;
  });
  root.addEventListener("pointerleave", untilt);
  root.addEventListener("change", (e) => {
    const t = e.target as HTMLSelectElement;
    if (!t.classList?.contains("cg-fsel")) return;
    if (!S.ready || busy()) { renderPity(); return; }   // ระหว่างรอผลสุ่ม: คืนค่าเดิม
    t.disabled = true;
    d.send({ t: "gc_feature", b: S.b, card: t.value });
  });
  root.addEventListener("click", (e) => {
    const t = e.target as HTMLElement;
    const dl = t.closest<HTMLElement>("[data-dlg]"); if (dl) { endDlg(dl.dataset.dlg === "1"); return; }
    if (t === dlg) { endDlg(false); return; }
    const act = t.closest<HTMLElement>("[data-act]")?.dataset.act;
    if (act === "close") { api.close(); return; }
    if (act === "vclose") { closeViewer(); return; }
    if (act === "vflip") { V.auto = false; V.vy = 0; V.tgt = Math.round(V.ry / 180) * 180 + 180; return; }
    if (act === "vembed") { void doEmbed(); return; }
    if (act === "vequip") { void doEquip(); return; }
    if (act === "vdust") { void doDust(); return; }
    if (act === "vdustall") { void doDustAll(); return; }
    if (act === "vbook" && V.card && d.openBookCard) { const id = V.card.id; closeViewer(); api.close(); d.openBookCard(id); return; }
    const bt = t.closest<HTMLButtonElement>(".cg-btab"); if (bt && !bt.disabled) { S.b = bt.dataset.b === "gold" ? "gold" : "coin"; renderAll(); return; }
    const tb = t.closest<HTMLElement>(".cg-tab"); if (tb) { S.tab = tb.dataset.tab as Tab; pane.scrollTop = 0; renderPity(); renderPane(); return; }
    const pb = t.closest<HTMLButtonElement>("[data-pull]"); if (pb && !pb.disabled) { pull(pb.dataset.pull === "10" ? 10 : 1); return; }
    const un = t.closest<HTMLButtonElement>("[data-unequip]"); if (un && !un.disabled) { void doUnequip(un.dataset.unequip as CardSlot); return; }
    const v = t.closest<HTMLElement>("[data-view]"); if (v) { const c = gcCard(v.dataset.view); if (c) openViewer(c); return; }
    if (t === vw) closeViewer();
  });

  // ---------- สุ่ม ----------
  function pull(n: 1 | 10) {
    if (busy() || !S.ready) return;
    const b = S.b, cost = gcCost(b, n);
    if (have(b) < cost) { toast(GC_ERR_TEXT[GC_BANNER[b].currency === "gold" ? "NO_GOLD" : "NO_MONEY"]); return; }
    if (leftToday(b) < n) { toast(GC_ERR_TEXT.DAILY_CAP); return; }
    const reqId = `cg${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
    S.waiting = reqId; renderLeft(); renderPane();
    d.send({ t: "gc_pull", b, n, reqId });
    clearTimeout(waitTimer);
    waitTimer = window.setTimeout(() => { if (S.waiting === reqId) { S.waiting = null; toast("เซิร์ฟเวอร์ไม่ตอบ ลองใหม่อีกครั้ง"); renderAll(); } }, 15000);
  }
  async function playResult(m: Extract<ServerMsg, { t: "gc_result" }>) {
    const res = m.results as PullRes[];
    const top = res.reduce<PullRes | null>((a, x) => (!a || GC_RANK_ORDER[x.rank] > GC_RANK_ORDER[a.rank] ? x : a), null);
    const imgs = res.map((x) => gcCard(x.card)).filter((c): c is CardDef => !!c).map(full);
    const pre = Promise.all(imgs.map(preload));
    if (S.animOn) await rush();
    await Promise.race([pre, wait(2500)]);
    if (top && (top.rank === "l" || top.rank === "d")) { const c = gcCard(top.card); if (c) await cutscene(c, top.rank); }
    await showResult(res);
  }
  async function rush() {
    fanEl.classList.add("cg-rush");
    await wait(330);
    fanEl.classList.add("cg-shake");
    await wait(420);
    const fl = $(".cg-flash"); fl.classList.remove("cg-go"); void fl.offsetWidth; fl.classList.add("cg-go");
    await wait(160);
    fanEl.classList.remove("cg-shake", "cg-rush");
    await wait(260);
  }

  // ---------- คัทซีนจอมืด ----------
  function cutscene(c: CardDef, r: "l" | "d"): Promise<void> {
    return new Promise((resolve) => {
      const el = document.createElement("div");
      el.className = `cg-cs ${r === "d" ? "cg-cd" : "cg-cl"}`;
      const sp = Array.from({ length: 30 }, (_, i) => `<i style="left:${(i * 29 + 7) % 98}%;--t:${3 + (i % 6) * 0.6}s;--d:${-(i * 0.37).toFixed(2)}s"></i>`).join("");
      el.innerHTML = `<div class="cg-cs-bg" style="background-image:url(${UI}cutscene/${r === "d" ? "cs_bg_deva" : "cs_bg_legend"}.webp)"></div><div class="cg-cs-sp">${sp}</div><div class="cg-cs-rays"></div>`
        + `<img class="cg-cs-beam" src="${UI}cutscene/fx_beam.webp" alt=""><img class="cg-cs-ring cg-r1" src="${UI}cutscene/fx_ring.webp" alt=""><img class="cg-cs-ring cg-r2" src="${UI}cutscene/fx_ring.webp" alt="">`
        + `<div class="cg-cs-card"><div class="cg-cs-flip"><img class="cg-cs-back" src="${r === "d" ? BACK_GOLD : BACK_RED}" alt=""><img class="cg-cs-front" src="${full(c)}" alt=""></div></div><div class="cg-cs-flash"></div>`
        + `<div class="cg-cs-txt"><h2>${r === "d" ? "ได้การ์ดเทพ!" : "ได้การ์ดตำนาน!"}</h2><p>${esc(c.name)}</p></div><div class="cg-cs-tap">แตะเพื่อดำเนินการต่อ</div><button type="button" class="cg-cs-skip">ข้าม</button>`;
      root.appendChild(el);
      const k = r === "d" ? 1.35 : 1, timers: number[] = [];
      const phases: [string, number][] = [["p1", 0.12], ["p2", 0.7], ["p3", 1.0], ["p4", 2.05], ["p5", 2.45], ["p6", 2.95]];
      for (const [cls, t] of phases) timers.push(window.setTimeout(() => el.classList.add(cls), t * k * 1000));
      let ended = false;
      const end = () => { if (ended) return; ended = true; timers.forEach(clearTimeout); el.remove(); CS.on = null; resolve(); };
      const jump = () => { timers.forEach(clearTimeout); el.classList.add("cg-jump", "p1", "p2", "p3", "p4", "p5"); timers.push(window.setTimeout(() => el.classList.add("p6"), 300)); };
      el.addEventListener("click", (e) => {
        if ((e.target as HTMLElement).closest(".cg-cs-skip")) { end(); return; }
        if (!el.classList.contains("p5")) jump(); else end();
      });
      CS.on = { skip: end };
    });
  }
  const CS: { on: { skip(): void } | null } = { on: null };

  // ---------- หน้าผล ----------
  let resEl: HTMLElement | null = null;
  function showResult(res: PullRes[]): Promise<void> {
    return new Promise((resolve) => {
      const topR = res.reduce<GcRank>((a, x) => (GC_RANK_ORDER[x.rank] > GC_RANK_ORDER[a] ? x.rank : a), "c");
      const fxName = topR === "r" ? "fx_rare" : topR === "e" ? "fx_epic" : topR === "l" ? "fx_legend" : topR === "d" ? "fx_deva" : "";
      const el = document.createElement("div"); el.className = "cg-res";
      el.innerHTML = `<div class="cg-res-box">${fxName ? `<img class="cg-res-fx" src="${UI}fx/${fxName}.webp" alt="">` : ""}<h3>ผลการสุ่ม</h3><div class="cg-res-grid ${res.length === 1 ? "cg-one" : "cg-ten"}">${res.map((x, i) => {
        const c = gcCard(x.card); if (!c) return "";
        return `<button type="button" class="cg-rc cg-r${x.rank}" style="--i:${i}" data-i="${i}" aria-label="${esc(c.name)}"><div class="cg-rc-flip"><img class="cg-rc-back" src="${backOf(c)}" alt=""><div class="cg-rc-front cg-live cg-t${gcRankOf(c)}"><img src="${full(c)}" alt="">${liveFx(c, full(c))}</div></div>${x.isNew ? '<b class="cg-new">ใหม่</b>' : ""}</button>`;
      }).join("")}</div><div class="cg-res-btns"><button type="button" class="cg-btn cg-dark" data-r="all">เปิดทั้งหมด</button><button type="button" class="cg-btn" data-r="ok">ตกลง</button></div></div>`;
      root.appendChild(el); resEl = el;
      const cards = Array.from(el.querySelectorAll<HTMLElement>(".cg-rc"));
      const timers: number[] = [];
      const openAll = () => { timers.forEach(clearTimeout); cards.forEach((x) => x.classList.add("cg-open")); };
      if (!S.animOn) openAll();
      else cards.forEach((x, i) => timers.push(window.setTimeout(() => x.classList.add("cg-open"), 350 + i * 200)));
      const done = () => { timers.forEach(clearTimeout); el.remove(); resEl = null; RS.on = null; resolve(); };
      el.addEventListener("click", (e) => {
        const t = e.target as HTMLElement, r = t.closest<HTMLElement>("[data-r]")?.dataset.r;
        if (r === "all") { openAll(); return; }
        if (r === "ok") { done(); return; }
        const rc = t.closest<HTMLElement>(".cg-rc");
        if (rc) { if (!rc.classList.contains("cg-open")) rc.classList.add("cg-open"); else { const c = gcCard(res[Number(rc.dataset.i)]?.card); if (c) openViewer(c); } }
      });
      RS.on = { done };
    });
  }
  const RS: { on: { done(): void } | null } = { on: null };

  // ---------- หน้าดูการ์ด (ลากหมุน) ----------
  const V = { card: null as CardDef | null, ry: 0, rx: 0, vy: 0, vx: 0, auto: true, tgt: null as number | null, raf: 0, drag: null as { x: number; y: number; t: number } | null, idleAt: 0 };
  const vFlip = $(".cg-vw-flip"), vFront = $<HTMLImageElement>(".cg-vw-front"), vBack = $<HTMLImageElement>(".cg-vw-back"), vStage = $(".cg-vw-stage"), vInfo = $(".cg-vw-info"), vFx = $(".cg-vw-fx");
  const vTick = () => {
    if (!V.drag) {
      if (V.tgt !== null) { V.ry += (V.tgt - V.ry) * 0.14; V.rx *= 0.86; if (Math.abs(V.tgt - V.ry) < 0.3) { V.ry = V.tgt; V.tgt = null; V.idleAt = performance.now(); } }
      else {
        V.ry += V.vy; V.rx += V.vx; V.vy *= 0.95; V.vx *= 0.9; V.rx *= 0.96;
        if (Math.abs(V.vy) < 0.05 && performance.now() - V.idleAt > 1800) V.ry += 0.25;   // ปล่อยไว้หมุนช้าเอง
      }
    }
    vFlip.style.transform = `rotateX(${V.rx.toFixed(2)}deg) rotateY(${V.ry.toFixed(2)}deg)`;
    V.raf = requestAnimationFrame(vTick);
  };
  vStage.addEventListener("pointerdown", (e) => { e.preventDefault(); V.drag = { x: e.clientX, y: e.clientY, t: performance.now() }; V.tgt = null; try { vStage.setPointerCapture(e.pointerId); } catch { /* ไม่รองรับ */ } });
  vStage.addEventListener("pointermove", (e) => {
    if (!V.drag) return;
    const dx = e.clientX - V.drag.x, dy = e.clientY - V.drag.y;
    V.ry += dx * 0.6; V.rx = Math.max(-30, Math.min(30, V.rx - dy * 0.3)); V.vy = dx * 0.6; V.vx = -dy * 0.15; V.drag = { x: e.clientX, y: e.clientY, t: performance.now() };
  });
  const vUp = () => { if (V.drag) { if (performance.now() - V.drag.t > 80) V.vy = 0; V.drag = null; V.idleAt = performance.now(); } };
  vStage.addEventListener("pointerup", vUp); vStage.addEventListener("pointercancel", vUp);
  function openViewer(c: CardDef) {
    V.card = c; vFront.src = full(c); vBack.src = backOf(c);
    vFx.className = `cg-vw-fx cg-live cg-t${gcRankOf(c)}`; vFx.innerHTML = liveFx(c, full(c), false);
    vStage.style.setProperty("--rgl", `${GC_RANK_COLOR[gcRankOf(c)]}88`);
    V.ry = -25; V.rx = 0; V.vy = 0; V.tgt = 0; V.idleAt = performance.now();
    vw.hidden = false; renderViewer();
    cancelAnimationFrame(V.raf); V.raf = requestAnimationFrame(vTick);
  }
  function closeViewer() { vw.hidden = true; V.card = null; cancelAnimationFrame(V.raf); V.raf = 0; V.drag = null; }
  function equipInfo(c: CardDef): { ok: boolean; note: string; warn: boolean; old: CardDef | null } {
    const st = S.st; if (!st) return { ok: false, note: "", warn: false, old: null };
    const slot = c.slot, sn = GC_SLOT_NAME[slot], cur = gcCard(st.eq[slot]) ?? null;
    if (cur && cur.id === c.id) return { ok: false, note: `ใส่อยู่ที่ช่อง${sn}แล้ว`, warn: false, old: null };
    if (gcRankOf(c) === "d") {
      const other = GC_EQUIP_SLOTS.filter((s) => s !== slot && st.eq[s] && gcCard(st.eq[s]) && gcRankOf(gcCard(st.eq[s])!) === "d");
      if (other.length >= GC_DEVA_LIMIT) return { ok: false, warn: true, old: null, note: `การ์ดเทพใส่ได้ ${GC_DEVA_LIMIT} ใบต่อตัวละคร ตอนนี้ใส่${other.map((s) => `${gcCard(st.eq[s])?.name ?? ""}ที่ช่อง${GC_SLOT_NAME[s]}`).join(" และ ")}อยู่ ถอดใบเดิมก่อน` };
    }
    if (cur) return { ok: S.money >= GC_UNEQUIP_BIA, warn: true, old: cur, note: `ใส่ที่ช่อง${sn}: ${cur.name} ที่ใส่อยู่จะคืนกระเป๋า เสีย ${fmtN(GC_UNEQUIP_BIA)} เบี้ย${S.money < GC_UNEQUIP_BIA ? " (เบี้ยไม่พอ)" : ""}` };
    return { ok: true, warn: false, old: null, note: `ใส่ที่ช่อง${sn}` };
  }
  function renderViewer() {
    const c = V.card; if (!c) return;
    const r = gcRankOf(c), n = cnt(c.id), sl = eqSlotOf(c.id), lock = bagLocked(c.id), loy = isLoyGcCard(c.id), bk = loy ? null : S.book;   // การ์ดลอยกระทง: ใส่อุปกรณ์อย่างเดียว (ไม่อยู่ในสมุด ฝัง/ย่อยไม่ได้)
    let h = `<h3 class="cg-vw-name">${esc(c.name)}</h3><div style="text-align:center"><span class="cg-pill" ${rk(r)}>${GC_RANK_NAME[r]}</span></div>`
      + `<div class="cg-chipsx">${c.fx.map((x) => `<span>${esc(x)}</span>`).join("")}</div>`
      + `<div class="cg-vw-meta">มีในกระเป๋า ${n} ใบ${sl ? ` · ใส่อยู่ที่${GC_SLOT_NAME[sl]}` : ""} · ลากเพื่อหมุนการ์ด</div>`;
    const eq = equipInfo(c), dust = GC_DUST_PER_CARD[r], off = S.bookBusy || busy();
    h += '<div class="cg-emb">';
    if (bk) {
      const star = starOf(bk, c.id), need = needForNext(c.tier, star), canE = canEmbedCard(bk, c, inv, seenF, bagLocked);
      h += `<div class="cg-emb-st">${[0, 1, 2, 3, 4].map((i) => `<i class="${i < star ? "cg-f" : i === star ? "cg-nx" : ""}">★</i>`).join("")}</div>`
        + `<div class="cg-now">ฝังสมุด ตอนนี้ ★${star}: ${star > 0 ? bookStatText(cardBookStat(c, star)) : "ยังไม่ได้ฝัง"}</div>`;
      if (star < 5) h += `<div class="cg-nxt">ฝัง ★${star + 1}: ${bookStatText(cardBookStat(c, star + 1))}</div><div>ใช้การ์ด ${need} ใบ · มี ${n}</div><div class="cg-emb-bar"><i style="width:${Math.min(100, need ? (n / need) * 100 : 100)}%"></i></div>`;
      else h += '<div class="cg-nxt">ฝังครบ ★5 แล้ว</div>';
      h += `<div class="cg-emb-btns"><button type="button" class="cg-btn cg-goldb" data-act="vembed" ${canE && !off ? "" : "disabled"}>ฝังสมุด</button>`;
    } else h += loy ? '<div class="cg-now">การ์ดกิจกรรมลอยกระทง ผูกตัวละคร ใส่อุปกรณ์ได้ ฝังสมุดและย่อยไม่ได้</div><div class="cg-emb-btns">' : '<div>ระบบฝังสมุดยังไม่พร้อม</div><div class="cg-emb-btns">';
    h += `<button type="button" class="cg-btn" data-act="vequip" ${eq.ok && n > 0 && !lock && !off ? "" : "disabled"}>ใส่อุปกรณ์</button>`
      + (loy ? "" : `<button type="button" class="cg-btn cg-purp" data-act="vdust" ${n > 0 && !lock && !off && !(bk?.l.includes(c.id)) ? "" : "disabled"}>ย่อย 1 ใบ +${fmtN(dust)} ผง</button>`)
      + (n > 1 && !loy ? `<button type="button" class="cg-btn cg-purp" data-act="vdustall" ${!lock && !off && !(bk?.l.includes(c.id)) ? "" : "disabled"}>ย่อยทั้งหมด ${n} ใบ +${fmtN(dust * n)} ผง</button>` : "")   // ผู้เล่นขอ 2026-11-17 (กดทีละใบปวดนิ้ว)
      + `${d.openBookCard && !loy ? '<button type="button" class="cg-btn cg-dark" data-act="vbook">ดูในสมุด</button>' : ""}</div>`;
    const notes: string[] = [];
    if (lock) notes.push(BOOK_ERR_TEXT.BAG_LOCKED);
    if (eq.note && n > 0) notes.push(eq.note);
    h += `<div class="cg-emb-note${eq.warn || lock ? " cg-warn" : ""}">${notes.map(esc).join("<br>")}</div>${loy ? "" : '<div class="cg-emb-note">ฝังแล้วการ์ดหายจากกระเป๋า ค่าพลังถาวร ถอนคืนไม่ได้</div>'}</div>`;
    vInfo.innerHTML = h;
  }
  const setBookBusy = (on: boolean) => { S.bookBusy = on; clearTimeout(bookTimer); if (on) bookTimer = window.setTimeout(() => { S.bookBusy = false; renderAll(); }, 8000); };
  async function doEmbed() {
    const c = V.card, bk = S.book; if (!c || !bk || S.bookBusy) return;
    if (!bk.c.includes(c.id) && !(await ask("การ์ดที่ฝังจะหายจากกระเป๋า ถอนคืนไม่ได้\nยืนยันฝังสมุด?", "ฝังสมุด"))) return;
    setBookBusy(true); renderViewer(); d.send({ t: "cbook_embed", card: c.id });
  }
  async function doDust() {
    const c = V.card; if (!c || S.bookBusy) return;
    const dust = GC_DUST_PER_CARD[gcRankOf(c)];
    if (confirmDust(c) && !(await ask(`ย่อย${c.name} 1 ใบ ได้ผงการ์ด ${fmtN(dust)}\nการ์ดระดับ${GC_RANK_NAME[gcRankOf(c)]} ย่อยแล้วเอาคืนไม่ได้`, "ย่อย"))) return;
    setBookBusy(true); renderViewer(); d.send({ t: "cbook_dust", card: c.id, n: 1 });
  }
  async function doDustAll() {   // ย่อยทุกใบในกระเป๋าของการ์ดนี้ (ไม่รวมใบที่ใส่อุปกรณ์อยู่) · ถามทุกครั้ง
    const c = V.card; if (!c || S.bookBusy) return;
    const n = cnt(c.id); if (n < 1) return;
    const dust = GC_DUST_PER_CARD[gcRankOf(c)] * n, star = S.book ? starOf(S.book, c.id) : 5;
    const warn = star < 5 ? `
ยังฝังไม่ครบ ★5 (ตอนนี้ ★${star}) ย่อยหมดแล้วต้องหาการ์ดใหม่มาฝัง` : "";
    if (!(await ask(`ย่อย${c.name} ทั้งหมด ${n} ใบ ได้ผงการ์ด ${fmtN(dust)}${warn}
ย่อยแล้วเอาคืนไม่ได้`, `ย่อย ${n} ใบ`))) return;
    setBookBusy(true); renderViewer(); d.send({ t: "cbook_dust", card: c.id, n });
  }
  async function doEquip() {
    const c = V.card; if (!c) return;
    const eq = equipInfo(c); if (!eq.ok) { if (eq.note) toast(eq.note); return; }
    if (eq.old && !(await ask(`ช่อง${GC_SLOT_NAME[c.slot]}มี${eq.old.name}อยู่\nใส่${c.name}แทน: ${eq.old.name}คืนกระเป๋า เสีย ${fmtN(GC_UNEQUIP_BIA)} เบี้ย`, "ใส่แทน"))) return;
    setBookBusy(true); renderViewer(); d.send({ t: "gc_equip", card: c.id });
  }
  async function doUnequip(slot: CardSlot) {
    const c = gcCard(S.st?.eq[slot]); if (!c) return;
    if (!(await ask(`ถอด${c.name}ออกจากช่อง${GC_SLOT_NAME[slot]}\nการ์ดคืนกระเป๋า เสีย ${fmtN(GC_UNEQUIP_BIA)} เบี้ย`, "ถอด"))) return;
    setBookBusy(true); renderAll(); d.send({ t: "gc_unequip", slot });
  }

  // ---------- คีย์: Esc ปิดทีละชั้น · ไม่ให้คีย์ไปถึงเกมขณะเปิด ----------
  const mine = (e: Event) => { const t = e.target as Node | null; return !t || t === document.body || t === document.documentElement || root.contains(t); };
  window.addEventListener("keydown", (e) => {
    if (root.hidden || !mine(e)) return;
    e.stopPropagation();
    if (e.key !== "Escape") return;
    e.preventDefault();
    if (!dlg.hidden) endDlg(false);
    else if (CS.on) CS.on.skip();
    else if (!vw.hidden) closeViewer();
    else if (RS.on) RS.on.done();
    else api.close();
  }, true);

  // ---------- API ----------
  const api: CardGachaApi = {
    handle(m) {
      if (m.t === "gc_state") {
        S.ready = m.ready; S.gold = m.gold; S.money = m.money; S.dust = m.dust; S.st = m.st;
        renderAll();
      } else if (m.t === "gc_result") {
        S.waiting = null; clearTimeout(waitTimer);
        S.gold = m.gold; S.money = m.money; S.st = m.st;
        for (const x of m.results) S.seen.add(x.card);   // จำนวนการ์ดมากับ book_state (server ส่งก่อน gc_result เสมอ) · บวกเองซ้ำ = นับเกิน
        if (root.hidden) { d.toast(`ได้การ์ด: ${m.results.map((x) => gcCard(x.card)?.name ?? "").join(", ")}`); renderAll(); return; }
        if (m.b !== S.b) S.b = m.b;
        S.anim = true; renderAll();
        void playResult(m).finally(() => { S.anim = false; renderAll(); });
      } else if (m.t === "gc_done") {
        setBookBusy(false);
        S.money = m.money; S.st = m.st;
        // จำนวนการ์ดไม่แก้ที่นี่: server ส่ง book_state (นับจากกระเป๋าหลังใส่/ถอดแล้ว) มาก่อน gc_done เสมอ
        // (บัคผู้เล่นแจ้ง 2026-12-02: เดิมลบ/บวกซ้ำอีกรอบ → มี 2 ใบ ใส่ 1 ใบแล้วโชว์ 0 · ถอดแล้วโชว์ 3)
        const nm = gcCard(m.card ?? m.old)?.name ?? "การ์ด", sn = GC_SLOT_NAME[m.slot as CardSlot] ?? m.slot;
        toast(m.op === "equip" ? `ใส่${nm}ที่ช่อง${sn}แล้ว` : `ถอด${nm}ออกจากช่อง${sn}แล้ว การ์ดคืนกระเป๋า`);
        renderAll();
      } else if (m.t === "gc_err") {
        if (!m.reqId || m.reqId === S.waiting) { S.waiting = null; clearTimeout(waitTimer); }
        setBookBusy(false);
        toast(m.text || GC_ERR_TEXT[m.code] || "ทำรายการไม่สำเร็จ");
        renderAll();
      }
    },
    book(m) {
      const s = m.s;
      S.counts = { ...s.cards }; S.seen = new Set(s.seen); S.book = s.book ?? null;
      if (s.book) S.dust = s.book.d;
      renderAll();
    },
    cbook(m) {
      setBookBusy(false);
      if (m.t === "cbook_error") toast(BOOK_ERR_TEXT[m.code] ?? "ทำรายการไม่สำเร็จ");
      else if (m.op === "embed") { const st = m.steps[0]; toast(st ? `ฝังสมุดแล้ว ★${st.to}` : "ฝังสมุดแล้ว"); }
      else if (m.op === "dust") toast(`ย่อยแล้ว ได้ผงการ์ด +${fmtN(m.dust)}`);
      renderAll();
    },
    money(n) { S.money = n; if (!root.hidden) { renderHeader(); renderLeft(); if (S.tab === "stats") renderPane(); if (!vw.hidden) renderViewer(); } },
    gold(n) { S.gold = n; if (!root.hidden) { renderHeader(); renderLeft(); } },
    open(banner, card) {
      if (banner) S.b = banner;
      root.hidden = false; renderAll();
      { const c = card ? gcCard(card) : undefined; if (c) { S.tab = "coll"; renderPity(); renderPane(); openViewer(c); } }   // เปิดที่การ์ดใบนี้ (การ์ดลอยกระทงจากกระเป๋า)
      d.send({ t: "gc_open" });
      for (const src of [BACK_RED, BACK_GOLD, `${UI}bg/bg_coin.webp`, `${UI}bg/bg_gold.webp`, `${UI}cutscene/fx_beam.webp`, `${UI}cutscene/fx_ring.webp`, `${UI}cutscene/cs_bg_legend.webp`, `${UI}cutscene/cs_bg_deva.webp`]) void preload(src);
    },
    close() {
      if (S.anim) return;
      if (S.waiting) { toast("รอผลการสุ่มสักครู่"); return; }
      endDlg(false); closeViewer(); root.hidden = true;
    },
    isOpen: () => !root.hidden,
  };
  return api;
}
