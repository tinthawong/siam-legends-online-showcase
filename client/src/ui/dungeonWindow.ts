// หน้าต่างดันเจี้ยน (แพ็กดีไซน์ dungeon_ui 2026-11-03 · ภาพตัวอย่าง 1–8): แท็บ เข้าดันเจี้ยน / หาปาร์ตี้ / สถิติการเคลียร์ + กล่องสร้างห้อง + กล่องเชิญเข้าปาร์ตี้
// UI ล้วน: ไม่ตัดสินอะไรเอง ทุกปุ่มเรียก callback ใน deps (dungeonMenu.ts ส่งต่อ server) แล้วรอสถานะใหม่ผ่าน set()
// ความปลอดภัย: ข้อความจากผู้เล่น (ชื่อห้อง/ชื่อผู้เล่น/กิลด์) ใส่ด้วย textContent เท่านั้น (ตัวช่วย h) ไม่มี innerHTML กับข้อมูลผู้เล่น
import "./dungeonWindow.css";
import { ELEMENTS, MATCHUP, asElement } from "../../../shared/elementConfig";
import { fitWindow } from "./fitWindow";
import { DG_CARD_DROP, DG_CARD_DROP_ON, DG_REWARDS, type DgRewardDef } from "../../../shared/dungeonRewards";
import { DG_TIER_LABEL, DG_TIER_ORDER, fmtClear } from "../../../shared/dungeonStats";
import { DUNGEON_RUNS_LIMITED } from "../../../shared/dungeon";
import { PUROI_AMULET_BY_ITEM, PUROI_AMULETS, PUROI_Q, PUROI_Q_NAME, PUROI_RATE, puroiAbilText, puroiStatText, type PuroiTierKey } from "../../../shared/puroiAmulets";
import { CHALAWAN_BY_ITEM, CHALAWAN_LUCKY_PURPLE_PCT, CHALAWAN_PIECES, CHALAWAN_Q, CHALAWAN_RATE, CHALAWAN_SCALE, CHALAWAN_SCALE_RANGE, CHALAWAN_TIER_Q, chalawanItemId } from "../../../shared/chalawanGear";
import { ANODAT_BIA, ANODAT_CHANCE, isAnodatTier } from "../../../shared/anodat";
import { SMELT_BIA, SMELT_ORE, TPLUS_PACK_CLASS, tplusClassOf } from "../../../shared/tplus";
import { openItemSheet, showItemTip, hideItemTip } from "./itemTooltipHook";
import type { DgRoomMeta, DgRoomReq, DgRoomRow, ServerMsg } from "../../../shared/protocol";

const A = "/ui/dungeon2";
export type DgStatsMsg = Extract<ServerMsg, { t: "dg_stats" }>;
export interface DgwTier { key: string; label: string; lv: number }
export interface DgwDungeon { id: string; name: string; boss: string; tiers: DgwTier[]; splash: string; thumb: string; exp: boolean; /** จุดโฟกัสภาพบอส (background-position) ให้หน้าบอสไม่โดนตัดเมื่อกรอบภาพยืดหดตามจอ */ fp?: string;
  /** ป้ายในรายการ: new = ใหม่ · soon = เร็วๆ นี้ (ยังไม่มีบอสในเกม: เริ่ม/สร้างห้องไม่ได้) */ tag?: "new" | "soon";
  /** เงื่อนไขเข้า (แทนชิป "เควสก่อนหน้า -") · ชิปเพิ่ม · ต้องจุติกี่ครั้ง (สระอโนดาต · แพ็ก 03) */ pre?: string; chips?: string[]; rb?: number;
  /** ธาตุบอส (MOBS.element) · ไม่มี = ไม่แสดงชิป */ el?: string }
/** สมาชิกปาร์ตี้จริง (ตามลำดับ · หัวหน้าบอกด้วย leader) */
export interface DgwMember { id: string; name: string; leader: boolean; me: boolean; online: boolean; level: number }
export interface DgwPerson { id?: string; name: string; level?: number; cls?: string | null; online: boolean }
export interface DgwState {
  me: { id: string; name: string; level: number; cls: string | null };
  mapName: string; inLobby: boolean;
  left: number; max: number;
  party: DgwMember[];
  rooms: DgRoomRow[]; myRoom: DgRoomMeta | null; reqs: DgRoomReq[]; myReq: string | null;
  stats: DgStatsMsg | null;
  friends: DgwPerson[]; guild: DgwPerson[]; nearby: DgwPerson[];
  /** จุติของเรา · รอบสระอโนดาตที่เหลือวันนี้ (จาก dg_stats) */
  rb?: number; adg?: number; adgMax?: number;
}
export interface DgwForm { dg: string; tier: string; name: string; min: number; want: string[]; priv: "ทุกคน" | "เพื่อน" | "กิลด์"; auto: boolean }
export interface DgwDeps {
  dungeons: DgwDungeon[];
  onClose(): void;
  onWarp(): void;
  onLeaveLobby(): void;
  onStart(dg: string, tier: string): void;
  onCreate(f: DgwForm): void;
  onJoin(code: string): void;
  onCancelReq(): void;
  onDisband(): void;
  onAnswer(id: string, ok: boolean): void;
  onInvite(name: string): boolean;
  onKick(id: string, name: string): void;
  onStats(dg: string): void;
  onRefresh(): void;
  toast(t: string): void;
}
export interface DungeonWindow { open(tab?: 1 | 2 | 3, dun?: string): void; close(): void; isOpen(): boolean; set(p: Partial<DgwState>): void; state(): DgwState; tab(t: 1 | 2 | 3): void; modal(m: "create" | "invite" | null): void; destroy(): void }

