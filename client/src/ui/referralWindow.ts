// หน้าต่างชวนเพื่อน (แพ็กดีไซน์ referral_ui 2026-11-03 · ภาพ /ui/referral/ + กรอบ/ปุ่มชุดเดียวกับ /ui/friends2/)
// ข้อมูลทั้งหมดมาจาก server (ref_state) · client ส่งแค่ความตั้งใจ: ref_open / ref_code / ref_bind / ref_claim
// ชื่อผู้เล่น/โค้ดทุกจุดใส่ด้วย textContent หรือ value (ไม่ใช้ innerHTML กับข้อมูลผู้เล่น) · คลาสขึ้นต้น rf- (กันชน CSS กลาง)
import "./referralWindow.css";
import {
  REF_BIND_DAYS, REF_ERR_TEXT, REF_NEED_THB, REF_RENAME_DAYS, REF_REWARD_INVITEE, REF_REWARD_REFERRER, REF_TOPUP_DAYS,
  normRefCode, refCodeError, refLink, type RefClientMsg, type RefFriendView, type RefReward, type RefServerMsg, type RefView,
} from "../../../shared/referral";
import { ITEMS } from "../../../shared/items";
import { fitWindow } from "./fitWindow";

export interface ReferralDeps {
  send(m: RefClientMsg): boolean;
  /** ข้อความแจ้งนอกหน้าต่าง (แชทระบบ) */
  toast?(text: string): void;
  onBadge?(n: number): void;
}
export interface ReferralWindow { open(): void; close(): void; toggle(): void; isOpen(): boolean; handle(m: RefServerMsg): void; el: HTMLElement }

const R = "/ui/referral/", F = "/ui/friends2/";
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = "", text?: string) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const fmt = (n: number) => Math.max(0, Math.round(n)).toLocaleString("en-US");
const dateTh = (ms: number) => new Date(ms).toLocaleDateString("th-TH", { timeZone: "Asia/Bangkok", day: "numeric", month: "short" });
const daysLeft = (until: number, now: number) => Math.max(0, Math.ceil((until - now) / 86_400_000));
const PERSON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 12.2a4.2 4.2 0 1 0 0-8.4 4.2 4.2 0 0 0 0 8.4zM4 20.6c0-4.2 3.6-6.4 8-6.4s8 2.2 8 6.4" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>';
const ICON_FB = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M13.5 21v-7.5h2.6l.4-3h-3V8.6c0-.9.3-1.5 1.5-1.5h1.6V4.4c-.3 0-1.2-.1-2.3-.1-2.3 0-3.8 1.4-3.8 3.9v2.3H8v3h2.5V21z"/></svg>';
const ICON_LINE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 3.5c-5 0-9 3.2-9 7.2 0 3.6 3.2 6.6 7.5 7.1.3.1.7.2.8.5.1.2.1.6 0 .9l-.1.8c0 .2-.2.9.8.5s5.3-3.1 7.2-5.4c1.3-1.4 1.9-2.9 1.9-4.4 0-4-4-7.2-9-7.2z"/></svg>';
const ICON_DC = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M19.3 5.3A16.5 16.5 0 0 0 15.2 4l-.5 1a15 15 0 0 0-5.4 0L8.8 4a16.5 16.5 0 0 0-4.1 1.3C2.1 9.2 1.4 13 1.8 16.7a16.6 16.6 0 0 0 5 2.5l1.1-1.7a10.7 10.7 0 0 1-1.7-.8l.4-.3a11.8 11.8 0 0 0 10.8 0l.4.3c-.5.3-1.1.6-1.7.8l1.1 1.7a16.5 16.5 0 0 0 5-2.5c.5-4.3-.8-8-2.9-11.4zM8.7 14.5c-1 0-1.8-.9-1.8-2s.8-2 1.8-2 1.8.9 1.8 2-.8 2-1.8 2zm6.6 0c-1 0-1.8-.9-1.8-2s.8-2 1.8-2 1.8.9 1.8 2-.8 2-1.8 2z"/></svg>';

