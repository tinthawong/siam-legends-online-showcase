// หน้าต่าง "สมุดสะสม" 4 แท็บ: สมุดมอน (การ์ดมอน) + สมุดปีก + สมุดการ์ด (กาชา) + สมุดสวรรค์ (การ์ดมอนแมพสวรรค์ · แพ็ก card_book_1203) · ดีไซน์ผู้ใช้ card_wing_book/design-reference.html (2026-11-01)
// คลาส cb- ขอบเขตใน #cb-ov · ที่นี่แค่แสดงผลและส่งความตั้งใจ (book_open / card_insert / card_remove / wing_register) · server ตัดสินทุกอย่างแล้วส่ง book_state กลับ
// ข้อมูลการ์ด shared/cardConfig.ts (CARDS เรียงตามแมพ) · ปีก shared/wingBook.ts · ค่ามอน/ดรอป shared/monsterBook.ts (จับคู่ด้วยชื่อมอน · บอสโลกไม่มีในสมุดมอน ใช้ค่าจาก MOBS)
// ฝังการ์ดลงสมุด (แพ็ก card_book_embed 2026-11-04 · กติกา shared/cardBook.ts · ตัวเลข shared/cardBookConfig.ts): แถบสมุด/ดาวใต้การ์ด/โบนัสหน้า/กล่องฝัง/ป๊อปอัป · คลาส cbk- (CSS cardBookEmbed.css)
import "./collectionBook.css";
import "./cardBookEmbed.css";
import { CARDS, CARD_DROP, CARD_SLOT_EQUIP, CARD_SLOT_NAME, ELEMENT_NAME, CARD_BY_ID, DUNGEON_PAGE, boundCardId, cardBaseId, cardDefOf, type BookState, type CardDef, type CardSlot } from "../../../shared/cardConfig";
import {
  BOOK_ERR_TEXT, BOOK_PAGES, HEAVEN_BOOK_MAPS, bookLevel, bookOfCard, type BookKind, confirmDust, isGachaPage, type BookPage, bookStatText, bookTotals, canEmbedCard, cardBookStat, dustOffers, needForNext, pageBonusRows, pageCanEmbed,
  planDustExtra, planEmbedAll, starOf, type BookErr, type CardBookState, type CardBookWire,
  SPASS_PAGE_KEY,
} from "../../../shared/cardBook";
import { BOOK_MAX_STAR, DUST_PER_CARD, DUST_SHOP, PAGE_BONUS_NAME, type PageBonusKind } from "../../../shared/cardBookConfig";
import { DG_CARD_DROP } from "../../../shared/dungeonRewards";
import { cardDropAtMapName } from "../../../shared/cardHeavenDrop";
import { WING_BOOK, WING_TIER_BONUS, type WingTier } from "../../../shared/wingBook";
import { buildMonsterBook, fmtChance, type BookMob } from "../../../shared/monsterBook";
import { MOBS } from "../../../shared/game";
import { ITEMS } from "../../../shared/items";
import { eqIconFiles } from "../../../shared/equipmentBase";
import { QUALITY_NAMES, QUALITY_GLOW } from "../../../shared/gearRoll";
import type { ClientMsg, ServerMsg } from "../../../shared/protocol";
import { isLocked } from "../itemLock";
import { GC_DEVA_LIMIT, GC_RANK_NAME, GC_SLOT_NAME, GC_UNEQUIP_BIA, gcRankOf, isGcTier, type GcRank } from "../../../shared/cardGachaConfig";

export interface CollectionBookDeps { send(m: ClientMsg): void; toast(t: string): void }
export type BookTab = "mon" | "wing" | "gc" | "hv";
export interface CollectionBookApi { handle(m: Extract<ServerMsg, { t: "book_state" }>): void; done(m: Extract<ServerMsg, { t: "cbook_done" | "cbook_error" }>): void; open(tab?: BookTab, card?: string): void; close(): void; isOpen(): boolean }

const UI = "/ui/book";
const CBK = "/ui/cardbook";
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const num = (n: number) => Math.round(n).toLocaleString("en-US");
const thumb = (c: CardDef) => `/sprites/cards/${c.slug}.webp`;
const fullArt = (c: CardDef) => `/sprites/cards/full/${c.slug}.webp`;

// ---------- ข้อมูลคงที่ ----------
interface MapGroup { name: string; cards: CardDef[]; sub: string; page: BookPage }
/** หน้าดันเจี้ยน: โบนัสหน้านับจากการ์ดชุดเดิม 2 ใบ (shared/cardBook.ts DUNGEON_LEGACY_CARDS) */
const LEGACY_TIP = "หน้าดันเจี้ยน: นับการ์ดเจ้าพยัคฆ์ยันต์ทอง + จอมพลออร์คผลึกกระจก";
const dgPct = (c: CardDef) => DG_CARD_DROP[c.dg ?? ""]?.pct ?? 0;
const MAP_GROUPS: MapGroup[] = BOOK_PAGES.map((pg) => {   // ลำดับเดียวกับหน้าสมุดในกติกา (mapIndex)
  const lv = pg.cards.map((c) => c.lv).filter((x): x is number => typeof x === "number");
  const pcts = [...new Set(pg.cards.map(dgPct))];
  const sub = pg.cards.some((c) => c.passOnly) ? "รางวัล Siam Pass · ได้จากพาสเท่านั้น" : lv.length ? `Lv.${Math.min(...lv)}-${Math.max(...lv)}` : pg.name === DUNGEON_PAGE ? `บอสดันเจี้ยน · ดรอป ${pcts.join("/")}% ต่อรอบ` : "ดรอปจากบอสโลก";
  return { name: pg.name, cards: pg.cards, sub: isGachaPage(pg) ? "การ์ดกาชา · ได้จากกาชาการ์ด" : sub, page: pg };
});
/** แท็บสมุดมอน = หน้าแมพโลกมนุษย์/บอสโลก/ดันเจี้ยน · แท็บสมุดการ์ด = หน้ากาชา 5 ระดับ (แพ็ก card_gacha: ที่คั่นแยกระดับ ไม่เพิ่มที่คั่นในสมุดมอน)
 *  แท็บสมุดสวรรค์ = หน้าแมพบนโลกสวรรค์ (BookPage.book "heaven" · แพ็ก card_book_1203 ย้ายสวนซากุระทิพย์/ป่าไผ่สิงห์หินออกจากสมุดมอน · แมพสวรรค์ใหม่เข้าเอง) */
const MON_GROUPS = MAP_GROUPS.filter((g) => g.page.book === "mon");
const GC_GROUPS = MAP_GROUPS.filter((g) => g.page.book === "gc");
const HV_GROUPS = MAP_GROUPS.filter((g) => g.page.book === "heaven");
const TAB_BOOK: Readonly<Record<Exclude<BookTab, "wing">, BookKind>> = { mon: "mon", gc: "gc", hv: "heaven" };
const BOOK_TAB: Readonly<Record<BookKind, Exclude<BookTab, "wing">>> = { mon: "mon", gc: "gc", heaven: "hv" };
/** ที่คั่นสมุดสวรรค์ 10 อัน (แพ็ก: ลำดับตามแมพบนโลกสวรรค์ สวนซากุระทิพย์ = 1 · ลานบัวทิพย์เป็นเมือง ไม่มีที่คั่น) · เกินจำนวนภาพ = วนใช้ */
const HV_MAP_ORDER = [...HEAVEN_BOOK_MAPS].filter((n) => n !== "ลานบัวทิพย์");
const hvMark = (name: string): string => `mk_heaven_${(Math.max(0, HV_MAP_ORDER.indexOf(name)) % 10) + 1}`;
const GC_MK: Readonly<Record<GcRank, string>> = { c: "mk_silver", r: "mk_blue", e: "mk_purple", l: "mk_orange", d: "mk_gold" };   // ธรรมดา เงิน · หายาก น้ำเงิน · ล้ำค่า ม่วง · ตำนาน ส้ม · เทพ ทอง
CARDS.length;   // (CARDS ใช้ผ่าน BOOK_PAGES)
const MKS = ["mk_sky", "mk_green", "mk_jade", "mk_brown", "mk_teal", "mk_gold", "mk_orange", "mk_maroon", "mk_silver", "mk_blue", "mk_purple", "mk_navy", "mk_black", "mk_red", "mk_green", "mk_red"];   // ... สวนซากุระทิพย์ (แดง) · ป่าไผ่สิงห์หิน (เขียว ตามแพ็ก) · บอสโลก (แดง) · ดันเจี้ยนใช้ mk_purple
const MK_DARK = new Set(["mk_gold", "mk_silver", "mk_sky", "mk_heaven_9", "mk_heaven_10"]);   // ที่คั่นสีอ่อน: ตัวอักษรเข้ม (mk_heaven_6 ผลึกอสุรา ผ้าโปร่งแสง เห็นพื้นมืดหลังสมุด จึงใช้ตัวอักษรขาว)
const TIER_NAME: Record<CardDef["tier"], string> = { n: "การ์ดมอน", b: "การ์ดบอสแมพ", w: "การ์ดบอสโลก", d: "การ์ดบอสดันเจี้ยน", gc: "กาชา ธรรมดา", gr: "กาชา หายาก", ge: "กาชา ล้ำค่า", gl: "กาชา ตำนาน", gd: "กาชา เทพ" };
const CBK_FILES = ["bk_badge", "bk_track", "bk_fill", "bk_dust", "bk_btn", "tot_frame", "tot_row", "tot_div", "tot_bon", "dx_plaque", "dx_row", "dx_btn", "dx_btn_off", "ico_hp", "ico_atk", "ico_atkp", "ico_crit", "ico_book"];
let preloaded = false;
const TOT_ICO: Record<string, string> = { hp: "ico_hp", atk: "ico_atk", atkp: "ico_atkp", crit: "ico_crit", book: "ico_book" };
const STAR_RC = ["#c87a3a", "#c87a3a", "#c87a3a", "#e9bd55", "#3fbf8a", "#a35cff", "#ff6a2a"];   // 1-2 ทองแดง · 3 ทอง · 4 หยก · 5 ม่วง · 6/บอสโลก ไฟ
const starsOf = (c: CardDef) => c.tier === "w" ? 6 : Math.max(1, Math.min(6, c.stars || 1));
const RTABS = ["ข้อมูล", "ดรอป", "พบที่"];
const EQ_SLOT_NAME: Record<string, string> = { head_top: "หมวก", armor: "เสื้อ", weapon: "อาวุธ", shield: "โล่", garment: "ผ้าคลุม", shoes: "รองเท้า", acc1: "ของประดับ", acc2: "ของประดับ" };
const WT: Record<WingTier, { color: string; badge: string; l: number; r: number }> = {
  blue: { color: "#2a86d8", badge: "wing_badge_blue", l: 215, r: 55 },
  purple: { color: "#8a3fe0", badge: "wing_badge_purple", l: 215, r: 55 },
  gold: { color: "#c8932f", badge: "wing_badge_gold", l: 190, r: 54 },
};
const TIERS: WingTier[] = ["blue", "purple", "gold"];
const WPER = 8;
const SLOT_ICO: Record<CardSlot, string> = {
  weapon: '<path d="M4 20l3-3M7 17l11-11 2-2-1 4L8 19z" fill="#fbe6a0" stroke="#fbe6a0" stroke-width="1.5" stroke-linejoin="round"/><path d="M5 15l4 4" stroke="#fbe6a0" stroke-width="2" stroke-linecap="round"/>',
  helm: '<path d="M4 16a8 8 0 0116 0v2H4z" fill="#fbe6a0"/><path d="M12 4v4" stroke="#fbe6a0" stroke-width="2" stroke-linecap="round"/>',
  armor: '<path d="M7 4l5 2 5-2 3 4-3 2v10H7V10L4 8z" fill="#fbe6a0"/>',
  cloak: '<path d="M8 4h8l3 16-7-3-7 3z" fill="#fbe6a0"/>',
  shoes: '<path d="M5 6h5v8l9 2v3H5z" fill="#fbe6a0"/>',
  acc: '<circle cx="12" cy="14" r="5" fill="none" stroke="#fbe6a0" stroke-width="2.4"/><path d="M12 4l2 3-2 2-2-2z" fill="#fbe6a0"/>',
};
const FLOUR = (flip: boolean) => `<svg class="cb-flour" viewBox="0 0 44 14" fill="none" stroke="#a8743a" stroke-width="1.4"${flip ? ' style="transform:scaleX(-1)"' : ""}><path d="M0 7h28c4 0 6-5 10-5 3 0 5 3 5 5s-2 5-5 5c-4 0-6-5-10-5"/></svg>`;

