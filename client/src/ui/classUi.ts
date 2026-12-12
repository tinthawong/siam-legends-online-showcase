// ระบบอาชีพฝั่ง client: หน้าคุยกับครู → เลือกอาชีพ (กล่องยืนยัน "เลือกแล้วเปลี่ยนไม่ได้") และร้านชุดมือใหม่ที่พ่อค้าอาวุธ
// โหลดด้วย dynamic import เมื่อเปิด ?class=1 และ server ส่งข้อความอาชีพมาเท่านั้น (main chunk ไม่มีไฟล์นี้ ข้อมูล classes.json อยู่ใน chunk นี้)
// server ตัดสินทุกอย่าง (เลเวล ระยะครู ราคา เบี้ย) — ที่นี่แค่ส่งความตั้งใจ (choose_class / shop_buy) แล้วแสดงผลที่ server ตอบ
import { MAX_BUY_USE } from "../../../shared/constants";
import { ITEMS, slotIcon } from "../../../shared/items";
import { CLASSES, CLASS_SHOP, kitOf } from "../../../shared/classRules";
import { CLASS_ERROR_TH, SHOP_ERROR_TH } from "../../../shared/classErrors";
import { NPCS } from "../../../shared/quests";
import type { ClientMsg, PlayerStats, ServerMsg } from "../../../shared/protocol";
import { createShopWindow, type ShopWindow } from "./shopWindow";
import { isLocked } from "../itemLock";

export type ClassMsg = Extract<ServerMsg, { t: "class_dialog" | "class_ok" | "class_error" | "shop_open" | "shop_ok" | "shop_error" | "shop_sold" }>;
export interface ClassUiDeps {
  send(m: ClientMsg): void;
  toast(text: string): void;
  stats(): PlayerStats | null;
  gold?(): number;   // ยอดทอง (หน้าต่างร้านแสดงข้างเบี้ย)
}
export interface ClassUi { handle(m: ClassMsg): void; close(): void }