/** อาชีพ: ชื่อสั้นในช่องสมาชิก · ชื่อเต็ม · สี */
export const DG_CLS: Record<string, [string, string, string]> = {
  muay: ["มวย", "นักมวย", "#b8352a"], gun: ["ปืน", "ปืน", "#2c62b8"], twinblade: ["ดาบ", "ดาบคู่", "#2f8a4a"], mage: ["บุญ", "นักบุญ", "#b8862a"], shaman: ["ผี", "หมอผี", "#6a3aa8"],
};
const CLS_IDS = Object.keys(DG_CLS);
const DF: Record<string, string> = { easy: "df1", normal: "df2", hard: "df3", hell: "df4" };
const LOCKED_SLOTS = 3;   // แพ็ก 03 (2026-11-17): ช่อง "ยังไม่เปิด" เหลือ 3 (เพิ่มสระอโนดาตเป็นรายการที่ 5)
/** กรอบเรืองช่องรางวัลพระเครื่องตามคุณภาพของระดับ (แพ็ก v3) */
const Q_FRAME: Record<string, string> = { easy: "#3fd06a", normal: "#3a9cff", hard: "#ff9a2a", hell: "#ff3a3a" };
/** พื้น/ขอบกล่องไอคอนตามคุณภาพ (สีเดียวกับกล่องไอคอนในทูลทิปไอเทม itemTooltip.ts .itp-ico.q-*) · ผู้ใช้สั่ง 2026-11-14 เอากรอบช่องออก ใช้พื้นหลังไอเทมแทน */
const Q_BOX: Record<string, [string, string]> = { easy: ["#3e9a52", "#2a6a38"], normal: ["#4a8ed6", "#2c5f9a"], hard: ["#e08a2a", "#a85a12"], hell: ["#d23a2a", "#8a1a10"] };
/** รางวัลที่แสดงในหน้าต่าง: ตารางเดิม (DG_REWARDS) · ตำหนักปู่ร้อยพระ = พระ 8 ชนิด (แสดงอย่างเดียว · server สุ่มเองใน shared/puroiAmulets.ts) */
interface ViewReward extends DgRewardDef { q?: string; tier?: string; range?: string; desc?: string; qbg?: string; qbd?: string }
/** สระอโนดาต (แพ็ก 03 dungeon_select_changes.json): ชื่อ/คำอธิบายในทูลทิป · สีกรอบช่องของ T+ ตามเทียร์ */
const AN_NAME: Record<string, string> = { petal: "กลีบบัวทิพย์", rore: "แร่รุ้ง", tp1: "ของ T1+ สุ่ม 1 ชิ้น", tp2: "ของ T2+ สุ่ม 1 ชิ้น", tp3: "ของ T3+ สุ่ม 1 ชิ้น", tp4: "ของ T4+ สุ่ม 1 ชิ้น", tp5: "ของ T5+ สุ่ม 1 ชิ้น" };
const TP_Q = ["", "เขียว", "ฟ้า", "ม่วง", "ส้ม", "แดง"];
const anDesc = (k: string, set: string): string => k === "petal" ? "ดรอปจากพญามกรบัว สระอโนดาตต้องสาป · ครบ 10 กลีบ นำไปให้ยายบัวทิพย์ที่ลานบัวทิพย์ร้อยเป็นดอกบัวจุติ 1 ดอก · ลงตลาดได้"
  : k === "rore" ? `แร่สำหรับตีบวกของ T1+ ขึ้นไป ดรอปบนแดนสวรรค์เท่านั้น · หลอม ${SMELT_ORE} ก้อน + ${SMELT_BIA.toLocaleString("en-US")} เบี้ย เป็นบาร์รุ้ง 1 แท่ง`
  : `อุปกรณ์ชุด${set}ระดับ T${k.slice(2)}+ คุณภาพ${TP_Q[Number(k.slice(2))] ?? ""} สุ่มช่องสวมใส่ตามอาชีพตัวเอง · ค่าพลังสุ่ม · ดรอปยากมาก${Number(k.slice(2)) >= 4 ? " ระดับตำนาน" : ""} · ซื้อขายได้จนกว่าจะสวมใส่`;
const TP_FRAME: Record<string, string> = { tp1: "#3fd06a", tp2: "#3a9cff", tp3: "#b45aff", tp4: "#ff9a2a", tp5: "#ff3a3a" };
const TP_SET: Record<string, string> = { muay: "คชสีห์", twinblade: "ครุฑ", gun: "พรานเทพ", mage: "ฤาษี", shaman: "มนตร์ผี" };
function anodatRewards(tier: string, cls: string | null): ViewReward[] {
  if (!isAnodatTier(tier)) return [];
  const pc = tplusClassOf(cls), out: ViewReward[] = [];
  for (const [k, pct] of Object.entries(ANODAT_CHANCE[tier])) {
    const tp = k.startsWith("tp");
    out.push({ item: k === "petal" ? "lotus_petal" : k === "rore" ? "rainbow_ore" : `anodat_${k}`, name: AN_NAME[k], pct, desc: anDesc(k, TP_SET[pc]),
      icon: k === "petal" ? "/sprites/items/lotus-petal-64.png" : k === "rore" ? "/ui/tplus/items/rainbow-ore.webp" : `/ui/tplus/gear/${TPLUS_PACK_CLASS[pc]}_t${k.slice(2)}_weapon.webp`,
      ...(tp ? { q: TP_FRAME[k], qbg: "rgba(20, 10, 6, .55)", qbd: TP_FRAME[k] } : {}) });
    if (k === "rore") out.push({ item: DG_MONEY_ID, name: "เบี้ย", icon: "icon_bia", amount: ANODAT_BIA[tier], desc: "เงินในเกม เข้ากระเป๋าทันที · ได้ทุกรอบที่ชนะ" });   // เศษกลีบ (1 ชิ้นทุกรอบ) ไม่ใส่ช่องนี้: ตาราง 4×2 เต็ม (นรกมี 8 ช่องพอดี) → บอกในป้ายของดัน (dungeonMenu chips)
  }
  return out;
}
const DG_MONEY_ID = "money";
const DG_CARD_ICON: Record<string, string> = { mirror: "card_maya", tiger: "card_tiger", puroi: "/sprites/cards/dg-puroi.webp", chalawan: "/sprites/cards/dg-chalawan.webp", anodat: "/sprites/cards/dg-anodat.webp" };   // ui/dungeon2/items/ · ขึ้นต้น / = ภาพการ์ดในสมุด (แพ็ก card_book_1203 ไม่มีไอคอนแยก)
/** ช่องการ์ดบอสดันเจี้ยน (server สุ่มใน rollDgCard ทุกระดับ · ผู้ใช้สั่ง 2026-12-03 "เห็นยังไม่มี") · ไม่มีการ์ด/ปิด = [] */
function dgCardReward(dg: string): ViewReward[] {
  const c = DG_CARD_DROP_ON ? DG_CARD_DROP[dg] : undefined, icon = DG_CARD_ICON[dg];
  return c && icon ? [{ item: `card_dg_${dg}`, name: c.name, icon, pct: c.pct, desc: "การ์ดบอสดันเจี้ยน ฝังสมุดมอน (หน้าดันเจี้ยน) หรือใส่อุปกรณ์ได้ · โอกาสต่อคนต่อรอบที่ชนะ ทุกระดับความยาก" }] : [];
}
function rewardsOf(dg: string, tier: string, cls: string | null = null): ViewReward[] {
  const base = rewardsBase(dg, tier, cls);
  return base.length ? [...base, ...dgCardReward(dg)] : base;   // ระดับที่ไม่มีรางวัล (ไม่รู้จัก) = ว่างเหมือนเดิม
}
function rewardsBase(dg: string, tier: string, cls: string | null): ViewReward[] {
  if (dg === "anodat") return anodatRewards(tier, cls);   // สระอโนดาต: กลีบ/แร่รุ้ง/เบี้ย/ของ T+ ตามอาชีพ (โอกาส · ชนะเท่านั้น)
  if (dg === "chalawan") {   // ชาละวันเกล็ดเพชร (แพ็ก v3 (1)): ชุดเกล็ดเพชร 3 ชิ้น (สีตามความยาก) + เกล็ดเพชร + เบี้ย
    const t = tier as PuroiTierKey, col = CHALAWAN_TIER_Q[t], rate = CHALAWAN_RATE[t], sc = CHALAWAN_SCALE_RANGE[t];
    if (!col) return [];
    return [
      ...CHALAWAN_PIECES.map((pc): ViewReward => { const it = chalawanItemId(pc, col); return { item: it, name: CHALAWAN_BY_ITEM.get(it)!.name, icon: `chalawan/${it}.webp`, pct: rate, q: Q_FRAME[tier], tier }; }),
      { item: CHALAWAN_SCALE, name: "เกล็ดเพชรชาละวัน", icon: "chalawan/chalawan_scale.webp", amount: sc?.[1] ?? 0, range: sc ? `${sc[0]}–${sc[1]}` : "" },
      ...(DG_REWARDS.chalawan?.[tier] ?? []),
    ];
  }
  if (dg !== "puroi") return [...(DG_REWARDS[dg]?.[tier] ?? [])];   // ถ้ำกระจกมายา / เจ้าพยัคฆ์ (การ์ดบอสต่อท้ายใน rewardsOf)
  const rate = PUROI_RATE[tier as PuroiTierKey];
  return rate ? PUROI_AMULETS.filter((a) => a.tier === tier).map((a) => ({ item: a.item, name: a.name, icon: `amulets/amulet_${a.color}.webp`, pct: rate.per, q: Q_FRAME[tier], tier })) : [];
}

