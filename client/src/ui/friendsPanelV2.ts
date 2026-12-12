// หน้าต่างเพื่อน ดีไซน์ใหม่ (friends_ui 2026-11-03 · ภาพ /ui/friends2/) — ใช้แทนหน้าตา fx เดิมเมื่อ ?friendsui ไม่ได้ปิด
// ระบบเดิมทั้งหมด (ขอ/รับ/ปฏิเสธ/ลบเพื่อน · ผู้เล่นในแมพ · ชวนปาร์ตี้ · กระซิบ · ปิดกั้น/เลิกปิดกั้น) ส่งข้อความเดิม · เพิ่ม: เมนู ⋯ (ดูโปรไฟล์/ส่งของขวัญ/ลบ/ปิดกั้น พร้อมหน้าต่างยืนยัน)
// รูปโปรไฟล์ = GET /api/avatar/<user id> (ไม่มี = ไอคอนคน) · ชื่อผู้เล่นทุกจุดใส่ด้วย textContent (ไม่ใช้ innerHTML กับชื่อ)
// คลาสทั้งหมดขึ้นต้น fq- (กันชน CSS กลาง) · CSS อยู่ friendsUiFx.css
import { PARTY_INVITE_TTL_MS } from "../../../shared/chatConfig";
import type { ChatClientMsg, ClientMsg, FriendState, FriendView, PartyView } from "../../../shared/protocol";
import { badgeText, checkFriendName, cooldownLeft, friendErrorText, partyInviteState, relationOf } from "./friendsModel";
import { fitWindow } from "./fitWindow";

export interface FriendsPanelV2Deps {
  myId: string;
  myName: string;
  send(m: ChatClientMsg): boolean;
  toast(text: string): void;
  getState(): FriendState | null;
  getParty(): PartyView | null;
  getMyMap(): string | null;
  mapNameOf(id: string | null): string;
  nearby(): string[];
  isDisabled(): boolean;
  onOpenChange?(open: boolean): void;
  blocks?(): readonly { account: string; name?: string }[];
  unblock?(account: string): void;
  whisper?(name: string): void;
  /** ปิดกั้น (ระบบแชทเดิม chat_block ด้วยชื่อ) */
  block?(name: string): void;
  /** ส่งข้อความเข้าเกม (socket แมพ) สำหรับส่งของขวัญจากร้านทอง · ไม่มี = ซ่อนปุ่มของขวัญ */
  gameSend?(m: ClientMsg): boolean;
}

const UI = "/ui/friends2/";
const NOT_CONNECTED = "แชทยังไม่เชื่อมต่อ ลองใหม่อีกครั้ง";
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = "", text?: string) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const SVG = (p: string, vb = "0 0 24 24") => `<svg viewBox="${vb}" aria-hidden="true" focusable="false">${p}</svg>`;
const IC = {
  person: SVG('<path d="M12 12.2a4.2 4.2 0 1 0 0-8.4 4.2 4.2 0 0 0 0 8.4zM4 20.6c0-4.2 3.6-6.4 8-6.4s8 2.2 8 6.4" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>'),
  gift: SVG('<path d="M4 10h16v3H4zM5.5 13h13v7h-13zM12 10v10" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/><path d="M12 10c-1.2-3.4-4.8-4.6-5.6-2.6C5.7 9 8.4 10 12 10zm0 0c1.2-3.4 4.8-4.6 5.6-2.6.7 1.6-2 2.6-5.6 2.6z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>'),
  ok: SVG('<path d="M5 12.5l4.4 4.3L19 7.4" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>'),
  no: SVG('<path d="M6.5 6.5l11 11M17.5 6.5l-11 11" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/>'),
  heart: SVG('<path d="M12 20.5S3.5 15.2 3.5 9.1C3.5 6.3 5.6 4.3 8.1 4.3c1.7 0 3.1.9 3.9 2.3.8-1.4 2.2-2.3 3.9-2.3 2.5 0 4.6 2 4.6 4.8 0 6.1-8.5 11.4-8.5 11.4z" fill="currentColor"/>'),
  block: SVG('<circle cx="12" cy="12" r="7.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M6.8 6.8l10.4 10.4" stroke="currentColor" stroke-width="1.8"/>'),
};
/** ป้ายอาชีพ (ชื่อสั้น + สีประจำอาชีพ) */
const CLS: Record<string, [string, string]> = { muay: ["นักมวย", "#a8231c"], twinblade: ["ดาบคู่", "#2c7a37"], gun: ["ปืน", "#1f58a8"], shaman: ["หมอผี", "#5e3796"], mage: ["นักบุญ", "#a87a14"] };
/** "ออนไลน์ล่าสุด X ก่อน" */
export function agoText(seen: number, now: number): string {
  const m = Math.max(1, Math.floor((now - seen) / 60_000));
  if (m < 60) return `${m} นาที`;
  const h = Math.floor(m / 60); if (h < 24) return `${h} ชม.`;
  const d = Math.floor(h / 24); if (d < 30) return `${d} วัน`;
  const mo = Math.floor(d / 30); return mo < 12 ? `${mo} เดือน` : `${Math.floor(mo / 12)} ปี`;
}