const CSS = `
.cls-ov { position: fixed; inset: 0; z-index: 1800; display: flex; align-items: center; justify-content: center; padding: 16px; background: rgba(8, 4, 2, 0.55); }
.cls-card { width: min(440px, 100%); max-height: min(580px, 92dvh); overflow-y: auto; box-sizing: border-box; padding: 16px 16px 14px; border: 2px solid var(--gold, #e9b949); outline: 1px solid var(--gold-deep, #9a6a1c); outline-offset: -6px; border-radius: 6px;
  background: radial-gradient(ellipse at 50% 0%, rgba(233, 185, 73, 0.14), transparent 55%), linear-gradient(180deg, var(--lacquer-2, #2a140e), var(--lacquer, #1a0d0a)); color: var(--ink, #fbf1dc); font-family: var(--font, inherit); font-size: 14px; line-height: 1.55; box-shadow: 0 16px 40px rgba(0, 0, 0, 0.6); }
.cls-card h2 { margin: 0 0 8px; padding-bottom: 6px; border-bottom: 1px solid var(--gold-deep, #9a6a1c); text-align: center; font-family: var(--font-title, inherit); font-weight: 700; font-size: 18px; color: var(--gold-lite, #ffe39a); letter-spacing: 0.3px; }
.cls-card p { margin: 0 0 10px; }
.cls-card .cls-warn { color: #ff9c8a; font-weight: 600; }
.cls-card .cls-err { color: #ff8a7a; min-height: 1.4em; }
.cls-card .cls-money { display: inline-block; margin-bottom: 8px; padding: 2px 12px; border-radius: 999px; border: 1px solid var(--gold-deep, #9a6a1c); background: rgba(0, 0, 0, 0.35); color: var(--gold-lite, #ffe39a); font-size: 13px; }
.cls-row { display: flex; align-items: center; gap: 10px; padding: 6px 8px; margin-bottom: 6px; border-radius: 6px; border: 1px solid rgba(154, 106, 28, 0.55); background: rgba(10, 4, 2, 0.45); }
.cls-row:hover { border-color: var(--gold, #e9b949); }
.cls-multi { display: flex; gap: 8px; flex-wrap: wrap; margin: 4px 0 8px; }
.cls-multi button { min-height: 40px; }
.cls-pick { flex: none; width: 24px; height: 24px; accent-color: #c4343a; cursor: pointer; }
.cls-row img { width: 40px; height: 40px; flex: none; image-rendering: auto; }
.cls-row .cls-nm { flex: 1; min-width: 0; }
.cls-qi { width: 60px; height: 34px; text-align: center; font-weight: 700; border-radius: 6px; border: 1px solid var(--gold-deep, #9a6a1c); background: #fffaf0; color: #3b2314; margin-right: 6px; }
.cls-row .cls-nm small { display: block; color: var(--gold-lite, #ffe39a); opacity: 0.85; }
.cls-row .cls-nm small.cls-det { font-size: 12px; line-height: 1.35; color: #e9d8b0; opacity: 0.9; white-space: normal; }
.cls-qty { display: flex; flex-wrap: wrap; align-items: center; gap: 4px; margin-top: 4px; }
.cls-qty input { width: 56px; min-height: 36px; box-sizing: border-box; padding: 0 6px; border-radius: 6px; border: 1px solid var(--gold-deep, #9a6a1c); background: rgba(0, 0, 0, 0.45); color: var(--ink, #fbf1dc); font: inherit; text-align: center; }
.cls-chip { min-height: 36px; min-width: 40px; padding: 0 8px; border-radius: 6px; border: 1px solid var(--gold-deep, #9a6a1c); background: rgba(60, 30, 8, 0.8); color: var(--gold-lite, #ffe39a); font: inherit; font-size: 13px; cursor: pointer; }
.cls-chip:hover { border-color: var(--gold, #e9b949); }
.cls-btns { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 12px; justify-content: flex-end; }
.cls-btn { min-height: 44px; min-width: 88px; padding: 8px 14px; border: 1px solid var(--gold-deep, #9a6a1c); border-radius: 6px; background: rgba(60, 30, 8, 0.8); color: var(--ink, #fbf1dc); font: inherit; cursor: pointer; }
.cls-btn:hover:not(:disabled) { border-color: var(--gold, #e9b949); filter: brightness(1.15); }
.cls-btn.p { background: linear-gradient(var(--gold-lite, #ffe39a), var(--gold, #e9b949) 55%, var(--gold-deep, #9a6a1c)); border-color: var(--gold-lite, #ffe39a); color: #2b1d00; font-weight: 600; }
.cls-btn.r { background: linear-gradient(#c8453a, #8f2018); border-color: #ff9c8a; color: #fff; font-weight: 600; }
.cls-btn:disabled { opacity: 0.5; cursor: default; }
@media (max-width: 480px) { .cls-card { padding: 14px 12px; } .cls-btns { justify-content: stretch; } .cls-btn { flex: 1; } }
`;

