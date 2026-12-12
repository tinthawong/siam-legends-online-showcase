// ล็อบบี้ (ตารางศึก · ลงชื่อ · ร้านเหรียญศึก · เจ้าเมือง) · ป๊อปอัปเรียกเข้าสนาม · HUD ในสนาม guildwar-1 · หน้าจอเกิดใหม่ · ผลศึก
// server ตัดสินทุกอย่าง ที่นี่แค่แสดงผลและส่งความตั้งใจ gs_* · เวลานับถอยหลังใช้ค่า now จาก server แก้เวลาเครื่องเพี้ยน
// CSS อยู่ ui/gs/gsCss.ts (คลาสขึ้นต้น gsx-)
import type { ChatClientMsg, ChatServerMsg, ClientMsg, ServerMsg } from "../../../shared/protocol";
import { CLASS_NAME } from "../../../shared/classNames";
import { ITEMS, slotIcon } from "../../../shared/items";
import {
  GS_BUY_ERR_TEXT, GS_CHEST, GS_COIN, GS_END_BACK_MS, GS_FORT, GS_MAP_NAME, GS_MIN_LEVEL, GS_MIN_START, GS_OWNER_BUFF, GS_ROSTER_ERR_TEXT, GS_SHOP, GS_SIZE, GS_SUBS,
  GS_MAP, GS_SUB_AFTER_MS, GS_TAX_PCT, gsAvgLevel, gsCheckRoster, gsSchedule, isGsMap,
  type GsBracket, type GsFortKey, type GsLobby, type GsMemberInfo, type GsMyMatch, type GsResult, type GsRoomState, type GsSide,
} from "../../../shared/guildSiege";
import { GSX_CSS } from "./gs/gsCss";

export interface GsDeps {
  send(m: ChatClientMsg): void;            // → ChatHub (ผ่าน chat.ts)
  gameSend(m: ClientMsg): void;            // → ห้องแมพ (gs_spawn)
  toast(t: string): void;
  mapId(): string;
  /** ขอบกล้องในโลก (พิกเซล) · null = ไม่รู้ */
  camView(): { x: number; y: number; width: number; height: number } | null;
  /** ตำแหน่งตัวเราในโลก (พิกเซล) · null = ใช้กลางกล้อง */
  myPos(): { x: number; y: number } | null;
}
export interface GsUi { open(tab?: string): void; chat(m: ChatServerMsg): void; game(m: ServerMsg): void; map(mapId: string): void }

type Tab = "sched" | "reg" | "shop" | "lord";
type Lay = "pc" | "mob" | "land";
type Spawn = "camp" | GsFortKey;
type DeadMsg = Extract<ServerMsg, { t: "gs_dead" }>;

