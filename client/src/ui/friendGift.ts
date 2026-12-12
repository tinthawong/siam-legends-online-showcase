// หน้าต่าง "ส่งของขวัญจากมอลล์" (friends_ui 2026-11-03 · กรอบ /ui/friends2/panel.webp) — เปิดจากปุ่มของขวัญ/เมนู ⋯ ในหน้าต่างเพื่อน
// สินค้า/ราคา/หมวดจากร้านทองจริง (shared/mallGift.ts) · server ตัดสินทั้งหมด: mall_gift_open → mall_gift_info · mall_gift → mall_gift_ok / mall_gift_error
// ข้อความจาก server มาทางเหตุการณ์ "mall-gift-msg" (GameScene ส่งต่อ) · ชื่อ/ข้อความผู้เล่นใส่ด้วย textContent เท่านั้น
import { ITEMS } from "../../../shared/items";
import { GIFT_CATS, GIFT_DAILY_MAX, GIFT_ENTRIES, GIFT_ERR_TEXT, GIFT_FRIEND_MIN_DAYS, GIFT_MSG_MAX, cleanGiftMessage, type GiftEntry, type GiftErr } from "../../../shared/mallGift";
import type { ClientMsg, ServerMsg } from "../../../shared/protocol";
import { avatarEl, confirmBox } from "./friendsPanelV2";

type Info = Extract<ServerMsg, { t: "mall_gift_info" }>;
type GiftMsg = Extract<ServerMsg, { t: "mall_gift_info" | "mall_gift_ok" | "mall_gift_error" }>;
export interface FriendGiftDeps { to: { id: string; name: string }; gameSend(m: ClientMsg): boolean; toast(text: string): void }

const UI = "/ui/friends2/";
const fmt = (n: number) => n.toLocaleString("en-US");
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = "", text?: string) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const errText = (c: string | undefined) => (c && c in GIFT_ERR_TEXT ? GIFT_ERR_TEXT[c as GiftErr] : "ส่งของขวัญไม่สำเร็จ");
const MALL_HI = new Set(["reroll-line", "reroll-lock", "yan-move-wht", "yan-move-grn", "yan-move-blu", "yan-move-pur", "yan-move-org", "yan-move-red"]);
/** ภาพสินค้า (ชุดเดียวกับร้านทอง) */
function artSrc(e: GiftEntry): { src: string; pixel: boolean } | null {
  const p = e.p, it = ITEMS[p.grant[0]?.item ?? ""];
  if (p.id.startsWith("pack_")) return { src: `/ui/mall/${p.id}.png`, pixel: false };
  if (p.id === "card") return { src: `/ui/mall/vip-${(e.dur ?? 7) >= 30 ? 30 : 7}.png`, pixel: true };
  if (p.cat === "nameplate") return { src: `/ui/nameplate/np-${p.id.replace("np_", "")}-icon.png`, pixel: true };
  if (it?.icon && MALL_HI.has(it.icon)) return { src: `/ui/mall/items/${it.icon}.png`, pixel: false };
  if (it?.icon) return { src: `/sprites/items/${it.icon}-64.png`, pixel: true };
  if (it?.eqIcon) return { src: `/sprites/items/eq/${it.eqIcon}-96.png`, pixel: true };
  return null;
}
let current: { close(): void } | null = null;

