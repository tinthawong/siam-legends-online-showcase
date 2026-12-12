// แผง "เพื่อน" (เปิดจากปุ่มในเมนูมุมขวาบน · ?friends=1) — โหลดอยู่ใน chunk ของ friendsUi (dynamic import) ไม่อยู่ใน main
// ขอเป็นเพื่อนด้วยชื่อ/จากรายชื่อผู้เล่นในแมพ · รับ/ปฏิเสธคำขอ · ลบเพื่อน (กดยืนยันสองครั้ง) · รายชื่อเพื่อน (ออนไลน์ก่อน แมพเห็นเฉพาะตอนออนไลน์) · ชวนเข้าปาร์ตี้ด้วยข้อความเดิม party_invite {name}
// ข้อความ WS ที่ส่ง: friend_request/accept/decline/remove (ตัวตนผู้ส่งเป็นของ socket เสมอ) · วางแผงด้วย partyLayout.pickSlot (ผ่าน pickWindowSlot = pickSlot + ทางถอยที่ไม่ทับของที่ใช้เล่น) เหมือนแผงปาร์ตี้
import { PARTY_INVITE_TTL_MS } from "../../../shared/chatConfig";
import type { ChatClientMsg, ClientMsg, FriendState, PartyView } from "../../../shared/protocol";
import { badgeText, checkFriendName, cooldownLeft, friendRows, nearbyCandidates, panelSig, partyInviteState, type FriendRow } from "./friendsModel";
import { pickWideWindowSlot, pickWindowSlot } from "./partyLayout";
import { createFriendsPanelV2 } from "./friendsPanelV2";

export interface FriendsPanelDeps {
  myId: string;
  myName: string;
  send(m: ChatClientMsg): boolean;
  toast(text: string): void;
  getState(): FriendState | null;
  getParty(): PartyView | null;
  getMyMap(): string | null;
  mapNameOf(id: string | null): string;
  /** ชื่อผู้เล่นอื่นที่อยู่ในแมพนี้ตอนนี้ (จากข้อมูลที่ client มีอยู่แล้ว) */
  nearby(): string[];
  /** server ปิดระบบเพื่อน (friend_error DISABLED) */
  isDisabled(): boolean;
  onOpenChange?(open: boolean): void;
  /** หน้าตาใหม่ตามดีไซน์ (?friendsui=0 ปิด = หน้าตาเดิม) */
  fx?: boolean;
  /** รายชื่อที่ปิดเสียง/ปิดกั้น (ของระบบแชทเดิม — แท็บ "ปิดกั้น" แสดงและเลิกปิดกั้นด้วยข้อความ chat_unblock เดิม) */
  blocks?(): readonly { account: string; name?: string }[];
  unblock?(account: string): void;
  /** กระซิบ (ใช้ตัวเดียวกับเมนูชื่อในแชท) */
  whisper?(name: string): void;
  /** ปิดกั้นด้วยชื่อ (chat_block เดิม · เมนู ⋯ ของหน้าตาใหม่) */
  block?(name: string): void;
  /** ส่งข้อความเข้าเกม (ส่งของขวัญจากร้านทอง · หน้าตาใหม่) */
  gameSend?(m: ClientMsg): boolean;
}

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = "", text?: string) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const NOT_CONNECTED = "แชทยังไม่เชื่อมต่อ ลองใหม่อีกครั้ง";
const SVG = (p: string, size = 20, sw = 2) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const IC = {
  person: SVG('<path d="M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c0-4 4-6 8-6s8 2 8 6"/>', 24, 1.7),
  block: SVG('<circle cx="12" cy="12" r="8"/><path d="M6.5 6.5l11 11"/>', 24, 1.7),
  whisper: SVG('<path d="M4 5h16v11H10l-5 4v-4H4z"/>'),
  invite: SVG('<path d="M9 12a4 4 0 100-8 4 4 0 000 8zM2 21c0-4 3-6 7-6s7 2 7 6M19 7v6M16 10h6"/>'),
  del: SVG('<path d="M5 5l14 14M19 5L5 19"/>', 18, 2.6),
  chev: SVG('<path d="M6 9l6 6 6-6"/>', 18, 3),
};
type Tab = "friends" | "requests" | "blocked";
const TABS: { id: Tab; label: string }[] = [{ id: "friends", label: "เพื่อน" }, { id: "requests", label: "คำขอ" }, { id: "blocked", label: "ปิดกั้น" }];