export function createClassUi(deps: ClassUiDeps): ClassUi {
  let ov: HTMLElement | null = null;
  let pending: { reqId: string; timer: ReturnType<typeof setTimeout> } | null = null;
  let seq = 0;
  let onChooseResult: ((m: Extract<ClassMsg, { t: "class_ok" | "class_error" }>) => void) | null = null;
  let onShopResult: ((m: Extract<ClassMsg, { t: "shop_ok" | "shop_error" | "shop_sold" }>) => void) | null = null;

  const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, parent?: HTMLElement, text?: string): HTMLElementTagNameMap[K] => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    parent?.appendChild(e);
    return e;
  };
  const ensureCss = () => {
    if (document.getElementById("cls-css")) return;
    const st = el("style", "");
    st.id = "cls-css"; st.textContent = CSS;
    (document.head ?? document.body).appendChild(st);
  };
  const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" && ov) { e.stopImmediatePropagation(); e.preventDefault(); if (!pending) close(); } };

  function close() {
    if (pending) { clearTimeout(pending.timer); pending = null; }
    onChooseResult = null; onShopResult = null;
    shopWin?.close();
    ov?.remove(); ov = null;
    document.removeEventListener("keydown", onKey, true);
  }
  /** เปิดการ์ดใหม่แทนอันเดิม (กดซ้ำไม่ซ้อนกัน) */
  function open(label: string): { card: HTMLElement; btns: HTMLElement } {
    ensureCss();
    close();
    ov = el("div", "cls-ov", document.body);
    ov.addEventListener("pointerdown", (e) => { if (e.target === ov && !pending) close(); });
    const card = el("div", "cls-card", ov);
    card.setAttribute("role", "dialog"); card.setAttribute("aria-modal", "true"); card.setAttribute("aria-label", label);
    document.addEventListener("keydown", onKey, true);
    return { card, btns: el("div", "cls-btns") };
  }
  const button = (parent: HTMLElement, text: string, kind: "" | "p" | "r", fn: () => void) => {
    const b = el("button", `cls-btn${kind ? " " + kind : ""}`, parent, text);
    b.type = "button";
    b.addEventListener("click", fn);
    return b;
  };
  /** รูปไอเทมชุดใหม่ (eqIcon srcset 48/96/144) · ไอเทมเก่าใช้ -64.png */
  const icon = (item: string, parent: HTMLElement) => {
    const si = slotIcon(ITEMS[item]);
    const img = el("img", "", parent);
    img.alt = ""; img.width = 40; img.height = 40;
    if (si.iconSrcset) { img.srcset = si.iconSrcset; img.sizes = "40px"; }
    if (si.iconUrl) img.src = si.iconUrl;
    return img;
  };

  // ---------- เลือกอาชีพ ----------
  function showTeacher(m: Extract<ClassMsg, { t: "class_dialog" }>) {
    const def = CLASSES[m.cls];
    const { card, btns } = open(NPCS[m.npc]?.name ?? "ครู");
    el("h2", "", card, NPCS[m.npc]?.name ?? "ครู");
    el("p", "", card, def.text[m.state]);
    card.appendChild(btns);
    if (m.state === "offer") {
      button(btns, `เลือก${def.name}`, "p", () => showConfirm(m.cls));
      button(btns, "ไว้ก่อน", "", close);
    } else button(btns, "ปิด", "p", close);
  }
  function showConfirm(cls: Extract<ClassMsg, { t: "class_dialog" }>["cls"]) {
    const def = CLASSES[cls];
    const { card, btns } = open("ยืนยันเลือกอาชีพ");
    el("h2", "", card, `ยืนยันเลือก${def.name}?`);
    el("p", "cls-warn", card, "เลือกแล้วเปลี่ยนไม่ได้ตลอดไป");
    el("p", "", card, "ชุดเริ่มต้นที่จะได้รับ (สวมให้เลย):");
    for (const item of kitOf(cls)) {
      const row = el("div", "cls-row", card);
      icon(item, row);
      el("div", "cls-nm", row, ITEMS[item]?.name ?? item);
    }
    const err = el("p", "cls-err", card);
    err.setAttribute("role", "alert");
    card.appendChild(btns);
    const yes = button(btns, `ยืนยัน เลือก${def.name}`, "r", () => {
      if (pending) return;
      const reqId = `cl${Date.now().toString(36)}${(++seq).toString(36)}`;
      yes.disabled = no.disabled = true; err.textContent = "กำลังบันทึก…";
      pending = { reqId, timer: setTimeout(() => { pending = null; yes.disabled = no.disabled = false; err.textContent = "เซิร์ฟเวอร์ไม่ตอบ ลองใหม่อีกครั้ง"; }, 8000) };
      onChooseResult = (r) => {
        if (r.reqId !== reqId) return;
        if (pending) { clearTimeout(pending.timer); pending = null; }
        if (r.t === "class_ok") { close(); deps.toast(`เลือกอาชีพ${CLASSES[r.cls].name}แล้ว ได้รับชุดเริ่มต้น`); return; }
        yes.disabled = no.disabled = false;
        err.textContent = CLASS_ERROR_TH[r.code];
        if (r.code === "ALREADY_HAS_CLASS" || r.code === "LEVEL_TOO_LOW" || r.code === "DISABLED") yes.disabled = true;
      };
      deps.send({ t: "choose_class", reqId, cls });
    });
    const no = button(btns, "ยกเลิก", "", () => { if (!pending) close(); });
  }

  // ---------- ร้านชุดมือใหม่ ----------
  let shopWin: ShopWindow | null = null;
  function showShop(m: Extract<ClassMsg, { t: "shop_open" }>) {
    if (m.npc === "npc_potion") {   // แม่ค้ายา: หน้าต่างร้านค้าดีไซน์ใหม่ (ซื้อ/ขาย + ตะกร้า) · ร้านอื่น (พ่อค้าอาวุธ) ใช้การ์ดเดิม
      close(); shopWin ??= createShopWindow({ send: deps.send, toast: deps.toast, stats: deps.stats, gold: () => deps.gold?.() ?? 0 }); shopWin.show(m); return;
    }
    const { card, btns } = open("ร้านชุดมือใหม่");
    el("h2", "", card, m.title ?? NPCS[m.npc]?.name ?? "พ่อค้าอาวุธ");
    if (!m.title) el("p", "", card, CLASS_SHOP.text);
    const money = el("div", "cls-money", card);
    const err = el("p", "cls-err", card);
    err.setAttribute("role", "alert");
    const paint = () => { money.textContent = `เบี้ยของท่าน ${deps.stats()?.money ?? 0}`; };
    paint();
    // ---- ติ๊กขายหลายอย่างพร้อมกัน: ขายทีละรายการตามลำดับ (server ตรวจ/ตัดสินทีละคำขอเหมือนเดิม) ----
    interface Pick { row: HTMLElement; gain: number; payload: { item: string; count: number; inst?: string }; name: string; box?: HTMLInputElement }
    const picks: Pick[] = [];
    let multiBtn: HTMLButtonElement | null = null, allBtn: HTMLButtonElement | null = null;
    const refreshMulti = () => {
      const sel = picks.filter((x) => x.box?.checked && x.row.isConnected);
      if (multiBtn) { multiBtn.disabled = !sel.length || !!pending; multiBtn.textContent = sel.length ? `ขายที่เลือก ${sel.length} อย่าง +${sel.reduce((a, x) => a + x.gain, 0).toLocaleString("en-US")}` : "ขายที่เลือก (ติ๊กที่ช่อง)"; }
      if (allBtn) allBtn.textContent = picks.filter((x) => x.row.isConnected).every((x) => x.box?.checked) ? "ไม่เลือกทั้งหมด" : "เลือกทั้งหมด";
    };
    const pickBox = (row: HTMLElement, pk: Pick) => {
      const cb = document.createElement("input"); cb.type = "checkbox"; cb.className = "cls-pick"; cb.setAttribute("aria-label", `เลือกขาย ${pk.name}`);
      cb.addEventListener("change", refreshMulti); row.prepend(cb); pk.box = cb; picks.push(pk);
    };
    const sellOne = (pk: Pick): Promise<"ok" | "stop"> => new Promise((resolve) => {
      const reqId = `sm${Date.now().toString(36)}${(++seq).toString(36)}`;
      const timer = setTimeout(() => { pending = null; err.textContent = "เซิร์ฟเวอร์ไม่ตอบ หยุดขาย"; resolve("stop"); }, 8000);
      pending = { reqId, timer };
      onShopResult = (r) => {
        if (r.reqId !== undefined && r.reqId !== reqId) return;
        clearTimeout(timer); pending = null;
        if (r.t === "shop_sold") { pk.row.remove(); paint(); resolve("ok"); }
        else { err.textContent = r.t === "shop_error" ? (SHOP_ERROR_TH[r.code] ?? "ขายไม่สำเร็จ") : "ขายไม่สำเร็จ"; resolve("stop"); }
      };
      deps.send({ t: "shop_sell", npc: m.npc, ...pk.payload, reqId });
    });
    const sellSelected = async () => {
      if (pending) return;
      const sel = picks.filter((x) => x.box?.checked && x.row.isConnected);
      let n = 0, gain = 0;
      err.textContent = "";
      if (multiBtn) multiBtn.disabled = true;
      for (const pk of sel) { if ((await sellOne(pk)) === "stop") break; n++; gain += pk.gain; }
      if (n) deps.toast(`ขาย ${n} อย่าง ได้ ${gain.toLocaleString("en-US")} เบี้ย`);
      refreshMulti();
    };
    const buys: HTMLButtonElement[] = [];
    const needs = new Map<HTMLButtonElement, number>();
    const unlock = () => buys.forEach((x) => (x.disabled = (deps.stats()?.level ?? 1) < (needs.get(x) ?? 1)));   // ปลดล็อกเฉพาะปุ่มที่เลเวลถึง
    for (const it of m.items) {
      const row = el("div", "cls-row", card);
      icon(it.item, row);
      const nm = el("div", "cls-nm", row, ITEMS[it.item]?.name ?? it.item);
      const need = it.minLevel ?? 1;
      el("small", "", nm, `${it.price.toLocaleString("en-US")} เบี้ย${need > 1 ? ` · ใส่ได้ Lv.${need}` : ""}`);
      if (ITEMS[it.item]?.kind === "equip") {   // รายละเอียดอุปกรณ์: ค่าสถานะ / เลเวลที่ใส่ได้ / อาชีพที่ใส่ได้
        const det = el("small", "cls-det", nm);
        void import("./tooltipModel").then((tm) => {
          const t = tm.buildTooltip({ item: it.item, ctx: { level: deps.stats()?.level ?? 1, equip: deps.stats()?.equip ?? {} } });
          if (!t) return;
          const stats = [t.main ? `${t.main.label} ${t.main.value}` : "", ...t.rest.map((r) => `${r.label} ${r.value}`)].filter(Boolean).join(" · ");
          const cls = t.classes ? t.classes.map((c) => c.label).join("/") : "";
          det.textContent = [t.kindText, stats, t.reqLevel ? `ใส่ได้ Lv.${t.reqLevel}` : "", cls ? `อาชีพ ${cls}` : ""].filter(Boolean).join(" · ");
        }).catch(() => {});
      }
      // ของใช้กองซ้อน (ยา): ระบุจำนวนที่ซื้อ 1–999 · ปุ่มลัด ×10 ×20 · server ตรวจเบี้ย/จำนวนสูงสุดเอง
      let qtyEl: HTMLInputElement | null = null;
      if (ITEMS[it.item]?.kind === "use") {
        const q = el("div", "cls-qty", nm);
        qtyEl = document.createElement("input"); qtyEl.type = "number"; qtyEl.min = "1"; qtyEl.max = String(MAX_BUY_USE); qtyEl.value = "1"; qtyEl.inputMode = "numeric"; qtyEl.setAttribute("aria-label", "จำนวนที่ซื้อ");
        const total = el("small", "cls-total", nm);
        const sync = () => { const n = Math.max(1, Math.min(MAX_BUY_USE, Math.floor(Number(qtyEl!.value)) || 1)); qtyEl!.value = String(n); total.textContent = `รวม ${(n * it.price).toLocaleString("en-US")} เบี้ย`; };
        qtyEl.addEventListener("input", sync); qtyEl.addEventListener("change", sync);
        const chip = (label: string, n: number) => { const c = document.createElement("button"); c.type = "button"; c.className = "cls-chip"; c.textContent = label; c.onclick = () => { qtyEl!.value = String(n); sync(); }; return c; };
        q.append(qtyEl, chip("×1", 1), chip("×10", 10), chip("×20", 20), chip("สูงสุด", MAX_BUY_USE));
        sync();
      }
      const b = button(row, "ซื้อ", "p", () => {
        if (pending) return;
        const count = qtyEl ? Math.max(1, Math.min(MAX_BUY_USE, Math.floor(Number(qtyEl.value)) || 1)) : 1;
        buys.forEach((x) => (x.disabled = true));
        const timer = setTimeout(() => { pending = null; unlock(); err.textContent = "เซิร์ฟเวอร์ไม่ตอบ ลองใหม่อีกครั้ง"; }, 8000);
        const reqId = `sp${Date.now().toString(36)}${(++seq).toString(36)}`;   // server (เมื่อเปิดแหล่งได้ของอุปกรณ์) ใช้กันซื้อซ้ำ/รัว
        pending = { reqId, timer };
        err.textContent = "";
        onShopResult = (r) => {
          if (r.reqId !== undefined && r.reqId !== reqId) return;   // ผลของคำขออื่น
          if (pending) { clearTimeout(pending.timer); pending = null; }
          unlock();
          if (r.t === "shop_ok") { err.textContent = ""; deps.toast(`ซื้อ${ITEMS[r.item]?.name ?? r.item}${count > 1 ? ` ×${count}` : ""}แล้ว`); paint(); } else if (r.t === "shop_error") err.textContent = SHOP_ERROR_TH[r.code];
        };
        deps.send({ t: "shop_buy", npc: m.npc, item: it.item, count, reqId });
      });
      needs.set(b, need);
      buys.push(b);
      unlock();   // เลเวลยังไม่ถึง: ปุ่มปิด (server ตรวจจริงอีกชั้น)
    }
    // ขายวัตถุดิบมอน (เมื่อเปิด LOOT_SELL_ENABLED server จึงส่ง m.sell) — ขายทั้งกองต่อปุ่ม · server ตรวจของ/ระยะ/จำนวนจริง
    let sellStart: HTMLElement | null = null;   // เริ่มส่วน "ขายของ" (ไว้แยกแท็บ ซื้อ/ขาย)
    if (m.sell) {
      sellStart = el("h2", "", card, "ขายของ");
      if (!m.sell.length) el("p", "", card, "ไม่มีวัตถุดิบที่ร้านรับซื้อในกระเป๋า · ฆ่ามอนแล้วเก็บของที่ตกมาขายที่นี่ได้");
      if (m.buys?.length) {   // รายการที่ร้านรับซื้อ (ของมอนในแมพนี้) พร้อมราคา
        el("h2", "", card, "ร้านรับซื้อ");
        for (const b of m.buys) {
          const row = el("div", "cls-row", card);
          icon(b.item, row);
          const nm = el("div", "cls-nm", row, ITEMS[b.item]?.name ?? b.item);
          el("small", "", nm, `ชิ้นละ ${b.price.toLocaleString("en-US")} เบี้ย`);
        }
      }
      const bar = el("div", "cls-multi", card);   // แถบติ๊กขายหลายอย่าง (ใส่ปุ่มทีหลังเมื่อรู้ว่ามีแถวกี่แถว)
      for (const it of m.sell.filter((x) => !isLocked(x.item))) {   // ของที่ล็อกไว้ไม่ให้ขาย
        const row = el("div", "cls-row", card);
        pickBox(row, { row, gain: it.price * it.count, payload: { item: it.item, count: it.count }, name: ITEMS[it.item]?.name ?? it.item });
        icon(it.item, row);
        const nm = el("div", "cls-nm", row, ITEMS[it.item]?.name ?? it.item);
        el("small", "", nm, `มี ${it.count.toLocaleString("en-US")} · ชิ้นละ ${it.price.toLocaleString("en-US")} เบี้ย`);
        const qi = document.createElement("input"); qi.type = "text"; qi.inputMode = "numeric"; qi.className = "cls-qi"; qi.value = String(it.count); qi.setAttribute("aria-label", "จำนวนที่ขาย (พิมพ์ได้)");
        qi.onfocus = () => qi.select(); row.appendChild(qi);
        const sellBtn = button(row, `ขาย +${(it.price * it.count).toLocaleString("en-US")}`, "p", () => {
          if (pending) return;
          const cnt = Math.min(it.count, Math.max(1, Math.floor(Number(qi.value.replace(/[^0-9]/g, ""))) || 1));
          const timer = setTimeout(() => { pending = null; err.textContent = "เซิร์ฟเวอร์ไม่ตอบ ลองใหม่อีกครั้ง"; }, 8000);
          const reqId = `ss${Date.now().toString(36)}${(++seq).toString(36)}`;
          pending = { reqId, timer };
          err.textContent = "";
          onShopResult = (r) => {
            if (r.reqId !== undefined && r.reqId !== reqId) return;   // ผลของคำขออื่น
            if (pending) { clearTimeout(pending.timer); pending = null; }
            if (r.t === "shop_sold") { deps.toast(`ขาย${ITEMS[r.item]?.name ?? r.item} ${r.count} ชิ้น ได้ ${r.gain.toLocaleString("en-US")} เบี้ย`); if (r.count >= it.count) row.remove(); else { it.count -= r.count; (nm.querySelector("small") as HTMLElement).textContent = `มี ${it.count.toLocaleString("en-US")} · ชิ้นละ ${it.price.toLocaleString("en-US")} เบี้ย`; qi.value = String(it.count); syncBtn(); } paint(); } else if (r.t === "shop_error") err.textContent = SHOP_ERROR_TH[r.code];
          };
          deps.send({ t: "shop_sell", npc: m.npc, item: it.item, count: cnt, reqId });
        });
        const syncBtn = () => { const n = Math.min(it.count, Math.max(1, Math.floor(Number(qi.value.replace(/[^0-9]/g, ""))) || 1)); qi.value = String(n); sellBtn.textContent = `ขาย +${(it.price * n).toLocaleString("en-US")}`; };
        qi.oninput = syncBtn; qi.onchange = syncBtn;
      }
    }
    // ขายอุปกรณ์/ชุดเกราะรายชิ้น (แม่ค้ายา) — ราคาคิดที่ server จากคุณภาพ/ตีบวกของชิ้นนั้น · ไม่รวมที่สวมอยู่
    if (m.sellGear) {
      el("h2", "", card, "ขายอุปกรณ์ / ชุดเกราะ");
      if (!m.sellGear.length) el("p", "", card, "ไม่มีอุปกรณ์ในกระเป๋า (ชิ้นที่สวมอยู่ขายไม่ได้)");
      for (const g of m.sellGear.filter((x) => !isLocked(x.item, x.inst))) {
        const row = el("div", "cls-row", card);
        pickBox(row, { row, gain: g.price, payload: { item: g.item, count: 1, inst: g.inst }, name: ITEMS[g.item]?.name ?? g.item });
        icon(g.item, row);
        const nm = el("div", "cls-nm", row, `${ITEMS[g.item]?.name ?? g.item}${g.enhance ? ` +${g.enhance}` : ""}${g.q ? ` · ${["", "ดี", "ดีเยี่ยม", "ยอด"][g.q] ?? ""}` : ""}`);
        el("small", "", nm, `ราคารับซื้อ ${g.price.toLocaleString("en-US")} เบี้ย`);
        button(row, `ขาย +${g.price.toLocaleString("en-US")}`, "p", () => {
          if (pending) return;
          const timer = setTimeout(() => { pending = null; err.textContent = "เซิร์ฟเวอร์ไม่ตอบ ลองใหม่อีกครั้ง"; }, 8000);
          const reqId = `sg${Date.now().toString(36)}${(++seq).toString(36)}`;
          pending = { reqId, timer };
          err.textContent = "";
          onShopResult = (r) => {
            if (r.reqId !== undefined && r.reqId !== reqId) return;
            if (pending) { clearTimeout(pending.timer); pending = null; }
            if (r.t === "shop_sold") { deps.toast(`ขาย${ITEMS[r.item]?.name ?? r.item} ได้ ${r.gain.toLocaleString("en-US")} เบี้ย`); row.remove(); paint(); } else if (r.t === "shop_error") err.textContent = SHOP_ERROR_TH[r.code];
          };
          deps.send({ t: "shop_sell", npc: m.npc, item: g.item, count: 1, inst: g.inst, reqId });
        });
      }
    }
    if (picks.length) {   // ปุ่มขายหลายอย่าง (ใส่ในแถบเหนือรายการวัตถุดิบ ถ้าไม่มีวัตถุดิบก็ใส่เหนือส่วนถัดไป)
      const bar = (card.querySelector(".cls-multi") as HTMLElement | null) ?? el("div", "cls-multi", card);
      allBtn = button(bar, "เลือกทั้งหมด", "", () => { const all = picks.filter((x) => x.row.isConnected); const on = !all.every((x) => x.box?.checked); all.forEach((x) => { if (x.box) x.box.checked = on; }); refreshMulti(); });
      multiBtn = button(bar, "ขายที่เลือก (ติ๊กที่ช่อง)", "p", () => { void sellSelected(); });
      refreshMulti();
    }
    card.appendChild(btns);
    button(btns, "ปิด", "", () => { if (!pending) close(); });
    // แท็บ ซื้อ / ขาย แทนการเลื่อนยาว (ร้านที่มีทั้งซื้อและรับซื้อ): ส่วนซื้อ = ระหว่างข้อความแจ้งผิดพลาดกับหัว "ขายของ" · ส่วนขาย = ตั้งแต่หัว "ขายของ" ถึงก่อนปุ่มปิด
    if (sellStart && m.items.length) {
      const kids = Array.from(card.children) as HTMLElement[];
      const iBuy = kids.indexOf(err) + 1, iSell = kids.indexOf(sellStart), iEnd = kids.indexOf(btns);
      const buyG = kids.slice(iBuy, iSell), sellG = kids.slice(iSell, iEnd);
      const bar = el("div", "cls-tabs", card); bar.style.cssText = "display:flex;gap:8px;margin:6px 0";
      card.insertBefore(bar, kids[iBuy] ?? btns);
      const tb = (label: string, grp: HTMLElement[], other: HTMLElement[]) => { const b = button(bar, label, "", () => { grp.forEach((e) => (e.style.display = "")); other.forEach((e) => (e.style.display = "none")); bar.querySelectorAll("button").forEach((x) => x.classList.toggle("p", x === b)); }); b.style.flex = "1"; return b; };
      const tBuy = tb("ซื้อของ", buyG, sellG); tb("ขายของ", sellG, buyG);
      sellG.forEach((e) => (e.style.display = "none")); tBuy.classList.add("p");
    }
  }

  document.addEventListener("net-lost", () => { if (ov || shopWin?.isOpen()) close(); });   // วาป/หลุดการเชื่อมต่อ: ปิดการ์ดครู/ร้าน NPC ไม่ค้างข้อมูลเก่าที่กดแล้วได้ error ไกล NPC (ตรวจบั๊ก 2026-11-15)
  return {
    handle(m) {
      switch (m.t) {
        case "class_dialog": showTeacher(m); break;
        case "class_ok": case "class_error": onChooseResult?.(m); break;
        case "shop_open": showShop(m); break;
        case "shop_ok": case "shop_error": case "shop_sold": onShopResult?.(m); if (shopWin?.isOpen()) shopWin.result(m); break;
      }
    },
    close,
  };
}
