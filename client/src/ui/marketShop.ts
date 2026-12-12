// ตลาดผู้เล่น — หน้าต่างตามดีไซน์ของผู้ใช้ (artifact "ตลาดผู้เล่น"): PC 1360×800 ย่อตามจอ · มือถือ ≤760px (การ์ดคอลัมน์เดียว + แผ่นลงขาย) · แท็บ ซื้อของ / ลงขาย / รายการของฉัน / กล่องจดหมาย + ประวัติการค้า
// กติกา/ราคา/ค่าธรรมเนียมอยู่ shared/marketConfig.ts · server ตัดสินทุกอย่าง (market_* ใน MapRoom) · client แสดงและส่งความตั้งใจเท่านั้น
import { slotBg } from "./rarityBg";
import { ITEMS, slotIcon } from "../../../shared/items";
import { MARKET_CATS, MARKET_FEE_MIN, marketFeePct, MARKET_HOURS, MARKET_MAX_LISTINGS, MARKET_TAX_TEXT, catOf, feeOf, isRedBound, priceBand, sellable, taxOf } from "../../../shared/marketConfig";
import { QUALITY_GLOW, QUALITY_NAMES } from "../../../shared/gearRoll";
import { ELEMENT_NAME } from "../../../shared/elementScroll";
import { buildTooltip, CLASS_NAME } from "./tooltipModel";
import { isLocked } from "../itemLock";
import { attachItemTooltip, openItemSheet } from "./itemTooltipHook";
import type { ClientMsg, InvItem, ItemRef, MarketHistRow, MarketListing, MarketMailRow, MarketMine, MarketRow, ServerMsg } from "../../../shared/protocol";

type Tab = "buy" | "sell" | "mine" | "mail";
export interface MarketDeps { send: (m: ClientMsg) => void; toast: (t: string) => void; money: () => number; gold: () => number; level: () => number; equip: () => Record<string, string>; openTopup?: () => void; onMoney?: (n: number) => void }
export interface MarketShop { open(): void; close(): void; isOpen(): boolean; handle(m: ServerMsg): void; setInventory(items: InvItem[]): void }

