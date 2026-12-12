// หน้าจอแชท (DOM ซ้อนบนเกม) ตามดีไซน์ art/_incoming/ui/chat/chat_ui.html · เซิร์ฟเวอร์ (ช่วง A: ChatHub/engine) เป็นผู้ตัดสินทุกกติกา ที่นี่แค่ส่งความตั้งใจ + แสดงผล
// โหมดเดียว state เดียว ช่องพิมพ์เดียว: ย่อ (mc, ค่าตั้งต้น) / เต็ม (mf) / พับ (x) · ภาพ/สี/ขนาดกรอบอยู่ chatTheme.ts เท่านั้น
import { setPartyNames } from "./worldLabels";   // ป้ายชื่อเพื่อนร่วมปาร์ตี้ไม่โดน "ซ่อนชื่อผู้เล่นอื่น"
import { bgTicker } from "../net";
import { isGmName } from "../../../shared/gm";
import type { ChatClientMsg, ChatLine, ChatServerMsg, InvItem, ItemSnap } from "../../../shared/protocol";
import { CHANNEL_ENABLED, CHANNEL_RULES, MAX_TEXT_LEN, MAX_ITEM_TOKENS, REPORT_CONTEXT_LINES, REPORT_REASONS, type ChatErrorCode, type ReportReason, type WhisperFrom } from "../../../shared/chatConfig";
import { ITEMS } from "../../../shared/items";
import { setOnlineTotal } from "./onlineTotal";
import { guildBridge } from "./guildBridge";
import { blockingOverlayOpen } from "./escapeKey";
import { TOOLTIP_CSS, renderTooltip } from "./itemTooltip";
import { buildTooltip } from "./tooltipModel";
import { QUALITY_GLOW } from "../../../shared/gearRoll";
import { eqIconFiles } from "../../../shared/equipmentBase";
import { directFailed, wsBase } from "../wsHost";
import { CHAT_CSS } from "./chatStyles";
import { partyEnabled } from "./partyFlag";
import type { PartyUi } from "./partyUi";
import { initialChatMode, isMobileScreen, rememberChatMode, shouldBadge } from "./chatMode";
import { friendsEnabled } from "./friendsFlag";
import { friendsUiEnabled } from "./friendsUiFlag";
import type { FriendsUi } from "./friendsUi";
import { guildFlag } from "./guildUi";
import type { GuildWindowApi } from "./guildWindow";
import { CHANNEL_STYLE, SEND_ORDER, SIZES, TAB_ORDER, applyChatTheme, feedIconHtml, iconHtml, type ChatChannelKey, type ChatTabKey } from "./chatTheme";

/** ตัวดักข้อความแชทที่รับ (ระบบเสียง ?sound=1 ใช้) ปกติ null */
export const chatTap: { fn: ((m: ChatServerMsg) => void) | null } = { fn: null };

export interface ChatDeps {
  getToken: () => Promise<string>;
  myName: string;
  myId: string;
  /** ตำแหน่งหน้าจอ (px) เหนือหัวผู้เล่นชื่อนี้ในแมพ · null = ไม่อยู่ในฉาก */
  anchorOf: (name: string) => { x: number; y: number } | null;
  /** ชื่อผู้เล่นอื่นที่อยู่ในแมพตอนนี้ (แผง "ปาร์ตี้" ใช้เป็นรายชื่อชวน) */
  nearby?: () => string[];
  /** ส่งข้อความเข้าเกม (socket แมพ) · หน้าต่างเพื่อนใช้ส่งของขวัญจากร้านทอง (mall_gift) · ไม่ส่ง = ไม่มีปุ่มของขวัญ */
  gameSend?: (m: import("../../../shared/protocol").ClientMsg) => boolean;
}
interface Msg { ann?: boolean; lv?: number; id?: string; ch: ChatChannelKey; from?: { id: string; name: string; vip?: boolean }; to?: { id: string; name: string }; text: string; items: ItemSnap[]; mentions: string[]; at: number; me: boolean; }
type Mode = "c" | "f" | "x";
interface Prefs { mini: ChatChannelKey[]; filter: boolean; bubbles: boolean; feed: boolean; ann: boolean; fs: number; palette: "translucent" | "solid"; }

const PREF_KEY = "chatPrefs";
export const QUICK_PHRASES_REF = { get: () => QUICK };
const QUICK = ["ขอปาร์ตี้ด้วย", "ขอบคุณครับ", "ช่วยด้วย!", "รอแป๊บนะ", "ไปต่อเลย", "ขอโทษครับ"];
const REASON_TEXT: Record<ReportReason, string> = { spam: "สแปม/ข้อความซ้ำ", ads: "โฆษณา/ชวนไปช่องทางอื่น", abuse: "คำหยาบ/ก่อกวน", scam: "หลอกลวง", other: "อื่นๆ" };
const RARITY_COLOR: Record<string, string> = {};
const KIND_TEXT: Record<string, string> = { use: "ไอเทมใช้ได้", equip: "อุปกรณ์", material: "วัตถุดิบ", quest: "ไอเทมเควส" };
const STAT_TEXT: Record<string, string> = { level: "เลเวลที่ใส่ได้", atk: "ATK", defPct: "DEF %", mdefPct: "MDEF %", str: "STR", agi: "AGI", vit: "VIT", int: "INT", dex: "DEX", luk: "LUK" };

/** จอสัมผัส: ไม่แสดงแถบ "ได้รับ EXP/ของ" ลอยบนจอ — ให้ไปอยู่ในแชท (แท็บ "ทั้งหมด"/แถบย่อ) แทน */
const COARSE = (() => { try { return matchMedia("(pointer: coarse)").matches; } catch { return false; } })();

function loadPrefs(): Prefs {
  const d: Prefs = { mini: SEND_ORDER.concat(["sys"]), filter: true, bubbles: true, feed: true, ann: true, fs: 0, palette: "translucent" };
  try {
    const p = JSON.parse(localStorage.getItem(PREF_KEY) ?? "null");
    if (p && typeof p === "object") return { mini: Array.isArray(p.mini) ? p.mini : d.mini, filter: p.filter !== false, bubbles: p.bubbles !== false, feed: p.feed !== false, ann: p.ann !== false, fs: Math.max(0, Math.min(SIZES.fontLevels.length - 1, Number(p.fs) || 0)), palette: p.palette === "solid" ? "solid" : "translucent" };
  } catch { /* ignore */ }
  return d;
}

/** ข้อความภาษาไทยจากรหัสข้อผิดพลาดของ server (server เป็นผู้ตัดสิน client แค่แปล) */
/** การ์ดอุปกรณ์เต็ม (tooltipModel/itemTooltip) ลอยข้างชื่อในแชท · ไม่รับเมาส์ · ไม่ใช่อุปกรณ์/ข้อมูลไม่พอ = show คืน false */
function makeGearTip(level: () => number) {
  let box: HTMLElement | null = null;
  const ensure = () => {
    if (!document.getElementById("itp-css")) { const st = document.createElement("style"); st.id = "itp-css"; st.textContent = TOOLTIP_CSS; document.head.appendChild(st); }
    if (!box) { box = document.createElement("div"); box.className = "itp"; box.setAttribute("role", "tooltip"); box.style.zIndex = "2000"; document.body.appendChild(box); }
    return box;
  };
  const place = (r: { left: number; top: number; bottom: number }) => {
    if (!box) return;
    const b = box.getBoundingClientRect();
    let top = r.bottom + 6; if (top + b.height > innerHeight - 6) top = Math.max(6, r.top - b.height - 6);
    box.style.left = `${Math.max(6, Math.min(r.left, innerWidth - b.width - 6))}px`; box.style.top = `${top}px`;
  };
  return {
    show(item: string, ref: import("../../../shared/protocol").ItemRef | null, x: number, y: number): boolean {
      const m = buildTooltip({ item, ref, ctx: { level: level(), equip: {} }, hint: "" });
      if (!m) return false;
      m.compareRows = null; m.compare = null;   // ลิงก์ไอเทมในแชท: ไม่มีของที่สวมให้เทียบ (เดิมเทียบกับช่องว่างทุกครั้ง)
      const b = ensure(); b.replaceChildren(); renderTooltip(b, m); b.classList.add("on");   // ล้างก่อนวาดทุกครั้ง (renderTooltip ต่อท้าย ไม่ทับ — ชี้ซ้ำแล้วการ์ดซ้อนกันหลายใบ)
      place({ left: x, top: y - 14, bottom: y });
      return true;
    },
    place,
    hide() { box?.classList.remove("on"); box?.replaceChildren(); },
  };
}

export function explainError(code: ChatErrorCode, x: Record<string, unknown> = {}, level = 0, ch: ChatChannelKey = "world"): string {
  const sec = (ms: unknown) => Math.max(1, Math.ceil(Number(ms) / 1000));
  switch (code) {
    case "RATE_LIMITED": return `ส่งเร็วเกินไป รออีก ${sec(x.retryAfter)} วินาที`;
    case "DUPLICATE": return "ส่งข้อความซ้ำภายใน 30 วินาทีไม่ได้";
    case "LINK_BLOCKED": return "ข้อความมีลิงก์หรือช่องทางติดต่อภายนอก ส่งไม่ได้";
    case "LEVEL_LOCKED": { const need = Number(x.need) || CHANNEL_RULES[ch].minLevel; return `ปลดล็อกแชท${CHANNEL_STYLE[ch].name}ที่ Lv.${need} (อีก ${Math.max(1, need - level)} เลเวล) ตอนนี้อ่านได้อย่างเดียว`; }
    case "FILTERED": return "ข้อความมีคำที่ไม่เหมาะสม ส่งไม่ได้";
    case "TOO_LONG": return `ข้อความยาวเกิน ${x.max ?? MAX_TEXT_LEN} ตัวอักษร`;
    case "EMPTY": return "ไม่มีข้อความ";
    case "MUTED_UNTIL": return "แชทของคุณถูกจำกัดอยู่";
    case "CHANNEL_DISABLED": return "ช่องนี้ยังไม่เปิดให้ใช้";
    case "CHANNEL_READONLY": return "ช่องนี้อ่านอย่างเดียว";
    case "NOT_IN_MAP": return "ยังไม่ได้เข้าแมพ ส่งแชทแมพไม่ได้";
    case "PLAYER_OFFLINE": return "ผู้เล่นนี้ไม่ได้ออนไลน์";
    case "WHISPER_REFUSED": return "ผู้เล่นนี้ไม่รับกระซิบ";
    case "BAD_ITEM": return "ไอเทมที่แนบไม่ถูกต้อง";
    case "BLOCK_LIMIT": return "รายชื่อปิดเสียงเต็มแล้ว";
    case "REPORT_LIMIT": return "รายงานได้ไม่เกิน 5 ครั้งต่อชั่วโมง";
    case "REPORT_DUPLICATE": return "เพิ่งรายงานผู้เล่นนี้ไป รอสักครู่";
    case "NOT_FOUND": return "ไม่พบผู้เล่น/ข้อความนี้";
    case "UNAUTHENTICATED": return "ยังไม่ได้เชื่อมต่อแชท";
    default: return "ส่งข้อความไม่สำเร็จ";
  }
}

