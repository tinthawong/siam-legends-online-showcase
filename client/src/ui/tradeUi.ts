// หน้าเทรด (ดีไซน์ผู้ใช้): เมนูชื่อผู้เล่น › เทรด → หน้าตรวจเงื่อนไข › ส่งคำขอ › เลือกของ › ล็อก › ยืนยัน › นับถอยหลัง › เสร็จ
// ที่นี่แค่แสดงผลและส่งความตั้งใจ (trade_*) · server ตรวจทุกอย่างซ้ำ (VIP/ระยะ/โควตา/ของ/เบี้ย + ค่าธรรมเนียม) · ต้องเปิด TRADE_ENABLED ฝั่ง server
// เมนูเทรดโผล่ก็ต่อเมื่อ server ส่ง trade_daily (= ระบบเปิด) → ตั้ง documentElement.dataset.trade = "1"
import "./tradeWindow.css";
import { ITEMS, slotIcon } from "../../../shared/items";
import { QUALITY_GLOW } from "../../../shared/gearRoll";
import { isRedBound } from "../../../shared/marketConfig";
import { TRADE_COUNTDOWN_MS, TRADE_DAILY_MAX, TRADE_ERRORS, TRADE_FEE_PCT, TRADE_MAX_SLOTS, TRADE_MIN_LEVEL, TRADE_RANGE_TILES, tradeFee, type TradeCloseReason } from "../../../shared/tradeConfig";
import type { ClientMsg, InvItem, ServerMsg, TradeSideView } from "../../../shared/protocol";

export const tradeFlag = (search: string): boolean => { try { return new URLSearchParams(search).get("trade") !== "0"; } catch { return true; } };
export interface TradeUiDeps {
  send(m: ClientMsg): void; toast(text: string): void; money(): number;
  vip(): boolean; level(): number;
  /** ผู้เล่นชื่อนี้ในแมพเรา: VIP ไหม + ห่างกี่ช่อง (null = ไม่อยู่ในแมพ) */
  partner(name: string): { vip: boolean; tiles: number } | null;
  /** ไปร้านทองซื้อ VIP */
  openMall?(): void;
}

const CLOSED: Record<TradeCloseReason, string> = { cancelled: "ยกเลิกการเทรดแล้ว", declined: "อีกฝ่ายปฏิเสธ", expired: "หมดเวลา", left: "อีกฝ่ายออกจากเกม/ย้ายแมพ", far: "อยู่ไกลกันเกินไป", dead: "มีผู้เล่นสลบ", done: "เทรดสำเร็จ" };
const RC = ["#b8aa88", QUALITY_GLOW[1] ?? "#3b7fd4", QUALITY_GLOW[2] ?? "#8a4fc7", QUALITY_GLOW[3] ?? "#e08a1e", QUALITY_GLOW[4] ?? "#4cc46a", QUALITY_GLOW[5] ?? "#ff4a4a"];
const rc = (q?: number) => RC[Math.max(0, Math.min(5, (q ?? 0) | 0))];
const num = (n: number) => n.toLocaleString("en-US");
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const nameOf = (id: string, enh?: number) => `${ITEMS[id]?.name ?? id}${enh ? ` +${enh}` : ""}`;
function icon(id: string): string {
  const si = slotIcon(ITEMS[id]);
  return si.iconUrl ? `<img src="${si.iconUrl}"${si.iconSrcset ? ` srcset="${si.iconSrcset}"` : ""} alt="" draggable="false"${si.pixel ? ' style="image-rendering:pixelated"' : ""}>` : `<span style="font-size:11px;font-weight:800">${esc((ITEMS[id]?.name ?? id).slice(0, 3))}</span>`;
}

type Stage = "closed" | "gate" | "req" | "trade" | "done";
interface Slot { key: string; item: string; label: string; qty: number; q: number }

