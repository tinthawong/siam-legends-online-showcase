// แผง "ปาร์ตี้" (เปิดจากปุ่มในเมนูมุมขวาบน · ?party=1) — โหลดอยู่ใน chunk ของ partyUi (dynamic import) ไม่อยู่ใน main
// ไม่มีปาตี้: ชวนผู้เล่นในแมพนี้ (รายชื่อจาก client ที่มีอยู่แล้ว) หรือพิมพ์ชื่อ · มีปาตี้: รายชื่อสมาชิก (ชื่อ เลเวล HP) + ออกจากปาตี้ · มีสวิตช์ "ไม่รับคำเชิญ" (ตัวเดียวกับในตั้งค่าแชท)
// ใช้ข้อความเดิม: party_invite {name} / party_leave — ไม่มีข้อความ WS ใหม่ · ตัวตนผู้ส่งเป็นของ socket เสมอ server ตัดสินทุกอย่าง
import type { ChatClientMsg, PartyListItem, PartyView } from "../../../shared/protocol";
import { frameHint, memberRows, type SelfVitals } from "./partyModel";
import { checkNameInput, inviteCooldownLeft, markInvited, nearbyList, panelMode, panelSig, pruneInvited } from "./partyPanelModel";
import { pickSlot } from "./partyLayout";

export interface PartyPanelDeps {
  myId: string;
  myName: string;
  send(m: ChatClientMsg): boolean;
  toast(text: string): void;
  getParty(): PartyView | null;
  getSelf(): SelfVitals | null;
  getMyMap(): string | null;
  mapNameOf(id: string | null): string;
  /** ชื่อผู้เล่นอื่นที่อยู่ในแมพนี้ตอนนี้ (จากข้อมูลที่ client มีอยู่แล้ว) */
  nearby(): string[];
  /** ใส่สวิตช์ "ไม่รับคำเชิญ" (ตัวเดียวกับในตั้งค่าแชท ซิงก์กัน) */
  appendSwitch(into: HTMLElement): void;
  /** แผงเปิด/ปิด (กรอบสมาชิกซ่อนระหว่างแผงเปิด เพื่อไม่ให้ทับกัน) */
  onOpenChange?(open: boolean): void;
  /** หน้าตาใหม่ตามดีไซน์ (?friendsui=0 = หน้าตาเดิม) */
  fx?: boolean;
}

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = "", text?: string) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };

export function createPartyPanel(d: PartyPanelDeps) {
  const fx = !!d.fx;
  const root = el("section", fx ? "pp fx" : "pp"); root.id = "party-panel"; root.hidden = true; root.setAttribute("role", "dialog"); root.setAttribute("aria-label", "ปาร์ตี้");
  const head = el("div", "pp-head");
  if (fx) { const rb = el("div", "pp-rb"); rb.appendChild(el("b", "", "ปาร์ตี้")); head.appendChild(rb); } else head.appendChild(el("b", "", "ปาร์ตี้"));
  const x = el("button", "pp-x", fx ? "" : "✕"); x.type = "button"; x.setAttribute("aria-label", "ปิด"); head.appendChild(x);
  const body = el("div", "pp-body");
  // โหมดไม่มีปาตี้ — ฟอร์ม/ช่องพิมพ์สร้างครั้งเดียว (รีเฟรชทุกวินาทีไม่ทำให้ข้อความที่พิมพ์/โฟกัสหาย) รายการด้านล่างวาดใหม่เมื่อข้อมูลเปลี่ยน
  const solo = el("div", "pp-solo");
  const hint = el("p", "pp-hint", frameHint(null, d.myId));
  const form = el("form", "pp-form"); form.noValidate = true;
  const input = el("input", "pp-in"); input.type = "text"; input.maxLength = 16; input.autocomplete = "off"; input.spellcheck = false; input.enterKeyHint = "send";
  input.placeholder = "พิมพ์ชื่อผู้เล่นที่จะชวน"; input.setAttribute("aria-label", "ชื่อผู้เล่นที่จะชวน");
  const go = el("button", fx ? "pp-btn pp-go gold" : "pp-btn pp-go", "ชวน"); go.type = "submit";
  form.append(input, go);
  const err = el("small", "pp-err"); err.setAttribute("aria-live", "polite");
  const sub = el("h4", "pp-sub", "ผู้เล่นในแมพนี้");
  const list = el("div", "pp-list");
  // ปาตี้เปิดรับ: สร้างปาตี้ให้คนมาเข้า (ช่วงเลเวลที่รับ = ห่างกันไม่เกิน 10 เพื่อให้ได้ EXP ร่วมกัน) + รายการปาตี้ที่เปิดรับ
  const create = el("button", fx ? "pp-btn pp-create gold" : "pp-btn pp-create", "สร้างปาร์ตี้ (เปิดรับสมาชิก)"); create.type = "button";
  const findHd = el("h4", "pp-sub", "ปาร์ตี้ที่เปิดรับ");
  const findList = el("div", "pp-list");
  solo.append(hint, create, findHd, findList, form, err, sub, list);
  // โหมดมีปาตี้
  const inParty = el("div", "pp-party");
  const members = el("div", "pp-members");
  const pHint = el("p", "pp-hint");
  const openRow = el("div", "pp-row"), openLbl = el("span", "pp-nm", "เปิดรับสมาชิก"), openBtn = el("button", "pp-btn", "เปิดรับ"); openBtn.type = "button";
  openRow.append(openLbl, openBtn);
  const rangeP = el("p", "pp-hint");
  const leave = el("button", "pp-btn pp-leave", "ออกจากปาตี้"); leave.type = "button";
  inParty.append(members, rangeP, openRow, pHint, leave);
  const sw = el("div", "pp-sw"); d.appendSwitch(sw);
  body.append(solo, inParty, sw);
  root.append(head, body);
  document.body.appendChild(root);

  const sent: Record<string, number> = {};   // ชื่อ (ตัวเล็ก) → เวลาที่ชวนล่าสุด
  let sig = "", timer = 0;

  function invite(name: string) {
    if (!d.send({ t: "party_invite", name })) { d.toast("แชทยังไม่เชื่อมต่อ ลองใหม่อีกครั้ง"); return false; }
    markInvited(sent, name, Date.now()); render(true); return true;
  }
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const c = checkNameInput(input.value, d.myName, d.getParty());
    if (!c.ok) { err.textContent = c.reason; return; }
    err.textContent = "";
    if (inviteCooldownLeft(sent, c.name, Date.now()) > 0) { err.textContent = "เพิ่งชวนคนนี้ไป รอให้เขาตอบหรือหมดเวลา"; return; }
    if (invite(c.name)) input.value = "";
  });
  input.addEventListener("input", () => { if (err.textContent) err.textContent = ""; });
  let openItems: PartyListItem[] = [];
  create.addEventListener("click", () => { if (!d.send({ t: "party_create" })) d.toast("แชทยังไม่เชื่อมต่อ ลองใหม่อีกครั้ง"); });
  openBtn.addEventListener("click", () => { const p = d.getParty(); if (p && !d.send({ t: "party_open", on: !p.open })) d.toast("แชทยังไม่เชื่อมต่อ ลองใหม่อีกครั้ง"); });
  const askList = () => { if (!d.getParty()) d.send({ t: "party_list" }); };
  leave.addEventListener("click", () => { if (!d.send({ t: "party_leave" })) d.toast("แชทยังไม่เชื่อมต่อ ลองใหม่อีกครั้ง"); });

  function render(force = false) {
    const party = d.getParty(), now = Date.now();
    pruneInvited(sent, now);
    const names = nearbyList(d.nearby(), d.myName, party);
    const cooling = names.filter((n) => inviteCooldownLeft(sent, n, now) > 0);
    const s = panelSig(panelMode(party), names, party, d.getSelf(), cooling) + `#${d.getMyMap() ?? ""}#${party ? `${party.open}:${party.range?.min}-${party.range?.max}` : JSON.stringify(openItems)}`;
    solo.hidden = !!party; inParty.hidden = !party;
    if (!force && s === sig) return;
    sig = s;
    if (!party) {
      findList.replaceChildren();
      if (!openItems.length) findList.appendChild(el("p", "pp-empty", "ยังไม่มีปาร์ตี้ที่เปิดรับ · กด “สร้างปาร์ตี้” แล้วรอคนเข้าได้เลย"));
      for (const it of openItems) {
        const row = el("div", "pp-row"), b = el("button", "pp-btn", it.canJoin ? "เข้าร่วม" : "เลเวลไม่ถึง"); b.type = "button"; b.disabled = !it.canJoin;
        b.title = it.canJoin ? "" : `ปาร์ตี้นี้รับเลเวล ${it.range.min}–${it.range.max}`;
        b.setAttribute("aria-label", `เข้าปาร์ตี้ของ ${it.leaderName}`);
        b.addEventListener("click", () => { if (!d.send({ t: "party_join", id: it.id })) d.toast("แชทยังไม่เชื่อมต่อ ลองใหม่อีกครั้ง"); });
        const nm = el("span", "pp-nm", `${it.leaderName} Lv.${it.leaderLevel} · ${it.size}/${it.max} คน`);
        nm.title = `รับเลเวล ${it.range.min}–${it.range.max}${it.map ? ` · ${d.mapNameOf(it.map)}` : ""}`;
        const rg = el("small", "pp-sub2", `รับ Lv.${it.range.min}–${it.range.max}`);
        const left = el("div", "pp-l1"); left.append(nm, rg);
        row.append(left, b); findList.appendChild(row);
      }
      list.replaceChildren();
      if (!names.length) list.appendChild(el("p", "pp-empty", "ไม่มีผู้เล่นอื่นในแมพนี้ตอนนี้"));
      for (const n of names) {
        const row = el("div", "pp-row"), b = el("button", "pp-btn", cooling.includes(n) ? "เชิญแล้ว" : "ชวน"); b.type = "button";
        b.disabled = cooling.includes(n); b.setAttribute("aria-label", `ชวน ${n} เข้าปาตี้`);
        b.addEventListener("click", () => invite(n));
        row.append(el("span", "pp-nm", n), b); list.appendChild(row);
      }
    } else {
      members.replaceChildren();
      for (const r of memberRows(party, d.myId, d.getMyMap(), d.mapNameOf, d.getSelf())) {
        const row = el("div", `pp-mem${r.noExp ? " far" : ""}`); row.title = r.tip;
        const l1 = el("div", "pp-l1"); l1.append(el("span", "pp-nm", `${r.isLeader ? "👑 " : ""}${r.isMe ? "คุณ" : r.name}`), el("span", "pp-lv", r.level ? `Lv.${r.level}` : ""));
        const hp = el("div", "pp-hp"); const f = el("i"); f.style.width = `${r.hpPct}%`; hp.appendChild(f);
        row.append(l1, hp, el("div", "pp-sub2", r.sub)); members.appendChild(row);
      }
      pHint.textContent = frameHint(party, d.myId);
      const leader = party.leader === d.myId;
      rangeP.textContent = party.open && party.range ? `เปิดรับสมาชิก · รับเลเวล ${party.range.min}–${party.range.max} (เลเวลทุกคนห่างกันไม่เกิน 10 จึงได้ EXP ร่วมกัน)` : "ปิดรับสมาชิกอยู่ (ชวนด้วยชื่อได้)";
      openRow.hidden = !leader; openBtn.textContent = party.open ? "ปิดรับ" : "เปิดรับ";
    }
    place();
  }

  /** วางแผงด้วยตัวเลือกเดียวกับกรอบสมาชิก/แผงเควส: ไม่ทับการ์ด เมนูเหรียญ แชท จอยสติ๊ก ปุ่มโจมตี · ล้นความสูง = เลื่อนในแผง (กรอบสมาชิกถูกซ่อนระหว่างแผงเปิด เพราะแผงแสดงสมาชิกชุดเดียวกัน) */
  function place() {
    if (root.hidden) return;
    root.style.maxHeight = "none"; root.style.left = "0px"; root.style.top = "0px"; root.style.width = `${Math.min(340, innerWidth - 24)}px`;
    const need = Math.min(Math.ceil(root.scrollHeight), 140);   // ขอที่ว่างขั้นต่ำพอเห็นหัว+บางแถว (จอเตี้ย) ที่เหลือเลื่อนในแผง
    const slot = pickSlot(Math.min(340, innerWidth - 24), need);
    root.style.left = `${Math.round(slot.left)}px`; root.style.top = `${Math.round(slot.top)}px`;
    root.style.width = `${Math.round(Math.min(340, innerWidth - 24, slot.width))}px`;
    root.style.maxHeight = `${Math.max(120, Math.floor(slot.maxBottom - slot.top))}px`;
  }
  const onResize = () => place();
  window.addEventListener("resize", onResize);
  const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" && !root.hidden) { e.stopImmediatePropagation(); e.preventDefault(); close(); } };

  function open() {
    if (!root.hidden) return;
    root.hidden = false; d.onOpenChange?.(true); render(true); askList();
    document.addEventListener("keydown", onKey, true);
    let tick = 0;
    timer = window.setInterval(() => { render(); if (++tick % 5 === 0) askList(); }, 1000);   // ผู้เล่นเข้า/ออกแมพ + cooldown หมด · รายการปาตี้เปิดรับรีเฟรชทุก 5 วิ
  }
  function close() {
    if (root.hidden) return;
    root.hidden = true; clearInterval(timer); timer = 0; document.removeEventListener("keydown", onKey, true); d.onOpenChange?.(false);
  }
  x.addEventListener("click", close);
  return {
    toggle(): boolean { if (root.hidden) open(); else close(); return !root.hidden; },
    isOpen: () => !root.hidden,
    /** ข้อมูลปาตี้/ค่าตัวเอง/แมพเปลี่ยน */
    refresh() { if (!root.hidden) render(); },
    /** server ตอบ party_list: รายการปาตี้เปิดรับ */
    setList(items: PartyListItem[]) { openItems = items; if (!root.hidden) render(true); },
    /** server ปฏิเสธคำเชิญ (party_error): คืนปุ่ม "ชวน" ของคำเชิญที่เพิ่งส่ง (ภายใน 2 วินาที) */
    onError() { const now = Date.now(); for (const k of Object.keys(sent)) if (now - sent[k] < 2000) delete sent[k]; if (!root.hidden) render(true); },
    destroy() { close(); window.removeEventListener("resize", onResize); root.remove(); },
    el: root,
  };
}
export type PartyPanel = ReturnType<typeof createPartyPanel>;