// รูปโปรไฟล์: จำผลต่อ id (ไม่มีรูป = ไม่ยิงซ้ำทุกครั้งที่วาดใหม่)
const avatarMiss = new Set<string>();
export function avatarEl(id: string | null, grey: boolean, cls = "fq-av"): HTMLElement {
  const a = el("span", `${cls}${grey ? " grey" : ""}`); a.setAttribute("aria-hidden", "true");
  const ic = el("span", "fq-avi"); ic.innerHTML = IC.person; a.appendChild(ic);
  if (id && !avatarMiss.has(id)) {
    const img = el("img"); img.alt = ""; img.decoding = "async"; img.draggable = false;
    img.addEventListener("load", () => a.classList.add("pic"));
    img.addEventListener("error", () => { avatarMiss.add(id); img.remove(); });
    img.src = `/api/avatar/${encodeURIComponent(id)}`;
    a.appendChild(img);
  }
  return a;
}

type Tab = "friends" | "requests" | "blocked";
const TABS: { id: Tab; label: string; img: string }[] = [{ id: "friends", label: "เพื่อน", img: "f" }, { id: "requests", label: "คำขอ", img: "r" }, { id: "blocked", label: "ปิดกั้น", img: "b" }];
const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

export function createFriendsPanelV2(d: FriendsPanelV2Deps) {
  const root = el("section", "fq"); root.id = "friends-panel"; root.hidden = true; root.setAttribute("role", "dialog"); root.setAttribute("aria-label", "เพื่อน");
  const plaque = el("div", "fq-plaque", "เพื่อน");
  const x = el("button", "fq-x"); x.type = "button"; x.setAttribute("aria-label", "ปิด");
  const inner = el("div", "fq-in");
  const tabs = el("div", "fq-tabs"); tabs.setAttribute("role", "tablist");
  const tabBtns = new Map<Tab, { b: HTMLButtonElement; cnt: HTMLElement }>();
  let tab: Tab = "friends";
  for (const t of TABS) {
    const b = el("button", "fq-tab"); b.type = "button"; b.dataset.tab = t.id; b.setAttribute("role", "tab");
    b.style.setProperty("--on", `url(${UI}tab_${t.img}_on.webp)`); b.style.setProperty("--off", `url(${UI}tab_${t.img}_off.webp)`);
    const cnt = el("span", "fq-cnt"); cnt.hidden = true;
    b.append(el("span", "fq-tl", t.label), cnt);
    b.addEventListener("click", () => { if (tab === t.id) return; tab = t.id; closeMenu(); applyTab(); render(true); scroller.scrollTop = 0; });
    tabs.appendChild(b); tabBtns.set(t.id, { b, cnt });
  }
  const off = el("p", "fq-off", "ระบบเพื่อนยังไม่เปิดให้ใช้งาน"); off.hidden = true;
  const form = el("form", "fq-search"); form.noValidate = true;
  const chip = el("span", "fq-chip");
  const input = el("input", "fq-input"); input.type = "text"; input.maxLength = 16; input.autocomplete = "off"; input.spellcheck = false; input.enterKeyHint = "send";
  input.placeholder = "พิมพ์ชื่อผู้เล่น..."; input.setAttribute("aria-label", "ค้นหา หรือพิมพ์ชื่อตัวละครที่จะขอเป็นเพื่อน");
  chip.appendChild(input);
  const go = el("button", "fq-btn fq-go", "เพิ่มเพื่อน"); go.type = "submit";
  form.append(chip, go);
  const err = el("small", "fq-err"); err.setAttribute("aria-live", "polite");
  const secHead = el("div", "fq-hd");   // หัวข้อส่วนแรก (รายชื่อเพื่อน / คำขอ / ปิดกั้น) สูงคงที่ ไม่เลื่อนไปกับรายการ
  const scroller = el("div", "fq-scroll");
  // แถบล่าง: ตามต้นแบบ footer_fix/friends_footer.html (แพ็กรอบ 4) 3 ชิ้น .l (เหรียญ+เด็ก+เมฆ) / .m (ยืด) / .r (หัวกนก)
  const foot = el("div", "ffoot");
  const fl = el("div", "l"), coin = el("div", "cnt", "0"), fm = el("div", "m"), ftx = el("div", "txt");
  const ft1 = el("div", "t1"), track = el("div", "trk"), fill = el("i"), ft2 = el("div", "t2", "แตะชื่อผู้เล่นในเกมหรือในแชทเพื่อเพิ่มเพื่อนได้เหมือนกัน");
  fl.appendChild(coin); track.appendChild(fill); ftx.append(ft1, track, ft2); fm.appendChild(ftx); foot.append(fl, fm, el("div", "r"));
  const top = el("div", "fq-top"); top.append(tabs, form);   // จอเตี้ย: แท็บกับช่องค้นหาอยู่แถวเดียวกัน
  inner.append(top, off, err, secHead, scroller, foot);
  root.append(plaque, x, inner);
  document.body.appendChild(root);
  fitWindow(root, { margin: 64 });   // สูงไม่เกินจอเกมจริง (ui/fitWindow.ts) หักป้ายชื่อ/ปุ่มปิดที่ยื่นเหนือกรอบ

  function applyTab() {
    root.dataset.tab = tab;
    for (const [id, t] of tabBtns) { t.b.setAttribute("aria-selected", String(id === tab)); t.b.classList.toggle("on", id === tab); }
  }
  applyTab();

  const partySent: Record<string, number> = {};
  const requested = new Set<string>();   // ผู้เล่นในแมพที่กด "ขอเป็นเพื่อน" ไปแล้ว (แสดง "ส่งคำขอแล้ว")
  let sig = "", timer = 0;
  const send = (m: ChatClientMsg) => { if (d.send(m)) return true; d.toast(NOT_CONNECTED); return false; };

  // ---------- ค้นหา / ขอเป็นเพื่อน ----------
  const filterText = () => input.value.trim().toLowerCase();
  function tryRequest(raw: string): boolean {
    const st = d.getState();
    const c = checkFriendName(raw, d.myName, st);
    if (!c.ok) { err.textContent = c.reason; return false; }
    if ((d.blocks?.() ?? []).some((b) => b.name && same(b.name, c.name))) { err.textContent = "ผู้เล่นนี้อยู่ในรายการปิดกั้น เลิกปิดกั้นก่อนจึงขอเป็นเพื่อนได้"; return false; }
    if (st && st.friends.length >= st.max) { err.textContent = friendErrorText("FRIEND_LIMIT"); return false; }
    err.textContent = "";
    return send({ t: "friend_request", name: c.name });
  }
  form.addEventListener("submit", (e) => { e.preventDefault(); if (tryRequest(input.value)) { input.value = ""; render(true); } });
  input.addEventListener("input", () => { if (err.textContent) err.textContent = ""; render(true); });

  // ---------- ชิ้นส่วน ----------
  const rbtn = (cls: string, label: string, fn: () => void, html?: string) => {
    const b = el("button", `fq-rb ${cls}`); b.type = "button"; b.setAttribute("aria-label", label); b.title = label;
    if (html) b.innerHTML = html;
    b.addEventListener("click", (ev) => { ev.stopPropagation(); fn(); });
    return b;
  };
  const head = (left: string, right: string) => { const h = el("div", "fq-bar"); h.append(el("b", "", left), el("span", "", right)); return h; };
  const empty = (text: string) => el("p", "fq-empty", text);
  /** ยังไม่มีเพื่อน: ภาพเล็ก (คน 2 ช่อง + หัวใจเต้น) + คำแนะนำ + ปุ่มชวนเพื่อนมาเล่น */
  function noFriends(): HTMLElement {
    const box = el("div", "fq-none");
    const art = el("div", "fq-none-art"); art.setAttribute("aria-hidden", "true");
    const p1 = el("span", "fq-none-p"), p2 = el("span", "fq-none-p ghost"), heart = el("span", "fq-heart");
    p1.innerHTML = IC.person; p2.innerHTML = IC.person; heart.innerHTML = IC.heart;
    art.append(p1, p2, heart);
    const b = el("button", "fq-btn fq-invite", "ชวนเพื่อนมาเล่น"); b.type = "button";
    b.addEventListener("click", openInvite);
    box.append(art, el("b", "fq-none-t", "ยังไม่มีเพื่อน"), el("p", "fq-none-h", "พิมพ์ชื่อด้านบนแล้วกด \"เพิ่มเพื่อน\" หรือชวนเพื่อนมาเล่นรับทองฟรี"), b);
    return box;
  }
  /** ค้นหาแล้วไม่เจอ (ชื่อใส่ด้วย textContent = escape แล้ว) */
  function noMatch(name: string): HTMLElement {
    const box = el("div", "fq-none fq-nomatch");
    box.append(el("b", "fq-none-t", `ไม่พบผู้เล่นชื่อ "${name}"`), el("p", "fq-none-h", "กด \"เพิ่มเพื่อน\" เพื่อส่งคำขอถึงชื่อนี้"));
    return box;
  }
  /** หน้าต่างชวนเพื่อน: โมดูลที่เปิดหน้าต่างนี้ฟัง "open-invite-friends" แล้วตั้ง detail.handled = true · ยังไม่มีใครฟัง = "เร็ว ๆ นี้" */
  function openInvite() {
    const detail = { handled: false };
    document.dispatchEvent(new CustomEvent("open-invite-friends", { detail }));
    if (!detail.handled) d.toast("เร็ว ๆ นี้");
  }
  function card(o: { id: string | null; name: string; online: boolean; cls?: string; level?: number; sub?: string; where?: string; dot?: boolean }): { row: HTMLElement; acts: HTMLElement } {
    const row = el("div", `fq-card ${o.online ? "on" : "off"}`);
    if (o.id) row.dataset.id = o.id;
    row.appendChild(avatarEl(o.id, !o.online));
    const main = el("div", "fq-main");
    main.appendChild(el("span", "fq-nm", o.name));
    const l2 = el("span", "fq-l2");
    const c = o.cls ? CLS[o.cls] : undefined;
    if (c) { const bd = el("span", "fq-cls", c[0]); bd.style.background = c[1]; l2.appendChild(bd); }
    if (o.level !== undefined) l2.appendChild(el("span", "fq-lv", `Lv.${o.level}`));
    if (o.where !== undefined) {
      const w = el("span", "fq-where"); if (o.level !== undefined) w.appendChild(el("i", "fq-sep", "·"));
      if (o.dot) w.appendChild(el("i", "fq-dot"));
      w.appendChild(el("span", "", o.where)); l2.appendChild(w);
    }
    if (o.sub) { if (o.level !== undefined) l2.appendChild(el("i", "fq-sep", "·")); l2.appendChild(el("span", "fq-sub", o.sub)); }
    main.appendChild(l2);
    const acts = el("div", "fq-acts");
    row.append(main, acts);
    return { row, acts };
  }

  // ---------- เมนู ⋯ ----------
  let menu: HTMLElement | null = null;
  function closeMenu() { menu?.remove(); menu = null; document.removeEventListener("pointerdown", outside, true); }
  const outside = (ev: Event) => { if (menu && !menu.contains(ev.target as Node)) closeMenu(); };
  function openMenu(anchor: HTMLElement, f: FriendView) {
    closeMenu();
    const m = el("div", "fq-menu"); m.setAttribute("role", "menu");
    const item = (label: string, fn: () => void, opt: { danger?: boolean; disabled?: boolean; title?: string } = {}) => {
      const b = el("button", `fq-mi${opt.danger ? " dg" : ""}`, label); b.type = "button"; b.setAttribute("role", "menuitem"); b.disabled = !!opt.disabled; if (opt.title) b.title = opt.title;
      b.addEventListener("click", () => { closeMenu(); fn(); }); m.appendChild(b);
    };
    const inv = partyInviteState(f, d.getParty(), d.myId);
    item("ดูโปรไฟล์", () => document.dispatchEvent(new CustomEvent("open-profile", { detail: { name: f.name } })));
    if (d.whisper) item("กระซิบ", () => d.whisper?.(f.name), { disabled: !f.online, title: f.online ? "" : "เพื่อนออฟไลน์" });
    item("เชิญเข้าปาร์ตี้", () => invite(f), { disabled: inv.disabled, title: inv.reason });
    if (d.gameSend) item("ส่งของขวัญ (มอลล์)", () => openGift(f));
    m.appendChild(el("hr", "fq-mhr"));
    item("ลบเพื่อน", () => confirmBox({ title: "ลบเพื่อน", text: `ลบ ${f.name} ออกจากรายชื่อเพื่อน?`, ok: "ลบเพื่อน", danger: true }).then((y) => { if (y) send({ t: "friend_remove", id: f.id }); }), { danger: true });
    if (d.block) item("ปิดกั้น", () => confirmBox({ title: "ปิดกั้นผู้เล่น", text: `ปิดกั้น ${f.name}? จะไม่เห็นแชทและคำเชิญปาร์ตี้จากผู้เล่นนี้ (เลิกปิดกั้นได้ที่แท็บปิดกั้น)`, ok: "ปิดกั้น", danger: true }).then((y) => { if (y) d.block?.(f.name); }), { danger: true });
    document.body.appendChild(m); menu = m;
    const r = anchor.getBoundingClientRect(), mr = m.getBoundingClientRect();
    let top = r.bottom + 4; if (top + mr.height > innerHeight - 6) top = Math.max(6, r.top - mr.height - 4);
    m.style.left = `${Math.max(6, Math.min(r.right - mr.width, innerWidth - mr.width - 6))}px`; m.style.top = `${top}px`;
    setTimeout(() => { if (menu === m) document.addEventListener("pointerdown", outside, true); }, 0);
    (m.querySelector("button:not(:disabled)") as HTMLButtonElement | null)?.focus();
  }
  function invite(f: FriendView) {
    if (send({ t: "party_invite", name: f.name })) { partySent[f.id] = Date.now(); render(true); }
  }
  function openGift(f: FriendView) {
    if (!d.gameSend) return;
    void import("./friendGift").then((g) => g.openFriendGift({ to: { id: f.id, name: f.name }, gameSend: d.gameSend!, toast: d.toast })).catch(() => d.toast("เปิดหน้าส่งของขวัญไม่ได้ ลองใหม่อีกครั้ง"));
  }

  // ---------- วาด ----------
  function friendCard(f: FriendView, now: number): HTMLElement {
    const where = f.online ? (f.map ? d.mapNameOf(f.map) || "ออนไลน์" : "กำลังย้ายแมพ") : f.seen ? `ออนไลน์ล่าสุด ${agoText(f.seen, now)}ก่อน` : "ออฟไลน์";
    const { row, acts } = card({ id: f.id, name: f.name, online: f.online, cls: f.cls, level: f.level, where, dot: f.online });
    row.title = `${f.name} · Lv.${f.level} · ${where}`;
    if (d.whisper) { const w = rbtn("fq-img fq-wh", `กระซิบถึง ${f.name}`, () => d.whisper?.(f.name)); w.style.setProperty("--img", `url(${UI}b_chat.webp)`); w.disabled = !f.online; acts.appendChild(w); }
    if (d.gameSend) acts.appendChild(rbtn("fq-red fq-gift", `ส่งของขวัญให้ ${f.name}`, () => openGift(f), IC.gift));
    const inv = partyInviteState(f, d.getParty(), d.myId), cd = cooldownLeft(partySent, f.id, now, PARTY_INVITE_TTL_MS) > 0;
    const pb = rbtn("fq-img fq-party", cd ? `เชิญ ${f.name} แล้ว` : `ชวน ${f.name} เข้าปาร์ตี้`, () => invite(f)); pb.style.setProperty("--img", `url(${UI}b_party.webp)`);
    pb.disabled = inv.disabled || cd; if (inv.reason) pb.title = `${inv.label} (${inv.reason})`;
    acts.appendChild(pb);
    const mb = rbtn("fq-img fq-more", `เพิ่มเติม: ${f.name}`, () => {}); mb.style.setProperty("--img", `url(${UI}b_more.webp)`); mb.setAttribute("aria-haspopup", "menu");
    mb.addEventListener("click", () => openMenu(mb, f));
    acts.appendChild(mb);
    return row;
  }
  function render(force = false) {
    const st = d.getState(), now = Date.now(), disabled = d.isDisabled(), q = filterText();
    for (const k of Object.keys(partySent)) if (cooldownLeft(partySent, k, now, PARTY_INVITE_TTL_MS) <= 0) delete partySent[k];
    const blocks = d.blocks?.() ?? [];
    const nearRaw = d.nearby();
    const party = d.getParty();
    const minute = Math.floor(now / 60_000);   // "ออนไลน์ล่าสุด" เปลี่ยนทุกนาที
    const s = [tab, q, disabled, JSON.stringify(st), nearRaw.join("|"), Object.keys(partySent).sort().join(","), [...requested].join(","), party ? `${party.leader}:${party.members.map((m) => m.id).join(",")}` : "-", d.getMyMap() ?? "", blocks.map((b) => `${b.account}:${b.name ?? ""}`).join(","), minute].join("#");
    off.hidden = !disabled;
    if (!force && s === sig) return;
    sig = s;
    const max = st?.max ?? 50, nF = st?.friends.length ?? 0, ni = st?.incoming.length ?? 0;
    const rc = tabBtns.get("requests")!.cnt; rc.hidden = ni === 0; rc.textContent = ni > 99 ? "99+" : String(ni);
    coin.textContent = String(nF); ft1.textContent = `เพื่อน ${nF} / ${max}`; fill.style.width = `${Math.min(100, Math.round((nF / Math.max(1, max)) * 100))}%`;
    const match = (name: string) => !q || name.toLowerCase().includes(q);
    const kids: HTMLElement[] = [];
    let hd: HTMLElement;
    if (tab === "friends") {
      const fr = (st?.friends ?? []).slice().sort((a, b) => Number(b.online) - Number(a.online) || a.name.localeCompare(b.name, "th"));
      const nOn = fr.filter((f) => f.online).length;
      hd = head("รายชื่อเพื่อน", `ออนไลน์ ${nOn} คน`);
      const shown = fr.filter((f) => match(f.name));
      if (!st) kids.push(empty("กำลังโหลดรายชื่อเพื่อน..."));
      else if (!shown.length && q) kids.push(noMatch(input.value.trim()));
      else if (!fr.length) kids.push(noFriends());
      else kids.push(...shown.map((f) => friendCard(f, now)));
      // ผู้เล่นในแมพนี้ (ขอเป็นเพื่อนได้)
      const seenN = new Set<string>(), near: string[] = [];
      for (const raw of nearRaw) {
        const n = (raw ?? "").trim(), k = n.toLowerCase();
        if (!n || same(n, d.myName) || seenN.has(k)) continue;
        const rel = relationOf(st, n);
        if (rel === "friend" || rel === "incoming") continue;
        seenN.add(k); near.push(n);
      }
      near.sort((a, b) => a.localeCompare(b, "th"));
      const nearShown = near.filter(match).slice(0, 30);
      kids.push(head("ผู้เล่นในแมพนี้", `${near.length} คน`));
      if (!nearShown.length) kids.push(empty(near.length ? "ไม่พบชื่อที่ค้นหาในแมพนี้" : "ไม่มีผู้เล่นอื่นในแมพนี้ตอนนี้ ลองไปที่นครสุวรรณ"));
      else for (const n of nearShown) {
        const sent = relationOf(st, n) === "sent" || requested.has(n.toLowerCase());
        const { row, acts } = card({ id: null, name: n, online: true, sub: "อยู่ในแมพนี้" });
        const b = el("button", "fq-btn fq-add", sent ? "ส่งคำขอแล้ว" : "ขอเป็นเพื่อน"); b.type = "button"; b.disabled = sent || disabled;
        b.setAttribute("aria-label", sent ? `ส่งคำขอถึง ${n} แล้ว` : `ขอ ${n} เป็นเพื่อน`);
        b.addEventListener("click", () => { if (tryRequest(n)) { requested.add(n.toLowerCase()); render(true); } });
        acts.appendChild(b); kids.push(row);
      }
    } else if (tab === "requests") {
      const inc = (st?.incoming ?? []).filter((r) => match(r.name)), outs = (st?.outgoing ?? []).filter((r) => match(r.name));
      hd = head("คำขอเป็นเพื่อน", `${ni} คำขอ`);
      if (!inc.length) kids.push(empty(ni ? "ไม่พบชื่อที่ค้นหา" : "ยังไม่มีคำขอเป็นเพื่อน"));
      for (const r of inc) {
        const { row, acts } = card({ id: r.id, name: r.name, online: true, level: r.level, sub: "อยากเป็นเพื่อนกับคุณ" });
        acts.append(rbtn("fq-red fq-ok", `รับ ${r.name} เป็นเพื่อน`, () => send({ t: "friend_accept", id: r.id }), IC.ok), rbtn("fq-red fq-no", `ปฏิเสธคำขอของ ${r.name}`, () => send({ t: "friend_decline", id: r.id }), IC.no));
        kids.push(row);
      }
      if ((st?.outgoing.length ?? 0) > 0) {
        kids.push(head("คำขอที่ส่งไป", `${st!.outgoing.length} / ${st!.outgoingMax}`));
        for (const r of outs) {
          const { row, acts } = card({ id: r.id, name: r.name, online: false, level: r.level, sub: "รอเขาตอบรับ" });
          acts.append(rbtn("fq-red fq-no", `ยกเลิกคำขอถึง ${r.name}`, () => send({ t: "friend_remove", id: r.id }), IC.no));
          kids.push(row);
        }
      }
      kids.push(empty("คำขอจะหมดอายุเองถ้าไม่ตอบภายใน 14 วัน"));
    } else {
      const bl = blocks.filter((b) => match(b.name || ""));
      hd = head("ผู้เล่นที่ปิดกั้น", `${blocks.length} คน`);
      if (!bl.length) kids.push(empty(blocks.length ? "ไม่พบชื่อที่ค้นหา" : "ยังไม่มีผู้เล่นที่ปิดกั้น (ปิดกั้นได้จากเมนู ⋯ ของเพื่อน หรือเมนูชื่อผู้เล่นในแชท)"));
      for (const b of bl) {
        const nm = b.name || "ผู้เล่น";
        const { row, acts } = card({ id: b.account, name: nm, online: false, sub: "ไม่เห็นแชทและคำเชิญปาร์ตี้ของผู้นี้" });
        const u = el("button", "fq-btn fq-unblock", "เลิกปิดกั้น"); u.type = "button"; u.setAttribute("aria-label", `เลิกปิดกั้น ${nm}`);
        u.addEventListener("click", () => d.unblock?.(b.account));
        acts.appendChild(u); kids.push(row);
      }
    }
    secHead.replaceChildren(hd);
    scroller.replaceChildren(...kids);
  }

  const onResize = () => closeMenu();
  window.addEventListener("resize", onResize);
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== "Escape" || root.hidden || document.querySelector(".fq-dlg-ov, .fg-ov")) return;
    e.stopImmediatePropagation(); e.preventDefault();
    if (menu) closeMenu(); else close();
  };
  function open() {
    if (!root.hidden) return;
    root.hidden = false; d.onOpenChange?.(true);
    d.send({ t: "friend_list" });
    render(true);
    document.addEventListener("keydown", onKey, true);
    timer = window.setInterval(() => render(), 1000);
  }
  function close() {
    if (root.hidden) return;
    root.hidden = true; clearInterval(timer); timer = 0; closeMenu(); document.removeEventListener("keydown", onKey, true); d.onOpenChange?.(false);
  }
  x.addEventListener("click", close);
  return {
    toggle(): boolean { if (root.hidden) open(); else close(); return !root.hidden; },
    isOpen: () => !root.hidden,
    refresh() { if (!root.hidden) render(); },
    onResult(ok: boolean, text: string) { if (!root.hidden) { err.textContent = ok ? "" : text; render(true); } },
    destroy() { close(); window.removeEventListener("resize", onResize); root.remove(); },
    el: root,
    badge: (st: FriendState | null) => badgeText(st),
  };
}