/** ชื่อของรางวัล (ใช้ในข้อความแจ้ง) */
export const rewardText = (r: RefReward): string => [...(r.gold > 0 ? [`ทอง ${fmt(r.gold)}`] : []), ...r.items.map((i) => `${ITEMS[i.item]?.name.replace(/ \(ผูกตัวละคร\)$/, "") ?? i.item} ×${i.qty}`)].join(" · ");

/** ช่องรางวัลเล็ก (ภาพ + จำนวน) */
function rewardCells(r: RefReward): HTMLElement[] {
  const cell = (img: string, qty: string, title: string, gold = false) => {
    const c = el("span", `rf-rc${gold ? " gold" : ""}`); c.title = title;
    const i = el("img"); i.src = img; i.alt = ""; i.draggable = false;
    c.append(i, el("b", "", qty)); return c;
  };
  const out: HTMLElement[] = [];
  if (r.gold > 0) out.push(cell(`${R}icon_gold_bar.webp`, fmt(r.gold), `ทอง ${fmt(r.gold)}`, true));
  for (const i of r.items) out.push(cell(`${R}${ITEMS[i.item]?.dropTicket ? "card_drop" : "card_exp"}.webp`, `x${i.qty}`, `${ITEMS[i.item]?.name ?? i.item} ×${i.qty}`));
  return out;
}

const avatarMiss = new Set<string>();
function avatar(id: string): HTMLElement {
  const a = el("span", "rf-av"); a.setAttribute("aria-hidden", "true");
  const ic = el("span", "rf-avi"); ic.innerHTML = PERSON; a.appendChild(ic);
  if (id && !avatarMiss.has(id)) {
    const img = el("img"); img.alt = ""; img.decoding = "async"; img.draggable = false;
    img.addEventListener("load", () => a.classList.add("pic"));
    img.addEventListener("error", () => { avatarMiss.add(id); img.remove(); });
    img.src = `/api/avatar/${encodeURIComponent(id)}`;
    a.appendChild(img);
  }
  return a;
}

/** กล่องหัวข้อ (panel.webp 9-slice) · คืน [กล่อง, เนื้อใน, ข้อความขวา] */
function panel(title: string, right = ""): [HTMLElement, HTMLElement, HTMLElement] {
  const p = el("section", "rf-pn");
  const h = el("div", "rf-pn-h"); const r = el("span", "rf-pn-r", right);
  h.append(el("b", "", title), r);
  const body = el("div", "rf-pn-b");
  p.append(h, body);
  return [p, body, r];
}

/** ป้ายสถานะ (b_wait / b_claim / b_done) */
function statusBtn(st: RefFriendView["st"], onClaim: () => void, busy: boolean): HTMLElement {
  if (st === "claim") {
    const b = el("button", "rf-st claim", "รับรางวัล"); b.type = "button"; b.disabled = busy;
    b.addEventListener("click", onClaim); return b;
  }
  const t = st === "done" ? "รับแล้ว" : st === "expired" ? "หมดเวลา" : st === "void" ? "ไม่นับ" : "รอเติม";
  const s = el("span", `rf-st ${st === "done" ? "done" : "wait"}${st === "void" || st === "expired" ? " off" : ""}`, t);
  if (st === "void") s.title = "บัญชีในเครื่องหรือ IP เดียวกันไม่นับ";
  if (st === "expired") s.title = `เติมไม่ครบ ฿${REF_NEED_THB} ภายใน ${REF_TOPUP_DAYS} วันหลังผูกโค้ด`;
  return s;
}
function progress(thb: number): HTMLElement {
  const w = el("div", "rf-prog");
  w.appendChild(el("span", "rf-prog-t", `เติมแล้ว ฿${fmt(Math.min(thb, 99_999))} / ฿${REF_NEED_THB}`));
  const tr = el("span", "rf-track"), fi = el("span", "rf-fill");
  fi.style.width = `${Math.min(100, (thb / REF_NEED_THB) * 100)}%`;
  tr.appendChild(fi); w.appendChild(tr);
  return w;
}

