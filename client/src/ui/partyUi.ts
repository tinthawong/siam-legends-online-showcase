// UI ปาตี้ (ขั้น A2): กรอบสมาชิก + ป๊อปอัปคำเชิญ + เมนูแตะผู้เล่น + ข้อความ EXP ปาตี้ลอย · ตามภาพ art/ref/social/Party.png
// โหลดด้วย dynamic import จาก chat.ts เฉพาะเมื่อ ?party=1 (ไม่อยู่ใน main chunk) · สถานะจริงอยู่ที่ server — ที่นี่แค่แสดงผลและส่งความตั้งใจ (ตัวตนผู้ส่งเป็นของ socket เสมอ)
import { roomLabel } from "../channel";
import "./partyUi.css";
import "./partyUiFx.css";
import { PARTY_MAX } from "../../../shared/chatConfig";
import { compactObstacles, compactPartySlot, pickSlot } from "./partyLayout";
import { createPartyFinder } from "./partyFinder";
import { MAPS } from "../../../shared/map";
import type { ChatClientMsg, ChatServerMsg, PartyView } from "../../../shared/protocol";
import {
  addInvite, canInvite, frameHint, inviteCountdown, liveInvites, memberRows, menuItems, partyErrorText, partyExpText,
  reconcileVitals, stashVitals, type InviteEntry, type MenuItem, type MenuKey, type SelfVitals, type VitalsEntry,
} from "./partyModel";

export interface PartyUiDeps {
  myId: string;
  /** ชื่อตัวละครเรา + ผู้เล่นอื่นในแมพนี้ (ใช้ในแผง "ปาร์ตี้" จากปุ่มเมนู) */
  myName: string;
  nearby(): string[];
  send(m: ChatClientMsg): boolean;
  toast(text: string): void;
  /** หน้าตาใหม่ตามดีไซน์ (?friendsui=0 = หน้าตาเดิม) */
  fx?: boolean;
}

const SVG = (d: string, size = 22) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ICON: Record<MenuKey | "leader" | "kick" | "friend" | "walk", string> = {
  whisper: SVG('<path d="M4 5h16v11H10l-5 4v-4H4z"/>'),
  invite: SVG('<path d="M9 12a4 4 0 100-8 4 4 0 000 8zM2 21c0-4 3-6 7-6s7 2 7 6M19 7v6M16 10h6"/>'),
  block: SVG('<path d="M4 9v6h4l5 4V5L8 9zM17 9l4 6M21 9l-4 6"/>'),
  report: SVG('<path d="M5 21V4M5 4h13l-3 4 3 4H5"/>'),
  leader: SVG('<path d="M3 18l-1-11 5 4 5-8 5 8 5-4-1 11z"/>'),
  kick: SVG('<path d="M9 12a4 4 0 100-8 4 4 0 000 8zM2 21c0-4 3-6 7-6s7 2 7 6M17 8l5 5M22 8l-5 5"/>'),
  friend: SVG('<path d="M12 21s-8-5.2-8-11a4.5 4.5 0 018-2.8A4.5 4.5 0 0120 10c0 5.8-8 11-8 11z"/>'),
  walk: SVG('<path d="M12 21s-6-6.3-6-11a6 6 0 0112 0c0 4.7-6 11-6 11z"/><circle cx="12" cy="10" r="2.2"/>'),
};
const EXIT_ICON = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 4H5v16h5M14 8l4 4-4 4M18 12H9"/></svg>';
const PERSON = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c0-4 4-6 8-6s8 2 8 6"/></svg>';
const CROWN = '<svg class="pt-crown" width="18" height="18" viewBox="0 0 24 24" fill="#e8bb5c" stroke="#5e1519" stroke-width="1.4" stroke-linejoin="round" aria-hidden="true"><path d="M3 18l-1-11 5 4 5-8 5 8 5-4-1 11z"/></svg>';

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = "", text?: string) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const mapNameOf = (id: string | null) => roomLabel(id, (m) => MAPS[m]?.name ?? "");   // id = ชื่อห้อง (แมพ หรือ แมพ~ช่อง)

