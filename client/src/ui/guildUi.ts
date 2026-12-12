// UI กิลด์ (?guild=1): ปุ่ม "กิลด์" มุมจอ + แผงกิลด์ (สมาชิก/ประกาศ/คำเชิญ/สร้าง) · โหลดด้วย dynamic import จาก chat.ts เฉพาะ ?guild=1
// สถานะจริงอยู่ที่ server — ที่นี่แค่แสดงผลและส่งความตั้งใจ · ฝั่ง server ต้องเปิด GUILD_ENABLED ด้วย (ปิดอยู่ = ตอบ DISABLED)
import { GUILD_MIN_LEVEL, GUILD_NOTICE_MAX, GUILD_ROLE_NAME, type GuildErrorCode } from "../../../shared/guildConfig";
import type { ChatClientMsg, ChatServerMsg, GuildView, GuildInviteView } from "../../../shared/protocol";

export const guildFlag = (search: string): boolean => { try { return new URLSearchParams(search).get("guild") !== "0"; } catch { return false; } };

export interface GuildUiDeps { send(m: ChatClientMsg): boolean; toast(text: string): void }

const ERR: Record<GuildErrorCode, string> = {
  DISABLED: "ระบบกิลด์ยังไม่เปิด", BAD_REQUEST: "ข้อมูลไม่ถูกต้อง", BAD_NAME: "ชื่อกิลด์มีคำไม่เหมาะสม", NOT_FOUND: "ไม่พบผู้เล่น", SELF: "ทำกับตัวเองไม่ได้",
  LEVEL: `ต้องเลเวล ${GUILD_MIN_LEVEL} ขึ้นไป`, NAME_TAKEN: "ชื่อกิลด์นี้มีคนใช้แล้ว", ALREADY_IN_GUILD: "อยู่ในกิลด์แล้ว", NOT_IN_GUILD: "ยังไม่มีกิลด์",
  NOT_ALLOWED: "ตำแหน่งนี้ทำไม่ได้", GUILD_FULL: "กิลด์เต็มแล้ว", TARGET_IN_GUILD: "ผู้เล่นนี้มีกิลด์แล้ว", ALREADY_INVITED: "เชิญไปแล้ว",
  NO_INVITE: "ไม่มีคำเชิญนี้ (อาจหมดอายุ)", OFFICER_LIMIT: "รองหัวหน้าเต็มแล้ว", LEADER_MUST_TRANSFER: "หัวหน้าต้องโอนตำแหน่งหรือยุบกิลด์ก่อน",
  RATE_LIMITED: "เชิญถี่เกินไป รอสักครู่", BUSY: "ระบบไม่ว่าง ลองใหม่",
};
const OK: Record<string, string> = {
  created: "สร้างกิลด์แล้ว", invited: "ส่งคำเชิญแล้ว", accepted: "เข้ากิลด์แล้ว", declined: "ปฏิเสธคำเชิญแล้ว", left: "ออกจากกิลด์แล้ว",
  kicked: "เชิญออกแล้ว", promoted: "ตั้งรองหัวหน้าแล้ว", demoted: "ลดตำแหน่งแล้ว", leader: "โอนหัวหน้าแล้ว", notice: "บันทึกประกาศแล้ว", disbanded: "ยุบกิลด์แล้ว",
};

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, text?: string, css = "") => { const e = document.createElement(tag); if (text !== undefined) e.textContent = text; if (css) e.style.cssText = css; return e; };
const BTN = "margin:2px;padding:3px 8px;border:1px solid #c9a24a;background:#2a1f12;color:#f3dca0;border-radius:4px;cursor:pointer;font-size:12px";