const COWRIE = "/ui/questbook2/cowrie.webp", GOLD = "/ui/questbook2/gold.webp", CLOSE = "/ui/shop/close.png";   // ต้นแบบ siam_market (2026-10-19)
const MM_SPRITE = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs><symbol id="mm-s-st" viewBox="0 0 40 40"><rect x="5" y="17" width="30" height="19" fill="#f0d995" stroke="#4a0d09" stroke-width="2.500"/><path d="M2 17l4-10h28l4 10z" fill="#c0332a" stroke="#4a0d09" stroke-width="2.500" stroke-linejoin="round"/><path d="M12 7l-3 10M20 7v10M28 7l3 10" stroke="#fff3d0" stroke-width="3"/><rect x="15" y="23" width="10" height="13" fill="#7a130e" stroke="#4a0d09" stroke-width="2"/></symbol></defs></svg>`;
const RC = ["#b08a4a", QUALITY_GLOW[1] ?? "#3b7fd4", QUALITY_GLOW[2] ?? "#8a4fc7", QUALITY_GLOW[3] ?? "#e08a1e", QUALITY_GLOW[4] ?? "#4cc46a", QUALITY_GLOW[5] ?? "#ff4a4a"];
const RAR_LABEL = ["ปกติ", "ดี", "ดีเยี่ยม", "ยอด", "เขียว", "แดง"];
/** ลำดับปุ่มกรองความหายาก: ขาว › เขียว › ฟ้า › ม่วง › ส้ม (ค่าคุณภาพ q: 0 ขาว · 4 เขียว · 1 ฟ้า · 2 ม่วง · 3 ส้ม · แดงยังไม่มีในเกม) */
const RAR_ORDER = [0, 4, 1, 2, 3, 5];
const ELS: [string, string, string][] = [["fire", "ไฟ", "#d9482f"], ["water", "น้ำ", "#2f78d9"], ["wind", "ลม", "#6cc28a"], ["earth", "ดิน", "#a07a42"], ["light", "แสง", "#f3d35a"], ["dark", "มืด", "#4a3b6b"]];
const CLS: [string, string][] = [["", "ทุกสาย"], ["muay", "นักมวย"], ["gun", "แม่นปืน"], ["mage", "นักบุญ"], ["twinblade", "ดาบคู่"], ["shaman", "หมอผี"]];   // หมอผีใช้อาวุธชุดเดียวกับนักบุญ (server แปลง WEAPON_CLASS_OF)
const SORTS: [string, string][] = [["price_asc", "ราคา: ต่ำ → สูง"], ["price_desc", "ราคา: สูง → ต่ำ"], ["level_desc", "ระดับ: สูง → ต่ำ"], ["level_asc", "ระดับ: ต่ำ → สูง"], ["time", "เหลือเวลาน้อยสุด"], ["new", "ลงขายล่าสุด"]];
const ERR: Record<string, string> = {
  LOCKED: "ไอเทมนี้ล็อกอยู่ ลงขายไม่ได้ ปลดล็อกในกระเป๋าก่อน", CARD_INSIDE: "อุปกรณ์ชิ้นนี้มีการ์ดใส่อยู่ ถอดการ์ดที่ช่างตีบวกก่อน", NOT_READY: "ตลาดยังไม่เปิดใช้งาน", DISABLED: "ตลาดปิดอยู่", BAD_REQUEST: "คำขอไม่ถูกต้อง", RATE_LIMITED: "กดเร็วเกินไป รอสักครู่", BUSY: "กำลังทำรายการก่อนหน้า รอสักครู่", ERROR: "เกิดข้อผิดพลาด ลองใหม่อีกครั้ง", SAVE_FAILED: "บันทึกไม่สำเร็จ ลองใหม่ (ไม่เสียของ/เบี้ย)",
  NOT_SELLABLE: "ไอเทมนี้ลงขายไม่ได้", BAD_QTY: "จำนวนไม่ถูกต้อง", BAD_PRICE: "ราคาไม่ถูกต้อง", PRICE_LOW: "ราคาต่ำกว่าขั้นต่ำที่ตั้งได้", PRICE_HIGH: "ราคาสูงกว่าเพดานที่ตั้งได้", NO_SLOT: "ช่องลงขายเต็ม", NOT_ENOUGH_MONEY: "เบี้ยไม่พอ", NOT_ENOUGH_ITEM: "ของในย่ามไม่พอ",
  BAG_FULL: "กระเป๋าอุปกรณ์เต็ม ขายหรือฝากอุปกรณ์ก่อน",   /* เพดานจริงต่างกันต่อคน (100 · VIP +150 · ซื้อช่องเพิ่ม) · เดิมเขียน 150 ตายตัว (ตรวจบั๊ก 2026-11-15) */ LISTING_GONE: "รายการนี้ถูกซื้อไปแล้ว หมดเวลา หรือยกเลิกแล้ว", MAT_FULL: "วัตถุดิบชนิดนี้ในกระเป๋าจะเกินจำนวนที่ถือได้", OWN_LISTING: "ซื้อของตัวเองไม่ได้", NOTHING: "ไม่มีจดหมายให้รับ",
};
const fmt = (n: number) => Math.round(n).toLocaleString("en-US");
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));
const phone = () => matchMedia("(max-width: 760px)").matches;
/** หน้าจอมือถือ (แนวตั้ง/แนวนอน) ที่ซ่อนแผงตัวกรองด้านซ้าย → ใช้ปุ่ม "ตัวกรอง" เปิดแผงแทน (ผู้ใช้สั่ง 2026-10-27) */
const mobileUi = () => matchMedia("(max-width: 700px) and (min-height: 521px), (max-height: 520px)").matches;

const timeLeft = (at: number): { t: string; warn: boolean } => {
  const ms = at - Date.now(); if (ms <= 0) return { t: "หมดเวลา", warn: true };
  const h = ms / 3_600_000;
  return { t: h >= 1 ? `${Math.floor(h)} ชม.` : `${Math.max(1, Math.ceil(ms / 60_000))} นาที`, warn: h < 6 };
};
const when = (at: number) => { const d = new Date(at); return `${d.getDate()}/${d.getMonth() + 1} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`; };

function iconHtml(item: string, size: number): string {
  const si = slotIcon(ITEMS[item]);
  return si.iconUrl ? `<img src="${si.iconUrl}"${si.iconSrcset ? ` srcset="${si.iconSrcset}" sizes="${size}px"` : ""} alt="" width="${size}" height="${size}" style="width:${size}px;height:${size}px;object-fit:contain${si.pixel ? ";image-rendering:pixelated" : ""}">` : `<span style="font-size:${Math.round(size / 3)}px;font-weight:700">${esc((ITEMS[item]?.name ?? "?").slice(0, 2))}</span>`;
}
const nameOf = (item: string, enhance?: number) => `${ITEMS[item]?.name ?? item}${enhance ? ` +${enhance}` : ""}`;
const rcOf = (q: number) => RC[Math.max(0, Math.min(5, q | 0))];
/** พื้นหลังช่องสีตามคุณภาพ (ui/rarityBg.ts) · ไม่มีคุณภาพ = พื้นเดิม */
const qbgCss = (q: number | undefined, item = ""): string => { const bg = slotBg(item, q); return bg ? `background:${bg}` : ""; };
const qbg = (q: number | undefined, item = ""): string => { const c = qbgCss(q, item); return c ? ` style="${c}"` : ""; };
const subOf = (item: string, q = 0, el?: string | null): string => {
  const d = ITEMS[item];
  if (d?.kind === "equip") { const cat = catOf(item); const base = cat === "weapon" ? "อาวุธ" : cat === "acc" ? "เครื่องประดับ" : "เกราะ"; return [base, q > 0 ? `คุณภาพ${QUALITY_NAMES[Math.min(5, q)]}` : "", el ? `ธาตุ${ELEMENT_NAME[el as keyof typeof ELEMENT_NAME] ?? el}` : ""].filter(Boolean).join(" · "); }
  return d?.kind === "use" ? "ของใช้" : d?.scroll ? "ยันต์ธาตุ" : "วัตถุดิบ";
};

export function mountMarket(deps: MarketDeps): MarketShop {
  if (!document.getElementById("mk-css")) { const st = document.createElement("style"); st.id = "mk-css"; st.textContent = CSS_TEXT; document.head.appendChild(st); }
  if (!document.getElementById("mm-sprite")) { const d = document.createElement("div"); d.id = "mm-sprite"; d.innerHTML = MM_SPRITE; document.body.appendChild(d); }
  const ov = document.createElement("div"); ov.id = "mk-ov"; ov.className = "mm-ov"; ov.hidden = true; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-label", "ตลาดผู้เล่น"); document.body.appendChild(ov);
  const md = document.createElement("div"); md.id = "mk-md"; md.hidden = true; document.body.appendChild(md);   // ป๊อปอัป: ยืนยันซื้อ / แผ่นลงขาย (มือถือ) / ประวัติ

  let tab: Tab = "buy", cat = "all", qtext = "", sort = "price_asc", page = 0, drill: string | null = null, filterOpen = false;
  const rar = new Set<number>(); let tier = 0, cls = "", el = "";
  let lvMin = 0, lvMax = 0;   // ช่วงเลเวลอุปกรณ์ (0 = ไม่กรอง · ผู้ใช้สั่ง 2026-10-17)
  let inv: InvItem[] = [], bagQ = "", bagCat = "all";
  let st: Extract<ServerMsg, { t: "market_state" }> | null = null;
  let pageData: Extract<ServerMsg, { t: "market_page" }> | null = null;
  let mine: MarketMine[] = [], mail: MarketMailRow[] = [], hist: MarketHistRow[] | null = null;
  let sel: string | null = null, sqty = 1, sprice = 0;
  let quote: Extract<ServerMsg, { t: "market_quote_r" }> | null = null;
  let busy: string | null = null, err = "", seq = 0, loading = false, cancelId = 0;   // cancelId = รายการที่กำลังยกเลิก
  let buyTarget: { l: MarketListing; qty: number } | null = null, modal: "buy" | "sell" | "hist" | null = null;

  const money = () => deps.money();
  const used = () => st?.used ?? mine.length;

  // ---------- ย่ามของฉัน ----------
  interface Bag { key: string; item: string; inst?: ItemRef; have: number; q: number; enhance: number; locked: boolean }
  const bagEntries = (): Bag[] => {
    const out: Bag[] = [];
    for (const it of inv) {
      if (!sellable(it.item)) continue;
      if (it.inst) { for (const r of it.inst) if (!isRedBound(it.item, r.roll?.q, r.enhance) && r.roll?.b !== 1) out.push({ key: `i:${r.id}`, item: it.item, inst: r, have: 1, q: r.roll?.q ?? 0, enhance: r.enhance, locked: isLocked(it.item, r.id) }); }   // ปีกกาต้องครอบ: เดิม else ผูกกับ if ของแดง → ของแดงโผล่เป็นกองซ้อน ลงขายแล้วขึ้น "ของในย่ามไม่พอ" (DIAZ แจ้ง 2026-10-28)
      else if (it.count > 0) out.push({ key: `s:${it.item}`, item: it.item, have: it.count, q: 0, enhance: 0, locked: isLocked(it.item) });
    }
    return out;
  };
  const selBag = (): Bag | undefined => bagEntries().find((b) => b.key === sel && !b.locked);
  const bagFiltered = () => bagEntries().filter((b) => (bagCat === "all" || (bagCat === "eq" ? ITEMS[b.item]?.kind === "equip" : bagCat === "use" ? ITEMS[b.item]?.kind === "use" || !!ITEMS[b.item]?.scroll : ITEMS[b.item]?.kind === "material")) && (!bagQ || nameOf(b.item).toLowerCase().includes(bagQ.toLowerCase())));
  /** ทูลทิปรายละเอียดชิ้นเดียวกับตอนเมาส์ชี้ในกระเป๋า (มือถือ: แตะที่ไอคอน = เปิดแผ่นรายละเอียด) */
  const tipAttr = (item: string, ref?: ItemRef | null): string => ` data-tip="${esc(JSON.stringify({ item, ref: ref ?? null }))}"`;
  const bindTips = (root: HTMLElement) => {
    for (const el of Array.from(root.querySelectorAll<HTMLElement>("[data-tip]"))) {
      let req: { item: string; ref: ItemRef | null } | null = null;
      try { req = JSON.parse(el.dataset.tip ?? "null"); } catch { req = null; }
      if (!req) continue;
      const rq = req, get = () => ({ item: rq.item, ref: rq.ref, hint: "" });
      attachItemTooltip(el, get);
      el.addEventListener("click", () => { openItemSheet(get(), []); });
    }
  };
  const statsOf = (item: string, ref?: ItemRef | null): string => {
    const d = ITEMS[item];
    if (d?.kind !== "equip") return d?.heal ? `ฟื้น HP ${d.heal} ทันที` : d?.sp ? `ฟื้น SP ${d.sp} ทันที` : d?.scroll ? "ใช้ที่หน้าตีบวก → ใส่ธาตุให้อาวุธ" : "วัตถุดิบตีบวกและแลกของ";
    try {
      const t = buildTooltip({ item, ref: ref ?? null, ctx: { level: deps.level(), equip: deps.equip() as never } });
      if (!t) return "";
      return [t.main ? `${t.main.label} ${t.main.value}` : "", ...t.rest.slice(0, 3).map((r) => `${r.label} ${r.value}`), t.reqLevel ? `ใส่ได้ Lv.${t.reqLevel}` : ""].filter(Boolean).join(" · ");
    } catch { return ""; }
  };

  // ---------- เลือกไอเทมลงขาย ----------
  /** อ่านราคาที่กำลังพิมพ์ในช่อง (ตัดจุลภาค/ตัวอักษร) เข้า sprice ทันที โดยไม่วาดใหม่ — ไม่ให้เสียโฟกัส/ปุ่มถูกแทนที่ก่อนกด */
  const readPrice = (b: Bag) => { const el = ov.querySelector<HTMLInputElement>("[data-price]") ?? md.querySelector<HTMLInputElement>("[data-price]"); if (!el) return; const n = Math.floor(Number(el.value.replace(/[^0-9]/g, ""))); if (n > 0) sprice = clampP(n, bandOf(b)); };
  const clampP = (p: number, b: { min: number; max: number }) => Math.max(b.min, Math.min(b.max, Math.round(p)));
  const bandOf = (b: Bag) => (quote && quote.item === b.item ? { ref: quote.ref, min: quote.min, max: quote.max } : priceBand(b.item, b.q, b.enhance));
  function pick(key: string) {
    const b = bagEntries().find((x) => x.key === key); if (!b || b.locked) return;
    sel = key; sqty = b.inst ? 1 : Math.min(b.have, 10); err = ""; quote = null;
    const pb = priceBand(b.item, b.q, b.enhance); sprice = pb.ref;
    deps.send({ t: "market_quote", item: b.item, ...(b.inst ? { inst: b.inst.id } : {}) });
    if (tab !== "sell") tab = "sell";
    invOpen = false; deps.send({ t: "market_mine" }); render();
  }
  const step = (b: Bag) => Math.max(1, Math.round(bandOf(b).ref * 0.05));

  // ---------- HTML (ต้นแบบ siam_market.html 2026-10-19 · คลาส mm- ใต้ #mk-ov.mm-ov) ----------
  let invOpen = false;   // มือถือ: ย่ามเป็นแผ่นเลื่อนขึ้นจากล่าง
  const tag = (q: number) => `<em class="mm-rt" style="--c:${rcOf(q)};font-style:normal">${esc(RAR_LABEL[q] ?? "")}</em>`;
  const priceHtml = (n: number, unit?: string) => `<div class="mm-pc"><span><img src="${COWRIE}" alt="" style="vertical-align:-4px"> ${fmt(n)}${unit ? `<small>${unit}</small>` : ""}</span></div>`;
  /** แถวผลค้นหา: กอง (ของซ้อนได้ รวมทุกผู้ขาย) = ดูรายการ · ชิ้นเดียว/รายการเดียว = ซื้อ → ยืนยันซื้อในแถว (กองเลือกจำนวนได้) */
  const row = (r: MarketRow): string => {
    if (r.kind === "stack") {
      const t = r.item;
      return `<div class="mm-it" style="--c:${RC[0]}"><span class="mm-ic"${tipAttr(t)}>${iconHtml(t, 36)}<b>${r.total > 1 ? fmt(r.total) : ""}</b></span><div class="mm-nm"><span>${esc(nameOf(t))}</span></div><small>${esc(subOf(t))} · รวม ${fmt(r.total)} ชิ้น · ${r.sellers} ผู้ขาย</small>${priceHtml(r.minPrice, "ต่ำสุด/ชิ้น")}<button type="button" class="mm-btn mm-sm" data-drill="${esc(t)}">ดูรายการ</button></div>`;
    }
    const l = r.l, tl = timeLeft(l.expiresAt), eq = ITEMS[l.item]?.kind === "equip";
    const ref: ItemRef | null = eq ? { id: String(l.id), enhance: l.enhance ?? 0, ...(l.element ? { element: l.element as never } : {}), ...(l.roll ? { roll: l.roll } : {}) } : null;
    const lv = eq ? ((ITEMS[l.item] as { level?: number } | undefined)?.level ?? 0) : 0;
    const cf = buyTarget && buyTarget.l.id === l.id ? buyTarget : null, total = cf ? l.price * cf.qty : 0;
    const act = l.own ? `<span class="mm-own">ของคุณ</span>` : !cf ? `<button type="button" class="mm-btn mm-sm" data-buy="${l.id}">ซื้อ</button>`
      : `<span class="mm-cf">${!eq && l.qty > 1 ? `<span class="mm-qs"><button type="button" data-bqd aria-label="ลดจำนวน">−</button><b>${fmt(cf.qty)}</b><button type="button" data-bqi aria-label="เพิ่มจำนวน">+</button><button type="button" data-bqa>สูงสุด</button></span>` : ""}<button type="button" class="mm-btn mm-pri mm-sm" data-dobuy ${busy || total > money() ? "disabled" : ""}>${busy ? "กำลังซื้อ…" : total > money() ? "เบี้ยไม่พอ" : `ยืนยันซื้อ ${fmt(total)}`}</button><button type="button" class="mm-x2" data-bcancel aria-label="ยกเลิก">×</button></span>`;
    return `<div class="mm-it${cf ? " mm-on" : ""}" style="--c:${rcOf(l.q)}"><span class="mm-ic"${tipAttr(l.item, ref)}${qbg(l.q, l.item)}>${iconHtml(l.item, 36)}<b>${!eq && l.qty > 1 ? fmt(l.qty) : l.enhance ? `+${l.enhance}` : ""}</b></span><div class="mm-nm"><span>${esc(nameOf(l.item, l.enhance))}${!eq && l.qty > 1 ? ` ×${fmt(l.qty)}` : ""}</span>${eq ? tag(l.q) : ""}</div><small>${lv ? `Lv.${lv} · ` : ""}ผู้ขาย ${esc(l.seller)} · <span style="color:${tl.warn ? "#a01818" : "inherit"}">เหลือ ${tl.t}</span></small>${priceHtml(l.price, !eq && l.qty > 1 ? "ชิ้นละ" : "")}${act}</div>`;
  };

  const catsHtml = () => MARKET_CATS.map((c) => `<button type="button" class="mm-cat${cat === c.id && !drill ? " mm-on" : ""}" data-cat="${c.id}">${c.label}</button>`).join("");
  const filterHtml = () => `<div class="mm-flt">ความหายาก<div class="mm-sw">${RAR_ORDER.map((i) => `<button type="button" style="--c:${RC[i]}" class="${rar.has(i) ? "mm-on" : ""}" data-rar="${i}" title="${RAR_LABEL[i]}" aria-label="${RAR_LABEL[i]}"></button>`).join("")}</div>
    <div class="mm-fx">ระดับอุปกรณ์<select data-tier>${`<option value="0">T1 – T26</option>` + Array.from({ length: 26 }, (_, i) => `<option value="${i + 1}"${tier === i + 1 ? " selected" : ""}>T${i + 1}</option>`).join("")}</select></div>
    <div class="mm-fx">สายอาชีพ<select data-cls>${CLS.map(([v, l]) => `<option value="${v}"${cls === v ? " selected" : ""}>${l}</option>`).join("")}</select></div>
    <div class="mm-fx">ธาตุ<div class="mm-sw">${ELS.map(([v, l, c]) => `<button type="button" title="${l}" aria-label="ธาตุ${l}" class="${el === v ? "mm-on" : ""}" style="--c:${c}" data-el="${v}"></button>`).join("")}</div></div></div>`;

  const pager = (): string => {
    const d = pageData; if (!d) return "<span></span>";
    const from = d.total ? d.page * 12 + 1 : 0, to = Math.min(d.total, (d.page + 1) * 12);
    const pages: (number | "…")[] = []; const n = d.pages;
    for (let i = 0; i < n; i++) if (i === 0 || i === n - 1 || Math.abs(i - d.page) <= 1) pages.push(i); else if (pages[pages.length - 1] !== "…") pages.push("…");
    return `<span>แสดง ${fmt(from)} – ${fmt(to)} จาก ${fmt(d.total)} รายการ</span><span class="mm-pgn">${pages.map((p) => p === "…" ? "<span>…</span>" : `<b class="${p === d.page ? "mm-on" : ""}" data-page="${p}" role="button" tabindex="0">${p + 1}</b>`).join("")}</span>`;
  };

  const leftHtml = () => `<div class="mm-col"><div class="mm-box"><div class="mm-ph">หมวดหมู่</div><div class="mm-cats">${catsHtml()}</div></div><div class="mm-box"><div class="mm-ph">ตัวกรอง</div>${filterHtml()}</div></div>`;
  const buyHtml = (): string => {
    const rows = pageData?.rows ?? [];
    const list = loading && !pageData ? `<div class="mm-emp">กำลังโหลด…</div>` : rows.length ? rows.map(row).join("") : `<div class="mm-emp">ไม่พบรายการ${qtext ? ` ของ “${esc(qtext)}”` : ""}</div>`;
    const lvRow = !drill && ["all", "weapon", "armor", "acc"].includes(cat) ? `<div class="mm-lv">เลเวลอุปกรณ์ <input class="mm-inp" data-lvmin type="number" inputmode="numeric" min="1" max="250" placeholder="ต่ำสุด" value="${lvMin || ""}"> – <input class="mm-inp" data-lvmax type="number" inputmode="numeric" min="1" max="250" placeholder="สูงสุด" value="${lvMax || ""}">${lvMin || lvMax ? `<button type="button" class="mm-btn mm-sm" data-lvclear>ล้าง</button>` : ""}</div>` : "";
    const nf = rar.size + (tier ? 1 : 0) + (cls ? 1 : 0) + (el ? 1 : 0) + (lvMin || lvMax ? 1 : 0);   // ตัวกรองที่ใช้อยู่
    const fpanel = filterOpen && mobileUi() ? `<div class="mm-box mm-fpanel"><div class="mm-ph">ตัวกรอง</div>${filterHtml()}${lvRow}<div class="mm-fact"><button type="button" class="mm-btn mm-sm" data-fclear>ล้างตัวกรอง</button><button type="button" class="mm-btn mm-sm" data-ftoggle>ตกลง</button></div></div>` : "";
    return `<div class="mm-col"><div class="mm-bar"><input class="mm-inp" data-q placeholder="ค้นหาชื่อไอเทม..." value="${esc(qtext)}"><select class="mm-inp" data-sort>${SORTS.map(([v, l]) => `<option value="${v}"${sort === v ? " selected" : ""}>${l}</option>`).join("")}</select><button type="button" class="mm-btn mm-sm mm-fbtn${filterOpen || nf ? " mm-on" : ""}" data-ftoggle>ตัวกรอง${nf ? ` (${nf})` : ""}</button></div>${lvRow}${fpanel}
      <div class="mm-box mm-res"><div class="mm-ph">${drill ? `<span><button type="button" class="mm-btn mm-sm" data-back>← กลับ</button> ${esc(nameOf(drill))}</span>` : "ผลการค้นหา"}<small>ของที่ซ้อนกันได้รวมเป็นใบเดียว · อุปกรณ์แยกทีละชิ้น</small></div><div class="mm-rl">${list}</div><div class="mm-foot">${pager()}</div></div></div>`;
  };
  const bagTile = (b: Bag): string => `<button type="button" class="mm-tile${sel === b.key ? " mm-on" : ""}${b.locked ? " mm-lk" : ""}" data-pick="${esc(b.key)}" aria-label="${esc(nameOf(b.item, b.enhance))}${b.locked ? " (ล็อก)" : ""}" style="--c:${rcOf(b.q)};${qbgCss(b.q, b.item)}">${iconHtml(b.item, 30)}<b>${b.have > 1 ? fmt(b.have) : b.enhance ? "+" + b.enhance : ""}</b>${b.locked ? `<i aria-hidden="true">🔒</i>` : ""}</button>`;
  const invHtml = () => `<div class="mm-col${invOpen ? " mm-open" : ""}"><div class="mm-box mm-invbox"><div class="mm-ph">ย่ามของฉัน<small>แตะเพื่อลงขาย</small></div><div class="mm-bq"><input class="mm-inp" data-bq placeholder="ค้นหาในย่าม…" value="${esc(bagQ)}"></div><div class="mm-inv">${bagFiltered().map(bagTile).join("") || `<div class="mm-emp" style="grid-column:1/-1">ย่ามว่าง</div>`}</div><div class="mm-fee">ค่าลงขาย ${marketFeePct(deps.level())}% (ขั้นต่ำ ${MARKET_FEE_MIN} เบี้ย) และภาษี ${MARKET_TAX_TEXT} เมื่อขายได้ ไอเทมที่ล็อกไว้ขายไม่ได้</div></div></div>`;

  const sellHtml = (): string => {
    const b = selBag();
    if (!b) return `<div class="mm-col"><div class="mm-box"><div class="mm-ph">ลงขายไอเทม<small>ใช้ช่อง ${used()} / ${MARKET_MAX_LISTINGS}</small></div><div class="mm-emp">เลือกไอเทมจากย่ามเพื่อลงขาย</div></div></div>`;
    const band = bandOf(b), single = !!b.inst, qty = single ? 1 : Math.max(1, Math.min(sqty, b.have)), total = qty * sprice, fee = feeOf(total, deps.level()), tax = taxOf(total), net = Math.max(0, total - fee - tax);
    const tl = quote?.item === b.item ? quote : null, median = tl?.median ?? band.ref;
    const full = used() >= MARKET_MAX_LISTINGS, poor = money() < fee;
    const blocked = busy !== null || sprice < band.min || sprice > band.max || poor || full;
    const reason = full ? "ช่องลงขายเต็ม" : poor ? "เบี้ยไม่พอจ่ายค่าลงขาย" : "";
    return `<div class="mm-col"><div class="mm-box"><div class="mm-ph">ลงขายไอเทม<small>ใช้ช่อง ${used()} / ${MARKET_MAX_LISTINGS}</small></div><div class="mm-sell mm-sf">
      <div class="mm-row"><span class="mm-big"${tipAttr(b.item, b.inst ?? null)} style="--c:${rcOf(b.q)};${qbgCss(b.q, b.item)}">${iconHtml(b.item, 48)}</span><div style="min-width:0;flex:1"><b style="font:700 16px var(--fh)">${esc(nameOf(b.item, b.enhance))}</b><div class="mm-hint">${esc(subOf(b.item, b.q, b.inst?.element))}${statsOf(b.item, b.inst ?? null) ? ` · ${esc(statsOf(b.item, b.inst ?? null))}` : ""}</div><div class="mm-hint">ราคาแนะนำ ${fmt(band.min)}–${fmt(band.max)} เบี้ย · ขายอยู่ ${fmt(tl?.listed ?? 0)} รายการ · ต่ำสุด ${tl?.lowest ? fmt(tl.lowest) : "—"}</div></div></div>
      <div class="mm-row"><label>จำนวน</label><span class="mm-qs"><button type="button" data-qd ${single ? "disabled" : ""} aria-label="ลดจำนวน">−</button><b>${fmt(qty)}</b><button type="button" data-qi ${single ? "disabled" : ""} aria-label="เพิ่มจำนวน">+</button><button type="button" data-qa ${single ? "disabled" : ""}>ทั้งหมด (${fmt(b.have)})</button></span></div>
      <div class="mm-row"><label>ราคาต่อชิ้น</label><span class="mm-qs"><button type="button" data-pd aria-label="ลดราคา">−</button></span><input class="mm-inp" data-price style="flex:0 0 140px" inputmode="numeric" placeholder="เบี้ย" value="${fmt(sprice)}"><span class="mm-qs"><button type="button" data-pi aria-label="เพิ่มราคา">+</button></span></div>
      <div class="mm-row" style="gap:6px"><button type="button" class="mm-btn mm-sm" data-pm>ราคากลาง ${fmt(median)}</button><button type="button" class="mm-btn mm-sm" data-pl>ถูกกว่าตลาด 1 → ${fmt(Math.max(band.min, (tl?.lowest || median + 1) - 1))}</button></div>
      <div class="mm-cal"><div>ราคารวม<b>${fmt(total)} เบี้ย</b></div><div>ค่าลงขาย ${marketFeePct(deps.level())}% (ขั้นต่ำ ${MARKET_FEE_MIN})<b>-${fmt(fee)}</b></div><div>ภาษี ${MARKET_TAX_TEXT} เมื่อขายได้<b>-${fmt(tax)}</b></div><div class="mm-g">ได้รับเมื่อขายได้<b>${fmt(net)} เบี้ย</b></div></div>
      <div class="mm-hint">ลงขาย ${MARKET_HOURS} ชั่วโมง · ไอเทมออกจากย่ามทันที ยกเลิกได้แต่ค่าลงขายไม่คืน</div>
      ${err || reason ? `<div class="mm-err">${esc(err || reason)}</div>` : ""}
      <button type="button" class="mm-btn mm-pri" data-dosell ${blocked ? "disabled" : ""}>${busy ? "กำลังลงขาย…" : full ? `ลงขายเต็ม ${used()}/${MARKET_MAX_LISTINGS}` : `ลงขาย ${fmt(qty)} ชิ้น`}</button></div></div></div>`;
  };

  const mineHtml = (): string => `<div class="mm-col"><div class="mm-box mm-res"><div class="mm-ph">รายการของฉัน<small>${mine.length}/${MARKET_MAX_LISTINGS} ช่อง</small></div><div class="mm-rl">${mine.length ? mine.map((m) => { const tl = timeLeft(m.expiresAt), eq = ITEMS[m.item]?.kind === "equip"; return `<div class="mm-it" style="--c:${rcOf(m.q)}"><span class="mm-ic"${tipAttr(m.item, eq ? { id: "x", enhance: m.enhance ?? 0 } : null)}>${iconHtml(m.item, 36)}<b>${!eq && m.qty > 1 ? fmt(m.qty) : ""}</b></span><div class="mm-nm"><span>${esc(nameOf(m.item, m.enhance))}${eq ? "" : ` ×${fmt(m.qty)}`}</span></div><small>กำลังขาย · เหลือ ${tl.t}${!eq && m.qty < m.qty0 ? ` · ขายแล้ว ${fmt(m.qty0 - m.qty)}` : ""}</small>${priceHtml(m.price, eq ? "" : "ชิ้นละ")}<button type="button" class="mm-btn mm-sm" data-cancel="${m.id}">ยกเลิก</button></div>`; }).join("") : `<div class="mm-emp">ยังไม่มีรายการที่ลงขาย</div>`}</div></div></div>`;
  const mailHtml = (): string => `<div class="mm-col"><div class="mm-box mm-res"><div class="mm-ph">กล่องจดหมาย${mail.length ? `<button type="button" class="mm-btn mm-pri mm-sm" data-claimall>รับทั้งหมด (${mail.length})</button>` : ""}</div><div class="mm-rl">${mail.length ? mail.map((m) => { const sale = m.kind === "sale", reward = m.kind === "reward"; return `<div class="mm-it" style="--c:${sale || reward ? "#3aa860" : rcOf(m.q ?? 0)}"><span class="mm-ic">${m.item ? iconHtml(m.item, 36) : ""}</span><div class="mm-nm"><span>${reward ? `รางวัลอันดับ${m.item ? `: ${esc(nameOf(m.item))} ×${fmt(m.qty)}` : ""}` : sale ? `ขายได้แล้ว: ${esc(nameOf(m.item ?? ""))} ×${fmt(m.qty)}` : `คืนของ: ${esc(nameOf(m.item ?? "", m.enhance))}${m.enhance === undefined ? ` ×${fmt(m.qty)}` : ""}`}</span></div><small>${when(m.at)}${m.note ? ` · ${esc(m.note)}` : sale ? " · หลังหักภาษี" : ""}</small>${sale || reward ? priceHtml(m.money) : "<span></span>"}<button type="button" class="mm-btn mm-pri mm-sm" data-claim="${m.id}">${sale || reward ? "รับเบี้ย" : "รับ"}</button></div>`; }).join("") : `<div class="mm-emp">ไม่มีจดหมาย</div>`}</div></div></div>`;

  let lastHtml = "", mdHtml = "";
  /** ป๊อปอัป: เนื้อหาเดิมเป๊ะ = ไม่สร้างใหม่ · สร้างใหม่แล้วคงตำแหน่งเลื่อนของเนื้อหา */
  const setMd = (html: string) => { if (html === mdHtml && md.childElementCount > 0) return; const sc = md.querySelector<HTMLElement>(".mk-db")?.scrollTop ?? 0; mdHtml = html; md.innerHTML = html; const db = md.querySelector<HTMLElement>(".mk-db"); if (db && sc) db.scrollTop = sc; };
  let pendingRender = false;   // สั่งวาดตอนผู้ใช้กำลังเปิดเมนูเลือก (select) อยู่: เลื่อนไปวาดหลังปิดเมนู (วาดใหม่ทั้งหน้าจะทำให้เมนูที่กำลังเปิดหายทันที)
  const SCROLLERS = ".mm-rl, .mm-inv, .mm-col";
  // กันวาดซ้อน: ตั้ง innerHTML ตอนช่องกรอก (ราคา/เลเวล/ค้นหาย่าม) มีโฟกัส → blur/change ยิงระหว่างลบโหนดเดิม → onInput เรียก render() ซ้อน
  // → innerHTML รอบนอกพัง "NotFoundError: The node to be removed is no longer a child" (error ฝั่ง client ที่พบบ่อยสุด) · รอบซ้อนเลื่อนไปวาดหลังรอบนี้จบ (ตรวจบั๊ก 2026-11-15)
  let rendering = false, rerender = false;
  function render() {
    if (rendering) { rerender = true; return; }
    rendering = true;
    try { renderNow(); } finally { rendering = false; }
    if (rerender) { rerender = false; queueMicrotask(render); }
  }
  function renderNow() {
    if (ov.hidden) return;
    const ae = document.activeElement as HTMLElement | null;
    if (ae && ae.tagName === "SELECT" && ov.contains(ae)) { pendingRender = true; return; }
    pendingRender = false;
    const qa = document.activeElement as HTMLInputElement | null;
    const focusKey = qa && ov.contains(qa) ? ["data-q", "data-bq", "data-price"].find((k) => qa.hasAttribute?.(k)) : undefined;
    const keepQ = focusKey ? { k: focusKey, s: qa!.selectionStart, e: qa!.selectionEnd } : null;   // กำลังพิมพ์: วาดใหม่แล้วคืนโฟกัส/เคอร์เซอร์
    const keepTab = (ov.dataset.tab ?? "") === tab, scs = keepTab ? Array.from(ov.querySelectorAll<HTMLElement>(SCROLLERS)).map((e) => e.scrollTop) : [];
    ov.dataset.tab = tab;
    const center = tab === "buy" ? buyHtml() : tab === "sell" ? sellHtml() : tab === "mine" ? mineHtml() : mailHtml();
    const tabs: [Tab, string][] = [["buy", "ซื้อของ"], ["sell", "ลงขาย"], ["mine", `รายการของฉัน ${used()}/${MARKET_MAX_LISTINGS}`], ["mail", "กล่องจดหมาย"]];
    const off = st && !st.ready;
    const html = `<div class="mm-stage"><div class="mm-modal"><div class="mm-in">
      <header class="mm-hd"><div class="mm-ttl"><svg aria-hidden="true"><use href="#mm-s-st"/></svg><div>ตลาดผู้เล่น<small>ซื้อขายของกับผู้เล่นทั้งเซิร์ฟเวอร์</small></div></div>
        <div class="mm-cur"><span class="mm-pill"><img class="mm-ic" src="${COWRIE}" alt="">${fmt(money())} เบี้ย</span><span class="mm-pill"><img class="mm-ic" src="${GOLD}" alt="">${fmt(deps.gold())} ทอง</span><button type="button" class="mm-hist" data-hist>ประวัติการค้า</button></div><button type="button" class="mm-x" data-close aria-label="ปิด"></button></header>
      <div class="mm-tbs">${tabs.map(([k, t]) => `<button type="button" class="mm-tb${tab === k ? " mm-on" : ""}" data-tab="${k}">${t}${k === "mail" && (st?.mail ?? 0) > 0 ? `<i>${st!.mail}</i>` : ""}</button>`).join("")}</div>
      ${off ? `<div class="mm-main mm-nb" style="grid-template-columns:1fr"><div class="mm-col"><div class="mm-emp">ตลาดยังไม่เปิดใช้งาน<br><small>กลับมาใหม่เร็ว ๆ นี้</small></div></div></div>`
        : `<div class="mm-main${tab === "buy" ? "" : " mm-nb"}">${tab === "buy" ? leftHtml() : ""}${center}${invHtml()}<button type="button" class="mm-invbtn" data-invbtn>ย่ามของฉัน</button></div>`}
    </div></div></div>`;
    if (html === lastHtml && ov.childElementCount > 0) return;   // หน้าตาเหมือนเดิมเป๊ะ = ไม่สร้างใหม่ (ข้อความ state/inv เข้าถี่ ๆ ทำให้ปุ่มถูกแทนที่กลางการกด)
    lastHtml = html; ov.innerHTML = html;
    bindTips(ov);
    ov.querySelectorAll<HTMLElement>(SCROLLERS).forEach((e, i) => { if (scs[i]) e.scrollTop = scs[i]; });
    if (keepQ) { const n = ov.querySelector<HTMLInputElement>(`[${keepQ.k}]`); if (n) { n.focus(); try { n.setSelectionRange(keepQ.s ?? n.value.length, keepQ.e ?? n.value.length); } catch { /* ข้าม */ } } }
  }
  const fit = () => { /* หน้าต่างใหม่ปรับตามจอด้วย CSS (ไม่ย่อด้วย transform แล้ว) */ };

  // ---------- ป๊อปอัป ----------
  function renderModal() {
    if (!modal) { md.hidden = true; md.innerHTML = ""; mdHtml = ""; return; }
    md.hidden = false;
    queueMicrotask(() => bindTips(md));
    if (modal === "buy" && buyTarget) {
      const l = buyTarget.l, q = buyTarget.qty, total = l.price * q, after = money() - total, stack = ITEMS[l.item]?.kind !== "equip";
      setMd(`<div class="mk-dlg"><div class="mk-dh">ยืนยันการซื้อ<button type="button" data-mclose aria-label="ปิด"><img src="${CLOSE}" alt=""></button></div><div class="mk-db">
        <div class="mk-sel"><div class="mk-ib big"${tipAttr(l.item, ITEMS[l.item]?.kind === "equip" ? { id: "x", enhance: l.enhance ?? 0, ...(l.roll ? { roll: l.roll } : {}), ...(l.element ? { element: l.element as never } : {}) } : null)} style="border-color:${rcOf(l.q)}">${iconHtml(l.item, 44)}</div><div class="mk-nm"><b class="lg">${esc(nameOf(l.item, l.enhance))}</b><span>${esc(subOf(l.item, l.q, l.element))} · ผู้ขาย ${esc(l.seller)}</span><span class="d">${esc(statsOf(l.item, ITEMS[l.item]?.kind === "equip" ? { id: "x", enhance: l.enhance ?? 0, ...(l.roll ? { roll: l.roll } : {}) } : null))}</span></div></div>
        ${stack ? `<div class="mk-box"><div class="mk-bh"><span>จำนวนที่ซื้อ</span><span>เหลือ ${fmt(l.qty)} ชิ้น</span></div><div class="mk-ctl"><button type="button" class="pill round" data-bqd>−</button><div class="mk-v">${fmt(q)}</div><button type="button" class="pill round" data-bqi>+</button><button type="button" class="pill gold sm" data-bqa>สูงสุด</button></div></div>` : ""}
        <div class="mk-sum"><div class="ln"><span>เบี้ยที่มีตอนนี้</span><b>${fmt(money())}</b></div><div class="ln"><span>ราคา ${fmt(l.price)} × ${fmt(q)}</span><b class="red">− ${fmt(total)}</b></div><hr><div class="ln"><span>เบี้ยคงเหลือ</span><b class="${after < 0 ? "red" : "grn"}">${fmt(after)}</b></div></div>
        <div class="mk-err">${esc(err || (after < 0 ? "เบี้ยไม่พอ" : ""))}</div><div class="mk-acts"><button type="button" class="pill gold big" data-mclose>ยกเลิก</button><button type="button" class="pill big" data-dobuy ${busy || after < 0 ? "disabled" : ""}>${busy ? "กำลังซื้อ…" : "ยืนยันซื้อ"}</button></div></div></div>`);
    } else if (modal === "hist") {
      setMd(`<div class="mk-dlg"><div class="mk-dh">ประวัติการค้า<button type="button" data-mclose aria-label="ปิด"><img src="${CLOSE}" alt=""></button></div><div class="mk-db hist">${hist === null ? `<div class="mk-empty">กำลังโหลด…</div>` : hist.length ? hist.map((h) => `<div class="mk-h"><span class="${h.side}">${h.side === "buy" ? "ซื้อ" : "ขาย"}</span><b>${esc(nameOf(h.item))} ×${fmt(h.qty)}</b><span>${fmt(h.unit)} /ชิ้น</span><small>${esc(h.other)} · ${when(h.at)}</small></div>`).join("") : `<div class="mk-empty">ยังไม่มีประวัติการค้า</div>`}</div></div>`);
    }
  }
  let qTimer = 0;
  const closeModal = () => { modal = null; buyTarget = null; err = ""; renderModal(); render(); };

  // ---------- คำสั่ง ----------
  const list = () => { loading = true; deps.send({ t: "market_list", reqId: `ml${++seq}`, query: { cat, q: qtext || undefined, sort, page, ...(drill ? { item: drill } : {}), ...(rar.size ? { rar: [...rar] } : {}), ...(tier ? { tier } : {}), ...(cls ? { cls } : {}), ...(el ? { el } : {}), ...(lvMin ? { lvMin } : {}), ...(lvMax ? { lvMax } : {}) } }); };
  const refreshAll = () => { deps.send({ t: "market_open" }); deps.send({ t: "market_mine" }); };
  const newReq = () => `mr${Date.now().toString(36)}${(++seq).toString(36)}`;
  function setTab(t: Tab) { tab = t; err = ""; if (t === "buy") list(); else if (t === "mine") deps.send({ t: "market_mine" }); else if (t === "mail") deps.send({ t: "market_mailbox" }); else deps.send({ t: "market_mine" }); render(); }

  function onClick(e: Event) {
    const t = (e.target as HTMLElement).closest<HTMLElement>("[data-close],[data-fclear],[data-tab],[data-cat],[data-clsc],[data-lvclear],[data-drill],[data-back],[data-page],[data-buy],[data-search],[data-ftoggle],[data-rar],[data-el],[data-pick],[data-bcat],[data-qd],[data-qi],[data-qa],[data-pd],[data-pi],[data-pm],[data-pl],[data-dosell],[data-cancel],[data-claim],[data-claimall],[data-hist],[data-tosell],[data-mclose],[data-bqd],[data-bqi],[data-bqa],[data-dobuy],[data-bcancel],[data-invbtn]");
    if (!t) return;
    const d = t.dataset, b = selBag();
    if (t.hasAttribute("data-close")) return void close();
    if (d.tab) return setTab(d.tab as Tab);
    if (d.cat !== undefined) { cat = d.cat; drill = null; page = 0; list(); return render(); }
    if (t.hasAttribute("data-lvclear")) { lvMin = 0; lvMax = 0; page = 0; list(); return render(); }
    if (d.clsc !== undefined) { cls = d.clsc === "-" ? "" : d.clsc; page = 0; list(); return render(); }   // หมวดอาวุธ: ปุ่มเลือกสายอาชีพ (ค่าเดียวกับ "สายอาชีพ" ในแผงตัวกรอง)
    if (d.drill) { drill = d.drill; page = 0; list(); return render(); }
    if (t.hasAttribute("data-back")) { drill = null; page = 0; list(); return render(); }
    if (d.page !== undefined) { page = Number(d.page); list(); return render(); }
    if (t.hasAttribute("data-search")) { drill = null; page = 0; list(); return; }   // ค้นหาใหม่ = ออกจากหน้าดูรายการของชิ้นเดียว (เดิม drill ค้างอยู่ ค้นหาแล้วยังเห็นแต่ชิ้นเดิม)
    if (t.hasAttribute("data-ftoggle")) { filterOpen = !filterOpen; return render(); }
    if (t.hasAttribute("data-fclear")) { rar.clear(); tier = 0; cls = ""; el = ""; lvMin = 0; lvMax = 0; page = 0; list(); return render(); }   // ล้างตัวกรองทั้งหมด (แผงตัวกรองมือถือ)
    if (d.rar !== undefined) { const i = Number(d.rar); if (rar.has(i)) rar.delete(i); else rar.add(i); page = 0; list(); return render(); }
    if (d.el !== undefined) { el = el === d.el ? "" : d.el!; page = 0; list(); return render(); }
    if (d.buy) { const row = pageData?.rows.find((r) => r.kind === "one" && String(r.l.id) === d.buy); if (row && row.kind === "one") { buyTarget = { l: row.l, qty: 1 }; err = ""; render(); } return; }   // ซื้อ → ยืนยันซื้อในแถว (ต้นแบบ)
    if (t.hasAttribute("data-bcancel")) { if (!busy) { buyTarget = null; render(); } return; }
    if (t.hasAttribute("data-invbtn")) { invOpen = !invOpen; return render(); }
    if (d.pick) return pick(d.pick);
    if (d.bcat) { bagCat = d.bcat; return render(); }
    if (b) {
      const band = bandOf(b), rerender = () => render();
      if (t.hasAttribute("data-qd")) { sqty = Math.max(1, sqty - (sqty > 10 ? 10 : 1)); return rerender(); }
      if (t.hasAttribute("data-qi")) { sqty = Math.min(b.have, sqty + (sqty >= 10 ? 10 : 1)); return rerender(); }
      if (t.hasAttribute("data-qa")) { sqty = b.have; return rerender(); }
      if (t.hasAttribute("data-pd")) { sprice = clampP(sprice - step(b), band); return rerender(); }
      if (t.hasAttribute("data-pi")) { sprice = clampP(sprice + step(b), band); return rerender(); }
      if (t.hasAttribute("data-pm")) { sprice = clampP(quote?.median ?? band.ref, band); return rerender(); }
      if (t.hasAttribute("data-pl")) { sprice = clampP((quote?.lowest || (quote?.median ?? band.ref) + 1) - 1, band); return rerender(); }
      if (t.hasAttribute("data-dosell")) {
        if (busy) return;
        readPrice(b);   // ราคาที่พิมพ์ค้างในช่อง (ยังไม่ blur) ต้องถูกใช้ ไม่ใช่ค่าเก่า
        busy = newReq(); err = "";
        deps.send({ t: "market_sell", reqId: busy, item: b.item, ...(b.inst ? { inst: b.inst.id } : {}), qty: b.inst ? 1 : Math.max(1, Math.min(sqty, b.have)), price: sprice });
        return rerender();
      }
    }
    if (d.cancel) { if (busy) return; busy = newReq(); cancelId = Number(d.cancel); deps.send({ t: "market_cancel", reqId: busy, listing: cancelId }); return; }
    if (d.claim) { if (busy) return; busy = newReq(); deps.send({ t: "market_claim", reqId: busy, mail: Number(d.claim) }); return; }
    if (t.hasAttribute("data-claimall")) { if (busy) return; busy = newReq(); deps.send({ t: "market_claim", reqId: busy }); return; }
    if (t.hasAttribute("data-hist")) { hist = null; modal = "hist"; deps.send({ t: "market_history" }); return renderModal(); }
    if (t.hasAttribute("data-tosell")) return setTab("sell");
    if (t.hasAttribute("data-mclose")) return closeModal();
    if (buyTarget) {
      const l = buyTarget.l;
      if (t.hasAttribute("data-bqd")) { buyTarget.qty = Math.max(1, buyTarget.qty - (buyTarget.qty > 10 ? 10 : 1)); return render(); }
      if (t.hasAttribute("data-bqi")) { buyTarget.qty = Math.min(l.qty, buyTarget.qty + (buyTarget.qty >= 10 ? 10 : 1)); return render(); }
      if (t.hasAttribute("data-bqa")) { buyTarget.qty = Math.max(1, Math.min(l.qty, Math.floor(money() / l.price))); return render(); }
      if (t.hasAttribute("data-dobuy")) { if (busy) return; busy = newReq(); err = ""; deps.send({ t: "market_buy", reqId: busy, listing: l.id, qty: ITEMS[l.item]?.kind === "equip" ? 1 : buyTarget.qty }); return render(); }
    }
  }
  function onInput(e: Event) {
    const t = e.target as HTMLInputElement | HTMLSelectElement;
    if (t.hasAttribute("data-q")) { qtext = (t as HTMLInputElement).value.trim(); clearTimeout(qTimer); qTimer = window.setTimeout(() => { if (tab === "buy" && !ov.hidden) { drill = null; page = 0; list(); } }, 400); }   // พิมพ์แล้วค้นหาเองหลังหยุดพิมพ์ 0.4 วิ (ไม่ต้องกด Enter)
    else if (t.hasAttribute("data-bq")) { bagQ = (t as HTMLInputElement).value.trim(); if (e.type === "change" || true) { const pos = (t as HTMLInputElement).selectionStart; if (rendering) { render(); return; } render(); const n = ov.querySelector<HTMLInputElement>("[data-bq]"); n?.focus(); if (n && pos !== null) n.setSelectionRange(pos, pos); } }
    else if (t.hasAttribute("data-sort") && e.type === "change") { sort = t.value; page = 0; list(); t.blur(); }
    else if (t.hasAttribute("data-tier") && e.type === "change") { tier = Number(t.value); page = 0; list(); t.blur(); }
    else if (t.hasAttribute("data-cls") && e.type === "change") { cls = t.value; page = 0; list(); t.blur(); }
    else if ((t.hasAttribute("data-lvmin") || t.hasAttribute("data-lvmax")) && e.type === "change") {   // ช่องเลเวล: เปลี่ยนแล้วค้นหาใหม่ (สลับให้ ถ้าต่ำสุด > สูงสุด)
      const v = (sel: string) => { const n = Math.floor(Number(ov.querySelector<HTMLInputElement>(sel)?.value)); return Number.isFinite(n) && n >= 1 ? Math.min(250, n) : 0; };
      lvMin = v("[data-lvmin]"); lvMax = v("[data-lvmax]"); if (lvMin && lvMax && lvMin > lvMax) [lvMin, lvMax] = [lvMax, lvMin];
      page = 0; list(); render();
    }
    else if (t.hasAttribute("data-price") && e.type === "change") { const b = selBag(); if (b) { const n = Math.floor(Number((t as HTMLInputElement).value.replace(/[^0-9]/g, ""))); if (n > 0) sprice = clampP(n, bandOf(b)); render(); } }
  }
  const keys = (e: KeyboardEvent) => { if (e.key === "Enter" && (e.target as HTMLElement).hasAttribute?.("data-q")) { qtext = (e.target as HTMLInputElement).value.trim(); drill = null; page = 0; list(); } if (e.key === "Escape" && !ov.hidden) { if (modal) closeModal(); else close(); } };
  ov.addEventListener("click", onClick); md.addEventListener("click", (e) => { if (e.target === md && !busy) return closeModal(); onClick(e); });
  md.addEventListener("input", (e) => { const t = e.target as HTMLInputElement; if (t.hasAttribute("data-price")) { const n = Math.floor(Number(t.value.replace(/[^0-9]/g, ""))); if (n > 0) sprice = n; } });   // พิมพ์ราคา: จำค่าทันที (ยังไม่ปรับเข้าช่วง จนกว่าจะ blur/กดขาย)
  ov.addEventListener("input", onInput); ov.addEventListener("change", onInput); md.addEventListener("change", onInput);
  ov.addEventListener("focusout", (e) => { if ((e.target as HTMLElement).tagName === "SELECT" && pendingRender) setTimeout(() => { if (pendingRender) render(); }, 0); });   // ปิดเมนูเลือกแล้ว: วาดที่ค้างไว้
  ov.addEventListener("keydown", keys); addEventListener("keydown", (e) => { if (e.key === "Escape" && !ov.hidden && !ov.contains(e.target as Node)) keys(e); });   // Esc จากในตลาดจัดแล้วที่ ov · ไม่เรียกซ้ำ (เดิมปิดป๊อปอัปแล้วปิดทั้งตลาดต่อ · ตรวจบั๊ก 2026-11-15)
  addEventListener("resize", fit);
  document.addEventListener("net-lost", () => { if (!ov.hidden) close(); });   // วาป/หลุดการเชื่อมต่อ: ปิดตลาด ไม่ค้างรายการเก่า (เปิดใหม่โหลดใหม่) (ตรวจบั๊ก 2026-11-15)

  function open() { ov.hidden = false; tab = "buy"; err = ""; busy = null; modal = null; buyTarget = null; invOpen = false; renderModal(); render(); refreshAll(); list(); deps.send({ t: "market_mailbox" }); }
  function close() { ov.hidden = true; ov.innerHTML = ""; lastHtml = ""; modal = null; renderModal(); }

  function handle(m: ServerMsg) {
    switch (m.t) {
      case "market_state": st = m; deps.onMoney?.(m.money); break;
      case "market_page": loading = false; pageData = m; break;
      case "market_quote_r": quote = m; { const b = selBag(); if (b && b.item === m.item) sprice = clampP(sprice || m.median, bandOf(b)); } break;
      case "market_mine_r": mine = m.rows; if (st) st = { ...st, used: m.used }; break;
      case "market_mailbox_r": mail = m.rows; if (st) st = { ...st, mail: m.rows.length }; break;
      case "market_hist_r": hist = m.rows; break;
      case "market_ok": {
        busy = null; deps.onMoney?.(m.money);
        if (m.op === "sell") { deps.toast("ลงขายสำเร็จ"); sel = null; quote = null; if (modal === "sell") modal = null; refreshAll(); }
        else if (m.op === "buy") { deps.toast(`ซื้อ ${m.info ?? "สินค้า"} สำเร็จ ส่งเข้ากระเป๋า`); modal = null; buyTarget = null; list(); refreshAll(); }
        else if (m.op === "cancel") { mine = mine.filter((x) => x.id !== cancelId); cancelId = 0; deps.toast("ยกเลิกแล้ว · ของส่งกลับกล่องจดหมาย"); refreshAll(); deps.send({ t: "market_mailbox" }); }   // เอาแถวออกทันที ไม่รอรายการใหม่ (เดิมแถวค้างบนจอ กดยกเลิกซ้ำรัว ๆ ตรวจบั๊ก 2026-11-15)
        else if (m.op === "claim") { deps.toast(m.info ?? "รับของแล้ว"); deps.send({ t: "market_mailbox" }); refreshAll(); }
        break;
      }
      case "market_error": {
        busy = null; err = ERR[m.code] ?? "ทำรายการไม่สำเร็จ";
        if (modal === null && tab !== "sell") deps.toast(err);
        if (m.code === "LISTING_GONE") { buyTarget = null; list(); refreshAll(); }
        break;
      }
      default: return;
    }
    if (ov.hidden) return;
    renderModal();   // modal เป็น null (ซื้อ/ลงขายสำเร็จ) ต้องสั่งวาดเพื่อปิดหน้าต่างยืนยัน — เดิมไม่ปิดค้าง "กำลังซื้อ…"
    render();
  }
  return { open, close, isOpen: () => !ov.hidden, handle, setInventory(items) { inv = items; if (!ov.hidden && tab === "sell") render(); } };
}

