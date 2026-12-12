// ล็อบบี้ · หาคู่ (ย่อเป็นไอคอนมุมจอได้) · คำท้า · หน้า VS · HUD ในสนาม + ป้ายกลางจอ · ผลดวล · อันดับ · รางวัลฤดูกาล
// server ตัดสินทุกอย่าง (คิว เลือด เวลา ยก แต้ม) ที่นี่แค่แสดงผลและส่งความตั้งใจ rd_* · เวลานับถอยหลังใช้ค่า now จาก server แก้เวลาเครื่องเพี้ยน
// CSS อยู่ ui/rd/rdCss.ts (คลาสขึ้นต้น rdx-)
import type { ChatClientMsg, ChatServerMsg, RdBoardRow, RdLobby, RdMatch, RdScope, ServerMsg } from "../../../shared/protocol";
import { CLASS_NAME } from "../../../shared/classNames";
import { RD_RANKS, RD_RULES, RD_INVITE_MS, RD_ROUND_MS, RD_POTIONS, RD_RANKED_PER_DAY, RD_QUEUE_TIMEOUT_MS, isDuelMap, nextRank, rankById, rdOpen, rdRange } from "../../../shared/duelRanked";
import { RDX_CSS } from "./rd/rdCss";

export interface RdDeps { send(m: ChatClientMsg): void; toast(t: string): void; myName(): string; myCls(): string | null; myLevel(): number; mapId(): string }
export interface RdUi { open(tab?: string): void; chat(m: ChatServerMsg): void; game(m: ServerMsg): void; challenge(name: string): void; map(mapId: string, joined?: boolean): void }

type Side = "red" | "blue";
type Lay = "pc" | "mob" | "land";
type View = "lobby" | "board" | "rewards";
type Invite = Extract<ChatServerMsg, { t: "rd_invite" }>;
type BoardMsg = Extract<ChatServerMsg, { t: "rd_board" }>;
type StateMsg = Extract<ServerMsg, { t: "rd_state" }>;
type BannerMsg = Extract<ServerMsg, { t: "rd_banner" }>;
type ResultMsg = Extract<ServerMsg, { t: "rd_result" }>;

const U = "/ui/duel/";
const im = (n: string) => `${U}${n}.webp`;
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const num = (n: number) => Math.round(n).toLocaleString("en-US");
const DAY = 86_400_000;
const clsName = (c: string | null | undefined) => (c && (CLASS_NAME as Record<string, string>)[c]) || "ยังไม่มีอาชีพ";
/** รูปตัวละครในช่องกลม: ภาพอาชีพจากหน้าเลือกตัวละคร · ไม่มีอาชีพ = ภาพ base */
const porImg = (c: string | null | undefined) => (c && (CLASS_NAME as Record<string, string>)[c] ? `/ui/charselect/${c}.png` : "/sprites/base-male/south.png");
const rankIcon = (tier: number) => im(rankById(tier).icon);
/** ช่องวงกลมของกรอบโปรไฟล์ frame1..5 (วัดจากภาพ: จุดกลาง x/y % และเส้นผ่านศูนย์กลาง % ของความกว้าง) */
const FRAME_HOLE: Record<number, [number, number, number]> = { 1: [49.8, 49.8, 68.9], 2: [50, 51.7, 67.6], 3: [49.4, 56, 65.2], 4: [50, 53.2, 63], 5: [49.8, 57, 58.1] };
const FRAME_AR: Record<number, number> = { 1: 293 / 300, 2: 278 / 300, 3: 250 / 300, 4: 265 / 300, 5: 241 / 300 };
/** แถวอันดับ: [ภาพ, สัดส่วนกว้าง/สูง, วงกลมเลขอันดับ x%,y%,ขนาด%กว้าง, ช่องเนื้อหา ซ้าย%,บน%,ขวา%,ล่าง%] */
const BOARD: Record<string, [string, number, number, number, number, number, number, number, number]> = {
  "1": ["board_1", 900 / 181, 14, 67, 8.2, 21, 44, 13, 14],
  "2": ["board_2", 900 / 159, 12.1, 65.7, 8.5, 19, 40, 12, 12],
  "3": ["board_3", 900 / 157, 10.7, 65, 8.7, 18, 40, 12, 12],
  row: ["board_row", 900 / 113, 11.1, 49, 9, 18, 22, 7, 24],
};
const hms = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
  return h ? `${h}:${String(m).padStart(2, "0")}:${String(x).padStart(2, "0")}` : `${String(m).padStart(2, "0")}:${String(x).padStart(2, "0")}`;
};
const dhm = (ms: number) => { const d = Math.floor(ms / DAY), h = Math.floor((ms % DAY) / 3600_000); return d > 0 ? `${d} วัน ${h} ชม.` : `${h} ชม. ${Math.floor((ms % 3600_000) / 60_000)} นาที`; };

