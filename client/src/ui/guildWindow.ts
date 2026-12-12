// หน้ากิลด์ (ดีไซน์ผู้ใช้ siam_guild.html 2026-10-19 · คลาสหลัก gd- · หน้าต่างย่อย/สกิล/ภารกิจใช้ gw- เดิม · ?guild=1 · ต้องเปิด GUILD_ENABLED + GUILD_V2_ENABLED ฝั่ง server และรัน migrations 0030 + 0035): ข้อมูลกิลด์ · สมาชิก · สกิล · ภารกิจ · ค้นหา · สร้าง
// ที่นี่แค่แสดงผลและส่งความตั้งใจ (guild_* / guild2_* ทางแชท · guild_create_pay / guild_donate ทางเกม เพราะหักเบี้ย) · server ตัดสินทุกอย่างแล้วส่งสถานะกลับ
import "./guildWindow.css";
import { GUILD_MIN_LEVEL, GUILD_NOTICE_MAX, type GuildError2, type GuildErrorCode } from "../../../shared/guildConfig";
import { NAME_RE } from "../../../shared/constants";
import {
  GUILD_CHECKIN_POINTS, GUILD_CREATE_COST, GUILD_DONATE_AMOUNTS, GUILD_DONATE_DAILY, GUILD_EMBLEMS, GUILD_NAME_MAX_V2, GUILD_QUESTS, GUILD_RANK_NAME, GUILD_RANK_ORDER, GUILD_SKILLS, guildSkillCost, GUILD_SKILL_MAX,
  canManage, canReviewApps, donatePoints, rankOf, type GuildRank,
} from "../../../shared/guild2";
import type { ChatClientMsg, ChatServerMsg, Guild2State, GuildFindRow, GuildInviteView, GuildView } from "../../../shared/protocol";
import { guildBridge } from "./guildBridge";
import { blockingOverlayOpen } from "./escapeKey";

export interface GuildWindowDeps {
  send(m: ChatClientMsg): boolean; toast(text: string): void;
  inviteParty?(name: string): boolean; profile?(name: string): void; whisper?(name: string): void;
}
export interface GuildWindowApi { onMsg(m: ChatServerMsg): void; open(): void; close(): void; toggle(): void; destroy(): void; isOpen(): boolean }