const HUD = (n: string) => `/ui/siege/hud/${n}.webp`;
const IC = (n: string) => `/ui/siege/icons/${n}.webp`;
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const num = (n: number) => Math.round(n).toLocaleString("en-US");
const clsName = (c: string | null | undefined) => (c && (CLASS_NAME as Record<string, string>)[c]) || "ยังไม่มีอาชีพ";
const pad = (n: number) => String(n).padStart(2, "0");
const TH = 7 * 3_600_000;
const DOW = ["อาทิตย์", "จันทร์", "อังคาร", "พุธ", "พฤหัสบดี", "ศุกร์", "เสาร์"];
const MON = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];
/** วันเวลาไทย เช่น "เสาร์ 12 ธ.ค. 20:00" (ไม่ขึ้นกับโซนเวลาเครื่อง) */
const thAt = (ts: number, withDay = true) => { const d = new Date(ts + TH); return `${withDay ? `${DOW[d.getUTCDay()]} ` : ""}${d.getUTCDate()} ${MON[d.getUTCMonth()]} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`; };
const hhmm = (ts: number) => { const d = new Date(ts + TH); return `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`; };
const ms2 = (ms: number) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${pad(Math.floor(s / 60))}:${pad(s % 60)}`; };
const longLeft = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000)), d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
  return d > 0 ? `${d} วัน ${h} ชม. ${m} นาที` : h > 0 ? `${h}:${pad(m)}:${pad(x)}` : `${pad(m)}:${pad(x)}`;
};
const SPAWN_TEXT: Record<Spawn, string> = { camp: "ค่าย", top: "ป้อมบน", bottom: "ป้อมล่าง" };
const MAP_W = 96, MAP_H = 64, CELL = 32;

export function mountGsUi(d: GsDeps): GsUi {
  if (!document.getElementById("gsx-css")) {
    const s = document.createElement("style"); s.id = "gsx-css"; s.textContent = GSX_CSS; document.head.appendChild(s);
    if (!document.querySelector('link[href*="family=Pridi"]')) { const f = document.createElement("link"); f.rel = "stylesheet"; f.href = "https://fonts.googleapis.com/css2?family=Pridi:wght@500;600&family=Sarabun:wght@400;600;700;800&display=swap"; document.head.appendChild(f); }
  }
  const mk = (id: string) => { document.getElementById(id)?.remove(); const e = document.createElement("div"); e.id = id; document.body.appendChild(e); return e; };
  const win = mk("gsx-win"); win.setAttribute("role", "dialog"); win.setAttribute("aria-modal", "true"); win.innerHTML = '<div class="gsx-stage"></div>';
  const stage = win.firstElementChild as HTMLElement;
  const res = mk("gsx-res"); res.setAttribute("role", "dialog"); res.innerHTML = '<div class="gsx-stage"></div>';
  const resStage = res.firstElementChild as HTMLElement;
  const call = mk("gsx-call"); call.setAttribute("role", "alertdialog");
  const hud = mk("gsx-hud");

  // ---------- สถานะ ----------
  let off = 0;
  const sNow = () => Date.now() + off;
  const sync = (now: number | undefined) => { if (typeof now === "number" && now > 0) off = now - Date.now(); };
  let L: GsLobby | null = null;
  let tab: Tab = "sched";
  const sel = new Map<string, "main" | "sub">();
  let dirty = false;
  let pendBuy = "", pendBuyAt = 0;
  let callM: GsMyMatch | null = null, callSeen = "";   // callSeen = แมตช์ที่ปิดป๊อปอัปไปแล้ว (ไม่เด้งซ้ำจาก gs_lobby)
  let onMap = isGsMap(d.mapId());
  let st: GsRoomState | null = null;
  let dots: [number, number, 0 | 1][] = [];
  let dead: DeadMsg | null = null, deadPick: Spawn | null = null, deadSent = false;
  let result: GsResult | null = null, resultBackAt = 0;
  const feed: { el: HTMLElement; until: number }[] = [];

  const layout = (): Lay => (innerWidth > innerHeight && innerHeight <= 500 ? "land" : innerWidth <= 700 ? "mob" : "pc");
  const fit = (el: HTMLElement, w: number, h: number) => {
    const k = Math.min(1, (innerWidth - 12) / w, (innerHeight - 12) / h);
    el.style.width = `${w}px`; el.style.height = `${h}px`; el.style.transform = `scale(${k})`;
  };
  const shopIcon = (icon: string) => (icon.startsWith("ic_") ? IC(icon) : slotIcon(ITEMS[icon]).iconUrl ?? IC("ic_warcoin"));
  const gname = (gid: string | null | undefined) => (gid ? L?.names[gid] ?? L?.entries.find((e) => e.gid === gid)?.name ?? "กิลด์" : "");

  // ---------- ตารางศึก ----------
  const nextEvent = (): { at: number; text: string } | null => {
    if (!L) return null;
    const now = sNow(), s = L.sched;
    const ev: [number, string][] = [[s.regFrom, "เปิดลงชื่อ"], [s.regTo, "ปิดลงชื่อ"], ...s.qual.map((t, i): [number, string] => [t, `รอบคัดเลือก ${i + 1}`]), [s.siege, "ศึกชิงเมือง"]];
    const n = ev.find(([t]) => t > now);
    if (n) return { at: n[0], text: n[1] };
    return { at: gsSchedule(s.week + 1).regFrom, text: "เปิดลงชื่อสัปดาห์หน้า" };
  };
  const schedRows = () => {
    const s = L!.sched, now = sNow();
    const row = (from: number, to: number, name: string, when: string) => `<li class="${now >= from && now < to ? "now" : now >= to ? "past" : ""}"><span>${name}</span><em>${when}</em></li>`;
    const qEnd = s.qual[s.qual.length - 1] + 25 * 60_000;
    return `<ul class="gsx-sched">
      ${row(s.regFrom, s.regTo, "ลงชื่อ จันทร์ ถึง ศุกร์", `${thAt(s.regFrom, false)} ถึง ${thAt(s.regTo - 60_000, false)}`)}
      ${row(s.qual[0], qEnd, "รอบคัดเลือก (แพ้คัดออก)", `เสาร์ ${s.qual.map(hhmm).join(" / ")}`)}
      ${row(s.siege, s.siege + 25 * 60_000, "ศึกชิงเมือง", thAt(s.siege))}
    </ul>`;
  };
  const roundName = (r: number, rounds: number) => (r === rounds ? "รอบชิงสิทธิ์บุก" : r === rounds - 1 ? "รอบรอง" : "รอบแรก");
  const bracketHtml = (b: GsBracket) => {
    if (b.size <= 1) return b.champion ? `<div class="gsx-champ">${esc(gname(b.champion))} ได้สิทธิ์บุกทันที (ลงชื่อกิลด์เดียว)</div>` : `<div class="gsx-empty">ยังไม่มีสายแข่ง</div>`;
    const rounds = Math.log2(b.size), myG = L?.my?.gid;
    const cols: string[] = [];
    for (let r = 1; r <= rounds; r++) {
      const ms = b.matches.filter((m) => m.round === r).sort((x, y) => x.slot - y.slot);
      const at = L!.sched.qual[r - 1];
      cols.push(`<div class="gsx-rd"><h4>${roundName(r, rounds)}<small>${at ? `เสาร์ ${hhmm(at)}` : ""}</small></h4>${ms.map((m) => {
        const side = (g: string | null, other: string | null) => {
          if (!g) return `<div class="e">${m.winner && other ? "บาย" : r === 1 ? "บาย" : "รอผล"}</div>`;
          const cls = m.winner ? (m.winner === g ? "w" : "l") : "";
          return `<div class="${cls}">${esc(gname(g))}</div>`;
        };
        return `<div class="gsx-m${myG && (m.a === myG || m.b === myG) ? " me" : ""}">${side(m.a, m.b)}${side(m.b, m.a)}</div>`;
      }).join("")}</div>`);
    }
    return `<div class="gsx-br">${cols.join("")}</div>${b.champion ? `<div class="gsx-champ">ผู้ชนะ: ${esc(gname(b.champion))} ได้สิทธิ์บุกเมืองวันอาทิตย์</div>` : ""}`;
  };
  const myMatchCard = () => {
    const m = L?.my_match; if (!m) return "";
    const now = sNow(), started = now >= m.startAt;
    return `<section class="gsx-pn gsx-my"><div class="gsx-h"><img src="${IC("ic_guildwar")}" alt="">แมตช์ของกิลด์คุณ</div>
      <div class="gsx-sub">${m.mode === "siege" ? "ศึกชิงเมือง" : "รอบคัดเลือก"} · พบ <b>${esc(m.vs)}</b> · ฝ่าย${m.side === "red" ? "บุก (แดง)" : "ป้องกัน (น้ำเงิน)"} · คุณเป็น${m.role === "main" ? "ตัวจริง" : "ตัวสำรอง"}</div>
      <div class="gsx-sub">${started ? "เริ่มแล้ว" : `เริ่มใน <b data-t="mm">${longLeft(m.startAt - now)}</b>`}</div>
      ${m.canEnter ? `<div class="gsx-btns"><button class="gsx-gold" data-act="enter">เข้าสนาม</button></div>` : `<div class="gsx-note">${m.role === "sub" ? `ตัวสำรองเข้าแทนได้เมื่อตัวจริงไม่อยู่ในสนามเกิน ${GS_SUB_AFTER_MS / 1000} วินาที` : "ปุ่มเข้าสนามจะขึ้นเมื่อใกล้เวลาเริ่ม"}</div>`}
    </section>`;
  };
  const schedTab = () => {
    const l = L!, nx = nextEvent();
    const owner = l.owner
      ? `<div class="gsx-own"><img src="${IC("ic_cityowner")}" alt=""><div><b>กิลด์ ${esc(l.owner.name)}</b><small>หัวกิลด์ ${esc(l.owner.leader)} · ครองเมืองตั้งแต่ ${thAt(l.owner.since)}</small></div></div>`
      : `<div class="gsx-own"><img src="${IC("ic_cityowner")}" alt=""><div><b>ยังไม่มีเจ้าเมือง</b><small>ทหารยามเฝ้าเมือง (ฝ่ายป้องกันเป็นทหารยาม NPC)</small></div></div>`;
    const entries = l.entries.length
      ? `<div class="gsx-list">${[...l.entries].sort((a, b) => b.avg - a.avg).map((e, i) => `<div class="gsx-li${e.gid === l.my?.gid ? " me" : ""}${l.bracket?.cut.some((c) => c.gid === e.gid) ? " cut" : ""}"><span class="v">${i + 1}</span><span class="n">${esc(e.name)}</span><span class="v">${e.n} คน · เลเวลเฉลี่ย ${e.avg}</span></div>`).join("")}</div>
         ${l.bracket?.cut.length ? `<div class="gsx-note">กิลด์ที่จางลง = ไม่ผ่านการคัด (รับสูงสุด 8 กิลด์ที่เลเวลเฉลี่ยตัวแทนสูงสุด)</div>` : ""}`
      : `<div class="gsx-empty">ยังไม่มีกิลด์ลงชื่อ</div>`;
    const sg = l.siege;
    const redN = sg?.red ? gname(sg.red) || "ผู้ชนะวันเสาร์" : "รอผู้ชนะวันเสาร์";
    const blueN = sg ? (sg.guards ? "ทหารยามเฝ้าเมือง" : gname(sg.blue) || l.owner?.name || "เจ้าเมือง") : l.owner ? l.owner.name : "ทหารยามเฝ้าเมือง";
    const siegeCard = `<div class="gsx-vs"><div class="s red${sg?.winner === "red" ? " win" : ""}">${esc(redN)}<small>ฝ่ายบุก</small></div><div class="v">VS</div><div class="s blue${sg?.winner === "blue" ? " win" : ""}">${esc(blueN)}<small>ฝ่ายป้องกัน</small></div></div>
      ${sg?.winner ? `<div class="gsx-champ">${sg.winner === "red" ? `${esc(redN)} ยึดเมืองสำเร็จ!` : `${esc(blueN)} ป้องกันเมืองสำเร็จ`}</div>` : `<div class="gsx-sub" style="text-align:center">${thAt(l.sched.siege)} · 20 นาที · ทำลายศิลาเมืองให้ได้</div>`}`;
    return `${!l.open ? `<div class="gsx-warn">ระบบศึกชิงเมืองยังไม่เปิด</div>` : ""}
      ${myMatchCard()}
      <div class="gsx-next"><span class="gsx-sub">ถัดไป: <b style="font:700 15px 'Sarabun',sans-serif">${nx ? esc(nx.text) : "-"}</b>${nx ? ` · ${thAt(nx.at)}` : ""}</span><b data-t="next">${nx ? longLeft(nx.at - sNow()) : "-"}</b></div>
      <div class="gsx-cols">
        <section class="gsx-pn"><div class="gsx-h"><img src="${IC("ic_siege")}" alt="">ตารางสัปดาห์นี้</div>${schedRows()}</section>
        <section class="gsx-pn"><div class="gsx-h"><img src="${IC("ic_cityowner")}" alt="">เจ้าเมือง</div>${owner}</section>
      </div>
      <section class="gsx-pn"><div class="gsx-h"><img src="${IC("ic_fort")}" alt="">ศึกชิงเมือง วันอาทิตย์</div>${siegeCard}</section>
      <section class="gsx-pn"><div class="gsx-h"><img src="${IC("ic_guildwar")}" alt="">สายแข่งรอบคัดเลือก</div>${l.bracket ? bracketHtml(l.bracket) : `<div class="gsx-empty">จัดสายแข่งหลังปิดลงชื่อ (ศุกร์ 23:59)</div>`}</section>
      <section class="gsx-pn"><div class="gsx-h"><img src="${IC("ic_gate")}" alt="">กิลด์ที่ลงชื่อ (${l.entries.length})</div>${entries}</section>`;
  };

  // ---------- ลงชื่อ ----------
  const memMap = (): Map<string, GsMemberInfo> => new Map((L?.members ?? []).map((p) => [p.uid, { uid: p.uid, name: p.name, level: p.level }]));
  const selIds = (k: "main" | "sub") => [...sel].filter(([, v]) => v === k).map(([u]) => u);
  const initSel = () => { sel.clear(); for (const p of L?.reg?.main ?? []) sel.set(p.uid, "main"); for (const p of L?.reg?.subs ?? []) sel.set(p.uid, "sub"); };
  const rulesHtml = `<ul class="gsx-rules">
      <li>ตัวแทนต้องเลเวล ${GS_MIN_LEVEL} ขึ้นไป · ตัวจริงสูงสุด ${GS_SIZE} คน สำรอง ${GS_SUBS} คน</li>
      <li>ต้องมีตัวแทนในสนามอย่างน้อย ${GS_MIN_START} คนตอนเริ่ม ไม่ครบ = แพ้</li>
      <li>ตัวสำรองเข้าแทนเมื่อตัวจริงหลุดหรือไม่อยู่ในสนามเกิน ${GS_SUB_AFTER_MS / 1000} วินาที</li>
      <li>ลงชื่อได้ จันทร์ 00:00 ถึง ศุกร์ 23:59 · รับสูงสุด 8 กิลด์ (คัดจากเลเวลเฉลี่ยตัวแทน)</li>
      <li>ห้ามย้ายกิลด์ลงศึกซ้ำในสัปดาห์เดียวกัน · ยืนนิ่งเกิน 90 วินาทีไม่ได้เหรียญศึก</li>
    </ul>`;
  const personRow = (p: { name: string; level: number; cls?: string; online?: boolean }, tag?: string) =>
    `<div class="gsx-mem"><span class="dot${p.online ? " on" : ""}"></span><span class="n">${esc(p.name)}<small>Lv.${p.level} · ${clsName(p.cls)}</small></span>${tag ? `<span class="gsx-chip">${tag}</span>` : ""}</div>`;
  const regTab = () => {
    const l = L!;
    if (!l.my) return `<section class="gsx-pn"><div class="gsx-empty">ต้องอยู่ในกิลด์ก่อนจึงลงชื่อศึกได้</div>${rulesHtml}</section>`;
    const ownerNote = l.my.isOwner ? `<div class="gsx-warn">กิลด์คุณเป็นเจ้าเมือง: รายชื่อนี้คือทีมป้องกันเมืองในศึกวันอาทิตย์ (ไม่ต้องแข่งรอบคัดเลือก)</div>` : "";
    if (l.my.manage && l.regOpen) {
      const mains = selIds("main"), subs = selIds("sub"), mm = memMap();
      const avg = gsAvgLevel(mains, mm);
      const list = [...l.members].sort((a, b) => Number(!!b.online) - Number(!!a.online) || b.level - a.level || a.name.localeCompare(b.name));
      const rows = list.map((p) => {
        const low = p.level < GS_MIN_LEVEL, v = sel.get(p.uid);
        return `<div class="gsx-mem${low ? " dis" : ""}"><span class="dot${p.online ? " on" : ""}"></span><span class="n">${esc(p.name)}<small>Lv.${p.level} · ${clsName(p.cls)}${low ? ` · ต้อง Lv.${GS_MIN_LEVEL}` : ""}</small></span>
          <button data-act="pick" data-u="${esc(p.uid)}" data-k="main" class="${v === "main" ? "on" : ""}" ${low || (v !== "main" && mains.length >= GS_SIZE) ? "disabled" : ""}>ตัวจริง</button>
          <button data-act="pick" data-u="${esc(p.uid)}" data-k="sub" class="sub ${v === "sub" ? "on" : ""}" ${low || (v !== "sub" && subs.length >= GS_SUBS) ? "disabled" : ""}>สำรอง</button></div>`;
      }).join("");
      return `${ownerNote}
        <section class="gsx-pn"><div class="gsx-h"><img src="${IC("ic_guildwar")}" alt="">เลือกตัวแทนกิลด์ ${esc(l.my.name)}</div>
          <div class="gsx-cnt"><span class="gsx-chip ${mains.length >= GS_MIN_START ? "ok" : "no"}">ตัวจริง ${mains.length}/${GS_SIZE}</span><span class="gsx-chip">สำรอง ${subs.length}/${GS_SUBS}</span><span class="gsx-chip">เลเวลเฉลี่ย ${avg || "-"}</span>${l.reg ? `<span class="gsx-chip ok">ลงชื่อแล้ว ${thAt(l.reg.at)}</span>` : ""}</div>
          ${mains.length < GS_MIN_START ? `<div class="gsx-note">ลงชื่อน้อยกว่า ${GS_MIN_START} คนได้ แต่ตอนเริ่มต้องมีในสนามอย่างน้อย ${GS_MIN_START} คน</div>` : ""}
          <div class="gsx-pick">${rows || `<div class="gsx-empty">ไม่มีรายชื่อสมาชิก</div>`}</div>
          <div class="gsx-btns"><button class="gsx-gold" data-act="reg" ${mains.length ? "" : "disabled"}>${l.reg ? "บันทึกรายชื่อ" : "ลงชื่อ"}</button>${l.reg ? `<button class="gsx-red" data-act="unreg">ถอนชื่อ</button>` : ""}</div>
        </section>
        <section class="gsx-pn"><div class="gsx-h">กติกา</div>${rulesHtml}</section>`;
    }
    const why = !l.regOpen ? "ช่วงนี้ปิดลงชื่อ (เปิด จันทร์ 00:00 ถึง ศุกร์ 23:59)" : "หัวกิลด์หรือรองหัวกิลด์เป็นผู้ลงชื่อ";
    const roster = l.reg
      ? `<div class="gsx-cnt"><span class="gsx-chip ok">ลงชื่อแล้ว</span><span class="gsx-chip">เลเวลเฉลี่ย ${l.reg.avg}</span></div>
         <div class="gsx-pick">${l.reg.main.map((p) => personRow(p, "ตัวจริง")).join("")}${l.reg.subs.map((p) => personRow(p, "สำรอง")).join("")}</div>`
      : `<div class="gsx-empty">กิลด์ ${esc(l.my.name)} ยังไม่ได้ลงชื่อ</div>`;
    return `${ownerNote}<section class="gsx-pn"><div class="gsx-h"><img src="${IC("ic_guildwar")}" alt="">ตัวแทนกิลด์ ${esc(l.my.name)}</div><div class="gsx-note">${why}</div>${roster}</section>
      <section class="gsx-pn"><div class="gsx-h">กติกา</div>${rulesHtml}</section>`;
  };

  // ---------- ร้านเหรียญศึก ----------
  const shopTab = () => {
    const l = L!;
    const rows = GS_SHOP.map((it) => {
      const s = l.shop.find((x) => x.id === it.id), bought = s?.bought ?? 0, owned = !!s?.owned;
      const soon = it.kind === "soon";
      const lim = it.weekly != null ? `สัปดาห์นี้ ${bought}/${it.weekly}` : it.once ? "ซื้อได้ครั้งเดียว" : "";
      const full = it.weekly != null && bought >= it.weekly;
      const btn = soon ? `<button class="gsx-red" disabled>เร็ว ๆ นี้</button>`
        : it.once && owned ? `<button class="gsx-red" disabled>ซื้อแล้ว</button>`
        : full ? `<button class="gsx-red" disabled>ครบแล้ว</button>`
        : `<button class="gsx-red" data-act="buy" data-id="${it.id}" ${l.coins.bal < it.price ? "disabled" : ""}>${pendBuy === it.id ? "ยืนยัน?" : "ซื้อ"}</button>`;
      return `<div class="gsx-it${soon ? " soon" : ""}"><img src="${shopIcon(it.icon)}" alt=""><div class="t"><b>${esc(it.name)}</b><span class="p"><img src="${IC("ic_warcoin")}" alt="">${num(it.price)}</span>${lim ? `<small>${lim}</small>` : ""}</div>${btn}</div>`;
    }).join("");
    return `<section class="gsx-pn"><div class="gsx-h"><img src="${IC("ic_warcoin")}" alt="">ร้านเหรียญศึก</div>
      <div class="gsx-shop">${rows}</div>
      <div class="gsx-note">ของส่งเข้าจดหมาย · รีเซ็ตจำนวนซื้อทุกจันทร์ 00:00</div>
      <div class="gsx-note">ได้เหรียญศึก: ศึกชิงเมือง ชนะ ${GS_COIN.win} แพ้ ${GS_COIN.lose} · รอบคัดเลือก ชนะ ${GS_COIN.qualWin} แพ้ ${GS_COIN.qualLose} · MVP +${GS_COIN.mvp} · สูงสุด ${GS_COIN.weeklyCap} ต่อสัปดาห์ (ต้องอยู่ในสนามอย่างน้อย 10 นาที)</div></section>`;
  };

  // ---------- เจ้าเมือง ----------
  const lordTab = () => {
    const l = L!, now = sNow();
    const owner = l.owner ? `<div class="gsx-own"><img src="${IC("ic_cityowner")}" alt=""><div><b>กิลด์ ${esc(l.owner.name)}</b><small>หัวกิลด์ ${esc(l.owner.leader)}</small></div></div>` : `<div class="gsx-own"><img src="${IC("ic_cityowner")}" alt=""><div><b>ยังไม่มีเจ้าเมือง</b><small>ทหารยามเฝ้าเมือง</small></div></div>`;
    const chestItems = `เบี้ย ${num(GS_CHEST.money)} · ${GS_CHEST.items.map((x) => `${ITEMS[x.item]?.name ?? x.item} ×${x.count}`).join(" · ")} · เหรียญศึก ${GS_CHEST.coins}`;
    return `<section class="gsx-pn"><div class="gsx-h"><img src="${IC("ic_cityowner")}" alt="">เจ้าเมืองป้อมกรุงศรี</div>${owner}</section>
      <section class="gsx-pn"><div class="gsx-h">สิทธิ์ของกิลด์เจ้าเมือง (1 สัปดาห์)</div>
        <ul class="gsx-perks">
          <li><img src="${IC("ic_siege")}" alt="">สมาชิกทุกคน ATK/MATK +${GS_OWNER_BUFF.atkPct}% EXP +${GS_OWNER_BUFF.expPct}%</li>
          <li><img src="${IC("ic_citystone")}" alt="">กล่องคลังเมืองทุกวัน (${esc(chestItems)})</li>
          <li><img src="${IC("ic_warcoin")}" alt="">ภาษี ${GS_TAX_PCT}% จากร้าน NPC ในเมือง เข้าแต้มกิลด์</li>
          <li><img src="${IC("ic_cityowner")}" alt="">ฉายา "เจ้าเมือง" ให้หัวกิลด์ · ชื่อกิลด์บนป้ายเมือง</li>
        </ul>
        <div class="gsx-note">เสียเมือง: บัฟ ภาษี ฉายา และป้าย หมดทันทีหลังศึกจบ</div></section>
      <section class="gsx-pn"><div class="gsx-h"><img src="${IC("ic_citystone")}" alt="">กล่องคลังเมือง</div>
        <div class="gsx-sub">สมาชิกกิลด์เจ้าเมืองกดรับวันละ 1 กล่อง (ต้องอยู่กิลด์มาแล้ว 3 วัน)</div>
        <div class="gsx-btns"><button class="gsx-gold" data-act="chest" ${l.chest.can ? "" : "disabled"}>รับกล่องคลังเมือง</button></div>
        ${!l.chest.can && l.chest.why ? `<div class="gsx-note" style="text-align:center">${esc(l.chest.why)}</div>` : ""}</section>
      ${l.bless > now ? `<section class="gsx-pn"><div class="gsx-h">สาส์นอวยพรกิลด์</div><div class="gsx-sub">ทั้งกิลด์ EXP +20% เหลืออีก <b data-t="bless">${longLeft(l.bless - now)}</b></div></section>` : ""}`;
  };

  // ---------- หน้าต่าง ----------
  const paint = () => {
    if (!win.classList.contains("on")) return;
    const lay = layout(), [w, h] = lay === "mob" ? [390, 844] : lay === "land" ? [844, 390] : [1000, 660];
    const scroll = stage.querySelector(".gsx-body")?.scrollTop ?? 0;
    const tabs: [Tab, string][] = [["sched", "ตารางศึก"], ["reg", "ลงชื่อ"], ["shop", "ร้านเหรียญศึก"], ["lord", "เจ้าเมือง"]];
    const c = L?.coins;
    const body = !L ? `<div class="gsx-empty">กำลังโหลดข้อมูล…</div>` : tab === "reg" ? regTab() : tab === "shop" ? shopTab() : tab === "lord" ? lordTab() : schedTab();
    stage.innerHTML = `<div class="gsx-root gsx-L-${lay}">
      <div class="gsx-top"><img src="${IC("ic_siege")}" alt=""><h2>ศึกชิงเมือง<small>${esc(GS_MAP_NAME)}</small></h2>
        <div class="gsx-coin" title="เหรียญศึก"><img src="${IC("ic_warcoin")}" alt=""><div><b>${c ? num(c.bal) : "-"}</b><small>สัปดาห์นี้ ${c ? `${num(c.earned)}/${num(c.cap)}` : "-"}</small></div></div>
        <button class="gsx-x" data-act="close" aria-label="ปิด">✕</button></div>
      <div class="gsx-tabs" role="tablist">${tabs.map(([k, n]) => `<button role="tab" aria-selected="${k === tab}" data-act="tab" data-k="${k}" class="${k === tab ? "on" : ""}">${n}</button>`).join("")}</div>
      <div class="gsx-body">${body}</div></div>`;
    const b = stage.querySelector(".gsx-body"); if (b) b.scrollTop = scroll;
    fit(stage, w, h);
  };
  const openWin = (t?: string) => {
    if (t === "reg" || t === "shop" || t === "lord" || t === "sched") tab = t;
    win.classList.add("on");
    d.send({ t: "gs_get" });
    paint();
  };
  const closeWin = () => { win.classList.remove("on"); pendBuy = ""; };
  win.addEventListener("pointerdown", (e) => { if (e.target === win) closeWin(); });
  win.addEventListener("click", (e) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>("[data-act]"); if (!el || (el as HTMLButtonElement).disabled) return;
    const a = el.dataset.act;
    if (a === "close") closeWin();
    else if (a === "tab") { tab = (el.dataset.k as Tab) ?? "sched"; pendBuy = ""; paint(); const b = stage.querySelector(".gsx-body"); if (b) b.scrollTop = 0; }
    else if (a === "enter") { d.send({ t: "gs_enter" }); closeWin(); hideCall(); }
    else if (a === "pick") {
      const u = el.dataset.u ?? "", k = el.dataset.k === "sub" ? "sub" : "main";
      if (sel.get(u) === k) sel.delete(u); else sel.set(u, k);
      dirty = true; paint();
    } else if (a === "reg") {
      const main = selIds("main"), subs = selIds("sub");
      const err = gsCheckRoster(main, subs, memMap());
      if (err) { d.toast(GS_ROSTER_ERR_TEXT[err]); return; }
      d.send({ t: "gs_reg", main, subs }); dirty = false;
    } else if (a === "unreg") {
      if (!confirm("ถอนชื่อกิลด์ออกจากศึกชิงเมืองสัปดาห์นี้?")) return;
      d.send({ t: "gs_unreg" }); dirty = false;
    } else if (a === "buy") {
      const id = el.dataset.id ?? "";
      if (pendBuy === id && sNow() - pendBuyAt < 4000) { d.send({ t: "gs_buy", id }); pendBuy = ""; }
      else { pendBuy = id; pendBuyAt = sNow(); }
      paint();
    } else if (a === "chest") d.send({ t: "gs_chest" });
  });

  // ---------- เรียกเข้าสนาม ----------
  const paintCall = () => {
    const m = callM;
    if (!m || onMap) { call.classList.remove("on"); return; }
    call.innerHTML = `<div class="hd"><img src="${IC("ic_guildwar")}" alt=""><span>${m.mode === "siege" ? "ศึกชิงเมือง" : "รอบคัดเลือก"}</span><button data-act="x" aria-label="ปิด">✕</button></div>
      <div class="bd">ศึกของกิลด์คุณกำลังเริ่ม vs <b>${esc(m.vs)}</b><small data-t="call">${ms2(m.startAt - sNow())}</small></div>
      <div class="bt"><button class="gsx-gold" data-act="enter">เข้าสนาม</button></div>`;
    call.classList.add("on");
  };
  const hideCall = () => { if (callM) callSeen = callM.inst; callM = null; call.classList.remove("on"); };
  call.addEventListener("click", (e) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>("[data-act]"); if (!el) return;
    if (el.dataset.act === "enter") { d.send({ t: "gs_enter" }); hideCall(); }
    else hideCall();
  });

  // ---------- HUD ในสนาม ----------
  let hudKey = "";
  const safeProbe = document.createElement("div"); safeProbe.style.cssText = "position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;pointer-events:none;padding-top:env(safe-area-inset-top)"; document.body.appendChild(safeProbe);
  /** เลี่ยงกรอบสถานะของเกม (มือถืออยู่ซ้ายบน) · แผนที่ย่อมือถือแนวตั้งวางเหนือจอยสติก */
  const placeHud = () => {
    const lay = layout();
    hud.className = `on gsx-${lay}`;
    const safeTop = parseFloat(getComputedStyle(safeProbe).paddingTop) || 0;
    const hs = document.getElementById("hud-status"), r = hs && hs.offsetParent !== null ? hs.getBoundingClientRect() : null;
    const topLeft = !!r && r.height > 0 && r.top < innerHeight / 3 && r.left < innerWidth / 2;
    hud.style.setProperty("--gsx-top", lay === "mob" && topLeft ? `${Math.round(r!.bottom - safeTop + 4)}px` : "4px");
    if (lay !== "mob" && topLeft) hud.style.setProperty("--gsx-mmt", `${Math.round(r!.bottom - safeTop + 6)}px`); else hud.style.removeProperty("--gsx-mmt");
    const joy = document.getElementById("joystick"), jr = joy && !joy.hidden && joy.offsetParent !== null ? joy.getBoundingClientRect() : null;
    hud.style.setProperty("--gsx-mmb", `${Math.round(jr && jr.height > 0 ? innerHeight - jr.top + 8 : 170)}px`);
  };
  const setOn = (on: boolean) => {
    document.body.classList.toggle("gsx-on", on);
    if (!on) { hud.className = ""; hud.innerHTML = ""; hudKey = ""; st = null; dots = []; dead = null; deadPick = null; deadSent = false; feed.length = 0; }
  };
  const bar = (k: string, ic: string, fill: string, label: string) =>
    `<div class="gsx-bar" data-b="${k}"><img class="f" src="${HUD("hud_bar_frame")}" alt=""><img class="ic" src="${IC(ic)}" alt=""><i class="fl ${fill}"></i>${k === "stone" ? '<i class="sh"></i>' : ""}<span class="tx">${label}<small data-p>100%</small></span></div>`;
  const fortEl = (k: GsFortKey, label: string) => `<div class="gsx-fort" data-f="${k}"><img src="${HUD("hud_fort_blue")}" alt=""><div class="pg"><i></i></div><b>${label}</b></div>`;
  const buildHud = () => {
    hud.innerHTML = `<div class="gsx-mm"><img src="${HUD("hud_minimap")}" alt=""><canvas></canvas></div>
      <div class="gsx-sb"><span class="nm red" data-n="red"></span><span class="tm" data-t="tm">00:00</span><span class="nm blue" data-n="blue"></span><span class="k red" data-k="red"></span><span class="k blue" data-k="blue"></span></div>
      <div class="gsx-bars">${bar("outer", "ic_gate", "blue", "ประตูนอก")}${bar("inner", "ic_gate", "blue", "ประตูใน")}${bar("stone", "ic_citystone", "gold", "ศิลาเมือง")}</div>
      <div class="gsx-forts">${fortEl("top", "ป้อมบน")}${fortEl("bottom", "ป้อมล่าง")}</div>
      <div class="gsx-feed"></div>
      <div class="gsx-wait" hidden><b>รอเริ่มศึก</b><span data-t="wait">00:00</span><small data-t="wp"></small></div>
      <div class="gsx-dead" hidden></div>`;
    for (const f of feed) hud.querySelector(".gsx-feed")!.appendChild(f.el);
    placeHud(); paintDead();   // gs_dead มาก่อน gs_state / HUD สร้างใหม่ = หน้าต่างเกิดใหม่ยังอยู่
  };
  /** ชื่อกิลด์ในป้าย: ย่อฟอนต์จนพอดีป้าย */
  const fitName = (el: HTMLElement, text: string) => {
    if (el.dataset.v === text) return;
    el.dataset.v = text; el.textContent = text; el.style.fontSize = "";
    let fs = 3.4;
    while (el.scrollWidth > el.clientWidth + 1 && fs > 1.6) { fs -= 0.2; el.style.fontSize = `${fs.toFixed(1)}cqw`; }
  };
  const setBar = (k: string, hp: number, max: number, shield = 0, shieldMax = 0) => {
    const b = hud.querySelector<HTMLElement>(`[data-b="${k}"]`); if (!b) return;
    const p = max > 0 ? Math.max(0, Math.min(1, hp / max)) : 0;
    b.querySelector<HTMLElement>(".fl")!.style.width = `${(79 * p).toFixed(2)}%`;
    const sh = b.querySelector<HTMLElement>(".sh"); if (sh) sh.style.width = `${(79 * (shieldMax > 0 ? Math.max(0, Math.min(1, shield / shieldMax)) : 0)).toFixed(2)}%`;
    const t = b.querySelector<HTMLElement>("[data-p]"); if (t) t.textContent = hp <= 0 ? "พัง" : `${Math.max(1, Math.round(p * 100))}%${shield > 0 ? " +โล่" : ""}`;
  };
  const paintHud = () => {
    if (!st || !onMap) return;
    const key = st.inst;
    if (key !== hudKey || !hud.firstChild) { hudKey = key; buildHud(); }
    hud.classList.add("on");
    for (const s of ["red", "blue"] as const) {
      const el = hud.querySelector<HTMLElement>(`[data-n="${s}"]`)!;
      el.classList.toggle("me", st.me === s);
      fitName(el, st.names[s] || (s === "blue" && st.guards ? "ทหารยามเฝ้าเมือง" : s === "red" ? "ฝ่ายบุก" : "ฝ่ายป้องกัน"));
      const k = hud.querySelector<HTMLElement>(`[data-k="${s}"]`)!; k.textContent = `ฆ่า ${st.kills[s]} · ในสนาม ${st.present[s]}${st.me === s ? " · ฝ่ายคุณ" : ""}`;
    }
    const o = st.obj;
    setBar("outer", o.gates.outer.hp, o.gates.outer.max);
    setBar("inner", o.gates.inner.hp, o.gates.inner.max);
    setBar("stone", o.stone.hp, o.stone.max, o.stone.shield, o.stone.shieldMax);
    for (const f of ["top", "bottom"] as const) {
      const fo = o.forts[f], el = hud.querySelector<HTMLElement>(`[data-f="${f}"]`); if (!el) continue;
      const capping = !!fo.by && fo.prog > 0;
      const img = el.querySelector("img")!, src = HUD(capping ? "hud_fort_white" : fo.own === "red" ? "hud_fort_red" : fo.own === "blue" ? "hud_fort_blue" : "hud_fort_white");
      if (!img.src.endsWith(src)) img.src = src;
      el.classList.toggle("cap", capping);
      const pg = el.querySelector<HTMLElement>(".pg")!; pg.className = `pg ${fo.by ?? ""}`;
      (pg.firstElementChild as HTMLElement).style.width = `${Math.min(100, (fo.prog / GS_FORT.captureMs) * 100)}%`;
      el.title = `${f === "top" ? "ป้อมบน" : "ป้อมล่าง"}: ${fo.own === "red" ? "ฝ่ายบุก" : fo.own === "blue" ? "ฝ่ายป้องกัน" : "เป็นกลาง"}${capping ? ` · กำลังถูกยึดโดย${fo.by === "red" ? "ฝ่ายบุก" : "ฝ่ายป้องกัน"}` : ""}`;
    }
    const w = hud.querySelector<HTMLElement>(".gsx-wait")!;
    w.hidden = st.phase !== "wait";
    const wp = w.querySelector<HTMLElement>("[data-t=wp]"); if (wp) wp.textContent = `ในสนาม แดง ${st.present.red} · น้ำเงิน ${st.present.blue} · ต้องมีอย่างน้อย ${GS_MIN_START} คน`;
    tickHud();
  };
  const tickHud = () => {
    if (!st || !onMap || !hud.firstChild) return;
    const now = sNow();
    const tm = hud.querySelector<HTMLElement>("[data-t=tm]");
    if (tm) {
      const left = st.phase === "wait" ? st.startAt - now : st.phase === "fight" ? st.endAt - now : 0;
      tm.textContent = ms2(left); tm.classList.toggle("low", st.phase === "fight" && left <= 60_000);
    }
    const wt = hud.querySelector<HTMLElement>("[data-t=wait]"); if (wt && st.phase === "wait") wt.textContent = ms2(st.startAt - now);
    for (let i = feed.length - 1; i >= 0; i--) if (Date.now() >= feed[i].until) { const f = feed[i]; feed.splice(i, 1); f.el.classList.add("out"); setTimeout(() => f.el.remove(), 420); }
    tickDead(); drawMini();
  };
  const addFeed = (text: string, side?: GsSide) => {
    const box = hud.querySelector(".gsx-feed");
    const el = document.createElement("div"); el.className = side ?? ""; el.textContent = text;
    feed.push({ el, until: Date.now() + 5000 });
    while (feed.length > 5) { const f = feed.shift()!; f.el.remove(); }
    box?.appendChild(el);
  };

  // แผนที่ย่อ: ภาพพื้นย่อ (แคชตามขนาด) + จุดผู้เล่น + ตัวเรา + กรอบกล้อง
  let ground: HTMLImageElement | null = null;   // โหลดตอนอยู่ในสนามครั้งแรก (คนในเมืองไม่ต้องโหลดภาพพื้น 1 MB)
  let gCache: HTMLCanvasElement | null = null, gKey = "";
  const drawMini = () => {
    const cv = hud.querySelector<HTMLCanvasElement>(".gsx-mm canvas"); if (!cv) return;
    const dpr = Math.min(2, devicePixelRatio || 1), W = Math.round(cv.clientWidth * dpr), H = Math.round(cv.clientHeight * dpr);
    if (W <= 0 || H <= 0) return;
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    const k = Math.min(W / MAP_W, H / MAP_H), ox = (W - MAP_W * k) / 2, oy = (H - MAP_H * k) / 2;
    const g = cv.getContext("2d")!; g.clearRect(0, 0, W, H);
    const key = `${W}x${H}`;
    if (!ground) { ground = new Image(); ground.src = `/maps/${GS_MAP}/ground.webp`; }
    if (ground.complete && ground.naturalWidth > 0 && gKey !== key) {
      gCache = document.createElement("canvas"); gCache.width = Math.round(MAP_W * k); gCache.height = Math.round(MAP_H * k);
      const c2 = gCache.getContext("2d")!; c2.imageSmoothingQuality = "high"; c2.drawImage(ground, 0, 0, gCache.width, gCache.height); gKey = key;
    }
    if (gCache) g.drawImage(gCache, ox, oy); else { g.fillStyle = "#3a2a1a"; g.fillRect(ox, oy, MAP_W * k, MAP_H * k); }
    const r = Math.max(2, 1.6 * dpr);
    for (const [x, y, s] of dots) {
      g.beginPath(); g.arc(ox + (x + 0.5) * k, oy + (y + 0.5) * k, r, 0, Math.PI * 2);
      g.fillStyle = s === 0 ? "#ff4a3a" : "#3a9bff"; g.fill(); g.lineWidth = Math.max(1, dpr * 0.8); g.strokeStyle = "rgba(0,0,0,.7)"; g.stroke();
    }
    const cam = d.camView(), me = d.myPos() ?? (cam ? { x: cam.x + cam.width / 2, y: cam.y + cam.height / 2 } : null);
    if (cam) { g.lineWidth = Math.max(1, dpr); g.strokeStyle = "rgba(255,255,255,.9)"; g.strokeRect(ox + (cam.x / CELL) * k, oy + (cam.y / CELL) * k, (cam.width / CELL) * k, (cam.height / CELL) * k); }
    if (me) {
      const mx = ox + (me.x / CELL) * k, my = oy + (me.y / CELL) * k;
      g.beginPath(); g.arc(mx, my, r * 1.9, 0, Math.PI * 2); g.fillStyle = "#ffe08a"; g.fill(); g.lineWidth = Math.max(1.5, dpr * 1.2); g.strokeStyle = "#fff"; g.stroke();
    }
  };

  // ---------- เกิดใหม่ ----------
  const paintDead = () => {
    const box = hud.querySelector<HTMLElement>(".gsx-dead"); if (!box) return;
    if (!dead) { box.hidden = true; box.innerHTML = ""; return; }
    const choices = (dead.choices.length ? dead.choices : ["camp"]) as Spawn[];
    box.innerHTML = `<div class="bx"><img src="${IC("ic_respawn")}" alt=""><b>รอเกิดใหม่</b><span class="s" data-t="rs">${Math.max(0, Math.ceil((dead.at - sNow()) / 1000))}</span>
      <small>เลือกจุดเกิด (ค่ายของฝ่ายคุณ หรือป้อมที่ยึดไว้)</small>
      <div class="bt">${choices.map((c) => `<button class="gsx-red${deadPick === c ? " on" : ""}" data-sp="${c}">${SPAWN_TEXT[c] ?? c}</button>`).join("")}</div>
      <small data-t="rp">${deadPick ? `จะเกิดที่${SPAWN_TEXT[deadPick]}` : ""}</small></div>`;
    box.hidden = false;
  };
  // กดจุดเกิด = ส่งทันที (server จำไว้ระหว่างนับถอยหลัง ครบเวลาเกิดที่จุดนั้นเอง · ส่งตอนครบเวลาฝั่ง client จะช้ากว่า tick ของ server = ไปเกิดที่ค่ายเสมอ)
  const sendSpawn = () => { if (!dead || !deadPick) return; deadSent = true; d.gameSend({ t: "gs_spawn", at: deadPick }); if (dead.at - sNow() <= 0) { dead = null; deadPick = null; } paintDead(); };
  const tickDead = () => {
    if (!dead) return;
    const left = dead.at - sNow();
    const s = hud.querySelector<HTMLElement>("[data-t=rs]"); if (s) s.textContent = String(Math.max(0, Math.ceil(left / 1000)));
    if (left < -1500) { dead = null; deadPick = null; deadSent = false; paintDead(); }   // server ให้เกิดเองเมื่อครบเวลา (ไม่เลือก = ค่าย) · ปิดหน้าต่างเอง ไม่ค้างบังจอ
  };
  hud.addEventListener("click", (e) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>("[data-sp]"); if (!el || !dead) return;
    deadPick = el.dataset.sp as Spawn;
    sendSpawn();
  });

  // ---------- ผลศึก ----------
  const paintResult = () => {
    const r = result; if (!r) return;
    const spectator = r.me === null, won = spectator || r.me === r.winner;
    const word = spectator ? `${r.names[r.winner] || (r.winner === "red" ? "ฝ่ายบุก" : "ฝ่ายป้องกัน")} ชนะ`
      : r.mode === "qual" ? (won ? "ผ่านเข้ารอบ!" : "ตกรอบ")
      : r.me === "red" ? (won ? "ยึดเมืองสำเร็จ!" : "ยึดเมืองไม่สำเร็จ")
      : (won ? "ป้องกันเมืองสำเร็จ!" : "ป้องกันเมืองไม่สำเร็จ");
    const rs: string = r.reason;   // ChatHub อาจส่ง rebuilt / late ทับผลของห้อง
    const why = rs === "stone" ? "ศิลาเมืองแตก" : rs === "time" ? "หมดเวลา" : rs === "rebuilt" ? "สนามขัดข้อง ตัดสินตามกติกา (ไม่มีเหรียญ)" : rs === "late" ? "เริ่มไม่ทันเวลา ตัดสินตามเลเวลเฉลี่ย" : "อีกฝ่ายมีตัวแทนไม่ครบ";
    const rows = [...r.rows].sort((a, b) => Number(b.mvp) - Number(a.mvp) || (a.side === b.side ? 0 : a.side === "red" ? -1 : 1) || b.kills - a.kills || b.struct - a.struct);
    const land = layout() === "land";
    resStage.innerHTML = `<div class="gsx-rs${land ? " land" : ""}"><button class="gsx-x" data-act="close" aria-label="ปิด">✕</button>
      <div class="gsx-emb ${won ? "win" : "lose"}"><img src="${HUD(won ? "result_win" : "result_lose")}" alt=""><div class="wd" data-fit>${esc(word)}</div></div>
      <div class="gsx-rsn">${r.mode === "siege" ? "ศึกชิงเมือง" : "รอบคัดเลือก"} · <span style="color:#ff9d8a">${esc(r.names.red || "ฝ่ายบุก")}</span> vs <span style="color:#9dc8ff">${esc(r.names.blue || "ฝ่ายป้องกัน")}</span> · ${why}</div>
      <div class="gsx-rsn">${!spectator ? `ได้เหรียญศึก <b>+${num(r.coins)}</b>${r.city && won ? " · <b>กิลด์คุณครองเมือง 1 สัปดาห์!</b>" : ""}` : r.city ? "<b>ผู้ชนะครองเมือง 1 สัปดาห์</b>" : ""}</div>
      <div class="gsx-tbl"><table><thead><tr><th>ชื่อ</th><th>ฆ่า/ตาย</th><th>ดาเมจใส่สิ่งก่อสร้าง</th><th>เหรียญศึก</th></tr></thead><tbody>
        ${rows.map((x) => `<tr class="${x.side}${x.mvp ? " mvp" : ""}"><td class="nm">${x.mvp ? '<span class="mv">MVP</span>' : ""}${esc(x.name)}</td><td>${x.kills}/${x.deaths}</td><td>${num(x.struct)}</td><td><img src="${IC("ic_warcoin")}" alt="">${num(x.coins)}</td></tr>`).join("") || `<tr><td colspan="4">ไม่มีข้อมูล</td></tr>`}
      </tbody></table></div>
      <div class="gsx-bk" data-t="back"></div></div>`;
    res.classList.add("on");
    fit(resStage, land ? 844 : 480, land ? 390 : 800);
    const wd = resStage.querySelector<HTMLElement>("[data-fit]");
    if (wd) { let fs = 27; while (wd.scrollWidth > wd.clientWidth + 1 && fs > 14) { fs -= 1; wd.style.fontSize = `${fs}px`; } }
    tickRes();
  };
  const tickRes = () => {
    const el = resStage.querySelector<HTMLElement>("[data-t=back]"); if (!el || !result) return;
    const left = resultBackAt - Date.now();
    el.textContent = left > 0 && onMap ? `ระบบจะพากลับเมืองอัตโนมัติใน ${Math.ceil(left / 1000)} วิ` : "";
  };
  res.addEventListener("pointerdown", (e) => { if (e.target === res) res.classList.remove("on"); });
  res.addEventListener("click", (e) => { const el = (e.target as HTMLElement).closest<HTMLElement>("[data-act]"); if (el?.dataset.act === "close") res.classList.remove("on"); });

  addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    if (res.classList.contains("on")) { res.classList.remove("on"); return; }
    if (win.classList.contains("on")) closeWin();
  });
  addEventListener("resize", () => { paint(); if (res.classList.contains("on")) paintResult(); if (onMap && hud.firstChild) placeHud(); });

  // ---------- นาฬิกาเดียว ----------
  setInterval(() => {
    if (win.classList.contains("on") && L) {
      const nx = nextEvent(), n = stage.querySelector<HTMLElement>("[data-t=next]");
      if (n && nx) { if (nx.at - sNow() <= 0) paint(); else n.textContent = longLeft(nx.at - sNow()); }
      const mm = stage.querySelector<HTMLElement>("[data-t=mm]"); if (mm && L.my_match) mm.textContent = longLeft(L.my_match.startAt - sNow());
      const bl = stage.querySelector<HTMLElement>("[data-t=bless]"); if (bl) bl.textContent = longLeft(L.bless - sNow());
      if (pendBuy && sNow() - pendBuyAt >= 4000) { pendBuy = ""; paint(); }
    }
    if (callM) {
      const c = call.querySelector<HTMLElement>("[data-t=call]"), left = callM.startAt - sNow();
      if (left < -5 * 60_000) hideCall(); else if (c) c.textContent = left > 0 ? `เริ่มใน ${ms2(left)}` : "เริ่มแล้ว เข้าสนามได้เลย";
    }
    tickHud();
    if (res.classList.contains("on")) tickRes();
  }, 250);

  // ---------- รับข้อความ ----------
  const chat = (m: ChatServerMsg) => {
    switch (m.t) {
      case "gs_lobby":
        L = m.l; sync(m.l.now);
        if (!dirty) initSel();
        else for (const u of [...sel.keys()]) if (!m.l.members.some((p) => p.uid === u)) sel.delete(u);   // คนออกจากกิลด์ระหว่างเลือก
        if (m.l.my_match?.canEnter && !onMap && !win.classList.contains("on") && !callM && callSeen !== m.l.my_match.inst && m.l.my_match.startAt - sNow() < 10 * 60_000 && m.l.my_match.startAt - sNow() > -5 * 60_000) { callM = m.l.my_match; paintCall(); }
        paint(); break;
      case "gs_note": d.toast(m.text); if (m.ok) d.send({ t: "gs_get" }); break;
      case "gs_call": callM = m.m; paintCall(); break;
      default: break;
    }
  };
  const game = (m: ServerMsg) => {
    switch (m.t) {
      case "gs_state":
        sync(m.s.now); st = m.s;
        if (!onMap) { onMap = true; setOn(true); }
        hideCall(); paintHud(); break;
      case "gs_dots": dots = m.d; break;
      case "gs_feed": if (onMap) { if (!hud.firstChild && st) paintHud(); addFeed(m.text, m.side); } break;
      case "gs_dead": dead = m; deadPick = null; deadSent = false; if (st) paintHud(); paintDead(); break;
      case "gs_result":
        result = m.r; resultBackAt = Date.now() + GS_END_BACK_MS;
        dead = null; paintDead();
        if (st) { st = { ...st, phase: "done" }; paintHud(); }
        setTimeout(() => { if (result === m.r) paintResult(); }, 900);
        d.send({ t: "gs_get" }); break;
      default: break;
    }
  };
  const map = (id: string) => {
    const on = isGsMap(id);
    if (on === onMap) return;
    onMap = on; setOn(on);
    if (on) { hideCall(); closeWin(); }
  };
  if (onMap) setOn(true);

  return { open: openWin, chat, game, map };
}