/** หน้าต่างยืนยัน (กรอบ panel.webp) · คืน true = ตกลง */
export function confirmBox(o: { title: string; text: string; ok: string; cancel?: string; danger?: boolean }): Promise<boolean> {
  return new Promise((resolve) => {
    const ov = el("div", "fq-dlg-ov"); ov.setAttribute("role", "presentation");
    const box = el("div", "fq-dlg"); box.setAttribute("role", "alertdialog"); box.setAttribute("aria-modal", "true"); box.setAttribute("aria-label", o.title);
    const h = el("div", "fq-dlg-h", o.title), p = el("p", "fq-dlg-t", o.text);
    const row = el("div", "fq-dlg-b");
    const no = el("button", "fq-btn fq-cancel", o.cancel ?? "ยกเลิก"); no.type = "button";
    const yes = el("button", `fq-btn ${o.danger ? "fq-danger" : "fq-go"}`, o.ok); yes.type = "button";
    row.append(no, yes); box.append(h, p, row); ov.appendChild(box); document.body.appendChild(ov);
    const done = (v: boolean) => { document.removeEventListener("keydown", key, true); ov.remove(); resolve(v); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopImmediatePropagation(); e.preventDefault(); done(false); } };
    document.addEventListener("keydown", key, true);
    no.addEventListener("click", () => done(false)); yes.addEventListener("click", () => done(true));
    ov.addEventListener("pointerdown", (e) => { if (e.target === ov) done(false); });
    yes.focus();
  });
}