const CSS_TEXT = `
.itp, .itp-back { z-index: 2000 !important; }
#mk-ov { position: fixed; inset: 0; z-index: 1860; display: flex; align-items: center; justify-content: center; background: rgba(8,4,2,.62); font-family: 'Sarabun', var(--font, sans-serif); }
#mk-ov[hidden], #mk-md[hidden] { display: none; }
#mk-ov *, #mk-md * { box-sizing: border-box; }
#mk-ov button, #mk-md button { font: 700 16px/1.2 'Sarabun', var(--font, sans-serif); cursor: pointer; color: inherit; }
#mk-ov button:disabled, #mk-md button:disabled { cursor: not-allowed; }
#mk-ov input, #mk-ov select, #mk-md input { font-family: 'Sarabun', sans-serif; }
.mk-scale { position: relative; flex: none; width: 1360px; height: 800px; transform-origin: center center; color: #3b2314; background: #6e1111; border: 4px solid #d4a24a; box-shadow: inset 0 0 0 4px #8f1d1d, inset 0 0 0 5px #e8c36a; }
.mk-frame { position: absolute; left: 20px; top: 18px; right: 20px; bottom: 18px; display: flex; flex-direction: column; background: #f7ecd2; border: 2px solid #b08a4a; }
#mk-ov .pill, #mk-md .pill { display: inline-flex; align-items: center; justify-content: center; height: 34px; padding: 0 16px; border-radius: 17px; background: #a8201f; color: #fff0c8; border: 2px solid #e8c36a; box-shadow: 0 0 0 1px #5a0d0d, inset 0 0 0 1px #7a1515; text-shadow: 0 1px 0 #5a0d0d; white-space: nowrap; }
#mk-ov .pill.gold, #mk-md .pill.gold { background: #f7e3a8; color: #7a1515; border-color: #d4a24a; text-shadow: none; box-shadow: 0 0 0 1px #7a1515, inset 0 0 0 1px #fff4d6; }
#mk-ov .pill.sm, #mk-md .pill.sm { height: 30px; padding: 0 14px; border-radius: 15px; } #mk-ov .pill.round, #mk-md .pill.round { width: 36px; height: 36px; padding: 0; border-radius: 50%; line-height: 1; } #mk-ov .pill.big, #mk-md .pill.big { height: 52px; padding: 0 40px; border-radius: 26px; }
#mk-ov .pill.tab { position: relative; min-width: 120px; height: 38px; } #mk-ov .pill.tab.on::before { content: ''; position: absolute; left: 50%; top: -8px; width: 9px; height: 9px; margin-left: -4.5px; transform: rotate(45deg); background: #c0392b; border: 2px solid #e8c36a; }
#mk-ov .pill:disabled, #mk-md .pill:disabled { background: #cfc4a8; color: #6b5a3c; border-color: #b9a679; box-shadow: none; text-shadow: none; }
.mk-hd { position: relative; flex: none; height: 80px; display: flex; align-items: center; justify-content: space-between; padding: 0 78px 0 22px; background: #7a1515; border-bottom: 3px solid #d4a24a; }
.mk-ttl { display: flex; align-items: center; gap: 14px; } .mk-ttl b { display: block; font: 600 30px/34px Pridi, serif; color: #f7e3a8; } .mk-ttl span { display: block; font-size: 14px; line-height: 18px; color: #f0d9b0; font-weight: 600; }
.mk-cur { display: flex; align-items: center; gap: 12px; margin-right: 12px; } .mk-pillc { display: flex; align-items: center; gap: 8px; height: 42px; padding: 0 14px; background: #4f0c0c; border: 2px solid #d4a24a; border-radius: 21px; color: #fff0c8; font-weight: 700; font-size: 17px; } .mk-pillc img { width: 30px; height: auto; image-rendering: pixelated; } .mk-pillc.g img { width: 34px; }
.mk-x { position: absolute; right: 14px; top: 12px; width: 56px; height: 56px; padding: 0; background: transparent; border: 0; } .mk-x img { width: 100%; height: 100%; image-rendering: pixelated; display: block; }
.mk-aw { flex: none; display: block; margin-bottom: -2px; position: relative; z-index: 1; }
.mk-tabs { flex: none; display: flex; gap: 12px; align-items: center; padding: 16px 18px 10px; background: #efe0bd; border-bottom: 2px solid #c9a96a; } .mk-tabs .s { font-weight: 600; opacity: .9; } .mk-tabs .bd { margin-left: 8px; min-width: 22px; height: 22px; padding: 0 6px; border-radius: 11px; background: #f7e3a8; color: #7a1515; font-size: 14px; display: inline-flex; align-items: center; justify-content: center; }
.mk-body { flex: 1; min-height: 0; display: flex; gap: 14px; padding: 14px; } .mk-body.one { display: block; }
.mk-left { flex: none; width: 196px; display: flex; flex-direction: column; gap: 12px; }
.mk-pnl { background: #fbf4e0; border: 2px solid #b08a4a; border-radius: 4px; overflow: hidden; display: flex; flex-direction: column; } .mk-pnl.grow { flex: 1; min-height: 0; }
.mk-ph { flex: none; height: 40px; display: flex; align-items: center; justify-content: space-between; padding: 0 14px; background: #7a1515; border-bottom: 2px solid #d4a24a; font: 600 18px var(--font-ui, Sarabun), sans-serif; color: #f7e3a8; } .mk-ph small { font: 600 13px 'Sarabun', sans-serif; color: #f0d9b0; } .mk-ph.big { height: 44px; font-size: 20px; } .mk-ph.sm { height: 36px; font-size: 17px; }
.mk-cats { display: flex; flex-direction: column; gap: 6px; padding: 10px; } .mk-cats .pill { width: 100%; justify-content: flex-start; gap: 10px; } .mk-cats .dm { width: 9px; height: 9px; transform: rotate(45deg); background: #e8c36a; border: 1px solid #5a0d0d; flex: none; }
.mk-flt { padding: 10px 12px; display: flex; flex-direction: column; gap: 10px; font-size: 14px; font-weight: 600; color: #7a5c3e; overflow-y: auto; } .mk-flt select { display: block; width: 100%; margin-top: 6px; height: 34px; padding: 0 8px; background: #fffaf0; border: 2px solid #c9a96a; border-radius: 4px; color: #3b2314; font-size: 14px; }
.mk-chips { display: flex; gap: 7px; margin-top: 6px; flex-wrap: wrap; } .mk-rar { width: 22px; height: 22px; padding: 0; border: 2px solid; background: #ecdcb2; border-radius: 3px; } .mk-rar.on { box-shadow: 0 0 0 2px #a8201f; background: #f7e3a8; } .mk-el { width: 20px; height: 20px; padding: 0; border-radius: 50%; border: 2px solid #fffaf0; box-shadow: 0 0 0 1px #b08a4a; } .mk-el.on { box-shadow: 0 0 0 3px #a8201f; }
.mk-mid { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 10px; }
.mk-srow { flex: none; display: flex; gap: 10px; } .mk-in { flex: 1; display: flex; align-items: center; gap: 8px; height: 42px; padding: 0 14px; background: #fffaf0; border: 2px solid #c9a96a; border-radius: 21px; } .mk-in input { flex: 1; min-width: 0; border: 0; background: transparent; font-size: 15px; color: #3b2314; outline: none; } .mk-in.sm { height: 36px; padding: 0 10px; border-radius: 18px; flex: none; width: 100%; }
.mk-sort { width: 210px; height: 42px; padding: 0 14px; background: #fffaf0; border: 2px solid #c9a96a; border-radius: 21px; font-size: 15px; font-weight: 700; color: #3b2314; } .mk-fbtn { display: none !important; }
.mk-res { flex: 1; min-height: 0; display: flex; flex-direction: column; background: #fbf4e0; border: 2px solid #b08a4a; border-radius: 4px; overflow: hidden; }
.mk-rh { flex: none; display: flex; align-items: center; justify-content: space-between; height: 40px; padding: 0 14px; background: #7a1515; border-bottom: 2px solid #d4a24a; font-weight: 700; font-size: 15px; color: #f7e3a8; gap: 8px; } .mk-rh .n { font-weight: 600; color: #f0d9b0; font-size: 13px; }
.mk-rf { flex: none; height: 46px; display: flex; align-items: center; justify-content: space-between; padding: 0 14px; background: #efe0bd; border-top: 2px solid #c9a96a; font-size: 14px; font-weight: 600; color: #7a5c3e; } .mk-pg { display: flex; gap: 6px; align-items: center; } .mk-pg .pill { min-width: 34px; padding: 0 8px; }
.mk-sl { flex: 1; min-height: 0; overflow-y: scroll; padding: 10px; } .mk-sl::-webkit-scrollbar { width: 16px; } .mk-sl::-webkit-scrollbar-track { background: #e6d3a6; border-left: 2px solid #c9a96a; } .mk-sl::-webkit-scrollbar-thumb { min-height: 40px; border-style: solid; border-width: 6px 0; border-image: url(/ui/shop/scroll.png) 12 0 fill / 6px 0 stretch; background: transparent; }
.mk-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; } .mk-empty { padding: 50px 20px; text-align: center; font: 600 18px var(--font-ui, Sarabun), sans-serif; color: #7a5c3e; } .mk-empty.big { font-size: 24px; color: #7a1515; padding-top: 140px; }
.mk-card { display: flex; flex-direction: column; gap: 8px; padding: 10px; background: #fffaf0; border: 2px solid #cfc29a; border-radius: 6px; }
.mk-r1 { display: flex; gap: 10px; align-items: center; } .mk-ib { position: relative; flex: none; width: 52px; height: 52px; display: flex; align-items: center; justify-content: center; background: #ecdcb2; border: 2px solid #b08a4a; border-radius: 3px; box-shadow: inset 0 0 0 1px #fff4d6; } .mk-ib.big { width: 66px; height: 66px; border-width: 3px; border-radius: 4px; } .mk-ib.sm { width: 36px; height: 36px; }
.mk-nm { min-width: 0; flex: 1; } .mk-nm b { display: block; font-size: 16px; line-height: 20px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } .mk-nm b.lg { font-size: 20px; line-height: 26px; white-space: normal; } .mk-nm span { display: block; font-size: 12.5px; line-height: 16px; color: #7a5c3e; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } .mk-nm span.d { font-size: 14px; line-height: 19px; color: #5a4028; white-space: normal; }
.mk-st { min-height: 38px; font-size: 13.5px; line-height: 19px; color: #5a4028; }
.mk-pb { display: flex; align-items: center; justify-content: space-between; padding: 6px 10px; background: #f3e3b4; border: 2px dashed #b08a4a; border-radius: 4px; } .mk-pb small { display: block; font-size: 12px; line-height: 15px; color: #7a5c3e; font-weight: 600; } .mk-pb .r { text-align: right; } .mk-pb b { font-size: 14px; line-height: 19px; } .mk-pb .mk-pr { display: flex; align-items: center; gap: 4px; font-size: 19px; line-height: 23px; } .mk-pr img { width: 24px; height: auto; image-rendering: pixelated; }
.mk-ft { display: flex; align-items: center; justify-content: space-between; gap: 8px; } .mk-ft span { font-size: 13px; color: #7a5c3e; font-weight: 600; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } .mk-ft .pill { flex: none; padding: 0 18px; }
.mk-bag { flex: none; width: 234px; display: flex; flex-direction: column; background: #fbf4e0; border: 2px solid #b08a4a; border-radius: 4px; overflow: hidden; } .mk-bq { flex: none; padding: 10px 10px 6px; display: flex; flex-direction: column; gap: 8px; } .mk-chp { display: flex; gap: 6px; } .mk-clsrow { flex: none; flex-wrap: wrap; margin: 6px 0 2px; } .mk-lvrow { flex: none; display: flex; align-items: center; gap: 6px; margin: 6px 0 2px; font: 600 13px Sarabun, sans-serif; color: #5a3e22; } .mk-lvrow input { width: 76px; height: 32px; padding: 0 8px; border: 2px solid #b08a4a; border-radius: 16px; background: #fffaf0; font: 600 14px Sarabun, sans-serif; color: #3b1d10; }
.mk-bg4 { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px; } .mk-bg5 { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 8px; }
.mk-tile { position: relative; aspect-ratio: 1; padding: 0; background: #ecdcb2; border: 2px solid #b08a4a; border-radius: 3px; box-shadow: inset 0 0 0 1px #fff4d6; display: flex; align-items: center; justify-content: center; } .mk-tile.sel { border-width: 3px; box-shadow: 0 0 0 2px #e8c36a; } .mk-tile.lk { background: #d7cbb0; opacity: .6; }
.mk-tile .q { position: absolute; right: 2px; bottom: 0; font-size: 11px; font-weight: 700; color: #3b2314; line-height: 14px; } .mk-tile.big .q { right: 4px; bottom: 1px; font-size: 12px; line-height: 15px; } .mk-tile .lkb { position: absolute; left: 3px; top: 3px; width: 18px; height: 18px; border-radius: 50%; background: #6e1111; border: 1px solid #e8c36a; display: flex; align-items: center; justify-content: center; }
.mk-bn { flex: none; padding: 8px 12px; border-top: 2px dashed #cdb27a; background: #f4e7c8; font-size: 13px; line-height: 18px; color: #7a5c3e; font-weight: 600; }
.mk-sbag { flex: none; width: 460px; display: flex; flex-direction: column; background: #fbf4e0; border: 2px solid #b08a4a; border-radius: 4px; overflow: hidden; } .mk-sright { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 12px; }
.mk-sf { flex: 1; min-height: 0; overflow-y: auto; padding: 14px; } .mk-form { display: flex; flex-direction: column; gap: 10px; }
#mk-ov .mk-sf .mk-form { display: grid; grid-template-columns: 1.1fr 1fr; gap: 12px 16px; align-items: start; } #mk-ov .mk-sf .mk-form > .mk-sel { grid-column: 1; } #mk-ov .mk-sf .mk-form > .mk-box:nth-of-type(1), #mk-ov .mk-sf .mk-form > .mk-box:nth-of-type(2) { grid-column: 1; } #mk-ov .mk-sf .mk-form > .mk-box.nb { grid-column: 2; grid-row: 1; } #mk-ov .mk-sf .mk-form > .mk-sum { grid-column: 2; grid-row: 2 / span 2; } #mk-ov .mk-sf .mk-form > .mk-err, #mk-ov .mk-sf .mk-form > .mk-acts { grid-column: 2; }
.mk-sel { display: flex; align-items: center; gap: 14px; padding: 10px; background: #fffaf0; border: 1px solid #cfc29a; border-radius: 4px; }
.mk-box { padding: 10px 12px; background: #fffaf0; border: 1px solid #cfc29a; border-radius: 4px; } .mk-box.nb { font-size: 14px; line-height: 21px; font-weight: 600; color: #5a4028; } .mk-box .mt { display: block; color: #7a5c3e; margin-bottom: 2px; }
.mk-bh { display: flex; justify-content: space-between; font-size: 14px; font-weight: 700; color: #7a5c3e; margin-bottom: 8px; }
.mk-ctl { display: flex; align-items: center; gap: 8px; } .mk-v { flex: 1; min-width: 0; height: 40px; display: flex; align-items: center; justify-content: center; gap: 6px; background: #f7ecd2; border: 2px solid #c9a96a; border-radius: 20px; font-weight: 700; font-size: 20px; } .mk-v input { -webkit-user-select: text; user-select: text; touch-action: manipulation; width: 100%; min-width: 0; border: 0; background: transparent; font: 700 20px 'Sarabun', sans-serif; color: #3b2314; outline: none; text-align: center; } .mk-v img { width: 26px; height: auto; image-rendering: pixelated; }
.mk-sh { display: flex; gap: 6px; margin-top: 8px; flex-wrap: wrap; }
.ln { display: flex; justify-content: space-between; gap: 8px; } .mk-sum { padding: 12px 14px; background: #efe0bd; border: 2px solid #c9a96a; border-radius: 4px; display: flex; flex-direction: column; gap: 7px; font-size: 15px; font-weight: 600; } .mk-sum hr { height: 0; border: 0; border-top: 2px dashed #cdb27a; margin: 2px 0; width: 100%; } .mk-sum small { font-size: 14px; color: #7a5c3e; } .mk-sum .red { color: #a01818; } .mk-sum .grn { color: #1d6b35; } .mk-sum .net { display: flex; align-items: center; gap: 8px; font-weight: 700; font-size: 28px; line-height: 32px; } .mk-sum .net img { width: 36px; height: auto; image-rendering: pixelated; } .mk-sum .net span { font-size: 15px; color: #7a5c3e; font-weight: 600; } .mk-sum .fine { font-size: 13px; line-height: 18px; color: #7a5c3e; }
.mk-err { min-height: 20px; font-size: 14px; font-weight: 600; color: #a01818; text-align: right; } .mk-acts { display: flex; gap: 12px; } .mk-acts .pill { flex: 1; }
.mk-strip { display: flex; gap: 8px; padding: 8px; } .mk-note { padding: 10px; font-size: 13px; color: #7a5c3e; font-weight: 600; }
.mk-mine { display: flex; align-items: center; gap: 8px; padding: 6px 8px; background: #fffaf0; border: 1px solid #cfc29a; border-radius: 4px; } .mk-mine.strip { flex: 1; min-width: 0; height: 52px; } .mk-mine .mk-nm b { font-size: 14px; line-height: 18px; } .mk-mine .mk-nm span { font-size: 12.5px; }
.mk-minegrid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; } .mk-minegrid .mk-mine { padding: 10px; } .mk-mails { display: flex; flex-direction: column; gap: 8px; }
.mk-mail { display: flex; align-items: center; gap: 10px; padding: 8px 12px; background: #fffaf0; border: 1px solid #cfc29a; border-radius: 4px; } .mk-mm { display: flex; align-items: center; gap: 4px; font-size: 18px; color: #7a1515; } .mk-mm img { width: 22px; }
#mk-md { position: fixed; inset: 0; z-index: 1900; display: flex; align-items: center; justify-content: center; background: rgba(8,4,2,.6); font-family: 'Sarabun', var(--font, sans-serif); }
.mk-dlg { position: relative; width: min(560px, calc(100vw - 16px)); max-height: calc(100dvh - 16px); display: flex; flex-direction: column; background: #f7ecd2; border: 4px solid #d4a24a; box-shadow: inset 0 0 0 4px #8f1d1d, 0 0 0 4px #6e1111; color: #3b2314; }
.mk-dh { position: relative; flex: none; height: 64px; display: flex; align-items: center; padding: 0 76px 0 20px; background: #7a1515; border-bottom: 3px solid #d4a24a; font: 600 26px var(--font-ui, Sarabun), sans-serif; color: #f7e3a8; } .mk-dh button { position: absolute; right: 6px; top: 4px; width: 56px; height: 56px; padding: 0; background: transparent; border: 0; } .mk-dh img { width: 100%; height: 100%; image-rendering: pixelated; display: block; }
.mk-db { overflow-y: auto; padding: 18px 20px 20px; display: flex; flex-direction: column; gap: 12px; } .mk-db.hist { gap: 6px; } .mk-h { display: grid; grid-template-columns: 44px 1fr auto; gap: 2px 10px; padding: 6px 10px; background: #fffaf0; border: 1px solid #cfc29a; border-radius: 4px; font-size: 14px; } .mk-h small { grid-column: 2 / 4; color: #7a5c3e; } .mk-h .buy { color: #a01818; font-weight: 700; } .mk-h .sell { color: #1d6b35; font-weight: 700; }
.mk-mbar { display: none; }
@media (max-width: 760px) {
  #mk-ov { align-items: stretch; background: #6e1111; }
  .mk-scale { width: 100vw !important; height: 100dvh !important; transform: none !important; }
  .mk-frame { left: 12px; top: 12px; right: 12px; bottom: 12px; }
  .mk-hd { height: 64px; padding: 0 64px 0 12px; flex-wrap: wrap; } .mk-ttl b { font-size: 22px; line-height: 26px; } .mk-ttl span, .mk-ttl svg, #mk-ov .mk-cur .pill { display: none; } .mk-cur { gap: 6px; margin: 0; } .mk-pillc { height: 34px; padding: 0 8px; font-size: 14px; gap: 4px; } .mk-pillc img, .mk-pillc.g img { width: 22px; }
  .mk-x { right: 4px; top: 4px; width: 52px; height: 52px; } .mk-aw { display: none; }
  .mk-tabs { overflow-x: auto; gap: 8px; padding: 12px 10px 8px; scrollbar-width: none; } .mk-tabs::-webkit-scrollbar { display: none; } #mk-ov .pill.tab { flex: none; min-width: 0; height: 40px; padding: 0 14px; }
  .mk-body { flex-direction: column; gap: 8px; padding: 8px; overflow: hidden; } .mk-left { width: auto; flex-direction: column; gap: 6px; } .mk-left .mk-pnl:first-child { border: 0; background: transparent; } .mk-left .mk-pnl:first-child .mk-ph { display: none; } .mk-cats { flex-direction: row; overflow-x: auto; padding: 0; scrollbar-width: none; } .mk-cats .pill { width: auto; flex: none; height: 38px; } .mk-cats .dm { display: none; }
  .mk-filters { display: none; } .mk-filters.open { display: flex; flex: none; max-height: 42dvh; overflow-y: auto; } .mk-filters .mk-flt { flex-direction: row; flex-wrap: wrap; gap: 10px 18px; overflow: visible; } .mk-filters .mk-flt > div { flex: 1 1 140px; } .mk-rar { width: 30px; height: 30px; } .mk-el { width: 28px; height: 28px; } .mk-fbtn { display: inline-flex !important; height: 42px !important; border-radius: 21px !important; padding: 0 14px !important; }
  .mk-srow { flex-wrap: wrap; gap: 6px; } .mk-in { height: 44px; min-width: 0; } #mk-ov .mk-srow .pill { padding: 0 12px; font-size: 14px; } .mk-sort { width: 100%; order: 3; height: 40px; } #mk-ov .mk-srow .pill { height: 44px; border-radius: 22px; }
  .mk-rh .n { display: none; } .mk-grid { grid-template-columns: 1fr; } .mk-bag { display: none; }
  .mk-mid { min-height: 0; } .mk-rf { flex-wrap: wrap; height: auto; padding: 6px 10px; gap: 4px; }
  .mk-sbag { width: auto; flex: 1; min-height: 0; } .mk-sright { display: none; } .mk-bg5 { grid-template-columns: repeat(4, minmax(0, 1fr)); }
  .mk-minegrid { grid-template-columns: 1fr; }
  .mk-mbar { display: flex; flex: none; gap: 10px; padding: 8px 10px; background: #efe0bd; border-top: 3px solid #d4a24a; } .mk-mbar .pill { height: 48px; border-radius: 24px; } .mk-mbar .pill:first-child { flex: 1; }
  .mk-dlg { width: 100vw; max-height: 100dvh; height: 100dvh; border-width: 0; } .mk-acts .pill.big { padding: 0 12px; height: 50px; }
}

#mk-ov.mm-ov{--cream:#f9eed1;--cream2:#f6ead0;--card:#fff8e6;--ink:#3a1d12;--ink2:#7a5a40;--tan:#c9a96a;--tan2:#b8935a;--rd:#7d1812;--rd2:#a5271f;--gold:#e8b84a;--gold2:#ffd97a;--goldd:#a67a22;--jade:#2f9a52;--jade2:#46c06c;color-scheme:light;
 --fh:var(--font-ui,Sarabun),"Noto Sans Thai",Tahoma,sans-serif;--fb:var(--font-ui,Sarabun),"Noto Sans Thai",Tahoma,sans-serif;   /* ฟอนต์เดียวกับกระเป๋า (ผู้ใช้สั่ง 2026-10-30 · เดิมหัวข้อ/ปุ่ม/ชื่อ/ราคาใช้ Pridi) */
 position:fixed;inset:0;z-index:1860;display:grid;place-items:center;align-items:center;padding:8px max(8px,env(safe-area-inset-left,0px));background:transparent;color:var(--ink);font:15px/1.45 var(--fb);-webkit-font-smoothing:antialiased;letter-spacing:.01em;text-align:left}
#mk-ov.mm-ov[hidden]{display:none}
#mk-ov.mm-ov *{box-sizing:border-box}
#mk-ov.mm-ov button{margin:0;width:auto;max-width:none;height:auto;text-shadow:none;letter-spacing:normal;text-transform:none;-webkit-text-stroke:0;-webkit-tap-highlight-color:transparent;font-family:var(--fb);font-weight:inherit;line-height:inherit}
#mk-ov.mm-ov select{font-family:var(--fb)}
#mk-ov.mm-ov button{font:inherit;color:inherit}
#mk-ov.mm-ov .mm-stage{max-width:900px;margin:0 auto;position:relative}
#mk-ov.mm-ov .mm-modal{--bw:72px;position:relative;border:var(--bw) solid transparent;filter:drop-shadow(0 10px 22px #0005);display:flex;flex-direction:column;height:min(640px,calc(100dvh - 84px));min-height:0}
#mk-ov.mm-ov .mm-modal::after{content:"";position:absolute;inset:calc(-1*var(--bw));border:var(--bw) solid transparent;border-image:url(/ui/questbook2/frame.webp) 144 / var(--bw) round;pointer-events:none;z-index:5}
#mk-ov.mm-ov .mm-in{position:relative;margin:calc(var(--bw)*-.5);border-radius:6px;background:var(--cream);overflow:hidden;flex:1;min-height:0;display:flex;flex-direction:column}
#mk-ov.mm-ov .mm-hd{position:relative;flex:none;display:flex;align-items:center;gap:10px;padding:8px calc(var(--bw)*.62) 8px calc(var(--bw)*.62);min-height:56px;background:linear-gradient(180deg,#9a1c15,#7a130e);border-bottom:2px solid #5a0c08;box-shadow:inset 0 -2px 0 #c0392b55}
#mk-ov.mm-ov .mm-ttl{font:700 26px/1 var(--font-ui, Sarabun), sans-serif;color:#fff3d0;text-shadow:0 2px 0 #4a0d09;white-space:nowrap}
#mk-ov.mm-ov .mm-cur{margin-left:auto;display:flex;gap:8px;margin-right:46px}
#mk-ov.mm-ov .mm-pill{display:inline-flex;align-items:center;gap:7px;padding:3px 16px 3px 10px;min-height:32px;border-radius:999px;background:#7a130e;border:2px solid #d8a14a;font:700 16px var(--font-ui, Sarabun), sans-serif;color:#fff3d0;font-variant-numeric:tabular-nums;box-shadow:inset 0 2px 4px #0006}
#mk-ov.mm-ov .mm-pill svg,#mk-ov.mm-ov .mm-pill .mm-ic{width:24px;height:24px;object-fit:contain;flex:none}
#mk-ov.mm-ov .mm-x{z-index:6;position:absolute;right:calc(var(--bw)*.1);top:calc(var(--bw)*.08);width:40px;height:40px;border:0;padding:0;background:url(/ui/questbook2/close.webp) center/contain no-repeat;cursor:pointer;image-rendering:pixelated;filter:drop-shadow(0 3px 4px #0009);transition:transform .15s,filter .15s}
#mk-ov.mm-ov .mm-x:hover{transform:scale(1.08) rotate(6deg);filter:brightness(1.15) drop-shadow(0 3px 4px #0009)}
@keyframes mmPulse{50%{transform:scale(1.25)}}
@keyframes mmGlow{50%{box-shadow:0 0 10px #ffd97a}}
#mk-ov.mm-ov .mm-btn{cursor:pointer;white-space:nowrap;border-radius:9px;padding:0 18px;min-height:36px;font:700 14.5px var(--font-ui, Sarabun), sans-serif;border:2px solid var(--goldd);display:inline-flex;align-items:center;justify-content:center;gap:6px;transition:.15s;background:linear-gradient(#fff6dc,#f0d48a);color:#6b2a14;box-shadow:0 2px 0 #a67a22aa}
#mk-ov.mm-ov .mm-btn:hover{filter:brightness(1.06)}
#mk-ov.mm-ov .mm-btn:active{transform:translateY(2px);box-shadow:none}
#mk-ov.mm-ov .mm-btn.mm-pri{margin-left:auto;min-width:170px;min-height:40px;font-size:16px;border-color:var(--gold2);background:linear-gradient(#d23a2f,#8a1912);color:#fff3d0;box-shadow:0 3px 0 #3a0d09,0 0 14px #e8b84a55}
#mk-ov.mm-ov .mm-btn[disabled]{cursor:not-allowed;filter:none;background:#e4d7b8;border-color:#cbb98c;color:#9a8a6a;box-shadow:none;transform:none}
#mk-ov.mm-ov .mm-btn svg{width:16px;height:16px}
#mk-ov.mm-ov button,#mk-ov.mm-ov input,#mk-ov.mm-ov select{font-family:var(--fb)}
#mk-ov.mm-ov .mm-stage{max-width:1040px}
#mk-ov.mm-ov .mm-modal{height:min(680px,calc(100dvh - 84px))}
#mk-ov.mm-ov .mm-ttl,#mk-ov.mm-ov .mm-btn,#mk-ov.mm-ov .mm-tb,#mk-ov.mm-ov .mm-pill,#mk-ov.mm-ov .mm-ph,#mk-ov.mm-ov .mm-nm,#mk-ov.mm-ov .mm-pc,#mk-ov.mm-ov .mm-sh{font-family:var(--fh)}
#mk-ov.mm-ov .mm-hd{padding-bottom:16px;background:linear-gradient(180deg,#9a1c15,#7a130e)}
#mk-ov.mm-ov .mm-hd::after{content:"";position:absolute;left:0;right:0;top:100%;height:14px;z-index:2;background:radial-gradient(circle at 50% 0,#a5271f 0 9px,transparent 9.5px) 0 0/28px 14px repeat-x,#0000}
#mk-ov.mm-ov .mm-ttl{display:flex;align-items:center;gap:10px;font-size:25px;line-height:1.2}
#mk-ov.mm-ov .mm-ttl small{display:block;font:500 12px var(--fb);color:#ffd97a;margin-top:2px}
#mk-ov.mm-ov .mm-ttl svg{width:38px;height:38px;flex:none}
#mk-ov.mm-ov .mm-cur{margin-right:46px}
#mk-ov.mm-ov .mm-hist{border:2px solid #d8a14a;border-radius:999px;background:linear-gradient(#fff6dc,#f0d995);color:#6b2a14;font:700 13.5px var(--fh);padding:3px 14px;min-height:32px;cursor:pointer}
#mk-ov.mm-ov .mm-tbs{flex:none;display:flex;gap:8px;padding:20px 16px 8px;background:#efe0b8;border-bottom:2px solid var(--tan2);overflow-x:auto;scrollbar-width:none}
#mk-ov.mm-ov .mm-tb{position:relative;cursor:pointer;flex:none;border:1.5px solid var(--goldd);background:linear-gradient(#c0332a,#8a1912);color:#ffe9a8;border-radius:12px;padding:3px 18px;min-height:38px;font-size:15px;font-weight:700;box-shadow:0 2px 0 #3a0d09;line-height:1.5}
#mk-ov.mm-ov .mm-tb.mm-on{background:linear-gradient(#fff6dc,#f0d995);color:#6b2a14;border-color:#a67a22}
#mk-ov.mm-ov .mm-tb i{position:absolute;right:-4px;top:-5px;min-width:18px;height:18px;border-radius:9px;background:#ff3b2a;border:2px solid #fff3d0;color:#fff;font:700 11px/14px var(--fh);text-align:center;font-style:normal}
#mk-ov.mm-ov .mm-main{flex:1;min-height:0;display:grid;grid-template-columns:186px minmax(0,1fr) 236px;background:linear-gradient(#f9eed1d0,#f9eed1d0),var(--cream) url(/ui/questbook2/paper.webp) 0 0/360px 360px;overflow:hidden}
#mk-ov.mm-ov .mm-col{min-width:0;min-height:0;display:flex;flex-direction:column;padding:10px;gap:10px;overflow-y:auto;scrollbar-width:thin;scrollbar-color:#b08a55 #e6d2a2}
#mk-ov.mm-ov .mm-box{border:2px solid #d3b97f;border-radius:12px;background:#fff8e6;overflow:hidden}
#mk-ov.mm-ov .mm-ph{background:linear-gradient(#9a1c15,#7a130e);color:#ffe9a8;font-size:14px;font-weight:700;line-height:1.4;padding:5px 12px;display:flex;justify-content:space-between;align-items:center;gap:8px}
#mk-ov.mm-ov .mm-ph small{font:500 11.5px var(--fb);color:#f3dcc0}
#mk-ov.mm-ov .mm-cats{display:flex;flex-direction:column;gap:5px;padding:8px}
#mk-ov.mm-ov .mm-cat{cursor:pointer;display:flex;align-items:center;gap:6px;border:1.5px solid var(--goldd);border-radius:999px;background:linear-gradient(#fff6dc,#f0d995);color:#6b2a14;padding:2px 12px;min-height:34px;font:700 14px var(--fh);box-shadow:0 2px 0 #a67a2299;text-align:left}
#mk-ov.mm-ov .mm-cat::before{content:"";width:7px;height:7px;background:currentColor;transform:rotate(45deg);flex:none}
#mk-ov.mm-ov .mm-cat.mm-on{background:linear-gradient(#c0332a,#8a1912);color:#fff;border-color:#ffd97a;box-shadow:0 2px 0 #3a0d09}
#mk-ov.mm-ov .mm-flt{padding:8px 10px 10px;font-size:12.5px;color:var(--ink2)}
#mk-ov.mm-ov .mm-fbtn{display:none}
#mk-ov.mm-ov .mm-fbtn.mm-on{background:linear-gradient(#c0332a,#8a1912);color:#fff;border-color:#ffd97a}
#mk-ov.mm-ov .mm-fpanel{flex:none;overflow:visible}
#mk-ov.mm-ov .mm-fpanel .mm-flt{display:block!important}
#mk-ov.mm-ov .mm-fpanel .mm-fx{display:inline-block!important;width:calc(50% - 14px);vertical-align:top;margin:8px 8px 0 0}
#mk-ov.mm-ov .mm-fpanel .mm-lv{display:flex!important;padding:0 10px 8px}
#mk-ov.mm-ov .mm-fact{display:flex;gap:8px;justify-content:flex-end;padding:0 10px 10px}
#mk-ov.mm-ov .mm-sw{display:flex;gap:6px;flex-wrap:wrap;margin-top:5px}
#mk-ov.mm-ov .mm-sw button{width:26px;height:26px;border-radius:7px;border:2px solid var(--c);background:color-mix(in srgb,var(--c) 22%,#fff);cursor:pointer;padding:0}
#mk-ov.mm-ov .mm-sw button.mm-on{box-shadow:0 0 0 2px #a5271f;background:var(--c)}
#mk-ov.mm-ov .mm-bar{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
#mk-ov.mm-ov .mm-inp{flex:1 1 160px;min-width:0;min-height:40px;border:2px solid #b8935a;border-radius:999px;background:#fffdf3;padding:0 16px;font:500 15px var(--fb);color:var(--ink);box-shadow:inset 0 2px 3px #a67a2222}
#mk-ov.mm-ov .mm-inp:focus{outline:0;border-color:#a5271f;box-shadow:0 0 0 3px #a5271f26}
#mk-ov.mm-ov select.mm-inp{flex:0 1 170px;padding:0 12px}
#mk-ov.mm-ov .mm-lv{display:flex;align-items:center;gap:6px;font-size:13px;color:var(--ink2);flex-wrap:wrap}
#mk-ov.mm-ov .mm-lv .mm-inp{flex:0 0 78px;min-height:34px;padding:0 10px;text-align:center;font-size:14px}
#mk-ov.mm-ov .mm-btn.mm-pri{margin:0;min-width:0;min-height:40px;font-size:15px}
#mk-ov.mm-ov .mm-btn.mm-sm{min-height:32px;padding:0 12px;font-size:13.5px}
#mk-ov.mm-ov .mm-res{flex:1;min-height:0;display:flex;flex-direction:column}
#mk-ov.mm-ov .mm-rl{flex:1;min-height:0;overflow-y:auto;scrollbar-width:thin;scrollbar-color:#b08a55 #e6d2a2}
#mk-ov.mm-ov .mm-it{display:grid;grid-template-columns:48px minmax(0,1fr) auto auto;gap:2px 12px;align-items:center;padding:8px 12px;border-bottom:1px solid #e6d2a2}
#mk-ov.mm-ov .mm-it:last-child{border:0}
#mk-ov.mm-ov .mm-it .mm-ic{grid-row:1/3;position:relative;width:44px;height:44px;border:2px solid var(--c,#d3b97f);border-radius:8px;overflow:hidden;background:#efe0b8}
#mk-ov.mm-ov .mm-it .mm-ic img{position:absolute;left:0;top:0;width:135%;height:135%;image-rendering:pixelated}
#mk-ov.mm-ov .mm-it .mm-ic b{position:absolute;right:2px;bottom:0;font:800 13px/1.1 var(--fh);color:#fff;-webkit-text-stroke:3px #3a0d09;paint-order:stroke;text-shadow:0 1px 0 #3a0d09}
#mk-ov.mm-ov .mm-nm{font-size:15px;font-weight:700;line-height:1.4;display:flex;gap:6px;align-items:center;min-width:0}
#mk-ov.mm-ov .mm-nm span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#mk-ov.mm-ov .mm-rt{flex:none;font:700 10.5px/16px var(--fh);padding:0 7px;border-radius:99px;color:#fff;background:var(--c)}
#mk-ov.mm-ov .mm-it small{grid-column:2;font-size:12.5px;color:var(--ink2);line-height:1.4}
#mk-ov.mm-ov .mm-pc{grid-column:3;grid-row:1/3;text-align:right;font-size:16px;font-weight:700;color:var(--rd);display:flex;align-items:center;gap:5px;justify-content:flex-end;white-space:nowrap}
#mk-ov.mm-ov .mm-pc img{width:20px;height:20px;object-fit:contain}
#mk-ov.mm-ov .mm-pc small{display:block;font:500 11px var(--fb);color:var(--ink2)}
#mk-ov.mm-ov .mm-it .mm-btn{grid-column:4;grid-row:1/3}
#mk-ov.mm-ov .mm-it .mm-own{grid-column:4;grid-row:1/3;align-self:center;padding:4px 10px;border-radius:6px;background:rgba(120,90,40,.15);color:#7a5a1e;font-size:12.5px;font-weight:700;white-space:nowrap}
#mk-ov.mm-ov .mm-foot{flex:none;display:flex;justify-content:space-between;align-items:center;padding:6px 12px;border-top:2px solid #d3b97f;background:#f3e4bb;font-size:12.5px;color:var(--ink2)}
#mk-ov.mm-ov .mm-pgn{display:flex;gap:5px}
#mk-ov.mm-ov .mm-pgn b{min-width:28px;text-align:center;font:700 13px var(--fh);border:1.5px solid var(--goldd);border-radius:99px;background:#fff6dc;line-height:24px;padding:0 6px}
#mk-ov.mm-ov .mm-pgn b.mm-on{background:#a5271f;color:#fff;border-color:#ffd97a}
#mk-ov.mm-ov .mm-emp{padding:40px 12px;text-align:center;color:var(--ink2);font:700 15px var(--fh)}
#mk-ov.mm-ov .mm-inv{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:5px;padding:8px}
#mk-ov.mm-ov .mm-inv button{padding:0;border:0;background:none;cursor:pointer;border-radius:6px;line-height:0}
#mk-ov.mm-ov .mm-inv img{width:100%;aspect-ratio:1;object-fit:cover;border-radius:5px;border:2px solid transparent;image-rendering:pixelated}
#mk-ov.mm-ov .mm-inv button.mm-on img{border-color:#a5271f;box-shadow:0 0 0 2px #a5271f55}
#mk-ov.mm-ov .mm-inv button:hover img{border-color:var(--gold)}
#mk-ov.mm-ov .mm-invbox{flex:1;min-height:0;display:flex;flex-direction:column}
#mk-ov.mm-ov .mm-invbox .mm-inv{flex:1;overflow-y:auto;align-content:start;scrollbar-width:thin}
#mk-ov.mm-ov .mm-fee{padding:7px 10px;font-size:11.5px;line-height:1.5;color:var(--ink2);border-top:1px dashed #cdb27a;background:#f3e4bb}
#mk-ov.mm-ov .mm-sell{padding:12px 14px;display:flex;flex-direction:column;gap:10px}
#mk-ov.mm-ov .mm-sell .mm-row{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
#mk-ov.mm-ov .mm-sell label{font:700 13.5px var(--fh);min-width:64px;color:var(--rd)}
#mk-ov.mm-ov .mm-sell .mm-big{width:64px;height:64px;border-radius:10px;border:2px solid #d3b97f;image-rendering:pixelated;object-fit:cover}
#mk-ov.mm-ov .mm-cal{border:1.5px dashed var(--tan2);border-radius:10px;background:#fbf3dc99;padding:8px 12px;font-size:13.5px;line-height:1.7}
#mk-ov.mm-ov .mm-cal div{display:flex;justify-content:space-between}
#mk-ov.mm-ov .mm-cal b{font:700 15px var(--fh)}
#mk-ov.mm-ov .mm-cal .mm-g{color:#217a3e}
#mk-ov.mm-ov .mm-hint{font-size:12.5px;color:var(--ink2)}
#mk-ov.mm-ov .mm-dmn{display:none}
#mk-ov.mm-ov .mm-main.mm-nb{grid-template-columns:minmax(0,1fr) 300px}
@media(max-width:700px) and (min-height:521px){
#mk-ov.mm-ov .mm-modal{--bw:48px;height:calc(100dvh - 76px)}
#mk-ov.mm-ov .mm-hd{padding:6px calc(var(--bw)*.5) 14px;min-height:48px;flex-wrap:wrap}
#mk-ov.mm-ov .mm-ttl{font-size:18px}
#mk-ov.mm-ov .mm-ttl svg{width:28px;height:28px}
#mk-ov.mm-ov .mm-ttl small{display:none}
#mk-ov.mm-ov .mm-cur{margin-right:34px;gap:4px}
#mk-ov.mm-ov .mm-pill{min-height:22px;font-size:11.5px;padding:0 6px 0 4px;gap:3px}
#mk-ov.mm-ov .mm-pill .mm-ic{width:15px;height:15px}
#mk-ov.mm-ov .mm-hist{display:none}
#mk-ov.mm-ov .mm-tbs{padding:16px 10px 6px;gap:6px}
#mk-ov.mm-ov .mm-tb{font-size:13.5px;padding:2px 12px;min-height:34px}
#mk-ov.mm-ov .mm-main{grid-template-columns:minmax(0,1fr);grid-template-rows:auto minmax(0,1fr)}
#mk-ov.mm-ov .mm-main>.mm-col:first-child{padding:6px 10px 0;overflow:visible}
#mk-ov.mm-ov .mm-cats{flex-direction:row;overflow-x:auto;padding:6px;scrollbar-width:none}
#mk-ov.mm-ov .mm-cat{flex:none;min-height:30px;font-size:13px;padding:1px 12px}
#mk-ov.mm-ov .mm-cat::before{display:none}
#mk-ov.mm-ov .mm-flt,#mk-ov.mm-ov .mm-main>.mm-col:first-child .mm-box+.mm-box{display:none}
#mk-ov.mm-ov .mm-main>.mm-col:nth-child(2){padding:8px 10px}
#mk-ov.mm-ov .mm-main>.mm-col:nth-child(3){position:absolute;left:0;right:0;bottom:0;max-height:62%;z-index:4;background:#f6ead0;border-top:2px solid var(--tan2);border-radius:16px 16px 0 0;box-shadow:0 -8px 18px #0005;transform:translateY(105%);transition:transform .3s;padding:8px 10px 12px}
#mk-ov.mm-ov .mm-main>.mm-col:nth-child(3).mm-open{transform:none}
#mk-ov.mm-ov .mm-main.mm-nb{grid-template-columns:minmax(0,1fr)}
#mk-ov.mm-ov .mm-main{position:relative}
#mk-ov.mm-ov .mm-lv{display:none}
#mk-ov.mm-ov .mm-it{grid-template-columns:44px minmax(0,1fr) auto;padding:8px 10px}
#mk-ov.mm-ov .mm-it .mm-btn{grid-column:2/4;grid-row:3;margin-top:4px;width:100%} #mk-ov.mm-ov .mm-it .mm-own{grid-column:2/4;grid-row:3;margin-top:4px;text-align:center}
#mk-ov.mm-ov .mm-pc{grid-row:1/3}
#mk-ov.mm-ov .mm-it .mm-ic{width:40px;height:40px}
#mk-ov.mm-ov .mm-res .mm-ph small{display:none}
#mk-ov.mm-ov .mm-invbtn{display:inline-flex!important}
#mk-ov.mm-ov .mm-fbtn{display:inline-flex}
#mk-ov.mm-ov .mm-fm{grid-template-columns:1fr!important}
}
#mk-ov.mm-ov .mm-invbtn{display:none;position:absolute;right:10px;bottom:10px;z-index:3;align-items:center;gap:6px;min-height:42px;padding:0 16px;border-radius:999px;border:2px solid #ffd97a;background:linear-gradient(#d23a2f,#8a1912);color:#fff3d0;font:700 14px var(--fh);box-shadow:0 3px 0 #3a0d09,0 4px 10px #0006;cursor:pointer}
@media(max-height:520px){
#mk-ov.mm-ov .mm-modal{--bw:36px;height:calc(100dvh - 48px)}
#mk-ov.mm-ov .mm-hd{padding:3px calc(var(--bw)*.7) 12px;min-height:32px}
#mk-ov.mm-ov .mm-ttl{font-size:15px}
#mk-ov.mm-ov .mm-ttl svg{width:24px;height:24px}
#mk-ov.mm-ov .mm-ttl small{display:none}
#mk-ov.mm-ov .mm-x{width:26px;height:26px}
#mk-ov.mm-ov .mm-pill{min-height:20px;font-size:11.5px;padding:0 6px 0 4px}
#mk-ov.mm-ov .mm-hist{min-height:24px;font-size:11.5px;padding:0 10px}
#mk-ov.mm-ov .mm-cur{margin-right:30px;gap:4px}
#mk-ov.mm-ov .mm-tbs{padding:12px 10px 4px;gap:6px}
#mk-ov.mm-ov .mm-tb{min-height:28px;font-size:12.5px;padding:0 12px}
#mk-ov.mm-ov .mm-main{grid-template-columns:130px minmax(0,1fr) 150px}
#mk-ov.mm-ov .mm-main.mm-nb{grid-template-columns:minmax(0,1fr) 190px}
#mk-ov.mm-ov .mm-col{padding:5px;gap:5px}
#mk-ov.mm-ov .mm-cats{padding:4px;gap:3px}
#mk-ov.mm-ov .mm-cat{min-height:26px;font-size:12px;padding:0 8px}
#mk-ov.mm-ov .mm-cat::before{display:none}
#mk-ov.mm-ov .mm-flt,#mk-ov.mm-ov .mm-main>.mm-col:first-child .mm-box+.mm-box{display:none}
#mk-ov.mm-ov .mm-ph{font-size:12px;padding:3px 8px}
#mk-ov.mm-ov .mm-ph small{display:none}
#mk-ov.mm-ov .mm-bar{flex-wrap:nowrap;gap:5px}
#mk-ov.mm-ov .mm-fbtn{display:inline-flex;flex:none}
#mk-ov.mm-ov select.mm-inp{flex:0 0 120px}
#mk-ov.mm-ov .mm-inp{min-height:30px;font-size:13px}
#mk-ov.mm-ov .mm-ph small{display:none}
#mk-ov.mm-ov .mm-col{overflow-y:hidden}
#mk-ov.mm-ov .mm-col:nth-child(2){overflow:hidden}
#mk-ov.mm-ov .mm-lv{display:none}
#mk-ov.mm-ov .mm-btn.mm-pri{min-height:30px;font-size:13px}
#mk-ov.mm-ov .mm-btn.mm-sm{min-height:26px;font-size:12px;padding:0 8px}
#mk-ov.mm-ov .mm-it{grid-template-columns:34px minmax(0,1fr) auto auto;padding:4px 8px;gap:0 8px}
#mk-ov.mm-ov .mm-it .mm-ic{width:32px;height:32px}
#mk-ov.mm-ov .mm-it .mm-ic b{font-size:10px}
#mk-ov.mm-ov .mm-nm{font-size:13px}
#mk-ov.mm-ov .mm-it small{font-size:11px}
#mk-ov.mm-ov .mm-pc{font-size:13px}
#mk-ov.mm-ov .mm-rt{font-size:9px;line-height:14px}
#mk-ov.mm-ov .mm-foot{padding:3px 8px;font-size:11px}
#mk-ov.mm-ov .mm-pgn b{line-height:20px;font-size:11.5px}
#mk-ov.mm-ov .mm-inv{grid-template-columns:repeat(3,minmax(0,1fr));gap:3px;padding:4px}
#mk-ov.mm-ov .mm-fee{display:none}
#mk-ov.mm-ov .mm-emp{padding:20px 8px;font-size:13px}
#mk-ov.mm-ov .mm-sell{padding:6px 10px;gap:5px}
#mk-ov.mm-ov .mm-sell .mm-big{width:40px;height:40px}
#mk-ov.mm-ov .mm-cal{padding:4px 8px;font-size:11.5px;line-height:1.4}
#mk-ov.mm-ov .mm-cal b{font-size:13px}
#mk-ov.mm-ov .mm-sell label{font-size:12px;min-width:50px}
}
#mk-ov.mm-ov .mm-stage{width:min(1040px,100%);margin:0}
#mk-ov.mm-ov .mm-modal{height:min(680px,calc(100dvh - 40px))}
#mk-ov.mm-ov .mm-ph>span{display:flex;align-items:center;gap:6px}
#mk-ov.mm-ov .mm-it .mm-ic{display:grid;place-items:center}
#mk-ov.mm-ov .mm-it .mm-ic img{position:static;width:36px;height:36px}
#mk-ov.mm-ov .mm-it.mm-on{background:#fff3d0}
#mk-ov.mm-ov .mm-it .mm-cf{grid-column:2/5;grid-row:3;margin-top:4px;display:flex;align-items:center;gap:6px;flex-wrap:wrap;justify-content:flex-end}
#mk-ov.mm-ov .mm-qs{display:inline-flex;align-items:center;gap:4px}
#mk-ov.mm-ov .mm-qs button{min-width:28px;height:28px;border-radius:99px;border:1.5px solid var(--goldd);background:linear-gradient(#fff6dc,#f0d995);color:#6b2a14;font:700 14px/1 var(--fh);cursor:pointer;padding:0 8px}
#mk-ov.mm-ov .mm-qs button:disabled{opacity:.45;cursor:not-allowed}
#mk-ov.mm-ov .mm-qs b{min-width:30px;text-align:center;font:700 15px var(--fh)}
#mk-ov.mm-ov .mm-x2{width:26px;height:26px;border-radius:50%;border:1.5px solid #b8935a;background:#fff8e6;color:var(--ink2);font:700 15px/1 var(--fh);cursor:pointer;padding:0}
#mk-ov.mm-ov .mm-col>.mm-box:not(.mm-res):not(.mm-invbox){flex:none}   /* กล่องหมวด/ตัวกรอง/ลงขายไม่หด → คอลัมน์เลื่อนลงได้ (เดิมหดจนตัดเนื้อหา เลื่อนไม่ได้) */
#mk-ov.mm-ov .mm-main>.mm-col:first-child{overflow-y:auto}
#mk-ov.mm-ov .mm-fx{margin-top:8px}
#mk-ov.mm-ov .mm-fx select{display:block;width:100%;margin-top:4px;min-height:30px;border:2px solid #b8935a;border-radius:8px;background:#fffdf3;font:500 13px var(--fb);color:var(--ink);padding:0 6px}
#mk-ov.mm-ov .mm-sw button[style*="--c"]{background:var(--c)}
#mk-ov.mm-ov .mm-sw button:not(.mm-on){opacity:.55}
#mk-ov.mm-ov .mm-pgn b{cursor:pointer}
#mk-ov.mm-ov .mm-bq{padding:6px 8px 0}
#mk-ov.mm-ov .mm-bq .mm-inp{width:100%;min-height:32px;font-size:13px}
#mk-ov.mm-ov .mm-inv .mm-tile{position:relative;aspect-ratio:1;padding:0;border:2px solid var(--c,#d3b97f);border-radius:6px;background:#efe0b8;display:grid;place-items:center;cursor:pointer}
#mk-ov.mm-ov .mm-inv .mm-tile.mm-on{box-shadow:0 0 0 2px #a5271f;border-color:#a5271f}
#mk-ov.mm-ov .mm-inv .mm-tile:hover{border-color:var(--gold)}
#mk-ov.mm-ov .mm-tile.mm-lk{opacity:.55;cursor:not-allowed}
#mk-ov.mm-ov .mm-tile b{position:absolute;right:2px;bottom:0;font:800 11px/1.1 var(--fh);color:#fff;-webkit-text-stroke:3px #3a0d09;paint-order:stroke}
#mk-ov.mm-ov .mm-tile i{position:absolute;left:1px;top:0;font-size:10px;font-style:normal}
#mk-ov.mm-ov .mm-big{flex:none;width:64px;height:64px;border-radius:10px;border:2px solid var(--c,#d3b97f);background:#efe0b8;display:grid;place-items:center}
#mk-ov.mm-ov .mm-err{font:700 13px var(--fb);color:#b0281e}
#mk-ov.mm-ov .mm-sf{overflow-y:auto}
#mk-ov.mm-ov .mm-emp small{font:500 13px var(--fb)}
@media(max-width:700px) and (min-height:521px){#mk-ov.mm-ov .mm-modal{height:calc(100dvh - 24px)} #mk-ov.mm-ov .mm-it .mm-cf{grid-column:2/4;grid-row:3;justify-content:flex-start}}
@media(max-height:520px){#mk-ov.mm-ov{padding:4px} #mk-ov.mm-ov .mm-modal{height:calc(100dvh - 14px)} #mk-ov.mm-ov .mm-main>.mm-col:first-child,#mk-ov.mm-ov .mm-main>.mm-col:nth-child(2){overflow-y:auto} #mk-ov.mm-ov .mm-fx{display:none} #mk-ov.mm-ov .mm-bq{display:none}}
`;