type Kid = Node | string | number | null | undefined | false;
const EL_TH: Readonly<Record<string, string>> = { fire: "ไฟ", water: "น้ำ", wind: "ลม", earth: "ดิน", light: "แสง", dark: "มืด" };
/** ชิปธาตุบอส + ธาตุที่ตีแรงขึ้น (ตาราง MATCHUP ใน shared/elementConfig.ts · ตัวคูณมากกว่า 1) */
function elChips(el: string | undefined): HTMLElement[] {
  const e = asElement(el);
  if (!e) return [];
  const strong = ELEMENTS.filter((a) => MATCHUP[a][e] > 1).map((a) => `${EL_TH[a]} +${Math.round((MATCHUP[a][e] - 1) * 100)}%`);
  return [h("span", { class: "dg2-chip" }, "ธาตุบอส ", h("b", null, EL_TH[e])), ...(strong.length ? [h("span", { class: "dg2-chip" }, "ตีแรงด้วยธาตุ ", h("b", null, strong.join(" · ")))] : [])];
}
/** สร้าง element: ข้อความเป็น text node เสมอ (ไม่มี HTML จากผู้เล่น) */
function h<K extends keyof HTMLElementTagNameMap>(tag: K, a: Record<string, unknown> | null = null, ...kids: Kid[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (a) for (const [k, v] of Object.entries(a)) {
    if (v === undefined || v === null || v === false) continue;
    if (k === "class") e.className = String(v);
    else if (k === "style" && typeof v === "object") { for (const [sk, sv] of Object.entries(v as Record<string, string>)) { if (sk.startsWith("--")) e.style.setProperty(sk, sv); else (e.style as unknown as Record<string, string>)[sk] = sv; } }
    else if (k.startsWith("on") && typeof v === "function") e.addEventListener(k.slice(2), v as EventListener);
    else if (k === "value") (e as HTMLInputElement).value = String(v);
    else e.setAttribute(k, v === true ? "" : String(v));
  }
  for (const c of kids) if (c !== null && c !== undefined && c !== false) e.append(typeof c === "object" ? c : String(c));
  return e;
}
const PERSON = (): Element => { const s = document.createElementNS("http://www.w3.org/2000/svg", "svg"); s.setAttribute("viewBox", "0 0 24 24"); const p = document.createElementNS("http://www.w3.org/2000/svg", "path"); p.setAttribute("d", "M12 12a4.5 4.5 0 100-9 4.5 4.5 0 000 9zm0 2c-4.4 0-8 2.2-8 5v2h16v-2c0-2.8-3.6-5-8-5z"); s.append(p); return s; };
/** รูปโปรไฟล์บัญชี (/api/avatar/<id>) · ไม่มีรูป/โหลดไม่ได้ = ไอคอนคน */
function avatar(id: string | undefined): Node[] {
  const icon = PERSON() as SVGElement;
  if (!id) return [icon];
  const img = h("img", { src: `/api/avatar/${encodeURIComponent(id)}`, alt: "", draggable: "false" });
  icon.style.display = "none";
  img.addEventListener("error", () => { img.remove(); icon.style.display = ""; });
  return [img, icon];
}
const num = (n: number) => n.toLocaleString("en-US");
const tierLabel = (k: string) => DG_TIER_LABEL[k] ?? k;
const clsShort = (c: string | null | undefined) => (c && DG_CLS[c] ? DG_CLS[c][0] : "");

export function mountDungeonWindow(deps: DgwDeps): DungeonWindow {
  document.getElementById("dg2-ov")?.remove();
  if (!document.getElementById("dg2-font")) {
    const l = document.createElement("link"); l.id = "dg2-font"; l.rel = "stylesheet";
    l.href = "https://fonts.googleapis.com/css2?family=Sarabun:wght@400;500;600;700&display=swap"; document.head.appendChild(l);
  }
  const ov = h("div", { id: "dg2-ov", role: "dialog", "aria-label": "เลือกดันเจี้ยน" });
  ov.hidden = true; ov.style.height = "var(--game-vh, 100%)";   // ภาชนะ = พื้นที่จอเกมจริง (ui/fitWindow.ts)
  const box = h("div", { class: "dg2-box" }), win = h("div", { class: "dg2-win" });
  box.append(win); ov.append(box); document.body.append(ov);
  fitWindow(box, { margin: 24, when: () => !matchMedia("(max-width: 699px) and (orientation: portrait), (max-width: 699px) and (min-height: 521px)").matches });   // media เดียวกับ dungeonWindow.css (ภาชนะเลื่อน)   // สูงไม่เกินจอเกมจริง (ui/fitWindow.ts) · ค่าเดิมใน CSS: 100% - 24px · มือถือแนวตั้ง (ภาชนะเลื่อนทั้งหน้า) ไม่จำกัด

  const S: DgwState = { me: { id: "", name: "คุณ", level: 1, cls: null }, mapName: "", inLobby: false, left: DUNGEON_RUNS_LIMITED ? 0 : 3, max: 3, party: [], rooms: [], myRoom: null, reqs: [], myReq: null, stats: null, friends: [], guild: [], nearby: [] };
  const U = {
    tab: 1 as 1 | 2 | 3, dun: deps.dungeons[0]?.id ?? "mirror", tier: {} as Record<string, string>,
    f: { dg: "all", tier: "all", ok: false }, rankDg: deps.dungeons[0]?.id ?? "mirror",
    modal: null as null | "create" | "invite",
    form: { dg: "", tier: "", name: "", min: 1, want: [], priv: "ทุกคน", auto: true } as DgwForm,
    iv: { tab: "friends" as "friends" | "guild" | "nearby", q: "" },
    sent: new Map<string, number>(),   // ชื่อที่เชิญแล้ว → เวลา (ช่องขึ้น "รอตอบรับ" จนเข้าปาร์ตี้ หรือครบ 30 วิ = คำเชิญหมดอายุ)
  };
  const dg = (id = U.dun) => deps.dungeons.find((d) => d.id === id) ?? deps.dungeons[0];
  /** ดันเจี้ยนที่เล่นได้จริง (ไม่รวม "เร็วๆ นี้"): ตัวกรอง/สร้างห้อง/สถิติ */
  const open = () => deps.dungeons.filter((d) => d.tag !== "soon");
  const tierOf = (d: DgwDungeon): DgwTier => {
    const k = U.tier[d.id];
    return d.tiers.find((t) => t.key === k) ?? [...d.tiers].reverse().find((t) => S.me.level >= t.lv) ?? d.tiers[0];
  };
  const inParty = () => S.party.length > 1;
  const amLeader = () => !inParty() || S.party.some((m) => m.me && m.leader);
  const hasRoom = () => !!S.myRoom && amLeader();
  const pending = () => { const now = Date.now(); for (const [n, at] of U.sent) if (now - at > 30_000 || S.party.some((m) => m.name === n)) U.sent.delete(n); return [...U.sent.keys()]; };
  const close = () => { U.modal = null; render(); };

  // ---------- ส่วนบน ----------
  function top(): Node[] {
    const tabs = h("div", { class: "dg2-tabs", role: "tablist" },
      ...(["เข้าดันเจี้ยน", "หาปาร์ตี้", "สถิติการเคลียร์"] as const).map((t, i) => h("button", { class: "dg2-tab", role: "tab", "aria-selected": String(U.tab === i + 1), onclick: () => goTab((i + 1) as 1 | 2 | 3) }, t)));
    const loc = S.inLobby
      ? h("div", { class: "dg2-loc" }, h("img", { class: "ico portal", src: `${A}/ui/portal.webp`, alt: "" }), h("b", null, h("span", { class: "k" }, "ตำแหน่ง: "), "ล็อบบี้ดันเจี้ยน"), h("span", { class: "desc" }, "· สร้างห้อง ขอเข้าห้อง และเริ่มดันเจี้ยนได้"),
        h("button", { class: "dg2-pill", onclick: () => deps.onLeaveLobby() }, "ออกจากล็อบบี้"))
      : h("div", { class: "dg2-loc" }, h("img", { class: "ico", src: `${A}/ui/pin.webp`, alt: "" }), h("b", null, h("span", { class: "k" }, "ตำแหน่ง: "), S.mapName || "-"), h("span", { class: "desc" }, '· กด "เข้าดันเจี้ยน" เพื่อวาปไปล็อบบี้ก่อน จึงจะสร้างห้องหรือเริ่มเล่นได้'));
    return [h("div", { class: "dg2-plq" }, "เลือกดันเจี้ยน"), h("button", { class: "dg2-x", "aria-label": "ปิด", onclick: () => deps.onClose() }), tabs, loc];
  }

  // ---------- แท็บ 1: เข้าดันเจี้ยน ----------
  // ---------- ทูลทิปช่องรางวัล (แพ็ก v3): เมาส์ชี้ / มือถือแตะ · ธีมแดงทอง · ห้ามล้นจอ · พระเครื่องใช้ทูลทิปไอเทมของกระเป๋า (ถ้าเปิดอยู่) ----------
  const tip = h("div", { class: "dg2-tip", role: "tooltip" }); tip.hidden = true; ov.append(tip);
  let tipFor: HTMLElement | null = null;
  const hideTip = () => { tip.hidden = true; tipFor = null; hideItemTip(); };
  const amuletReq = (r: ViewReward) => {
    const t = (r.tier ?? "easy") as PuroiTierKey, cg = CHALAWAN_BY_ITEM.get(r.item);
    if (cg) return { item: r.item, ref: { id: `dgv_${r.item}`, enhance: 0, roll: { q: CHALAWAN_Q[cg.color], m: 1, x: [] } }, hint: `โอกาสดรอปต่อรอบ ${r.pct}% ต่อชิ้น (ต่อคน)${t === "normal" ? ` · ดวงดี ${CHALAWAN_LUCKY_PURPLE_PCT}% เป็นสีม่วง` : ""} · DEF/ออปชั่นสุ่มตอนได้ของ` };
    return { item: r.item, ref: { id: `dgv_${r.item}`, enhance: 0, roll: { q: PUROI_Q[t], m: 1, x: [] } }, hint: `โอกาสดรอปต่อรอบ ${r.pct}% (ต่อคน) · ค่าหลัก/สเตตัส/ออปชั่นสุ่มตอนได้ของ` };
  };
  function showTip(el: HTMLElement, r: ViewReward) {
    tipFor = el;
    const a = PUROI_AMULET_BY_ITEM.get(r.item);
    const kids: Node[] = [h("b", { class: "nm", style: a ? { color: r.q ?? "" } : undefined }, a ? `${r.name} (คุณภาพ${PUROI_Q_NAME[a.tier]})` : r.name)];
    if (a) kids.push(h("div", { class: "st" }, puroiStatText(a.main[0], `${a.main[1]}–${a.main[2]}`)), h("div", { class: "st2" }, puroiStatText(a.base[0], `${a.base[1]}–${a.base[2]}`)),
      h("div", { class: "st2" }, puroiStatText(a.sig[0], `${a.sig[1]}–${a.sig[2]}`, true)), h("div", { class: "ds" }, `ออปชั่นสุ่ม ${a.rows} แถว (สเตตัส ≤ ${a.rowMax[0]} · ATK/MATK ≤ ${a.rowMax[1]}%)`),
      ...a.abil.map(([e, v]) => h("div", { class: "ds" }, `✦ ${puroiAbilText(e, v)}`)), h("div", { class: "ds" }, `เครื่องประดับ · ใส่ได้ Lv.${a.level}+ · ใส่ชนิดเดียวกันซ้ำไม่ได้`));
    else if (r.desc) kids.push(h("div", { class: "ds" }, r.desc));
    else kids.push(h("div", { class: "ds" }, r.item === "money" ? "เงินในเกม เข้ากระเป๋าทันที" : r.item === CHALAWAN_SCALE ? "ได้ทุกครั้งที่เคลียร์ · สะสม 1,500 ชิ้น แลกชิ้นชุดแดงที่เลือกเองได้ 1 ชิ้น (ออปสุ่ม)" : r.pct !== undefined ? "ของสุ่ม ได้หรือไม่ได้แยกกันแต่ละคน" : "ได้แน่นอนทุกครั้งที่เคลียร์"));
    kids.push(r.desc && r.pct !== undefined ? h("div", { class: "rt dg2-rt2" }, h("span", null, "โอกาสดรอป"), h("b", null, `${r.pct}%`)) : h("div", { class: "rt" }, r.pct !== undefined ? `โอกาส ${r.pct}% ต่อคนต่อรอบ` : r.range ? `จำนวน ${r.range} ชิ้น` : `จำนวน ×${num(r.amount ?? 0)}`));
    tip.replaceChildren(...kids); tip.hidden = false;
    const b = el.getBoundingClientRect(), vw = window.innerWidth, vh = window.innerHeight, w = tip.offsetWidth, th = tip.offsetHeight;
    let x = b.left + b.width / 2 - w / 2, y = b.top - th - 8;
    if (y < 4) y = b.bottom + 8;
    x = Math.max(4, Math.min(x, vw - w - 4)); y = Math.max(4, Math.min(y, vh - th - 4));
    tip.style.left = `${Math.round(x)}px`; tip.style.top = `${Math.round(y)}px`;
  }
  function rewardSlot(r: ViewReward): HTMLElement {
    const src = r.icon.startsWith("/") ? r.icon : `${A}/items/${r.icon.includes(".") ? r.icon : `${r.icon}.png`}`;   // ขึ้นต้น / = พาธเต็ม (ไอคอนไอเทม/T+ ของสระอโนดาต)
    const slot = h("div", { class: `dg2-slot${r.q ? " qf" : ""}${r.qbg ? " tpf" : ""}`, tabindex: "0", "aria-label": r.pct !== undefined ? `${r.name} โอกาส ${r.pct}%` : `${r.name} ×${num(r.amount ?? 0)}`, style: r.q ? { "--qc": r.q, "--qbg": r.qbg ?? Q_BOX[r.tier ?? ""]?.[0] ?? r.q, "--qbd": r.qbd ?? Q_BOX[r.tier ?? ""]?.[1] ?? r.q } : undefined },
      h("img", { src, alt: r.name }),
      r.pct !== undefined ? h("span", { class: "ch" }, "โอกาส") : null,
      h("span", { class: "q" }, r.pct !== undefined ? `${r.pct}%` : r.range ? `×${r.range}` : `×${num(r.amount ?? 0)}`));
    const isAmu = PUROI_AMULET_BY_ITEM.has(r.item) || CHALAWAN_BY_ITEM.has(r.item);   // พระเครื่อง / ชุดเกล็ดเพชร: ทูลทิปไอเทมของกระเป๋า
    slot.addEventListener("pointerenter", (e) => { if (e.pointerType !== "mouse") return; if (isAmu && showItemTip(slot, amuletReq(r))) return; showTip(slot, r); });
    slot.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") hideTip(); });
    slot.addEventListener("click", (e) => {   // แตะ (มือถือ): พระ = แผ่นทูลทิปไอเทม · อื่น ๆ = สลับกล่อง
      if ((e as PointerEvent).pointerType === "mouse") return;
      if (isAmu && openItemSheet(amuletReq(r), [])) return;
      if (tipFor === slot) hideTip(); else showTip(slot, r);
    });
    slot.addEventListener("focus", () => showTip(slot, r)); slot.addEventListener("blur", hideTip);
    return slot;
  }
  function partyBox(): HTMLElement {
    const me: DgwMember = { id: S.me.id, name: S.me.name, leader: true, me: true, online: true, level: S.me.level };
    const list = S.party.length ? S.party.slice(0, 4) : [me];
    const waits = pending();
    const slots: HTMLElement[] = [];
    for (let i = 0; i < 4; i++) {
      const m = list[i];
      if (m) {
        const canKick = amLeader() && !m.me && inParty();
        slots.push(h("button", { class: `dg2-ps${m.me ? " me" : ""}`, title: canKick ? `กดเพื่อเตะ ${m.name} ออกจากปาร์ตี้` : m.name, onclick: () => { if (canKick && confirm(`เตะ ${m.name} ออกจากปาร์ตี้?`)) deps.onKick(m.id, m.name); } },
          h("span", { class: "fr", style: { backgroundImage: `url(${A}/ui/${m.leader ? "slot_lead" : "slot_mem"}.webp)` } }, h("span", { class: "av" }, ...avatar(m.id))),
          h("span", { class: "nm" }, m.me ? "คุณ" : m.name)));
      } else {
        const w = waits[i - list.length];
        slots.push(h("button", { class: `dg2-ps${w ? " wait" : ""}`, title: w ? `รอ ${w} ตอบรับ` : "เชิญเข้าปาร์ตี้", onclick: () => openInvite() },
          h("span", { class: "fr", style: { backgroundImage: `url(${A}/ui/slot_emp.webp)` } }),
          h("span", { class: "nm" }, w ? "รอตอบรับ" : "เชิญ")));
      }
    }
    const reqs = hasRoom() && S.reqs.length ? h("div", { class: "dg2-reqs" }, ...S.reqs.map((r) => h("div", null,
      h("span", null, `${r.name} Lv.${r.level}${r.cls && DG_CLS[r.cls] ? ` ${DG_CLS[r.cls][1]}` : ""} ขอเข้าห้อง`),
      h("button", { class: "dg2-mini ok", onclick: () => deps.onAnswer(r.id, true) }, "รับ"), h("button", { class: "dg2-mini", onclick: () => deps.onAnswer(r.id, false) }, "ปฏิเสธ")))) : null;
    return h("div", { class: "dg2-panel" }, h("div", { class: "hd" }, h("span", null, "ปาร์ตี้"), h("small", null, "1 ถึง 4 คน")), h("div", { class: "dg2-pt" }, ...slots), reqs);
  }
  function tierBtn(d: DgwDungeon, x: DgwTier, on: boolean, click: () => void, sm = false): HTMLElement {
    const low = S.me.level < x.lv;
    return h("button", { class: `dg2-df${sm ? " sm" : ""}${low ? " low" : ""}`, "aria-pressed": String(on), title: `${d.name} ระดับ${x.label} · ต้อง Lv.${x.lv}+${low ? " (เลเวลไม่ถึง)" : ""}`, style: { backgroundImage: `url(${A}/ui/${DF[x.key] ?? "df1"}.webp)` }, onclick: click },
      h("span", { class: "t" }, x.label), h("span", { class: "v" }, `Lv.${x.lv}`), low ? h("span", { class: "lk" }, "🔒") : null);
  }
  function goButton(d: DgwDungeon, t: DgwTier): HTMLElement {
    if (!S.inLobby) return h("button", { class: "dg2-go", onclick: () => deps.onWarp() }, "เข้าดันเจี้ยน");   // นอกล็อบบี้: วาปไปล็อบบี้เสมอ (แม้เลเวลไม่ถึง)
    let why = "";
    if (d.tag === "soon") return h("button", { class: "dg2-go", disabled: true }, "เร็วๆ นี้");   // ยังไม่มีบอสในเกม (แพ็ก v3)
    if (d.rb && (S.rb ?? 0) < d.rb) why = `ต้องจุติครั้งที่ ${d.rb}`;   // สระอโนดาต: จุติ 1 (server ตรวจซ้ำ)
    else if (d.id === "anodat" && S.adg !== undefined && S.adg <= 0) why = "รอบวันนี้หมดแล้ว";
    else if (DUNGEON_RUNS_LIMITED && S.left <= 0) why = "สิทธิ์วันนี้หมดแล้ว";
    else if (!amLeader()) why = "รอหัวหน้าเริ่ม";
    else if (S.me.level < t.lv) why = `ต้อง Lv.${t.lv}`;
    return h("button", { class: "dg2-go", disabled: !!why, onclick: () => deps.onStart(d.id, t.key) }, why || `เริ่มดันเจี้ยน (${t.label})`);
  }
  function tabEnter(): HTMLElement {
    const d = dg(), t = tierOf(d);
    const list = h("div", { class: "dg2-list", role: "tablist" },
      ...deps.dungeons.map((x) => h("button", { class: "dg2-card", role: "tab", "aria-selected": String(x.id === d.id), style: { backgroundImage: `url(${x.thumb})` }, onclick: () => { U.dun = x.id; render(); } },
        h("span", { class: "n" }, x.name), h("span", { class: "l" }, `Lv.${x.tiers[0]?.lv ?? 1}+`), x.tag ? h("span", { class: `dg2-tag2 ${x.tag}` }, x.tag === "new" ? "ใหม่" : "เร็วๆ นี้") : null)),
      ...Array.from({ length: LOCKED_SLOTS }, () => h("div", { class: "dg2-card lock", "aria-disabled": "true" }, h("span", { class: "n" }, "???"), h("span", { class: "l" }, "ยังไม่เปิด"))));
    const tiers = h("div", { class: "dg2-tiers" }, ...d.tiers.map((x) => tierBtn(d, x, x.key === t.key, () => { U.tier[d.id] = x.key; render(); })));
    const hero = h("div", { class: "dg2-hero", style: { backgroundImage: `url(${d.splash})`, backgroundPosition: d.fp ?? "50% 25%" } },
      h("h3", null, d.name),
      h("div", { class: "dg2-chips" },
        h("span", { class: "dg2-chip" }, "บอส ", h("b", null, d.boss)), ...elChips(d.el), h("span", { class: "dg2-chip" }, "ผู้เล่น ", h("b", null, "1 ถึง 4")), h("span", { class: "dg2-chip" }, "วัสดุเข้า ", h("b", null, "ไม่ต้องใช้")),
        d.pre ? h("span", { class: "dg2-chip" }, "เงื่อนไข ", h("b", null, d.pre)) : h("span", { class: "dg2-chip" }, "เควสก่อนหน้า ", h("b", null, "-")),
        ...(d.chips ? d.chips.map((c) => h("span", { class: "dg2-chip" }, c)) : [h("span", { class: "dg2-chip" }, d.exp ? "ได้ EXP จากบอส" : "ไม่ได้ EXP")])),
      tiers);
    const rw = rewardsOf(d.id, t.key, S.me.cls);
    const rewards = h("div", { class: "dg2-panel" }, h("div", { class: "hd" }, h("span", null, "รางวัล"), h("small", null, `ระดับ${t.label}`)), h("div", { class: `dg2-rw${rw.length > 8 ? " dg2-rw5" : ""}` }, ...rw.slice(0, 10).map(rewardSlot)));
    const foot = h("div", { class: "dg2-foot" },
      h("div", { class: "dg2-bar" }, h("img", { src: `${A}/ui/key.webp`, alt: "" }), "สิทธิ์วันนี้ ", h("b", null, d.id === "anodat" ? (S.adg === undefined ? "ไม่จำกัด" : `${S.adg} / ${S.adgMax ?? 3}`) : DUNGEON_RUNS_LIMITED ? `${S.left} / ${S.max}` : "ไม่จำกัด"), h("i"), "เลเวลคุณ ", h("b", null, `Lv.${S.me.level}`)),
      goButton(d, t));
    return h("div", { class: "dg2-enter" }, list, h("div", { class: "dg2-right" }, hero, h("div", { class: "dg2-boxes" }, rewards, partyBox()), foot));
  }

  // ---------- แท็บ 2: หาปาร์ตี้ ----------
  function rowButton(r: DgRoomRow): HTMLElement {
    const n = `${r.n}/${r.max}`;
    if (r.mine) return h("button", { class: "dg2-act gold", onclick: () => { if (confirm("ยุบห้องนี้? (ปาร์ตี้ยังอยู่)")) deps.onDisband(); } }, `ยุบห้อง ${n}`);
    if (r.req) return h("button", { class: "dg2-act gold", onclick: () => deps.onCancelReq() }, "ยกเลิกคำขอ");
    const why = r.n >= r.max ? `เต็ม ${n}` : S.me.level < r.min ? "เลเวลไม่ถึง" : !S.inLobby ? "อยู่นอกล็อบบี้" : hasRoom() ? "คุณมีห้องแล้ว" : S.party.length ? "อยู่ในปาร์ตี้" : "";
    return h("button", { class: "dg2-act", disabled: !!why, title: why === "อยู่นอกล็อบบี้" ? 'กด "เข้าดันเจี้ยน" เพื่อวาปไปล็อบบี้ก่อน' : undefined, onclick: () => deps.onJoin(r.id) }, why || `ขอเข้าร่วม ${n}`);
  }
  function roomRow(r: DgRoomRow): HTMLElement {
    const d = dg(r.dg ?? "mirror"), tk = r.tier ?? d.tiers.find((x) => x.label === r.diff)?.key ?? "normal";
    const want = (r.want ?? []).map((c) => DG_CLS[c]?.[1]).filter(Boolean).join(" ");
    const mem = Array.from({ length: r.max || 4 }, (_, i) => { const c = r.mcls?.[i]; return i < r.n ? h("i", { style: { background: DG_CLS[c ?? ""]?.[2] ?? "#8a6a4a" } }, clsShort(c) || "?") : h("i", { class: "e" }, "+"); });
    return h("div", { class: "dg2-row" },
      h("div", { class: "dg2-th" }, h("img", { src: d.thumb, alt: "" })),
      h("div", { class: "dg2-ri" }, h("div", { class: "nm", title: r.name }, r.name),
        h("div", { class: "mt" }, h("span", { class: `dg2-tag t-${tk}` }, r.diff || tierLabel(tk)), h("span", null, d.name), "·", h("span", null, `♛ ${r.mine ? "คุณ" : r.ld} Lv.${r.lv}`),
          want ? h("span", null, `· หา ${want}`) : null, r.priv && r.priv !== "ทุกคน" ? h("span", null, `· ${r.priv}เท่านั้น`) : null, h("span", null, `· ต้อง Lv.${r.min}+`))),
      h("div", { class: "dg2-mem" }, ...mem), rowButton(r));
  }
  function tabFind(): HTMLElement {
    const f = U.f;
    const rows = S.rooms.filter((r) => r.mine || ((f.dg === "all" || (r.dg ?? "mirror") === f.dg) && (f.tier === "all" || r.tier === f.tier) && (!f.ok || (S.me.level >= r.min && r.n < r.max))));
    const sel = h("select", { "aria-label": "ระดับ", onchange: (e: Event) => { U.f.tier = (e.target as HTMLSelectElement).value; render(); } },
      ...["all", ...DG_TIER_ORDER].map((k) => { const o = h("option", { value: k }, k === "all" ? "ทุกระดับ" : tierLabel(k)); if (k === f.tier) o.selected = true; return o; }));
    const mkWhy = !S.inLobby ? "อยู่นอกล็อบบี้" : hasRoom() ? "มีห้องแล้ว" : inParty() && !amLeader() ? "อยู่ในปาร์ตี้" : "";
    const filt = h("div", { class: "dg2-filt" },
      h("button", { class: "dg2-fc", "aria-pressed": String(f.dg === "all"), onclick: () => { U.f.dg = "all"; render(); } }, "ทุกดันเจี้ยน"),
      ...open().map((x) => h("button", { class: "dg2-fc", "aria-pressed": String(f.dg === x.id), onclick: () => { U.f.dg = x.id; render(); } }, x.name)),
      h("label", { class: "dg2-dd" }, sel),
      h("button", { class: "dg2-cb", role: "checkbox", "aria-checked": String(f.ok), onclick: () => { U.f.ok = !U.f.ok; render(); } }, h("i"), "เฉพาะห้องที่เข้าได้"),
      h("button", { class: "dg2-mk", disabled: !!mkWhy, title: mkWhy === "อยู่นอกล็อบบี้" ? "สร้างห้องได้เฉพาะในล็อบบี้ดันเจี้ยน" : undefined, onclick: () => openCreate() }, mkWhy === "มีห้องแล้ว" ? "มีห้องแล้ว" : "+ สร้างห้อง"));
    const list = h("div", { class: "dg2-rows" }, ...(rows.length ? rows.map(roomRow) : [h("div", { class: "dg2-empty" }, S.inLobby ? "ยังไม่มีห้องที่ตรงกับตัวกรอง ลองสร้างห้องเอง" : "ยังไม่มีห้องที่ตรงกับตัวกรอง")]));
    const leg = h("div", { class: "dg2-leg" }, ...CLS_IDS.map((c) => h("span", { style: { "--c": DG_CLS[c][2] } }, DG_CLS[c][1])));
    return h("div", { class: "dg2-find" }, filt, list, leg);
  }

  // ---------- แท็บ 3: สถิติ ----------
  function tabStats(): HTMLElement {
    const st = S.stats, rows = st?.rows ?? [];
    const total = rows.reduce((a, r) => a + r.n, 0);
    const top = rows.reduce((a, r) => Math.max(a, DG_TIER_ORDER.indexOf(r.tier as never)), -1);
    const bests = rows.filter((r) => r.best > 0), best = bests.length ? Math.min(...bests.map((r) => r.best)) : 0;
    const rk = st?.ranks?.[U.rankDg] ?? (st?.rank && st.rank.dg === U.rankDg ? st.rank : null);   // server ส่งอันดับครบทุกดัน (เดิมดันเดียวต่อครั้ง)
    const rd = dg(U.rankDg);
    const cards = h("div", { class: "dg2-cards" },
      h("div", { class: "dg2-sc" }, h("small", null, "เคลียร์ทั้งหมด"), h("b", null, String(total), h("small", null, " ครั้ง"))),
      h("div", { class: "dg2-sc" }, h("small", null, "ระดับสูงสุดที่ผ่าน"), h("b", null, top >= 0 ? tierLabel(DG_TIER_ORDER[top]) : "-")),
      h("div", { class: "dg2-sc" }, h("small", null, "เวลาเร็วที่สุด"), h("b", null, best ? fmtClear(best) : "-")),
      h("div", { class: "dg2-sc" }, h("small", null, `อันดับเซิร์ฟ (${rd.name})`), h("b", null, rk?.me ? `#${rk.me.rank}` : "-")));
    const tbl = h("table", { class: "dg2-tbl" }, h("thead", null, h("tr", null, h("th", null, "ดันเจี้ยน"), ...DG_TIER_ORDER.map((k) => h("th", null, tierLabel(k))))),
      h("tbody", null, ...open().map((d) => h("tr", null, h("td", null, d.name), ...DG_TIER_ORDER.map((k) => {
        const r = rows.find((x) => x.dg === d.id && x.tier === k);
        return h("td", null, r ? h("b", null, `⏱ ${fmtClear(r.best)}`) : "-", r ? h("small", null, `${r.n} ครั้ง`) : null);
      })))));
    const mine = h("div", { class: "dg2-panel" }, h("div", { class: "hd" }, h("span", null, "สถิติของฉัน"), h("small", null, "เวลาดีที่สุด · จำนวนครั้งที่เคลียร์")), h("div", { class: "dg2-sb" }, tbl,
      !rows.length ? h("div", { class: "dg2-empty" }, "ยังไม่มีสถิติ (เริ่มเก็บตั้งแต่อัปเดตนี้)") : null));
    const rr = (x: { rank: number; name: string; tier: string; ms: number; cls: string[] }, me = false) => h("div", { class: `dg2-rr${me ? " me" : ""}` },
      h("span", { class: `no${x.rank <= 3 ? ` r${x.rank}` : ""}` }, String(x.rank)),
      h("span", { class: "who" }, h("b", null, me ? "คุณ" : x.name), h("small", null, me ? `ระดับ${tierLabel(x.tier)}` : `${x.cls.map(clsShort).filter(Boolean).join(" · ") || "-"} · ${tierLabel(x.tier)}`)),
      h("span", { class: "tm" }, `⏱ ${fmtClear(x.ms)}`));
    const rankBox = h("div", { class: "dg2-panel" }, h("div", { class: "hd" }, h("span", null, "อันดับเคลียร์เร็วที่สุด"), h("small", null, "รายสัปดาห์")),
      h("div", { class: "dg2-rk dg2-sb" }, h("div", { class: "sw" }, ...open().map((d) => h("button", { class: "dg2-fc", "aria-pressed": String(d.id === U.rankDg), onclick: () => { U.rankDg = d.id; deps.onStats(d.id); render(); } }, d.name))),
        ...(rk ? rk.list.map((x) => rr(x, false)) : []), rk?.me && rk.me.rank > rk.list.length ? rr(rk.me, true) : null,
        !rk || !rk.list.length ? h("div", { class: rk ? "dg2-rr dg2-rr-none" : "dg2-empty" }, rk ? "ยังไม่มีใครเคลียร์ · เป็นคนแรกของเซิร์ฟ" : st ? "ยังไม่มีข้อมูลอันดับ" : "กำลังโหลด") : null));
    return h("div", { class: "dg2-stats" }, cards, h("div", { class: "dg2-two" }, mine, rankBox));
  }

  // ---------- กล่องสร้างห้อง ----------
  function openCreate() {
    const d0 = dg(U.f.dg !== "all" ? U.f.dg : U.dun), d = d0.tag === "soon" ? open()[0] ?? d0 : d0, t = tierOf(d);
    U.form = { dg: d.id, tier: t.key, name: "", min: t.lv, want: [], priv: "ทุกคน", auto: true };
    U.modal = "create"; render();
  }
  function createModal(): HTMLElement {
    const F = U.form, d = dg(F.dg), t = d.tiers.find((x) => x.key === F.tier) ?? d.tiers[0];
    const maxMin = Math.max(t.lv, S.me.level);
    F.min = Math.max(t.lv, Math.min(maxMin, F.min));
    const input = h("input", { class: "dg2-in", id: "dg2-fn", type: "text", maxlength: "30", placeholder: `${d.name} ${t.label}`, value: F.name, autocomplete: "off" });
    const cnt = h("div", { class: "dg2-cnt" }, `${[...F.name].length}/30`);
    const pv = h("div", { class: "dg2-pv" });
    const pvSet = () => { pv.replaceChildren("ตัวอย่าง: ", h("b", null, F.name.trim() || `${d.name} ${t.label}`), ` · ${t.label} · ต้อง Lv.${F.min}+${F.want.length ? ` · หา ${F.want.map((c) => DG_CLS[c][1]).join(" ")}` : ""}${F.priv !== "ทุกคน" ? ` · ${F.priv}เท่านั้น` : ""}`); };
    input.addEventListener("input", () => { const v = [...input.value].slice(0, 30).join(""); if (v !== input.value) input.value = v; F.name = v; cnt.textContent = `${[...v].length}/30`; pvSet(); });
    input.addEventListener("keydown", (e) => e.stopPropagation());
    pvSet();
    const setTier = (k: string) => { const x = d.tiers.find((y) => y.key === k)!; F.tier = k; F.min = x.lv; render(); };
    const m = h("div", { class: "dg2-modal", role: "dialog", "aria-label": "สร้างห้องปาร์ตี้" },
      h("div", { class: "hd" }, "สร้างห้องปาร์ตี้"), h("button", { class: "dg2-x", "aria-label": "ปิด", onclick: close }), h("div", { class: "dg2-mb" },
      h("div", { class: "dg2-fr" }, h("span", null, "ดันเจี้ยน"), h("div", { class: "row" }, ...open().map((x) => h("button", { class: "dg2-fc", "aria-pressed": String(x.id === d.id), onclick: () => { F.dg = x.id; const tt = tierOf(x); F.tier = tt.key; F.min = tt.lv; render(); } }, x.name)))),
      h("div", { class: "dg2-fr" }, h("span", null, "ระดับ"), h("div", { class: "row" }, ...d.tiers.map((x) => tierBtn(d, x, x.key === t.key, () => setTier(x.key), true)))),
      h("div", { class: "dg2-fr" }, h("label", { for: "dg2-fn" }, "ชื่อห้อง"), input), cnt,
      h("div", { class: "dg2-fr" }, h("span", null, "เลเวลขั้นต่ำ"), h("div", { class: "row" },
        h("button", { class: "dg2-step", "aria-label": "ลด", disabled: F.min <= t.lv, onclick: () => { F.min = Math.max(t.lv, F.min - 5); render(); } }, "−"),
        h("span", { class: "dg2-lv" }, `Lv.${F.min}`),
        h("button", { class: "dg2-step", "aria-label": "เพิ่ม", disabled: F.min >= maxMin, onclick: () => { F.min = Math.min(maxMin, F.min + 5); render(); } }, "+"),
        h("small", null, `(ระดับนี้ต้อง Lv.${t.lv}+)`))),
      h("div", { class: "dg2-fr" }, h("span", null, "หาอาชีพ"), h("div", { class: "row" }, ...CLS_IDS.map((c) => h("button", { class: "dg2-cls", "aria-pressed": String(F.want.includes(c)), onclick: () => { F.want = F.want.includes(c) ? F.want.filter((x) => x !== c) : [...F.want, c]; render(); } }, DG_CLS[c][1])))),
      h("div", { class: "dg2-fr" }, h("span", null, "ใครเข้าได้"), h("div", { class: "row" }, ...(["ทุกคน", "เพื่อน", "กิลด์"] as const).map((p) => h("button", { class: "dg2-fc", "aria-pressed": String(F.priv === p), onclick: () => { F.priv = p; render(); } }, p === "ทุกคน" ? p : `${p}เท่านั้น`)))),
      h("button", { class: "dg2-cb", role: "checkbox", "aria-checked": String(F.auto), onclick: () => { F.auto = !F.auto; render(); } }, h("i"), "รับเข้าห้องทันที ไม่ต้องรอหัวหน้ากดยืนยัน"),
      pv,
      h("div", { class: "dg2-mf" }, h("button", { class: "dg2-act", onclick: close }, "ยกเลิก"),
        h("button", { class: "dg2-go", disabled: S.me.level < t.lv, onclick: () => { deps.onCreate({ ...F, name: F.name.trim() }); U.modal = null; U.tab = 2; render(); } }, S.me.level < t.lv ? `ต้อง Lv.${t.lv}` : "สร้างห้อง"))));
    return h("div", { class: "dg2-scrim", onclick: (e: Event) => { if (e.target === e.currentTarget) close(); } }, m);
  }

  // ---------- กล่องเชิญเข้าปาร์ตี้ ----------
  function openInvite() {
    if (inParty() && !amLeader()) { deps.toast("เฉพาะหัวหน้าปาร์ตี้ที่เชิญได้"); return; }
    U.modal = "invite"; render();
  }
  function inviteModal(): HTMLElement {
    const d = dg(), t = tierOf(d), size = Math.max(1, S.party.length), full = size + pending().length >= 4;
    const src = U.iv.tab === "friends" ? S.friends : U.iv.tab === "guild" ? S.guild : S.nearby;
    const inP = new Set(S.party.map((m) => m.name));
    const q = U.iv.q.trim().toLowerCase();
    const people = src.filter((p) => p.name && p.name !== S.me.name && !inP.has(p.name) && (!q || p.name.toLowerCase().includes(q)))
      .sort((a, b) => Number(b.online) - Number(a.online) || (b.level ?? 0) - (a.level ?? 0)).slice(0, 60);
    const btn = (p: DgwPerson) => {
      if (U.sent.has(p.name)) return h("button", { class: "dg2-act", disabled: true }, "ส่งแล้ว");
      if (!p.online) return h("button", { class: "dg2-act", disabled: true }, "ออฟไลน์");
      if (p.level !== undefined && p.level < t.lv) return h("button", { class: "dg2-act", disabled: true }, "เลเวลไม่ถึง");
      if (full) return h("button", { class: "dg2-act", disabled: true }, "ปาร์ตี้เต็ม");
      return h("button", { class: "dg2-act", onclick: () => { if (deps.onInvite(p.name)) { U.sent.set(p.name, Date.now()); deps.toast(`ส่งคำเชิญถึง ${p.name} แล้ว`); render(); setTimeout(() => { if (!ov.hidden) render(); }, 30_500); } } }, "เชิญ");
    };
    const rows = people.length ? people.map((p) => h("div", { class: `dg2-ivr${p.online ? "" : " off"}` },
      h("span", { class: "av" }, ...avatar(p.id), h("span", { class: `dot${p.online ? " on" : ""}` })),
      h("span", { class: "who" }, h("b", null, p.name), h("small", null, [p.cls ? DG_CLS[p.cls]?.[1] : "", p.level ? `Lv.${p.level}` : "", p.online ? "ออนไลน์" : "ออฟไลน์"].filter(Boolean).join(" · "))),
      btn(p))) : [h("div", { class: "dg2-empty" }, U.iv.tab === "nearby" ? "ไม่มีผู้เล่นอยู่ใกล้" : U.iv.tab === "guild" ? "ไม่มีสมาชิกกิลด์ให้เชิญ" : "ไม่มีเพื่อนให้เชิญ")];
    const search = h("input", { class: "dg2-in", id: "dg2-iq", type: "text", placeholder: "ค้นหาชื่อ", maxlength: "16", value: U.iv.q, autocomplete: "off" });
    search.addEventListener("keydown", (e) => e.stopPropagation());
    search.addEventListener("input", () => { U.iv.q = search.value; const pos = search.selectionStart; render(); const n = ov.querySelector<HTMLInputElement>("#dg2-iq"); n?.focus(); n?.setSelectionRange(pos, pos); });
    const m = h("div", { class: "dg2-modal dg2-iv", role: "dialog", "aria-label": "เชิญเข้าปาร์ตี้" },
      h("div", { class: "hd" }, "เชิญเข้าปาร์ตี้"), h("button", { class: "dg2-x", "aria-label": "ปิด", onclick: close }), h("div", { class: "dg2-mb" },
      h("div", { class: "dg2-ivt" }, ...([["friends", "เพื่อน"], ["guild", "กิลด์"], ["nearby", "ใกล้ตัว"]] as const).map(([k, n]) => h("button", { class: "dg2-fc", "aria-pressed": String(U.iv.tab === k), onclick: () => { U.iv.tab = k; render(); } }, n)), search),
      h("div", { class: "dg2-ivl" }, ...rows),
      h("div", { class: "dg2-ivf" }, `ปาร์ตี้ ${size}/4 · ต้อง Lv.${t.lv}+ สำหรับ${d.name} ระดับ${t.label}`)));
    return h("div", { class: "dg2-scrim", onclick: (e: Event) => { if (e.target === e.currentTarget) close(); } }, m);
  }

  // ---------- วาด ----------
  function render() {
    const keepId = ov.contains(document.activeElement) ? (document.activeElement as HTMLElement).id : "";
    const keep = [".dg2-rows", ".dg2-list", ".dg2-right", ".dg2-mb"].map((q) => ov.querySelector<HTMLElement>(q)?.scrollTop ?? 0), ovScroll = ov.scrollTop;
    win.replaceChildren(...top(), h("div", { class: "dg2-body" }, U.tab === 1 ? tabEnter() : U.tab === 2 ? tabFind() : tabStats()),
      ...(U.modal === "create" ? [createModal()] : U.modal === "invite" ? [inviteModal()] : []));
    [".dg2-rows", ".dg2-list", ".dg2-right", ".dg2-mb"].forEach((q, i) => { const e = ov.querySelector<HTMLElement>(q); if (e) e.scrollTop = keep[i]; });
    ov.scrollTop = ovScroll;
    if (keepId === "dg2-fn") ov.querySelector<HTMLInputElement>("#dg2-fn")?.focus();
  }
  function goTab(t: 1 | 2 | 3) { U.tab = t; U.modal = null; if (t === 2) deps.onRefresh(); if (t === 3) deps.onStats(U.rankDg); render(); }
  // ขนาด/พอดีจอทำด้วย CSS ล้วน (dungeonWindow.css): สูง = จอ - 24px (ไม่เกิน 980) · เนื้อหาแท็บกินที่เหลือและเลื่อนในตัว · มือถือแนวตั้งเลื่อนทั้งหน้า · แนวนอนเตี้ยพอดีจอเดียว
  ov.addEventListener("click", (e) => { if (e.target === ov) deps.onClose(); });
  ov.addEventListener("keydown", (e) => { if (e.key === "Escape") { e.stopPropagation(); if (U.modal) close(); else deps.onClose(); } });

  return {
    open(tab, dun) { ov.hidden = false; if (tab) U.tab = tab; if (dun && deps.dungeons.some((x) => x.id === dun)) { U.dun = dun; U.rankDg = dun; if (!tab) U.tab = 1; } U.modal = null; deps.onStats(U.rankDg); if (U.tab === 2) deps.onRefresh(); render(); },
    close() { ov.hidden = true; U.modal = null; },
    isOpen: () => !ov.hidden,
    set(p) {
      Object.assign(S, p);
      if (ov.hidden) return;
      const act = document.activeElement as HTMLElement | null;
      if (act && ov.contains(act) && (act.id === "dg2-fn" || act.id === "dg2-iq")) return;   // กำลังพิมพ์: ไม่วาดทับ (วาดใหม่ตอนกดปุ่มถัดไป)
      render();
    },
    state: () => S,
    tab(t) { goTab(t); },
    modal(mm) { if (mm === "create") openCreate(); else if (mm === "invite") openInvite(); else close(); },
    destroy() { ov.remove(); },
  };
}