export function createFriendsPanel(d: FriendsPanelDeps) {
  if (d.fx) return createFriendsPanelV2(d);   // หน้าตาใหม่ (friends_ui 2026-11-03) · ?friendsui=0 = หน้าตาเดิมด้านล่าง
  const fx = !!d.fx;
  const root = el("section", fx ? "fp fx" : "fp"); root.id = "friends-panel"; root.hidden = true; root.setAttribute("role", "dialog"); root.setAttribute("aria-label", "เพื่อน");
  const head = el("div", "fp-head"); const title = el("b", "", "เพื่อน"); const count = el("span", "fp-count");
  const x = el("button", "fp-x", fx ? "" : "✕"); x.type = "button"; x.setAttribute("aria-label", "ปิด");
  if (fx) { const rb = el("div", "fp-rb"); rb.appendChild(title); head.append(rb, count, x); } else head.append(title, count, x);
  const body = el("div", "fp-body");
  const off = el("p", "fp-off", "ระบบเพื่อนยังไม่เปิดให้ใช้งาน"); off.hidden = true;
  const form = el("form", "fp-form"); form.noValidate = true;
  const input = el("input", "fp-input"); input.type = "text"; input.maxLength = 16; input.autocomplete = "off"; input.spellcheck = false; input.enterKeyHint = "send";
  input.placeholder = fx ? "พิมพ์ชื่อผู้เล่น…" : "พิมพ์ชื่อตัวละครที่จะขอเป็นเพื่อน"; input.setAttribute("aria-label", "ชื่อตัวละครที่จะขอเป็นเพื่อน");
  const go = el("button", "fp-btn fp-go" + (fx ? " gold" : ""), fx ? "เพิ่มเพื่อน" : "ขอเป็นเพื่อน"); go.type = "submit";
  form.append(input, go);
  const err = el("small", "fp-err"); err.setAttribute("aria-live", "polite");
  const hIn = el("h4", "fp-sub"), listIn = el("div", "fp-list fp-incoming");
  const hFr = el("h4", "fp-sub"), listFr = el("div", "fp-list fp-friends");
  const hNear = el("h4", "fp-sub", "ผู้เล่นในแมพนี้"), listNear = el("div", "fp-list fp-nearby");
  const hOut = el("h4", "fp-sub"), listOut = el("div", "fp-list fp-outgoing");
  const reqNote = el("p", "fp-note", "คำขอจะหมดอายุเองถ้าไม่ตอบ");
  const listBlk = el("div", "fp-list fp-blocked");
  let tab: Tab = "friends", openRow: string | null = null;   // openRow = แถวเพื่อนที่แตะขยายปุ่ม (จอแคบ)
  const tabBtns = new Map<Tab, { b: HTMLButtonElement; cnt: HTMLElement }>();
  const foot = el("div", "fp-foot"), footBadge = el("div", "fp-badge"), footTitle = el("span", "fp-ft1"), footSub = el("span", "fp-ft2", "แตะชื่อผู้เล่นในเกมหรือในแชทเพื่อเพิ่มเพื่อน");
  if (fx) {
    // โครงตามดีไซน์: ส่วนบน (แท็บ/ช่องค้นหา/เส้นคั่น) อยู่กับที่ · รายการเลื่อนอยู่ตรงกลาง · แถบท้ายนับเพื่อน
    const top = el("div", "fp-top"), tabs = el("div", "fp-tabs"); tabs.setAttribute("role", "tablist");
    for (const t of TABS) {
      const b = el("button", "fp-tab"); b.type = "button"; b.dataset.tab = t.id; b.setAttribute("role", "tab");
      const cnt = el("span", "fp-cnt"); cnt.hidden = true; b.append(el("span", "fp-tl", t.label), cnt);
      b.addEventListener("click", () => { tab = t.id; openRow = null; applyTab(); sig = ""; render(true); });
      tabs.appendChild(b); tabBtns.set(t.id, { b, cnt });
    }
    const paneF = el("div", "fp-pane"), paneR = el("div", "fp-pane"), paneB = el("div", "fp-pane");
    paneF.dataset.pane = "friends"; paneR.dataset.pane = "requests"; paneB.dataset.pane = "blocked";
    paneF.append(hFr, listFr, hNear, listNear); paneR.append(hIn, listIn, reqNote, hOut, listOut); paneB.append(listBlk);
    top.append(tabs, off, form, err, el("div", "fp-dv"));
    foot.append(footBadge, (() => { const c = el("div", "fp-ftx"); c.append(footTitle, footSub); return c; })());
    body.append(paneF, paneR, paneB);
    const mid = el("div", "fp-mid"); mid.append(top, body);   // ที่ว่างน้อย (.cramped) = ทั้งก้อนนี้เลื่อนด้วยกัน แทนที่จะเหลือรายการสูง 0
    root.append(head, mid, foot);
  } else {
    body.append(off, form, err, hIn, listIn, hFr, listFr, hNear, listNear, hOut, listOut);
    root.append(head, body);
  }
  function applyTab() {
    root.dataset.tab = tab;
    for (const [id, t] of tabBtns) { t.b.setAttribute("aria-selected", String(id === tab)); t.b.setAttribute("aria-pressed", String(id === tab)); t.b.classList.toggle("on", id === tab); }
    form.hidden = tab !== "friends"; err.hidden = tab !== "friends";
  }
  if (fx) applyTab();
  document.body.appendChild(root);

  const partySent: Record<string, number> = {};   // id เพื่อน → เวลาที่ชวนเข้าปาร์ตี้ล่าสุด
  let pendingConfirm: string | null = null, confirmTimer = 0;
  let sig = "", timer = 0;

  const send = (m: ChatClientMsg) => { if (d.send(m)) return true; d.toast(NOT_CONNECTED); return false; };
  const requestByName = (name: string) => send({ t: "friend_request", name });

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const c = checkFriendName(input.value, d.myName, d.getState());
    if (!c.ok) { err.textContent = c.reason; return; }
    err.textContent = "";
    if (requestByName(c.name)) input.value = "";
  });
  input.addEventListener("input", () => { if (err.textContent) err.textContent = ""; });

  const btn = (label: string, cls: string, fn: () => void, aria?: string) => {
    const b = el("button", `fp-btn ${cls}`, label); b.type = "button"; if (aria) b.setAttribute("aria-label", aria); b.addEventListener("click", fn); return b;
  };
  const clearConfirm = () => { pendingConfirm = null; clearTimeout(confirmTimer); confirmTimer = 0; };

  // ---------------- ชิ้นส่วนหน้าตาใหม่ (fx) ----------------
  const avatar = (lit: boolean, icon = IC.person) => { const a = el("span", `fp-av ${lit ? "lit" : "unlit"}`); a.innerHTML = icon; return a; };
  const mainCol = (name: string, sub: string) => { const m = el("span", "fp-main"); m.append(el("span", "fp-nm", name), el("span", "fp-l2 fp-subtxt", sub)); return m; };
  const group = (text: string) => { const g = el("div", "fp-grp"); g.appendChild(el("span", "", text)); return g; };
  /** ปุ่มไอคอน (จอกว้าง) / ปุ่มข้อความ (จอแคบ ในแถวที่แตะขยาย) — ปุ่มเดียวกัน ป้ายข้อความซ่อนด้วย CSS เมื่อเป็นไอคอน */
  const ibtn = (cls: string, icon: string, label: string, fn: () => void, aria: string) => {
    const b = el("button", `fp-btn fp-ib ${cls}`); b.type = "button"; b.setAttribute("aria-label", aria); b.innerHTML = icon; b.appendChild(el("span", "fp-lbl", label)); b.addEventListener("click", fn); return b;
  };
  function fxFriendRow(r: FriendRow): HTMLElement {
    const party = d.getParty(), now = Date.now(), open = openRow === r.id;
    const row = el("div", `fp-row fp-fr${r.online ? " on" : " off"}${open ? " open" : ""}`); row.dataset.id = r.id; row.title = r.tip;
    const main = el("span", "fp-main"); main.appendChild(el("span", "fp-nm", r.name));
    const l2 = el("span", "fp-l2"); const dot = el("i", `fp-dot${r.online ? " on" : ""}`); dot.setAttribute("aria-hidden", "true");
    l2.append(dot, el("span", "fp-lv", `Lv.${r.level}`), el("span", "fp-sep", "·"), el("span", "fp-sub2", r.sub)); main.appendChild(l2);
    let pick: HTMLElement;
    if (r.online) {
      const p = el("button", "fp-pick"); p.type = "button"; p.setAttribute("aria-expanded", String(open)); p.setAttribute("aria-label", `${r.name} · Lv.${r.level}`);
      const chev = el("span", "fp-chev"); chev.innerHTML = IC.chev;
      p.append(avatar(true), main, chev);
      p.addEventListener("click", () => { openRow = openRow === r.id ? null : r.id; render(true); });
      pick = p;
    } else { pick = el("div", "fp-pick"); pick.append(avatar(false), main); }
    const acts = el("div", "fp-acts");
    if (r.online && d.whisper) acts.appendChild(ibtn("fp-wh", IC.whisper, "กระซิบ", () => d.whisper?.(r.name), `กระซิบถึง ${r.name}`));
    {   // เพื่อนออฟไลน์ก็มีปุ่มชวน (ปิดใช้พร้อมเหตุผลเหมือนเดิม) แต่ซ่อนด้วย CSS ตามดีไซน์ (แถวออฟไลน์มีแค่ปุ่มลบ)
      const inv = partyInviteState(r, party, d.myId), cd = cooldownLeft(partySent, r.id, now, PARTY_INVITE_TTL_MS) > 0;
      const ib = ibtn("fp-party", IC.invite, cd ? "เชิญแล้ว" : inv.label, () => {
        if (send({ t: "party_invite", name: r.name })) { partySent[r.id] = Date.now(); render(true); }
      }, `ชวน ${r.name} เข้าปาร์ตี้`);
      ib.disabled = inv.disabled || cd; if (inv.reason) ib.title = inv.reason;
      acts.appendChild(ib);
    }
    const confirming = pendingConfirm === r.id;
    acts.appendChild(ibtn(`fp-del dg${confirming ? " sure" : ""}`, IC.del, confirming ? "ยืนยันลบ" : "ลบ", () => {
      if (pendingConfirm !== r.id) { clearConfirm(); pendingConfirm = r.id; confirmTimer = window.setTimeout(() => { pendingConfirm = null; render(true); }, 4000); render(true); return; }
      clearConfirm(); send({ t: "friend_remove", id: r.id }); render(true);
    }, confirming ? `ยืนยันลบ ${r.name} ออกจากเพื่อน` : `ลบ ${r.name} ออกจากเพื่อน`));
    row.append(pick, acts); return row;
  }

  function render(force = false) {
    const st = d.getState(), now = Date.now(), disabled = d.isDisabled(), party = d.getParty();
    for (const k of Object.keys(partySent)) if (cooldownLeft(partySent, k, now, PARTY_INVITE_TTL_MS) <= 0) delete partySent[k];
    const near = nearbyCandidates(d.nearby(), d.myName, st);
    const cooling = Object.keys(partySent);
    const blocks = fx ? (d.blocks?.() ?? []) : [];
    const s = panelSig(st, near, cooling, party, d.getMyMap(), disabled) + `#${pendingConfirm ?? ""}` + (fx ? `#${tab}#${openRow ?? ""}#${blocks.map((b) => `${b.account}:${b.name ?? ""}`).join(",")}` : "");
    off.hidden = !disabled;
    if (!force && s === sig) return;
    sig = s;
    const max = st?.max ?? 50;
    if (fx) {
      const nOn = st?.friends.filter((f) => f.online).length ?? 0;
      count.textContent = st ? `ออนไลน์ ${nOn} / ${st.friends.length} คน` : "";
      const rc = tabBtns.get("requests")!.cnt, ni = st?.incoming.length ?? 0; rc.hidden = ni === 0; rc.textContent = ni > 99 ? "99+" : String(ni);
      footBadge.textContent = String(st?.friends.length ?? 0); footTitle.textContent = `เพื่อน ${st?.friends.length ?? 0} / ${max}`;
    } else count.textContent = st ? `${st.friends.length}/${max}` : "";
    // คำขอที่รอตอบ
    const inc = st?.incoming ?? [];
    hIn.textContent = `คำขอที่รอตอบ (${inc.length})`; hIn.hidden = listIn.hidden = inc.length === 0;
    listIn.replaceChildren(...inc.map((r) => {
      const row = el("div", "fp-row fp-req"); row.dataset.id = r.id;
      const acts = el("div", "fp-acts");
      acts.append(btn("รับ", "fp-ok" + (fx ? " gold" : ""), () => send({ t: "friend_accept", id: r.id }), `รับ ${r.name} เป็นเพื่อน`), btn("ปฏิเสธ", "fp-no", () => send({ t: "friend_decline", id: r.id }), `ปฏิเสธคำขอของ ${r.name}`));
      if (fx) { row.append(avatar(true), mainCol(r.name, `ขอเป็นเพื่อน · Lv.${r.level}`), acts); return row; }
      const main = el("div", "fp-main"); main.append(el("span", "fp-nm", r.name), el("span", "fp-lv", `Lv.${r.level}`));
      row.append(main, acts); return row;
    }));
    // เพื่อน
    hFr.textContent = `รายชื่อเพื่อน (${st?.friends.length ?? 0}/${max})`;
    const rows = friendRows(st, d.mapNameOf);
    if (!rows.length) listFr.replaceChildren(el("p", "fp-empty", st ? "ยังไม่มีเพื่อน ขอเป็นเพื่อนจากชื่อด้านบน หรือจากรายชื่อผู้เล่นในแมพ" : "กำลังโหลดรายชื่อเพื่อน…"));
    else if (fx) {
      const on = rows.filter((r) => r.online), offl = rows.filter((r) => !r.online), kids: HTMLElement[] = [];
      if (on.length) kids.push(group(`ออนไลน์ · ${on.length}`), ...on.map(fxFriendRow));
      if (offl.length) kids.push(group(`ออฟไลน์ · ${offl.length}`), ...offl.map(fxFriendRow));
      listFr.replaceChildren(...kids);
    } else listFr.replaceChildren(...rows.map((r) => {
      const row = el("div", `fp-row fp-fr${r.online ? " on" : " off"}`); row.dataset.id = r.id; row.title = r.tip;
      const main = el("div", "fp-main");
      const l1 = el("div", "fp-l1"); const dot = el("i", `fp-dot${r.online ? " on" : ""}`); dot.setAttribute("aria-hidden", "true");
      l1.append(dot, el("span", "fp-nm", r.name), el("span", "fp-lv", `Lv.${r.level}`));
      main.append(l1, el("div", "fp-sub2", r.sub));
      const acts = el("div", "fp-acts");
      const inv = partyInviteState(r, party, d.myId), cd = cooldownLeft(partySent, r.id, now, PARTY_INVITE_TTL_MS) > 0;
      const ib = btn(cd ? "เชิญแล้ว" : inv.label, "fp-party", () => {
        if (send({ t: "party_invite", name: r.name })) { partySent[r.id] = Date.now(); render(true); }
      }, `ชวน ${r.name} เข้าปาร์ตี้`);
      ib.disabled = inv.disabled || cd; if (inv.reason) ib.title = inv.reason;
      const confirming = pendingConfirm === r.id;
      const rb = btn(confirming ? "ยืนยันลบ" : "ลบ", `fp-del${confirming ? " sure" : ""}`, () => {
        if (pendingConfirm !== r.id) { clearConfirm(); pendingConfirm = r.id; confirmTimer = window.setTimeout(() => { pendingConfirm = null; render(true); }, 4000); render(true); return; }
        clearConfirm(); send({ t: "friend_remove", id: r.id }); render(true);
      }, confirming ? `ยืนยันลบ ${r.name} ออกจากเพื่อน` : `ลบ ${r.name} ออกจากเพื่อน`);
      acts.append(ib, rb); row.append(main, acts); return row;
    }));
    // ผู้เล่นในแมพนี้
    hNear.hidden = listNear.hidden = false;
    if (!near.length) listNear.replaceChildren(el("p", "fp-empty", "ไม่มีผู้เล่นอื่นที่ขอเป็นเพื่อนได้ในแมพนี้ตอนนี้"));
    else listNear.replaceChildren(...near.map((n) => {
      const row = el("div", "fp-row fp-near");
      const add = btn("ขอเป็นเพื่อน", "fp-add", () => { requestByName(n); }, `ขอ ${n} เป็นเพื่อน`);
      if (fx) { row.append(avatar(true), mainCol(n, "อยู่ในแมพนี้"), add); return row; }
      row.append(el("span", "fp-nm", n), add);
      return row;
    }));
    // คำขอที่ส่งไป
    const outs = st?.outgoing ?? [];
    hOut.textContent = `คำขอที่ส่งไป (${outs.length}/${st?.outgoingMax ?? 20})`; hOut.hidden = listOut.hidden = outs.length === 0;
    listOut.replaceChildren(...outs.map((r) => {
      const row = el("div", "fp-row fp-sent"); row.dataset.id = r.id;
      const cancel = btn("ยกเลิก", "fp-del", () => send({ t: "friend_remove", id: r.id }), `ยกเลิกคำขอถึง ${r.name}`);
      if (fx) { row.append(avatar(true), mainCol(r.name, "รอเขาตอบรับ"), cancel); return row; }
      const main = el("div", "fp-main"); main.append(el("span", "fp-nm", r.name), el("span", "fp-lv", "รอเขาตอบรับ"));
      row.append(main, cancel);
      return row;
    }));
    if (fx) {
      if (!blocks.length) listBlk.replaceChildren(el("p", "fp-empty", "ยังไม่มีผู้เล่นที่ปิดกั้น (ปิดกั้นได้จากเมนูชื่อผู้เล่นในแชท)"));
      else listBlk.replaceChildren(...blocks.map((b) => {
        const row = el("div", "fp-row fp-blk"), nm = b.name || "ผู้เล่น";
        row.append(avatar(true, IC.block), mainCol(nm, "ไม่เห็นแชทและคำเชิญปาตี้ของผู้นี้"), btn("เลิกปิดกั้น", "fp-no", () => { d.unblock?.(b.account); }, `เลิกปิดกั้น ${nm}`));
        return row;
      }));
    }
    place();
  }

  /** วางแผงด้วยตัวเลือกเดียวกับแผงปาร์ตี้/กรอบสมาชิก: ไม่ทับการ์ด เมนูเหรียญ แชท จอยสติ๊ก ปุ่มโจมตี มินิแมพ · ล้นความสูง = เลื่อนในแผง */
  function place() {
    if (root.hidden) return;
    const W = fx ? 560 : 340;   // หน้าตาใหม่กว้างตามดีไซน์ PC (จอแคบ/ที่ว่างไม่พอ = หดเองตามช่องที่หาได้)
    root.style.maxHeight = "none"; root.style.left = "0px"; root.style.top = "0px"; root.style.width = `${Math.min(W, innerWidth - 24)}px`;
    const need = Math.min(Math.ceil(root.scrollHeight), fx ? 420 : 140);   // หน้าตาใหม่มีส่วนหัว/ท้ายสูง ขอที่ให้เห็นรายการอย่างน้อยครึ่งหนึ่ง
    const slot = (fx ? pickWideWindowSlot : pickWindowSlot)(Math.min(W, innerWidth - 24), need, ["#party-ui", "#party-panel"]);
    root.style.left = `${Math.round(slot.left)}px`; root.style.top = `${Math.round(slot.top)}px`;
    root.style.width = `${Math.round(Math.min(W, innerWidth - 24, slot.width))}px`;
    root.style.maxHeight = `${Math.max(96, Math.floor(slot.maxBottom - slot.top))}px`;
    if (fx) root.classList.toggle("cramped", slot.maxBottom - slot.top < 380);
  }
  const onResize = () => { place(); requestAnimationFrame(place); };   // วางซ้ำอีกรอบหลังแผงปาร์ตี้/กรอบสมาชิกวางใหม่เสร็จ (ลำดับตัวฟัง resize ขึ้นกับว่าโมดูลไหนโหลดก่อน → แผงเพื่อนต้องหลบตำแหน่งล่าสุดของแผงปาร์ตี้เสมอ)
  window.addEventListener("resize", onResize);
  const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" && !root.hidden) { e.stopImmediatePropagation(); e.preventDefault(); close(); } };

  function open() {
    if (!root.hidden) return;
    root.hidden = false; d.onOpenChange?.(true);
    d.send({ t: "friend_list" });   // ขอสถานะล่าสุดตอนเปิด (server ล้างคำขอหมดอายุตอนอ่าน) — ส่งไม่ได้ก็ใช้ของเดิม
    render(true);
    document.addEventListener("keydown", onKey, true);
    timer = window.setInterval(() => render(), 1000);   // ผู้เล่นเข้า/ออกแมพ + cooldown หมด
  }
  function close() {
    if (root.hidden) return;
    root.hidden = true; clearInterval(timer); timer = 0; clearConfirm(); document.removeEventListener("keydown", onKey, true); d.onOpenChange?.(false);
  }
  x.addEventListener("click", close);
  return {
    toggle(): boolean { if (root.hidden) open(); else close(); return !root.hidden; },
    isOpen: () => !root.hidden,
    /** สถานะเพื่อน/แมพ/ปาตี้เปลี่ยน */
    refresh() { if (!root.hidden) render(); },
    /** server ปฏิเสธ/ตอบผล: ล้างช่องพิมพ์ที่ค้างข้อความผิดพลาดเก่า */
    onResult(ok: boolean, text: string) { if (!root.hidden) { err.textContent = ok ? "" : text; render(true); } },
    destroy() { close(); window.removeEventListener("resize", onResize); root.remove(); },
    el: root,
    badge: (st: FriendState | null) => badgeText(st),
  };
}
export type FriendsPanel = ReturnType<typeof createFriendsPanel>;
