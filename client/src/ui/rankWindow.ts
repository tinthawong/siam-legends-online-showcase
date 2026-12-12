// หน้าอันดับ (ดีไซน์ผู้ใช้): 5 แท็บ เลเวล/พลังรบ/หอคอย/ความนิยม(หัวใจ)/กิลด์ · ชิปอาชีพ · เฉพาะเพื่อน · กิลด์ฉัน · ค้นหา · ช่วงเวลา(ความนิยม)
// แท่น Top 3 + การ์ดอันดับของฉัน + รายการ 4–100 + หน้าต่างผู้เล่น/กิลด์ + หน้ารางวัล · เปิดด้วยเหตุการณ์ "open-ranking" (ปุ่มเมนู) หรือคีย์ R
// ที่นี่แค่แสดงผลและส่งความตั้งใจ (rank_get / rank_heart) · อันดับ/ตัวกรอง/หัวใจ/รางวัลตัดสินที่ server (server/src/chat/rankBoards.ts)
import { titlePlateHtml } from "./titlePlate";   // ฉายาบอสดันเจี้ยน (ป้ายภาพ)
import "./rankWindow.css";
import { classNameOf } from "../../../shared/classNames";
import { isClassId } from "../../../shared/classConfig";
import { GUILD_EMBLEMS } from "../../../shared/guild2";
import { ITEMS, slotIcon } from "../../../shared/items";
import { RANK_BOARDS, RANK_CACHE_MS, type RankBoard } from "../../../shared/profileConfig";
import { RANK_BOARD_NAME, RANK_CLASS_ORDER, RANK_PERIOD_NAME, RANK_REWARDS, RANK_SEARCH_MAX, rewardRangeText } from "../../../shared/rankConfig";
import type { Look } from "../../../shared/appearance";
import type { ChatClientMsg, ChatServerMsg, RankGuildRow, RankRow } from "../../../shared/protocol";
import { recolorSprite } from "../recolor";
import { idleFrameUrl } from "../sprites";

export interface RankWindowDeps { send(m: ChatClientMsg): boolean; toast(text: string): void; whisper(name: string): void }
export interface RankWindowApi { open(): void; close(): void; toggle(): void; isOpen(): boolean; onMsg(m: ChatServerMsg): void; destroy(): void }
type RankData = Extract<ChatServerMsg, { t: "rank_list" }>;