const ERR: Partial<Record<GuildErrorCode | GuildError2, string>> = {
  DISABLED: "ระบบกิลด์ยังไม่เปิด", NOT_READY: "ระบบกิลด์ยังไม่พร้อม", BAD_REQUEST: "ข้อมูลไม่ถูกต้อง", BAD_NAME: "ชื่อกิลด์มีคำไม่เหมาะสม", NOT_FOUND: "ไม่พบรายการนี้", SELF: "ทำกับตัวเองไม่ได้", LEVEL: `ต้องเลเวล ${GUILD_MIN_LEVEL} ขึ้นไป`,
  NAME_TAKEN: "ชื่อกิลด์นี้มีคนใช้แล้ว", ALREADY_IN_GUILD: "คุณมีกิลด์อยู่แล้ว", NOT_IN_GUILD: "คุณยังไม่มีกิลด์", NOT_ALLOWED: "ตำแหน่งนี้ทำไม่ได้", GUILD_FULL: "กิลด์เต็มแล้ว",
  TARGET_IN_GUILD: "ผู้เล่นนี้มีกิลด์แล้ว", NO_INVITE: "ไม่มีคำเชิญนี้ (อาจหมดอายุ)", OFFICER_LIMIT: "รองหัวกิลด์เต็มแล้ว", LEADER_MUST_TRANSFER: "หัวกิลด์ต้องโอนตำแหน่งหรือยุบกิลด์ก่อนออก",
  RATE_LIMITED: "ทำเร็วเกินไป รอสักครู่", BUSY: "ระบบไม่ว่าง ลองใหม่อีกครั้ง", COOLDOWN: "เพิ่งออกจากกิลด์ เข้ากิลด์ใหม่ได้หลังครบ 24 ชั่วโมง", ALREADY_CHECKED: "วันนี้เช็กชื่อแล้ว",
  DONATE_LIMIT: `วันนี้บริจาคครบ ${GUILD_DONATE_DAILY} ครั้งแล้ว`, NO_POINTS: "แต้มกิลด์ไม่พอ", MAX_LEVEL: "สกิลนี้สูงสุดแล้ว", NOT_DONE: "ภารกิจยังไม่สำเร็จ",
  ALREADY_CLAIMED: "ภารกิจนี้รับรางวัลแล้ว", APPLIED: "ส่งใบสมัครไปแล้ว รอการอนุมัติ", NOT_MEMBER: "คุณไม่ใช่สมาชิก", BAD_TAG: "คำย่อต้องเป็นตัวอักษรไทย/อังกฤษ/ตัวเลข 1–5 ตัว",
};
const esc = (s: string | null | undefined) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const num = (n: number) => n.toLocaleString("en-US");
const CLS: Record<string, string> = { muay: "นักมวย", dual: "ดาบคู่", gun: "นักปืน", hermit: "นักบุญ" };
const ago = (at: number, now = Date.now()): string => {
  const m = Math.floor(Math.max(0, now - at) / 60_000);
  if (at <= 0) return "นานแล้ว";
  if (m < 1) return "เมื่อกี้"; if (m < 60) return `${m} นาทีที่แล้ว`;
  const h = Math.floor(m / 60); if (h < 24) return `${h} ชม.ที่แล้ว`;
  return `${Math.floor(h / 24)} วันที่แล้ว`;
};
const when = (t: number) => { const d = new Date(t), M = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."]; return `${d.getDate()} ${M[d.getMonth()]} ${d.getFullYear() + 543}`; };
const emb = (i: number, size?: number) => {
  const e = GUILD_EMBLEMS[i] ?? GUILD_EMBLEMS[0];
  if (e.img) return `<div class="gw-emb gw-emb-img" style="${size ? `--gw-s:${size}px` : ""}"><img src="${e.img}" alt="" draggable="false"></div>`;
  return `<div class="gw-emb" style="--gw-c1:${e.c1};--gw-c2:${e.c2};${size ? `--gw-s:${size}px` : ""}">${e.glyph}</div>`;
};
/** ตราแบบโล่ (ดีไซน์ใหม่): ตราภาพวาด = ภาพ · ตราสี = โล่ไล่สีของตรา + สัญลักษณ์ */
const shield = (i: number, cls = "") => {
  const e = GUILD_EMBLEMS[i] ?? GUILD_EMBLEMS[0];
  if (e.img) return `<span class="gd-em gd-em-img ${cls}"><img src="${e.img}" alt="" draggable="false"></span>`;
  return `<span class="gd-em ${cls}" style="--c1:${e.c1};--c2:${e.c2}">${e.glyph}</span>`;
};
const COWRIE = "/ui/guild/v2/cowrie.webp", GOLD = "/ui/guild/v2/gold.webp";
const rkPill = (r: GuildRank) => `<span class="gw-pill2 gw-r${4 - GUILD_RANK_ORDER[r]}">${GUILD_RANK_NAME[r]}</span>`;
const RL: Record<GuildRank, string> = { leader: "l", officer: "d", elder: "e", member: "mm" };
const rl = (r: GuildRank) => `<span class="gd-rl ${RL[r]}">${GUILD_RANK_NAME[r]}</span>`;
const ROLE_RANK = (role: GuildView["members"][number]["role"], elder: boolean): GuildRank => rankOf(role, elder);

type GTab = "info" | "mem" | "req" | "skill" | "quest"; type FTab = "find" | "mk";

export function createGuildWindow(d: GuildWindowDeps): GuildWindowApi {
  const ov = document.createElement("div"); ov.id = "gw-ov"; ov.hidden = true; document.body.appendChild(ov);
  const toastEl = document.createElement("div"); toastEl.className = "gw-toast"; toastEl.setAttribute("role", "status"); ov.appendChild(toastEl);
  const S = {
    guild: null as GuildView | null, invites: [] as GuildInviteView[], st: null as Guild2State | null, find: [] as GuildFindRow[],
    got1: false, got2: false, off: "" as "" | "DISABLED" | "NOT_READY", retry2: 0, findAsked: false, findGot: false,
    sawState: false, tab: "info" as GTab, ftab: "find" as FTab, q: "", fil: 0, ffil: 1, don: GUILD_DONATE_AMOUNTS[1], cnm: "", cem: 0, crec: 0, modal: "" as "" | "leave" | "tag" | "ann" | "rights" | "member" | "apps" | "kick" | "disband", target: "",
  };
  let toastTimer = 0, searchTimer = 0;
  const toast = (t: string) => { toastEl.textContent = t; toastEl.classList.add("gw-on"); clearTimeout(toastTimer); toastTimer = window.setTimeout(() => toastEl.classList.remove("gw-on"), 2600); };
  const has = () => !!(S.guild && S.st);
  const myRank = (): GuildRank => S.st?.me.rank ?? "member";
  const memberOf = (id: string) => S.guild?.members.find((m) => m.id === id);
  const extraOf = (id: string) => S.st?.members.find((m) => m.id === id);
  const money = () => guildBridge.money?.() ?? 0;

  // ---------- หน้าหลัก ----------
  function tabsView(): string {
    const T: [string, string, number][] = has()
      ? [["info", "ข้อมูลกิลด์", 0], ["mem", "สมาชิก", 0], ...(canReviewApps(myRank()) ? [["req", "คำขอเข้า", S.st!.apps.length] as [string, string, number]] : []), ["skill", "สกิล/บริจาค", 0], ["quest", "ภารกิจกิลด์", S.st!.quests.filter((q) => q.cur >= q.max && !q.claimed).length]]
      : [["find", "ค้นหากิลด์", 0], ["mk", "สร้างกิลด์", 0]];
    const cur = has() ? S.tab : S.ftab;
    return T.map(([k, n, dot]) => `<button class="gd-tab ${cur === k ? "gd-on" : ""}" data-t="${k}">${n}${dot ? `<b class="gd-rd">${dot}</b>` : ""}</button>`).join("");
  }
  function home(): string {
    const g = S.guild!, st = S.st!, me = st.me, on = g.members.filter((m) => m.online).length, boss = g.members.find((m) => m.role === "leader");
    const myPts = extraOf(me.id)?.weekPts ?? 0;
    return `<div class="gd-box"><div class="gd-hero">${shield(st.emblem, "gd-big")}<div class="gd-tx"><h2><span>${esc(g.name)}</span>${canManage(me.rank) ? `<button class="gd-tagb" id="gw-etag" title="ตั้งคำย่อกิลด์">[${esc(st.tag)}] ✎</button>` : `<span class="gd-tagb gd-ro">[${esc(st.tag)}]</span>`}</h2><div class="gd-bar"><i style="width:${Math.min(100, (st.exp / Math.max(1, st.need)) * 100)}%"></i></div><small>กิลด์ Lv.${st.level} · EXP ${num(st.exp)} / ${num(st.need)} · หัวกิลด์ ${esc(boss?.name ?? "?")} · ตั้งเมื่อ ${when(g.createdAt)}</small></div></div>
      <div class="gd-stats"><div><small>สมาชิก</small><b>${g.members.length}/${g.max}</b></div><div><small>ออนไลน์ตอนนี้</small><b class="gd-gn">${on}</b></div><div><small>อันดับเซิร์ฟเวอร์</small><b>${st.rank > 0 ? "#" + st.rank : "—"}</b></div><div><small>แต้มของฉัน (สัปดาห์นี้)</small><b>${num(myPts)}</b></div></div>
      <div class="gd-ann"><h4>ประกาศ ${canManage(me.rank) ? '<button class="gd-btn gd-sm" id="gw-eann">✎ แก้ไข</button>' : ""}</h4><p>${esc(g.notice || "ยังไม่มีประกาศ")}</p></div>
      <div class="gd-acts"><button class="gd-btn gd-ok" id="gw-cin" ${me.checked ? "disabled" : ""}>${me.checked ? "เช็กชื่อแล้ววันนี้ ✓" : `เช็กชื่อกิลด์ (+${GUILD_CHECKIN_POINTS} แต้มกิลด์)`}</button><button class="gd-btn" id="gw-godon">บริจาค (เหลือ ${me.donationsLeft}/${GUILD_DONATE_DAILY})</button><button class="gd-btn" id="gw-chat">💬 แชทกิลด์</button><button class="gd-btn gd-out" id="gw-leave">ออกจากกิลด์</button></div>
      <div class="gd-note">ตำแหน่งคุณ ${rl(me.rank)} · วันนี้เช็กชื่อแล้ว ${st.checkedCount}/${g.members.length} คน</div></div>
      <div class="gd-box gd-mt"><h4 class="gd-h4">ความเคลื่อนไหวล่าสุด</h4><div class="gw-lg">${st.log.length ? st.log.map((l) => `<div><b>${esc(l.who)}</b> ${esc(l.text)}<small>${ago(l.at)}</small></div>`).join("") : '<div class="gd-note">ยังไม่มีความเคลื่อนไหว</div>'}</div></div>`;
  }
  function members(): string {
    const g = S.guild!;
    let L = g.members.filter((m) => (!S.q || m.name.includes(S.q)) && (S.fil === 0 || m.online));
    const rk = (m: GuildView["members"][number]) => ROLE_RANK(m.role, !!extraOf(m.id)?.elder);
    L = L.slice().sort((a, b) => GUILD_RANK_ORDER[rk(b)] - GUILD_RANK_ORDER[rk(a)] || (extraOf(b.id)?.weekPts ?? 0) - (extraOf(a.id)?.weekPts ?? 0));
    const on = g.members.filter((m) => m.online).length, meId = ownId();
    const rows = L.map((m) => `<button class="gd-m ${m.id === meId ? "gd-me" : ""}" data-m="${esc(m.id)}"><span class="gd-av">${esc(m.name[0] ?? "?")}<i class="${m.online ? "" : "off"}"></i></span><b><span>${esc(m.name)}${m.id === meId ? " (คุณ)" : ""}</span>${rl(rk(m))}</b><div class="gd-ct"><b>${num(extraOf(m.id)?.weekPts ?? 0)}</b>แต้มสัปดาห์นี้</div><small>Lv.${m.level}${m.cls ? " · " + (CLS[m.cls] ?? m.cls) : ""} · ${m.online ? "ออนไลน์" : "ล่าสุด " + ago(extraOf(m.id)?.seen ?? 0)}</small></button>`).join("") || '<div class="gd-empty gd-box">ไม่พบสมาชิก</div>';
    return `<div class="gd-sum"><span>ออนไลน์ <b>${on}</b> คน</span><span>จากทั้งหมด <b>${g.members.length}/${g.max}</b></span><span class="gd-sp"></span><button class="gd-btn gd-sm" id="gw-rights">ตำแหน่งและสิทธิ์</button></div>
      <div class="gd-sr"><input class="gd-inp" id="gw-q" placeholder="ค้นหาชื่อสมาชิก" value="${esc(S.q)}" aria-label="ค้นหา"><div class="gd-seg"><button class="gd-tab ${S.fil === 0 ? "gd-on" : ""}" data-fil="0">ทั้งหมด</button><button class="gd-tab ${S.fil === 1 ? "gd-on" : ""}" data-fil="1">ออนไลน์</button></div></div>
      <div class="gd-ml">${rows}</div>`;
  }
  function reqView(): string {
    const st = S.st!;
    const set = canManage(myRank()) ? `<div class="gd-sum"><span>การรับสมาชิก</span><div class="gd-seg"><button class="gd-tab ${!st.approval ? "gd-on" : ""}" data-ap="0">เปิดอิสระ</button><button class="gd-tab ${st.approval ? "gd-on" : ""}" data-ap="1">ต้องอนุมัติ</button></div></div>` : "";
    return set + (st.apps.length ? `<div class="gd-gl">${st.apps.map((a) => `<div class="gd-g"><span class="gd-av">${esc(a.name[0] ?? "?")}</span><div class="gd-gi"><b><span>${esc(a.name)}</span><span class="gd-lv">Lv.${a.level}</span></b><small>ขอเข้าร่วมกิลด์</small></div><button class="gd-btn gd-sm" data-no="${esc(a.id)}">ปฏิเสธ</button><button class="gd-btn gd-pri gd-sm" data-ok="${esc(a.id)}">ตอบรับ</button></div>`).join("")}</div>` : '<div class="gd-empty gd-box">ไม่มีคำขอเข้ากิลด์</div>');
  }
  function skills(): string {
    const st = S.st!, can = canManage(st.me.rank);
    const left = `<div class="gw-col"><section class="gw-card"><div class="gw-ct"><h2>คลังกิลด์</h2></div><div class="gw-pts"><div><i>แต้มกิลด์</i><b>${num(st.points)}</b></div><div><i>เบี้ยบริจาครวม</i><b>${num(st.beads)}</b></div></div></section>
      <section class="gw-card"><div class="gw-ct"><h2>บริจาคเบี้ย</h2><span>1 แต้มต่อ 100 เบี้ย</span></div><div class="gw-amts">${GUILD_DONATE_AMOUNTS.map((a) => `<button class="gw-fc ${S.don === a ? "gw-on" : ""}" data-d="${a}">${num(a)}</button>`).join("")}</div>
      <div class="gw-row" style="padding-bottom:2px"><button class="gw-btn gw-gold gw-big" id="gw-don" ${st.me.donationsLeft <= 0 || money() < S.don ? "disabled" : ""}>${st.me.donationsLeft <= 0 ? "วันนี้บริจาคครบแล้ว" : money() < S.don ? "เบี้ยไม่พอ" : `บริจาค ${num(S.don)} เบี้ย`}</button></div>
      <div class="gw-note">วันนี้เหลือ ${st.me.donationsLeft}/${GUILD_DONATE_DAILY} ครั้ง · เบี้ยของคุณ ${num(money())} · ได้ ${donatePoints(S.don)} แต้ม + EXP กิลด์</div></section></div>`;
    const right = `<section class="gw-card"><div class="gw-ct"><h2>สกิลกิลด์</h2><span>บัฟถาวรสำหรับสมาชิกทุกคน · มีผลเฉพาะตอนเป็นสมาชิก</span></div><div class="gw-ql">${GUILD_SKILLS.map((s, i) => {
      const lv = st.skills[i] ?? 0, v = s.values[lv];
      return `<div class="gw-sk"><div class="gw-ic">${s.icon}</div><div><h4>${s.name} <span class="gw-note">Lv.${lv}/${GUILD_SKILL_MAX}</span></h4><div class="gw-pips">${Array.from({ length: GUILD_SKILL_MAX }, (_, j) => j + 1).map((k) => `<i class="${k <= lv ? "gw-f" : ""}"></i>`).join("")}</div><div class="gw-ef">${s.effect} +${v}${s.unit}${lv < GUILD_SKILL_MAX ? ` <span class="gw-note">(Lv.${lv + 1}: +${s.values[lv + 1]}${s.unit})</span>` : ""}</div></div>
        <button class="gw-btn ${lv >= GUILD_SKILL_MAX ? "gw-cream" : "gw-gold"}" data-u="${i}" ${!can || lv >= GUILD_SKILL_MAX ? "disabled" : ""}>${lv >= GUILD_SKILL_MAX ? "สูงสุดแล้ว" : `<span style="display:flex;flex-direction:column;line-height:1.15">อัปเกรด<small style="font-size:12px;font-weight:700">ใช้ ${num(guildSkillCost(lv))} แต้ม</small></span>`}</button></div>`;
    }).join("")}</div>${can ? "" : '<div class="gw-note">อัปเกรดได้เฉพาะหัวกิลด์/รองหัวกิลด์</div>'}</section>`;
    return `<div class="gw-two">${left}${right}</div>`;
  }
  function quests(): string {
    const st = S.st!;
    return `<section class="gw-card" style="flex:1"><div class="gw-ct"><h2>ภารกิจกิลด์</h2><span>รีเซ็ตทุกวัน 05:00</span></div><div class="gw-ql">${st.quests.map((q) => {
      const def = GUILD_QUESTS.find((x) => x.id === q.id); if (!def) return "";
      const done = q.cur >= q.max;
      return `<div class="gw-qs"><div class="gw-ic">${def.icon}</div><div><h4>${def.name}</h4><div class="gw-bar gw-g" style="height:14px;margin:6px 0 3px"><i style="width:${Math.min(100, (q.cur / q.max) * 100)}%"></i></div><div class="gw-note">${num(Math.min(q.cur, q.max))} / ${num(q.max)} · รางวัล +${def.reward} แต้มกิลด์</div></div>
        <button class="gw-btn ${done && !q.claimed ? "gw-gold" : "gw-cream"}" data-q="${q.id}" ${!done || q.claimed ? "disabled" : ""}>${q.claimed ? "รับแล้ว ✓" : done ? "รับรางวัล" : "ยังไม่สำเร็จ"}</button></div>`;
    }).join("")}</div><div class="gw-note">ความคืบหน้าฆ่ามอน/ดันเจี้ยนอัปเดตทุก ~5 นาที</div></section>`;
  }
  function findView(): string {
    const inv = S.invites.length ? `<div class="gd-box gd-inv"><h4 class="gd-h4">คำเชิญที่ได้รับ</h4>${S.invites.map((i) => `<div class="gd-g"><div class="gd-gi"><b><span>${esc(i.guildName)}</span></b><small>เชิญโดย ${esc(i.from)}</small></div><button class="gd-btn gd-sm" data-id="${esc(i.guildId)}">ปฏิเสธ</button><button class="gd-btn gd-pri gd-sm" data-ia="${esc(i.guildId)}">รับคำเชิญ</button></div>`).join("")}</div>` : "";
    const rows = S.find.map((g) => {
      const full = g.members >= g.max;
      const md = full ? '<span class="gd-md fu">เต็ม</span>' : g.approval ? '<span class="gd-md ap">ต้องอนุมัติ</span>' : '<span class="gd-md">เปิดรับ</span>';
      const label = full ? "เต็มแล้ว" : g.pending ? "ส่งคำขอแล้ว" : g.approval ? "ขอเข้าร่วม" : "เข้าร่วม";
      return `<div class="gd-g">${shield(g.emblem)}<div class="gd-gi"><b><span>${esc(g.name)}</span><span class="gd-lv">Lv.${g.level}</span>${md}</b><small>${g.leader ? `<span>หัวหน้า: ${esc(g.leader)}</span>` : ""}<span>สมาชิก ${g.members}/${g.max}</span>${g.blurb ? `<span class="gd-bl">${esc(g.blurb)}</span>` : ""}</small></div><button class="gd-btn ${!full && !g.pending && !g.approval ? "gd-pri" : ""}" data-j="${esc(g.id)}" ${g.pending || full ? "disabled" : ""}>${label}</button></div>`;
    }).join("") || '<div class="gd-empty gd-box">ไม่พบกิลด์</div>';
    return `${inv}<div class="gd-sr"><input class="gd-inp" id="gw-q" placeholder="ค้นหาชื่อกิลด์" value="${esc(S.q)}" maxlength="16" aria-label="ค้นหา"><div class="gd-seg"><button class="gd-tab ${S.ffil === 1 ? "gd-on" : ""}" data-ffil="1">เปิดรับ</button><button class="gd-tab ${S.ffil === 0 ? "gd-on" : ""}" data-ffil="0">ทั้งหมด</button></div></div><div class="gd-gl">${rows}</div>`;
  }
  function createView(): string {
    const lvOk = (guildBridge.level?.() ?? 999) >= GUILD_MIN_LEVEL, moneyOk = money() >= GUILD_CREATE_COST;
    const okName = NAME_RE.test(S.cnm) && S.cnm.length >= 2 && S.cnm.length <= GUILD_NAME_MAX_V2;
    const why = [!lvOk ? `ต้องถึง Lv.${GUILD_MIN_LEVEL}` : "", !moneyOk ? "เบี้ยไม่พอ" : "", S.cnm && !okName ? `ชื่อ 2–${GUILD_NAME_MAX_V2} ตัว ไทย/อังกฤษ/ตัวเลข/_` : ""].filter(Boolean).join(" · ");
    return `<div class="gd-fm"><div class="gd-box"><label class="gd-lb">ชื่อกิลด์ <em>${[...S.cnm].length}/${GUILD_NAME_MAX_V2}</em></label><input class="gd-inp gd-w" id="gw-cn" maxlength="${GUILD_NAME_MAX_V2}" placeholder="ตั้งชื่อกิลด์ (2–${GUILD_NAME_MAX_V2} ตัวอักษร)" value="${esc(S.cnm)}" aria-label="ชื่อกิลด์">
      <label class="gd-lb">ตราสัญลักษณ์</label><div class="gd-emp">${GUILD_EMBLEMS.map((_, i) => `<button data-e="${i}" class="${S.cem === i ? "gd-on" : ""}" aria-label="ตรา ${i + 1}">${shield(i, "gd-sm")}</button>`).join("")}</div></div>
      <div class="gd-box"><label class="gd-lb">การรับสมาชิก</label><div class="gd-seg"><button class="gd-tab ${S.crec === 0 ? "gd-on" : ""}" data-rc="0">เปิดอิสระ</button><button class="gd-tab ${S.crec === 1 ? "gd-on" : ""}" data-rc="1">ต้องอนุมัติ</button></div>
      <div class="gd-pv">${shield(S.cem)}<div class="gd-gi"><b><span>${esc(S.cnm || "ชื่อกิลด์ของคุณ")}</span><span class="gd-lv">Lv.1</span></b><small>สมาชิก 1 · ${S.crec === 0 ? "เปิดอิสระ" : "ต้องอนุมัติ"}</small></div></div>
      <div class="gd-cost"><img src="${COWRIE}" alt="">ค่าก่อตั้ง <b>${num(GUILD_CREATE_COST)}</b> เบี้ย <span class="gd-sp"></span><small>มี ${num(money())}</small></div><div class="gd-err">${why}</div>
      <button class="gd-btn gd-pri gd-w" id="gw-mk" ${okName && lvOk && moneyOk ? "" : "disabled"}>สร้างกิลด์</button></div></div>`;
  }
  const ownId = () => S.st?.me.id ?? "";

  function modalView(): string {
    const g = S.guild;
    switch (S.modal) {
      case "leave": {
        const leader = g?.myRole === "leader";
        const alone = (g?.members.length ?? 0) <= 1;
        const msg = leader ? (alone ? "คุณเป็นสมาชิกคนเดียว ออกแล้วกิลด์จะถูกยุบ" : "คุณเป็นหัวกิลด์ ออกแล้วตำแหน่งหัวกิลด์จะโอนให้สมาชิกที่อาวุโสสุดอัตโนมัติ") : `ออกจาก <b style="color:#8c2a22">${esc(g?.name ?? "")}</b> ?`;
        return `<div class="gw-mdl" role="dialog"><div class="gw-t">ออกจากกิลด์</div><div class="gw-c"><div>${msg}</div><div class="gw-note">บัฟกิลด์จะหายทันที และเข้ากิลด์ใหม่ได้หลังผ่านไป 24 ชั่วโมง</div><div class="gw-mrow"><button class="gw-btn gw-cream" id="gw-mc" style="height:46px">ยกเลิก</button><button class="gw-btn gw-red" id="gw-mo" style="height:46px">ออกจากกิลด์</button></div></div></div>`;
      }
      case "tag": return `<div class="gw-mdl"><div class="gw-t">ตั้งคำย่อกิลด์</div><div class="gw-c"><div>คำย่อจะขึ้นหน้าชื่อสมาชิกทุกคนในกิลด์ เช่น <b>[${esc(S.st?.tag ?? "")}]</b></div><input class="gw-inp" id="gw-tg" maxlength="10" value="${esc(S.st?.tag ?? "")}" aria-label="คำย่อกิลด์"><div class="gw-note">1–5 ตัวอักษร ไทย/อังกฤษ/ตัวเลข</div><div class="gw-mrow"><button class="gw-btn gw-cream" id="gw-mc" style="height:46px">ยกเลิก</button><button class="gw-btn gw-gold" id="gw-mo" style="height:46px">บันทึก</button></div></div></div>`;
      case "disband": return `<div class="gw-mdl"><div class="gw-t">ยุบกิลด์</div><div class="gw-c"><div>ยุบ <b style="color:#8c2a22">${esc(g?.name ?? "")}</b> ถาวร? สมาชิก ข้อมูล และแต้มทั้งหมดจะหาย</div><div class="gw-mrow"><button class="gw-btn gw-cream" id="gw-mc" style="height:46px">ยกเลิก</button><button class="gw-btn gw-red" id="gw-mdo" style="height:46px">ยุบกิลด์</button></div></div></div>`;
      case "ann": return `<div class="gw-mdl" style="width:min(520px,100%)"><div class="gw-t">แก้ไขประกาศกิลด์</div><div class="gw-c"><textarea class="gw-inp" id="gw-an" maxlength="${GUILD_NOTICE_MAX}" aria-label="ประกาศ">${esc(g?.notice ?? "")}</textarea><div class="gw-note">ไม่เกิน ${GUILD_NOTICE_MAX} ตัวอักษร</div><div class="gw-mrow"><button class="gw-btn gw-cream" id="gw-mc" style="height:46px">ยกเลิก</button><button class="gw-btn gw-gold" id="gw-mo" style="height:46px">บันทึก</button></div></div></div>`;
      case "rights": return `<div class="gw-mdl"><div class="gw-t">ตำแหน่งและสิทธิ์</div><div class="gw-c" style="gap:8px">${([["leader", "ทุกอย่าง (โอนหัวกิลด์ ยุบกิลด์ ตั้งรองหัวกิลด์)"], ["officer", "รับ/เชิญออกสมาชิก ประกาศ ตั้งผู้อาวุโส อัปเกรดสกิล ตั้งค่าการรับสมัคร"], ["elder", "รับสมัครสมาชิก"], ["member", "บริจาค เช็กชื่อ รับภารกิจ"]] as [GuildRank, string][]).map(([r, t]) => `<div style="display:flex;gap:10px;align-items:center">${rkPill(r)}<span style="font:600 15px var(--font-ui,Sarabun,sans-serif)">${t}</span></div>`).join("")}<div class="gw-mrow"><button class="gw-btn gw-gold" id="gw-mc" style="height:46px">ปิด</button></div></div></div>`;
      case "apps": return `<div class="gw-mdl" style="width:min(520px,100%)"><div class="gw-t">ใบสมัคร (${S.st?.apps.length ?? 0})</div><div class="gw-c" style="gap:8px">${(S.st?.apps ?? []).map((a) => `<div class="gw-sk" style="padding:8px 10px"><div class="gw-av" style="width:42px;height:42px">${esc(a.name[0] ?? "?")}</div><div><h4 style="font-size:16px">${esc(a.name)}</h4><div class="gw-note">Lv.${a.level}</div></div><div style="display:flex;gap:6px"><button class="gw-btn gw-gold" style="width:76px;height:38px;font-size:14px;flex:none" data-ok="${esc(a.id)}">รับ</button><button class="gw-btn gw-cream" style="width:76px;height:38px;font-size:14px;flex:none" data-no="${esc(a.id)}">ปฏิเสธ</button></div></div>`).join("") || '<div class="gw-note" style="text-align:center;padding:14px">ไม่มีใบสมัครค้าง</div>'}<div class="gw-mrow"><button class="gw-btn gw-cream" id="gw-mc" style="height:44px">ปิด</button></div></div></div>`;
      case "member": case "kick": {
        const x = memberOf(S.target); if (!x || !g || !S.st) return "";
        const ex = extraOf(x.id), xr = ROLE_RANK(x.role, !!ex?.elder), mr = myRank(), self = x.id === ownId(), above = GUILD_RANK_ORDER[mr] > GUILD_RANK_ORDER[xr];
        if (S.modal === "kick") return `<div class="gw-mdl"><div class="gw-t">เชิญออกจากกิลด์</div><div class="gw-c"><div>เชิญ <b style="color:#8c2a22">${esc(x.name)}</b> ออกจากกิลด์ ?</div><div class="gw-mrow"><button class="gw-btn gw-cream" id="gw-mc" style="height:46px">ยกเลิก</button><button class="gw-btn gw-red" id="gw-mk2" style="height:46px">เชิญออก</button></div></div></div>`;
        const leader = mr === "leader", mgr = canManage(mr);
        const canUp = mgr && above && (xr === "member" || (leader && xr === "elder")), canDown = mgr && above && (xr === "elder" || (leader && xr === "officer")), canKick = mgr && above;
        return `<div class="gw-mdl"><div class="gw-t">${esc(x.name)}</div><div class="gw-c"><div style="display:flex;gap:12px;align-items:center"><div class="gw-av" style="width:56px;height:56px;font-size:24px">${esc(x.name[0] ?? "?")}<i class="${x.online ? "gw-o" : ""}"></i></div><div><div style="font:800 18px var(--font-ui,Sarabun,sans-serif)">Lv.${x.level}${x.cls ? " · " + (CLS[x.cls] ?? x.cls) : ""}</div><div style="margin-top:3px">${rkPill(xr)}</div><div class="gw-note">แต้มสัปดาห์นี้ ${num(ex?.weekPts ?? 0)} · ${x.online ? "ออนไลน์ตอนนี้" : "ออนไลน์ล่าสุด " + ago(ex?.seen ?? 0)}</div></div></div>
          <div class="gw-row" style="padding:0"><button class="gw-btn gw-cream" data-a="profile">ดูโปรไฟล์</button><button class="gw-btn gw-cream" data-a="whisper" ${self ? "disabled" : ""}>กระซิบ</button></div><div class="gw-row" style="padding:0"><button class="gw-btn gw-green" data-a="party" ${self || !x.online ? "disabled" : ""} style="width:100%;flex:1">ชวนเข้าปาร์ตี้</button></div>
          ${mgr && !self ? `<div class="gw-sec">จัดการ (หัวกิลด์/รอง)</div><div class="gw-row" style="padding:0"><button class="gw-btn gw-gold" id="gw-pro" ${canUp ? "" : "disabled"}>เลื่อนตำแหน่ง</button><button class="gw-btn gw-cream" id="gw-dem" ${canDown ? "" : "disabled"}>ลดตำแหน่ง</button></div><div class="gw-row" style="padding:0"><button class="gw-btn gw-red" id="gw-kick" ${canKick ? "" : "disabled"}>เชิญออกจากกิลด์</button>${leader ? '<button class="gw-btn gw-cream" id="gw-lead">โอนหัวกิลด์</button>' : ""}</div>` : ""}
          <div class="gw-mrow" style="padding:0"><button class="gw-btn gw-cream" id="gw-mc" style="height:44px">ปิด</button></div></div></div>`;
      }
      default: return "";
    }
  }

  function render() {
    const keep = ov.querySelector<HTMLElement>(".gd-scr")?.scrollTop ?? 0;
    const act = document.activeElement as HTMLElement | null;
    const focusId = act && ov.contains(act) ? act.id : "";
    const selStart = (act as HTMLInputElement | null)?.selectionStart ?? null;
    let tabs = "", body: string;
    if (S.off) body = `<div class="gd-box gd-empty"><div style="font-size:48px">🏰</div><h3>${S.off === "DISABLED" ? "ระบบกิลด์ยังไม่เปิด" : "ระบบกิลด์ยังไม่พร้อม"}</h3></div>`;
    else if (!S.got1 || !S.got2) body = '<div class="gd-box gd-empty">กำลังโหลด…</div>';
    else try {
      tabs = tabsView();
      body = has() ? ({ info: home, mem: members, req: reqView, skill: skills, quest: quests } as Record<GTab, () => string>)[S.tab]() : S.ftab === "find" ? findView() : createView();
    } catch (e) { console.error("[guild] render", e); body = `<div class="gd-box gd-empty">แสดงหน้านี้ไม่ได้ (${esc(String((e as Error)?.message ?? e))}) · ลองรีเฟรชหน้าเกม</div>`; }
    const gold = guildBridge.gold?.();
    ov.innerHTML = `<div class="gd-modal" role="dialog" aria-label="กิลด์"><div class="gd-in"><header class="gd-hd"><div class="gd-ttl">กิลด์ <small>· Guild</small></div><div class="gd-cur"><span class="gd-pill"><img class="gd-ic" src="${COWRIE}" alt="">${num(money())}</span>${gold !== undefined ? `<span class="gd-pill"><img class="gd-ic" src="${GOLD}" alt="">${num(gold)}</span>` : ""}</div><button class="gd-x" id="gw-close" aria-label="ปิด"></button></header>
      <div class="gd-tb" id="gw-tabs">${tabs}</div><div class="gd-pg"><div class="gd-scr" id="gw-view">${body}</div></div><div class="gw-modal" ${S.modal ? "" : "hidden"}>${modalView()}</div></div></div>`;
    ov.appendChild(toastEl);
    const w = ov.querySelector<HTMLElement>(".gd-scr"); if (w) w.scrollTop = keep;
    if (S.modal === "ann") ov.querySelector<HTMLTextAreaElement>("#gw-an")?.focus();
    if (S.modal === "tag") ov.querySelector<HTMLInputElement>("#gw-tg")?.focus();
    else if (focusId) { const e = ov.querySelector<HTMLInputElement>(`#${focusId}`); if (e) { e.focus(); if (selStart !== null) try { e.setSelectionRange(selStart, selStart); } catch { /* ไม่ใช่ช่องพิมพ์ */ } } }
  }

  const send = (m: ChatClientMsg) => { if (!d.send(m)) toast("ยังไม่ได้เชื่อมต่อแชท ลองใหม่อีกครั้ง"); };
  const search = () => send({ t: "guild2_search", q: S.q, open: S.ffil === 1 });
  const closeModal = () => { S.modal = ""; render(); };

  ov.addEventListener("click", (e) => {
    const t = e.target as HTMLElement;
    if (t === ov || t.closest("#gw-close")) { api.close(); return; }
    const tab = t.closest<HTMLElement>("[data-t]");
    if (tab) { const k = tab.dataset.t!; if (has()) S.tab = k as GTab; else { S.ftab = k as FTab; if (k === "find") search(); } S.q = ""; render(); return; }
    const fil = t.closest<HTMLElement>("[data-fil]"); if (fil) { S.fil = Number(fil.dataset.fil); render(); return; }
    const ff = t.closest<HTMLElement>("[data-ffil]"); if (ff) { S.ffil = Number(ff.dataset.ffil); render(); search(); return; }
    if (t.closest("#gw-chat")) { guildBridge.openChat ? guildBridge.openChat() : toast("เปิดแชทกิลด์จากแท็บ “กิลด์” ในหน้าแชท"); return; }
    if (t.closest("#gw-leave")) { S.modal = "leave"; render(); return; }
    if (t.closest("#gw-etag")) { S.modal = "tag"; render(); return; }
    if (t.closest("#gw-eann")) { S.modal = "ann"; render(); return; }
    if (t.closest("#gw-cin")) { send({ t: "guild2_checkin" }); return; }
    if (t.closest("#gw-godon")) { S.tab = "skill"; render(); return; }
    const ap = t.closest<HTMLElement>("[data-ap]"); if (ap) { send({ t: "guild2_set", approval: ap.dataset.ap === "1" }); return; }
    const m = t.closest<HTMLElement>("[data-m]"); if (m) { S.target = m.dataset.m!; S.modal = "member"; render(); return; }
    if (t.closest("#gw-apps")) { S.modal = "apps"; render(); return; }
    if (t.closest("#gw-rights")) { S.modal = "rights"; render(); return; }
    const dn = t.closest<HTMLElement>("[data-d]"); if (dn) { S.don = Number(dn.dataset.d); render(); return; }
    if (t.closest("#gw-don")) { if (!guildBridge.sendGame) { toast("เกมยังไม่พร้อม ลองใหม่อีกครั้ง"); return; } guildBridge.sendGame({ t: "guild_donate", amount: S.don }); return; }
    const up = t.closest<HTMLElement>("[data-u]"); if (up) { send({ t: "guild2_upgrade", skill: Number(up.dataset.u) }); return; }
    const qq = t.closest<HTMLElement>("[data-q]"); if (qq) { send({ t: "guild2_claim", q: qq.dataset.q! }); return; }
    const jn = t.closest<HTMLElement>("[data-j]"); if (jn) { send({ t: "guild2_join", id: jn.dataset.j! }); return; }
    const ia = t.closest<HTMLElement>("[data-ia]"); if (ia) { send({ t: "guild_accept", id: ia.dataset.ia! }); return; }
    const idc = t.closest<HTMLElement>("[data-id]"); if (idc) { send({ t: "guild_decline", id: idc.dataset.id! }); return; }
    const em = t.closest<HTMLElement>("[data-e]"); if (em) { S.cem = Number(em.dataset.e); render(); return; }
    const rc = t.closest<HTMLElement>("[data-rc]"); if (rc) { S.crec = Number(rc.dataset.rc); render(); return; }
    if (t.closest("#gw-mk")) {
      if (!guildBridge.sendGame) { toast("เกมยังไม่พร้อม ลองใหม่อีกครั้ง"); return; }
      guildBridge.sendGame({ t: "guild_create_pay", name: S.cnm, emblem: S.cem, approval: S.crec === 1 }); return;
    }
    // หน้าต่างย่อย
    if (t.closest("#gw-mc")) { closeModal(); return; }
    if (t.closest("#gw-mo")) {
      if (S.modal === "leave") { send({ t: "guild_leave" }); closeModal(); }
      else if (S.modal === "tag") { send({ t: "guild2_tag", tag: (ov.querySelector<HTMLInputElement>("#gw-tg")?.value ?? "").trim() }); closeModal(); }
      else if (S.modal === "ann") { send({ t: "guild_notice", text: ov.querySelector<HTMLTextAreaElement>("#gw-an")?.value ?? "" }); closeModal(); }
      return;
    }
    if (t.closest("#gw-mdis")) { S.modal = "disband"; render(); return; }
    if (t.closest("#gw-mdo")) { send({ t: "guild_disband" }); closeModal(); return; }
    const ok = t.closest<HTMLElement>("[data-ok]"); if (ok) { send({ t: "guild2_app", id: ok.dataset.ok!, accept: true }); return; }
    const no = t.closest<HTMLElement>("[data-no]"); if (no) { send({ t: "guild2_app", id: no.dataset.no!, accept: false }); return; }
    const ac = t.closest<HTMLElement>("[data-a]");
    if (ac) {
      const x = memberOf(S.target); if (!x) return;
      const a = ac.dataset.a;
      if (a === "profile") d.profile ? d.profile(x.name) : toast(`โปรไฟล์ ${x.name} (ยังไม่เปิดใช้)`);
      else if (a === "whisper") d.whisper ? d.whisper(x.name) : toast(`กระซิบ ${x.name} (พิมพ์ในแชทได้เลย)`);
      else if (a === "party") { if (d.inviteParty?.(x.name)) toast(`ชวน ${x.name} เข้าปาร์ตี้แล้ว`); else toast("ชวนเข้าปาร์ตี้ไม่ได้ในตอนนี้"); }
      closeModal(); return;
    }
    const x = memberOf(S.target);
    if (x && t.closest("#gw-pro")) { const r = ROLE_RANK(x.role, !!extraOf(x.id)?.elder); send(r === "member" ? { t: "guild2_elder", id: x.id, on: true } : { t: "guild_promote", id: x.id }); closeModal(); return; }
    if (x && t.closest("#gw-dem")) { const r = ROLE_RANK(x.role, !!extraOf(x.id)?.elder); send(r === "elder" ? { t: "guild2_elder", id: x.id, on: false } : { t: "guild_demote", id: x.id }); closeModal(); return; }
    if (x && t.closest("#gw-kick")) { S.modal = "kick"; render(); return; }
    if (x && t.closest("#gw-mk2")) { send({ t: "guild_kick", id: x.id }); closeModal(); return; }
    if (x && t.closest("#gw-lead")) { send({ t: "guild_leader", id: x.id }); closeModal(); return; }
  });
  ov.addEventListener("input", (e) => {
    const t = e.target as HTMLInputElement;
    if (t.id === "gw-q") { S.q = t.value; if (has()) render(); else { render(); clearTimeout(searchTimer); searchTimer = window.setTimeout(search, 250); } }
    else if (t.id === "gw-cn") { S.cnm = t.value; render(); }
  });
  ov.addEventListener("keydown", (e) => { e.stopPropagation(); if (e.key === "Escape") { if (S.modal) closeModal(); else api.close(); } });
  window.addEventListener("keydown", (e) => { if (e.key === "Escape" && !ov.hidden && !ov.contains(e.target as Node)) { if (S.modal) closeModal(); else api.close(); } });   // โฟกัสอยู่นอกหน้าต่างก็ปิดด้วย Esc ได้ (ตรวจบั๊ก 2026-11-15)
  const onKey = (e: KeyboardEvent) => {
    if (/INPUT|SELECT|TEXTAREA/.test((document.activeElement as HTMLElement | null)?.tagName ?? "") || e.ctrlKey || e.altKey || e.metaKey) return;
    if (blockingOverlayOpen(ov)) return;   // มีร้าน/ตลาด ฯลฯ เปิดอยู่: ไม่เปิดกิลด์ไปซ่อนข้างหลัง (ตรวจบั๊ก 2026-11-15)
    if (e.key === "g" || e.key === "G" || e.key === "เ") api.toggle();   // แป้นไทยตำแหน่งเดียวกับ G = เ
  };
  window.addEventListener("keydown", onKey);
  // เปิดจากปุ่ม "กิลด์" ในเมนูเพิ่มเติม (coinMenu → เหตุการณ์ open-guild) หรือคีย์ G
  const onOpen = () => api.open(); document.addEventListener("open-guild", onOpen);

  const api: GuildWindowApi = {
    onMsg(m) {
      switch (m.t) {
        case "guild_state": S.guild = m.guild; S.invites = m.invites; S.got1 = true; if (!m.guild) { S.st = null; } break;
        case "guild2_state": {
          const before = S.st ? `${S.st.id}|${S.st.tag}` : "", after = m.state ? `${m.state.id}|${m.state.tag}` : "";
          S.st = m.state; S.got2 = true; S.off = "";
          if (S.sawState && before !== after) guildBridge.sendGame?.({ t: "guild_refresh" });   // เข้า/ออก/เปลี่ยนคำย่อ → ป้ายหน้าชื่อในแมพเปลี่ยนทันที
          S.sawState = true; break;
        }
        case "guild2_find": S.find = m.list; S.findGot = true; break;
        case "guild_ok": { const W: Record<string, string> = { created: "สร้างกิลด์แล้ว", invited: "ส่งคำเชิญแล้ว", accepted: "เข้ากิลด์แล้ว", declined: "ปฏิเสธคำเชิญแล้ว", left: "ออกจากกิลด์แล้ว", kicked: "เชิญออกแล้ว", promoted: "ตั้งรองหัวกิลด์แล้ว", demoted: "ลดตำแหน่งแล้ว", leader: "โอนหัวกิลด์แล้ว", notice: "บันทึกประกาศแล้ว", disbanded: "ยุบกิลด์แล้ว" }; if (W[m.what]) toast(W[m.what] + (m.name ? ` · ${m.name}` : "")); break; }
        case "guild2_ok": {
          const [a, b] = (m.text ?? "").split("|");
          const W: Record<string, string> = {
            applied: `ส่งใบสมัครไป ${a} แล้ว รอการอนุมัติ`, joined: `เข้าร่วม ${a} แล้ว`, rejected: "ปฏิเสธใบสมัครแล้ว", accepted: `รับ ${a} เข้ากิลด์แล้ว`, checkin: `เช็กชื่อแล้ว +${a} แต้มกิลด์`,
            donated: `บริจาคแล้ว +${a} แต้มกิลด์${b ? ` · กิลด์เลื่อนเป็น ${b}!` : ""}`, upgraded: `${a} อัปเกรดเป็น Lv.${b} แล้ว`, claimed: `รับรางวัล +${a} แต้มกิลด์`, approval: "บันทึกการตั้งค่าแล้ว", elder: `ตั้ง ${a} เป็นผู้อาวุโสแล้ว`, unelder: `ถอด ${a} จากผู้อาวุโสแล้ว`,
          };
          if (W[m.what]) toast(W[m.what]);
          if (m.what === "joined" || m.what === "applied") { if (m.what === "applied") search(); }
          break;
        }
        case "guild_error":
          if (!S.got1 && (m.code === "RATE_LIMITED" || m.code === "BUSY") && S.retry2 < 5) { S.retry2++; setTimeout(() => { if (!S.got1 && !ov.hidden) d.send({ t: "guild_get" }); }, 1500); }   // เหมือน guild2_error: ขอใหม่แทนค้างโหลด
          else toast(ERR[m.code] ?? "ทำรายการไม่สำเร็จ");
          break;
        case "guild2_error":
          if (m.code === "DISABLED" || m.code === "NOT_READY") { S.off = m.code; S.got1 = S.got2 = true; }
          else if (S.findAsked && !S.findGot && S.got2 && (m.code === "RATE_LIMITED" || m.code === "BUSY") && S.retry2 < 5) { S.retry2++; setTimeout(() => { if (!S.findGot && !ov.hidden && !has()) search(); }, 1500); }   // ค้นกิลด์หลังออกกิลด์ถูกจำกัดความถี่ → ค้นใหม่
          else if (!S.got2 && (m.code === "RATE_LIMITED" || m.code === "BUSY") && S.retry2 < 5) { S.retry2++; setTimeout(() => { if (!S.got2 && !ov.hidden) d.send({ t: "guild2_get" }); }, 1500); }   // เปิดหน้าต่างทันทีหลังออกกิลด์ (คำขอถี่) → ขอสถานะใหม่ ไม่ค้าง "กำลังโหลด" (ผู้เล่นแจ้ง 2026-10-22)
          else toast(ERR[m.code] ?? "ทำรายการไม่สำเร็จ");
          break;
        default: return;
      }
      // ไม่มีกิลด์ (เพิ่งออก/ถูกเชิญออก/ยุบ ระหว่างเปิดหน้าต่าง) → ค้นรายชื่อกิลด์ให้เอง (ผู้เล่นแจ้ง 2026-10-22: เดิมค้นเฉพาะตอนเปิดหน้าต่าง ออกกิลด์แล้วรายการว่าง หากิลด์ไม่เจอ)
      if (has()) S.findAsked = S.findGot = false;
      else if (!ov.hidden && S.got1 && S.got2 && !S.off && !S.findAsked) { S.findAsked = true; S.findGot = false; S.ftab = "find"; search(); }
      if (!ov.hidden) render();
    },
    open() { ov.hidden = false; S.tab = "info"; S.retry2 = 0; S.findAsked = S.findGot = false; render(); d.send({ t: "guild_get" }); d.send({ t: "guild2_get" }); },   // ค้นกิลด์หลังได้สถานะ (onMsg) ไม่ใช่จากสถานะเก่าตอนเปิด
    close() { ov.hidden = true; S.modal = ""; },
    toggle() { if (ov.hidden) api.open(); else api.close(); },
    destroy() { window.removeEventListener("keydown", onKey); document.removeEventListener("open-guild", onOpen); ov.remove(); },
    isOpen: () => !ov.hidden,
  };
  return api;
}