let MB: Map<string, BookMob> | null = null;
interface MonInfo { level: number | null; hp: number; atk: number | null; exp: number; boss: boolean; drops: BookMob["drops"]; money: [number, number] | null }
function monInfo(c: CardDef): MonInfo {
  MB ??= new Map(buildMonsterBook().flatMap((g) => g.mobs.map((m) => [m.name, m] as const)));
  const m = MB.get(c.monster);
  if (m) return { level: m.level, hp: m.hp, atk: m.atk, exp: m.exp, boss: m.boss, drops: m.drops, money: m.money };
  const d = MOBS[c.mob];
  return { level: d?.level ?? c.lv, hp: d?.maxHp ?? 0, atk: d?.atk ?? null, exp: d?.exp ?? 0, boss: true, drops: [], money: null };
}
const itemIcon = (item: string): string => {
  const d = ITEMS[item]; if (!d) return "";
  if (d.eqIcon) return eqIconFiles(d.eqIcon).src;
  return d.icon ? `/sprites/items/${d.icon}-64.png` : "";
};
const splitFx = (f: string): [string, string] => { const i = f.lastIndexOf(" "); return i > 0 ? [f.slice(0, i), f.slice(i + 1)] : [f, ""]; };
const badgeStyle = (t: WingTier, h: number) => {
  const b = WT[t], l = Math.round(b.l * h / 220), r = Math.round(b.r * h / 220);
  return `border-image:url(${UI}/ui/${b.badge}.png) 0 ${b.r} 0 ${b.l} fill / 0 ${r}px 0 ${l}px;border-width:0 ${r}px 0 ${l}px`;
};