export function mountRdUi(d: RdDeps): RdUi {
  if (!document.getElementById("rdx-css")) {
    const s = document.createElement("style"); s.id = "rdx-css"; s.textContent = RDX_CSS; document.head.appendChild(s);
    const f = document.createElement("link"); f.rel = "stylesheet"; f.href = "https://fonts.googleapis.com/css2?family=Pridi:wght@500;600&family=Sarabun:wght@400;600;700;800&display=swap"; document.head.appendChild(f);
  }
  const mk = (id: string, tag = "div") => { document.getElementById(id)?.remove(); const e = document.createElement(tag); e.id = id; document.body.appendChild(e); return e; };
  const win = mk("rdx-win"); win.setAttribute("role", "dialog"); win.setAttribute("aria-modal", "true"); win.innerHTML = '<div class="rdx-stage"></div>';
  const stage = win.firstElementChild as HTMLElement;
  const res = mk("rdx-res"); res.setAttribute("role", "dialog"); res.innerHTML = '<div class="rdx-stage"></div>';
  const resStage = res.firstElementChild as HTMLElement;
  const mini = mk("rdx-mini", "button") as HTMLButtonElement; mini.type = "button"; mini.setAttribute("aria-label", "กำลังหาคู่ดวล แตะเพื่อเปิด");
  mini.innerHTML = `<span class="rdx-spin"><img class="r" src="${im("spin_ring")}" alt=""><img class="d" src="${im("spin_dash")}" alt=""><img class="c" src="${im("spin_core")}" alt=""></span><b data-t="q">00:00</b>`;
  const inv = mk("rdx-inv"); inv.setAttribute("role", "alertdialog");
  const vs = mk("rdx-vs");
  const hud = mk("rdx-hud");
  const cnt = mk("rdx-cnt"); cnt.className = "rdx-cnt";
  const ban = mk("rdx-ban");
  const ko = mk("rdx-ko", "img") as HTMLImageElement; ko.src = im("fx_ko"); ko.alt = "";

  // ---------- สถานะ ----------
  let off = 0;   // เวลา server - เวลาเครื่อง
  const sNow = () => Date.now() + off;
  const sync = (now: number | undefined) => { if (typeof now === "number" && now > 0) off = now - Date.now(); };
  let lobby: RdLobby | null = null;
  let view: View | null = null;
  let queued = false, qSince = 0, minimized = false;
  let pendAct: (() => void) | null = null;   // กด "ดวลอีกครั้ง/ขอแก้มือ" ตอนยังอยู่ห้องดวล
  let asking = false, askName = "";
  let scope: RdScope = "all";
  const boards: Partial<Record<RdScope, BoardMsg>> = {};
  const invites: Invite[] = [];
  let vsM: { m: RdMatch; side: Side; outAt: number } | null = null;
  let arena = false;
  let st: StateMsg | null = null;
  let lastCnt = "";
  let result: ResultMsg | null = null;

  // ---------- ปรับขนาดให้พอดีจอ ----------
  const layout = (): Lay => (innerWidth > innerHeight && innerHeight <= 500 ? "land" : innerWidth <= 700 ? "mob" : "pc");
  const fit = (el: HTMLElement, w: number, h: number) => {
    const k = Math.min(1, (innerWidth - 12) / w, (innerHeight - 12) / h);
    el.style.width = `${w}px`; el.style.height = `${h}px`; el.style.transform = `scale(${k})`;
  };

  // ---------- ล็อบบี้ ----------
  const myTier = () => lobby?.tier ?? 1;
  const openInfo = () => {
    const now = sNow();
    if (!lobby) return { open: rdOpen(now), at: 0 };
    const open = now >= lobby.openAt && now < lobby.closeAt;
    return { open, at: open ? lobby.closeAt : now < lobby.openAt ? lobby.openAt : lobby.openAt + DAY };
  };
  const openText = () => { const o = openInfo(); if (!lobby) return ""; return o.open ? `ปิดใน ${hms(o.at - sNow())}` : `เปิดใน ${hms(o.at - sNow())}`; };
  const goState = (): { text: string; why: string; dis: boolean } => {
    if (!lobby) return { text: "หาคู่ดวล", why: "กำลังโหลดข้อมูล", dis: true };
    if (queued) return { text: "กำลังหาคู่…", why: "", dis: false };
    if (!openInfo().open) return { text: "หาคู่ดวล", why: `นอกเวลาจัดอันดับ (${RD_RULES.open.daily} น.) ท้าเพื่อนได้ตลอด แต่ไม่คิดแต้ม`, dis: true };
    if (lobby.rankedLeft <= 0) return { text: "หาคู่ดวล", why: `ดวลจัดอันดับครบ ${RD_RANKED_PER_DAY} ครั้งวันนี้แล้ว ท้าเพื่อนได้ (ไม่คิดแต้ม)`, dis: true };
    return { text: "หาคู่ดวล", why: "", dis: false };
  };
  const frameBox = (tier: number, cls: string | null) => {
    const r = rankById(tier), [cx, cy, dm] = FRAME_HOLE[r.id] ?? FRAME_HOLE[1];
    const hgt = dm * FRAME_AR[r.id];   // เส้นผ่านศูนย์กลางเป็น % ของความสูง
    return `<div class="rdx-fr"><div class="rdx-por" style="left:${cx - dm / 2}%;top:${cy - hgt / 2}%;width:${dm}%;height:${hgt}%"><img src="${porImg(cls)}" alt=""></div><img class="f" src="${im(r.frame)}" alt="กรอบ${r.name}"></div>`;
  };
  const profile = (lay: Lay) => {
    const L = lobby, r = rankById(myTier());
    const info = `<div class="rdx-nm">${esc(d.myName())}</div><div class="rdx-sub">Lv.${d.myLevel()} · ${clsName(d.myCls())}</div>
      <div class="rdx-rk"><img src="${im(r.icon)}" alt=""><div><b>${r.name}</b><small>${L ? `${num(L.points)} แต้ม${L.rankNo > 0 ? ` · อันดับ ${L.rankNo}` : ""}` : "…"}</small></div></div>`;
    const wl = `<div class="rdx-wl"><div class="w"><b>${L ? num(L.wins) : "-"}</b><small>ชนะ</small></div><div class="l"><b>${L ? num(L.losses) : "-"}</b><small>แพ้</small></div><div class="d"><b>${L ? num(L.draws) : "-"}</b><small>เสมอ</small></div></div>
      <div class="rdx-stk"><img src="${im("ic_streak")}" alt="">ชนะติดกัน ${L ? L.streak : 0}<span>สูงสุด ${L ? L.bestStreak : 0}</span></div>`;
    return lay === "mob"
      ? `<section class="rdx-pn rdx-prof">${frameBox(myTier(), d.myCls())}<div class="rdx-pinfo">${info}</div>${wl}</section>`
      : `<section class="rdx-pn rdx-prof">${frameBox(myTier(), d.myCls())}${info}${wl}</section>`;
  };
  const middle = () => {
    const o = openInfo(), g = goState(), L = lobby;
    return `<section class="rdx-pn rdx-mid">
      <img class="rdx-ico" src="${im("icon_duel")}" alt="">
      <div class="rdx-hours"><div class="rdx-sub">เปิดจัดอันดับทุกวัน ${RD_RULES.open.daily} น. (เวลาไทย)</div>
        <span class="rdx-chip ${o.open ? "ok" : "no"}">${o.open ? "เปิดอยู่" : "ปิดอยู่"} · <span data-t="open">${openText()}</span></span></div>
      <div class="rdx-left">ดวลจัดอันดับวันนี้เหลือ <b>${L ? L.rankedLeft : "-"}</b>/${RD_RANKED_PER_DAY}</div>
      <button class="rdx-gold rdx-go" data-act="${queued ? "showq" : "queue"}" ${g.dis ? "disabled" : ""}>${g.text}</button>
      <div class="rdx-why">${esc(g.why)}</div>
      <div class="rdx-row3"><button class="rdx-red" data-act="ask">ท้าเพื่อน</button><button class="rdx-red" data-act="board">อันดับ</button><button class="rdx-red" data-act="rewards">รางวัลฤดูกาล</button></div>
    </section>`;
  };
  const season = () => {
    const L = lobby, t = myTier(), cur = rankById(t), nx = nextRank(t), pts = L?.points ?? 0;
    const pct = nx ? Math.max(0, Math.min(100, ((pts - cur.min) / (nx.min - cur.min)) * 100)) : 100;
    const best = L?.seasonBest ?? t;
    return `<section class="rdx-pn rdx-season">
      <div class="rdx-h">ฤดูกาลที่ ${L?.season ?? 1}</div>
      <div class="rdx-sub">เหลือเวลา <b data-t="season">${L ? dhm(Math.max(0, L.seasonEnd - sNow())) : "-"}</b></div>
      <div class="rdx-prog"><img src="${im(cur.icon)}" alt=""><div class="rdx-bar"><i style="width:${pct}%"></i></div><img src="${im((nx ?? cur).icon)}" alt=""></div>
      <div class="rdx-sub">${nx ? `อีก ${num(Math.max(0, nx.min - pts))} แต้ม ถึงแรงก์${nx.name}` : "แรงก์สูงสุดแล้ว"}</div>
      <div class="rdx-chests">${RD_RANKS.map((r) => `<div class="rdx-ch${r.id === best ? " on" : ""}" title="หีบรางวัลแรงก์${r.name}"><img src="${im(r.chest)}" alt=""><small>${r.name}</small></div>`).join("")}</div>
      <div class="rdx-sub rdx-hint">หีบที่สว่าง = รางวัลจากแรงก์สูงสุดในฤดูกาลนี้</div>
      <div class="rdx-tok"><img src="${im("ic_token")}" alt=""><div><b>${L ? num(L.tokens) : "-"}</b><small>เหรียญดวล · วันนี้ ${L ? num(L.dayTokens) : 0}/${num(RD_RULES.tokens.dailyCap)}</small></div></div>
      <ul class="rdx-rules"><li>ชนะ +${RD_RULES.points.win} แต้ม · แพ้ ${RD_RULES.points.lose} แต้ม</li><li>ชนะ ${RD_RULES.tokens.win} · แพ้ ${RD_RULES.tokens.lose} เหรียญดวล</li><li>ยกละ ${RD_ROUND_MS / 1000} วิ · ชนะ 2 ใน 3 ยก · ยา ${RD_POTIONS} ขวดต่อยก</li></ul>
    </section>`;
  };
  const spinner = () => `<span class="rdx-spin"><img class="r" src="${im("spin_ring")}" alt=""><img class="d" src="${im("spin_dash")}" alt=""><img class="c" src="${im("spin_core")}" alt=""></span>`;
  const matching = () => `<div class="rdx-mt">
      <button class="rdx-rbtn rdx-min" data-act="min" title="ย่อ" aria-label="ย่อหน้าหาคู่">–</button>
      ${spinner()}
      <div class="rdx-h">กำลังหาคู่ดวล</div>
      <div class="tm"><img src="${im("ic_timer")}" alt=""><span data-t="q">${hms(sNow() - qSince)}</span></div>
      <div class="rdx-sub" data-t="qr">${qRangeText()}</div>
      <button class="rdx-red" data-act="cancel">ยกเลิก</button>
    </div>`;
  const qRangeText = () => { const w = Math.max(0, sNow() - qSince); return `ค้นหาคู่ที่แต้มต่างไม่เกิน ${rdRange(w)} · รอได้สูงสุด ${Math.round(RD_QUEUE_TIMEOUT_MS / 60000)} นาที`; };
  const askBox = () => `<div class="rdx-ask"><div class="rdx-pn rdx-askb">
      <div class="rdx-h">ท้าดวล</div>
      <div class="rdx-sub">พิมพ์ชื่อผู้เล่นที่ออนไลน์อยู่ ${openInfo().open ? "" : "(นอกเวลาจัดอันดับ เป็นดวลกระชับมิตร ไม่คิดแต้ม)"}</div>
      <input type="text" maxlength="16" placeholder="ชื่อตัวละคร" value="${esc(askName)}" data-in="name" autocomplete="off">
      <div class="bt"><button class="rdx-red" data-act="askno">ยกเลิก</button><button class="rdx-red" data-act="askgo">ส่งคำท้า</button></div>
    </div></div>`;

  // ---------- อันดับ ----------
  const boardRow = (r: RdBoardRow, no: number, me: boolean) => {
    const k = no >= 1 && no <= 3 ? String(no) : "row", [img, ar, cx, cy, cd, l, t, rr, b] = BOARD[k];
    return `<div class="rdx-br${k !== "row" ? " top" : ""}${me ? " me" : ""}" style="aspect-ratio:${ar};background-image:url(${im(img)})">
      <span class="n" style="left:${cx}%;top:${cy}%;width:${cd}%;height:${cd * ar}%">${no > 0 ? no : "-"}</span>
      <div class="c" style="left:${l}%;top:${t}%;right:${rr}%;bottom:${b}%"><img src="${rankIcon(r.tier)}" alt="" style="width:${(0.8 * (100 - t - b) / ar).toFixed(2)}cqw;height:${(0.8 * (100 - t - b) / ar).toFixed(2)}cqw">
        <span class="nm">${esc(r.name)}<small>${clsName(r.cls)} · Lv.${r.level}</small></span>
        <span class="rdx-bwl">${num(r.wins)}/${num(r.losses)}<br><small>ชนะ/แพ้</small></span>
        <b class="pt">${num(r.points)}<small>แต้ม</small></b></div></div>`;
  };
  const boardView = () => {
    const B = boards[scope], tabs: [RdScope, string][] = [["all", RD_RULES.leaderboard.tabs[0]], ["friends", RD_RULES.leaderboard.tabs[1]], ["class", RD_RULES.leaderboard.tabs[2]]];
    const list = !B ? `<div class="rdx-empty">กำลังโหลดอันดับ…</div>` : B.rows.length ? B.rows.map((r, i) => boardRow(r, i + 1, B.me?.uid === r.uid)).join("") : `<div class="rdx-empty">${scope === "friends" ? "ยังไม่มีเพื่อนในอันดับ" : "ยังไม่มีผู้เล่นในอันดับ"}</div>`;
    const me = B?.me ? `<div class="rdx-pin">${boardRow(B.me, B.myRank, true)}</div>` : "";
    return `<section class="rdx-pn rdx-bd" style="flex:1">
      <div class="rdx-tabs">${tabs.map(([s, n]) => `<button data-act="scope" data-s="${s}" class="${s === scope ? "on" : ""}">${n}</button>`).join("")}</div>
      <div class="rdx-list">${list}</div>${me}</section>`;
  };
  // ---------- รางวัลฤดูกาล ----------
  const rewardsView = () => {
    const t = myTier();
    return `<section class="rdx-pn rdx-bd" style="flex:1"><div class="rdx-rws">${RD_RANKS.map((r) => {
      const items = RD_RULES.season.rewards.find((x) => x.rank === r.id)?.items ?? [];
      return `<div class="rdx-rw${r.id === t ? " on" : ""}">${r.id === t ? '<span class="tag">แรงก์ของคุณ</span>' : ""}
        <div class="hd"><img src="${im(r.icon)}" alt=""><b>${r.name}</b><small>${num(r.min)} แต้มขึ้นไป</small></div>
        <div class="pic"><img src="${im(r.chest)}" alt="หีบ${r.name}"><img src="${im(r.frame)}" alt="กรอบ${r.name}"></div>
        <ul>${items.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>`;
    }).join("")}</div>
    <div class="rdx-rwn">รางวัลคิดจากแรงก์สูงสุดที่ทำได้ในฤดูกาล · ฤดูกาลละ ${RD_RULES.season.lengthDays} วัน · ฤดูกาลใหม่ ${esc(RD_RULES.season.resetTo)}</div></section>`;
  };

  const paint = () => {
    if (!win.classList.contains("on") || !view) return;
    const lay = layout(), [w, h] = lay === "mob" ? [390, 844] : lay === "land" ? [844, 390] : [1100, 640];
    const title = view === "board" ? "อันดับสนามดวล" : view === "rewards" ? "รางวัลฤดูกาล" : "สนามดวล";
    const back = view !== "lobby" ? `<button class="rdx-back" data-act="lobby">‹ กลับ</button>` : "";
    const body = view === "board" ? boardView() : view === "rewards" ? rewardsView() : profile(lay) + middle() + season();
    const keepIn = stage.querySelector<HTMLInputElement>("[data-in=name]");
    if (keepIn) askName = keepIn.value;
    const scrollY = stage.querySelector(".rdx-list")?.scrollTop ?? 0;
    stage.innerHTML = `<div class="rdx-root rdx-L-${lay}"><div class="rdx-top"><img src="${im("icon_duel")}" alt="">${back}<h2>${title}</h2><span class="rdx-sp"></span><button class="rdx-x" data-act="close" aria-label="ปิด">✕</button></div>
      <div class="rdx-body">${body}</div>${queued && !minimized && view === "lobby" ? matching() : ""}${asking ? askBox() : ""}</div>`;
    const lst = stage.querySelector(".rdx-list"); if (lst) lst.scrollTop = scrollY;
    fit(stage, w, h);
    if (asking) { const i = stage.querySelector<HTMLInputElement>("[data-in=name]"); i?.focus(); i?.setSelectionRange(i.value.length, i.value.length); }
  };
  const syncMini = () => { mini.classList.toggle("on", queued && (minimized || !win.classList.contains("on") || view !== "lobby")); };
  const showWin = (v: View) => {
    view = v; win.classList.add("on");
    if (v === "lobby") minimized = false;
    d.send({ t: "rd_get" });
    if (v === "board") d.send({ t: "rd_board", scope });
    paint(); syncMini();
  };
  const closeWin = () => { win.classList.remove("on"); view = null; asking = false; syncMini(); };
  const sendChallenge = (name: string) => { const n = name.trim(); if (!n) { d.toast("พิมพ์ชื่อผู้เล่นที่จะท้าดวล"); return false; } d.send({ t: "rd_challenge", name: n }); return true; };

  win.addEventListener("pointerdown", (e) => { if (e.target === win) closeWin(); });
  win.addEventListener("click", (e) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>("[data-act]"); if (!el) return;
    const a = el.dataset.act;
    if (a === "close") closeWin();
    else if (a === "queue") { d.send({ t: "rd_queue" }); }
    else if (a === "showq") { minimized = false; paint(); syncMini(); }
    else if (a === "cancel") d.send({ t: "rd_cancel" });
    else if (a === "min") { minimized = true; closeWin(); }
    else if (a === "ask") { asking = true; askName = ""; paint(); }
    else if (a === "askno") { asking = false; paint(); }
    else if (a === "askgo") { const i = stage.querySelector<HTMLInputElement>("[data-in=name]"); if (sendChallenge(i?.value ?? "")) { asking = false; paint(); } }
    else if (a === "board") { view = "board"; d.send({ t: "rd_board", scope }); paint(); syncMini(); }
    else if (a === "rewards") { view = "rewards"; paint(); syncMini(); }
    else if (a === "lobby") { view = "lobby"; paint(); syncMini(); }
    else if (a === "scope") { scope = (el.dataset.s as RdScope) ?? "all"; d.send({ t: "rd_board", scope }); paint(); }
  });
  win.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && (e.target as HTMLElement).dataset?.in === "name") { e.preventDefault(); (stage.querySelector('[data-act="askgo"]') as HTMLElement | null)?.click(); }
    if ((e.target as HTMLElement).tagName === "INPUT" && e.key !== "Escape") e.stopPropagation();   // พิมพ์ชื่อแล้วไม่ให้คีย์ลัดของเกมทำงาน
  });
  mini.addEventListener("click", () => showWin("lobby"));
  addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    if (res.classList.contains("on")) { res.classList.remove("on"); return; }
    if (!win.classList.contains("on")) return;
    if (asking) { asking = false; paint(); return; }
    closeWin();
  });
  addEventListener("resize", () => {   // แป้นพิมพ์มือถือทำให้ resize: ไม่วาดใหม่ตอนพิมพ์ชื่อ (ช่องหลุดโฟกัส แป้นพิมพ์ปิด)
    const ae = document.activeElement;
    if (!(ae instanceof HTMLInputElement && stage.contains(ae))) paint();
    if (res.classList.contains("on")) paintResult();
  });

  // ---------- คำท้า ----------
  const paintInv = () => {
    const v = invites[invites.length - 1];
    if (!v) { inv.classList.remove("on"); inv.innerHTML = ""; return; }
    const f = v.from, r = rankById(f.tier), friendly = v.ranked === false || !rdOpen(sNow());   // server บอกว่าคิดแต้มไหม (ครบโควตา = กระชับมิตร)
    inv.innerHTML = `<div class="hd"><img src="${im("icon_duel")}" alt="">คำท้าดวล${invites.length > 1 ? ` (${invites.length})` : ""}</div>
      <div class="bd"><img src="${im(r.icon)}" alt="แรงก์${r.name}"><div class="who"><b>${esc(f.name)}</b><small>${clsName(f.cls)} · Lv.${f.level}</small><small>แรงก์${r.name} · ${num(f.points)} แต้ม</small></div></div>
      <div class="nt">ท้าคุณดวล 1 ต่อ 1${friendly ? " · ดวลกระชับมิตร ไม่คิดแต้ม" : ""}</div>
      <div class="cd"><div class="rdx-bar"><i data-t="inv" style="width:100%"></i></div><b data-t="invs">15</b></div>
      <div class="bt"><button class="rdx-red" data-act="no">ปฏิเสธ</button><button class="rdx-gold" data-act="yes">รับคำท้า</button></div>`;
    inv.classList.add("on"); tickInv();
  };
  const dropInv = (id: string) => { const i = invites.findIndex((x) => x.id === id); if (i >= 0) { invites.splice(i, 1); paintInv(); } };
  inv.addEventListener("click", (e) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>("[data-act]"); const v = invites[invites.length - 1]; if (!el || !v) return;
    d.send({ t: "rd_answer", id: v.id, ok: el.dataset.act === "yes" }); dropInv(v.id);
  });
  const tickInv = () => {
    const v = invites[invites.length - 1]; if (!v) return;
    const left = v.until - sNow();
    if (left <= 0) { dropInv(v.id); return; }
    const bar = inv.querySelector<HTMLElement>("[data-t=inv]"), s = inv.querySelector<HTMLElement>("[data-t=invs]");
    if (bar) bar.style.width = `${Math.max(0, Math.min(100, (left / RD_INVITE_MS) * 100))}%`;
    if (s) s.textContent = `${Math.ceil(left / 1000)} วิ`;
  };

  // ---------- หน้า VS ----------
  const plate = (s: RdMatch["red"], side: Side, me: boolean) => `<div class="rdx-plate ${side}"><img class="ri" src="${rankIcon(s.tier)}" alt=""><div class="tx"><b>${esc(s.name)}${me ? '<span class="rdx-me">คุณ</span>' : ""}</b><small>${clsName(s.cls)} · Lv.${s.level} · ${num(s.points)} แต้ม</small></div></div>`;
  const showVs = (m: RdMatch, side: Side) => {
    vsM = { m, side, outAt: 0 }; lastVs = "";
    vs.className = "on";
    vs.innerHTML = `<div class="rdx-vside red"><img class="rdx-vchar" src="${porImg(m.red.cls)}" alt="">${plate(m.red, "red", side === "red")}</div>
      <div class="rdx-vside blue"><img class="rdx-vchar" src="${porImg(m.blue.cls)}" alt="" style="transform:scaleX(-1)">${plate(m.blue, "blue", side === "blue")}</div>
      <img class="rdx-vico" src="${im("icon_duel")}" alt="">
      <div class="rdx-vcnt" data-t="vs"></div>
      <div class="rdx-vmap"><b>${esc(m.mapName)}</b><small>${m.ranked ? "ดวลจัดอันดับ" : "ดวลกระชับมิตร ไม่คิดแต้ม"}</small></div>`;
    closeWin(); inv.classList.remove("on"); invites.length = 0; queued = false; syncMini();
  };
  const hideVs = (fade: boolean) => {
    if (!vsM) return;
    if (fade) { vs.classList.add("out"); vsM.outAt = performance.now() + 450; }
    else { vs.className = ""; vs.innerHTML = ""; vsM = null; }
  };
  let lastVs = "";
  const tickVs = () => {
    if (!vsM) return;
    if (vsM.outAt) { if (performance.now() >= vsM.outAt) { vs.className = ""; vs.innerHTML = ""; vsM = null; } return; }
    const left = vsM.m.vsAt - sNow();
    if (left <= 0) { hideVs(true); return; }
    const el = vs.querySelector<HTMLElement>("[data-t=vs]"), n = left <= 3000 ? String(Math.ceil(left / 1000)) : "";
    if (el && n !== lastVs) { lastVs = n; el.textContent = n; el.classList.remove("pop"); void el.offsetWidth; if (n) el.classList.add("pop"); }
    const ico = vs.querySelector<HTMLElement>(".rdx-vico"); if (ico) ico.style.opacity = n ? "0.25" : "";
  };

  // ---------- HUD ในสนาม ----------
  const setArena = (on: boolean) => {
    arena = on; document.body.classList.toggle("rdx-arena", on);
    if (!on) { hud.classList.remove("on"); hud.innerHTML = ""; st = null; cnt.classList.remove("on"); ban.classList.remove("on"); ko.classList.remove("on"); }
  };
  const hpBar = (s: RdMatch["red"], side: Side, me: boolean) => `<div class="rdx-hp ${side}">
      <div class="rail"><i class="tr" data-hp="${side}t"></i><i class="f" data-hp="${side}"></i></div>
      <div class="por"><img src="${porImg(s.cls)}" alt=""${side === "blue" ? ' style="transform:scaleX(-1)"' : ""}></div>
      <img class="bg" src="${im(side === "red" ? "hp_red" : "hp_blue")}" alt="">
      <div class="nm">${side === "blue" ? `<em data-hpt="${side}"></em>` : ""}<span>${esc(s.name)}${me ? " (คุณ)" : ""}</span>${side === "red" ? `<em data-hpt="${side}"></em>` : ""}</div></div>`;
  let hudKey = "";
  const paintHud = () => {
    if (!st) return;
    const m = st.m, key = `${m.inst}|${st.side}`;
    if (key !== hudKey || !hud.firstChild) {
      hudKey = key;
      hud.innerHTML = `<div class="rdx-hb">${hpBar(m.red, "red", st.side === "red")}<div class="rdx-tm"><div class="coin"><img src="${im("timer")}" alt=""><b data-t="hud">${RD_ROUND_MS / 1000}</b></div><div class="rdx-pips" data-pips></div></div>${hpBar(m.blue, "blue", st.side === "blue")}</div>
        <div class="rdx-pot" data-pot></div><div class="rdx-ph" data-ph hidden></div>`;
    }
    hud.classList.add("on");
    for (const s of ["red", "blue"] as const) {
      const p = Math.max(0, Math.min(100, st.hp[s] / 10));
      for (const el of Array.from(hud.querySelectorAll<HTMLElement>(`[data-hp="${s}"],[data-hp="${s}t"]`))) el.style.width = `${p}%`;
      const t = hud.querySelector<HTMLElement>(`[data-hpt="${s}"]`); if (t) t.textContent = `${Math.ceil(p)}%`;
    }
    const pip = (side: Side, i: number) => `<img src="${im(st!.wins[side] > i ? (side === "red" ? "pip_red" : "pip_blue") : "pip_empty")}" alt="">`;
    hud.querySelector<HTMLElement>("[data-pips]")!.innerHTML = `${pip("red", 0)}${pip("red", 1)}<span class="gap"></span>${pip("blue", 1)}${pip("blue", 0)}`;
    const pot = hud.querySelector<HTMLElement>("[data-pot]")!;
    pot.className = `rdx-pot${st.pots <= 0 ? " zero" : ""}`;
    pot.innerHTML = `<img src="${im("ic_potlock")}" alt=""><b>${st.pots}</b>/${RD_POTIONS} ยาในยกนี้ · ยก ${st.round}`;
    const ph = hud.querySelector<HTMLElement>("[data-ph]")!;
    ph.hidden = st.ph !== "wait"; ph.textContent = st.ph === "wait" ? "รอคู่ต่อสู้เข้าสนาม…" : "";
    tickHud();
  };
  const tickHud = () => {
    if (!st || !arena) return;
    const left = st.endsAt - sNow();
    const b = hud.querySelector<HTMLElement>("[data-t=hud]");
    if (b) {
      const secs = st.ph === "fight" ? Math.max(0, Math.ceil(left / 1000)) : st.ph === "count" || st.ph === "wait" ? RD_ROUND_MS / 1000 : st.ph === "done" && !b.textContent ? 0 : Math.max(0, Number(b.textContent) || 0);
      b.textContent = String(secs); b.classList.toggle("low", st.ph === "fight" && secs <= 10);
    }
    const n = st.ph === "count" && left > 0 ? String(Math.ceil(left / 1000)) : "";
    if (n !== lastCnt) { lastCnt = n; cnt.textContent = n; cnt.classList.remove("on"); void cnt.offsetWidth; if (n) cnt.classList.add("on"); }
  };
  let banTimer = 0;
  const showBanner = (m: BannerMsg) => {
    const text = m.kind === "round" ? `ยก ${m.round}` : m.kind === "start" ? "เริ่ม!" : m.kind === "ko" ? "K.O.!" : m.kind === "timeup" ? "หมดเวลา" : "เสมอ";
    const who = m.winner && st ? st.m[m.winner].name : "";
    const sub = (m.kind === "ko" || m.kind === "timeup") && who ? `${esc(who)} ชนะยกที่ ${m.round}` : m.kind === "draw" ? `ยกที่ ${m.round} เสมอ ไม่นับแต้มยก` : "";
    ban.innerHTML = `<img class="fx" src="${im("fx_round")}" alt=""><img class="rb" src="${im("ribbon")}" alt=""><b>${text}</b>${sub ? `<small>${sub}</small>` : ""}`;
    ban.classList.remove("on"); void ban.offsetWidth; ban.classList.add("on");
    clearTimeout(banTimer); banTimer = window.setTimeout(() => ban.classList.remove("on"), 1750);
    if (m.kind === "ko") {
      ko.classList.remove("on"); void ko.offsetWidth; ko.classList.add("on");
      setTimeout(() => ko.classList.remove("on"), 950);
      document.body.classList.remove("rdx-shake"); void document.body.offsetWidth; document.body.classList.add("rdx-shake");
      setTimeout(() => document.body.classList.remove("rdx-shake"), 550);
    }
  };

  // ---------- ผลดวล ----------
  const paintResult = () => {
    const r = result; if (!r) return;
    const me = r.m[r.side], opp = r.m[r.side === "red" ? "blue" : "red"];
    const outcome = r.winner === null ? "draw" : r.winner === r.side ? "win" : "lose";
    const word = outcome === "win" ? "ชนะ!" : outcome === "lose" ? "แพ้" : "เสมอ";
    const flare = outcome === "draw" ? "" : `<img class="fl" src="${im(r.winner === "blue" ? "fx_flare_blue" : "fx_flare_red")}" alt="">`;
    const sx = r.stats[me.uid] ?? { dmg: 0, crits: 0, pots: 0 };
    const dd = r.d;
    const pts = !dd || !r.m.ranked
      ? `<div class="rdx-pts"><small>ไม่คิดแต้ม (ดวลกระชับมิตร)</small></div>`
      : `<div class="rdx-pts"><img src="${im(dd.points >= 0 ? "ic_up" : "ic_down")}" alt=""><span class="${dd.points >= 0 ? "up" : "dn"}">${dd.points >= 0 ? "+" : ""}${num(dd.points)} แต้ม</span><small>รวม ${num(r.points)} แต้ม</small></div>`;
    const tier = dd && dd.tierAfter !== dd.tierBefore ? `<div class="rdx-tier">${dd.tierAfter > dd.tierBefore ? "เลื่อนเป็นแรงก์" : "ตกเป็นแรงก์"}${rankById(dd.tierAfter).name}</div>` : "";
    const land = layout() === "land";
    resStage.innerHTML = `<div class="rdx-rs${land ? " land" : ""}"><button class="rdx-x" data-act="close" aria-label="ปิด">✕</button>
      <div class="rdx-emb ${outcome}">${flare}<img class="em" src="${im(outcome === "win" ? "result_win" : "result_lose")}" alt=""><div class="wd">${word}</div></div>
      ${r.reason ? `<div class="rdx-rsn">${esc(r.reason)}</div>` : ""}
      <div class="rdx-score"><div class="s red">${esc(r.m.red.name)}<small>ฝั่งแดง</small></div><div class="v">${r.wins.red} : ${r.wins.blue}</div><div class="s blue">${esc(r.m.blue.name)}<small>ฝั่งน้ำเงิน</small></div></div>
      ${pts}${tier}
      <div class="rdx-sts">
        <div><b>${num(sx.dmg)}</b><small>ดาเมจรวม</small></div>
        <div><b>${num(sx.crits)}</b><small>คริติคอล</small></div>
        <div><b>${num(sx.pots)}</b><small>ยาที่ใช้</small></div>
        <div><b><img src="${im("ic_token")}" alt="">+${num(dd?.tokens ?? 0)}</b><small>เหรียญดวล (มี ${num(r.tokens)})</small></div>
        <div><b><img src="${im("ic_streak")}" alt="">${dd ? dd.streak : lobby?.streak ?? 0}</b><small>ชนะติดกัน</small></div>
        <div><b>${r.m.ranked ? "จัดอันดับ" : "กระชับมิตร"}</b><small>${esc(r.m.mapName)}</small></div>
      </div>
      <div class="rdx-rbt"><button class="rdx-gold" data-act="again">ดวลอีกครั้ง</button><button class="rdx-red" data-act="rematch" data-n="${esc(opp.name)}">ขอแก้มือ</button><button class="rdx-red" data-act="lobby">กลับล็อบบี้</button></div>
      <div class="rdx-bk" data-t="back"></div></div>`;
    res.classList.add("on");
    fit(resStage, land ? 844 : 500, land ? 390 : 760);
    tickRes();
  };
  const tickRes = () => {
    const el = resStage.querySelector<HTMLElement>("[data-t=back]"); if (!el || !result) return;
    const left = result.backAt - sNow();
    el.textContent = left > 0 && isDuelMap(d.mapId()) ? `ระบบจะพากลับจุดเดิมอัตโนมัติใน ${Math.ceil(left / 1000)} วิ` : "";
  };
  res.addEventListener("pointerdown", (e) => { if (e.target === res) res.classList.remove("on"); });
  res.addEventListener("click", (e) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>("[data-act]"); if (!el) return;
    const a = el.dataset.act;
    const later = (f: () => void) => { if (isDuelMap(d.mapId())) { pendAct = f; d.toast("จะเริ่มให้เมื่อกลับถึงแมพเดิม"); } else f(); };   // ยังอยู่ห้องดวล (รอส่งกลับ 4 วิ) = ทำหลังเข้าแมพเดิมเสร็จ
    if (a === "close") res.classList.remove("on");
    else if (a === "again") { later(() => d.send({ t: "rd_queue" })); res.classList.remove("on"); }
    else if (a === "rematch") { const n = el.dataset.n ?? ""; later(() => sendChallenge(n)); }
    else if (a === "lobby") { res.classList.remove("on"); showWin("lobby"); }
  });

  // ---------- นาฬิกาเดียว ----------
  setInterval(() => {
    if (queued && sNow() - qSince > RD_QUEUE_TIMEOUT_MS + 5000) { queued = false; syncMini(); d.send({ t: "rd_get" }); }   // server ถอดออกจากคิวเงียบ ๆ (แชทหลุด) = เลิกนับ แล้วขอสถานะใหม่
    if (queued) for (const el of Array.from(document.querySelectorAll<HTMLElement>("#rdx-win [data-t=q],#rdx-mini [data-t=q]"))) el.textContent = hms(sNow() - qSince);
    if (queued) { const qr = stage.querySelector<HTMLElement>("[data-t=qr]"); if (qr) qr.textContent = qRangeText(); }
    if (win.classList.contains("on") && view === "lobby" && lobby) {
      const o = stage.querySelector<HTMLElement>("[data-t=open]"), s = stage.querySelector<HTMLElement>("[data-t=season]");
      if (o) o.textContent = openText();
      if (s) s.textContent = dhm(Math.max(0, lobby.seasonEnd - sNow()));
      const wasOpen = stage.querySelector(".rdx-chip.ok") !== null;
      if (wasOpen !== openInfo().open) paint();   // ถึงเวลาเปิด/ปิดระหว่างเปิดหน้าต่างอยู่
    }
    if (invites.length) tickInv();
    tickVs(); tickHud();
    if (res.classList.contains("on")) tickRes();
  }, 200);

  // ---------- รับข้อความ ----------
  const chat = (m: ChatServerMsg) => {
    switch (m.t) {
      case "rd_lobby":
        lobby = m.l; sync(m.l.now);
        if (m.l.queuedAt > 0 && !queued) { queued = true; qSince = m.l.queuedAt; }
        else if (!m.l.queuedAt && queued) queued = false;
        paint(); syncMini(); break;
      case "rd_board": boards[m.scope] = m; if (view === "board") paint(); break;
      case "rd_q":
        if (m.st === "wait") { queued = true; qSince = m.since ?? sNow(); if (!minimized && !win.classList.contains("on")) showWin("lobby"); }
        else {
          queued = false;
          if (m.st === "timeout") d.toast("ไม่พบคู่ดวลในเวลาที่กำหนด ลองใหม่อีกครั้ง");
          else if (m.st === "closed") d.toast("หมดเวลาจัดอันดับวันนี้ ออกจากคิวแล้ว");
          d.send({ t: "rd_get" });
        }
        if (m.st !== "wait") minimized = false;
        paint(); syncMini(); break;
      case "rd_invite":
        sync(m.now);
        if (!invites.some((x) => x.id === m.id)) invites.push(m);
        paintInv(); break;
      case "rd_invite_end": dropInv(m.id); break;
      case "rd_note": d.toast(m.text); break;
      default: break;
    }
  };
  const game = (m: ServerMsg) => {
    switch (m.t) {
      case "rd_vs": sync(m.now); res.classList.remove("on"); showVs(m.m, m.side); break;
      case "rd_abort": hideVs(false); d.toast("ยกเลิกการดวล อีกฝ่ายไม่พร้อม"); d.send({ t: "rd_get" }); break;
      case "rd_state":
        sync(m.now);
        if (vsM && !vsM.outAt) hideVs(true);
        if (!arena) setArena(true);
        st = m; paintHud(); break;
      case "rd_banner": showBanner(m); break;
      case "rd_result":
        result = m; queued = false; syncMini();
        if (st) { st = { ...st, ph: "done", wins: m.wins }; paintHud(); }
        setTimeout(() => { if (result === m) paintResult(); }, 1200);   // ให้ป้าย K.O./หมดเวลา เล่นจบก่อน
        d.send({ t: "rd_get" }); break;
      default: break;
    }
  };
  const map = (id: string, joined = false) => {
    const on = isDuelMap(id);
    if (on !== arena) setArena(on);
    if (on && vsM) hideVs(false);
    if (!on && joined && pendAct) { const f = pendAct; pendAct = null; setTimeout(f, 600); }
  };
  if (isDuelMap(d.mapId())) setArena(true);   // โหลดโมดูลตอนอยู่ในสนามแล้ว (ต่อใหม่)

  return {
    open: (tab) => showWin(tab === "board" || tab === "rewards" ? tab : "lobby"),
    chat, game, map,
    challenge: (name) => { sendChallenge(name); },
  };
}