export function createTradeUi(d: TradeUiDeps) {
  let bag: InvItem[] = [];
  let stage: Stage = "closed", target = "", partner = "";
  let rev = 0, mine: TradeSideView | null = null, theirs: TradeSideView | null = null;
  let dailyLeft = TRADE_DAILY_MAX, feePct = TRADE_FEE_PCT, tradeOn = false;
  let cdDeadline = 0, cdTimer = 0, inviteTimer = 0;
  let done: { mine: TradeSideView; theirs: TradeSideView; fee: number } | null = null;
  let modal: "" | "abort" | "qty" = "", qtyItem = "";

  const ov = document.createElement("div"); ov.id = "tw-ov"; ov.hidden = true; document.body.appendChild(ov);
  const toastEl = document.createElement("div"); toastEl.className = "tw-toast"; toastEl.setAttribute("role", "status"); document.body.appendChild(toastEl);
  const inviteEl = document.createElement("div"); inviteEl.className = "tw-invite"; inviteEl.hidden = true; document.body.appendChild(inviteEl);
  let tt = 0;
  const toast = (t: string) => { toastEl.textContent = t; toastEl.classList.add("tw-on"); clearTimeout(tt); tt = window.setTimeout(() => toastEl.classList.remove("tw-on"), 2600); d.toast(t); };

  // ---------- ข้อมูลที่ใช้วาด ----------
  const step = (): number => (mine?.confirmed && theirs?.confirmed ? 3 : mine?.ready && theirs?.ready ? 2 : mine?.ready || theirs?.ready ? 1 : 0);
  const slotsOf = (s: TradeSideView | null): Slot[] => {
    if (!s) return [];
    const out: Slot[] = [];
    for (const st of s.stacks) out.push({ key: `s:${st.item}`, item: st.item, label: nameOf(st.item), qty: st.qty, q: 0 });
    for (const g of s.gear) out.push({ key: `g:${g.id}`, item: g.item, label: nameOf(g.item, g.enhance), qty: 1, q: g.roll?.q ?? 0 });
    return out;
  };
  const usedOf = (item: string) => mine?.stacks.find((x) => x.item === item)?.qty ?? 0;
  const myFee = () => tradeFee(mine?.money ?? 0, feePct);

  // ---------- วาด ----------
  function slotHtml(list: Slot[], editable: boolean): string {
    let o = "";
    for (let i = 0; i < TRADE_MAX_SLOTS; i++) {
      const x = list[i];
      o += x ? `<button class="tw-sl tw-f" ${editable ? `data-rm="${esc(x.key)}"` : "disabled"} style="--tw-rc:${rc(x.q)}" title="${esc(x.label)}">${icon(x.item)}${x.qty > 1 ? `<em>${num(x.qty)}</em>` : ""}</button>` : `<button class="tw-sl" disabled></button>`;
    }
    return o;
  }
  function bagHtml(): string {
    let o = "";
    for (const it of bag) {
      const def = ITEMS[it.item]; if (!def || def.legacy || def.kind === "quest" || def.charBound) continue;   // charBound = ผูกตัวละคร (server ปฏิเสธอยู่แล้ว · ไม่โชว์ให้เลือก)
      if (def.kind === "equip") {
        for (const ref of it.inst ?? []) {
          if (isRedBound(it.item, ref.roll?.q, ref.enhance) || ref.roll?.b === 1) continue;   // แดงจากเลื่อนขั้น = ผูกตัวละคร · roll.b = ของ T+ ที่สวมแล้ว
          const on = mine?.gear.some((g) => g.id === ref.id);
          o += `<button class="tw-bi${on ? " tw-out" : ""}" data-gear="${esc(ref.id)}" style="--tw-rc:${rc(ref.roll?.q)}" title="${esc(nameOf(it.item, ref.enhance))}" ${on || mine?.ready ? "disabled" : ""}>${icon(it.item)}${ref.enhance ? `<em>+${ref.enhance}</em>` : ""}</button>`;
        }
      } else {
        const used = usedOf(it.item), left = it.count - used;
        o += `<button class="tw-bi${left <= 0 ? " tw-out" : ""}" data-stack="${esc(it.item)}" style="--tw-rc:${rc(0)}" title="${esc(nameOf(it.item))}" ${left <= 0 || mine?.ready ? "disabled" : ""}>${icon(it.item)}${left > 1 ? `<em>${num(left)}</em>` : ""}${used ? `<b>−${num(used)}</b>` : ""}</button>`;
      }
    }
    return o || '<div class="tw-note" style="grid-column:1/-1;padding:10px">ไม่มีของที่เทรดได้ในกระเป๋า</div>';
  }
  function stepsHtml(): string {
    const s = step();
    return `<div class="tw-steps">${["เลือกของ", "ล็อกข้อเสนอ", "ยืนยันเทรด"].map((t, i) => `<div class="tw-stp ${i < s ? "tw-dn" : i === s ? "tw-on" : ""}"><i>${i < s ? "✓" : i + 1}</i>${t}</div>`).join("")}</div>`;
  }
  function gateHtml(): string {
    const p = d.partner(target);
    const checks: [string, boolean][] = [
      ["เป็น VIP (คุณ)", d.vip()],
      [`${esc(target)} เป็น VIP`, !!p?.vip],
      [`อยู่แมพเดียวกัน ระยะไม่เกิน ${TRADE_RANGE_TILES} ช่อง`, !!p && p.tiles <= TRADE_RANGE_TILES],
      [`เลเวลถึง ${TRADE_MIN_LEVEL} ขึ้นไป`, d.level() >= TRADE_MIN_LEVEL],
      [`เทรดวันนี้เหลือ ${dailyLeft}/${TRADE_DAILY_MAX} ครั้ง`, dailyLeft > 0],
    ];
    const ok = checks.every((c) => c[1]);
    return `<div class="tw-card"><div class="tw-gate"><div style="font-size:44px">🤝</div><h2>เทรดกับ ${esc(target)}</h2><p>การเทรดเฉพาะผู้เล่นที่เป็น <b style="color:#a06a00">VIP</b> ทั้งสองฝ่าย · ค่าธรรมเนียม ${feePct}% ของเบี้ยที่ส่ง</p>
      <div class="tw-chk">${checks.map((c) => `<div>${c[0]}<span class="tw-pill ${c[1] ? "tw-ok" : "tw-no"}">${c[1] ? "ผ่าน" : "ไม่ผ่าน"}</span></div>`).join("")}</div>
      ${ok ? '<button class="tw-btn tw-gold tw-big" id="tw-go">ส่งคำขอเทรด</button>' : !d.vip() ? '<button class="tw-btn tw-gold tw-big" id="tw-shop">ไปซื้อ VIP ที่ร้านทอง</button>' : `<div class="tw-note tw-warn">ยังเทรดไม่ได้ · ${!p ? "ไม่พบผู้เล่นนี้ในแมพ" : !p.vip ? "อีกฝ่ายไม่ใช่ VIP" : p.tiles > TRADE_RANGE_TILES ? "เดินเข้าไปใกล้กว่านี้" : dailyLeft <= 0 ? "ครบโควตาวันนี้" : "ตรวจเงื่อนไขอีกครั้ง"}</div>`}
    </div></div>`;
  }
  function reqHtml(): string {
    return `<div class="tw-card"><div class="tw-req"><div class="tw-spin"></div><h2>รอ ${esc(target)} ตอบรับ…</h2><p>ส่งคำขอเทรดแล้ว · คำขอหมดอายุใน 30 วินาที</p><button class="tw-btn tw-cream" id="tw-cx" style="flex:none;min-width:200px">ยกเลิกคำขอ</button></div></div>`;
  }
  function tradeHtml(): string {
    const m = mine!, t = theirs!;
    const both = m.ready && t.ready;
    const fee = myFee(), mySlots = slotsOf(m), thSlots = slotsOf(t);
    const myL = `<div class="tw-lk ${m.ready ? "tw-on" : "tw-off"}"><span>${m.ready ? "🔒 ล็อกข้อเสนอแล้ว" : "ยังไม่ล็อก"}</span>${m.confirmed ? "<span>✓ ยืนยันแล้ว</span>" : ""}</div>`;
    const thL = `<div class="tw-lk ${t.ready ? "tw-on" : "tw-off"}"><span>${t.ready ? "🔒 ล็อกข้อเสนอแล้ว" : "กำลังเลือกของ…"}</span>${t.confirmed ? "<span>✓ ยืนยันแล้ว</span>" : ""}</div>`;
    const btn = !m.ready ? `<button class="tw-btn tw-gold" id="tw-lock" ${mySlots.length || m.money ? "" : "disabled"}>🔒 ล็อกข้อเสนอ</button>`
      : !both ? `<button class="tw-btn tw-cream" id="tw-unlock">แก้ไขข้อเสนอ (ปลดล็อก)</button>`
      : m.confirmed ? `<button class="tw-btn tw-cream" id="tw-unlock">ยกเลิกการยืนยัน</button>` : `<button class="tw-btn tw-green" id="tw-conf">✔ ยืนยันเทรด</button>`;
    return `${stepsHtml()}<div class="tw-tr"><section class="tw-card"><div class="tw-ct"><h2>กระเป๋า</h2><span>แตะเพื่อใส่ข้อเสนอ</span></div><div class="tw-bag">${bagHtml()}</div></section>
      <div class="tw-right"><div class="tw-offers"><section class="tw-card"><div class="tw-ct"><h2>ของคุณ</h2><span>${mySlots.length}/${TRADE_MAX_SLOTS} ช่อง</span></div>${myL}<div class="tw-og">${slotHtml(mySlots, !m.ready)}</div>
        <div class="tw-bd"><i>เบี้ยที่ส่ง</i><input class="tw-inp" id="tw-mb" inputmode="numeric" value="${m.money ? num(m.money) : ""}" placeholder="0" ${m.ready ? "disabled" : ""} aria-label="เบี้ยที่ส่ง"></div>
        <div class="tw-note">คุณมี ${num(d.money())} เบี้ย${m.money ? ` · ค่าธรรมเนียม ${feePct}% = ${num(fee)} เบี้ย (จ่ายเพิ่ม ผู้รับได้เต็ม)` : ""}</div></section>
        <section class="tw-card"><div class="tw-ct"><h2>ของ ${esc(partner)}</h2><span>${thSlots.length}/${TRADE_MAX_SLOTS} ช่อง</span></div>${thL}<div class="tw-og">${slotHtml(thSlots, false)}</div>
        <div class="tw-bd"><i>เบี้ยที่ได้รับ</i><b>${num(t.money)}</b></div><div class="tw-note">ถ้าอีกฝ่ายแก้ข้อเสนอ การล็อกของทั้งสองฝ่ายจะถูกยกเลิกอัตโนมัติ</div></section></div>
      <section class="tw-card"><div class="tw-bar"><button class="tw-btn tw-red" id="tw-abort" style="flex:0 1 140px">ยกเลิกเทรด</button><span class="tw-sm">เทรดวันนี้เหลือ ${dailyLeft}/${TRADE_DAILY_MAX}</span>${btn}</div></section></div></div>`;
  }
  function doneHtml(): string {
    const dn = done!;
    const lines = (s: TradeSideView) => [...s.stacks.map((x) => `${esc(nameOf(x.item))} ×${num(x.qty)}`), ...s.gear.map((g) => esc(nameOf(g.item, g.enhance)))];
    const row = (s: TradeSideView, fee: number) => `${lines(s).map((t) => `<div>${t}</div>`).join("")}${s.money ? `<div>🪙 ${num(s.money)} เบี้ย${fee ? ` <span class="tw-note">(+ค่าธรรมเนียม ${num(fee)})</span>` : ""}</div>` : ""}${!lines(s).length && !s.money ? '<div class="tw-note">—</div>' : ""}`;
    return `<div class="tw-card"><div class="tw-done"><div style="font-size:50px">🎉</div><h2>เทรดสำเร็จ!</h2><div class="tw-rcp"><div class="tw-card"><div class="tw-ct"><h2>คุณให้</h2></div>${row(dn.mine, dn.fee)}</div><div class="tw-card"><div class="tw-ct"><h2>คุณได้รับ</h2></div>${row(dn.theirs, 0)}</div></div><button class="tw-btn tw-gold tw-big" id="tw-end">เสร็จสิ้น</button></div></div>`;
  }
  function modalHtml(): string {
    if (modal === "abort") return `<div class="tw-mdl"><div class="tw-t">ยกเลิกเทรด</div><div class="tw-c"><div>ยกเลิกการเทรดกับ <b style="color:#8c2a22">${esc(partner)}</b> ?</div><div class="tw-note">ของทั้งหมดจะอยู่ที่เดิม ไม่มีอะไรเสีย</div><div class="tw-mrow"><button class="tw-btn tw-cream" id="tw-mc">กลับไปเทรด</button><button class="tw-btn tw-red" id="tw-mo">ยกเลิกเทรด</button></div></div></div>`;
    if (modal === "qty") { const it = bag.find((x) => x.item === qtyItem); const left = (it?.count ?? 0) - usedOf(qtyItem); return `<div class="tw-mdl"><div class="tw-t">${esc(nameOf(qtyItem))}</div><div class="tw-c"><div>ใส่กี่ชิ้น? <span class="tw-note">(เหลือ ${num(left)})</span></div><input class="tw-inp" id="tw-q" inputmode="numeric" value="1" style="width:100%;margin:0" aria-label="จำนวน"><div class="tw-mrow"><button class="tw-btn tw-cream" id="tw-qall">ทั้งหมด</button><button class="tw-btn tw-gold" id="tw-qok">ใส่</button></div></div></div>`; }
    return "";
  }
  function render() {
    if (stage === "closed") { ov.hidden = true; ov.innerHTML = ""; return; }
    const vipB = d.vip() ? '<span class="tw-vip">👑 VIP</span>' : '<span class="tw-vip tw-no">ไม่ใช่ VIP</span>';
    const body = stage === "gate" ? gateHtml() : stage === "req" ? reqHtml() : stage === "trade" && mine && theirs ? tradeHtml() : stage === "done" && done ? doneHtml() : "";
    // ข้อมูลเทรดยังไม่มา/หาย (เช่น เข้าสถานะเทรดแต่ไม่มี mine/theirs) = ห้ามวาดหน้าต่างว่างเป็นแถบเดียว → แสดงการ์ดรอ + ปุ่มยกเลิกแทน
    const bodyHtml = body || `<div class="tw-card"><div class="tw-req"><div class="tw-spin"></div><h2>กำลังโหลดข้อมูลการเทรด…</h2><p>ถ้าค้างนานให้กดปิดแล้วเปิดเทรดใหม่</p></div></div>`;
    ov.hidden = false;
    ov.innerHTML = `<div class="tw-win" role="dialog" aria-label="เทรด"><div class="tw-inner"><div class="tw-hd"><h1>เทรด <small>· Trade</small></h1><span class="tw-sp"></span>${vipB}<button class="tw-x" id="tw-close" aria-label="ปิด"><img src="/ui/close-button-88.png" alt=""></button></div><div class="tw-body">${bodyHtml}</div><div class="tw-modal" ${modal ? "" : "hidden"}>${modalHtml()}</div><div class="tw-cd" id="tw-cd" hidden></div></div></div>`;
    paintCountdown();
    watchSquash();
    if (modal === "qty") (ov.querySelector("#tw-q") as HTMLInputElement | null)?.select();
  }
  /** วินิจฉัยหน้าต่างเทรดถูกบีบเหลือแถบเดียว (ผู้ใช้เจอใน production แต่จำลองในเครื่องไม่ได้): วาดแล้วเนื้อหาสูง < 120px = ส่งรายละเอียดสถานะ/ขนาด/CSS ไปเก็บ (ครั้งเดียวต่อรอบหน้าเว็บ) */
  let squashSent = false;
  function watchSquash() {
    if (squashSent) return;
    requestAnimationFrame(() => requestAnimationFrame(() => {
      try {
        if (squashSent || ov.hidden) return;
        const body = ov.querySelector<HTMLElement>(".tw-body"); if (!body) return;
        const h = body.getBoundingClientRect().height; if (h >= 120) return;
        squashSent = true;
        const r = (e: Element | null) => (e ? Math.round(e.getBoundingClientRect().height) : -1);
        const cs = (e: Element | null, ...k: string[]) => (e ? k.map((x) => `${x}=${getComputedStyle(e).getPropertyValue(x)}`).join(" ") : "none");
        const w = window as unknown as { __diag?: (s: string) => void; __diagSend?: (k: string) => void };
        w.__diag?.(`trade-squash stage=${stage} mine=${!!mine} theirs=${!!theirs} modal=${modal} bag=${bag.length}`);
        w.__diag?.(`h ov=${r(ov)} win=${r(ov.querySelector(".tw-win"))} inner=${r(ov.querySelector(".tw-inner"))} body=${Math.round(h)} first=${body.firstElementChild?.className}/${r(body.firstElementChild)} n=${body.childElementCount} len=${body.innerHTML.length}`);
        w.__diag?.(`css body ${cs(body, "display", "flex-direction", "height", "max-height", "overflow", "zoom", "transform")}`);
        w.__diag?.(`css win ${cs(ov.querySelector(".tw-win"), "display", "height", "max-height", "min-height", "position", "transform")}`);
        w.__diag?.(`css ov ${cs(ov, "display", "position", "height", "zoom", "transform")} vp=${innerWidth}x${innerHeight}@${devicePixelRatio}`);
        w.__diag?.(`html=${document.documentElement.className.slice(0, 60)} body=${document.body.className.slice(0, 60)}`);
        w.__diagSend?.("crash");
      } catch { /* วินิจฉัยล้ม = ข้าม */ }
    }));
  }
  function paintCountdown() {
    const c = ov.querySelector<HTMLElement>("#tw-cd"); if (!c) return;
    if (!cdDeadline) { c.hidden = true; return; }
    const n = Math.max(0, Math.ceil((cdDeadline - performance.now()) / 1000));
    c.hidden = false; c.innerHTML = `<div>ทั้งสองฝ่ายยืนยันแล้ว · กำลังโอนของ</div><b>${n}</b><div class="tw-note" style="color:#ffd9a0">ถ้าอีกฝ่ายแก้ข้อเสนอหรือปลดล็อก ระบบจะยกเลิกการโอน</div>`;
  }
  function setCountdown(on: boolean) {
    if (on && !cdDeadline) { cdDeadline = performance.now() + TRADE_COUNTDOWN_MS; clearInterval(cdTimer); cdTimer = window.setInterval(paintCountdown, 200); }
    else if (!on) { cdDeadline = 0; clearInterval(cdTimer); }
    paintCountdown();
  }

  // ---------- ส่งข้อเสนอ ----------
  const sendOffer = (stacks: { item: string; qty: number }[], gear: string[], money: number) => d.send({ t: "trade_offer", stacks, gear, money });
  const curOffer = () => ({ stacks: (mine?.stacks ?? []).map((x) => ({ ...x })), gear: (mine?.gear ?? []).map((g) => g.id), money: mine?.money ?? 0 });
  function addStack(item: string, qty: number) {
    const o = curOffer(), it = bag.find((x) => x.item === item); if (!it || qty < 1) return;
    const cur = o.stacks.find((x) => x.item === item);
    const total = Math.min(it.count, (cur?.qty ?? 0) + qty);
    if (cur) cur.qty = total; else { if (o.stacks.length + o.gear.length >= TRADE_MAX_SLOTS) return toast(`ช่องเต็ม (${TRADE_MAX_SLOTS}/${TRADE_MAX_SLOTS})`); o.stacks.push({ item, qty: total }); }
    sendOffer(o.stacks, o.gear, o.money);
  }

  // ---------- เหตุการณ์ ----------
  const close = () => { stage = "closed"; modal = ""; mine = theirs = null; done = null; setCountdown(false); render(); };
  ov.addEventListener("click", (e) => {
    const t = e.target as HTMLElement;
    if (t.closest("#tw-close")) { if (stage === "trade") { modal = "abort"; render(); } else { if (stage === "req") d.send({ t: "trade_cancel" }); close(); } return; }
    if (t.closest("#tw-go")) { stage = "req"; d.send({ t: "trade_request", name: target }); render(); return; }
    if (t.closest("#tw-shop")) { if (d.openMall) { close(); d.openMall(); } else toast("ไปที่ร้านทอง › บัตร VIP"); return; }
    if (t.closest("#tw-cx")) { d.send({ t: "trade_cancel" }); stage = "gate"; render(); return; }
    if (t.closest("#tw-end")) { close(); return; }
    if (t.closest("#tw-abort")) { modal = "abort"; render(); return; }
    if (t.closest("#tw-mc")) { modal = ""; render(); return; }
    if (t.closest("#tw-mo")) { modal = ""; d.send({ t: "trade_cancel" }); return; }
    if (t.closest("#tw-lock")) { d.send({ t: "trade_ready", rev, on: true }); return; }
    if (t.closest("#tw-unlock")) { d.send({ t: "trade_ready", rev, on: false }); return; }
    if (t.closest("#tw-conf")) { d.send({ t: "trade_confirm", rev, on: true }); return; }
    if (t.closest("#tw-qall")) { const it = bag.find((x) => x.item === qtyItem); modal = ""; addStack(qtyItem, (it?.count ?? 0) - usedOf(qtyItem)); render(); return; }
    if (t.closest("#tw-qok")) { const v = Math.floor(Number((ov.querySelector("#tw-q") as HTMLInputElement | null)?.value.replace(/\D/g, "") || 0)); modal = ""; if (v > 0) addStack(qtyItem, v); render(); return; }
    const stackB = t.closest<HTMLElement>("[data-stack]");
    if (stackB && mine && !mine.ready) { const item = stackB.dataset.stack!; const it = bag.find((x) => x.item === item); if (it && it.count - usedOf(item) > 1) { qtyItem = item; modal = "qty"; render(); } else addStack(item, 1); return; }
    const gearB = t.closest<HTMLElement>("[data-gear]");
    if (gearB && mine && !mine.ready) { const o = curOffer(); if (o.stacks.length + o.gear.length >= TRADE_MAX_SLOTS) return toast(`ช่องเต็ม (${TRADE_MAX_SLOTS}/${TRADE_MAX_SLOTS})`); o.gear.push(gearB.dataset.gear!); sendOffer(o.stacks, o.gear, o.money); return; }
    const rm = t.closest<HTMLElement>("[data-rm]");
    if (rm && mine && !mine.ready) {
      const k = rm.dataset.rm!, o = curOffer();
      if (k.startsWith("g:")) o.gear = o.gear.filter((x) => x !== k.slice(2));
      else { const s = o.stacks.find((x) => x.item === k.slice(2)); if (s) { s.qty--; if (s.qty <= 0) o.stacks = o.stacks.filter((x) => x !== s); } }
      sendOffer(o.stacks, o.gear, o.money);
    }
  });
  // กรอกเบี้ย: ส่งเมื่อกด Enter/ออกจากช่อง (ไม่ส่งทุกตัวอักษร)
  ov.addEventListener("input", (e) => { const i = e.target as HTMLInputElement; if (i.id === "tw-mb") { const v = Math.min(d.money(), parseInt(i.value.replace(/\D/g, "")) || 0); i.value = v ? num(v) : ""; } });
  ov.addEventListener("change", (e) => { const i = e.target as HTMLInputElement; if (i.id === "tw-mb" && mine && !mine.ready) { const v = Math.min(d.money(), parseInt(i.value.replace(/\D/g, "")) || 0); const o = curOffer(); if (v !== o.money) sendOffer(o.stacks, o.gear, v); } });
  ov.addEventListener("keydown", (e) => { if (e.key === "Enter" && (e.target as HTMLElement).id === "tw-mb") (e.target as HTMLInputElement).blur(); if (e.key === "Enter" && (e.target as HTMLElement).id === "tw-q") ov.querySelector<HTMLElement>("#tw-qok")?.click(); if (e.key === "Escape" && modal) { modal = ""; render(); e.stopPropagation(); } });

  // ---------- คำเชิญ ----------
  const hideInvite = () => { inviteEl.hidden = true; clearTimeout(inviteTimer); };
  document.addEventListener("net-lost", () => { hideInvite(); if (stage !== "closed") close(); });   // วาป/หลุดการเชื่อมต่อ: server ยกเลิกเทรดแล้ว (แจ้งไป socket เก่าที่ปิดไปแล้ว) · ปิดหน้าต่างเทรดไม่ให้ค้างขั้นเดิม (ตรวจบั๊ก 2026-11-15)
  document.addEventListener("open-trade", ((ev: CustomEvent<{ name?: string }>) => {
    const n = ev.detail?.name?.trim(); if (!n) return;
    if (stage === "trade" || stage === "req") { ov.hidden = false; return; }
    target = n; stage = "gate"; modal = ""; render();
  }) as EventListener);

  return {
    setInventory(items: InvItem[]) { bag = items; if (stage === "trade") render(); },
    enabled: () => tradeOn,
    handle(m: ServerMsg) {
      if (m.t === "trade_daily") { dailyLeft = m.left; tradeOn = true; document.documentElement.dataset.trade = "1"; if (stage === "gate") render(); }
      else if (m.t === "trade_invite") {
        inviteEl.innerHTML = `<div class="tw-t">คำขอเทรด</div><div class="tw-c"><div><b style="color:#8c2a22">${esc(m.from)}</b> ขอเทรดกับคุณ</div><div style="display:flex;gap:10px"><button class="tw-btn tw-red" id="tw-no">ปฏิเสธ</button><button class="tw-btn tw-green" id="tw-yes">รับ</button></div></div>`;
        inviteEl.hidden = false; clearTimeout(inviteTimer); inviteTimer = window.setTimeout(hideInvite, m.ttlMs);
        inviteEl.querySelector("#tw-yes")!.addEventListener("click", () => { hideInvite(); d.send({ t: "trade_respond", accept: true }); });
        inviteEl.querySelector("#tw-no")!.addEventListener("click", () => { hideInvite(); d.send({ t: "trade_respond", accept: false }); });
      } else if (m.t === "trade_state") {
        hideInvite();
        partner = m.partner; target = m.partner; rev = m.rev; mine = m.mine; theirs = m.theirs; if (m.dailyLeft !== undefined) dailyLeft = m.dailyLeft; if (m.feePct !== undefined) feePct = m.feePct;
        const first = stage !== "trade"; stage = "trade"; if (first) modal = "";
        setCountdown(m.countdownEnd !== undefined);
        const keep = ov.querySelector("#tw-mb") === document.activeElement;   // กำลังพิมพ์เบี้ยอยู่ ไม่วาดทับ
        if (!keep) render(); else paintCountdown();
      } else if (m.t === "trade_closed") {
        hideInvite(); setCountdown(false); modal = "";
        if (m.reason === "done" && mine && theirs) { done = { mine, theirs, fee: myFee() }; stage = "done"; render(); }
        else { const was = stage; stage = "closed"; mine = theirs = null; render(); if (was !== "closed") toast(CLOSED[m.reason] ?? "ปิดการเทรด"); }
      } else if (m.t === "trade_error") {
        toast(TRADE_ERRORS[m.code] ?? "ทำไม่ได้");
        if (stage === "req") { stage = "gate"; render(); }
      }
    },
    destroy() { clearInterval(cdTimer); ov.remove(); toastEl.remove(); inviteEl.remove(); },
  };
}
export type TradeUi = ReturnType<typeof createTradeUi>;