export function createReferralWindow(d: ReferralDeps): ReferralWindow {
  const root = el("section", "rf"); root.id = "referral-window"; root.hidden = true; root.setAttribute("role", "dialog"); root.setAttribute("aria-label", "ชวนเพื่อน");
  const plaque = el("div", "rf-plaque", "ชวนเพื่อน");
  const x = el("button", "rf-x"); x.type = "button"; x.setAttribute("aria-label", "ปิด");
  const sc = el("div", "rf-in");
  const toastEl = el("div", "rf-toast"); toastEl.setAttribute("aria-live", "polite");
  root.append(plaque, x, sc, toastEl);
  document.body.appendChild(root);
  // สูงไม่เกินจอเกมจริง (ไม่ใช่ 100vh): หักส่วนป้ายชื่อที่ยื่นเหนือกรอบ + ระยะขอบ ให้ป้าย/ปุ่มปิด/ขอบล่างอยู่ในจอเสมอ · จอเตี้ย < 640 = ย่อ hero/ขั้นตอน
  fitWindow(root, { margin: () => (matchMedia("(max-height: 520px)").matches ? 36 : matchMedia("(max-width: 560px)").matches ? 64 : 66), short: 640 });

  // ---------- 1) Hero ----------
  const hero = el("div", "rf-hero");
  const heroImg = el("img", "rf-hero-img"); heroImg.src = `${R}hero.webp`; heroImg.alt = ""; heroImg.draggable = false;
  const ht = el("div", "rf-hero-t");
  ht.append(el("h2", "", "ชวนเพื่อนมาลุยสยาม รับทองฟรี!"));
  const hp = el("p"); hp.append("เพื่อนเข้าเกมผ่านลิงก์หรือโค้ดของคุณ แล้วเติมทองครบ ", el("b", "", `฿${REF_NEED_THB}`), " ทั้งคุณและเพื่อนกดรับรางวัลได้ทันที · ชวนได้ไม่จำกัดคน");
  ht.appendChild(hp);
  const rw = el("div", "rf-rw");
  const box = (title: string, r: RefReward) => { const b = el("div", "rf-rwb"); const cells = el("div", "rf-rwc"); cells.append(...rewardCells(r)); b.append(el("small", "", title), cells); return b; };
  rw.append(box("คุณได้ (ต่อเพื่อน 1 คน)", REF_REWARD_REFERRER), box("เพื่อนได้", REF_REWARD_INVITEE));
  ht.appendChild(rw);
  hero.append(heroImg, ht);

  // ---------- 2) ขั้นตอน ----------
  const steps = el("div", "rf-steps");
  const STEPS: [string, string, string][] = [["step1", "ส่งลิงก์หรือโค้ด", "แชร์ทาง Facebook LINE Discord"], ["step2", "เพื่อนเข้าเกม", `กดลิงก์หรือกรอกโค้ดใน ${REF_BIND_DAYS} วัน`], ["step3", `เพื่อนเติมครบ ฿${REF_NEED_THB}`, "กดรับรางวัลทั้งสองคน"]];
  STEPS.forEach(([img, t, s], i) => {
    if (i) { const a = el("img", "rf-arrow"); a.src = `${R}arrow.webp`; a.alt = ""; a.draggable = false; steps.appendChild(a); }
    const c = el("div", `rf-step ${img}`); c.style.setProperty("--img", `url(${R}${img}.webp)`);
    c.append(el("i", "rf-num", String(i + 1)), el("b", "", t), el("small", "", s));
    steps.appendChild(c);
  });

  // ---------- 3) ลิงก์และโค้ด ----------
  const [pLink, bLink] = panel("ลิงก์และโค้ดชวนเพื่อนของคุณ", "ใช้ได้ทั้งสองแบบ");
  const linkIn = el("input", "rf-input"); linkIn.readOnly = true; linkIn.setAttribute("aria-label", "ลิงก์ชวนเพื่อน");
  const codeIn = el("input", "rf-input rf-code"); codeIn.maxLength = 12; codeIn.autocomplete = "off"; codeIn.spellcheck = false; codeIn.setAttribute("aria-label", "โค้ดของคุณ"); codeIn.enterKeyHint = "done";
  codeIn.setAttribute("autocapitalize", "characters");
  const copyLink = el("button", "rf-btn red", "คัดลอกลิงก์"); copyLink.type = "button";
  const codeBtn = el("button", "rf-btn", "คัดลอกโค้ด"); codeBtn.type = "button";
  const row = (label: string, chipEl: HTMLInputElement, btn: HTMLButtonElement) => { const r = el("div", "rf-lrow"); const c = el("span", "rf-chip"); c.appendChild(chipEl); r.append(el("label", "rf-lbl", label), c, btn); return r; };
  const codeHint = el("p", "rf-hint");
  const codeErr = el("p", "rf-err"); codeErr.setAttribute("aria-live", "polite");
  const share = el("div", "rf-share");
  const shareBtn = (cls: string, icon: string, label: string, fn: () => void) => { const b = el("button", `rf-sh ${cls}`); b.type = "button"; b.innerHTML = icon; b.appendChild(el("span", "", label)); b.addEventListener("click", fn); return b; };
  share.append(
    shareBtn("fb", ICON_FB, "แชร์ Facebook", () => openOut(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(link())}`)),
    shareBtn("line", ICON_LINE, "ส่งใน LINE", () => openOut(`https://line.me/R/msg/text/?${encodeURIComponent(shareText())}`)),
    shareBtn("dc", ICON_DC, "ส่งใน Discord", () => void copy(shareText(), null, "คัดลอกข้อความแล้ว วางในแชท Discord ได้เลย")),
  );
  bLink.append(row("ลิงก์", linkIn, copyLink), row("โค้ดของคุณ", codeIn, codeBtn), codeHint, codeErr, share);

  // ---------- 4) มีโค้ดจากเพื่อน? + กติกา ----------
  const two = el("div", "rf-two");
  const [pBind, bBind, bindRight] = panel("มีโค้ดจากเพื่อน?", "ใช้ได้ 1 ครั้ง");
  const [pRule, bRule] = panel("กติกา");
  const ul = el("ul", "rf-rules");
  for (const t of [`ยอดเติมของเพื่อนนับรวมทุกแพ็ก ภายใน ${REF_TOPUP_DAYS} วันหลังผูกโค้ด`, "ชวนตัวเองหรือบัญชีในเครื่อง/IP เดียวกันไม่นับ", `เพื่อนผูกผู้แนะนำได้ 1 คน ภายใน ${REF_BIND_DAYS} วันแรกที่เริ่มเล่น ผูกแล้วเปลี่ยนไม่ได้`, `เพื่อนเติมครบ ฿${REF_NEED_THB} แล้ว กดรับรางวัลได้ที่หน้านี้ทั้งผู้ชวนและเพื่อน`, "บัตร x2 EXP / x2 ดรอป ใช้ได้ใบละ 1 วัน (นับเวลาออนไลน์) ผูกกับตัวละครที่กดรับ"]) ul.appendChild(el("li", "", t));
  bRule.appendChild(ul);
  two.append(pBind, pRule);

  // ---------- 5) เพื่อนที่ชวนมา ----------
  const [pFr, bFr, frRight] = panel("เพื่อนที่ชวนมา", "0 คน");
  const stats = el("div", "rf-stats");
  const stat = (img: string, label: string) => { const s = el("div", "rf-sc"); s.style.setProperty("--img", `url(${R}${img}.webp)`); const n = el("b", "", "0"); s.append(el("small", "", label), n); stats.appendChild(s); return n; };
  const nCount = stat("sc1", "ชวนมาแล้ว"), nDone = stat("sc2", "เติมครบแล้ว"), nGold = stat("sc3", "ทองที่ได้รับ");
  const list = el("div", "rf-list");
  bFr.append(stats, list);

  const loading = el("p", "rf-loading", "กำลังโหลด...");
  sc.append(hero, steps, loading, pLink, two, pFr);

  // ---------- สถานะ ----------
  let view: RefView | null = null, busy = false, codeDirty = false, toastT = 0;
  const link = () => (view ? refLink(view.code) : "");
  const shareText = () => `มาเล่น Siam Legends Online ด้วยกัน! กดลิงก์นี้หรือกรอกโค้ด ${view?.code ?? ""} ตอนเริ่มเล่น ${link()}`;
  const toast = (t: string) => { toastEl.textContent = t; toastEl.classList.add("s"); clearTimeout(toastT); toastT = window.setTimeout(() => toastEl.classList.remove("s"), 2600); };
  const send = (m: RefClientMsg) => { if (d.send(m)) return true; toast("ยังไม่ได้เชื่อมต่อเซิร์ฟเวอร์ ลองใหม่อีกครั้ง"); return false; };
  function openOut(url: string) { const w = window.open(url, "_blank", "noopener"); if (!w) void copy(link(), linkIn); }
  /** คัดลอก: clipboard ไม่ได้ = เลือกข้อความในช่องให้กดคัดลอกเอง */
  async function copy(text: string, input: HTMLInputElement | null, okText = "คัดลอกแล้ว") {
    if (!text) return;
    try { await navigator.clipboard.writeText(text); toast(okText); return; } catch { /* ใช้วิธีเลือกข้อความ */ }
    if (input) {
      input.focus(); input.select(); input.setSelectionRange(0, input.value.length);
      let done = false; try { done = document.execCommand("copy"); } catch { /* ไม่รองรับ */ }
      toast(done ? okText : "เลือกข้อความให้แล้ว กดค้างเพื่อคัดลอก");
    } else toast("คัดลอกไม่ได้ในเครื่องนี้");
  }
  copyLink.addEventListener("click", () => void copy(link(), linkIn, "คัดลอกลิงก์แล้ว"));
  codeIn.addEventListener("input", () => {
    const v = normRefCode(codeIn.value).replace(/[^A-Z0-9]/g, "").slice(0, 12);
    if (codeIn.value !== v) codeIn.value = v;
    codeDirty = !!view && v !== view.code; codeErr.textContent = ""; paintCodeBtn();
  });
  codeIn.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); codeBtn.click(); } });
  codeBtn.addEventListener("click", () => {
    if (!view) return;
    if (!codeDirty) { void copy(view.code, codeIn, "คัดลอกโค้ดแล้ว"); return; }
    const c = normRefCode(codeIn.value), e = refCodeError(c);
    if (e) { codeErr.textContent = e; return; }
    if (view.changeAt > view.now) { codeErr.textContent = `เปลี่ยนโค้ดได้อีกครั้ง ${dateTh(view.changeAt)}`; return; }
    void confirmBox(`เปลี่ยนโค้ดเป็น ${c}?`, `เปลี่ยนได้ ${REF_RENAME_DAYS} วันครั้ง · ลิงก์และโค้ดเก่ายังใช้ได้`).then((y) => { if (y && send({ t: "ref_code", code: c })) { busy = true; paint(); } });
  });
  function paintCodeBtn() {
    codeBtn.textContent = codeDirty ? "บันทึกโค้ด" : "คัดลอกโค้ด";
    codeBtn.classList.toggle("save", codeDirty);
    codeBtn.disabled = busy;
  }

  /** หน้าต่างยืนยันในกรอบ (เปลี่ยนโค้ด) */
  function confirmBox(title: string, text: string): Promise<boolean> {
    return new Promise((resolve) => {
      const ov = el("div", "rf-dlg-ov");
      const b = el("div", "rf-dlg"); b.setAttribute("role", "alertdialog"); b.setAttribute("aria-label", title);
      const r = el("div", "rf-dlg-b");
      const no = el("button", "rf-btn red", "ยกเลิก"); no.type = "button";
      const yes = el("button", "rf-btn", "ยืนยัน"); yes.type = "button";
      r.append(no, yes); b.append(el("b", "rf-dlg-h", title), el("p", "", text), r); ov.appendChild(b); root.appendChild(ov);
      const done = (v: boolean) => { ov.remove(); resolve(v); };
      no.addEventListener("click", () => done(false)); yes.addEventListener("click", () => done(true));
      ov.addEventListener("pointerdown", (e) => { if (e.target === ov) done(false); });
      yes.focus();
    });
  }

  // มีโค้ดจากเพื่อน?
  const bindIn = el("input", "rf-input rf-code"); bindIn.maxLength = 12; bindIn.placeholder = "กรอกโค้ดเพื่อน"; bindIn.autocomplete = "off"; bindIn.spellcheck = false; bindIn.setAttribute("aria-label", "โค้ดจากเพื่อน"); bindIn.setAttribute("autocapitalize", "characters");
  const bindBtn = el("button", "rf-btn red", "ยืนยัน"); bindBtn.type = "button";
  const bindChip = el("span", "rf-chip"); bindChip.appendChild(bindIn);
  const bindRow = el("div", "rf-brow"); bindRow.append(bindChip, bindBtn);
  const bindInfo = el("p", "rf-hint");
  const bindErr = el("p", "rf-err"); bindErr.setAttribute("aria-live", "polite");
  const mineRow = el("div", "rf-mine");
  bBind.append(bindRow, bindInfo, bindErr, mineRow);
  bindIn.addEventListener("input", () => { const v = normRefCode(bindIn.value).replace(/[^A-Z0-9]/g, "").slice(0, 12); if (bindIn.value !== v) bindIn.value = v; bindErr.textContent = ""; });
  bindIn.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); bindBtn.click(); } });
  bindBtn.addEventListener("click", () => {
    const c = normRefCode(bindIn.value), e = refCodeError(c);
    if (e) { bindErr.textContent = e; return; }
    if (view && c === view.code) { bindErr.textContent = REF_ERR_TEXT.SELF; return; }
    if (send({ t: "ref_bind", code: c })) { busy = true; paint(); }
  });

  function friendRow(f: RefFriendView): HTMLElement {
    const r = el("div", `rf-row st-${f.st}`);
    r.appendChild(avatar(f.id));
    const main = el("div", "rf-main");
    main.append(el("span", "rf-nm", f.name), el("span", "rf-sub", `Lv.${f.level} · เข้าเกม ${dateTh(f.boundAt)}`));
    r.append(main, progress(f.thb), statusBtn(f.st, () => { if (send({ t: "ref_claim", side: "referrer", id: f.id })) { busy = true; paint(); } }, busy));
    r.title = `${f.name} · Lv.${f.level}`;
    return r;
  }

  function paint() {
    const v = view;
    loading.hidden = !!v;
    for (const n of [pLink, two, pFr]) n.hidden = !v;
    if (!v) return;
    const now = v.now;
    linkIn.value = refLink(v.code);
    if (!codeDirty && document.activeElement !== codeIn) codeIn.value = v.code;
    if (codeDirty && codeIn.value === v.code) codeDirty = false;
    codeHint.textContent = `ตั้งโค้ดเองได้ ใช้ A-Z กับ 0-9 ยาว 4 ถึง 12 ตัว · เปลี่ยนได้ ${REF_RENAME_DAYS} วันครั้ง${v.changeAt > now ? ` (ครั้งถัดไป ${dateTh(v.changeAt)})` : ""} · ลิงก์และโค้ดเก่ายังใช้ได้`;
    paintCodeBtn();
    // ผูกโค้ด
    const m = v.mine;
    mineRow.replaceChildren();
    if (m.st !== "none") {
      bindIn.value = m.code ?? ""; bindIn.disabled = true; bindBtn.disabled = true; bindRow.classList.add("off");
      bindRight.textContent = "ผูกแล้ว";
      bindInfo.replaceChildren("ผูกกับ ", el("b", "", m.name ?? "ผู้เล่น"), " แล้ว", m.boundAt ? ` · ${dateTh(m.boundAt)}` : "");
      const reward = el("small", "rf-mine-r", `เติมครบ ฿${REF_NEED_THB} ภายใน ${REF_TOPUP_DAYS} วันหลังผูก รับ ${rewardText(REF_REWARD_INVITEE)}`);
      mineRow.append(progress(m.thb), statusBtn(m.st, () => { if (send({ t: "ref_claim", side: "invitee" })) { busy = true; paint(); } }, busy), reward);
    } else if (m.canBind) {
      bindIn.disabled = busy; bindBtn.disabled = busy; bindRow.classList.remove("off"); bindRight.textContent = "ใช้ได้ 1 ครั้ง";
      bindInfo.textContent = `เหลือเวลากรอกอีก ${daysLeft(m.bindUntil, now)} วัน · เติมครบ ฿${REF_NEED_THB} รับ ${rewardText(REF_REWARD_INVITEE)}`;
    } else {
      bindIn.value = ""; bindIn.disabled = true; bindBtn.disabled = true; bindRow.classList.add("off"); bindRight.textContent = "หมดเวลา";
      bindInfo.textContent = `กรอกโค้ดเพื่อนได้เฉพาะ ${REF_BIND_DAYS} วันแรกที่เริ่มเล่น`;
    }
    // เพื่อน
    frRight.textContent = `${fmt(v.count)} คน`;
    nCount.textContent = fmt(v.count); nDone.textContent = fmt(v.qualified); nGold.textContent = fmt(v.gold);
    list.replaceChildren(...(v.friends.length ? v.friends.map(friendRow) : [el("p", "rf-empty", "ยังไม่มีเพื่อนที่ชวนมา แชร์ลิงก์ด้านบนได้เลย")]));
  }

  const onKey = (e: KeyboardEvent) => {
    if (e.key !== "Escape" || root.hidden) return;
    e.stopImmediatePropagation(); e.preventDefault();
    const dlg = root.querySelector(".rf-dlg-ov"); if (dlg) { dlg.remove(); return; }
    close();
  };
  function open() {
    if (!root.hidden) return;
    root.hidden = false; codeDirty = false; codeErr.textContent = ""; bindErr.textContent = "";
    paint();
    send({ t: "ref_open" });
    document.addEventListener("keydown", onKey, true);
  }
  function close() { if (root.hidden) return; root.hidden = true; root.querySelector(".rf-dlg-ov")?.remove(); document.removeEventListener("keydown", onKey, true); }
  x.addEventListener("click", close);

  const errText = (code: string, until?: number) => (code === "COOLDOWN" && until ? `เปลี่ยนโค้ดได้อีกครั้ง ${dateTh(until)}` : REF_ERR_TEXT[code] ?? "ทำรายการไม่สำเร็จ");
  return {
    el: root, open, close, isOpen: () => !root.hidden, toggle: () => (root.hidden ? open() : close()),
    handle(msg) {
      if (msg.t === "ref_state") {
        view = msg.s; busy = false; paint();
        d.onBadge?.(view.friends.filter((f) => f.st === "claim").length + (view.mine.st === "claim" ? 1 : 0));
        return;
      }
      if (msg.t === "ref_ok") {
        busy = false;
        if (msg.kind === "code") { codeDirty = false; toast(`ตั้งโค้ดเป็น ${msg.code ?? ""} แล้ว`); }
        else if (msg.kind === "bind") { bindErr.textContent = ""; toast("ผูกโค้ดเพื่อนแล้ว"); d.toast?.(`ผูกโค้ดเพื่อน ${msg.code ?? ""} แล้ว · เติมครบ ฿${REF_NEED_THB} ภายใน ${REF_TOPUP_DAYS} วัน รับรางวัลที่หน้าชวนเพื่อน`); }
        else if (msg.reward) { const t = `ได้รับ ${rewardText(msg.reward)}`; toast(t); d.toast?.(`ชวนเพื่อน: ${t}`); }
        paint(); return;
      }
      if (msg.t === "ref_err") {
        busy = false;
        const t = errText(msg.code, msg.until);
        if (root.hidden) { paint(); return; }
        if (["BAD_FORMAT", "BAD_WORD", "TAKEN", "SAME", "COOLDOWN"].includes(msg.code)) codeErr.textContent = t;
        else if (["NOT_FOUND", "SELF", "BOUND", "TOO_LATE", "SAME_DEVICE"].includes(msg.code) && view?.mine.st === "none") bindErr.textContent = t;
        else toast(t);
        paint();
      }
    },
  };
}