export function openFriendGift(d: FriendGiftDeps): void {
  current?.close();
  const ov = el("div", "fg-ov"); ov.setAttribute("role", "presentation");
  const box = el("div", "fg"); box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true"); box.setAttribute("aria-label", "ส่งของขวัญจากมอลล์");
  const title = el("div", "fg-h", "ส่งของขวัญจากมอลล์");
  const x = el("button", "fq-x fg-x"); x.type = "button"; x.setAttribute("aria-label", "ปิด");
  const body = el("div", "fg-body");
  // ผู้รับ
  const who = el("div", "fg-who");
  const whoT = el("span", "fg-whot"); whoT.append(el("span", "", "ส่งถึง "), el("b", "", d.to.name));
  who.append(avatarEl(d.to.id, false, "fg-av"), whoT, el("span", "fg-bound", "ของขวัญผูกมัดกับผู้รับ"));
  // หมวด
  const cats = el("div", "fg-cats"); cats.setAttribute("role", "tablist");
  let cat: string = "all";
  const catBtns = GIFT_CATS.map((c) => {
    const b = el("button", "fg-chip", c.name); b.type = "button"; b.dataset.c = c.id; b.setAttribute("role", "tab");
    b.addEventListener("click", () => { cat = c.id; render(); grid.scrollTop = 0; });
    cats.appendChild(b); return b;
  });
  const grid = el("div", "fg-grid");
  const sel = el("div", "fg-sel");
  const msgWrap = el("label", "fg-msg");
  const msg = el("input", "fg-msgi"); msg.type = "text"; msg.maxLength = GIFT_MSG_MAX; msg.placeholder = "ข้อความอวยพรถึงเพื่อน (ไม่ใส่ก็ได้)"; msg.autocomplete = "off"; msg.setAttribute("aria-label", `ข้อความอวยพร ไม่เกิน ${GIFT_MSG_MAX} ตัวอักษร`);
  const msgN = el("span", "fg-msgn", `0/${GIFT_MSG_MAX}`);
  msgWrap.append(msg, msgN);
  const sum = el("div", "fg-sum"), total = el("span", "fg-total"), mine = el("span", "fg-mine");
  sum.append(total, mine);
  const notes = el("ul", "fg-notes");
  const status = el("p", "fg-status"); status.setAttribute("aria-live", "polite");
  const foot = el("div", "fg-foot");
  const cancel = el("button", "fq-btn fq-cancel", "ยกเลิก"); cancel.type = "button";
  const sendB = el("button", "fq-btn fq-go fg-send", "เลือกของขวัญก่อน"); sendB.type = "button";
  foot.append(cancel, sendB);
  body.append(who, cats, grid, sel, msgWrap, sum, notes, status);
  box.append(title, x, body, foot); ov.appendChild(box); document.body.appendChild(ov);

  let info: Info | null = null, pick: GiftEntry | null = null, qty = 1, busy: string | null = null, closed = false;
  const reqId = () => `fg${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

  function render() {
    for (const b of catBtns) { const on = b.dataset.c === cat; b.classList.toggle("on", on); b.setAttribute("aria-selected", String(on)); }
    const list = GIFT_ENTRIES.filter((e) => cat === "all" || e.p.cat === cat);
    grid.replaceChildren(...list.map((e) => {
      const owned = !!info?.owned.includes(e.p.id);
      const c = el("button", `fg-card${pick?.key === e.key ? " on" : ""}${owned ? " owned" : ""}`); c.type = "button"; c.disabled = owned || !info?.ready;
      c.setAttribute("aria-pressed", String(pick?.key === e.key));
      const art = el("span", "fg-art"); const a = artSrc(e);
      if (a) { const img = el("img"); img.alt = ""; img.src = a.src; img.loading = "lazy"; if (a.pixel) img.style.imageRendering = "pixelated"; img.addEventListener("error", () => img.remove()); art.appendChild(img); }
      c.append(art, el("span", "fg-nm", e.name));
      const pr = el("span", "fg-pr"); const gi = el("img"); gi.src = `${UI}icon_gold.webp`; gi.alt = ""; pr.append(gi, el("span", "", fmt(e.price)));
      c.appendChild(pr);
      if (owned) c.appendChild(el("span", "fg-own", "เพื่อนมีแล้ว"));
      c.title = owned ? `${e.name} · เพื่อนมีแล้ว` : `${e.name} · ${fmt(e.price)} ทอง${e.once ? " · ส่งได้ 1 ชิ้น" : ""}`;
      c.addEventListener("click", () => { pick = e; qty = 1; status.textContent = ""; render(); });
      return c;
    }));
    // รายการที่เลือก + จำนวน
    sel.replaceChildren();
    if (pick) {
      sel.appendChild(el("b", "fg-seln", pick.name));
      if (pick.qtyMax > 1) {
        const st = el("span", "fg-qty");
        const dec = el("button", "fg-qb", "−"); dec.type = "button"; dec.setAttribute("aria-label", "ลดจำนวน"); dec.disabled = qty <= 1;
        const inc = el("button", "fg-qb", "+"); inc.type = "button"; inc.setAttribute("aria-label", "เพิ่มจำนวน"); inc.disabled = qty >= pick.qtyMax;
        dec.addEventListener("click", () => { qty = Math.max(1, qty - 1); render(); });
        inc.addEventListener("click", () => { qty = Math.min(pick!.qtyMax, qty + 1); render(); });
        st.append(el("span", "", "จำนวน"), dec, el("b", "fg-qn", String(qty)), inc, el("small", "", `(1-${pick.qtyMax})`));
        sel.appendChild(st);
      } else sel.appendChild(el("small", "fg-one", pick.once ? "ของถาวร/ครั้งเดียว ส่งได้ 1 ชิ้น" : "1 ชุด"));
      const items = (pick.p.id === "card" ? [{ item: `vip_card_${pick.dur}d`, count: 1 }] : pick.p.grant).map((g) => `${ITEMS[g.item]?.name ?? g.item} ×${g.count * qty}`).join(" · ");
      sel.appendChild(el("span", "fg-got", `เพื่อนได้รับ: ${items}`));
    } else sel.appendChild(el("span", "fg-hint", "รายการของขวัญดึงจากสินค้าในมอลล์ของเกม แตะเพื่อเลือก"));
    const cost = pick ? pick.price * qty : 0, gold = info?.gold ?? 0;
    total.replaceChildren(el("span", "", "รวม "), el("b", "", fmt(cost)), el("span", "", " ทอง"));
    mine.replaceChildren(el("span", "", "ทองของคุณ "), el("b", "", info?.ready ? fmt(gold) : "-"));
    notes.replaceChildren(...[
      "ซื้อด้วยทองแล้วส่งเข้ากล่องจดหมายของเพื่อนทันที",
      "ของขวัญผูกมัดกับผู้รับ เทรดหรือขายต่อไม่ได้",
      `ต้องเป็นเพื่อนกันครบ ${GIFT_FRIEND_MIN_DAYS} วัน · ถ้าเพื่อนมีของถาวรชิ้นนั้นแล้ว จะส่งซ้ำไม่ได้`,
      `ส่งได้วันละ ${GIFT_DAILY_MAX} ครั้ง${info?.ready ? ` (วันนี้เหลือ ${info.left} ครั้ง)` : ""}`,
    ].map((t) => el("li", "", t)));
    // ปุ่มส่ง
    let label = "ส่งของขวัญ", can = true;
    if (!info) { label = "กำลังโหลด..."; can = false; }
    else if (!info.ready || info.code) { label = errText(info.code); can = false; }
    else if (!pick) { label = "เลือกของขวัญก่อน"; can = false; }
    else if (gold < cost) { label = "ทองไม่พอ"; can = false; }
    else if (busy) { label = "กำลังส่ง..."; can = false; }
    sendB.textContent = label; sendB.disabled = !can; sendB.classList.toggle("fq-grey", !can);
  }

  async function doSend() {
    if (!pick || !info?.ready || busy) return;
    const e = pick, q = qty, cost = e.price * q, text = cleanGiftMessage(msg.value);
    const yes = await confirmBox({ title: "ยืนยันส่งของขวัญ", text: `ซื้อ ${e.name}${q > 1 ? ` ×${q}` : ""} ราคา ${fmt(cost)} ทอง ส่งให้ ${d.to.name} ส่งแล้วยกเลิกไม่ได้`, ok: "ยืนยันส่ง" });
    if (!yes || closed) return;
    busy = reqId();
    const m: ClientMsg = { t: "mall_gift", to: d.to.id, product: e.p.id, qty: q, reqId: busy, ...(e.dur !== undefined ? { dur: e.dur } : {}), ...(text ? { msg: text } : {}) };
    if (!d.gameSend(m)) { busy = null; status.textContent = "ยังไม่ได้เชื่อมต่อเกม ลองใหม่อีกครั้ง"; }
    render();
  }
  const onMsg = (ev: Event) => {
    const m = (ev as CustomEvent<GiftMsg>).detail; if (!m) return;
    if (m.t === "mall_gift_info") { if (m.to !== d.to.id) return; info = m; render(); return; }
    if (!busy || m.reqId !== busy) return;
    busy = null;
    if (m.t === "mall_gift_ok") { d.toast(`ส่งของขวัญให้ ${d.to.name} แล้ว (เข้ากล่องจดหมายของเพื่อน)`); close(); return; }
    status.textContent = errText(m.code);
    d.gameSend({ t: "mall_gift_open", to: d.to.id });   // อัปเดตทอง/ของที่เพื่อนมี/สิทธิ์ที่เหลือ
    render();
  };
  msg.addEventListener("input", () => { msgN.textContent = `${[...msg.value].length}/${GIFT_MSG_MAX}`; });
  const key = (e: KeyboardEvent) => { if (e.key === "Escape" && !document.querySelector(".fq-dlg-ov")) { e.stopImmediatePropagation(); e.preventDefault(); close(); } };
  function close() {
    if (closed) return; closed = true;
    document.removeEventListener("mall-gift-msg", onMsg); document.removeEventListener("keydown", key, true);
    ov.remove(); if (current === api) current = null;
  }
  const api = { close };
  current = api;
  document.addEventListener("mall-gift-msg", onMsg);
  document.addEventListener("keydown", key, true);
  x.addEventListener("click", close); cancel.addEventListener("click", close);
  sendB.addEventListener("click", () => { void doSend(); });
  ov.addEventListener("pointerdown", (e) => { if (e.target === ov) close(); });
  render();
  if (!d.gameSend({ t: "mall_gift_open", to: d.to.id })) { info = { t: "mall_gift_info", to: d.to.id, ready: false, gold: 0, left: 0, owned: [], code: "NOT_READY" }; render(); }
}
