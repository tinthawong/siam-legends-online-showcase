// UI เพื่อน (?friends=1): แผงเพื่อน + เมนูแตะผู้เล่น (เพิ่มเพื่อน) + ป้ายจำนวนคำขอค้าง
// โหลดด้วย dynamic import จาก chat.ts เฉพาะเมื่อ ?friends=1 (ไม่อยู่ใน main chunk) · สถานะจริงอยู่ที่ server — ที่นี่แค่แสดงผลและส่งความตั้งใจ
import { roomLabel } from "../channel";
import "./friendsUi.css";
import "./friendsUiFx.css";
import { MAPS } from "../../../shared/map";
import type { ChatClientMsg, ChatServerMsg, ClientMsg, FriendState, PartyView } from "../../../shared/protocol";
import { badgeText, friendErrorText, friendOkText, partyInviteErrorText, relationOf } from "./friendsModel";
import { createFriendsPanel } from "./friendsPanel";

export interface FriendsUiDeps {
  myId: string;
  myName: string;
  nearby(): string[];
  send(m: ChatClientMsg): boolean;
  toast(text: string): void;
  getParty(): PartyView | null;
  getMyMap(): string | null;
  /** จำนวนคำขอค้าง (ป้ายที่ปุ่มเพื่อนในเมนู) เปลี่ยน */
  onBadge?(text: string | null): void;
  /** หน้าตาใหม่ตามดีไซน์ (?friendsui=0 = หน้าตาเดิม) + ตัวช่วยที่แท็บ/แถวเพื่อนใช้ (ต่อกับระบบแชทเดิม ไม่มีข้อความใหม่) */
  fx?: boolean;
  blocks?(): readonly { account: string; name?: string }[];
  unblock?(account: string): void;
  whisper?(name: string): void;
  block?(name: string): void;
  gameSend?(m: ClientMsg): boolean;
}
export interface MenuEntry { label: string; fn: () => void; disabled?: boolean; }

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = "", text?: string) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const mapNameOf = (id: string | null) => roomLabel(id, (m) => MAPS[m]?.name ?? "");   // id = ชื่อห้อง (แมพ หรือ แมพ~ช่อง)