export function createCollectionBook(d: CollectionBookDeps): CollectionBookApi {
  const ov = document.createElement("div"); ov.id = "cb-ov"; ov.hidden = true;
  ov.innerHTML = `<div class="cb-fit"><div class="cb-marks" role="tablist" aria-label="แมพ"></div><div class="cb-tabs" role="tablist" aria-label="หน้าข้อมูล"></div>
<div class="cb-book"><section class="cb-pg cb-l"><div class="cb-pin cb-left"></div></section><section class="cb-pg cb-r"><div class="cb-pin cb-right"></div></section>
<button class="cb-title" data-bk="mon">สมุดมอน</button><button class="cb-title cb-t2" data-bk="wing">สมุดปีก</button><button class="cb-title cb-t3" data-bk="gc">สมุดการ์ด</button><button class="cb-title cb-t4" data-bk="hv">สมุดสวรรค์</button><div class="cb-rod"></div>
<button class="cb-close" data-act="close" aria-label="ปิด"></button><div class="cb-dlgwrap"></div><div class="cb-toast"></div></div></div>
<div class="cb-cz"><div class="cb-stg"><div class="cb-flip"><img class="cb-front" alt=""><div class="cb-shine"></div><img class="cb-back" alt="" src="${UI}/ui/card_back.png"></div></div>
<button class="cb-x" data-z="x" aria-label="ปิด">✕</button><div class="cb-tools"><button data-z="l" aria-label="หมุนซ้าย">◀</button><button data-z="flip">พลิกการ์ด</button><button data-z="spin">หมุนอัตโนมัติ</button><button data-z="reset">รีเซ็ต</button><button data-z="r" aria-label="หมุนขวา">▶</button></div>
<p>ลากซ้าย/ขวาตรงไหนก็ได้เพื่อหมุน 360° · คลิกพื้นหลังเพื่อปิด</p></div>`;
  document.body.appendChild(ov);
  const $ = <T extends HTMLElement>(sel: string) => ov.querySelector<T>(sel)!;
  const fitEl = $(".cb-fit"), book = $(".cb-book"), leftEl = $(".cb-left"), rightEl = $(".cb-right"), rpg = $(".cb-pg.cb-r");
  const marksEl = $(".cb-marks"), tabsEl = $(".cb-tabs"), dlgEl = $(".cb-dlgwrap"), toastEl = $(".cb-toast");

  const S = {
    st: null as BookState | null, tab: "mon" as BookTab, port: false,
    mapI: 0, cardI: 0, rtab: 0, filt: "all" as "all" | "have" | "miss", q: "", page: 0,
    wI: 0, wPg: 0, right: false, dlg: null as null | "sock" | "wing" | "wout" | "tot" | "dx" | "conf" | "tut",
    conf: null as null | { k: "embed"; card: string } | { k: "dust"; card: string } | { k: "all"; page: number } | { k: "extra"; page: number } | { k: "gceq"; card: string },
    tutShown: false, flash: "",
    pend: null as null | { k: "ins"; inst: string; idx: number; card: string } | { k: "rm"; inst: string; idx: number } | { k: "wing"; kind: string },
    pop: null as null | { inst: string; idx: number },
  };
  let toastT = 0;
  const toast = (t: string, ms = 1800) => {
    if (ov.hidden) { d.toast(t); return; }
    toastEl.textContent = t; toastEl.classList.add("cb-on"); clearTimeout(toastT); toastT = window.setTimeout(() => toastEl.classList.remove("cb-on"), ms);
  };
  const seenSet = () => new Set(S.st?.seen ?? []);
  const owned = (id: string) => S.st?.cards[id] ?? 0;   // server รวมใบผูกตัวละคร (<การ์ด>_cb) แล้ว
  const boundN = (id: string) => S.st?.bound?.[id] ?? 0;
  const groups = (): MapGroup[] => (S.tab === "gc" ? GC_GROUPS : S.tab === "hv" ? HV_GROUPS : MON_GROUPS);
  const curPage = (): BookPage | undefined => groups()[S.mapI]?.page;
  const curCard = () => groups()[S.mapI]?.cards[S.cardI] ?? groups()[0]?.cards[0] ?? CARDS[0];
  // ---------- ฝังสมุด ----------
  const bkw = (): CardBookWire | undefined => S.st?.book;
  const bkState = (): CardBookState | null => { const b = bkw(); return b ? { s: b.s, d: b.d, x: b.x, l: b.l, c: b.c } : null; };
  const seenF = (id: string) => seenSet().has(id);
  /** ล็อกในกระเป๋า (ใบปกติหรือใบผูก) = server ไม่ให้ฝัง/ย่อย · ฝังทั้งหมด/ย่อยเกินข้าม */
  const bagLock = (id: string) => isLocked(id) || isLocked(boundCardId(id));
  const canEmb = (c: CardDef) => { const b = bkw(); return !!b && canEmbedCard(b, c, owned, seenF, bagLock); };
  const matchEquip = (c: CardDef) => (S.st?.equip ?? []).filter((e) => CARD_SLOT_EQUIP[c.slot].includes(e.slot));
  const wingStatus = (kind: string): "reg" | "bag" | "no" => S.st?.wings.registered.includes(kind) ? "reg" : S.st?.wings.inBag.includes(kind) ? "bag" : "no";

  // ---------- ย่อ/ขยายให้พอดีจอ ----------
  function fit(force = false) {
    if (ov.hidden) return;
    const vw = window.innerWidth, vh = window.innerHeight, port = vw / vh < 0.8;
    if (force || port !== S.port) { S.port = port; ov.classList.toggle("cb-port", port); if (!port) S.right = false; render(); }
    if (port) { const s = Math.min(vw / 490, vh / 815, 1.6); fitEl.style.transform = `scale(${s}) translate(-226px,-372px)`; }
    else { const s = Math.min(vw / 1330, vh / 650, 1.4); fitEl.style.transform = `scale(${s}) translate(-438px,-285px)`; }
  }
  window.addEventListener("resize", () => fit());

  // ---------- สมุดมอน ----------
  function marks() {
    const seen = seenSet();
    marksEl.innerHTML = groups().map((g, i) => {
      const gr = isGachaPage(g.page) ? (g.page.key.slice(6) as GcRank) : null;
      const mk = gr ? GC_MK[gr] : g.page.key === SPASS_PAGE_KEY ? "mk_pass" : g.page.book === "heaven" ? hvMark(g.name) : g.name === DUNGEON_PAGE ? "mk_purple" : MKS[i % MKS.length], b = bkw(), dot = !!b && pageCanEmbed(b, g.page, owned, seenF, bagLock);
      return `<button class="cb-mk${MK_DARK.has(mk) ? " cb-dark" : ""}${i === S.mapI ? " cb-on" : ""}" role="tab" aria-selected="${i === S.mapI}" data-m="${i}" title="${esc(g.name)}" style="--img:url(${UI}/${mk}.png)">${dot ? '<i class="cbk-dot" aria-label="มีการ์ดฝังได้"></i>' : ""}<span class="cb-lb">${esc(gr ? GC_RANK_NAME[gr] : g.name)}</span><span class="cb-n">${g.cards.filter((c) => seen.has(c.id)).length}</span></button>`;
    }).join("");
  }
  function cardCell(c: CardDef, i: number, seen: Set<string>) {
    const miss = !seen.has(c.id), n = owned(c.id), st = starsOf(c);
    // ยังไม่เคยได้: โชว์หน้าการ์ดจริงเป็นสีเทา + ป้าย "ยังไม่ได้" (ผู้ใช้สั่ง 2026-11-01 · คนจะได้รู้ว่าควรหาการ์ดไหน · เดิมกรอบ "?")
    const art = `<img class="cb-full" src="${thumb(c)}" alt="" loading="lazy">${miss ? '<span class="cb-nogot">ยังไม่ได้</span>' : ""}`;
    const b = bkw(), bs = b ? starOf(b, c.id) : 0, can = canEmb(c);
    const strip = b ? `<span class="cbk-strip" aria-label="ฝัง ${bs} ดาว">${Array.from({ length: BOOK_MAX_STAR }, (_, k) => `<i${k < bs ? ' class="cbk-on"' : ""}></i>`).join("")}</span>` : "";
    return `<button class="cb-card cb-t-${c.tier} cb-st${st}${miss ? " cb-miss" : ""}${i === S.cardI ? " cb-on" : ""}${can ? " cbk-can" : ""}${S.flash === c.id ? " cbk-flash" : ""}" data-ci="${i}" aria-pressed="${i === S.cardI}" aria-label="${esc(c.name)}${miss ? " (ยังไม่ได้)" : ""}${can ? " (ฝังได้)" : ""}">${art}${c.bookOnly ? "" : `<span class="cb-gem"><svg viewBox="0 0 24 24">${SLOT_ICO[c.slot]}</svg></span>`}${n > 0 ? `<span class="cb-own">×${n}</span>` : ""}${can ? '<span class="cbk-plus">+</span>' : ""}${strip}</button>`;
  }
  function monLeft() {
    const g = groups()[S.mapI], seen = seenSet(), got = g.cards.filter((c) => seen.has(c.id)).length;
    const list = g.cards.map((c, i) => [c, i] as const).filter(([c]) => (S.filt === "all" || (S.filt === "have" ? owned(c.id) > 0 : !seen.has(c.id))) && (!S.q || c.monster.includes(S.q) || c.name.includes(S.q)));
    const per = 10, pages = Math.max(1, Math.ceil(list.length / per));   // ฝังสมุด: ตาราง 2 แถว (แต่ละแมพไม่เกิน 6 ใบ) · ไม่มีแถบเปลี่ยนหน้า
    if (S.page >= pages) S.page = pages - 1;
    const cells = list.slice(S.page * per, S.page * per + per).map(([c, i]) => cardCell(c, i, seen));
    while (cells.length < per) cells.push(`<span class="cb-empty"><img src="${UI}/card_empty.png" alt=""></span>`);
    leftEl.innerHTML = `<div class="cb-hdr cb-mh"><img src="${UI}/ui/mon_header.png" alt=""><div class="cb-wt"><b>${esc(g.name)}</b><small>${esc(g.sub)}</small></div><div class="cb-wc"><b>${got}</b><small>/ ${g.cards.length}</small></div></div>
${bookBarHtml()}
<select class="cb-mapsel" aria-label="เลือกแมพ">${groups().map((x, i) => `<option value="${i}"${i === S.mapI ? " selected" : ""}>${esc(x.name)} (${x.cards.filter((c) => seen.has(c.id)).length}/${x.cards.length})</option>`).join("")}</select>
<div class="cb-search"><input class="cb-qin" placeholder="${S.tab === "gc" ? "ค้นหาชื่อการ์ด" : "ค้นหาชื่อมอน"}" value="${esc(S.q)}" aria-label="${S.tab === "gc" ? "ค้นหาชื่อการ์ด" : "ค้นหาชื่อมอน"}">${([["all", "ทั้งหมด"], ["have", "มีอยู่"], ["miss", "ยังไม่ได้"]] as const).map(([k, t]) => `<button class="cb-chip${S.filt === k ? " cb-on" : ""}" data-f="${k}">${t}</button>`).join("")}</div>
<div class="cb-grid cbk-grid">${cells.join("")}</div>
${pages > 1 ? `<div class="cb-pager cbk-pager"><button class="cb-arr" data-pg="-1" style="--i:url(${UI}/arr_l.png)" ${S.page > 0 ? "" : "disabled"} aria-label="หน้าก่อน"></button><span>หน้า ${S.page + 1} / ${pages}</span><button class="cb-arr" data-pg="1" style="--i:url(${UI}/arr_r.png)" ${S.page < pages - 1 ? "" : "disabled"} aria-label="หน้าถัดไป"></button></div>` : ""}
${pageBonusHtml()}`;
  }
  function bookBarHtml(): string {
    const b = bkw(); if (!b) return "";
    const lv = bookLevel(b.x), pct = Math.min(100, Math.round((lv.cur / lv.need) * 100));
    return `<div class="cbk-bar"><span class="cbk-badge" title="เลเวลสมุด · exp ${num(lv.cur)}/${num(lv.need)}">Lv.${lv.lv}</span><span class="cbk-track" title="exp สมุด ${num(lv.cur)}/${num(lv.need)}">${pct > 0 ? `<i style="width:max(6px,calc((100% + 8px) * ${pct / 100}))"></i>` : ""}</span><span class="cbk-dust" title="ผงการ์ด"><img src="${CBK}/bk_dust.png" alt="ผงการ์ด">${num(b.d)}</span><button class="cbk-sbtn" data-act="dx">แลกผง</button><button class="cbk-sbtn" data-act="tot">ค่ารวม</button></div>`;
  }
  function pageBonusHtml(): string {
    const b = bkw(), pg = curPage(); if (!b || !pg) return "";
    const st = bkState()!, canAll = pageCanEmbed(b, pg, owned, seenF, bagLock);
    return `<div class="cbk-pb"><div class="cbk-pbh"><span>โบนัสหน้า ${esc(isGachaPage(pg) ? GC_RANK_NAME[pg.key.slice(6) as GcRank] : pg.name)}</span><button class="cbk-sbtn cbk-s22${canAll ? " cbk-glow" : ""}" data-act="all">ฝังทั้งหมด</button><button class="cbk-sbtn cbk-s22" data-act="extra">ย่อยเกิน</button></div>
${pageBonusRows(pg, st).map((r) => `<div class="cbk-pr${r.done ? " cbk-done" : ""}"${r.legacy ? ` title="${LEGACY_TIP}"` : ""}><b>${r.label}</b><span>${esc(r.text)}</span><em>${r.done ? "ปลดแล้ว" : `${r.got}/${r.total}`}</em></div>`).join("")}</div>`;
  }
  /** กล่อง "ฝังสมุด" บนสุดของแท็บข้อมูล */
  function embedBoxHtml(c: CardDef): string {
    const b = bkw();
    if (!b) return '<div class="cbk-ebox cbk-off">ระบบฝังสมุดยังไม่เปิด</div>';
    const st = starOf(b, c.id), n = owned(c.id), need = needForNext(c.tier, st), locked = b.l.includes(c.id), bagL = bagLock(c.id), full = st >= BOOK_MAX_STAR;
    const stars = Array.from({ length: BOOK_MAX_STAR }, (_, k) => `<i class="${k < st ? "cbk-on" : k === st ? "cbk-next" : ""}"></i>`).join("");
    const nowT = st > 0 ? bookStatText(cardBookStat(c, st)) : "ยังไม่มี";
    const prog = full ? 100 : Math.min(100, Math.round((n / Math.max(1, need)) * 100));
    return `<div class="cbk-ebox${S.flash === c.id ? " cbk-flash" : ""}"><div class="cbk-bstars" aria-label="ฝังแล้ว ${st} ดาว">${stars}</div>
<div class="cbk-erow"><span>ตอนนี้ ★${st}</span><b class="cbk-g">${nowT}</b></div>
<div class="cbk-erow"><span>${full ? "ฝังเต็ม ★5 แล้ว" : `ฝัง ★${st + 1}`}</span><b class="cbk-o">${full ? "" : bookStatText(cardBookStat(c, st + 1))}</b></div>
<div class="cbk-erow cbk-need"><span>${full ? `มี ${n} ใบ` : `ใช้การ์ด ${need} ใบ · มี ${n}`}</span><span class="cbk-prog"><i style="width:${prog}%"></i></span></div>
<div class="cbk-erow cbk-foot"><small>${bagL ? "ล็อกอยู่ในกระเป๋า ฝัง/ย่อยไม่ได้" : "ฝังแล้วการ์ดหาย ค่าพลังถาวร"}</small><span><button class="cbk-mini${locked ? " cbk-lk" : ""}" data-act="lock" aria-pressed="${locked}" title="ล็อกแล้ว ฝัง/ย่อย/ฝังทั้งหมด/ย่อยเกิน จะไม่แตะการ์ดนี้ (ยังใส่อุปกรณ์/ขายได้)">${locked ? "ปลดล็อก" : "ล็อก"}</button><button class="cbk-mini cbk-pur" data-act="dust1" ${n > 0 && !locked && !bagL ? "" : "disabled"}>ย่อย 1 ใบ +${DUST_PER_CARD[c.tier]} ผง</button></span></div></div>`;
  }
  function rtabs() {
    tabsEl.innerHTML = RTABS.map((t, i) => `<button class="cb-tb${i === S.rtab ? " cb-on" : ""}" role="tab" aria-selected="${i === S.rtab}" data-rt="${i}">${t}</button>`).join("");
  }
  function monRight() {
    const c = curCard(), seen = seenSet(), miss = !seen.has(c.id), n = owned(c.id), st = starsOf(c), info = monInfo(c);
    const kv = (rows: [string, string, string?][]) => `<dl class="cb-kv">${rows.map(([k, v, cls]) => `<dt>${k}</dt><dd${cls ? ` class="${cls}"` : ""}>${v}</dd>`).join("")}</dl>`;
    let body = "";
    const gc = isGcTier(c.tier), gEq = gc ? Object.entries(S.st?.gcEq ?? {}).find(([, id]) => cardBaseId(id ?? "") === c.id)?.[0] as CardSlot | undefined : undefined;
    if (gc && S.rtab === 1) body = `<p class="cb-sec">ได้จาก</p>${kv([["กาชาการ์ด", "ตู้เบี้ย / ตู้ทอง"]])}`;
    else if (gc && S.rtab === 2) body = `<p class="cb-sec">พบที่</p>${kv([["กาชาการ์ด", "ตู้เบี้ย และ ตู้ทอง"], ["ระดับ", `กาชา ${GC_RANK_NAME[gcRankOf(c)]}`]])}`;
    else if (gc) body = `${embedBoxHtml(c)}<p class="cb-sec">เอฟเฟกต์การ์ด (ใส่อุปกรณ์)</p>${kv(c.fx.map((f) => { const [k, v] = splitFx(f); return [esc(k), esc(v), "cb-up"] as [string, string, string]; }))}
<p class="cb-sec">การ์ด</p>${kv([["ใส่ในช่อง", `${GC_SLOT_NAME[c.slot]} (ช่องการ์ดกาชา)`], ["ใส่อยู่", gEq ? GC_SLOT_NAME[gEq] : "-"], ["มีในกระเป๋า", `${n} ใบ${boundN(c.id) ? ` (ผูกตัวละคร ${boundN(c.id)})` : ""}`]])}`;
    else if (S.rtab === 0) {
      body = `${embedBoxHtml(c)}<p class="cb-sec">เอฟเฟกต์การ์ด (ใส่อุปกรณ์)</p>${c.fx.length ? kv(c.fx.map((f) => { const [k, v] = splitFx(f); return [esc(k), esc(v), "cb-up"] as [string, string, string]; })) : '<div class="cb-hid">ยังไม่มีเอฟเฟกต์ใส่อุปกรณ์ (ใช้ฝังสมุด)</div>'}
<p class="cb-sec">การ์ด</p>${kv([["ใส่ในช่อง", c.bookOnly ? "-" : CARD_SLOT_NAME[c.slot]], ...(c.element ? [["ธาตุ", ELEMENT_NAME[c.element]] as [string, string]] : []), ["มีในกระเป๋า", `${n} ใบ${boundN(c.id) ? ` (ผูกตัวละคร ${boundN(c.id)})` : ""}`]])}`;
    } else if (S.rtab === 1) {
      const rate = cardDropAtMapName(CARD_DROP[c.tier], c.map);   // แมพสวรรค์ ×0.4 (shared/cardHeavenDrop.ts)
      body = `<p class="cb-sec">การ์ด</p>${kv([[esc(c.name), c.passOnly ? "รางวัล Siam Pass (ไม่ดรอป)" : c.tier === "d" ? `${dgPct(c)}% ต่อคนต่อรอบเคลียร์` : rate ? `1 ใน ${num(1 / rate)}${c.tier === "w" ? " ต่อคน" : ""}` : "-"]])}
<p class="cb-sec">ของดรอป</p>${info.drops.length ? kv(info.drops.map((x) => [esc(x.label), `${x.text ? esc(x.text) : fmtChance(x.chance)}${x.note ? `<small>${esc(x.note)}</small>` : ""}`] as [string, string])) : '<div class="cb-hid">ยังไม่มีข้อมูลของดรอป</div>'}`;
    } else {
      body = `<p class="cb-sec">พบที่</p>${kv([["แมพ", esc(c.map)], ["เลเวล", info.level != null ? `Lv.${info.level}` : "-"], ...(info.boss ? [["ประเภท", c.tier === "w" ? "บอสโลก" : "บอส"] as [string, string]] : [])])}
<p class="cb-sec">ค่าพลังมอน</p>${kv([["HP", num(info.hp)], ...(info.atk != null ? [["ATK", num(info.atk)] as [string, string]] : []), ["EXP", num(info.exp)], ...(info.money ? [["เบี้ย", `${num(info.money[0])}-${num(info.money[1])}`] as [string, string]] : [])])}`;
    }
    const starImg = st >= 6 ? `${UI}/ui/star_fire.png` : `${UI}/ui/star_gold.png`;
    const stage = `${miss ? "" : '<div class="cb-rays"></div><div class="cb-halo"></div>'}<img class="cb-ped" src="${UI}/ui/pedestal.png" alt=""><button class="cb-big${miss ? " cb-gray" : ""}" data-act="zoom" title="แตะเพื่อขยาย" aria-label="ดูการ์ดแบบขยาย"><img src="${thumb(c)}" alt=""></button>${miss ? '<span class="cb-nogot cb-nogot-big">ยังไม่ได้</span>' : ""}`;
    rightEl.innerHTML = `<div class="cb-rhead">${FLOUR(false)}<h2>${esc(c.monster)}</h2>${FLOUR(true)}</div>
<p class="cb-sub2"><span class="cb-stars cb-s${st}" aria-label="${st} ดาว">${`<img src="${starImg}" alt="">`.repeat(st)}</span><br><span class="cb-pill cb-t-${c.tier}">${TIER_NAME[c.tier]}</span>${miss ? ` <span class="cb-pill cb-nogotpill" title="${gc ? "สุ่มจากกาชาการ์ดเพื่อรับการ์ด" : "ล่ามอนตัวนี้เพื่อรับการ์ด"}">ยังไม่ได้</span>` : ""}${c.lv ? ` &nbsp;Lv.${c.lv}` : ""}</p>
<div class="cb-stage${S.flash === c.id ? " cbk-flashs" : ""}" style="--rc:${STAR_RC[st]}">${stage}</div>
<div class="cb-ptabs">${RTABS.map((t, i) => `<button class="cb-chip${i === S.rtab ? " cb-on" : ""}" data-rt="${i}">${t}</button>`).join("")}</div>
<div class="cb-body">${body}</div>
<div class="cb-btns cbk-btns3"><button class="cb-btn cb-back" data-act="back">กลับ</button>${embedBtn(c)}${gc ? `<button class="cb-btn" data-act="gcsock" ${n > 0 ? "" : "disabled"} title="${n > 0 ? `ใส่ช่องการ์ดกาชา (${GC_SLOT_NAME[c.slot]})` : "ยังไม่มีการ์ดใบนี้ในกระเป๋า"}">ใส่อุปกรณ์</button>` : `<button class="cb-btn" data-act="sock" ${n > 0 && !c.bookOnly ? "" : "disabled"}`} ${gc ? "" : `title="${c.bookOnly ? "การ์ดนี้ยังใส่อุปกรณ์ไม่ได้" : n > 0 ? "ไปที่ช่างตีบวก หน้าใส่การ์ด" : "ยังไม่มีการ์ดใบนี้ในกระเป๋า"}">ใส่อุปกรณ์</button>`}<button class="cb-btn" data-act="sell" ${n > 0 ? "" : "disabled"} title="เปิดตลาดผู้เล่น">ขายตลาด</button></div>`;
  }

  function embedBtn(c: CardDef): string {
    const b = bkw(), full = !!b && starOf(b, c.id) >= BOOK_MAX_STAR;
    if (full) return '<button class="cb-btn" data-act="embed" disabled>ฝังเต็มแล้ว</button>';
    return `<button class="cb-btn cb-gold" data-act="embed" ${canEmb(c) ? "" : "disabled"} title="${b ? (b.l.includes(c.id) ? "การ์ดนี้ล็อกในสมุด" : bagLock(c.id) ? "การ์ดนี้ล็อกอยู่ในกระเป๋า ปลดล็อกในกระเป๋าก่อน" : `ใช้การ์ด ${needForNext(c.tier, starOf(b, c.id))} ใบ`) : "ระบบฝังสมุดยังไม่เปิด"}">ฝังสมุด</button>`;
  }

  // ---------- สมุดปีก ----------
  function wingLeft() {
    const st = S.st!, total = WING_BOOK.length, reg = WING_BOOK.filter((w) => st.wings.registered.includes(w.kind)).length;
    const pages = Math.max(1, Math.ceil(total / WPER)); if (S.wPg >= pages) S.wPg = pages - 1;
    const cells = WING_BOOK.slice(S.wPg * WPER, S.wPg * WPER + WPER).map((w, j) => {
      const i = S.wPg * WPER + j, s = wingStatus(w.kind), px = w.art.startsWith("/sprites/");
      return `<button class="cb-wslot${s === "bag" ? " cb-wait" : s === "no" ? " cb-miss" : ""}${i === S.wI ? " cb-on" : ""}" data-w="${i}" aria-pressed="${i === S.wI}"><span class="cb-rr" style="background:${WT[w.tier].color}"></span><img${px ? ' class="cb-px"' : ""} src="${w.art}" alt=""><span class="cb-nm">${s === "no" ? "???" : esc(w.name)}</span>${s === "reg" ? `<span class="cb-tg">+${num(WING_TIER_BONUS[w.tier].hp)}</span>` : s === "bag" ? '<span class="cb-tg">เก็บได้</span>' : ""}</button>`;
    });
    while (cells.length < WPER) cells.push('<span class="cb-wslot cb-soon"><span class="cb-nm">เร็ว ๆ นี้</span></span>');
    leftEl.innerHTML = `<div class="cb-hdr cb-wh"><img src="${UI}/ui/wing_header.png" alt=""><div class="cb-wt"><b>สมุดปีก</b><small>HP <em>+${num(st.bonus.hp)}</em> · สเตตัส <em>+${st.bonus.statPct}%</em></small></div><div class="cb-wc"><b>${reg}</b><small>/ ${total}</small></div></div>
<div class="cb-wgrid">${cells.join("")}</div>
<div class="cb-wpager"><button class="cb-wa" data-wpg="-1" ${S.wPg > 0 ? "" : "disabled"} aria-label="หน้าก่อน"><img src="${UI}/ui/page_arrow_l.png" alt=""></button><span>หน้า ${S.wPg + 1} / ${pages}</span><button class="cb-wa" data-wpg="1" ${S.wPg < pages - 1 ? "" : "disabled"} aria-label="หน้าถัดไป"><img src="${UI}/ui/page_arrow_r.png" alt=""></button></div>
<div class="cb-wbadges">${TIERS.map((t) => {
      const all = WING_BOOK.filter((w) => w.tier === t), got = all.filter((w) => st.wings.registered.includes(w.kind)).length, b = WING_TIER_BONUS[t];
      return `<div class="cb-wbd${got === all.length && all.length ? " cb-full" : ""}" style="${badgeStyle(t, 26)}"><b>HP +${num(b.hp)} · สเตตัส +${b.statPct}%</b><small>เก็บ ${got}/${all.length}</small></div>`;
    }).join("")}</div>`;
  }
  function wingRight() {
    const w = WING_BOOK[S.wI] ?? WING_BOOK[0]; if (!w) { rightEl.innerHTML = ""; return; }
    const s = wingStatus(w.kind), miss = s === "no", b = WING_TIER_BONUS[w.tier], px = w.art.startsWith("/sprites/");
    const stl = s === "reg" ? ["เก็บแล้ว", "cb-ok"] : s === "bag" ? ["มีในกระเป๋า", "cb-wt"] : ["ยังไม่มี", "cb-no"];
    rightEl.innerHTML = `<div class="cb-rhead">${FLOUR(false)}<h2>${miss ? "???" : esc(w.name)}</h2>${FLOUR(true)}</div>
<p class="cb-wrar"><span class="cb-rpill" style="background:${WT[w.tier].color}">ปีกสี${b.name}</span><span class="cb-wst ${stl[1]}">${stl[0]}</span></p>
<div class="cb-wstage${miss ? " cb-miss" : ""}" style="--rc:${WT[w.tier].color}"><img class="cb-ped" src="${UI}/ui/pedestal.png" alt=""><div class="cb-rays"></div><div class="cb-halo"></div><img class="cb-wi${px ? " cb-px" : ""}" src="${w.art}" alt="">${[0, 1, 2, 3, 4, 5].map((i) => `<i class="cb-pt" style="left:${18 + i * 13}%;animation-delay:${i * 0.45}s"></i>`).join("")}</div>
<div class="cb-wbd cb-bigb" style="${badgeStyle(w.tier, 34)}"><b>HP +${num(b.hp)}</b><b>สเตตัส +${b.statPct}%</b></div>
<dl class="cb-kv cb-wkv"><dt>ได้จาก</dt><dd>${esc(w.src)}</dd><dt>เมื่อเก็บ</dt><dd>${s === "reg" ? "ได้รับโบนัสแล้ว" : "ได้โบนัสถาวรทันที"}</dd></dl>
<div class="cb-btns"><button class="cb-btn cb-back" data-act="back">กลับ</button>${s === "reg" ? `<button class="cb-btn" data-act="wout">เอาออกจากสมุด</button>` : `<button class="cb-btn cb-gold" data-act="wreg" ${s === "bag" ? "" : "disabled"}>เก็บเข้าสมุด</button>`}<button class="cb-btn" data-act="wtry">ลองใส่</button></div>`;
  }

  // ---------- กล่องโต้ตอบ ----------
  const frame = (title: string, body: string, label: string) => `<div class="cb-dlg cbk-dlg" data-act="dlgx"><div class="cbk-frame" role="dialog" aria-label="${esc(label)}"><div class="cbk-ftitle">${esc(title)}</div><div class="cbk-fin">${body}</div></div></div>`;
  function bookDialog(): boolean {
    const b = bkw(), st = bkState(), pg = curPage();
    if (!S.dlg || !["tot", "dx", "conf", "tut"].includes(S.dlg)) return false;
    if (!b || !st || !pg) { S.dlg = null; dlgEl.innerHTML = ""; return true; }
    if (S.dlg === "tut") {
      dlgEl.innerHTML = frame("สมุดมอน: ฝังการ์ด", `<ol class="cbk-tut"><li><b>ฝังการ์ดได้ค่าพลังถาวร</b><span>การ์ดที่ฝังจะหายจากกระเป๋า ได้ HP/ATK ติดตัวละครตลอดไป ไม่ต้องใส่อุปกรณ์</span></li><li><b>ฝังครบหน้าได้โบนัสหน้า</b><span>ทุกช่องในแมพถึง ★1 / ★3 / ★5 ปลดโบนัส EXP ดรอป เบี้ย และฉายา</span></li><li><b>การ์ดเกินย่อยเป็นผง</b><span>เอาผงไปแลกการ์ดที่ยังขาดในหน้านั้นได้</span></li></ol><div class="cbk-frow"><button class="cb-btn cb-gold" data-act="tutok">เข้าใจแล้ว</button></div>`, "คำแนะนำสมุดมอน");
      return true;
    }
    if (S.dlg === "tot") {
      const t = bookTotals(st), row = (ico: string, k: string, v: string) => `<div class="cbk-trow"><img src="${CBK}/${TOT_ICO[ico]}.png" alt=""><span>${k}</span><b>${v}</b></div>`;
      const pct = (n: number) => `+${Math.round(n * 100) / 100}%`;
      const bon = (Object.keys(t.page) as PageBonusKind[]).filter((k) => t.page[k] > 0).map((k) => `<div class="cbk-bon">${PAGE_BONUS_NAME[k]} +${t.page[k]}%</div>`).concat(t.titles.map((x) => `<div class="cbk-bon cbk-ttl">ฉายา「${esc(x)}」</div>`));
      dlgEl.innerHTML = frame("ค่าพลังรวมจากสมุด", `<div class="cbk-trows">${row("hp", "HP", `+${num(t.hp)}`)}${row("atk", "ATK/MATK", `+${num(t.atk)}`)}${row("atkp", "ATK/MATK (%)", pct(t.atkPct))}${row("crit", "คริติคอล", pct(t.critPct))}${t.stat ? row("book", "ทุกสเตตัส", `+${num(t.stat)}`) : ""}${t.hpPct ? row("hp", "HP สูงสุด (%)", pct(t.hpPct)) : ""}${t.matkPct ? row("atkp", "MATK (%)", pct(t.matkPct)) : ""}${t.bossPct ? row("atkp", "ดาเมจกับบอส", pct(t.bossPct)) : ""}${t.defPct ? row("book", "DEF (%)", pct(t.defPct)) : ""}${t.reflect ? row("book", "สะท้อนดาเมจ", `${Math.round(t.reflect * 100) / 100}%`) : ""}${t.reduce ? row("book", "ลดดาเมจที่ได้รับ", `${Math.round(t.reduce * 100) / 100}%`) : ""}${t.cdr ? row("book", "ลดคูลดาวน์", `${Math.round(t.cdr * 100) / 100}%`) : ""}${row("book", `เลเวลสมุด ${t.lv}`, `HP ทั้งหมด +${t.lvHpPct}%`)}</div>
<div class="cbk-th"><span>โบนัสหน้าที่ปลดแล้ว (${t.pageCount + t.titles.length})</span><i></i></div><div class="cbk-bons">${bon.join("") || '<p class="cbk-none">ยังไม่มี ฝังครบทุกช่องในหน้าเพื่อปลด</p>'}</div>
${t.titles.length ? '<p class="cbk-note">ฉายาที่ปลดแล้ว (ยังเป็นข้อความ ใส่โชว์บนหัวไม่ได้)</p>' : ""}<div class="cbk-frow"><button class="cb-btn cbk-close" data-act="dlgx">ปิด</button></div>`, "ค่าพลังรวมจากสมุด");
      return true;
    }
    if (S.dlg === "dx") {
      const seen = seenSet();
      const rows = dustOffers(st, pg).map((o) => {
        const ok = b.d >= o.cost, c = o.kind === "card" ? cardDefOf(o.item) : undefined, sh = DUST_SHOP.find((x) => x.item === o.item);
        const miss = !!c && !seen.has(c.id);
        const pic = c ? `<img class="${miss ? "cbk-shadow" : ""}" src="${thumb(c)}" alt="">` : `<img class="cbk-yan" src="/ui/dungeon2/items/${sh?.icon ?? "yan_guard2"}.png" alt="">`;
        const name = c ? (miss ? "???" : esc(c.name)) : esc(sh?.name ?? ITEMS[o.item]?.name ?? o.item);
        const sub = c ? `★${starOf(st, c.id)} · มี ${owned(c.id)} ใบ · ได้แบบผูกตัวละคร` : `มี ${owned(o.item)} ชิ้น`;
        return `<div class="cbk-dxr"><span class="cbk-dxc">${pic}</span><span class="cbk-dxn"><b>${name}</b><small>${sub}</small></span><button class="cbk-dxb${ok ? "" : " cbk-off"}" data-buy="${esc(o.key)}" ${ok ? "" : "disabled"} aria-label="แลก ${num(o.cost)} ผง">${ok ? "" : `<img src="${CBK}/bk_dust.png" alt="">`}${num(o.cost)}</button></div>`;
      });
      dlgEl.innerHTML = frame(`แลกผงการ์ด · ${isGachaPage(pg) ? GC_RANK_NAME[pg.key.slice(6) as GcRank] : pg.name}`, `<div class="cbk-plaque">${num(b.d)} ผง</div><div class="cbk-dxl">${rows.join("")}</div><p class="cbk-note">ผงได้จากย่อยการ์ด · แลกการ์ดได้เฉพาะ${isGachaPage(pg) ? "ระดับ" : "แมพ"}นี้<br>การ์ดที่แลกด้วยผงเป็นแบบผูกตัวละคร: ลงตลาด/เทรด/ฝากคลังไม่ได้ (ฝังสมุด ย่อย ใส่อุปกรณ์ได้)</p><div class="cbk-frow"><button class="cb-btn cbk-close" data-act="dlgx">ปิด</button></div>`, "แลกผงการ์ด");
      return true;
    }
    // ยืนยัน
    const cf = S.conf; if (!cf) { S.dlg = null; dlgEl.innerHTML = ""; return true; }
    const btns = (ok: string) => `<div class="cbk-frow cbk-two"><button class="cb-btn" data-act="dlgx">ยกเลิก</button><button class="cb-btn cb-gold" data-act="confok">${ok}</button></div>`;
    if (cf.k === "embed") {
      const c = CARD_BY_ID.get(cf.card)!, need = needForNext(c.tier, starOf(st, c.id));
      dlgEl.innerHTML = frame("ยืนยันฝังสมุด", `<p class="cbk-ct">ฝัง <b>${esc(c.name)}</b> ใช้ ${need} ใบ<br>การ์ดที่ฝังจะหายจากกระเป๋า <b>ถอนคืนไม่ได้</b></p>${btns("ฝังเลย")}`, "ยืนยันฝังสมุด");
    } else if (cf.k === "dust") {
      const c = CARD_BY_ID.get(cf.card)!, g = isGcTier(c.tier);
      dlgEl.innerHTML = frame(g ? `ย่อยการ์ด${GC_RANK_NAME[gcRankOf(c)]}` : "ย่อยการ์ดบอส", `<p class="cbk-ct">ย่อย <b>${esc(c.name)}</b> 1 ใบ ได้ผง +${DUST_PER_CARD[c.tier]}<br><b class="cbk-red">${g ? `การ์ด${GC_RANK_NAME[gcRankOf(c)]}หายาก` : "การ์ดบอสหายาก"} ย่อยแล้วคืนไม่ได้</b></p>${btns("ย่อยเลย")}`, "ยืนยันย่อยการ์ด");
    } else if (cf.k === "gceq") {
      const c = CARD_BY_ID.get(cf.card)!, eq = S.st?.gcEq ?? {}, old = eq[c.slot], oldC = old ? cardDefOf(old) : undefined;
      const devaElse = gcRankOf(c) === "d" && Object.entries(eq).filter(([sl, id]) => sl !== c.slot && id && cardDefOf(id)?.tier === "gd").length >= GC_DEVA_LIMIT;
      dlgEl.innerHTML = frame("ใส่การ์ดกาชา", devaElse ? `<p class="cbk-ct">การ์ดเทพใส่ได้ ${GC_DEVA_LIMIT} ใบต่อตัวละคร<br>ถอดการ์ดเทพใบเดิมก่อน</p><div class="cbk-frow"><button class="cb-btn cbk-close" data-act="dlgx">ปิด</button></div>`
        : `<p class="cbk-ct">ใส่ <b>${esc(c.name)}</b> ที่ช่อง<b>${GC_SLOT_NAME[c.slot]}</b>${oldC ? `<br>ช่องนี้มี <b>${esc(oldC.name)}</b> อยู่ ใบเดิมคืนกระเป๋า<br><b class="cbk-red">เสีย ${num(GC_UNEQUIP_BIA)} เบี้ย</b>` : ""}</p>${btns("ใส่เลย")}`, "ใส่การ์ดกาชา");
    } else if (cf.k === "all") {
      const plan = planEmbedAll(st, groups()[cf.page].page, owned, seenF, bagLock), stars = plan.reduce((a, x) => a + x.to - x.from, 0), used = plan.reduce((a, x) => a + x.used, 0);
      const list = plan.map((x) => `${esc(CARD_BY_ID.get(x.card)?.monster ?? x.card)} +${x.to - x.from}★`).join(" · ");
      dlgEl.innerHTML = frame("ฝังทั้งหมด", `<p class="cbk-ct">ฝัง ${stars} ดาว ใช้การ์ด ${used} ใบ</p><p class="cbk-list">${list}</p><p class="cbk-ct">ฝังแล้วถอนคืนไม่ได้</p>${btns("ฝังเลย")}`, "ยืนยันฝังทั้งหมด");
    } else {
      const plan = planDustExtra(st, groups()[cf.page].page, owned, bagLock), cards = plan.reduce((a, x) => a + x.count, 0), dust = plan.reduce((a, x) => a + x.dust, 0), boss = plan.some((x) => x.boss);
      const list = plan.map((x) => `${esc(CARD_BY_ID.get(x.card)?.monster ?? x.card)} ×${x.count}`).join(" · ");
      dlgEl.innerHTML = frame("ย่อยเกิน", `<p class="cbk-ct">ย่อยการ์ดที่เกิน ${cards} ใบ ได้ผง +${num(dust)}</p><p class="cbk-list">${list}</p><p class="cbk-ct">ไม่แตะการ์ดที่ยังต้องใช้ถึง ★5${boss ? '<br><b class="cbk-red">มีการ์ดบอสอยู่ในรายการ</b>' : ""}</p>${btns("ย่อยเลย")}`, "ยืนยันย่อยเกิน");
    }
    return true;
  }
  function dialog() {
    if (!S.dlg || !S.st) { dlgEl.innerHTML = ""; return; }
    if (bookDialog()) return;
    if (S.dlg === "wout") {   // เอาปีกออกจากสมุด (ผู้ใช้สั่ง 2026-11-01): ปีกกลับเข้ากระเป๋า · โบนัสหาย
      const w = WING_BOOK[S.wI], b = WING_TIER_BONUS[w.tier];
      if (wingStatus(w.kind) !== "reg") { S.dlg = null; dlgEl.innerHTML = ""; return; }
      dlgEl.innerHTML = `<div class="cb-dlg" data-act="dlgx"><div class="cb-sbox" role="dialog" aria-label="เอาปีกออกจากสมุด"><h4>เอา${esc(w.name)}ออกจากสมุด</h4>
<p>ปีกจะกลับเข้ากระเป๋า และเสียโบนัส HP +${num(b.hp)} สเตตัส +${b.statPct}% ของปีกนี้</p><p class="cb-note">เก็บเข้าสมุดใหม่ได้ทุกเมื่อ</p>
<div class="cb-drow"><button class="cb-btn" data-act="dlgx">ยกเลิก</button><button class="cb-btn cb-gold" data-act="woutok">เอาออก</button></div></div></div>`;
      return;
    }
    if (S.dlg === "wing") {
      const w = WING_BOOK[S.wI], b = WING_TIER_BONUS[w.tier];
      if (wingStatus(w.kind) !== "bag") { S.dlg = null; dlgEl.innerHTML = ""; return; }
      dlgEl.innerHTML = `<div class="cb-dlg" data-act="dlgx"><div class="cb-sbox" role="dialog" aria-label="เก็บปีกเข้าสมุด"><h4>เก็บ${esc(w.name)}เข้าสมุด</h4>
<p>ได้โบนัสถาวร HP +${num(b.hp)} และสเตตัส +${b.statPct}%</p><p class="cb-note">ปีกชิ้นนี้จะออกจากกระเป๋าไปอยู่ในสมุด${w.kind === "spw" || w.kind === "sw2" ? " ระหว่างอยู่ในสมุด สวมและสลับสีปีกไม่ได้ (ทุกสีนับเป็นปีกเดียว)" : ""}</p>
<div class="cb-drow"><button class="cb-btn" data-act="dlgx">ยกเลิก</button><button class="cb-btn cb-gold" data-act="wregok">เก็บเข้าสมุด</button></div></div></div>`;
      return;
    }
    const c = curCard(), n = owned(c.id), eq = matchEquip(c);
    const rows = eq.length ? eq.map((e) => {
      const def = ITEMS[e.item], ic = itemIcon(e.item), qc = QUALITY_GLOW[e.q] ?? null;
      const socks = e.sockets.length ? e.sockets.map((sid, i) => {
        const pop = S.pop && S.pop.inst === e.inst && S.pop.idx === i ? " cb-pop" : "";
        if (sid) { const cc = cardDefOf(sid); return `<span class="cb-sk"><span class="cb-so cb-full${pop}" title="${esc(cc?.name ?? sid)}">${cc ? `<img src="${thumb(cc)}" alt="">` : ""}</span><button class="cb-rm" data-rm="${esc(e.inst)}" data-idx="${i}">ถอด</button></span>`; }
        return `<span class="cb-sk"><button class="cb-so${pop}" data-ins="${esc(e.inst)}" data-idx="${i}" ${n > 0 ? "" : "disabled"} aria-label="ช่องว่าง ${i + 1}">+</button></span>`;
      }).join("") : '<span class="cb-nosock">ไม่มีช่องการ์ด</span>';
      return `<div class="cb-eq"><span class="cb-eico"${qc ? ` style="--qc:${qc}"` : ""}>${ic ? `<img src="${ic}" alt="">` : ""}</span><span class="cb-ename">${esc(def?.name ?? e.item)}<small>${esc(QUALITY_NAMES[e.q] ?? "")} · ${EQ_SLOT_NAME[e.slot] ?? e.slot}</small></span><span class="cb-socks">${socks}</span></div>`;
    }).join("") : `<p class="cb-hid">ยังไม่ได้สวม${CARD_SLOT_NAME[c.slot]}</p>`;
    dlgEl.innerHTML = `<div class="cb-dlg" data-act="dlgx"><div class="cb-sbox" role="dialog" aria-label="ใส่การ์ด"><h4>ใส่${esc(c.name)}</h4>
<p>เลือกช่องว่างบน${CARD_SLOT_NAME[c.slot]}ที่สวมอยู่ · มีในกระเป๋า ${n} ใบ</p>${rows}
<p class="cb-note">ถอดการ์ดได้ฟรี การ์ดกลับเข้ากระเป๋า</p><div class="cb-drow"><button class="cb-btn" data-act="dlgx">ปิด</button></div></div></div>`;
    S.pop = null;
  }

  function render() {
    ov.classList.toggle("cb-wing", S.tab === "wing");
    for (const b of Array.from(ov.querySelectorAll<HTMLElement>(".cb-title"))) {
      b.classList.toggle("cb-on", b.dataset.bk === S.tab);
      // จุดแดงที่แท็บ: มีการ์ดฝังได้ในสมุดนั้น (นับเฉพาะหน้าของสมุดนั้น · สมุดสวรรค์นับเฉพาะการ์ดสวรรค์)
      const bk = TAB_BOOK[b.dataset.bk as Exclude<BookTab, "wing">], w = bkw();
      const dot = !!bk && !!w && !!S.st && BOOK_PAGES.some((pg) => pg.book === bk && pageCanEmbed(w, pg, owned, seenF, bagLock));
      const had = b.querySelector(".cbk-dot");
      if (dot && !had) b.insertAdjacentHTML("beforeend", '<i class="cbk-dot" aria-label="มีการ์ดฝังได้"></i>'); else if (!dot && had) had.remove();
    }
    rpg.classList.toggle("cb-show", S.port && S.right);
    if (!S.st) {
      marksEl.innerHTML = ""; tabsEl.innerHTML = "";
      leftEl.innerHTML = '<div class="cb-wait">กำลังโหลด...</div>'; rightEl.innerHTML = ""; dlgEl.innerHTML = ""; return;
    }
    if (S.tab !== "wing") { marks(); rtabs(); monLeft(); monRight(); }
    else { marksEl.innerHTML = ""; tabsEl.innerHTML = ""; wingLeft(); wingRight(); }
    dialog();
  }
  const openRight = () => { if (S.port) { S.right = true; rpg.classList.add("cb-show"); } };

  // ---------- คลิก ----------
  ov.addEventListener("click", (e) => {
    const t = e.target as HTMLElement;
    if (t === ov) { api.close(); return; }
    if (t.closest(".cb-cz")) return;   // ตัวดูการ์ดจัดการเอง
    const a = t.closest<HTMLElement>("[data-act]")?.dataset.act;
    if (a === "close") { api.close(); return; }
    if (a === "dlgx") { const ae = t.closest<HTMLElement>("[data-act]")!; if (ae === t || ae.tagName === "BUTTON") { if (S.dlg === "tut") d.send({ t: "cbook_tut" }); S.dlg = null; S.conf = null; dialog(); return; } }   // พื้นหลังหรือปุ่มปิด (คลิกในกล่องไม่ปิด)
    const bk = t.closest<HTMLElement>("[data-bk]");
    if (bk) { const nb = bk.dataset.bk as BookTab; if (nb !== S.tab) { S.tab = nb; S.mapI = 0; S.cardI = 0; S.page = 0; S.filt = "all"; S.q = ""; S.right = false; S.dlg = null; render(); } return; }
    if (!S.st) return;
    const el = (k: string) => t.closest<HTMLElement>(`[data-${k}]`);
    let x: HTMLElement | null;
    if ((x = el("m"))) { S.mapI = Number(x.dataset.m); S.cardI = 0; S.page = 0; S.filt = "all"; S.q = ""; S.right = false; render(); return; }
    if ((x = el("rt"))) { S.rtab = Number(x.dataset.rt); rtabs(); monRight(); return; }
    if ((x = el("f"))) { S.filt = x.dataset.f as typeof S.filt; S.page = 0; monLeft(); return; }
    if ((x = el("pg"))) { if (!(x as HTMLButtonElement).disabled) { S.page += Number(x.dataset.pg); monLeft(); } return; }
    if ((x = el("ci"))) { S.cardI = Number(x.dataset.ci); monLeft(); monRight(); openRight(); return; }
    if ((x = el("w"))) { S.wI = Number(x.dataset.w); wingLeft(); wingRight(); openRight(); return; }
    if ((x = el("wpg"))) { if (!(x as HTMLButtonElement).disabled) { S.wPg += Number(x.dataset.wpg); wingLeft(); } return; }
    if ((x = el("ins"))) {
      if ((x as HTMLButtonElement).disabled) return;
      const c = curCard(), inst = x.dataset.ins!, idx = Number(x.dataset.idx);
      if (owned(c.id) < 1) return;
      void inst; void idx; api.close(); document.dispatchEvent(new CustomEvent("open-smith", { detail: { page: "card", card: c.id } })); return;
    }
    if ((x = el("buy"))) { if (!(x as HTMLButtonElement).disabled) d.send({ t: "cbook_buy", key: x.dataset.buy! }); return; }
    if ((x = el("rm"))) { api.close(); document.dispatchEvent(new CustomEvent("open-smith", { detail: { page: "uncard" } })); return; }
    if (!a) return;
    const btn = t.closest<HTMLButtonElement>("[data-act]"); if (btn?.disabled) return;
    if (a === "back") { S.right = false; rpg.classList.remove("cb-show"); return; }
    if (a === "zoom") { const c = curCard(); zoom.open(fullArt(c), !seenSet().has(c.id)); return; }
    if (a === "tot" || a === "dx") { if (!bkw()) { toast(BOOK_ERR_TEXT.DISABLED); return; } S.dlg = a; dialog(); return; }
    if (a === "tutok") { S.dlg = null; dialog(); d.send({ t: "cbook_tut" }); return; }
    if (a === "embed") {
      const c = curCard(), b = bkw(); if (!b || !canEmb(c)) return;
      if (!b.c.includes(c.id)) { S.conf = { k: "embed", card: c.id }; S.dlg = "conf"; dialog(); return; }   // ครั้งแรกของการ์ดชนิดนี้: ถามก่อน (ต่อตัวละคร)
      S.flash = ""; d.send({ t: "cbook_embed", card: c.id }); return;
    }
    if (a === "dust1") {
      const c = curCard(); if (!bkw() || owned(c.id) < 1) return;
      if (bagLock(c.id)) { toast(BOOK_ERR_TEXT.BAG_LOCKED); return; }
      if (confirmDust(c)) { S.conf = { k: "dust", card: c.id }; S.dlg = "conf"; dialog(); return; }   // การ์ดบอส / การ์ดกาชาตำนาน-เทพ: ถามทุกครั้ง
      d.send({ t: "cbook_dust", card: c.id, n: 1 }); return;
    }
    if (a === "lock") { const c = curCard(), b = bkw(); if (b) d.send({ t: "cbook_lock", card: c.id, on: !b.l.includes(c.id) }); return; }
    if (a === "all" || a === "extra") {
      const st = bkState(), pg = curPage(); if (!st || !pg) { toast(BOOK_ERR_TEXT.DISABLED); return; }
      const has = a === "all" ? planEmbedAll(st, pg, owned, seenF, bagLock).length > 0 : planDustExtra(st, pg, owned, bagLock).length > 0;
      if (!has) { toast(a === "all" ? "ไม่มีการ์ดที่ฝังได้ในหน้านี้" : "ไม่มีการ์ดเกินในหน้านี้"); return; }
      S.conf = { k: a, page: S.mapI }; S.dlg = "conf"; dialog(); return;
    }
    if (a === "confok") {
      const cf = S.conf; S.conf = null; S.dlg = null; dialog();
      if (!cf) return;
      if (cf.k === "embed") d.send({ t: "cbook_embed", card: cf.card });
      else if (cf.k === "dust") d.send({ t: "cbook_dust", card: cf.card, n: 1 });
      else if (cf.k === "gceq") d.send({ t: "gc_equip", card: cf.card });
      else if (cf.k === "all" || cf.k === "extra") { const key = groups()[cf.page]?.page.key; if (!key) return; d.send(cf.k === "all" ? { t: "cbook_embed_all", page: key } : { t: "cbook_dust_extra", page: key }); }   // ส่งรหัสหน้า (ไม่ใช่ลำดับ)
      return;
    }
    if (a === "sell") { api.close(); document.dispatchEvent(new CustomEvent("open-market")); return; }
    if (a === "gcsock") { const c = curCard(); if (!isGcTier(c.tier) || owned(c.id) < 1) return; if (!S.st?.gcEq) { toast("ระบบกาชาการ์ดยังไม่พร้อม"); return; } S.conf = { k: "gceq", card: c.id }; S.dlg = "conf"; dialog(); return; }   // การ์ดกาชา: ช่องการ์ดกาชาของตัวละคร (ไม่ใช่ช่างตีบวก)
    // ใส่/ถอดการ์ด = ช่างตีบวก (แพ็ก blacksmith v2 · ผู้ใช้เลือก 2026-11-01): ปิดสมุดแล้วเปิดหน้าใส่การ์ด/ถอดการ์ด · สมุดเหลือไว้ดูการ์ดกับเก็บปีก
    if (a === "sock") { const c = curCard(); if (owned(c.id) < 1) return; api.close(); document.dispatchEvent(new CustomEvent("open-smith", { detail: { page: "card", card: c.id } })); return; }
    if (a === "sockview") { api.close(); document.dispatchEvent(new CustomEvent("open-smith", { detail: { page: "uncard" } })); return; }
    if (a === "wreg") { S.dlg = "wing"; dialog(); return; }
    if (a === "wregok") { const w = WING_BOOK[S.wI]; if (w && wingStatus(w.kind) === "bag") { S.pend = { k: "wing", kind: w.kind }; d.send({ t: "wing_register", item: w.item }); } S.dlg = null; dialog(); return; }
    if (a === "wout") { S.dlg = "wout"; dialog(); return; }
    if (a === "woutok") { const w = WING_BOOK[S.wI]; if (w && wingStatus(w.kind) === "reg") d.send({ t: "wing_unregister", item: w.item }); S.dlg = null; dialog(); return; }
    if (a === "wtry") { api.close(); document.dispatchEvent(new CustomEvent("open-mall", { detail: { cat: "costume" } })); }
  });
  ov.addEventListener("dblclick", (e) => {
    const c = (e.target as HTMLElement).closest<HTMLElement>(".cb-card[data-ci]"); if (!c || !S.st) return;
    const cd = groups()[S.mapI]?.cards[Number(c.dataset.ci)]; if (cd) zoom.open(fullArt(cd), !seenSet().has(cd.id));
  });
  ov.addEventListener("input", (e) => {
    const t = e.target as HTMLInputElement; if (!t.classList.contains("cb-qin")) return;
    S.q = t.value.trim(); S.page = 0; const p = t.selectionStart ?? t.value.length; monLeft();
    const n = leftEl.querySelector<HTMLInputElement>(".cb-qin"); if (n) { n.focus(); n.setSelectionRange(p, p); }
  });
  ov.addEventListener("change", (e) => {
    const t = e.target as HTMLSelectElement; if (!t.classList.contains("cb-mapsel")) return;
    S.mapI = Number(t.value); S.cardI = 0; S.page = 0; S.filt = "all"; S.q = ""; S.right = false; render();
  });

  // ---------- ตัวดูการ์ดแบบขยาย (หมุน 360°) ----------
  const zoom = (() => {
    const z = $(".cb-cz"), stg = z.querySelector<HTMLElement>(".cb-stg")!, fl = z.querySelector<HTMLElement>(".cb-flip")!, sh = z.querySelector<HTMLElement>(".cb-shine")!;
    const front = z.querySelector<HTMLImageElement>(".cb-front")!, back = z.querySelector<HTMLImageElement>(".cb-back")!, spinB = z.querySelector<HTMLElement>('[data-z="spin"]')!;
    let ry = 0, rx = 0, vy = 0, vx = 0, auto = false, tgt: number | null = null, raf = 0, moved = 0;
    let drag: { x: number; y: number } | null = null;
    const apply = () => {
      fl.style.transform = `rotateX(${rx}deg) rotateY(${ry}deg)`;
      const n = ((ry % 360) + 360) % 360, bk = n > 90 && n < 270;
      front.style.visibility = bk ? "hidden" : "visible"; sh.style.visibility = bk ? "hidden" : "visible"; back.style.visibility = bk ? "visible" : "hidden";
      sh.style.setProperty("--sp", `${50 + (((n + 180) % 360) - 180) * 0.9}%`); sh.style.opacity = String(Math.max(0, Math.cos((n * Math.PI) / 180)) * 0.9 + 0.1);
    };
    const tick = () => {
      if (!drag) {
        if (tgt !== null) { ry += (tgt - ry) * 0.14; rx += (0 - rx) * 0.14; if (Math.abs(tgt - ry) < 0.2) { ry = tgt; tgt = null; } }
        else if (auto) { ry += 0.6; rx += (0 - rx) * 0.05; }
        else { ry += vy; rx += vx; vy *= 0.94; vx *= 0.9; rx *= 0.97; }
      }
      apply(); raf = requestAnimationFrame(tick);
    };
    const setAuto = (on: boolean) => { auto = on; spinB.classList.toggle("cb-on", on); };
    const isOn = () => z.classList.contains("cb-on");
    const open = (src: string, gray = false) => {
      z.classList.toggle("cb-gray", gray);   // การ์ดที่ยังไม่ได้: ตัวดูขยายเป็นสีเทาด้วย
      front.src = src; sh.style.setProperty("-webkit-mask-image", `url(${src})`); sh.style.setProperty("mask-image", `url(${src})`);
      ry = -20; rx = 0; vy = 1.2; vx = 0; tgt = 0; setAuto(false); z.classList.add("cb-on"); cancelAnimationFrame(raf); raf = requestAnimationFrame(tick);
    };
    const close = () => { z.classList.remove("cb-on"); cancelAnimationFrame(raf); raf = 0; drag = null; };
    z.addEventListener("pointerdown", (e) => { if ((e.target as HTMLElement).closest("button")) return; e.preventDefault(); drag = { x: e.clientX, y: e.clientY }; moved = 0; tgt = null; setAuto(false); });
    window.addEventListener("pointermove", (e) => {
      if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      moved += Math.abs(dx) + Math.abs(dy); ry += dx * 0.6; rx = Math.max(-35, Math.min(35, rx - dy * 0.35)); vy = dx * 0.6; vx = -dy * 0.2; drag = { x: e.clientX, y: e.clientY };
    });
    const up = () => { if (drag) setTimeout(() => { drag = null; }, 0); };
    window.addEventListener("pointerup", up); window.addEventListener("pointercancel", up);
    z.addEventListener("click", (e) => {
      const t = e.target as HTMLElement, a = t.closest<HTMLElement>("[data-z]")?.dataset.z;
      if ((t === z || t === stg) && moved < 6) { close(); return; }
      if (a === "x") close();
      else if (a === "l" || a === "r") { setAuto(false); vy = 0; tgt = (tgt ?? Math.round(ry / 45) * 45) + (a === "r" ? 90 : -90); }
      else if (a === "flip") { setAuto(false); vy = 0; tgt = Math.round(ry / 180) * 180 + 180; }
      else if (a === "spin") { setAuto(!auto); tgt = null; vy = 0; }
      else if (a === "reset") { setAuto(false); vy = 0; tgt = Math.round(ry / 360) * 360; }
    });
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      else if (e.key === "ArrowLeft") { tgt = null; vy -= 4; }
      else if (e.key === "ArrowRight") { tgt = null; vy += 4; }
      else if (e.key === " ") { e.preventDefault(); setAuto(false); tgt = Math.round(ry / 180) * 180 + 180; }
      else return false;
      return true;
    };
    return { open, close, isOn, key };
  })();

  // ---------- คีย์: ไม่ให้ไปถึงเกมขณะเปิด · Esc ปิดทีละชั้น ----------
  const mine = (e: Event) => { const t = e.target as Node | null; return !t || t === document.body || t === document.documentElement || t === document || ov.contains(t); };
  window.addEventListener("keydown", (e) => {
    if (ov.hidden || !mine(e)) return;
    e.stopPropagation();
    if (zoom.isOn()) { if (zoom.key(e)) e.preventDefault(); return; }
    if (e.key === "Escape") { e.preventDefault(); if (S.dlg) { S.dlg = null; dialog(); } else if (S.port && S.right) { S.right = false; rpg.classList.remove("cb-show"); } else api.close(); }
  }, true);
  window.addEventListener("keyup", (e) => { if (!ov.hidden && mine(e)) e.stopPropagation(); }, true);

  const api: CollectionBookApi = {
    handle(m) {
      const prev = S.st; S.st = m.s;
      const p = S.pend; S.pend = null;
      if (ov.hidden) return;
      if (m.s.book && !m.s.book.t && !S.tutShown && S.tab === "mon" && !S.dlg) { S.tutShown = true; S.dlg = "tut"; }   // เปิดสมุดครั้งแรกหลังอัปเดต (ครั้งเดียวต่อตัวละคร)
      render();
      if (!p || !prev) return;
      if (p.k === "ins") {
        const e = m.s.equip.find((x) => x.inst === p.inst);
        if (e && cardBaseId(e.sockets[p.idx] ?? "") === cardBaseId(p.card)) { S.pop = { inst: p.inst, idx: p.idx }; dialog(); toast(`ใส่${CARD_BY_ID.get(p.card)?.name ?? "การ์ด"}เข้า${ITEMS[e.item]?.name ?? "อุปกรณ์"}แล้ว`); }
      } else if (p.k === "rm") {
        const e = m.s.equip.find((x) => x.inst === p.inst);
        if (e && e.sockets[p.idx] === null) toast("ถอดการ์ดแล้ว การ์ดกลับเข้ากระเป๋า");
      } else if (m.s.wings.registered.includes(p.kind)) {
        const w = WING_BOOK.find((x) => x.kind === p.kind);
        if (w) toast(`เก็บ${w.name}เข้าสมุดแล้ว HP +${num(WING_TIER_BONUS[w.tier].hp)} สเตตัส +${WING_TIER_BONUS[w.tier].statPct}%`);
      }
    },
    done(m) {
      if (m.t === "cbook_error") { toast(BOOK_ERR_TEXT[m.code as BookErr] ?? "ทำรายการไม่สำเร็จ"); return; }
      const nm = (id: string) => CARD_BY_ID.get(id)?.name ?? "การ์ด";
      const parts: string[] = [];
      if (m.op === "embed" && m.steps[0]) { parts.push(`ฝัง ${nm(m.steps[0].card)} ★${m.steps[0].to} แล้ว`); S.flash = m.steps[0].card; }
      else if (m.op === "embed_all") parts.push(`ฝัง ${m.steps.reduce((a, x) => a + x.to - x.from, 0)} ดาว ใช้การ์ด ${m.cards} ใบ`);
      else if (m.op === "dust" || m.op === "dust_extra") parts.push(`ย่อยการ์ด ${m.cards} ใบ ได้ผง +${num(m.dust)}`);
      else if (m.op === "buy") parts.push(`แลก ${m.item ? ITEMS[m.item]?.name ?? m.item : "ของ"} แล้ว (-${num(m.cost)} ผง)`);
      for (const u of m.unlocked ?? []) parts.push(`ปลดโบนัส ${u}`);
      if (m.lvTo && m.lvFrom && m.lvTo > m.lvFrom) parts.push(`สมุด Lv.${m.lvTo}!`);
      const msg = parts.join(" · ");
      if (ov.hidden) { d.toast(msg); return; }
      toast(msg, 2600);
      if (S.flash) { if (S.tab !== "wing") { monLeft(); monRight(); } const f = S.flash; window.setTimeout(() => { if (S.flash === f) S.flash = ""; }, 900); }
    },
    open(tab, card) {
      { const ck = card ? bookOfCard(card) : undefined; if (ck && (!tab || tab === "mon" || tab === "hv")) tab = BOOK_TAB[ck]; }   // เปิดที่การ์ด: ไปแท็บของสมุดที่การ์ดอยู่ (การ์ดสวรรค์ = สมุดสวรรค์)
      if (tab && tab !== S.tab) { S.tab = tab; S.mapI = 0; S.cardI = 0; S.page = 0; S.filt = "all"; S.q = ""; }
      if (card) { const gs = groups(), gi = gs.findIndex((g) => g.cards.some((c) => c.id === card)); if (gi >= 0) { S.mapI = gi; S.cardI = gs[gi].cards.findIndex((c) => c.id === card); S.page = 0; S.filt = "all"; S.q = ""; } }   // เปิดที่การ์ดใบนี้ (จากกระเป๋า/หน้ากาชา)
      if (!preloaded) { preloaded = true; for (const f of CBK_FILES) { const im = new Image(); im.decoding = "async"; im.src = `${CBK}/${f}.png`; } }   // ภาพป๊อปอัปขนาดเต็ม (ไฟล์ใหญ่): โหลดตั้งแต่เปิดสมุด ไม่ให้กรอบว่างตอนกดครั้งแรก
      ov.hidden = false; S.right = false; S.dlg = null;
      fit(true);   // render ตามทิศจอปัจจุบัน
      d.send({ t: "book_open" });
    },
    close() { ov.hidden = true; zoom.close(); if (S.dlg === "tut") d.send({ t: "cbook_tut" }); S.dlg = null; S.conf = null; dlgEl.innerHTML = ""; },
    isOpen: () => !ov.hidden,
  };
  return api;
}