export function createPartyUi(d: PartyUiDeps) {
  const fx = !!d.fx;
  const frame = el("section", fx ? "fx" : ""); frame.id = "party-ui"; frame.hidden = true; frame.setAttribute("aria-label", "สมาชิกปาตี้");
  const inv = el("div", fx ? "fx" : ""); inv.id = "party-inv"; inv.hidden = true; inv.setAttribute("role", "alertdialog"); inv.setAttribute("aria-label", "คำเชิญปาตี้");
  document.body.append(frame, inv);

  let party: PartyView | null = null;
  let myMap: string | null = null;
  const FOLD_KEY = "party-fold";
  let folded = (() => { try { return localStorage.getItem(FOLD_KEY) === "1"; } catch { return false; } })();   // จำสถานะพับข้ามรอบ
  let acceptInvites = true;               // ตรงกับ server (ในหน่วยความจำของ hub) · รีเซ็ตเมื่อ /chat ต่อใหม่
  let invites: InviteEntry[] = [];
  let timer = 0;
  let menu: HTMLElement | null = null;
  let sig = "";
  let self: SelfVitals | null = null;                       // HP/เลเวลของเราจากสถานะตัวละครในเกม (แถวของเราใช้ค่านี้)
  const stash = new Map<string, VitalsEntry>();            // party_vitals ที่เก็บไว้ตาม id (มาก่อน party_state ได้)
  const settingBoxes = new Set<HTMLInputElement>();

  // ---------------- วางกรอบใต้การ์ดตัวละคร (ไม่ทับ HUD เดิม) ----------------
  /** วางกรอบด้วยตัวเลือกที่ตั้งเดียวกับแผงเควส (partyLayout.pickSlot): คอลัมน์ซ้ายใต้การ์ด/เมนูเหรียญ/มินิแมพ ถ้าไม่พอ (จอแนวนอน) ไปแถบขวาของเมนู — หลบจอยสติ๊ก/ปุ่มโจมตี/แชท */
  const isCompact = () => document.body.classList.contains("compact-hud");
  /** HUD มือถือกะทัดรัด (?compacthud): กรอบเล็กใต้ป้ายเควส · สูงรวม ≤ ~18% ของจอแนวตั้ง · แถวสมาชิก 18–32px ตามที่ว่าง · วางไม่ได้เลย = ถอยไปทางเดิม */
  const CP_HEAD = 26, CP_GAP = 2, CP_HINT = 26, CP_ROW_MIN = 18, CP_ROW_MAX = 32, CP_ROW_MAX_LEAD = 38, CP_PORTRAIT_PCT = 0.18, CP_WIDTH = 184;
  const iAmLeaderNow = () => !!party && party.leader === d.myId;
  function placeCompact(): boolean {
    const n = frame.querySelectorAll(".pt-mem").length, hint = frame.querySelector(".pt-hint.lead") ? CP_HINT + CP_GAP : 0;
    const gapOf = (row: number) => (row < 26 ? 1 : CP_GAP);   // แถวเตี้ย (.pt-tight) ช่องว่างระหว่างแถว 1px
    const body = (row: number) => (folded ? 0 : n * row + n * gapOf(row) + hint), full = (row: number) => CP_HEAD + body(row);
    const cap = innerHeight > innerWidth ? Math.floor(innerHeight * CP_PORTRAIT_PCT) : Math.floor(innerHeight * 0.6);
    const rowMax = iAmLeaderNow() ? CP_ROW_MAX_LEAD : CP_ROW_MAX;   // หัวหน้า: แถวกดได้ → สูงสุดมากขึ้นเมื่อที่ว่างพอ (พื้นที่กด = แถว + ช่องว่าง → 40px ที่ 38px)
    const rowFor = (h: number) => { const per = Math.floor((h - CP_HEAD - hint) / Math.max(1, n)); return Math.max(CP_ROW_MIN, Math.min(rowMax, per - CP_GAP >= 26 ? per - CP_GAP : per - 1)); };
    const want = Math.min(cap, full(rowMax));
    frame.style.maxHeight = "none"; frame.style.width = `${Math.min(CP_WIDTH, innerWidth - 16)}px`;
    frame.style.left = "0px"; frame.style.top = "0px";
    const slot = compactPartySlot(Math.min(CP_WIDTH, innerWidth - 16), Math.min(want, full(rowFor(want))), CP_HEAD + (folded ? 0 : CP_ROW_MIN + 1));
    if (!slot) return false;
    const h = Math.min(cap, slot.avail), row = rowFor(h);
    frame.style.setProperty("--pt-row", `${row}px`); frame.classList.toggle("pt-tight", row < 26);
    frame.style.left = `${slot.left}px`; frame.style.top = `${slot.top}px`; frame.style.width = `${slot.width}px`;
    frame.style.maxHeight = `${Math.max(CP_HEAD, Math.min(h, full(row)))}px`;
    return true;
  }
  let cSig = "";
  const compactSig = () => !isCompact() || frame.hidden ? "" : `${innerWidth}x${innerHeight}|${compactObstacles().map((r) => r.map(Math.round).join(",")).join(";")}`;
  function place() {
    if (isCompact() && placeCompact()) { cSig = compactSig(); return; }
    frame.classList.remove("pt-tight"); frame.style.removeProperty("--pt-row");
    frame.style.maxHeight = "none"; frame.style.width = ""; frame.style.left = "0px"; frame.style.top = "0px";
    const need = Math.ceil(frame.scrollHeight);   // ความสูงเต็มของเนื้อหา
    const slot = pickSlot(Math.min(276, innerWidth - 136), Math.min(need, 140), [], 96);   // ยอมลดเหลือ 96 (เนื้อหาเลื่อนในกรอบ) เมื่อที่ว่างข้างปุ่มแชทที่พับอยู่ไม่พอเต็ม
    frame.style.left = `${Math.round(slot.left)}px`; frame.style.top = `${Math.round(slot.top)}px`;
    frame.style.width = `${Math.round(slot.mode === "band" ? Math.min(276, slot.width) : Math.min(276, innerWidth - 136))}px`;
    frame.style.maxHeight = `${Math.max(96, Math.floor(slot.maxBottom - slot.top))}px`;
  }
  let own = false;
  const watchTimer = window.setInterval(() => { if (frame.hidden || !isCompact() || own) return; const s = compactSig(); if (s !== cSig) { place(); pokeLayout(); } }, 400);   // ป้ายเควส/แชทขยับ → วางกรอบใหม่ (แผงเควสไม่หลบกรอบนี้แล้ว กรอบหลบแผงเควสเอง)
  const onResize = () => { if (own) return; place(); };
  window.addEventListener("resize", onResize);
  window.addEventListener("chatmodechange", onResize);
  window.addEventListener("hud-badges-change", onResize);   // ป้าย VIP/กิจกรรมใต้การ์ดโผล่/ย้าย → กรอบวางใหม่   // แชทพับ/เปิด → กรอบวางใหม่ (หลบกล่องแชท/ปุ่มแชท)
  /** แจ้งแผงเควสให้จัดที่ใหม่ (มันหลบ #party-ui อยู่แล้วตอนคำนวณ) เมื่อขนาดกรอบเปลี่ยน */
  function pokeLayout() {
    const s = frame.hidden ? "" : `${frame.offsetWidth}x${frame.offsetHeight}`;
    if (s === sig) return; sig = s;
    own = true; try { window.dispatchEvent(new Event("resize")); } finally { own = false; }
  }

  // ---------------- กรอบสมาชิก ----------------
  function renderFrame() {
    frame.hidden = !party;
    if (!party) { frame.replaceChildren(); pokeLayout(); return; }
    frame.classList.toggle("pt-fold", folded);
    const rb = el("div", "pt-rb");
    const title = el("button", "pt-title", `${folded ? "▸" : "▾"} ปาตี้ · ${party.members.length} / ${PARTY_MAX}`); title.type = "button";
    title.setAttribute("aria-expanded", String(!folded)); title.title = folded ? "แตะเพื่อขยาย" : "แตะเพื่อพับ";
    title.onclick = () => { folded = !folded; try { localStorage.setItem(FOLD_KEY, folded ? "1" : "0"); } catch { /* ข้าม */ } renderFrame(); };
    const leave = el("button", "pt-leave"); leave.type = "button"; leave.setAttribute("aria-label", "ออกจากปาตี้");
    if (fx) { leave.innerHTML = EXIT_ICON; leave.appendChild(el("span", "", "ออก")); } else leave.textContent = "ออก";
    leave.onclick = () => { if (!d.send({ t: "party_leave" })) d.toast("แชทยังไม่เชื่อมต่อ ลองใหม่อีกครั้ง"); };
    rb.append(title, leave);
    const kids: HTMLElement[] = [rb];
    const iAmLeader = party.leader === d.myId;
    for (const r of memberRows(party, d.myId, myMap, mapNameOf, self)) {
      const can = !r.isMe;   // ทุกคนกดสมาชิกได้ (เดินไปหา) · หัวหน้ามีโอนหัวหน้า/ไล่ออกเพิ่ม
      const row = el(can ? "button" : "div", `pt-mem${r.isMe ? " me" : ""}${r.noExp ? " far" : ""}${can ? " can" : ""}${!r.online ? " off" : ""}${r.down ? " dn" : ""}`);
      if (row instanceof HTMLButtonElement) { row.type = "button"; row.setAttribute("aria-label", iAmLeader ? `${r.name} · เดินไปหา โอนหัวหน้า หรือไล่ออก` : `${r.name} · เดินไปหา`); }
      row.dataset.id = r.id; row.title = r.tip;
      const sock = el("span", "pt-sock"); sock.innerHTML = PERSON + (r.isLeader ? CROWN : "");
      const info = el("span", "pt-info");
      const l1 = el("span", "pt-l1"); l1.append(el("span", "pt-nm", r.isMe ? "คุณ" : r.name));
      if (r.otherMap && r.mapName) l1.append(el("span", "pt-tag", r.mapName)); else l1.append(el("span", "pt-lv", r.level ? `Lv.${r.level}` : ""));
      const hp = el("span", "pt-hp"); const fill = el("i"); fill.style.width = `${r.hpPct}%`; hp.appendChild(fill);
      info.append(l1, hp, el("span", "pt-sub", r.sub));
      row.append(sock, info);
      if (can) row.onclick = () => memberMenu(r.id, r.name, row);
      kids.push(row);
    }
    kids.push(el("div", `pt-hint${iAmLeader ? " lead" : ""}`, frameHint(party, d.myId)));   // .lead: HUD กะทัดรัดซ่อนข้อความนี้ ยกเว้นเป็นหัวหน้า
    frame.replaceChildren(...kids);
    place();   // วัดความสูงเนื้อหาจริงหลังสร้างแถวแล้ว
    pokeLayout();
  }

  // ---------------- เมนูกระดาษ (ใช้ทั้งเมนูผู้เล่นและเมนูสมาชิก) ----------------
  function closeMenu() { menu?.remove(); menu = null; document.removeEventListener("pointerdown", outside, true); document.removeEventListener("keydown", onKey, true); }
  const outside = (ev: Event) => { if (menu && !menu.contains(ev.target as Node)) closeMenu(); };
  const onKey = (ev: KeyboardEvent) => { if (ev.key === "Escape") { ev.stopPropagation(); closeMenu(); } };
  function openMenu(title: string, items: { icon: string; label: string; sub?: string; disabled?: boolean; fn: () => void }[], x: number, y: number) {
    closeMenu();
    const m = el("div", fx ? "fx" : ""); m.id = "party-menu"; m.setAttribute("role", "menu");
    const head = el("div", "pm-head"); head.appendChild(el("b", "", title)); m.appendChild(head);
    for (const it of items) {
      const b = el("button", "pm-item"); b.type = "button"; b.setAttribute("role", "menuitem"); b.disabled = !!it.disabled;
      const ic = el("span"); ic.innerHTML = it.icon; ic.style.display = "flex";
      const tx = el("span"); tx.append(it.label); if (it.sub) tx.appendChild(el("small", "", it.sub));
      b.append(ic, tx); b.onclick = () => { closeMenu(); it.fn(); }; m.appendChild(b);
    }
    document.body.appendChild(m); menu = m;
    const r = m.getBoundingClientRect();
    m.style.left = `${Math.max(6, Math.min(x, innerWidth - r.width - 6))}px`; m.style.top = `${Math.max(6, Math.min(y, innerHeight - r.height - 6))}px`;
    setTimeout(() => { if (menu === m) { document.addEventListener("pointerdown", outside, true); document.addEventListener("keydown", onKey, true); } }, 0);
  }
  function memberMenu(id: string, name: string, anchor: HTMLElement) {
    const r = anchor.getBoundingClientRect();
    const mem = party?.members.find((x) => x.id === id), lead = party?.leader === d.myId;
    openMenu(name, [
      { icon: ICON.walk, label: "เดินไปหา", sub: mem?.online && mem.map ? undefined : "ออฟไลน์อยู่", disabled: !(mem?.online && mem.map), fn: () => window.dispatchEvent(new CustomEvent("party-goto", { detail: { name, room: mem?.map ?? "" } })) },   // main.ts: แมพเดียวกัน = เดินไปหา · คนละแมพ = เดินทางข้ามแมพก่อน (ผู้ใช้สั่ง 2026-10-21)
      ...(lead ? [
        { icon: ICON.leader, label: "โอนหัวหน้าให้", fn: () => d.send({ t: "party_leader", id }) },
        { icon: ICON.kick, label: "ไล่ออกจากปาตี้", fn: () => d.send({ t: "party_kick", id }) },
      ] : []),
    ], r.right + 8, r.top);
  }

  // ---------------- คำเชิญ ----------------
  function renderInvite() {
    invites = liveInvites(invites, Date.now());
    const e = invites[0];
    inv.hidden = !e;
    if (!e) { inv.replaceChildren(); if (timer) { clearInterval(timer); timer = 0; } return; }
    const c = inviteCountdown(e, Date.now());
    const old = inv.querySelector<HTMLElement>(".pi-card");
    if (old && old.dataset.from === e.from) {   // ใบเดิม: ปรับแค่แถบ/ตัวเลข (ไม่สร้างปุ่มใหม่ระหว่างกด)
      (old.querySelector(".pi-track i") as HTMLElement).style.width = `${c.pct}%`;
      old.querySelector(".pi-left")!.textContent = `หมดอายุใน ${c.seconds} วินาที`;
      old.querySelector(".pi-more")!.textContent = invites.length > 1 ? `ยังมีคำเชิญรออีก ${invites.length - 1} ใบ` : "";
      return;
    }
    const card = el("div", "pi-card"); card.dataset.from = e.from;
    const head = el("div", "pi-head"), rb = el("div", "pi-rb"); rb.appendChild(el("span", "", "คำเชิญปาตี้")); head.appendChild(rb);
    const body = el("div", "pi-body");
    const who = el("div", "pi-who"); who.append(Object.assign(el("b"), { textContent: e.name }), " ชวนคุณเข้าปาตี้");
    const bar = el("div", "pi-bar"); const tr = el("div", "pi-track"); const fill = el("i"); fill.style.width = `${c.pct}%`; tr.appendChild(fill);
    bar.append(tr, el("span", "pi-left", `หมดอายุใน ${c.seconds} วินาที`));
    const btns = el("div", "pi-btns");
    const ok = el("button", "pi-btn pi-ok", "ตอบรับ"); ok.type = "button";
    const no = el("button", "pi-btn pi-no", "ปฏิเสธ"); no.type = "button";
    ok.onclick = () => { invites = invites.filter((x) => x.from !== e.from); d.send({ t: "party_accept", from: e.from }); renderInvite(); };
    no.onclick = () => { invites = invites.filter((x) => x.from !== e.from); d.send({ t: "party_decline", from: e.from }); renderInvite(); };
    btns.append(ok, no);
    const more = el("div", "pi-note pi-more", invites.length > 1 ? `ยังมีคำเชิญรออีก ${invites.length - 1} ใบ` : "");
    body.append(who, bar, el("div", "pi-dv"), btns, more, el("div", "pi-note", "ไม่อยากรับคำเชิญ ตั้งค่า \"ไม่รับคำเชิญ\" ได้ที่ตั้งค่าแชท (ไอคอนเฟือง)"));
    card.append(head, body); inv.replaceChildren(card);
    if (!timer) timer = window.setInterval(renderInvite, 250);
    ok.focus({ preventScroll: true });
  }

  // ---------------- สวิตช์ "ไม่รับคำเชิญ" (วางในตั้งค่าแชท) ----------------
  function syncBoxes() { for (const b of settingBoxes) b.checked = !acceptInvites; }
  function appendSettings(into: HTMLElement) {
    const l = el("label"); const c = el("input"); c.type = "checkbox"; c.checked = !acceptInvites;
    c.onchange = () => {
      const want = !c.checked;
      if (!d.send({ t: "party_invites_set", on: want })) { c.checked = !acceptInvites; d.toast("แชทยังไม่เชื่อมต่อ ลองใหม่อีกครั้ง"); return; }
      acceptInvites = want; syncBoxes();
    };
    settingBoxes.add(c);
    const t = el("span", "", "ไม่รับคำเชิญเข้าปาตี้"); const s = el("small", "", " (กลับเป็นรับคำเชิญเมื่อหลุดการเชื่อมต่อ)"); s.style.opacity = "0.7"; t.appendChild(s);
    l.append(c, t); into.appendChild(l);
  }

  // ---------------- เส้นทางข้อความจาก server ----------------
  function onMsg(m: ChatServerMsg) {
    switch (m.t) {
      case "party_state": {
        const was = party; party = reconcileVitals(m.party, stash);
        if (party && !was) d.toast("เข้าร่วมปาตี้แล้ว");
        else if (!party && was) d.toast("ออกจากปาตี้แล้ว");
        else if (party && was && party.leader !== was.leader) d.toast(party.leader === d.myId ? "คุณเป็นหัวหน้าปาตี้แล้ว" : "เปลี่ยนหัวหน้าปาตี้แล้ว");
        if (party) { invites = []; renderInvite(); }
        renderFrame(); panel.refresh(); break;
      }
      case "party_list": panel.setList(m.parties); break;
      case "party_requested": panel.onRequested(m.id, m.name); break;
      case "party_request": d.toast(`${m.from.name} (Lv.${m.from.level}) ขอเข้าปาร์ตี้ · เปิดหน้าต่างปาร์ตี้เพื่อกดรับ`); panel.refresh(); break;
      case "party_vitals": {
        stashVitals(stash, m.id, { hp: m.hp, maxHp: m.maxHp, level: m.level, map: m.map });   // เก็บไว้เสมอ: มาก่อน party_state ก็ใช้ได้ทันทีที่ state มา
        const mem = party?.members.find((x) => x.id === m.id);
        if (!mem) break;
        mem.hp = m.hp; mem.maxHp = m.maxHp; mem.level = m.level; mem.map = m.map;
        renderFrame(); panel.refresh(); break;
      }
      case "party_invited": {
        if (party) break;   // อยู่ปาตี้แล้ว (server ปฏิเสธการรับอยู่ดี)
        invites = addInvite(invites, { from: m.from.id, name: m.from.name, until: Date.now() + m.ttlMs, ttlMs: m.ttlMs });
        renderInvite(); break;
      }
      case "party_error":
        d.toast(partyErrorText(m.code, m.extra)); panel.onError();
        if (m.code === "NOT_IN_PARTY" && party) { party = null; renderFrame(); panel.refresh(); }   // server ไม่มีปาตี้แล้วแต่ฝั่งเรายังค้าง → เคลียร์ ไม่งั้นกดออกไม่ได้ตลอด
        break;
    }
  }

  // แผง "ปาร์ตี้" จากปุ่มในเมนูมุมขวาบน (ซ่อนอยู่จนกดปุ่ม)
  const panel = createPartyFinder({   // หน้าต่างค้นหาปาร์ตี้ตามต้นแบบ (2026-10-19) แทนแผงเดิม partyPanel.ts
    myId: d.myId, myName: d.myName, send: d.send, toast: d.toast,
    getParty: () => party, getSelf: () => self, mapNameOf,
    onOpenChange: (open) => { frame.classList.toggle("pp-under", open); pokeLayout(); if (!open) place(); },
  });
  renderFrame();
  return {
    onMsg,
    /** ปุ่ม "ปาร์ตี้" ในเมนู: เปิด/ปิดแผง (คืน true = แผงเปิดอยู่หลังกด) */
    togglePanel: () => panel.toggle(),
    /** HP/เลเวลของเราจากสถานะตัวละคร (scene.onStats) — แถวของเราใช้ค่านี้ ไม่รอ server */
    setSelf(hp: number, maxHp: number, level: number) {
      if (self && self.hp === hp && self.maxHp === maxHp && self.level === level) return;
      self = { hp, maxHp, level }; if (party) renderFrame(); panel.refresh();
    },
    /** แมพที่เราอยู่ตอนนี้ (id) — ใช้ตัดสินป้าย "อยู่คนละแมพ" */
    setMyMap(id: string | null) { if (id !== myMap) { myMap = id; if (party) renderFrame(); panel.refresh(); } },
    /** /chat ต่อใหม่ → server เริ่มจากโหมดรับคำเชิญ */
    onConnected() { if (!acceptInvites) { acceptInvites = true; syncBoxes(); } },
    /** เมนูแตะผู้เล่น (แบบในภาพ) — handlers มาจากแชท (กระซิบ/ปิดเสียง/รายงาน) */
    openPlayerMenu(o: { name: string; x: number; y: number; whisper: () => void; block: () => void; report: (() => void) | null; invite: () => void; extra?: { label: string; fn: () => void; disabled?: boolean }[] }) {
      const spec = menuItems({ party, myId: d.myId, canReport: !!o.report });
      const run: Record<MenuKey, () => void> = { whisper: o.whisper, invite: o.invite, block: o.block, report: o.report ?? (() => {}) };
      const base = spec.map((it: MenuItem) => ({ icon: ICON[it.key], label: it.label, sub: it.reason, disabled: it.disabled, fn: run[it.key] }));
      const extra = (o.extra ?? []).map((e) => ({ icon: fx ? ICON.friend : ICON.invite, label: e.label, disabled: e.disabled, fn: e.fn }));   // รายการเพิ่มจากระบบอื่น (เช่น เพิ่มเพื่อน ?friends=1)
      // หน้าตาใหม่: ลำดับตามดีไซน์ กระซิบ · ชวนเข้าปาตี้ · เพิ่มเพื่อน · ปิดเสียง · รายงาน (ของระบบอื่นแทรกต่อจากรายการชวน)
      const at = fx ? base.findIndex((_, i) => spec[i].key === "invite") + 1 : base.length;
      openMenu(o.name, [...base.slice(0, at), ...extra, ...base.slice(at)], o.x, o.y);
    },
    /** รายการ "ชวนเข้าปาตี้" สำหรับเมนูชื่อในแชท (nameMenu): ซ่อน/ปิดตามสิทธิ์ */
    inviteMenuItem(name: string, self: boolean): { label: string; fn: () => void; disabled?: boolean } | null {
      if (self) return null;
      const c = canInvite(party, d.myId);
      if (!c.ok) return { label: `ชวนเข้าปาตี้ (${c.reason})`, fn: () => {}, disabled: true };
      return { label: "ชวนเข้าปาตี้", fn: () => { if (!d.send({ t: "party_invite", name })) d.toast("แชทยังไม่เชื่อมต่อ ลองใหม่อีกครั้ง"); } };
    },
    appendSettings,
    /** ข้อความ EXP ปาตี้ลอย (ยังไม่ผูก: ต้องให้ server แจ้งว่าได้ EXP แบบแบ่ง — ดูรายงาน A2) */
    floatExp(amount: number, n: number) {
      const t = partyExpText(amount, n), e = el("div", "pt-exp", t.title); e.appendChild(el("small", "", t.sub)); document.body.appendChild(e);
      setTimeout(() => e.remove(), 2300);
    },
    _state: () => ({ panelOpen: panel.isOpen(), panel: panel.el, party, stash: stash.size, folded, acceptInvites, invites: invites.map((x) => x.from), menuOpen: !!menu, frame, inv }),
    destroy() { clearInterval(timer); clearInterval(watchTimer); closeMenu(); panel.destroy(); window.removeEventListener("resize", onResize); window.removeEventListener("hud-badges-change", onResize); window.removeEventListener("chatmodechange", onResize); frame.remove(); inv.remove(); },
  };
}
export type PartyUi = ReturnType<typeof createPartyUi>;