export function createFriendsUi(d: FriendsUiDeps) {
  let state: FriendState | null = null;
  let disabled = false;
  let menu: HTMLElement | null = null;
  const seenIncoming = new Set<string>();   // คำขอที่เคยแจ้งแล้ว (ไม่เด้งซ้ำเมื่อ state ส่งมาใหม่)
  let primed = false;                       // state แรกหลังต่อ = ไม่เด้งแจ้งคำขอเก่าที่ค้างอยู่

  const panel = createFriendsPanel({
    myId: d.myId, myName: d.myName, send: d.send, toast: d.toast, getState: () => state, getParty: d.getParty, getMyMap: d.getMyMap,
    mapNameOf, nearby: d.nearby, isDisabled: () => disabled, fx: d.fx, blocks: d.blocks, unblock: d.unblock, whisper: d.whisper, block: d.block, gameSend: d.gameSend,
  });

  // ---------------- เมนูแตะผู้เล่น ----------------
  function closeMenu() { menu?.remove(); menu = null; document.removeEventListener("pointerdown", outside, true); document.removeEventListener("keydown", onKey, true); }
  const outside = (ev: Event) => { if (menu && !menu.contains(ev.target as Node)) closeMenu(); };
  const onKey = (ev: KeyboardEvent) => { if (ev.key === "Escape") { ev.stopPropagation(); closeMenu(); } };
  /** รายการเมนูเพื่อนของผู้เล่นชื่อนี้ (ใช้ทั้งเมนูแตะผู้เล่นของปาตี้ และเมนูชื่อในแชท) */
  function menuEntries(name: string): MenuEntry[] {
    if (name === d.myName) return [];
    const rel = relationOf(state, name);
    if (disabled) return [{ label: "เพิ่มเพื่อน (ระบบยังไม่เปิด)", fn: () => {}, disabled: true }];
    if (rel === "friend") return [{ label: "เป็นเพื่อนกันแล้ว", fn: () => {}, disabled: true }];
    if (rel === "sent") return [{ label: "ส่งคำขอเป็นเพื่อนแล้ว", fn: () => {}, disabled: true }];
    if (rel === "incoming") {
      const r = state?.incoming.find((x) => x.name.toLowerCase() === name.toLowerCase());
      return [{ label: "รับเป็นเพื่อน", fn: () => { if (r && !d.send({ t: "friend_accept", id: r.id })) d.toast("แชทยังไม่เชื่อมต่อ ลองใหม่อีกครั้ง"); } }];
    }
    return [{ label: "เพิ่มเพื่อน", fn: () => { if (!d.send({ t: "friend_request", name })) d.toast("แชทยังไม่เชื่อมต่อ ลองใหม่อีกครั้ง"); } }];
  }
  /** เมนูเล็กของตัวเอง (ใช้เมื่อ ?party=1 ปิดอยู่ จึงไม่มีเมนูผู้เล่นของปาตี้) */
  function openPlayerMenu(o: { name: string; x: number; y: number }) {
    const items = menuEntries(o.name); if (!items.length) return;
    closeMenu();
    const m = el("div", d.fx ? "fx" : ""); m.id = "friends-menu"; m.setAttribute("role", "menu");
    m.appendChild(el("div", "fm-head", o.name));
    for (const it of items) {
      const b = el("button", "fm-item", it.label); b.type = "button"; b.setAttribute("role", "menuitem"); b.disabled = !!it.disabled;
      b.onclick = () => { closeMenu(); it.fn(); }; m.appendChild(b);
    }
    document.body.appendChild(m); menu = m;
    const r = m.getBoundingClientRect();
    m.style.left = `${Math.max(6, Math.min(o.x, innerWidth - r.width - 6))}px`; m.style.top = `${Math.max(6, Math.min(o.y, innerHeight - r.height - 6))}px`;
    setTimeout(() => { if (menu === m) { document.addEventListener("pointerdown", outside, true); document.addEventListener("keydown", onKey, true); } }, 0);
  }

  // ---------------- ข้อความจาก server ----------------
  function onMsg(m: ChatServerMsg) {
    switch (m.t) {
      case "friend_state": {
        disabled = false;
        const was = state; state = m.state;
        const fresh = m.state.incoming.filter((r) => !seenIncoming.has(r.id));
        for (const r of m.state.incoming) seenIncoming.add(r.id);
        for (const id of [...seenIncoming]) if (!m.state.incoming.some((r) => r.id === id)) seenIncoming.delete(id);
        if (primed && was) for (const r of fresh) d.toast(`${r.name} ขอเป็นเพื่อนกับคุณ`);
        primed = true;
        d.onBadge?.(badgeText(state)); panel.refresh(); break;
      }
      case "friend_ok": { const t = friendOkText(m.what, m.name); if (t) d.toast(t); panel.onResult(true, ""); break; }
      case "friend_error": {
        if (m.code === "DISABLED") { disabled = true; panel.refresh(); if (panel.isOpen()) d.toast(friendErrorText(m.code)); break; }
        const t = friendErrorText(m.code, m.extra); d.toast(t); panel.onResult(false, t); break;
      }
      case "party_error": d.toast(partyInviteErrorText(m.code, m.extra)); break;   // ผลของ "ชวนเข้าปาร์ตี้" จากแผงเพื่อน (ถ้า UI ปาตี้ไม่ได้เปิดอยู่ จะไม่มีใครแสดงข้อความนี้)
    }
  }

  return {
    onMsg,
    togglePanel: () => panel.toggle(),
    isOpen: () => panel.isOpen(),
    /** ข้อมูลที่แผงใช้เปลี่ยน (ปาตี้/แมพ/ผู้เล่นในแมพ) */
    refresh: () => panel.refresh(),
    menuEntries,
    openPlayerMenu,
    /** สถานะล่าสุด (chat.ts เก็บไว้เติมให้ตอนโมดูลโหลดเสร็จช้ากว่าข้อความแรก) */
    badge: () => badgeText(state),
    destroy() { closeMenu(); panel.destroy(); },
    _state: () => ({ panelOpen: panel.isOpen(), panel: panel.el, state, disabled, menuOpen: !!menu, seen: [...seenIncoming] }),
  };
}
export type FriendsUi = ReturnType<typeof createFriendsUi>;