export function bindChat(deps: ChatDeps) {
  const prefs = loadPrefs();
  applyChatTheme(prefs.palette);
  const style = document.createElement("style"); style.textContent = CHAT_CSS; document.head.appendChild(style);

  const partyOn = partyEnabled(location.search);   // ?party=1 เท่านั้น (ค่าเริ่มต้นปิด)
  /** ช่องนี้ส่งได้ในหน้านี้ไหม — ช่องปาตี้ฝั่ง server เปิดอยู่แล้ว (PARTY_ENABLED) แต่ UI เปิดเมื่อ ?party=1 · ไม่แตะ CHANNEL_ENABLED.party */
  const chOn = (c: ChatChannelKey) => CHANNEL_ENABLED[c] || (c === "party" && partyOn) || (c === "guild" && guildFlag(location.search));   // ช่องกิลด์เปิดตามธงกิลด์ (ค่าเริ่มต้นเปิด · ?guild=0 ปิด) — เดิมไม่มีทางเปิด ช่องพิมพ์จึงถูกล็อก
  let partyUi: PartyUi | null = null;
  const friendsOn = friendsEnabled(location.search);   // ?friends=1 เท่านั้น (ค่าเริ่มต้นปิด · ต้องเปิดคู่กับ FRIENDS_ENABLED ฝั่ง server)
  let friendsUi: FriendsUi | null = null;
  const guildOn = guildFlag(location.search);   // ?guild=1 เท่านั้น (ต้องเปิดคู่กับ GUILD_ENABLED ฝั่ง server)
  let guildUi: GuildWindowApi | null = null;
  let rankKeyOff: () => void = () => {};
  let rankUi: import("./rankWindow").RankWindowApi | null = null, rankMod: Promise<void> | null = null;   // หน้าอันดับ (โหลดโมดูลตอนเปิดครั้งแรก · ?rank=0 ปิด)
  const pendingGuildMsgs: ChatServerMsg[] = [];
  let lastGuildId: string | null | undefined;   // กิลด์ล่าสุดจาก guild_state (undefined = ยังไม่เคยได้)
  let friendsBadgeCb: ((text: string | null) => void) | null = null;
  const pendingFriendMsgs: ChatServerMsg[] = [];   // ข้อความเพื่อนที่มาก่อนโมดูลโหลดเสร็จ (เติมให้ทีหลัง)
  const S = {
    party: null as import("../../../shared/protocol").PartyView | null, myMap: null as string | null, self: null as { hp: number; maxHp: number; level: number } | null,
    mode: "c" as Mode, tab: "all" as ChatTabKey, sendCh: "world" as ChatChannelKey, whisperTo: null as string | null,
    msgs: [] as Msg[], chCount: {} as Record<string, number>, unread: 0, tabUnread: {} as Record<string, number>, lastSend: {} as Partial<Record<ChatChannelKey, number>>,
    level: 1, inv: [] as InvItem[], items: [] as { id: string; name: string }[], qp: false,
    muteUntil: 0, muteReason: "", warn: null as { msg: string; until: number } | null,
    blocks: [] as { account: string; name: string }[], whisperFrom: "all" as WhisperFrom, connected: false, replyTo: null as string | null,
  };

  const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = "", text?: string) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };

  // ------------------------------------------------------------ โครง DOM
  const root = el("section", "mc"); root.id = "chat"; root.setAttribute("role", "group"); root.setAttribute("aria-label", "แชท");
  const chead = el("div", "chead"); const ctabs = el("div", "ctabs"); ctabs.setAttribute("role", "tablist"); ctabs.setAttribute("aria-label", "ช่องแชท");
  const btnExp = el("button", "cbtn"); btnExp.type = "button"; btnExp.setAttribute("aria-label", "ขยายแชท");
  btnExp.innerHTML = '<svg viewBox="0 0 16 16"><path d="M9.5 2H14v4.5M6.5 14H2V9.5M14 2L9 7M2 14l5-5" stroke="#ffe9a8" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const btnFold = el("button", "cbtn"); btnFold.type = "button"; btnFold.setAttribute("aria-label", "พับแชท");
  btnFold.innerHTML = '<svg viewBox="0 0 16 16"><path d="M3 6l5 5 5-5" stroke="#ffe9a8" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  chead.append(ctabs, btnExp, btnFold);

  const top = el("div", "top"); const crumb = el("div", "crumb"); const crumbB = el("b");
  crumb.append("แชท", Object.assign(el("i"), { textContent: "›" }), crumbB);
  const mkIb = (label: string, text?: string, svgHtml?: string) => { const b = el("button", text ? "ib dk" : "ib"); b.type = "button"; b.setAttribute("aria-label", label); if (text) b.textContent = text; if (svgHtml) b.innerHTML = svgHtml; return b; };
  const fsm = mkIb("ลดขนาดตัวอักษร", "A−"), fsp = mkIb("เพิ่มขนาดตัวอักษร", "A+");
  const gear = mkIb("ตั้งค่าแชท", undefined, '<svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="2.4" fill="none" stroke="#ffe9a8" stroke-width="1.8"/><path d="M8 1.5v2M8 12.5v2M1.5 8h2M12.5 8h2M3.4 3.4l1.4 1.4M11.2 11.2l1.4 1.4M3.4 12.6l1.4-1.4M11.2 4.8l1.4-1.4" stroke="#ffe9a8" stroke-width="1.8" stroke-linecap="round"/></svg>');
  const cls = mkIb("ปิดแชท (กลับโหมดย่อ)", undefined, '<svg viewBox="0 0 16 16"><path d="M3 3l10 10M13 3L3 13" stroke="#ffe9a8" stroke-width="2.6" stroke-linecap="round"/></svg>');
  top.append(crumb, fsm, fsp, gear, cls);

  const mid = el("div", "mid"); const rail = el("nav", "rail"); rail.setAttribute("role", "tablist"); rail.setAttribute("aria-orientation", "vertical"); rail.setAttribute("aria-label", "ช่องแชท");
  const main = el("div", "main"); const list = el("div", "list"); list.setAttribute("aria-live", "polite");
  const newChip = el("button", "newchip", "ข้อความใหม่ ▼"); newChip.type = "button"; newChip.hidden = true; list.appendChild(newChip);
  const hint = el("div", "hint"), ban = el("div", "ban"); ban.hidden = true;
  const qpEl = el("div", "qp"); qpEl.hidden = true;
  QUICK.forEach((t) => { const b = el("button", "", t); b.type = "button"; b.onclick = () => sendText(t, false); qpEl.appendChild(b); });
  const bar = el("div", "cbar");
  const chip = el("button", "chip"); chip.type = "button"; chip.setAttribute("aria-label", "เลือกช่องที่ส่ง");
  const inw = el("div", "inw"); const inp = el("input", "inp"); inp.id = "chat-input"; inp.type = "text"; inp.maxLength = isGmName(deps.myName) ? 1500 : 90; inp.autocomplete = "off"; inp.enterKeyHint = "send"; inp.spellcheck = false; inp.setAttribute("aria-label", "พิมพ์ข้อความแชท");
  const cnt = el("span", "cnt"); inw.append(inp, cnt);
  const itb = el("button", "tb"); itb.type = "button"; itb.setAttribute("aria-label", "แทรกไอเทม"); itb.innerHTML = iconHtml("bag");
  const qpb = el("button", "tb"); qpb.type = "button"; qpb.setAttribute("aria-label", "ข้อความด่วน"); qpb.setAttribute("aria-pressed", "false");
  qpb.innerHTML = '<svg viewBox="0 0 24 24"><path d="M13 2L4 14h6l-1 8 9-12h-6z" fill="#ffe08a" stroke="#2a1206" stroke-width="1.2" stroke-linejoin="round"/></svg>';
  const sendBtn = el("button", "send"); sendBtn.type = "submit"; sendBtn.setAttribute("aria-label", "ส่ง"); const sendT = el("span", "", "ส่ง"); sendBtn.appendChild(sendT);
  bar.append(chip, inw, itb, qpb, sendBtn);
  main.append(list, hint, ban, qpEl, bar); mid.append(rail, main); root.append(chead, top, mid);

  const coin = el("button"); coin.id = "chat-coin"; coin.type = "button"; coin.hidden = true; coin.setAttribute("aria-label", "เปิดแชท");
  coin.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-8l-5 4v-4H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z" fill="#ffe9a8" stroke="#2a1206" stroke-width="1.4" stroke-linejoin="round"/><circle cx="8" cy="10.5" r="1.4" fill="#6e1820"/><circle cx="12" cy="10.5" r="1.4" fill="#6e1820"/><circle cx="16" cy="10.5" r="1.4" fill="#6e1820"/></svg>';
  const coinBd = el("span", "bd"); coin.appendChild(coinBd);
  const feedEl = el("div"); feedEl.id = "chat-feed"; feedEl.setAttribute("aria-live", "off");
  const bubs = el("div"); bubs.id = "chat-bubs";
  const pop = el("div", "chat-pop"); pop.hidden = true;
  const modal = el("div", "chat-modal"); modal.hidden = true;
  const toastEl = el("div", "chat-toast"); toastEl.setAttribute("role", "status");
  document.body.append(root, coin, feedEl, bubs, pop, modal, toastEl);

  // แถบประกาศตีบวก (+8 ขึ้นไป): มีปุ่มปิด · หายเองใน 12 วิ · +10 สีรุ้ง
  const annEl = el("div", "chat-ann"); annEl.setAttribute("role", "status"); annEl.hidden = true;
  const annTx = el("span", "chat-ann-tx"); const annX = el("button", "chat-ann-x", "✕"); annX.type = "button"; annX.setAttribute("aria-label", "ปิดประกาศ"); const annOff = el("button", "chat-ann-off", "ปิดแจ้งเตือน"); annOff.type = "button"; annOff.setAttribute("aria-label", "ปิดการแจ้งเตือนตีบวกอัตโนมัติ"); annOff.title = "ไม่แสดงประกาศตีบวกอีก (เปิดกลับได้ในตั้งค่าแชท)";
  annOff.addEventListener("click", () => { prefs.ann = false; try { localStorage.setItem(PREF_KEY, JSON.stringify(prefs)); } catch { /* ignore */ } annEl.hidden = true; clearTimeout(annT); toast("ปิดแจ้งเตือนตีบวกแล้ว (เปิดใหม่ได้ในตั้งค่าแชท)"); });
  annEl.append(annTx, annOff, annX);
  document.body.append(annEl);
  let annT = 0;
  const isPhone = () => matchMedia("(max-width: 760px), (pointer: coarse)").matches;
  annX.addEventListener("click", () => { annEl.hidden = true; clearTimeout(annT); });
  const showAnnounce = (text: string, lv: number, release = false) => {
    annTx.textContent = text; annEl.className = `chat-ann${lv >= 10 ? " rainbow" : ""}`; annEl.hidden = false;
    annOff.hidden = release;   // ประกาศอัปเดตไม่มีปุ่ม "ปิดแจ้งเตือนตีบวก"
    clearTimeout(annT); annT = window.setTimeout(() => { annEl.hidden = true; }, release ? 18000 : 12000);
  };
  const isTouch = matchMedia("(hover: none)").matches;
  const toast = (() => { let t = 0; return (m: string, gold = false) => { toastEl.textContent = m; toastEl.classList.toggle("gold", gold); toastEl.classList.add("show"); clearTimeout(t); t = window.setTimeout(() => toastEl.classList.remove("show"), 1800); }; })();

  // ------------------------------------------------------------ ตัวช่วยแสดงผล
  const hhmm = (at: number) => { const d = new Date(at); return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`; };
  const shownText = (t: string) => (prefs.filter && t.includes("***") ? "(ข้อความถูกกรอง)" : t);   // กรองฝั่งแสดงผลเสริมเท่านั้น (server กรอง/ตัดสินแล้ว)
  // แท็บ "รวม" = คนคุยกันเท่านั้น: ไม่รวมข้อความระบบ/ได้รับ (ขายอัตโนมัติ ฯลฯ ดันแชทหาย · ผู้เล่นขอ 2026-11-06) · ดูได้ในแท็บ ระบบ / ได้รับ
  const inTab = (m: Msg) => (S.tab === "all" ? m.ch !== "exp" && m.ch !== "sys" && prefs.mini.includes(m.ch) : m.ch === S.tab);
  const isMention = (m: Msg) => !m.me && m.mentions.includes(deps.myId);
  const locked = (c: ChatChannelKey) => CHANNEL_RULES[c].minLevel > S.level;
  const readonlyTab = () => S.tab === "sys" || S.tab === "exp";
  const tag = (ch: ChatChannelKey) => { const s = el("span", "tg", CHANNEL_STYLE[ch].name); s.style.setProperty("--c", `var(--chat-c-${ch})`); return s; };

  let tickerMod: Promise<typeof import("./marketTicker")> | null = null;
  function chipIcon(id: string): HTMLImageElement | null {
    const d = ITEMS[id]; if (!d?.eqIcon && !d?.icon) return null;
    const im = document.createElement("img"); im.alt = ""; im.draggable = false; im.className = "ilk-ic";
    if (d.eqIcon) { const f = eqIconFiles(d.eqIcon); im.src = f.src; } else im.src = `/sprites/items/${d.icon}-32.png`;
    im.onerror = () => im.remove();
    return im;
  }
  function bodyNode(m: Msg): DocumentFragment {
    const f = document.createDocumentFragment();
    const text = shownText(m.text);
    text.split(/(\[#[1-9]\])/).forEach((part) => {
      const mm = /^\[#([1-9])\]$/.exec(part); const it = mm ? m.items[Number(mm[1]) - 1] : undefined;
      if (it) { const b = el("button", "ilk", it.name); b.type = "button"; b.dataset.item = it.id; b.dataset.mid = m.id ?? ""; const ic = chipIcon(it.id); if (ic) b.prepend(ic); const qc = it.q ? QUALITY_GLOW[it.q] : null; if (qc) { b.style.setProperty("--q", qc); b.classList.add("q" + it.q); } f.appendChild(b); }   // ลิงก์ไอเทม: กรอบ+ไอคอน สีตามคุณภาพ (ผู้ใช้สั่ง 2026-10-30)   // ไอเทมคุณภาพ ดี=ฟ้า ดีเยี่ยม=ม่วง ยอด=ทอง: ชื่อในแชทเป็นสีนั้น
      else if (part) f.appendChild(document.createTextNode(part));
    });
    return f;
  }
  function msgNode(m: Msg): HTMLElement {
    const d = el("div", `m${m.me ? " me" : ""}${m.ch === "sys" ? " sys" : ""}${m.ann ? " ann" : ""}${m.lv && m.lv >= 10 ? " rainbow" : m.lv && m.lv >= 7 ? " gold" : ""}${m.ch === "exp" ? " exp" : ""}${isMention(m) ? " mention" : ""}`);
    d.appendChild(tag(m.ch));
    if (m.from) {
      const whisperDir = m.ch === "whisper" ? (m.me ? "ถึง " : "จาก ") : "";
      const other = m.ch === "whisper" && m.me ? m.to : m.from;
      const b = el("button", "nm", whisperDir + (other?.name ?? "")); b.type = "button"; b.style.setProperty("--c", m.me ? "var(--chat-accent-lite)" : `var(--chat-c-${m.ch})`);
      b.dataset.name = other?.name ?? ""; b.dataset.mid = m.id ?? ""; b.dataset.mine = m.me && m.ch !== "whisper" ? "1" : "";
      if (m.from?.vip && !(m.ch === "whisper" && m.me)) d.appendChild(el("span", "vip-tag", "VIP"));
      if (isGmName(other?.name)) d.appendChild(el("span", "gm-tag", "GM"));   // ยศ GM กรอบแดงหน้าชื่อทีมงาน (ชื่อ GM อยู่ shared/gm.ts)
      d.append(b, el("span", "sep", ":"));
    }
    const t = el("span"); t.appendChild(bodyNode(m)); d.appendChild(t);
    d.appendChild(el("time", "", hhmm(m.at)));
    return d;
  }
  const atBottom = () => list.scrollHeight - list.scrollTop - list.clientHeight < 40;
  function renderList() {
    list.querySelectorAll(".m").forEach((n) => n.remove());
    S.msgs.filter(inTab).slice(-120).forEach((m) => list.insertBefore(msgNode(m), newChip));
    list.scrollTop = list.scrollHeight; newChip.hidden = true;
  }
  function renderTabs() {
    const st = rail.scrollTop; rail.innerHTML = "";
    TAB_ORDER.forEach((k) => {
      const b = el("button", "ri"); b.type = "button"; b.setAttribute("role", "tab"); b.setAttribute("aria-selected", String(S.tab === k));
      b.innerHTML = `<span class="ic">${iconHtml(k)}</span><span></span><i></i>`; (b.children[1] as HTMLElement).textContent = CHANNEL_STYLE[k].name;
      (b.children[2] as HTMLElement).textContent = S.tabUnread[k] ? String(Math.min(99, S.tabUnread[k])) : ""; b.onclick = () => setTab(k); rail.appendChild(b);
    });
    rail.scrollTop = st;
    const cs = ctabs.scrollLeft; ctabs.innerHTML = "";
    TAB_ORDER.forEach((k) => {
      const b = el("button", "ct"); b.type = "button"; b.setAttribute("role", "tab"); b.setAttribute("aria-selected", String(S.tab === k)); b.append(CHANNEL_STYLE[k].tab, el("i", "", S.tabUnread[k] ? String(Math.min(99, S.tabUnread[k])) : ""));
      b.onclick = () => setTab(k); ctabs.appendChild(b);
    });
    ctabs.scrollLeft = cs;
    const a = ctabs.querySelector<HTMLElement>('[aria-selected="true"]');
    if (a) { const l = a.offsetLeft, w = a.offsetWidth; if (l < ctabs.scrollLeft) ctabs.scrollLeft = Math.max(0, l - 6); else if (l + w > ctabs.scrollLeft + ctabs.clientWidth) ctabs.scrollLeft = l + w - ctabs.clientWidth + 6; }
    crumbB.textContent = CHANNEL_STYLE[S.tab].name;
  }
  function setTab(k: ChatTabKey) {
    S.tab = k; S.tabUnread[k] = 0;
    if ((SEND_ORDER as string[]).includes(k)) S.sendCh = k as ChatChannelKey;
    renderTabs(); renderList(); renderBar();
  }

  // ------------------------------------------------------------ แถบพิมพ์ / คูลดาวน์ / ข้อผิดพลาด
  const cdMs = (c: ChatChannelKey) => CHANNEL_RULES[c].cooldownMs;
  const remainMs = (c: ChatChannelKey) => Math.max(0, cdMs(c) - (Date.now() - (S.lastSend[c] ?? 0)));
  const muted = () => S.muteUntil > Date.now();
  const placeholder = () => {
    const c = S.sendCh;
    if (muted()) return "ถูกจำกัดการพิมพ์";
    if (readonlyTab()) return S.tab === "sys" ? "ช่องระบบ อ่านอย่างเดียว" : "ช่องได้รับ อ่านอย่างเดียว";
    if (locked(c)) return `ปลดล็อกที่ Lv.${CHANNEL_RULES[c].minLevel}`;
    if (!chOn(c)) return "ช่องนี้ยังไม่เปิด";
    if (c === "whisper") return S.whisperTo ? `กระซิบถึง ${S.whisperTo}` : "แตะชื่อผู้เล่นในแชทเพื่อกระซิบ";
    return isTouch ? "แตะเพื่อพิมพ์..." : "กด Enter เพื่อพิมพ์...";
  };
  function renderBar() {
    const c = S.sendCh; chip.textContent = CHANNEL_STYLE[c].name; chip.style.setProperty("--c", `var(--chat-c-${c})`);
    inp.disabled = readonlyTab() || muted() || locked(c) || !chOn(c) || (c === "whisper" && !S.whisperTo);
    inp.placeholder = placeholder(); qpEl.hidden = !S.qp; qpb.setAttribute("aria-pressed", String(S.qp));
    updateSend();
  }
  const wireLen = () => convertTokens(inp.value).text.length;   // ความยาวที่ server จะนับ (โทเค็นไอเทมเหลือ [#n])
  function updateSend() {
    const c = S.sendCh, r = remainMs(c); const empty = !inp.value.trim() || inp.disabled;
    sendBtn.style.setProperty("--p", r > 0 ? `${100 - (r / cdMs(c)) * 100}%` : "100%");
    sendT.textContent = r > 0 ? String(Math.ceil(r / 1000)) : "ส่ง"; sendBtn.disabled = r > 0 || empty;
    let h = "";
    if (S.warn && S.warn.until > Date.now()) h = S.warn.msg;
    else if (locked(c)) h = explainError("LEVEL_LOCKED", { need: CHANNEL_RULES[c].minLevel }, S.level, c);
    else if (r > 0 && cdMs(c) >= 3000) h = `ส่งแชท${CHANNEL_STYLE[c].name}ได้อีกครั้งใน ${Math.ceil(r / 1000)} วินาที`;
    hint.textContent = h;
    const n = wireLen(); cnt.textContent = n > 40 ? `${n}/${MAX_TEXT_LEN}` : ""; cnt.classList.toggle("max", n >= MAX_TEXT_LEN);
  }
  const warn = (msg: string) => { S.warn = { msg, until: Date.now() + 3500 }; updateSend(); };
  let banShown = false;
  function tickBan() {
    const on = muted();
    if (on) {
      const left = Math.ceil((S.muteUntil - Date.now()) / 1000), d = new Date(S.muteUntil);
      ban.hidden = false;
      ban.textContent = `แชทของคุณถูกจำกัดถึง ${hhmm(S.muteUntil)} (อีก ${Math.floor(left / 60)} นาที ${String(left % 60).padStart(2, "0")} วินาที) เหตุผล: ${S.muteReason}${d ? "" : ""}`;
    } else ban.hidden = true;
    if (on !== banShown) { banShown = on; renderBar(); }
    if (S.mode !== "x") updateSend();
  }
  const banTimer = window.setInterval(tickBan, 300);

  // ------------------------------------------------------------ ส่ง
  /** [ชื่อไอเทม] ที่แทรกจากกระเป๋า → [#n] + รายการรหัส (server ตรวจว่าเป็นของเราจริง) */
  function convertTokens(v: string): { text: string; items: string[] } {
    let text = v, n = 0; const items: string[] = [];
    for (const it of S.items) {
      const tok = `[${it.name}]`, i = text.indexOf(tok);
      if (i < 0 || n >= MAX_ITEM_TOKENS) continue;
      n++; items.push(it.id); text = text.slice(0, i) + `[#${n}]` + text.slice(i + tok.length);
    }
    return { text, items };
  }
  let ws: WebSocket | null = null;
  // คำสั่งปาร์ตี้ที่ server ต้องตอบกลับเสมอ (party_state/party_error): ถ้าเงียบเกิน 3 วิ = socket ตายเงียบ/ห้องแชทรีเซ็ต → ต่อแชทใหม่เองให้ซิงก์สถานะ (ผู้ใช้แจ้ง "กดออกปาร์ตี้ไม่เกิดอะไร")
  const ACK_OPS = new Set(["party_leave", "party_kick", "party_leader", "party_accept"]);
  let ackAt = 0, ackTimer = 0;
  const wsSend = (m: ChatClientMsg) => {
    if (ws?.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(m));
      if (ACK_OPS.has(m.t)) {
        const sent = ackAt = Date.now(); clearTimeout(ackTimer);
        ackTimer = window.setTimeout(() => { if (ackAt === sent) { toast("เซิร์ฟเวอร์แชทไม่ตอบ กำลังเชื่อมต่อใหม่…"); try { ws?.close(); } catch { /* ข้าม */ } } }, 3000);
      }
      return true;
    }
    return false;
  };
  function sendText(raw: string, fromInput: boolean) {
    const c = S.sendCh; const v = raw.trim();
    if (!v || inp.disabled && fromInput) return false;
    if (muted() || locked(c) || readonlyTab() || !chOn(c) || (c === "whisper" && !S.whisperTo)) return false;
    if (remainMs(c) > 0) { warn(`ส่งเร็วเกินไป รออีก ${Math.ceil(remainMs(c) / 1000)} วินาที`); return false; }
    const conv = fromInput ? convertTokens(v) : { text: v, items: [] as string[] };
    if (!wsSend({ t: "chat", ch: c, text: conv.text, to: c === "whisper" ? S.whisperTo ?? undefined : undefined, items: conv.items.length ? conv.items : undefined })) { warn("แชทยังไม่เชื่อมต่อ"); return false; }
    (window as unknown as { __sound?: { play(n: string): void } }).__sound?.play("chat_send");   // เสียงส่งข้อความ (ไม่มีระบบเสียง = ข้าม)
    S.lastSend[c] = Date.now();   // server เริ่มนับคูลดาวน์พร้อมกัน (ถ้า server ปฏิเสธก่อนถึงด่านนี้ จะรีเซ็ตตามรหัสข้อผิดพลาด)
    if (fromInput) { inp.value = ""; S.items = []; }
    updateSend(); return true;
  }

  // ------------------------------------------------------------ รับข้อความ
  let idleT = 0;
  const wake = () => { root.classList.remove("idle"); clearTimeout(idleT); idleT = window.setTimeout(() => { if (S.mode === "c" && document.activeElement !== inp) root.classList.add("idle"); }, SIZES.idleMs); };
  const flash = (e: HTMLElement) => { e.classList.remove("chat-flash"); void e.offsetWidth; e.classList.add("chat-flash"); };
  /** แชทพับอยู่: ปุ่มแชทขึ้นจำนวนข้อความใหม่ (9+ เมื่อเกิน 9) · เปิดแชทแล้วล้าง (setMode) */
  function bumpUnread(flashCoin: boolean) { S.unread++; coinBd.textContent = S.unread > 9 ? "9+" : String(S.unread); if (flashCoin) flash(coin); }
  function push(m: Msg, quiet = false) {
    S.msgs.push(m);
    // เก็บแยกโควตาต่อช่อง (ผู้ใช้แจ้ง 2026-10-22: เดิมรวมทุกช่อง 220 ข้อความ · รายการ EXP/ของตอนเปิดบอทดันแชทคุยกันหลุดหมด สลับแท็บแล้วข้อความเก่าหาย)
    const cap = m.ch === "exp" || m.ch === "sys" ? 80 : 200;
    if ((S.chCount[m.ch] = (S.chCount[m.ch] ?? 0) + 1) > cap + 40) {
      let drop = S.chCount[m.ch] - cap; S.chCount[m.ch] = cap;
      S.msgs = S.msgs.filter((x) => x.ch !== m.ch || drop-- <= 0);
    }
    if (quiet) return;
    window.dispatchEvent(new CustomEvent("chatmsg", { detail: m }));   // แจ้งผู้ฟังภายนอก (HUD มือถือกะทัดรัด: แชทโปร่ง 4 บรรทัดตอนพับ) · ไม่เปลี่ยนพฤติกรรมแชท
    const mention = isMention(m);
    if (S.mode !== "x") {
      if (inTab(m)) { const was = atBottom(); list.insertBefore(msgNode(m), newChip); if (was) list.scrollTop = list.scrollHeight; else newChip.hidden = false; wake(); }
      else if (!m.me) { S.tabUnread[m.ch] = (S.tabUnread[m.ch] ?? 0) + 1; if (S.tab !== "all" && m.ch !== "exp" && m.ch !== "sys" && prefs.mini.includes(m.ch)) S.tabUnread.all = (S.tabUnread.all ?? 0) + 1; renderTabs(); }
      if (mention) flash(S.mode === "c" ? root : coin);
    } else if (shouldBadge({ folded: true, mine: m.me, ch: m.ch, mini: prefs.mini, mention })) {
      bumpUnread(mention);
    }
    if (m.ch === "map") bubble(m.from?.name ?? "", m.text);
  }
  const fromLine = (l: ChatLine): Msg => ({ id: l.id, ch: l.ch as ChatChannelKey, from: l.from, to: l.to, text: l.text, items: l.items, mentions: l.mentions, at: l.at, me: l.from.id === deps.myId });
  const sys = (text: string) => push({ ch: "sys", text, items: [], mentions: [], at: Date.now(), me: false });

  // ------------------------------------------------------------ รายการ "ได้รับ" (ใช้เหตุการณ์เดิมของเกม ไม่สร้างระบบแจกรางวัลใหม่)
  function feed(kind: "coin" | "star" | "item" | "warn", text: string, log?: string) {
    push({ ch: "exp", text: log ?? text, items: [], mentions: [], at: Date.now(), me: false });
    if (!prefs.feed || COARSE) return;   // จอสัมผัส: ไม่ขึ้นแถบลอย (บรรทัดข้างบนส่งเข้าแชทแล้ว)
    const row = el("div", `fi${kind === "warn" ? " warn" : ""}`); row.innerHTML = feedIconHtml(kind); row.appendChild(el("span", "", text));
    feedEl.appendChild(row);
    while (feedEl.children.length > SIZES.feedRows) feedEl.firstElementChild?.remove();
    window.setTimeout(() => { row.classList.add("out"); window.setTimeout(() => row.remove(), 550); }, SIZES.feedMs);
  }

  // ------------------------------------------------------------ ฟองคำพูดเหนือหัว (ช่องแมพ ตามตำแหน่งตัวละครในโลก)
  const bubEls = new Map<string, { e: HTMLElement; t: number }>();
  let raf = 0;
  function trackBubbles() {
    for (const [name, b] of bubEls) { const a = deps.anchorOf(name); if (a) { b.e.style.left = `${a.x}px`; b.e.style.top = `${a.y}px`; b.e.style.visibility = ""; } else b.e.style.visibility = "hidden"; }
    raf = bubEls.size ? requestAnimationFrame(trackBubbles) : 0;
  }
  function bubble(name: string, text: string) {
    if (!prefs.bubbles || !name) return;
    const old = bubEls.get(name); if (old) { clearTimeout(old.t); old.e.remove(); }
    const e = el("div", "chat-bub", shownText(text).replace(/\[#[1-9]\]/g, "[ไอเทม]").slice(0, SIZES.bubbleMax)); bubs.appendChild(e);
    const t = window.setTimeout(() => { e.classList.add("out"); window.setTimeout(() => { e.remove(); if (bubEls.get(name)?.e === e) bubEls.delete(name); }, 450); }, SIZES.bubbleMs);
    const x = el("button", "bub-x", "×"); x.type = "button"; x.setAttribute("aria-label", "ปิดฟองคำพูด");   // ปุ่มปิดฟอง (ผู้ใช้ขอ): ปิดทันที
    x.addEventListener("pointerdown", (ev) => { ev.preventDefault(); ev.stopPropagation(); clearTimeout(t); e.remove(); if (bubEls.get(name)?.e === e) bubEls.delete(name); });
    e.appendChild(x);
    bubEls.set(name, { e, t }); if (!raf) raf = requestAnimationFrame(trackBubbles);
  }

  // ------------------------------------------------------------ เมนู / ป๊อปอัพ
  const hidePop = () => { pop.hidden = true; };
  const gearTip = makeGearTip(() => S.level);
  function place(e: HTMLElement, x: number, y: number) {
    e.hidden = false; const r = e.getBoundingClientRect();
    e.style.left = `${Math.max(6, Math.min(x, innerWidth - r.width - 6))}px`; e.style.top = `${Math.max(6, Math.min(y, innerHeight - r.height - 6))}px`;
  }
  const openMenu = (title: string, items: { label: string; fn: () => void; warn?: boolean; disabled?: boolean; html?: string }[], x: number, y: number) => {
    pop.className = "chat-pop"; pop.innerHTML = ""; pop.appendChild(el("h3", "", title));
    items.forEach((i) => { const b = el("button", `mi${i.warn ? " warn" : ""}`); b.type = "button"; b.disabled = !!i.disabled; if (i.html) b.innerHTML = i.html; else b.textContent = i.label; b.onclick = () => { hidePop(); i.fn(); }; pop.appendChild(b); });
    place(pop, x, y);
  };
  /** เมนูผู้เล่นที่แตะในฉากเกม (แบบในภาพ Party.png · วาดโดยโมดูลปาตี้) — "รายงาน" มีเมื่อเห็นข้อความของผู้เล่นนี้ในแชท (server รับรายงานด้วยรหัสข้อความเท่านั้น) */
  /** หน้าโปรไฟล์ผู้เล่น (โหลดโมดูลตอนเปิดครั้งแรก) · เปิดด้วยเหตุการณ์ open-profile {name} */
  let profileUi: import("./profileWindow").ProfileWindowApi | null = null, profileMod: Promise<void> | null = null;
  const openProfile = (name: string) => {
    const go = () => profileUi?.open(name);
    if (profileUi) return go();
    (profileMod ??= import("./profileWindow").then((mod) => { profileUi = mod.createProfileWindow({ send: wsSend, toast, myName: deps.myName, whisper: (n) => { S.whisperTo = n; S.sendCh = "whisper"; setTab("whisper"); if (S.mode === "x") setMode("c"); if (!inp.disabled) inp.focus(); } }); })).then(go).catch(() => { profileMod = null; });
  };
  document.addEventListener("open-profile", ((ev: CustomEvent<{ name?: string }>) => { if (ev.detail?.name) openProfile(ev.detail.name); }) as EventListener);
  const profileMenu = (name: string): { label: string; fn: () => void }[] => [{ label: "ดูโปรไฟล์", fn: () => openProfile(name) }];
  /** รายการ "เทรด" ในเมนูชื่อผู้เล่น (โผล่เมื่อ server เปิดระบบเทรด = ได้ trade_daily แล้ว) */
  document.addEventListener("rd-send", (e) => { const m = (e as CustomEvent<ChatClientMsg>).detail; if (m && typeof m.t === "string" && m.t.startsWith("rd_")) wsSend(m); });
  let gsOwnerWant = false;   // ป้ายเจ้าเมืองในนครสุวรรณ (siege/citySign.ts) ขอชื่อกิลด์ · แชทยังไม่ต่อ = ขอตอนต่อติด (ไม่เด้งข้อความเตือน)
  document.addEventListener("gs-need-owner", () => { if (!wsSend({ t: "gs_owner_get" })) gsOwnerWant = true; });
  document.addEventListener("gs-send", (e) => { const m = (e as CustomEvent<ChatClientMsg>).detail; if (m && typeof m.t === "string" && m.t.startsWith("gs_") && !wsSend(m)) toast("แชทยังไม่เชื่อมต่อ ลองใหม่อีกครั้ง"); });   // หน้าศึกชิงเมือง → ChatHub   // หน้าต่างดวล → ChatHub
  /** รายการ "ท้าดวล" ในเมนูชื่อผู้เล่น (ดวล 1v1 · ส่งคำท้าผ่านหน้าต่างดวล) */
  const duelMenu = (name: string): { label: string; fn: () => void }[] => [{ label: "ท้าดวล", fn: () => document.dispatchEvent(new CustomEvent("rd-challenge", { detail: { name } })) }];
  const tradeMenu = (name: string): { label: string; fn: () => void }[] => document.documentElement.dataset.trade === "1" ? [{ label: "เทรด", fn: () => document.dispatchEvent(new CustomEvent("open-trade", { detail: { name } })) }] : [];
  function playerMenu(name: string, x: number, y: number) {
    if (name === deps.myName) return;
    if (!partyUi) { friendsUi?.openPlayerMenu({ name, x, y }); return; }   // ไม่ได้เปิด ?party=1 แต่เปิด ?friends=1: เมนูเล็กของเพื่อน
    const last = [...S.msgs].reverse().find((m) => m.from?.name === name && !m.me && m.id);
    const inv = partyUi.inviteMenuItem(name, false);
    partyUi.openPlayerMenu({
      name, x, y,
      whisper: () => { S.whisperTo = name; S.sendCh = "whisper"; setTab("whisper"); if (S.mode === "x") setMode("c"); if (!inp.disabled) inp.focus(); },
      invite: () => inv?.fn(),
      block: () => { wsSend({ t: "chat_block", name }); toast(`ปิดเสียง ${name} แล้ว`); },
      report: last ? () => openReport(name, last.id!) : null,
      extra: [...profileMenu(name), ...(tradeMenu(name)), ...duelMenu(name), ...(friendsUi?.menuEntries(name) ?? [])],
    });
  }
  /** รายการ "ชวนเข้าปาตี้" ในเมนูชื่อ (มีเมื่อเปิด ?party=1 และโมดูลโหลดแล้ว · สมาชิกที่ไม่ใช่หัวหน้า = ปิดใช้งานพร้อมเหตุผล) */
  const partyInvite = (name: string) => partyUi?.inviteMenuItem(name, name === deps.myName) ?? null;
  function nameMenu(name: string, mid: string, x: number, y: number) {
    openMenu(name, [
      { label: "กระซิบ", fn: () => { S.whisperTo = name; S.sendCh = "whisper"; setTab("whisper"); if (!inp.disabled) inp.focus(); } },
      { label: `แท็ก @${name}`, fn: () => { if (!inp.disabled) { inp.value += `${inp.value && !/\s$/.test(inp.value) ? " " : ""}@${name} `; inp.dispatchEvent(new Event("input")); inp.focus(); } } },
      ...(partyInvite(name) ? [partyInvite(name)!] : []),
      ...profileMenu(name),
      ...tradeMenu(name),
      ...duelMenu(name),
      ...(friendsUi ? friendsUi.menuEntries(name) : []),   // เพิ่มเพื่อน (เฉพาะ ?friends=1 · โมดูลโหลดแล้ว)
      { label: "ปิดเสียง", fn: () => { wsSend({ t: "chat_block", name }); toast(`ปิดเสียง ${name} แล้ว`); } },
      { label: "รายงาน", warn: true, fn: () => openReport(name, mid) },
    ], x, y);
  }
  function itemCard(id: string, mid: string, x: number, y: number) {
    pop.style.pointerEvents = "";
    const snap = S.msgs.find((m) => m.id === mid)?.items.find((i) => i.id === id) ?? S.msgs.flatMap((m) => m.items).find((i) => i.id === id);
    const def = ITEMS[id]; if (!snap) return;
    gearTip.hide();
    if (def?.kind === "equip" && gearTip.show(id, snap.ref ?? null, x, y)) { hidePop(); return; }   // อุปกรณ์: การ์ดเต็มแบบเดียวกับในกระเป๋า (คุณภาพ/ตีบวก/ธาตุ/โบนัส/ค่าพลัง)
    pop.className = "chat-pop icard wide"; pop.innerHTML = "";
    if (def?.eqIcon || def?.icon) {   // รูปของชิ้นนั้น (ชุดอุปกรณ์ใหม่ใช้ eq · ที่เหลือไอคอน -64)
      const im = document.createElement("img"); im.alt = ""; im.draggable = false;
      im.style.cssText = "display:block;margin:0 auto 6px;width:72px;height:72px;object-fit:contain;" + (def.pixel ? "image-rendering:pixelated;" : "");
      if (def.eqIcon) { const f = eqIconFiles(def.eqIcon); im.src = f.src; im.srcset = f.srcset; im.sizes = "72px"; } else im.src = `/sprites/items/${def.icon}-64.png`;
      im.onerror = () => im.remove();
      pop.appendChild(im);
    }
    pop.appendChild(el("h3", "", snap.name));
    if (snap.rarity) { const rr = el("div", "rr", snap.rarity); rr.style.color = RARITY_COLOR[snap.rarity] ?? "var(--chat-ink-dim)"; pop.appendChild(rr); }
    const lines: string[] = [];
    if (def) lines.push(KIND_TEXT[def.kind] ?? "");
    if (def?.heal) lines.push(`ฟื้นฟู HP ${def.heal}`); if (def?.sp) lines.push(`ฟื้นฟู SP ${def.sp}`);
    if (snap.stats) for (const [k, v] of Object.entries(snap.stats)) if (v) lines.push(`${STAT_TEXT[k] ?? k} ${k === "level" ? "" : "+"}${v}`);
    lines.filter(Boolean).forEach((l) => pop.appendChild(el("p", "", l)));
    place(pop, x, y + 10);
  }
  function openReport(name: string, mid: string) {
    const target = S.msgs.find((m) => m.id === mid); if (!target) { toast("ไม่พบข้อความ"); return; }
    // ตัวอย่างบริบท: ข้อความช่องเดียวกันที่เห็นอยู่ (ของจริงที่แนบ server ดึงจาก ring buffer ของตัวเองตอนส่ง ไม่รับจาก client)
    const same = S.msgs.filter((m) => m.ch === target.ch && m.from && (target.ch !== "whisper" || m.from.id === target.from?.id || m.to?.id === target.from?.id || m.from.id === target.to?.id));
    const ctx = same.slice(0, same.indexOf(target) + 1).slice(-REPORT_CONTEXT_LINES);
    modal.innerHTML = ""; const d = el("div", "dlg"); d.setAttribute("role", "dialog"); d.setAttribute("aria-label", `รายงาน ${name}`); d.appendChild(el("h3", "", `รายงาน ${name}`));
    let reason: ReportReason | null = null;
    const go = el("button", "go", "ส่งรายงาน"); go.type = "button"; go.disabled = true;
    REPORT_REASONS.forEach((r) => { const l = el("label"); const i = el("input"); i.type = "radio"; i.name = "chat-rs"; i.onchange = () => { reason = r; go.disabled = false; }; l.append(i, REASON_TEXT[r]); d.appendChild(l); });
    const c = el("div", "ctx"); const b0 = el("b", "", `แนบอัตโนมัติ: ข้อความล่าสุด ${ctx.length} บรรทัดในช่อง${CHANNEL_STYLE[target.ch].name}`); c.append(b0, el("br"));
    ctx.forEach((m) => c.appendChild(el("div", "", `${m.from?.name ?? ""}: ${shownText(m.text).replace(/\[#[1-9]\]/g, "[ไอเทม]")}`))); d.appendChild(c);
    const row = el("div", "row2"); const cancel = el("button", "gh", "ยกเลิก"); cancel.type = "button"; row.append(cancel, go); d.appendChild(row); modal.appendChild(d); modal.hidden = false;
    cancel.onclick = () => { modal.hidden = true; };
    go.onclick = () => { if (!reason) return; wsSend({ t: "chat_report", id: mid, reason }); modal.hidden = true; };
    modal.onclick = (e) => { if (e.target === modal) modal.hidden = true; };
  }
  function openSettings(anchor?: DOMRect) {
    pop.className = "chat-pop wide"; pop.innerHTML = ""; pop.appendChild(el("h3", "", "ช่องที่แสดงในแท็บ “ทั้งหมด” / แถบย่อ"));
    const save = () => { try { localStorage.setItem(PREF_KEY, JSON.stringify(prefs)); } catch { /* ignore */ } };
    const check = (label: Node | string, on: boolean, fn: (v: boolean) => void) => { const l = el("label"); const c = el("input"); c.type = "checkbox"; c.checked = on; c.onchange = () => { fn(c.checked); save(); }; l.append(c, label); pop.appendChild(l); };
    (SEND_ORDER as ChatChannelKey[]).forEach((k) => check(tag(k), prefs.mini.includes(k), (v) => { prefs.mini = v ? [...prefs.mini, k] : prefs.mini.filter((x) => x !== k); renderList(); }));
    check("กรองคำหยาบ (เสริม · เซิร์ฟเวอร์กรองให้อยู่แล้ว)", prefs.filter, (v) => { prefs.filter = v; renderList(); });
    check("ฟองคำพูดเหนือหัว (ช่องแมพ)", prefs.bubbles, (v) => { prefs.bubbles = v; if (!v) { bubs.innerHTML = ""; bubEls.clear(); } });
    check("แจ้งเตือนเมื่อมีคนตีบวก +8 ขึ้นไป (ทั้งเซิร์ฟเวอร์)", prefs.ann, (v) => { prefs.ann = v; if (!v) annEl.hidden = true; });
    check("รายการได้รับ EXP/ของ มุมซ้ายบน", prefs.feed, (v) => { prefs.feed = v; if (!v) feedEl.innerHTML = ""; });
    check("พื้นหลังแชทแบบทึบ", prefs.palette === "solid", (v) => { prefs.palette = v ? "solid" : "translucent"; applyChatTheme(prefs.palette); });
    pop.appendChild(el("h4", "", "รับกระซิบจาก"));
    const seg = el("div", "seg");
    ([["all", "ทุกคน"], ["friends", "เพื่อน"], ["off", "ปิด"]] as [WhisperFrom, string][]).forEach(([k, n]) => {
      const b = el("button", "", n); b.type = "button"; b.setAttribute("aria-pressed", String(S.whisperFrom === k));
      b.onclick = () => { wsSend({ t: "chat_whisper_set", mode: k }); seg.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x === b))); }; seg.appendChild(b);
    });
    pop.appendChild(seg);
    if (partyUi) partyUi.appendSettings(pop);   // สวิตช์ "ไม่รับคำเชิญเข้าปาตี้" (เฉพาะ ?party=1)
    const mu = el("div", "mutes"); mu.textContent = S.blocks.length ? "ปิดเสียงอยู่ (ผูกกับบัญชี ใช้ได้ทุกเครื่อง):" : "ยังไม่มีผู้เล่นที่ปิดเสียง (รายชื่อผูกกับบัญชี)";
    S.blocks.forEach((b) => { const x = el("button", "", `${b.name || "ผู้เล่น"} เลิกปิดเสียง`); x.type = "button"; x.onclick = () => { wsSend({ t: "chat_unblock", account: b.account }); hidePop(); }; mu.appendChild(x); });
    pop.appendChild(mu);
    const r = anchor ?? gear.getBoundingClientRect(); place(pop, anchor ? r.left : r.right - 300, r.bottom + 6);
  }

  // ------------------------------------------------------------ โหมด
  function setMode(m: Mode, byUser = true) {
    if (m === "c" && isMobileScreen(innerWidth, innerHeight)) m = byUser ? "f" : "x";   // มือถือไม่มีหน้าต่างแชทย่อ (ผู้ใช้สั่งเอาออก: เล็กจนเห็นแค่ 2 บรรทัด + ค้างบังจอ) → เปิดแชท = โหมดเต็มเลย
    if (byUser) rememberChatMode(m);   // ผู้เล่นเปิด/พับเอง → จำตลอดหน้านี้ (ตอนสร้างแชทไม่นับ)
    S.mode = m; root.className = m === "c" ? "mc" : m === "f" ? "mf" : "mx"; root.hidden = m === "x"; coin.hidden = m !== "x"; hidePop();
    if (m !== "x") { S.unread = 0; coinBd.textContent = ""; S.tabUnread[S.tab] = 0; renderTabs(); renderList(); renderBar(); wake(); }
    else if (document.activeElement === inp) inp.blur();
    updateKb();
    window.dispatchEvent(new Event("chatmodechange"));   // แผงเควส/กรอบปาร์ตี้วางตำแหน่งใหม่ (พับ = ปุ่มแชทเล็ก · เปิด = กล่องแชท) ไม่ต้องรอ resize
  }
  // มือถือ: ปุ่มย่อ (cls) จากโหมดเต็ม = พับเหลือปุ่มแชท (ไม่มีโหมดย่อ)
  btnExp.onclick = () => setMode("f"); btnFold.onclick = () => setMode("x"); cls.onclick = () => setMode(isMobileScreen(innerWidth, innerHeight) ? "x" : "c"); coin.onclick = () => { setMode("c"); setTimeout(() => inp.focus(), 50); };
  chip.onclick = (e) => {
    e.stopPropagation(); const r = chip.getBoundingClientRect();
    openMenu("ส่งไปที่ช่อง", SEND_ORDER.map((k) => ({
      label: CHANNEL_STYLE[k].name, disabled: !chOn(k),
      html: `<span class="tg" style="--c:var(--chat-c-${k})">${CHANNEL_STYLE[k].name}</span>${!chOn(k) ? '<span style="margin-left:auto;font-size:12px">ยังไม่เปิด</span>' : locked(k) ? `<span style="margin-left:auto;font-size:12px;color:var(--chat-hint)">Lv.${CHANNEL_RULES[k].minLevel}</span>` : ""}`,
      fn: () => { S.sendCh = k; if (S.tab !== "all") S.tab = S.tab === "sys" || S.tab === "exp" ? "all" : (k as ChatTabKey); renderTabs(); renderList(); renderBar(); },
    })), r.left, r.top - 8 - (SEND_ORDER.length * 42 + 40));
  };
  itb.onclick = (e) => {
    e.stopPropagation(); const r = itb.getBoundingClientRect();
    const usable = S.inv.filter((i) => i.count > 0 && ITEMS[i.item]);
    if (!usable.length) { openMenu("แทรกไอเทมจากกระเป๋า", [{ label: "กระเป๋าว่าง", fn: () => {}, disabled: true }], r.right - 260, r.top - 90); return; }
    openMenu("แทรกไอเทมจากกระเป๋า", usable.map((i) => ({ label: ITEMS[i.item].name, fn: () => insertItem(i.item), html: `<span style="color:var(--chat-link);font-weight:600">[${ITEMS[i.item].name}]</span><span style="margin-left:auto;font-size:12px">×${i.count}</span>` })), r.right - 260, r.top - Math.min(usable.length, 6) * 42 - 50);
  };
  function insertItem(id: string) {
    if (inp.disabled) return;
    if (S.items.length >= MAX_ITEM_TOKENS) { warn(`แนบไอเทมได้ไม่เกิน ${MAX_ITEM_TOKENS} ชิ้นต่อข้อความ`); return; }
    const name = ITEMS[id].name; S.items.push({ id, name });
    inp.value = `${inp.value}${inp.value && !/\s$/.test(inp.value) ? " " : ""}[${name}] `; inp.dispatchEvent(new Event("input")); inp.focus();
  }
  qpb.onclick = () => { S.qp = !S.qp; renderBar(); };
  gear.onclick = (e) => { e.stopPropagation(); openSettings(); };
  const setFs = (d: number) => { prefs.fs = Math.max(0, Math.min(SIZES.fontLevels.length - 1, prefs.fs + d)); root.style.setProperty("--chat-fs", `${SIZES.fontLevels[prefs.fs]}px`); fsm.disabled = prefs.fs === 0; fsp.disabled = prefs.fs === SIZES.fontLevels.length - 1; try { localStorage.setItem(PREF_KEY, JSON.stringify(prefs)); } catch { /* ignore */ } };
  fsm.onclick = () => setFs(-1); fsp.onclick = () => setFs(1); setFs(0);
  newChip.onclick = () => { list.scrollTop = list.scrollHeight; newChip.hidden = true; };
  list.addEventListener("scroll", () => { if (atBottom()) newChip.hidden = true; });
  list.addEventListener("click", (e) => {
    const t = e.target as HTMLElement;
    const it = t.closest<HTMLElement>(".ilk"); if (it) { e.stopPropagation(); itemCard(it.dataset.item ?? "", it.dataset.mid ?? "", e.clientX, e.clientY); return; }
    const nm = t.closest<HTMLElement>(".nm"); if (!nm || nm.dataset.mine) return; e.stopPropagation(); nameMenu(nm.dataset.name ?? "", nm.dataset.mid ?? "", e.clientX, e.clientY);
  });
  document.addEventListener("click", (e) => { if (!(e.target as HTMLElement).closest(".chat-pop")) { hidePop(); gearTip.hide(); } });
  // คอม: เอาเมาส์ชี้ชื่อของ [..] ในแชท = ขึ้นการ์ดข้อมูลของ (ออกจากชื่อ = ปิด) · มือถือใช้แตะเหมือนเดิม
  let hoverOn = false;
  list.addEventListener("mouseover", (e) => {
    const it = (e.target as HTMLElement).closest<HTMLElement>(".ilk"); if (!it || !matchMedia("(hover: hover)").matches) return;
    const r = it.getBoundingClientRect(); hoverOn = true; itemCard(it.dataset.item ?? "", it.dataset.mid ?? "", r.left, r.bottom - 10);
    // กันกะพริบ: การ์ดต้องไม่รับเมาส์ (ไม่งั้นทับตัวชื่อแล้ว mouseout→ซ่อน→mouseover→โชว์ วนไป) และถ้าลงล่างแล้วทับชื่อให้ย้ายขึ้นไปอยู่เหนือชื่อ
    if (pop.hidden) { gearTip.place(r); return; }   // การ์ดอุปกรณ์เต็ม: ย้ายไม่ให้ทับชื่อ
    pop.style.pointerEvents = "none";
    const pr = pop.getBoundingClientRect();
    if (pr.top < r.bottom && pr.bottom > r.top) pop.style.top = `${Math.max(6, r.top - pr.height - 6)}px`;
  });
  list.addEventListener("mouseout", (e) => { if (hoverOn && (e.target as HTMLElement).closest(".ilk")) { hoverOn = false; hidePop(); gearTip.hide(); } });
  root.addEventListener("pointerdown", wake);

  // ------------------------------------------------------------ แป้นพิมพ์: พิมพ์ในแชท = ปิดแป้นลัดเกมทั้งหมด · รองรับ composition ภาษาไทย
  inp.addEventListener("keydown", (e) => {
    e.stopPropagation();   // ไม่ให้แป้นลัดของเกม (M, Q, I, C, Alt+…) ได้ยินตอนพิมพ์ ตัวละครจึงไม่เดิน/ไม่เปิดเมนู
    if (e.key === "Enter" && !e.isComposing && e.keyCode !== 229) { e.preventDefault(); sendText(inp.value, true); }
    else if (e.key === "Escape") { e.preventDefault(); inp.blur(); }
  });
  inp.addEventListener("keyup", (e) => e.stopPropagation());
  inp.addEventListener("input", () => { S.items = S.items.filter((it) => inp.value.includes(`[${it.name}]`)); updateSend(); });
  inp.addEventListener("focus", () => { wake(); updateKb(); });
  inp.addEventListener("blur", () => { setTimeout(updateKb, 50); wake(); });
  sendBtn.onclick = (e) => { e.preventDefault(); sendText(inp.value, true); inp.focus(); };
  const onGlobalKey = (e: KeyboardEvent) => {
    const tn = (e.target as HTMLElement).tagName;
    if (tn === "INPUT" || tn === "TEXTAREA") return;
    if (e.key === "Escape" && !modal.hidden) { e.stopImmediatePropagation(); modal.hidden = true; return; }
    if (e.key === "Escape" && !pop.hidden) { e.stopImmediatePropagation(); hidePop(); return; }
    if (e.key === "Escape" && S.mode === "f") { e.stopImmediatePropagation(); setMode("c"); return; }
    if (e.key === "Enter" && (tn === "SELECT" || (e.target as HTMLElement).closest?.('[role="dialog"], [aria-modal="true"], .uw-win'))) return;   // โฟกัสอยู่ในหน้าต่าง (ปุ่มรับรางวัลรายวัน/ตัวเลือกบอท ฯลฯ): ให้ Enter กดปุ่มนั้น ไม่แย่งไปช่องแชท (ตรวจบั๊ก 2026-11-15)
    if (e.key === "Enter" && !e.altKey && !e.ctrlKey && !e.metaKey && modal.hidden) { e.preventDefault(); e.stopImmediatePropagation(); if (S.mode === "x") setMode("c"); setTimeout(() => inp.focus(), 0); }
  };
  window.addEventListener("keydown", onGlobalKey, true);
  // แป้นพิมพ์บนมือถือ: จัดหน้าต่างให้อยู่เหนือแป้นพอดีด้วย visualViewport
  const vv = window.visualViewport;
  function updateKb() {
    const kb = vv ? Math.max(0, window.innerHeight - vv.height - vv.offsetTop) : 0;
    const on = document.activeElement === inp && S.mode !== "x" && kb > 80;
    document.body.classList.toggle("chat-kb", on);
    document.body.classList.toggle("chat-kb-tight", on && (vv ? vv.height : window.innerHeight) < 420);
    document.documentElement.style.setProperty("--chat-kb", `${on ? kb : 0}px`);
    document.documentElement.style.setProperty("--chat-vvh", `${vv ? vv.height : window.innerHeight}px`);
  }
  vv?.addEventListener("resize", updateKb); vv?.addEventListener("scroll", updateKb);

  // ------------------------------------------------------------ เครือข่าย (socket แยกจากแมพ /chat · ต่อใหม่เองเมื่อหลุด)
  let closed = false, tries = 0, timer = 0;
  const connect = async () => {
    if (closed) return;
    let token: string; try { token = await deps.getToken(); } catch { schedule(); return; }
    const sock = new WebSocket(`${wsBase()}/chat?token=${encodeURIComponent(token)}&rel=${encodeURIComponent((() => { try { return localStorage.getItem("release.seen") ?? ""; } catch { return ""; } })())}`); ws = sock;
    let opened = false;
    sock.onopen = () => { opened = true; tries = 0; S.connected = true; partyUi?.onConnected(); if (friendsOn) wsSend({ t: "friend_list" }); if (guildOn) { wsSend({ t: "guild_get" }); wsSend({ t: "guild2_get" }); } if (gsOwnerWant) { gsOwnerWant = false; wsSend({ t: "gs_owner_get" }); } };
    sock.onmessage = (ev) => { let m: ChatServerMsg; try { m = JSON.parse(ev.data); } catch { return; } if (m.t === "party_state" || m.t === "party_error") { ackAt = 0; clearTimeout(ackTimer); } try { chatTap.fn?.(m); } catch { /* ตัวดักห้ามกระทบแชท */ } onServer(m); };
    // กันพร็อกซีตัด socket ที่เงียบ (Cloudflare หน้า VPS ตัดเมื่อไม่มีข้อมูล 100 วิ) · server ทิ้งข้อความชนิดที่ไม่รู้จักเงียบ ๆ
    const stopKeep = bgTicker(() => { if (sock.readyState === WebSocket.OPEN) sock.send('{"t":"ping"}'); }, 45_000);   // Worker: ไม่ถูกหน่วงตอนพับจอ (แชทไม่หลุดเพราะเงียบเกิน 100 วิ)
    sock.onclose = (ev) => { if (!opened) directFailed(sock.url); stopKeep(); if (ws === sock) ws = null; S.connected = false; if (ev.code === 4001) return; schedule(); };
  };
  const schedule = () => { if (closed) return; clearTimeout(timer); timer = window.setTimeout(connect, Math.min(10000, 1000 * 2 ** Math.min(tries++, 4))); };
  function onServer(m: ChatServerMsg) {
    if (m.t.startsWith("rd_")) { document.dispatchEvent(new CustomEvent("rd-chat", { detail: m })); return; }
    if (m.t.startsWith("gs_")) { document.dispatchEvent(new CustomEvent("gs-chat", { detail: m })); return; }   // ศึกชิงเมือง (ui/gsUi.ts โหลดตอนใช้ใน main.ts)   // ดวล 1v1 (ui/rdUi.ts โหลดตอนใช้ใน main.ts)
    switch (m.t) {
      case "chat": push(fromLine(m.line)); if (m.line.to && m.line.to.id === deps.myId) S.replyTo = m.line.from.name; break;
      case "chat_history": m.lines.forEach((l) => push(fromLine(l), true)); if (S.mode !== "x") renderList(); break;
      case "chat_error": {
        const ch = S.sendCh;
        if (m.code === "MUTED_UNTIL" && m.extra) { S.muteUntil = Number(m.extra.until); S.muteReason = String(m.extra.reason ?? ""); tickBan(); break; }
        if (m.code === "RATE_LIMITED") S.lastSend[ch] = Date.now() - (cdMs(ch) - Number(m.extra?.retryAfter ?? 0));
        else if (["LEVEL_LOCKED", "TOO_LONG", "EMPTY", "CHANNEL_DISABLED", "CHANNEL_READONLY", "UNAUTHENTICATED", "BAD_REQUEST"].includes(m.code)) delete S.lastSend[ch];
        const text = explainError(m.code, m.extra, S.level, ch);
        if (["REPORT_LIMIT", "REPORT_DUPLICATE", "NOT_FOUND", "BLOCK_LIMIT"].includes(m.code)) toast(text); else warn(text);
        break;
      }
      case "chat_muted": S.muteUntil = m.until; S.muteReason = m.reason; tickBan(); break;
      case "chat_blocks": S.blocks = m.list; friendsUi?.refresh(); break;
      case "chat_settings": S.whisperFrom = m.whisperFrom; break;
      case "wb_over": window.dispatchEvent(new CustomEvent("wb-over", { detail: { at: m.at, outcome: m.outcome, live: !m.replay } })); break;   // บอสโลกจบ (ทุกช่อง) → worldBoss.ts ปิดแถบนับเวลา
      case "announce": if (m.rel) { try { localStorage.setItem("release.seen", m.rel); } catch { /* ไม่มี localStorage = เห็นซ้ำตอนต่อแชทใหม่ */ } } const relBanner = m.banner !== undefined; if (!prefs.ann && !relBanner) break; push({ ...(m.items?.length ? { id: `ann${Date.now()}${Math.random()}`, ann: true } : {}), ch: "sys", text: m.text, items: m.items ?? [], mentions: [], at: Date.now(), me: false, lv: m.lv }); const plain = m.items?.length ? m.text.replace(/\[#([1-9])\]/g, (_s, i: string) => m.items?.[Number(i) - 1]?.name ?? "") : m.text;   // แถบกลางจอ: ลิงก์ไอเทม → ชื่อ
        if (m.ticker) { const t = m.text, its = m.items ?? []; void (tickerMod ??= import("./marketTicker")).then((x) => x.pushTicker(t, its)).catch(() => undefined); }   // โหลดครั้งเดียวแล้วต่อคิวตามลำดับที่มาถึง (import แยกครั้งอาจเสร็จสลับลำดับ)   // ลงขายตลาด: แถบข้อความวิ่งขวา→ซ้าย (ui/marketTicker.ts)
        if (relBanner) showAnnounce(`${plain} ${m.banner}`, m.lv ?? 7, true); else if (!isPhone() && !m.quiet) showAnnounce(plain, m.lv ?? 7); break;   // ประกาศอัปเดต (มี banner): ขึ้นแถบกลางจอทั้งคอม/มือถือ ไม่ขึ้นกับตั้งค่าปิดแจ้งตีบวก;   // มือถือ: ขึ้นแค่ในแชท (แถบประกาศกลางจอใหญ่เกิน)
      case "chat_online": setOnlineTotal(m.n, m.ch, m.mc); break;
      case "party_state": S.party = m.party; setPartyNames(m.party?.members.map((x) => x.name) ?? []); partyUi?.onMsg(m); friendsUi?.refresh(); break;   // แผงเพื่อนใช้สถานะปาตี้ตัดสินปุ่ม "ชวนเข้าปาร์ตี้"
      case "party_invited": partyUi?.onMsg(m); if (S.mode === "x" && !S.party) bumpUnread(true); break;   // คำเชิญตอนแชทพับ: ปุ่มแชทขึ้นตัวเลขด้วย (กรอบคำเชิญเด้งเองอยู่แล้ว)
      case "party_vitals": case "party_list": case "party_requested": case "party_request": partyUi?.onMsg(m); break;   // party_list เดิมไม่ถูกส่งต่อ → รายการปาร์ตี้ว่างตลอด (แก้ 2026-10-19)
      case "party_error": if (m.code === "NOT_IN_PARTY") { S.party = null; setPartyNames([]); } if (partyUi) partyUi.onMsg(m); else friendsUi?.onMsg(m); break;   // ไม่ได้เปิด UI ปาตี้: แสดงข้อความผิดพลาดของ "ชวนเข้าปาร์ตี้" จากแผงเพื่อน
      case "friend_state": case "friend_ok": case "friend_error": if (friendsUi) friendsUi.onMsg(m); else if (friendsOn) pendingFriendMsgs.push(m); break;
      case "rank_list": case "rank_heart_ok": case "profile_view": case "profile_error": case "profile_hide_ok": rankUi?.onMsg(m); profileUi?.onMsg(m); break;   // profile_hide_ok: ผลกดซ่อนอุปกรณ์ (เดิมไม่ส่งต่อ = ปุ่มค้าง ไม่ขึ้นข้อความ)
      case "guild_state": case "guild_ok":
        if (m.t === "guild_state") {   // กิลด์ของเราเปลี่ยน (ถูกเตะ/กิลด์ถูกยุบ/เข้าใหม่) → ให้แมพอัปเดตป้ายหน้าชื่อ+บัฟทันที (เดิมรอจนเปลี่ยนแมพ = ดูเหมือนเด้งออกตอนวาป)
          const gid = m.guild?.id ?? null;
          if (lastGuildId !== undefined && lastGuildId !== gid) guildBridge.sendGame?.({ t: "guild_refresh" });
          lastGuildId = gid;
        } else if (m.what === "removed") { const t = `คุณถูกเชิญออกจากกิลด์${m.name ? ` “${m.name}”` : ""}`; toast(t); sys(t); }   // ไม่รอหน้าต่างกิลด์โหลด (โหลดเมื่อเปิดเท่านั้น)
        if (guildUi) guildUi.onMsg(m); else if (guildOn) pendingGuildMsgs.push(m); break;
      case "guild_error": case "guild2_state": case "guild2_find": case "guild2_ok": case "guild2_error": if (guildUi) guildUi.onMsg(m); else if (guildOn) pendingGuildMsgs.push(m); break;
      case "chat_ok": if (m.what === "report") toast("ส่งรายงานแล้ว"); if (m.what === "unblock") toast("เลิกปิดเสียงแล้ว"); break;
    }
  }
  if (partyOn) {
    // UI ปาตี้โหลดแยก (ไม่อยู่ใน main chunk) · สถานะที่มาก่อนโหลดเสร็จ (party_state) เติมให้ทีหลัง
    void import("./partyUi").then((mod) => {
      partyUi = mod.createPartyUi({ myId: deps.myId, myName: deps.myName, nearby: () => deps.nearby?.() ?? [], send: wsSend, toast, fx: friendsUiEnabled(location.search) });
      partyUi.setMyMap(S.myMap);
      if (S.self) partyUi.setSelf(S.self.hp, S.self.maxHp, S.self.level);
      if (S.party) partyUi.onMsg({ t: "party_state", party: S.party });
    }).catch(() => {});
  }
  if (new URLSearchParams(location.search).get("rank") !== "0") {
    const openRank = () => {
      const go = () => rankUi?.toggle();
      if (rankUi) return go();
      (rankMod ??= import("./rankWindow").then((mod) => { rankUi = mod.createRankWindow({ send: wsSend, toast, whisper: (n) => { S.whisperTo = n; S.sendCh = "whisper"; setTab("whisper"); if (S.mode === "x") setMode("c"); if (!inp.disabled) inp.focus(); } }); })).then(go).catch(() => { rankMod = null; });
    };
    document.addEventListener("open-ranking", openRank);
    rankKeyOff = () => { document.removeEventListener("open-ranking", openRank); window.removeEventListener("keydown", onRankKey); };
    const onRankKey = (e: KeyboardEvent) => {   // คีย์ R (ตำแหน่งแป้นเดียวกันทุกภาษา) เปิด/ปิดหน้าอันดับ · ไม่ทำงานตอนพิมพ์
      if (e.code !== "KeyR" || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || e.repeat) return;
      const t = e.target as HTMLElement | null; if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
      if ((window as unknown as { __mountR?: () => boolean }).__mountR?.()) return;
      if (blockingOverlayOpen(document.getElementById("rk-ov"))) return;   // มีร้าน/ตลาด ฯลฯ เปิดอยู่: ไม่เปิดหน้าอันดับไปซ่อนข้างหลัง (ตรวจบั๊ก 2026-11-15)   // มีสัตว์ขี่: R = ขึ้น/ลง (ผู้ใช้สั่ง 2026-11-01) · ไม่มี = หน้าอันดับเหมือนเดิม
      openRank();
    };
    window.addEventListener("keydown", onRankKey);
  }
  if (guildOn) {
    void import("./guildWindow").then((mod) => {
      guildUi = mod.createGuildWindow({ send: wsSend, toast, inviteParty: (name) => wsSend({ t: "party_invite", name }), profile: (name) => document.dispatchEvent(new CustomEvent("open-profile", { detail: { name } })) });
      for (const m of pendingGuildMsgs.splice(0)) guildUi.onMsg(m);
    }).catch(() => {});
  }
  if (friendsOn) {
    // UI เพื่อนโหลดแยก (ไม่อยู่ใน main chunk) · ข้อความที่มาก่อนโหลดเสร็จเติมให้ทีหลัง
    void import("./friendsUi").then((mod) => {
      friendsUi = mod.createFriendsUi({
        myId: deps.myId, myName: deps.myName, nearby: () => deps.nearby?.() ?? [], send: wsSend, toast,
        getParty: () => S.party, getMyMap: () => S.myMap, onBadge: (t) => friendsBadgeCb?.(t),
        fx: friendsUiEnabled(location.search),   // ?friendsui=0 = หน้าตาเดิม · แท็บ "ปิดกั้น" + ปุ่มกระซิบใช้ของแชทเดิม (chat_unblock / กระซิบ)
        blocks: () => S.blocks, unblock: (account) => wsSend({ t: "chat_unblock", account }),
        block: (name) => { if (wsSend({ t: "chat_block", name })) toast(`ปิดกั้น ${name} แล้ว`); }, gameSend: deps.gameSend,
        whisper: (name) => { S.whisperTo = name; S.sendCh = "whisper"; setTab("whisper"); if (S.mode === "x") setMode("c"); if (!inp.disabled) inp.focus(); },
      });
      for (const m of pendingFriendMsgs.splice(0)) friendsUi.onMsg(m);
    }).catch(() => {});
  }
  connect(); wsSend({ t: "chat_blocks" });
  setTimeout(() => wsSend({ t: "chat_blocks" }), 1500);

  renderTabs(); renderBar(); setMode(initialChatMode(innerWidth, innerHeight), false); setTimeout(() => window.dispatchEvent(new Event("chatmodechange")), 0);   // ตัวอื่น (แผงเควส/กรอบปาร์ตี้) ที่สร้างหลังแชทวางใหม่ตามสถานะเริ่มต้น   // มือถือ/จอแคบเริ่มพับ · PC เริ่ม "c" เหมือนเดิม

  return {
    /** เมนูผู้เล่นที่แตะในฉาก (ชวนเข้าปาตี้ / กระซิบ / ปิดเสียง) */
    playerMenu,
    /** ได้ EXP แบบแบ่งปาตี้ (exp_gain.party) → ข้อความลอย (เฉพาะ ?party=1 โมดูลโหลดแล้ว) */
    partyExp(amount: number, n: number) { partyUi?.floatExp(amount, n); },
    /** HP/เลเวลของเราจากสถานะตัวละคร → แถวของเราในกรอบปาตี้ */
    setSelfVitals(hp: number, maxHp: number, level: number) { S.self = { hp, maxHp, level }; partyUi?.setSelf(hp, maxHp, level); },
    /** ส่งข้อความผ่านตรรกะแชทเดิมทั้งหมด (HUD แบบใหม่ hud2 ใช้) · ch = ช่องที่ส่ง (world/map/party/guild/whisper) · คืน false = ส่งไม่ได้ (เลเวลไม่ถึง/คูลดาวน์/ช่องปิด) */
    say(text: string, ch?: string): boolean { if (ch && (SEND_ORDER as string[]).includes(ch)) S.sendCh = ch as ChatChannelKey; return sendText(text, true); },
    /** ปุ่ม "แชทกิลด์" ในหน้ากิลด์: ปิดหน้ากิลด์ → เปิดแชทที่แท็บกิลด์ (ช่องส่ง = กิลด์) แล้วโฟกัสช่องพิมพ์ */
    openGuild() {
      guildUi?.close();
      setMode("c"); setTab("guild"); setTimeout(() => inp.focus(), 50);
    },
    /** เปิดหน้าแชทเต็ม (ปุ่มแชทเดิม) */
    openFull() { (document.getElementById("chat-coin") as HTMLElement | null)?.click(); },
    /** ชวนเข้าปาร์ตี้ด้วยชื่อ (หน้าต่างดันเจี้ยนใช้) · คืน false = ยังไม่ได้เชื่อมต่อแชท */
    inviteParty(name: string): boolean { return wsSend({ t: "party_invite", name }); },
    /** เตะสมาชิกออกจากปาร์ตี้ (หัวหน้าเท่านั้น · server ตรวจเอง) */
    kickParty(id: string): boolean { return wsSend({ t: "party_kick", id }); },
    /** ปุ่ม "ปาร์ตี้" ในเมนู (?party=1): เปิด/ปิดแผงปาร์ตี้ · คืน false = โมดูลยังโหลดไม่เสร็จ (ผู้เรียกขึ้น "เร็ว ๆ นี้") */
    partyPanel(): boolean { if (!partyUi) return false; partyUi.togglePanel(); return true; },
    /** ปุ่ม "เพื่อน" ในเมนู (?friends=1): เปิด/ปิดแผงเพื่อน · คืน false = โมดูลยังโหลดไม่เสร็จ (ผู้เรียกขึ้น "เร็ว ๆ นี้") */
    friendsPanel(): boolean { if (!friendsUi) return false; friendsUi.togglePanel(); return true; },
    /** ป้ายจำนวนคำขอเป็นเพื่อนค้างที่ปุ่มเพื่อน (null = ไม่แสดง) */
    onFriendsBadge(cb: (text: string | null) => void) { friendsBadgeCb = cb; cb(friendsUi?.badge() ?? null); },
    /** แมพที่อยู่ตอนนี้ (id) — กรอบปาตี้ใช้ขึ้นป้าย "อยู่คนละแมพ" */
    setMap(id: string | null) { S.myMap = id; partyUi?.setMyMap(id); friendsUi?.refresh(); },
    close() { partyUi?.destroy(); friendsUi?.destroy(); guildUi?.destroy(); rankUi?.destroy(); rankKeyOff(); closed = true; clearTimeout(timer); clearInterval(banTimer); ws?.close(); window.removeEventListener("keydown", onGlobalKey, true); [root, coin, feedEl, bubs, pop, modal, toastEl, style].forEach((e) => e.remove()); },
    setLevel(n: number) { if (n !== S.level) { S.level = n; if (S.mode !== "x") renderBar(); } },
    setInventory(items: InvItem[]) { S.inv = items; },
    feed, sys,
    /** เปิดป๊อปอัปตั้งค่าแชท (หน้าตั้งค่าเกมเรียก) */
    openSettings,
    /** กำลังพิมพ์อยู่ไหม (ให้ระบบอื่นเลี่ยงรับแป้น) */
    typing: () => document.activeElement === inp,
    /** ใช้ทดสอบ/อ่านสถานะ */
    _state: () => S,
  };
}