export function createGuildUi(d: GuildUiDeps) {
  let guild: GuildView | null = null, invites: GuildInviteView[] = [];
  const btn = el("button", "กิลด์", "position:fixed;left:8px;top:96px;z-index:60;" + BTN);
  const panel = el("div", "", "position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:70;width:min(360px,94vw);max-height:80vh;overflow:auto;background:#1d150c;border:2px solid #c9a24a;border-radius:8px;padding:10px;color:#f3dca0;font-size:13px;display:none");
  document.body.append(btn, panel);

  const act = (m: ChatClientMsg) => () => { d.send(m); };
  const ask = (label: string, then: (v: string) => void, init = "") => { const v = window.prompt(label, init); if (v !== null && v.trim()) then(v.trim()); };

  function render() {
    panel.textContent = "";
    const head = el("div", "", "display:flex;justify-content:space-between;align-items:center;margin-bottom:6px");
    head.append(el("b", guild ? `กิลด์ ${guild.name}` : "กิลด์"));
    const x = el("button", "✕", BTN); x.onclick = () => { panel.style.display = "none"; }; head.append(x);
    panel.append(head);
    if (invites.length) {
      panel.append(el("div", "คำเชิญ", "margin-top:4px;font-weight:bold"));
      for (const i of invites) {
        const row = el("div", `${i.guildName} (จาก ${i.from}) `);
        const a = el("button", "รับ", BTN); a.onclick = act({ t: "guild_accept", id: i.guildId });
        const n = el("button", "ปฏิเสธ", BTN); n.onclick = act({ t: "guild_decline", id: i.guildId });
        row.append(a, n); panel.append(row);
      }
    }
    if (!guild) {
      panel.append(el("div", `เลเวล ${GUILD_MIN_LEVEL} ขึ้นไปสร้างกิลด์ได้`, "margin:6px 0"));
      const c = el("button", "สร้างกิลด์", BTN); c.onclick = () => ask("ชื่อกิลด์ (2–16 ตัว)", (name) => d.send({ t: "guild_create", name })); panel.append(c);
      return;
    }
    const me = guild.myRole, can = me !== "member";
    panel.append(el("div", `สมาชิก ${guild.members.length}/${guild.max} · ตำแหน่งของฉัน: ${GUILD_ROLE_NAME[me]}`, "margin:4px 0"));
    panel.append(el("div", guild.notice ? `ประกาศ: ${guild.notice}` : "ยังไม่มีประกาศ", "margin:4px 0;opacity:.85"));
    const bar = el("div");
    if (can) {
      const inv = el("button", "เชิญ", BTN); inv.onclick = () => ask("ชื่อตัวละครที่จะเชิญ", (name) => d.send({ t: "guild_invite", name })); bar.append(inv);
      const nt = el("button", "แก้ประกาศ", BTN); nt.onclick = () => ask(`ประกาศ (ไม่เกิน ${GUILD_NOTICE_MAX} ตัว)`, (text) => d.send({ t: "guild_notice", text }), guild!.notice); bar.append(nt);
    }
    if (me === "leader") { const ds = el("button", "ยุบกิลด์", BTN); ds.onclick = () => { if (window.confirm("ยุบกิลด์? ย้อนกลับไม่ได้")) d.send({ t: "guild_disband" }); }; bar.append(ds); }
    else { const lv = el("button", "ออกจากกิลด์", BTN); lv.onclick = () => { if (window.confirm("ออกจากกิลด์?")) d.send({ t: "guild_leave" }); }; bar.append(lv); }
    panel.append(bar);
    for (const m of guild.members) {
      const row = el("div", "", "display:flex;align-items:center;gap:4px;padding:2px 0;border-top:1px solid #3a2c18");
      row.append(el("span", m.online ? "●" : "○", `color:${m.online ? "#6c6" : "#777"}`), el("span", `${m.name} Lv.${m.level}`, "flex:1"), el("span", GUILD_ROLE_NAME[m.role], "opacity:.7"));
      if (m.id !== undefined && me === "leader" && m.role !== "leader") {
        const pr = el("button", m.role === "officer" ? "ลด" : "ตั้งรอง", BTN); pr.onclick = act({ t: m.role === "officer" ? "guild_demote" : "guild_promote", id: m.id });
        const ld = el("button", "โอน", BTN); ld.onclick = () => { if (window.confirm(`โอนหัวหน้าให้ ${m.name}?`)) d.send({ t: "guild_leader", id: m.id }); };
        row.append(pr, ld);
      }
      if (can && m.role !== "leader" && (me === "leader" || m.role === "member")) { const k = el("button", "เตะ", BTN); k.onclick = () => { if (window.confirm(`เชิญ ${m.name} ออก?`)) d.send({ t: "guild_kick", id: m.id }); }; row.append(k); }
      panel.append(row);
    }
  }

  btn.onclick = () => { const open = panel.style.display === "none"; panel.style.display = open ? "block" : "none"; if (open) { d.send({ t: "guild_get" }); render(); } };
  document.addEventListener("open-guild", () => btn.click());

  return {
    onMsg(m: ChatServerMsg) {
      if (m.t === "guild_state") { guild = m.guild; invites = m.invites; if (panel.style.display !== "none") render(); if (invites.length) btn.textContent = `กิลด์ (${invites.length})`; else btn.textContent = "กิลด์"; }
      else if (m.t === "guild_ok") d.toast(OK[m.what] ? `${OK[m.what]}${m.name ? ` · ${m.name}` : ""}` : "สำเร็จ");
      else if (m.t === "guild_error") d.toast(ERR[m.code] ?? "ทำไม่ได้");
    },
    destroy() { btn.remove(); panel.remove(); },
  };
}
export type GuildUi = ReturnType<typeof createGuildUi>;
