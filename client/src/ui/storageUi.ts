// หน้าคลัง (ดีไซน์ผู้ใช้ art/ui/storage-design.css → storageWindow.css · ?storage=1): แท็บ คลังตัวละคร / คลังรวมบัญชี
// ซ้าย = กระเป๋า · กลาง = แผงโอนย้าย (เลือกไอเทม > จำนวน > ฝาก/ถอน) · ขวา = คลังที่เลือก · ดับเบิลคลิก = ย้ายทั้งกอง · ปุ่ม "ฝากวัตถุดิบทั้งหมด"
// ที่นี่แค่แสดงผลและส่งความตั้งใจ (storage_open / storage_put / storage_take) · server ตรวจทุกอย่างและตอบรายการใหม่ · ปิดสวิตช์/ยังไม่รัน migration = ready:false
// ขยายช่อง / ฝาก-ถอนเบี้ย / ป้ายผู้ฝาก: server รองรับเมื่อรัน migrations_pending/0039_storage_v2.sql (ยังไม่รัน = meta.v2 false → ปุ่มขึ้น "ยังไม่เปิดใช้งาน") · ไอเทมผูกตัวละคร: ในเกมยังไม่มีแนวคิดนี้ จึงไม่แสดงไอคอนกุญแจ
import { slotBg } from "./rarityBg";
import "./storageWindow.css";
import { QUALITY_NAMES, qRank } from "../../../shared/gearRoll";
import { ITEMS, slotIcon } from "../../../shared/items";
import { ELEMENT_NAME } from "../../../shared/elementScroll";
import { asElement, gemIconUrls, type SlotElement } from "./slotTheme";
import { STORAGE_BEI_MAX, STORAGE_CARD_ITEM, STORAGE_ERRORS, STORAGE_EXPAND_GOLD, STORAGE_EXPAND_STEP, type StorageScope } from "../../../shared/storageConfig";
import type { ClientMsg, InvItem, ItemRef, ServerMsg, StorageMeta, StorageRow } from "../../../shared/protocol";
import { attachItemTooltip, hideItemTip, openItemSheet, showItemTip, type TipRequest } from "./itemTooltipHook";

export const storageFlag = (search: string): boolean => { try { return new URLSearchParams(search).get("storage") === "1"; } catch { return false; } };
/** dev = โหมดทดสอบ (?storage=1): มีปุ่ม "คลัง" ลอยมุมซ้ายและปุ่ม K · ปกติเปิดจากยักษ์เฝ้าคลัง (npc_storage) เท่านั้น */
export interface StorageDeps { send(m: ClientMsg): void; toast(text: string): void; wallet?(): { bei: number; gold: number }; onGold?(gold: number): void; dev?: boolean }

type Cat = "gear" | "mat" | "use";
type Filter = "all" | Cat;
interface Slot { key: string; item: string; qty: number; enh?: number; el?: SlotElement | null; rar: number; cat: Cat; rowId?: number; inst?: string; by?: string; byName?: string; /** อุปกรณ์: ข้อมูลรายชิ้นให้ทูลทิปแสดงค่า/คุณภาพ/ตีบวก */ ref?: ItemRef }
interface Sel { l: "bag" | "sto"; key: string }
interface ScopeState { ready: boolean; rows: StorageRow[]; max: number; loaded: boolean; meta?: StorageMeta }
/** ป้ายผู้ฝากบนช่อง (คลังรวม): อาชีพ → ตัวอักษร/สี/ชื่อ */
const BY: Record<string, [string, string, string]> = { muay: ["ม", "o-m", "นักมวย"], gun: ["ป", "o-p", "มือปืน"], twinblade: ["ด", "o-d", "ดาบคู่"], mage: ["บ", "o-h", "นักบุญ"] };