const esc = (s: string | null | undefined) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const fmt = (n: number) => Math.round(n).toLocaleString("en-US");
const I = (k: string, cls = "") => `<img class="${cls}" src="/ui/rank/${k}.png" alt="" draggable="false">`;
const BOARD_ICON: Record<RankBoard, string> = { level: "lv", power: "pw", tower: "tw", heart: "hr", guild: "gd", rebirth: "rb" };
const CLASS_ICON: Record<string, string> = { muay: "c_box", twinblade: "c_dual", gun: "c_gun", mage: "c_hermit" };
const clsIcon = (c: string | null) => (c && CLASS_ICON[c]) || "all";
/** ชื่ออาชีพแบบสั้นตามดีไซน์ (ชื่อเต็มยาวเกินชิป/แถว) */
const SHORT: Record<string, string> = { muay: "นักมวย", twinblade: "ดาบคู่", gun: "มือปืน", mage: "นักบุญ" };
const clsName = (c: string | null) => (c && isClassId(c) ? (SHORT[c] ?? classNameOf(c)) : "ยังไม่มีอาชีพ");
const MY_LABEL: Record<RankBoard, string> = { level: "เลเวล", power: "พลังรบ", tower: "ชั้นสูงสุด", heart: "หัวใจ", guild: "แต้มกิลด์", rebirth: "จุติ" };
const DIFF_LABEL: Record<RankBoard, string> = { level: "เลเวล", power: "พลังรบ", tower: "ชั้น", heart: "หัวใจ", guild: "แต้ม", rebirth: "ครั้ง" };
const hhmm = (at: number) => { const d = new Date(at); return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`; };
const dm = (at: number) => { const d = new Date(at); return `${d.getDate()}/${d.getMonth() + 1}`; };

// ---------- ภาพตัวละคร (ท่ายืนทิศใต้เฟรมแรก + สีผม/ตาของเจ้าของ) · แคชเป็น dataURL ----------
const avCache = new Map<string, Promise<string>>();
function avatarUrl(g: string, h: string, e: string): Promise<string> {
  const k = `${g}|${h}|${e}`;
  let p = avCache.get(k);
  if (!p) {
    p = new Promise<string>((res) => {
      const gender = g === "female" ? "female" : "male", look = { gender, hair: h, eyes: e } as Look;
      const img = new Image();
      img.onload = () => { try { res(recolorSprite(img, look).toDataURL()); } catch { res(img.src); } };
      img.onerror = () => res("");
      img.src = `/${idleFrameUrl(gender, "south", 0)}`;
    });
    avCache.set(k, p);
    if (avCache.size > 400) avCache.delete(avCache.keys().next().value as string);
  }
  return p;
}
const avImg = (r: { g: string; h: string; e: string }) => `<img data-av="${esc(r.g)}|${esc(r.h)}|${esc(r.e)}" alt="" draggable="false">`;
const emblemHtml = (i: number, cls = "em") => {
  const e = GUILD_EMBLEMS[i] ?? GUILD_EMBLEMS[0];
  return e.img ? `<img class="${cls}" src="${e.img}" alt="" draggable="false">` : `<span class="${cls} rk-gem" style="--c1:${e.c1};--c2:${e.c2}">${e.glyph}</span>`;
};
const itemIcon = (id: string) => { const u = slotIcon(ITEMS[id]).iconUrl; return u ? `<img src="${u}" alt="" draggable="false" style="image-rendering:pixelated">` : ""; };

export function createRankWindow(d: RankWindowDeps): RankWindowApi {
  const ov = document.createElement("div"); ov.id = "rk-ov"; ov.hidden = true; document.body.appendChild(ov);
  ov.innerHTML = `<div class="win"><div class="inner"><div class="hd"><h1>อันดับ <small>· Ranking</small></h1><span class="sp"></span><span class="key">กด R</span><button class="x" id="rk-close" aria-label="ปิด"><img src="/ui/rank/close.png" alt=""></button></div><div class="body" id="rk-view"></div><div class="modal" id="rk-modal" hidden></div></div></div><div class="toast" id="rk-toast" role="status"></div>`;
  const $ = <T extends HTMLElement>(id: string) => ov.querySelector<T>(`#${id}`)!;
  const view = $("rk-view"), modalEl = $("rk-modal"), toastEl = $("rk-toast");
  let tt = 0;
  const toast = (t: string) => { toastEl.textContent = t; toastEl.classList.add("on"); clearTimeout(tt); tt = window.setTimeout(() => toastEl.classList.remove("on"), 2400); };

  const S = { board: "level" as RankBoard, cls: null as string | null, per: 0, fr: false, mg: false, q: "" };
  let data: RankData | null = null, loading = false, tick = 0, qTimer = 0, err = "";
  const hearted = new Set<string>();   // ชื่อ (ตัวพิมพ์เล็ก) ที่ส่งหัวใจให้แล้วในรอบนี้ของหน้าต่าง
  const podium = new Map<string, Array<RankRow | RankGuildRow>>();   // แท่น Top 3 ตอนไม่กรอง (ตัวกรองเพื่อน/กิลด์/ค้นหาไม่ทำให้แท่นเปลี่ยน)
  const key = () => `${S.board}|${S.cls ?? ""}|${S.board === "heart" ? S.per : 0}`;
  const filtering = () => S.fr || S.mg || !!S.q;

  function request() {
    loading = true; err = "";
    d.send({ t: "rank_get", board: S.board, ...(S.cls ? { cls: S.cls } : {}), ...(S.board === "heart" ? { period: S.per } : {}), ...(S.fr ? { fr: true } : {}), ...(S.mg ? { mg: true } : {}), ...(S.q ? { q: S.q } : {}) });
    view.classList.add("rk-busy");
  }

  // ---------- ส่วนประกอบ ----------
  const dlt = (r: { delta: number; isNew?: boolean }) => r.isNew ? '<span class="dl"><span class="nw">NEW</span></span>' : r.delta > 0 ? `<span class="dl up">${I("up", "ar")}${r.delta}</span>` : r.delta < 0 ? `<span class="dl dn">${I("down", "ar")}${-r.delta}</span>` : `<span class="dl eq">${I("same", "ar")}</span>`;
  const rno = (n: number) => (n <= 10 ? `<span class="rno m"><img src="/ui/rank/medal-${n}.png" alt="${n}"></span>`   // เหรียญอันดับ 1–10 (แพ็ก rank_medals_1_10 ผู้ใช้ 2026-10-27)
     : `<span class="rno${n >= 1000 ? " l" : ""}">${n}</span>`);
  const valText = (r: RankRow) => S.board === "rebirth" ? `จุติ ${r.value}` : S.board === "level" ? `Lv.${r.value}` : S.board === "tower" ? `ชั้น ${r.value}` : S.board === "heart" ? `${I("hr", "hh")} ${fmt(r.value)}` : fmt(r.value);
  const subText = (r: RankRow) => S.board === "rebirth" ? `Lv.${r.level}` : S.board === "level" ? `EXP ${r.x ?? 0}%` : S.board === "tower" ? (r.ms !== undefined ? `เวลา ${Math.floor(r.ms / 60000)}:${String(Math.floor((r.ms % 60000) / 1000)).padStart(2, "0")} นาที` : r.at ? `ถึงเมื่อ ${dm(r.at)}` : "") : S.board === "heart" ? "หัวใจที่ได้รับ" : "พลังรบรวม";
  const av = (r: RankRow) => `<span class="av" style="--cw:64">${avImg(r)}</span>`;
  const isGuildRow = (r: RankRow | RankGuildRow): r is RankGuildRow => "emblem" in r;

  function rowHtml(r: RankRow | RankGuildRow, pin = false): string {
    if (isGuildRow(r)) return `<button class="rw ${r.mine ? "me" : ""} ${r.rank <= 10 ? "t10" : ""} ${pin ? "pin" : ""}" data-g="${esc(r.id)}">${rno(r.rank)}<span class="av g">${emblemHtml(r.emblem)}</span><span class="inf"><b>${esc(r.name)}${r.mine ? '<i class="tag tg-m">กิลด์ฉัน</i>' : ""}</b><small>หัวกิลด์ ${esc(r.leader)} · Lv.${r.level} · สมาชิก ${r.members}/${r.cap}</small></span><span class="val"><b>${fmt(r.points)}</b><small>แต้มกิลด์</small></span>${dlt(r)}</button>`;
    return `<button class="rw ${r.mine ? "me" : ""} ${r.rank <= 10 ? "t10" : ""} ${pin ? "pin" : ""}" data-p="${esc(r.name)}">${rno(r.rank)}${av(r)}<span class="inf"><b>${esc(r.name)}${r.mine ? '<i class="tag tg-m">คุณ</i>' : ""}${r.friend ? '<i class="tag tg-f">เพื่อน</i>' : ""}</b>${(() => { const t = titlePlateHtml(r.ttl, 96); return t ? `<span style="display:block;line-height:0;margin:1px 0">${t}</span>` : ""; })()}<small>${I(clsIcon(r.cls), "ci s")} ${esc(clsName(r.cls))} · Lv.${r.level} · ${esc(r.guild ?? "ไม่มีกิลด์")}</small></span><span class="val"><b>${valText(r)}</b><small>${esc(subText(r))}</small></span>${dlt(r)}</button>`;
  }
  function podHtml(r: RankRow | RankGuildRow): string {
    if (isGuildRow(r)) return `<button class="ps" data-r="${r.rank}" data-g="${esc(r.id)}"><span class="crown">${I("crown", "")}</span><span class="big" style="--cw:68;--zz:2">${emblemHtml(r.emblem)}</span><span class="pn"><b>${esc(r.name)}</b><small>Lv.${r.level} · ${r.members}/${r.cap} คน</small></span><span class="pv">${fmt(r.points)}</span><span class="step"><img class="md" src="/ui/rank/med${r.rank}.png" alt=""><span>${r.rank}</span></span></button>`;
    return `<button class="ps" data-r="${r.rank}" data-p="${esc(r.name)}"><span class="crown">${I("crown", "")}</span><span class="big" style="--cw:64;--zz:2">${avImg(r)}</span><span class="pn"><b>${esc(r.name)}</b><small>${esc(clsName(r.cls))} · ${esc(r.guild ?? "ไม่มีกิลด์")}</small></span><span class="pv">${valText(r)}</span><span class="step"><img class="md" src="/ui/rank/med${r.rank}.png" alt=""><span>${r.rank}</span></span></button>`;
  }

  function hydrate(root: ParentNode) {
    root.querySelectorAll<HTMLImageElement>("img[data-av]").forEach((img) => {
      const [g, h, e] = (img.dataset.av ?? "").split("|");
      void avatarUrl(g, h, e).then((u) => { if (u && img.isConnected) img.src = u; });
    });
  }

  const tleft = (): string => {
    const at = data?.resetAt; if (!at) return "";
    let s = Math.max(0, Math.floor((at - Date.now()) / 1000)); const dd = Math.floor(s / 86400); s %= 86400;
    return (dd ? `${dd} วัน ` : "") + [Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60].map((v) => String(v).padStart(2, "0")).join(":");
  };

  // ---------- วาดหน้าหลัก ----------
  function render() {
    const isG = S.board === "guild";
    const hadFocus = document.activeElement?.id === "rk-q" ? (document.activeElement as HTMLInputElement) : null;
    const caret = hadFocus?.selectionStart ?? null;
    const cur = data && data.board === S.board ? data : null;
    const list: Array<RankRow | RankGuildRow> = cur ? (isG ? (cur.guilds ?? []) : cur.rows) : [];
    if (cur && !filtering()) podium.set(key(), list.slice(0, 3));
    const top3 = (filtering() ? podium.get(key()) : null) ?? list.slice(0, 3);
    const rows = filtering() ? list : list.slice(3);
    const me = cur?.me ?? null, meRow = cur?.meRow ?? null;
    const tabs = RANK_BOARDS.map((b) => `<button class="tab ${b === S.board ? "on" : ""}" data-t="${b}">${I(BOARD_ICON[b], "ti")} ${RANK_BOARD_NAME[b]}</button>`).join("");
    const cf = `<button class="fc ${!S.cls ? "on" : ""}" data-c="">${I("all", "ci")}<span class="tx"> ทั้งหมด</span></button>` + RANK_CLASS_ORDER.map((c) => `<button class="fc ${S.cls === c ? "on" : ""}" data-c="${c}">${I(CLASS_ICON[c], "ci")}<span class="tx"> ${esc(clsName(c))}</span></button>`).join("");
    let mesum = "";
    if (me) {
      mesum = `<div class="me1"><div class="mer"><small>#</small>${me.rank}</div><div class="mer2"><b>${esc(me.name)} ${dlt(me)}</b><span>${MY_LABEL[S.board]} ${isG ? fmt(me.value) : S.board === "level" ? `Lv.${me.value}` : S.board === "tower" ? `ชั้น ${me.value}` : fmt(me.value)}</span><span>อยู่ใน Top ${me.topPct}%</span></div></div>
        <div class="nxt"><div class="bar"><i style="width:${me.pct}%"></i></div><small>${me.next ? `อีก ${fmt(me.next.diff)} ${DIFF_LABEL[S.board]} จะแซงอันดับ #${me.next.rank}` : "คุณคืออันดับ 1!"}</small></div>`;
    } else if (cur) {
      mesum = `<div class="me1"><div class="mer2"><b>${S.cls ? "ตัวกรองนี้ไม่รวมคุณ" : isG ? "คุณยังไม่มีกิลด์" : S.board === "tower" ? "ยังไม่เคยเคลียร์ชั้นใด" : "ยังไม่มีอันดับ"}</b><span>${S.cls ? "เลือก ทั้งหมด เพื่อดูอันดับของคุณ" : isG ? "เข้าร่วมกิลด์เพื่อติดอันดับ" : ""}</span></div></div>`;
    }
    const upd = S.board === "heart" && S.per < 2 && cur?.resetAt ? `รีเซ็ตใน <b id="rk-tl">${tleft()}</b>` : cur ? `อัปเดตทุก ${RANK_CACHE_MS / 3_600_000} ชม. · ล่าสุด ${hhmm(cur.at)}` : "กำลังโหลด…";
    const meVisible = list.some((r) => r.mine);
    const title = isG ? "อันดับกิลด์" : `อันดับ ${filtering() ? "(ตามตัวกรอง)" : "4–100"}`;
    view.innerHTML = `
      <div class="ctrl"><div class="tabs" id="rk-tabs">${tabs}</div>
        <div class="flt"><span id="cf" class="flt" ${isG ? "hidden" : ""}>${cf}</span><span class="seg" id="rk-per" ${S.board === "heart" ? "" : "hidden"}>${RANK_PERIOD_NAME.map((x, i) => `<button data-p="${i}" class="${S.per === i ? "on" : ""}">${x}</button>`).join("")}</span><span class="gap"></span>
          <button class="fc ${S.fr ? "on" : ""}" id="rk-fr" ${isG ? "hidden" : ""}>${I("fr", "ci")}<span class="tx"> เฉพาะเพื่อน</span></button><button class="fc ${S.mg ? "on" : ""}" id="rk-mg" ${isG ? "hidden" : ""}>${I("mg", "ci")}<span class="tx"> กิลด์ฉัน</span></button>
          <input class="sch" id="rk-q" maxlength="${RANK_SEARCH_MAX}" value="${esc(S.q)}" placeholder="ค้นหา${isG ? "ชื่อกิลด์" : "ชื่อผู้เล่น"}" style="background-image:url(/ui/rank/search.png)"></div></div>
      <div class="rk"><div class="left">
        <div class="card podc"><div class="podt">${I(BOARD_ICON[S.board], "ti s")} Top 3 ${RANK_BOARD_NAME[S.board]}</div><div class="pod" id="rk-pod">${top3.map(podHtml).join("")}</div></div>
        <div class="card info"><div class="mesum">${mesum}</div><div class="ib2"><button class="btn gold" id="rk-rw">${I("gift", "bi")} รางวัลอันดับ</button>${meVisible ? `<button class="btn cream" id="rk-me">${I("pin", "bi")} ของฉัน</button>` : ""}</div></div>
      </div>
      <div class="card lc"><div class="lh"><h2>${title}</h2><span class="sp"></span><small>${filtering() && cur ? `${list.length} รายการ · ` : ""}${I("hourglass", "bi s")} ${upd}</small></div>
        <div class="lst" id="rk-lst">${rows.length ? rows.map((r) => rowHtml(r)).join("") : `<div class="empty">${cur ? "ไม่พบรายการที่ตรงกับตัวกรอง" : err || "กำลังโหลด…"}</div>`}${meRow && !meVisible ? rowHtml(meRow, true) : ""}</div></div></div>`;
    view.classList.toggle("rk-busy", loading);
    hydrate(view);
    if (hadFocus) { const n = $<HTMLInputElement>("rk-q"); n.focus(); if (caret !== null) n.setSelectionRange(caret, caret); }
  }

  // ---------- หน้าต่างย่อย ----------
  const md = (h: string) => { modalEl.hidden = false; modalEl.innerHTML = h; hydrate(modalEl); };
  const closeM = () => { modalEl.hidden = true; modalEl.innerHTML = ""; popup = null; };
  let popup: { kind: "p" | "g"; key: string } | null = null;
  const findRow = (name: string): RankRow | undefined => { const all = [...(data?.rows ?? []), ...(data?.meRow && !isGuildRow(data.meRow) ? [data.meRow] : []), ...([...podium.values()].flat().filter((x): x is RankRow => !isGuildRow(x)))]; return all.find((r) => r.name === name); };
  function openPlayer(name: string) {
    const r = findRow(name); if (!r) return;
    popup = { kind: "p", key: name };
    const done = hearted.has(name.toLowerCase());
    md(`<div class="mdl"><div class="t">ข้อมูลผู้เล่น</div><div class="c"><div class="pq"><div class="sc" style="--cw:64">${avImg(r)}</div><h3>${esc(r.name)}</h3>${titlePlateHtml(r.ttl, 200, true) ?? ""}
      <div class="m"><span class="pill2 p-c">${I(clsIcon(r.cls), "ci s")} ${esc(clsName(r.cls))}</span><span class="pill2 p-l">Lv.${r.level}</span><span class="pill2 p-r">อันดับ ${RANK_BOARD_NAME[S.board]} #${r.rank}</span></div>
      <div class="kv"><div><i>กิลด์</i><b>${esc(r.guild ?? "ไม่มีกิลด์")}</b></div><div><i>พลังรบ</i><b>${r.pw !== undefined ? fmt(r.pw) : "—"}</b></div><div><i>หัวใจ</i><b id="rk-hc">${I("hr", "hh")} ${fmt(r.hr)}</b></div></div>
      <div class="acts"><button class="btn ${done ? "" : "red"} hbtn ${done ? "done" : ""}" id="a1" ${r.mine || done ? "disabled" : ""}>${I("hr", "hh")} ${r.mine ? "ส่งให้ตัวเองไม่ได้" : done ? "ส่งแล้วสัปดาห์นี้" : "ส่งหัวใจ"}</button><button class="btn gold" id="a2">ดูโปรไฟล์</button>${r.mine ? "" : '<button class="btn cream" id="a3">กระซิบ</button><button class="btn cream" id="a4">ขอเป็นเพื่อน</button>'}</div>
      <button class="btn cream" id="a5" style="flex:none;width:100%;height:38px;font-size:15px">ปิด</button></div></div></div>`);
    $("a1").onclick = () => { if (!($("a1") as HTMLButtonElement).disabled) d.send({ t: "rank_heart", name: r.name }); };
    $("a2").onclick = () => { closeM(); document.dispatchEvent(new CustomEvent("open-profile", { detail: { name: r.name } })); };
    const a3 = ov.querySelector<HTMLElement>("#a3"); if (a3) a3.onclick = () => { closeM(); close(); d.whisper(r.name); };
    const a4 = ov.querySelector<HTMLElement>("#a4"); if (a4) a4.onclick = () => { closeM(); d.send({ t: "friend_request", name: r.name }); toast(`ส่งคำขอเป็นเพื่อนถึง ${r.name} แล้ว`); };
    $("a5").onclick = closeM;
  }
  function openGuild(id: string) {
    const g = (data?.guilds ?? []).find((x) => x.id === id) ?? (data?.meRow && isGuildRow(data.meRow) && data.meRow.id === id ? data.meRow : undefined) ?? ([...podium.values()].flat().find((x) => isGuildRow(x) && x.id === id) as RankGuildRow | undefined);
    if (!g) return;
    popup = { kind: "g", key: id };
    md(`<div class="mdl"><div class="t">ข้อมูลกิลด์</div><div class="c"><div class="pq"><div class="sc">${emblemHtml(g.emblem)}</div><h3>${esc(g.name)}</h3><div class="m"><span class="pill2 p-l">Lv.${g.level}</span><span class="pill2 p-r">อันดับ #${g.rank}</span>${g.mine ? '<span class="pill2 p-c">กิลด์ของคุณ</span>' : ""}</div>
      <div class="kv"><div><i>หัวกิลด์</i><b>${esc(g.leader)}</b></div><div><i>สมาชิก</i><b>${g.members}/${g.cap}</b></div><div><i>แต้มกิลด์</i><b>${fmt(g.points)}</b></div></div>
      <div class="acts"><button class="btn gold" id="a1">${g.mine ? "เปิดหน้ากิลด์" : "ขอเข้ากิลด์"}</button><button class="btn cream" id="a2">ปิด</button></div></div></div></div>`);
    $("a1").onclick = () => { closeM(); if (g.mine) { close(); document.dispatchEvent(new CustomEvent("open-guild")); } else { d.send({ t: "guild2_join", id: g.id }); toast(`ส่งคำขอเข้ากิลด์ ${g.name} แล้ว`); } };
    $("a2").onclick = closeM;
  }
  function openRewards() {
    const t = RANK_REWARDS.map((x, i) => `<div${i === 0 ? ' style="background:#fff0b8;border-color:#e0b24a"' : ""}><b>${rewardRangeText(x)}</b>${I("cowrie", "")}${x.item ? itemIcon(x.item) : ""}<span>${fmt(x.money)} เบี้ย${x.item ? ` + ${esc(ITEMS[x.item]?.name ?? x.item)} ×${x.qty}` : ""}</span></div>`).join("");
    md(`<div class="mdl"><div class="t">รางวัลอันดับ ${RANK_BOARD_NAME[S.board]}</div><div class="c"><div class="rt">${t}</div><div style="font:600 13px var(--font-ui,Sarabun,sans-serif);color:var(--mute)">ส่งรางวัลทางกล่องจดหมายตอนจบสัปดาห์ (จันทร์ 05:00 น.) · ${S.board === "heart" ? "แท็บความนิยมนับหัวใจที่ได้รับในสัปดาห์ที่ผ่านมา" : S.board === "guild" ? "รางวัลกิลด์ส่งให้หัวกิลด์" : "นับอันดับ ณ ตอนจบสัปดาห์"} · รับที่ตลาด › กล่องจดหมาย</div><div class="mrow"><button class="btn cream" id="x1">ปิด</button></div></div></div>`);
    $("x1").onclick = closeM;
  }
  function flyHearts(from: HTMLElement | null) {
    const r = (from ?? ov).getBoundingClientRect();
    for (let i = 0; i < 5; i++) { const f = document.createElement("div"); f.className = "fly"; f.innerHTML = I("hr", ""); f.style.left = `${r.left + r.width / 2}px`; f.style.top = `${r.top}px`; f.style.setProperty("--dx", `${(i - 2) * 26}px`); f.style.animationDelay = `${i * 70}ms`; ov.appendChild(f); setTimeout(() => f.remove(), 1500); }
  }

  // ---------- เหตุการณ์ ----------
  const debounced = () => { clearTimeout(qTimer); qTimer = window.setTimeout(request, 350); };
  view.addEventListener("click", (e) => {
    const t = e.target as HTMLElement;
    const tab = t.closest<HTMLElement>("[data-t]"); if (tab) { S.board = tab.dataset.t as RankBoard; S.q = ""; request(); render(); return; }
    const c = t.closest<HTMLElement>("#cf [data-c]"); if (c) { S.cls = c.dataset.c || null; request(); render(); return; }
    const p = t.closest<HTMLElement>("#rk-per [data-p]"); if (p) { S.per = Number(p.dataset.p); request(); render(); return; }
    if (t.closest("#rk-fr")) { S.fr = !S.fr; request(); render(); return; }
    if (t.closest("#rk-mg")) { S.mg = !S.mg; request(); render(); return; }
    if (t.closest("#rk-rw")) { openRewards(); return; }
    if (t.closest("#rk-me")) { const r = view.querySelector<HTMLElement>("#rk-lst .rw.me"); if (r) { r.scrollIntoView({ block: "center", behavior: "smooth" }); r.animate([{ transform: "scale(1)" }, { transform: "scale(1.03)" }, { transform: "scale(1)" }], { duration: 500, iterations: 2 }); } return; }
    const row = t.closest<HTMLElement>("[data-p].rw, [data-p].ps, [data-g]");
    if (row) { if (row.dataset.g !== undefined) openGuild(row.dataset.g); else if (row.dataset.p) openPlayer(row.dataset.p); }
  });
  view.addEventListener("input", (e) => { const t = e.target as HTMLInputElement; if (t.id === "rk-q") { S.q = t.value.trim().slice(0, RANK_SEARCH_MAX); debounced(); } });
  modalEl.addEventListener("click", (e) => { if (e.target === modalEl) closeM(); });
  $("rk-close").onclick = () => close();
  ov.addEventListener("pointerdown", (e) => { if (e.target === ov) close(); });
  const onKey = (e: KeyboardEvent) => { if (ov.hidden) return; if (e.key === "Escape") { e.stopPropagation(); if (!modalEl.hidden) closeM(); else close(); } };
  window.addEventListener("keydown", onKey, true);

  function open() { if (!ov.hidden) return; ov.hidden = false; request(); render(); tick = window.setInterval(() => { const t = ov.querySelector("#rk-tl"); if (t) t.textContent = tleft(); }, 1000); }
  function close() { ov.hidden = true; closeM(); clearInterval(tick); clearTimeout(qTimer); }

  return {
    open, close, toggle: () => (ov.hidden ? open() : close()), isOpen: () => !ov.hidden,
    onMsg(m: ChatServerMsg) {
      if (m.t === "rank_list") {
        if (m.board !== S.board || (m.cls ?? null) !== S.cls || (S.board === "heart" && m.period !== S.per)) return;   // คำตอบเก่าที่ตามมาทีหลัง
        data = m; loading = false; if (!ov.hidden) render();
      } else if (m.t === "rank_heart_ok") {
        hearted.add(m.name.toLowerCase());
        for (const r of [...(data?.rows ?? []), ...(data?.meRow && !isGuildRow(data.meRow) ? [data.meRow] : []), ...[...podium.values()].flat().filter((x): x is RankRow => !isGuildRow(x))]) if (r.name === m.name) r.hr = m.hearts;
        toast(`ส่งหัวใจให้ ${m.name} แล้ว`);
        if (popup?.kind === "p" && popup.key === m.name) { const b = ov.querySelector<HTMLElement>("#a1"); flyHearts(b); openPlayer(m.name); }
        if (S.board === "heart" && !ov.hidden) request();
      } else if (m.t === "profile_error" && !ov.hidden) {
        if (m.code === "HEART_DONE") { if (popup?.kind === "p") { hearted.add(popup.key.toLowerCase()); openPlayer(popup.key); } toast("สัปดาห์นี้ส่งหัวใจให้คนนี้แล้ว · สัปดาห์หน้าส่งได้ใหม่"); }
        else if (m.code === "HEART_SELF") toast("ส่งหัวใจให้ตัวเองไม่ได้");
        else if (m.code === "HEART_LOW_LEVEL") toast("ต้องมีเลเวล 30 ขึ้นไปจึงจะส่งหัวใจได้");
        else if (loading) { loading = false; err = m.code === "RATE_LIMITED" ? "ขอถี่เกินไป รอสักครู่แล้วกดแท็บใหม่" : m.code === "DISABLED" ? "ระบบอันดับยังไม่เปิด" : "โหลดอันดับไม่สำเร็จ · กดแท็บเพื่อลองใหม่"; render(); }
      }
    },
    destroy() { window.removeEventListener("keydown", onKey, true); clearInterval(tick); clearTimeout(qTimer); ov.remove(); },
  };
}