const CATS: [Filter, string][] = [["all", "ทั้งหมด"], ["gear", "อุปกรณ์"], ["mat", "วัตถุดิบ"], ["use", "ไอเทมใช้"]];
const RN = ["ปกติ", "เขียว", "ฟ้า", "ม่วง", "ส้ม", "แดง"];   // ระดับของดีไซน์ (กรอบสีช่อง) · อุปกรณ์ใช้ qRank ของคุณภาพ 0..4
const TABS: [StorageScope, string][] = [["char", "คลังตัวละคร"], ["shared", "คลังรวมบัญชี"]];
const QUEUE_GAP_MS = 750;   // ฝากหลายรายการ: ทีละรายการ เว้นช่วง (server จำกัด 14 ครั้ง/10 วิ)

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const fmt = (n: number) => Math.round(n).toLocaleString("en-US");
const sh = (n: number) => n >= 1e6 ? `${(n / 1e6).toFixed(1).replace(/\.0$/, "")}M` : n >= 1e4 ? `${(n / 1e3).toFixed(1).replace(/\.0$/, "")}K` : fmt(n);
const nameOf = (id: string) => ITEMS[id]?.name ?? id;
const catOf = (id: string): Cat => { const k = ITEMS[id]?.kind; return k === "equip" ? "gear" : k === "material" ? "mat" : "use"; };
const newReq = () => (globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`).slice(0, 64);
const img = (src: string, cls = "ico") => `<img class="${cls}" src="${src}" alt="" draggable="false">`;
/** ลูกแก้วธาตุมุมขวาบนของช่อง (อาวุธที่ใส่ธาตุแล้ว · ผู้ใช้สั่ง 2026-10-25 "ในคลังมีรูปธาตุขึ้นที่อาวุธ จะได้รู้ว่าธาตุอะไร") */
function elHtml(el: SlotElement | null | undefined, cls = "el"): string {
  if (!el) return "";
  const u = gemIconUrls(el);
  return `<img class="${cls}" src="${u.src}" srcset="${u.srcset}" alt="${esc(ELEMENT_NAME[el])}" draggable="false">`;
}
function iconHtml(id: string): string {
  const ic = slotIcon(ITEMS[id]);
  if (!ic.iconUrl) return `<span style="font:700 10px/1.1 var(--font-ui,Sarabun,sans-serif);color:#ffe9b8;text-align:center;padding:2px;overflow:hidden">${esc(nameOf(id))}</span>`;
  return `<img src="${ic.iconUrl}"${ic.iconSrcset ? ` srcset="${ic.iconSrcset}"` : ""} alt="" draggable="false"${ic.pixel ? ' style="image-rendering:pixelated"' : ""}>`;
}

export function createStorageUi(d: StorageDeps) {
  const st: Record<StorageScope, ScopeState> = { char: { ready: false, rows: [], max: 100, loaded: false }, shared: { ready: false, rows: [], max: 300, loaded: false } };
  let mode: "in" | "out" = "in", amt = 0;   // หน้าต่างเบี้ยในคลัง
  let scope: StorageScope = "char", picked = false;
  let bag: InvItem[] = [];
  let cat: Filter = "all", q = "", sorted = false, qty = 1;
  let sel: Sel | null = null;
  let flash = new Set<string>();
  let busy = false, busyTimer = 0, queue: ClientMsg[] = [], queueTimer = 0, queued = 0;

  const ov = document.createElement("div"); ov.id = "sg-ov"; ov.hidden = true;
  ov.innerHTML = `<div class="win"><div class="inner">
<div class="hd"><h1>คลังเก็บของ <small>· Storage</small></h1><span class="sp"></span><span class="hdw" id="sg-hdw"></span><span class="key">กด K</span><button class="x" id="sg-x" aria-label="ปิด" type="button"><img src="/ui/rank/close.png" alt=""></button></div>
<div class="body"><div class="st" id="sg-st">
<div class="top"><div class="tabs" id="sg-tabs"></div><div class="flt"><div class="chips" id="sg-chips"></div><input class="sch" id="sg-q" placeholder="ค้นหาไอเทม…" autocomplete="off"><button class="fc" id="sg-sort" type="button">จัดเรียง</button></div></div>
<section class="card g-bag" id="sg-bag"></section><aside class="mid g-mid" id="sg-mid"></aside><section class="card g-sto" id="sg-sto"></section><div class="foot g-foot" id="sg-foot"></div>
</div></div><div class="modal" id="sg-modal" hidden></div></div></div><div class="toast" id="sg-toast" role="status"></div>`;
  const btn = document.createElement("button"); btn.textContent = "คลัง"; btn.type = "button";
  btn.style.cssText = "position:fixed;left:8px;top:152px;z-index:60;padding:3px 9px;border:1px solid #c9a24a;background:#2a1f12;color:#f3dca0;border-radius:4px;cursor:pointer;font-size:12px";
  document.body.append(ov);
  if (d.dev) document.body.append(btn); else ov.querySelector<HTMLElement>(".key")!.style.display = "none";   // ปุ่มลัด K เฉพาะโหมดทดสอบ
  const $ = <T extends HTMLElement>(id: string) => ov.querySelector<T>(`#${id}`)!;
  const toastEl = $("sg-toast");
  let tt = 0;
  const toast = (t: string) => { toastEl.textContent = t; toastEl.classList.add("on"); clearTimeout(tt); tt = window.setTimeout(() => toastEl.classList.remove("on"), 2400); };

  // ---------- ข้อมูลช่อง ----------
  function bagSlots(): Slot[] {
    const out: Slot[] = [];
    for (const it of bag) {
      const def = ITEMS[it.item];
      if (!def || def.legacy || def.kind === "quest") continue;   // ฝากไม่ได้ (กติกาเดิมของ server)
      if (def.kind === "equip" && it.inst) {
        for (const ref of it.inst) out.push({ key: `${it.item}#${ref.id}`, item: it.item, qty: 1, enh: ref.enhance ?? 0, el: asElement(ref.element), rar: qRank(ref.roll?.q ?? 0), cat: "gear", inst: ref.id, ref });
      } else out.push({ key: it.item, item: it.item, qty: it.count, rar: 0, cat: catOf(it.item) });
    }
    return out;
  }
  function stoSlots(): Slot[] {
    const out = st[scope].rows.map((r): Slot => {
      const gear = r.enhance !== undefined;
      return { key: `r${r.id}`, item: r.item, qty: gear ? 1 : r.qty, enh: gear ? r.enhance : undefined, el: gear ? asElement(r.element) : null, rar: gear ? qRank(r.q ?? 0) : 0, cat: catOf(r.item), rowId: r.id, by: r.by, byName: r.byName,
        ref: gear ? ({ id: `r${r.id}`, enhance: r.enhance ?? 0, ...(r.element ? { element: r.element } : {}), ...(r.roll ? { roll: r.roll } : {}), ...(r.origin ? { origin: r.origin } : {}) } as ItemRef) : undefined };
    });
    if (sorted) out.sort((a, b) => (b.rar - a.rar) || (CATS.findIndex((c) => c[0] === a.cat) - CATS.findIndex((c) => c[0] === b.cat)) || a.item.localeCompare(b.item));
    return out;
  }
  const match = (s: Slot) => (cat === "all" || s.cat === cat) && (!q.trim() || nameOf(s.item).includes(q.trim()));
  const current = (): { s: Slot; from: "bag" | "sto" } | null => {
    if (!sel) return null;
    const s = (sel.l === "bag" ? bagSlots() : stoSlots()).find((x) => x.key === sel!.key);
    return s ? { s, from: sel.l } : null;
  };

  // ---------- วาด ----------
  function slotsHtml(list: Slot[], l: "bag" | "sto", padTo: number): string {
    const filtering = cat !== "all" || !!q.trim();
    let h = "", shown = 0;
    for (const s of list) {
      if (filtering && !match(s)) continue;
      shown++;
      const on = !!sel && sel.l === l && sel.key === s.key;
      const bi = l === "sto" && s.by ? BY[s.by] : undefined;
      const label = `${nameOf(s.item)}${s.enh ? ` +${s.enh}` : ""}${s.el ? ` · ธาตุ${ELEMENT_NAME[s.el]}` : ""}${bi ? ` · ฝากโดย ${bi[2]}${s.byName ? ` (${s.byName})` : ""}` : ""}`;
      const corner = s.qty > 1 ? `<span class="q">${s.qty >= 1e4 ? sh(s.qty) : s.qty}</span>` : s.enh ? `<span class="q">+${s.enh}</span>` : "";
      h += `<button class="sl r${s.rar}${on ? " on" : ""}${flash.has(`${l}:${s.key}`) ? " pop" : ""}" data-l="${l}" data-k="${esc(s.key)}" title="${esc(label)}" type="button"${(() => { const bg = slotBg(s.item, s.cat === "gear" ? qRankToQ(s.rar) : 0); return bg ? ` style="background:${bg}"` : ""; })()}>${iconHtml(s.item)}${corner}${elHtml(s.el)}${bi ? `<span class="ob ${bi[1]}">${bi[0]}</span>` : ""}</button>`;
    }
    if (filtering) return shown ? h : '<div class="none">ไม่พบไอเทมที่ค้นหา</div>';
    for (let i = list.length; i < padTo; i++) h += '<div class="sl e"></div>';
    return h;
  }
  /** ทูลทิปไอเทม (ค่าพลัง/คุณภาพ/ตีบวก/คำอธิบาย) ชุดเดียวกับกระเป๋า · ผู้เล่นแจ้ง 2026-11-09 "ฝากเข้าไปเหมือนตาบอด" */
  const tipOf = (s: Slot): TipRequest => ({ item: s.item, ref: s.ref ?? null, hint: "" });
  const slotOf = (l: "bag" | "sto", k: string) => (l === "bag" ? bagSlots() : stoSlots()).find((x) => x.key === k);
  function pane(el: HTMLElement, head: string, body: string) {
    const g = el.querySelector<HTMLElement>(".gr"); const sc = g ? g.scrollTop : 0;
    el.innerHTML = `${head}<div class="gr">${body}</div>`;
    const n = el.querySelector<HTMLElement>(".gr"); if (n) n.scrollTop = sc;
    for (const b of Array.from(el.querySelectorAll<HTMLElement>(".sl[data-l]"))) {   // คอม: ชี้เมาส์ = ทูลทิป (title เดิมเอาออก ไม่ให้ขึ้นซ้อน)
      b.removeAttribute("title");
      attachItemTooltip(b, () => { const x = slotOf(b.dataset.l as "bag" | "sto", b.dataset.k!); return x ? tipOf(x) : null; });
    }
  }
  function render() {
    const s = st[scope], isA = scope === "shared";
    $("sg-tabs").innerHTML = TABS.map(([k, n]) => `<button class="tab${scope === k ? " on" : ""}" data-tab="${k}" type="button">${n} <small>${st[k].loaded ? `${st[k].rows.length}/${st[k].max}` : "–"}</small></button>`).join("");
    $("sg-chips").innerHTML = CATS.map(([k, n]) => `<button class="fc${cat === k ? " on" : ""}" data-cat="${k}" type="button">${n}</button>`).join("");
    const bs = bagSlots();
    pane($("sg-bag"), `<div class="ph"><h2>กระเป๋า</h2><small>ของที่ฝากได้</small><span class="cnt">ช่อง ${bs.length}</span></div>`, slotsHtml(bs, "bag", 40));
    if (!s.loaded) pane($("sg-sto"), `<div class="ph"><h2>${isA ? "คลังรวมบัญชี" : "คลังตัวละคร"}</h2></div>`, '<div class="none">กำลังโหลด…</div>');
    else if (!s.ready) pane($("sg-sto"), `<div class="ph"><h2>${isA ? "คลังรวมบัญชี" : "คลังตัวละคร"}</h2></div>`, '<div class="none">คลังนี้ยังไม่เปิดใช้งาน</div>');
    else {
      const u = s.rows.length;
      pane($("sg-sto"), `<div class="ph"><h2>${isA ? "คลังรวมบัญชี" : "คลังตัวละคร"}</h2><small>${isA ? "ใช้ร่วมกันทุกตัวละครในไอดี" : "เฉพาะตัวละครนี้"}</small>${isA ? `<span class="lg">${Object.values(BY).map((b) => `<span class="ob ${b[1]}" title="${b[2]}">${b[0]}</span>`).join("")}</span>` : ""}<span class="cnt">ช่อง ${u}/${s.max}</span></div>
<div class="ps2"><div class="meter${u >= s.max ? " full" : ""}"><i style="width:${Math.min(100, u / s.max * 100)}%"></i></div><button class="fc${s.meta?.v2 ? "" : " soon"}" data-a="expand" type="button">＋ ขยายช่อง ${img("/ui/shop/gold.png")}${STORAGE_EXPAND_GOLD}</button><button class="fc${s.meta?.v2 ? "" : " soon"}" data-a="money" type="button">เบี้ยในคลัง ${img("/ui/shop/cowrie.png")} ${s.meta?.v2 ? sh(s.meta.bei) : "–"} ⇄</button></div>`, slotsHtml(stoSlots(), "sto", s.max));
    }
    renderMid();
    const w = d.wallet?.() ?? { bei: 0, gold: 0 };
    const wal = `<span class="cp">${img("/ui/shop/cowrie.png")}${sh(w.bei)}</span><span class="cp">${img("/ui/shop/gold.png")}${fmt(w.gold)}</span>`;
    $("sg-foot").innerHTML = `<div class="wal">${wal}</div><span class="nt">${isA ? "คลังรวมใช้ร่วมกันทุกตัวละคร · เบี้ยฝากไม่ได้ · ฝากฟรี ไม่มีค่าธรรมเนียม" : "คลังตัวละครเห็นเฉพาะตัวนี้ · เบี้ยฝากไม่ได้ · ฝากฟรี ไม่มีค่าธรรมเนียม"}</span>`;
    $("sg-hdw").innerHTML = wal;
  }
  function renderMid() {
    const el = $("sg-mid"), c = current();
    if (!c) {
      sel = null;
      el.innerHTML = `<div class="mt">โอนย้าย</div><div class="hint">${img("/ui/rank/scroll.png", "")}แตะไอเทมในกระเป๋าหรือในคลัง<br>เพื่อเลือกแล้วกดย้าย</div><button class="btn cream bulk" data-a="bulk" type="button">ฝากวัตถุดิบทั้งหมด</button>`;
      return;
    }
    const { s, from } = c, fromBag = from === "bag";
    qty = Math.max(1, Math.min(qty, s.qty));
    const rn = s.cat === "gear" ? (QUALITY_NAMES[qRankToQ(s.rar)] ?? RN[s.rar]) : RN[0];
    const ready = st[scope].ready;
    el.innerHTML = `<div class="mt">โอนย้าย</div>
<div class="msel"><span class="mic r${s.rar}">${iconHtml(s.item)}</span><div class="mtx"><b>${esc(nameOf(s.item))}${s.enh ? ` +${s.enh}` : ""}</b><small>${s.el ? `${elHtml(s.el, "mel")}ธาตุ${ELEMENT_NAME[s.el]} · ` : ""}${rn} · ${fromBag ? "ในกระเป๋า" : "ในคลัง"} x${fmt(s.qty)}</small></div></div>
<div class="mq"><div class="stp"><button data-a="qm" type="button" aria-label="ลด">−</button><input id="sg-qty" inputmode="numeric" value="${qty}" aria-label="จำนวน"><button data-a="qp" type="button" aria-label="เพิ่ม">+</button></div><div class="qc"><button class="fc" data-q="1" type="button">1</button><button class="fc" data-q="10" type="button">10</button><button class="fc" data-q="all" type="button">ทั้งหมด</button></div></div>
<div class="mb"><button class="btn gold${fromBag && ready ? "" : " off"}" data-a="go" data-d="in" type="button"${fromBag && ready ? "" : " disabled"}>ฝากเข้าคลัง ▶</button><button class="btn cream${fromBag || !ready ? " off" : ""}" data-a="go" data-d="out" type="button"${fromBag || !ready ? " disabled" : ""}>◀ ถอนออก</button></div>
<button class="btn cream minfo" data-a="info" type="button">🔍 ดูรายละเอียด</button>
<div class="mn">ดับเบิลคลิกที่ไอเทมเพื่อย้ายทั้งกอง</div>
<button class="btn cream bulk" data-a="bulk" type="button">ฝากวัตถุดิบทั้งหมด</button>`;
  }
  const qRankToQ = (rank: number) => [0, 4, 1, 2, 3][rank] ?? 0;   // ย้อนจาก qRank → ดัชนีคุณภาพที่เก็บจริง (ใช้ดึงชื่อคุณภาพ)

  // ---------- ส่งคำขอ (ทีละรายการ) ----------
  const sendOne = (m: ClientMsg) => { busy = true; window.clearTimeout(busyTimer); busyTimer = window.setTimeout(() => { busy = false; }, 4000); d.send(m); };
  const stopQueue = () => { queue = []; window.clearTimeout(queueTimer); queued = 0; };
  function pump() {
    if (!queue.length) return;
    const m = queue.shift()!;
    sendOne(m);
  }
  function putMsg(s: Slot, n: number): ClientMsg {
    return s.inst ? { t: "storage_put", reqId: newReq(), item: s.item, inst: s.inst, qty: 1, scope } : { t: "storage_put", reqId: newReq(), item: s.item, qty: n, scope };
  }
  function move(c: { s: Slot; from: "bag" | "sto" }, n: number): boolean {
    if (busy) { toast("กำลังทำรายการอยู่"); return false; }
    if (!st[scope].ready) { toast(STORAGE_ERRORS.NOT_READY); return false; }
    const k = Math.max(1, Math.min(n, c.s.qty));
    if (c.from === "bag") sendOne(putMsg(c.s, k));
    else sendOne({ t: "storage_take", reqId: newReq(), id: c.s.rowId!, qty: c.s.enh !== undefined ? 1 : k, scope });
    return true;
  }
  function bulk() {
    if (!st[scope].ready) { toast(STORAGE_ERRORS.NOT_READY); return; }
    if (busy || queue.length) { toast("กำลังทำรายการอยู่"); return; }
    const mats = bagSlots().filter((s) => s.cat === "mat");
    if (!mats.length) { toast("ไม่มีวัตถุดิบให้ฝาก"); return; }
    queued = mats.length;
    queue = mats.slice(1).map((s) => putMsg(s, s.qty));
    sendOne(putMsg(mats[0], mats[0].qty));
    toast(`ฝากวัตถุดิบ ${mats.length} รายการ…`);
  }
  const requestOpen = (sc: StorageScope) => d.send({ t: "storage_open", scope: sc });
  function open() {
    ov.hidden = false; picked = false;
    requestOpen(scope); requestOpen(scope === "char" ? "shared" : "char");
    render();
  }
  const close = () => { ov.hidden = true; stopQueue(); hideItemTip(); };
  const isOpen = () => !ov.hidden;

  // ---------- หน้าต่างขยายช่อง / เบี้ยในคลัง (ดีไซน์) ----------
  const modalEl = $("sg-modal");
  const closeModal = () => { modalEl.hidden = true; modalEl.innerHTML = ""; };
  const showModal = (title: string, body: string) => { modalEl.innerHTML = `<div class="mdl"><div class="t">${title}</div><div class="c">${body}</div></div>`; modalEl.hidden = false; };
  const needV2 = (): boolean => { if (st[scope].meta?.v2) return false; toast("ฟีเจอร์นี้ยังไม่เปิดใช้งาน"); return true; };
  function expandModal() {
    if (needV2()) return;
    const s = st[scope], capMax = s.meta?.capMax ?? s.max;
    if (s.max + STORAGE_EXPAND_STEP > capMax) { toast(STORAGE_ERRORS.EXPAND_MAX); return; }
    const cards = bag.find((i) => i.item === STORAGE_CARD_ITEM)?.count ?? 0, w = d.wallet?.() ?? { bei: 0, gold: 0 };
    showModal("ขยายช่องคลัง", `<p>${scope === "char" ? "คลังตัวละคร" : "คลังรวมบัญชี"}: <b>${s.max}</b> → <b>${s.max + STORAGE_EXPAND_STEP}</b> ช่อง (สูงสุด ${capMax})</p>
<button class="btn gold" id="sg-ex1" type="button">ใช้ ${img("/ui/shop/gold.png")} ${STORAGE_EXPAND_GOLD} ทอง</button>
<button class="btn cream${cards ? "" : " off"}" id="sg-ex2" type="button"${cards ? "" : " disabled"}>ใช้บัตรขยายคลังเก็บของ (มี ${cards} ใบ)</button>
<div class="bal"><span>ทองคงเหลือ ${fmt(w.gold)}</span><button class="fc" id="sg-exx" type="button">ยกเลิก</button></div>`);
    $("sg-exx").onclick = closeModal;
    $("sg-ex1").onclick = () => { if (busy) { toast("กำลังทำรายการอยู่"); return; } if (w.gold < STORAGE_EXPAND_GOLD) { toast(STORAGE_ERRORS.NOT_ENOUGH_GOLD); return; } closeModal(); sendOne({ t: "storage_expand", reqId: newReq(), use: "gold", scope }); };
    if (cards) $("sg-ex2").onclick = () => { if (busy) { toast("กำลังทำรายการอยู่"); return; } closeModal(); sendOne({ t: "storage_expand", reqId: newReq(), use: "card", scope }); };
  }
  function moneyModal() {
    if (needV2()) return;
    const draw = () => {
      const s = st[scope], w = d.wallet?.() ?? { bei: 0, gold: 0 }, inBank = s.meta?.bei ?? 0;
      const max = mode === "in" ? Math.min(w.bei, STORAGE_BEI_MAX - inBank) : inBank;
      showModal("เบี้ยในคลัง", `<div class="seg"><button data-m="in" class="${mode === "in" ? "on" : ""}" type="button">ฝากเข้าคลัง</button><button data-m="out" class="${mode === "out" ? "on" : ""}" type="button">ถอนออก</button></div>
<div class="bal"><span>ในกระเป๋า ${img("/ui/shop/cowrie.png")} ${fmt(w.bei)}</span><span>ในคลัง ${img("/ui/shop/cowrie.png")} ${fmt(inBank)} / ${fmt(STORAGE_BEI_MAX)}</span></div>
<input class="amt" id="sg-amt" inputmode="numeric" value="${amt ? fmt(amt) : ""}" placeholder="จำนวนเบี้ย">
<div class="mrow"><button class="fc" data-add="1000" type="button">+1K</button><button class="fc" data-add="10000" type="button">+10K</button><button class="fc" data-add="100000" type="button">+100K</button><button class="fc" data-add="max" type="button">ทั้งหมด</button></div>
<div class="mrow"><button class="btn cream" id="sg-mc" type="button">ยกเลิก</button><button class="btn gold" id="sg-mo" type="button">${mode === "in" ? "ฝากเบี้ย" : "ถอนเบี้ย"}</button></div>`);
      modalEl.querySelectorAll<HTMLElement>("[data-m]").forEach((b) => { b.onclick = () => { mode = b.dataset.m as "in" | "out"; amt = 0; draw(); }; });
      modalEl.querySelectorAll<HTMLElement>("[data-add]").forEach((b) => { b.onclick = () => { amt = b.dataset.add === "max" ? max : Math.min(max, amt + Number(b.dataset.add)); draw(); }; });
      $<HTMLInputElement>("sg-amt").onchange = (e) => { amt = Math.min(max, Math.max(0, parseInt((e.target as HTMLInputElement).value.replace(/[^0-9]/g, ""), 10) || 0)); draw(); };
      $("sg-mc").onclick = closeModal;
      $("sg-mo").onclick = () => {
        const a = Math.min(max, Math.max(0, parseInt($<HTMLInputElement>("sg-amt").value.replace(/[^0-9]/g, ""), 10) || 0));
        if (!a) { toast("ใส่จำนวนเบี้ยก่อน"); return; }
        if (busy) { toast("กำลังทำรายการอยู่"); return; }
        closeModal(); sendOne({ t: "storage_money", reqId: newReq(), dir: mode, amount: a, scope }); amt = 0;
      };
    };
    draw();
  }

  // ---------- อีเวนต์ ----------
  ov.addEventListener("click", (e) => {
    const t = e.target as HTMLElement;
    const sl = t.closest<HTMLElement>(".sl[data-l]");
    if (sl) { const l = sl.dataset.l as "bag" | "sto", k = sl.dataset.k!; sel = sel && sel.l === l && sel.key === k ? null : { l, key: k }; qty = 1; render(); return; }
    const tb = t.closest<HTMLElement>("[data-tab]");
    if (tb) { scope = tb.dataset.tab as StorageScope; picked = true; if (sel?.l === "sto") sel = null; requestOpen(scope); render(); return; }
    const ct = t.closest<HTMLElement>("[data-cat]"); if (ct) { cat = ct.dataset.cat as Filter; render(); return; }
    const qq = t.closest<HTMLElement>("[data-q]");
    if (qq) { const c = current(); if (c) { qty = qq.dataset.q === "all" ? c.s.qty : Math.min(Number(qq.dataset.q), c.s.qty); renderMid(); } return; }
    const a = t.closest<HTMLElement>("[data-a]"); if (!a) return;
    const act = a.dataset.a, c = current();
    if (act === "qm" && c) { qty = Math.max(1, qty - 1); renderMid(); }
    else if (act === "qp" && c) { qty = Math.min(c.s.qty, qty + 1); renderMid(); }
    else if (act === "go" && c) move(c, qty);
    else if (act === "info" && c) { if (!openItemSheet(tipOf(c.s), [])) showItemTip(a, tipOf(c.s)); }   // มือถือ = แผ่นรายละเอียดด้านล่าง · คอม = ทูลทิปข้างปุ่ม
    else if (act === "bulk") bulk();
    else if (act === "expand") expandModal();
    else if (act === "money") moneyModal();
  });
  ov.addEventListener("dblclick", (e) => {
    const sl = (e.target as HTMLElement).closest<HTMLElement>(".sl[data-l]"); if (!sl) return;
    sel = { l: sl.dataset.l as "bag" | "sto", key: sl.dataset.k! };
    const c = current(); if (c) move(c, c.s.qty);
  });
  ov.addEventListener("change", (e) => {
    if ((e.target as HTMLElement).id !== "sg-qty") return;
    const c = current(); if (!c) return;
    qty = Math.max(1, Math.min(c.s.qty, parseInt((e.target as HTMLInputElement).value, 10) || 1)); renderMid();
  });
  $("sg-q").addEventListener("input", (e) => { q = (e.target as HTMLInputElement).value; render(); });
  $("sg-sort").addEventListener("click", () => { sorted = true; if (sel?.l === "sto") sel = null; render(); toast("จัดเรียงคลังแล้ว"); });
  $("sg-x").addEventListener("click", close);
  modalEl.addEventListener("click", (e) => { if (e.target === modalEl) closeModal(); });
  btn.addEventListener("click", () => (isOpen() ? close() : open()));
  document.addEventListener("open-storage", () => (isOpen() ? close() : open()));
  const onKey = (e: KeyboardEvent) => {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || e.ctrlKey || e.altKey || e.metaKey) return;
    if (e.key === "Escape" && isOpen()) { if (!modalEl.hidden) closeModal(); else close(); }
    else if (d.dev && (e.key === "k" || e.key === "K")) (isOpen() ? close() : open());
  };
  document.addEventListener("keydown", onKey);
  document.addEventListener("net-lost", () => { closeModal(); if (isOpen()) close(); });   // วาป/หลุดการเชื่อมต่อ: ปิดคลัง ไม่ค้างข้อมูลเก่าที่กดแล้วได้ error ไกล NPC (ตรวจบั๊ก 2026-11-15)

  return {
    setInventory(items: InvItem[]) { bag = items; if (isOpen()) render(); },
    isOpen, open,
    handle(m: ServerMsg) {
      if (m.t === "storage_state") {
        const sc = m.scope ?? "shared"; st[sc] = { ready: m.ready, rows: m.rows, max: m.max, loaded: true, meta: m.meta };
        // คลังที่เปิดอยู่ยังไม่เปิดใช้ แต่อีกคลังเปิดแล้ว (ผู้ใช้ยังไม่ได้เลือกแท็บเอง) → ไปคลังที่ใช้ได้ก่อน
        const other: StorageScope = scope === "char" ? "shared" : "char";
        if (!picked && !st[scope].ready && st[scope].loaded && st[other].loaded && st[other].ready) scope = other;
        if (isOpen()) render();
      } else if (m.t === "storage_ok") {
        busy = false; window.clearTimeout(busyTimer);
        const sc = m.scope ?? "shared";
        const before = new Map(st[sc].rows.map((r) => [r.id, r.qty]));
        st[sc] = { ready: true, rows: m.rows, max: m.max, loaded: true, meta: m.meta };
        if (m.meta?.gold !== undefined) d.onGold?.(m.meta.gold);
        flash = new Set(m.rows.filter((r) => before.get(r.id) !== r.qty).map((r) => `sto:r${r.id}`));
        if (queue.length) queueTimer = window.setTimeout(pump, QUEUE_GAP_MS);
        else { if (queued) { toast(`ฝากวัตถุดิบ ${queued} รายการแล้ว`); queued = 0; } else toast(m.op === "put" ? "ฝากของแล้ว" : m.op === "take" ? "เบิกของแล้ว" : m.op === "expand" ? `ขยายช่องแล้ว +${STORAGE_EXPAND_STEP} ช่อง` : "ทำรายการเบี้ยแล้ว"); }
        if (isOpen()) { render(); window.setTimeout(() => { flash = new Set(); }, 500); }
      } else if (m.t === "storage_error") {
        busy = false; window.clearTimeout(busyTimer); stopQueue();
        d.toast(STORAGE_ERRORS[m.code] ?? STORAGE_ERRORS.ERROR);
        if (isOpen()) toast(STORAGE_ERRORS[m.code] ?? STORAGE_ERRORS.ERROR);
      }
    },
    destroy() { stopQueue(); closeModal(); document.removeEventListener("keydown", onKey); btn.remove(); ov.remove(); },
  };
}
export type StorageUi = ReturnType<typeof createStorageUi>;
