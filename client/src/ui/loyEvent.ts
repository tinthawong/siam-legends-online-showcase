// หน้ากิจกรรมลอยกระทงสวรรค์ 7 แท็บ (pack-20261117 05_loy_krathong_event · ภาพต้นแบบ _preview/*_pc.png)
// ข้อมูล/กติกา shared/loyEvent.ts · server ตัดสินทุกอย่าง (สุ่ม หักตั๋ว/แต้มบุญ/เหรียญ ขีดจำกัดร้าน ยอดเติม รับรางวัล) หน้านี้แสดงผล + ส่งคำขอ (reqId กันกดซ้ำ)
// เปิดจาก: ปุ่มกิจกรรม/ข่าว (main.ts "open-loy-event" detail.page) · คุยนางยักษ์นพมาศ (loy_ev npc) · CSS ui/loyEvent.css (#lkev · คลาส lk-)
import "./loyEvent.css";
import type { ClientMsg, ServerMsg } from "../../../shared/protocol";
import { ITEMS } from "../../../shared/items";
import {
  LOY_ALL_BONUS, LOY_ALL_ID, LOY_BUY_GOLD, LOY_BUY_MERIT, LOY_DAILY_TOTAL, LOY_END, LOY_EX_DAILY, LOY_FLOAT_MERIT, LOY_ITEM, LOY_MATS, LOY_MILES, LOY_MISSIONS,
  LOY_MOON_FROM, LOY_NAMEPLATES, LOY_PRIZES, LOY_RARITY_TH, LOY_RATES, LOY_SHOP, LOY_SHOP_CATS, LOY_SHOP_END, LOY_START, LOY_TITLES, LOY_TOPUP, LOY_TOPUP_FROM, LOY_WINGS,
  LOY_WSKINS, loyMatDesc, loyMsDone, loyMsProgress, loyPrizePct, loyWingStatText, type LoyFloatOut, type LoyShopCat, type LoyTitle, type LoyView,
} from "../../../shared/loyEvent";
import { LOY_CARDS, LOY_CARD_TIER_COLOR, LOY_CARD_TIER_NAME, loyCard, loyCardArt, loyCardsOfTier } from "../../../shared/loyCards";
import { TPLUS_CLASSES, TPLUS_PACK_CLASS, TPLUS_SET_NAME, TPLUS_SLOTS, tplusFullSet } from "../../../shared/tplus";
import { MONKEY_NAME, MONKEY_SPEED_PCT } from "../../../shared/mountConfig";

type LoyMsg = Extract<ServerMsg, { t: "loy_ev" | "loy_floated" | "loy_ok" | "loy_err" }>;
export interface LoyEvent { open(page?: string): void; onMsg(m: LoyMsg): void }
type Tab = "float" | "exchange" | "shop" | "missions" | "miles" | "topup" | "cards";
const TABS: [Tab, string][] = [["float", "ลอยกระทง"], ["exchange", "แลกแต้มบุญ"], ["shop", "ร้านแลก"], ["missions", "ภารกิจ"], ["miles", "รางวัลสะสม"], ["topup", "โปรเติม"], ["cards", "การ์ด"]];
const PAGE_ALIAS: Record<string, Tab> = { float: "float", exchange: "exchange", shop: "shop", missions: "missions", mission: "missions", miles: "miles", milestones: "miles", topup: "topup", cards: "cards" };

const f = (n: number) => Math.floor(n).toLocaleString("en-US");
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const UI = "/ui/loy/";
const TOK = { merit: `${UI}tok_merit.png`, coin: `${UI}tok_coin.png`, ticket: `${UI}tok_ticket.png` };
const RC = ["var(--r0)", "var(--r1)", "var(--r2)", "var(--r3)"];
const WING_COL: Record<string, string> = { leaf: "#7ad84a", lantern: "#ff8a2a", river: "#3ad0ff", moon: "#ffcf3a" };
const PACK_CLS_TH: Record<string, string> = { muay: "นักมวยไทย", twinblade: "นักดาบคู่", gun: "พลแม่นปืน", mage: "นักบุญ", shaman: "หมอผี" };
const SLOT_TH: Record<string, string> = { helm: "หมวก", armor: "ชุดเกราะ", weapon: "อาวุธ", cape: "ผ้าคลุม", boots: "รองเท้า" };
const TH_MONTH = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];
const thDate = (ms: number) => { const d = new Date(ms + 7 * 3_600_000); return `${d.getUTCDate()} ${TH_MONTH[d.getUTCMonth()]}`; };
const itemIcon = (item: string | undefined): string => { const d = item ? ITEMS[item] : undefined; return d?.eqIcon ? `/sprites/items/eq/${d.eqIcon}-96.png` : `/sprites/items/${d?.icon ?? "unknown"}-64.png`; };
/** ภาพของรางวัลตามรหัสในแพ็ก */
function keyIcon(key: string): string {
  if (key === "ticket") return TOK.ticket;
  if (key === "coin" || key === "coin3") return TOK.coin;
  if (key === "potLoy") return `${UI}potion_loy.png`;
  if (key === "monkey") return `${UI}monkey_icon.png`;
  if (key === "tbox" || key === "tbox2") return `/ui/tplus/gear/kotchasi_t${key === "tbox2" ? 2 : 1}_armor.webp`;
  if (key === "tt3") return "/ui/titles/loy_3-s.webp";
  if (key === "card1" || key === "card2") return loyCardArt(loyCardsOfTier(key === "card1" ? 1 : 2)[0].id);
  const w = LOY_WINGS.find((x) => x.id === key); if (w) return `${UI}wing_${w.img}.webp`;
  const n = LOY_NAMEPLATES.find((x) => x.id === key); if (n) return `${UI}${n.img}.webp`;
  if (key.startsWith("cd_")) return loyCardArt(key.slice(3));
  return itemIcon(LOY_ITEM[key]);
}
const nameOfItem = (item: string): string => ITEMS[item]?.name.replace(" (ผูกตัวละคร)", "") ?? item;
const iconOfItem = (item: string): string => {
  const key = Object.keys(LOY_ITEM).find((k) => LOY_ITEM[k] === item);
  return key ? keyIcon(key) : itemIcon(item);
};

export function mountLoyEvent(o: { send: (m: ClientMsg) => void; toast: (t: string) => void }): LoyEvent {
  const root = document.createElement("div");
  root.id = "lkev"; root.hidden = true;
  root.innerHTML = `<div class="lk-win" role="dialog" aria-label="ลอยกระทงสวรรค์"><div class="lk-head">ลอยกระทงสวรรค์</div><button class="lk-x" aria-label="ปิด"></button>
    <div class="lk-in"><div class="lk-top"><div class="lk-info"></div><div class="lk-purse"></div></div><div class="lk-tabs" role="tablist"></div><div class="lk-page"></div></div></div>`;
  document.body.appendChild(root);
  const $ = <T extends HTMLElement = HTMLElement>(s: string, el: ParentNode = root) => el.querySelector(s) as T;
  const inner = $(".lk-in"), page = $(".lk-page");
  let v: LoyView | null = null, tab: Tab = "float", shopCat: LoyShopCat | "all" = "all", busy = false, npcAsk = false;
  const sel = LOY_MATS.map(() => 0);
  let reqN = 0;
  const req = () => `lk${Date.now().toString(36)}${(++reqN).toString(36)}`;
  const send = (m: ClientMsg) => { busy = true; render(); o.send(m); setTimeout(() => { if (busy) { busy = false; render(); } }, 8000); };

  // ---------- ทับซ้อน ----------
  let ov: HTMLElement | null = null;
  const closeOv = () => { ov?.remove(); ov = null; mkStop(); };
  const overlay = (html: string): HTMLElement => {
    closeOv();
    ov = document.createElement("div"); ov.className = "lk-ov";
    ov.innerHTML = `<div class="lk-dlg">${html}</div>`;
    ov.addEventListener("click", (e) => { if (e.target === ov) closeOv(); });
    inner.appendChild(ov);
    ov.querySelectorAll<HTMLElement>("[data-close]").forEach((b) => { b.onclick = closeOv; });
    return ov;
  };
  const ask = (title: string, text: string, ok: string, go: () => void) => {
    const d = overlay(`<h4>${esc(title)}</h4><p>${text}</p><div class="lk-btns"><button class="lk-btn lk-red" data-close>ยกเลิก</button><button class="lk-btn" data-ok>${esc(ok)}</button></div>`);
    $<HTMLButtonElement>("[data-ok]", d).onclick = () => { closeOv(); go(); };
  };
  let toastT = 0;
  const toast = (t: string) => {
    inner.querySelector(".lk-toast")?.remove();
    const d = document.createElement("div"); d.className = "lk-toast"; d.textContent = t; inner.appendChild(d);
    clearTimeout(toastT); toastT = window.setTimeout(() => d.remove(), 2400);
  };

  // ---------- ลองใส่ปีก (ปีกนิ่ง + เรือง + ประกาย แบบหน้ากาชาปีก) ----------
  const tryOn = (start: string) => {
    let i = Math.max(0, LOY_WINGS.findIndex((w) => w.id === start || w.kind === start));
    const draw = () => {
      const w = LOY_WINGS[i], c = WING_COL[w.img];
      const spk = Array.from({ length: 14 }, (_, k) => `<i class="lk-spk" style="left:${18 + ((k * 37) % 64)}%;top:${30 + ((k * 23) % 40)}%;animation-delay:${(k * 0.17).toFixed(2)}s"></i>`).join("");
      const d = overlay(`<h4>${esc(w.name)}</h4><div class="lk-stage" style="--wc:${c}"><img class="lk-wing" src="/sprites/wings/v2/${w.kind}.png" alt=""><div class="lk-char"></div>${spk}</div>
        <p>สวมแล้ว <b style="color:#9dff7a">${loyWingStatText(w)}</b> · ใส่ได้ทีละ 1 ปีก · ปีกนิ่งไม่กระพือ</p>
        <div class="lk-btns"><button class="lk-btn lk-sm" data-p>‹ ก่อนหน้า</button><button class="lk-btn lk-red lk-sm" data-close>ปิด</button><button class="lk-btn lk-sm" data-n>ถัดไป ›</button></div>`);
      $<HTMLButtonElement>("[data-p]", d).onclick = () => { i = (i + LOY_WINGS.length - 1) % LOY_WINGS.length; draw(); };
      $<HTMLButtonElement>("[data-n]", d).onclick = () => { i = (i + 1) % LOY_WINGS.length; draw(); };
    };
    draw();
  };
  const cardDlg = (id: string) => {
    const c = loyCard(id); if (!c) return;
    overlay(`<img class="lk-bigcard" src="${loyCardArt(c.id)}" alt=""><h4 style="margin-top:10px">การ์ด${esc(c.name)} <span style="color:${LOY_CARD_TIER_COLOR[c.t]}">${"★".repeat(c.t)}</span></h4>
      <p>${esc(LOY_CARD_TIER_NAME[c.t])} · ${esc(c.st)}</p><p style="color:#d9c9a8">ที่มา: ${esc(c.src)} · ใส่ช่องการ์ดกาชา · ผูกตัวละคร</p><div class="lk-btns"><button class="lk-btn lk-red" data-close>ปิด</button></div>`);
  };
  const plateHtml = (t: LoyTitle, w: number) => {
    const [x0, y0, x1, y1] = t.box, h = w / t.ar, bh = (y1 - y0) * h, fs = Math.max(9, Math.min(bh * 0.62, ((x1 - x0) * w) / Math.max(4, t.name.length * 0.62)));
    return `<div class="lk-plate" style="width:${w}px;height:${h.toFixed(1)}px;background-image:url(/ui/titles/loy_${t.n}-${w > 300 ? "l" : "s"}.webp)"><span style="left:${x0 * 100}%;right:${(1 - x1) * 100}%;top:${y0 * 100}%;bottom:${(1 - y1) * 100}%;font-size:${fs.toFixed(1)}px">${esc(t.name)}</span></div>`;
  };
  const titleDlg = (n: number) => {
    const t = LOY_TITLES.find((x) => x.n === n)!;
    overlay(`<h4>ฉายา${esc(t.name)}</h4><div style="display:grid;place-items:center;padding:6px 0 10px">${plateHtml(t, Math.min(320, inner.clientWidth - 60))}</div><p style="color:#d9c9a8">ฉายาโชว์เหนือหัว ไม่มีค่าพลัง · เปลี่ยนได้ที่หน้าฉายา</p><div class="lk-btns"><button class="lk-btn lk-red" data-close>ปิด</button></div>`);
  };
  let mkT = 0;
  const mkStop = () => { clearInterval(mkT); mkT = 0; };
  const monkeyDlg = () => {
    const d = overlay(`<h4>สัตว์ขี่${esc(MONKEY_NAME)} (ถาวร)</h4><div class="lk-mk"></div><p>เดินเร็วขึ้น ${MONKEY_SPEED_PCT}% · ขี่ได้ทุกแมพ (กด R หรือปุ่มสัตว์ขี่)</p><div class="lk-btns"><button class="lk-btn lk-sm" data-d>หมุนทิศ</button><button class="lk-btn lk-red lk-sm" data-close>ปิด</button></div>`);
    const el = $(".lk-mk", d), ROWS = [6, 7, 8, 10, 12, 10, 8, 7];
    let dir = 0, fr = 0;
    const step = () => { const r = ROWS[dir], flip = dir > 4; el.style.backgroundPosition = `${-fr * 216}px ${-r * 216}px`; el.style.transform = flip ? "scaleX(-1)" : ""; fr = (fr + 1) % 9; };
    $<HTMLButtonElement>("[data-d]", d).onclick = () => { dir = (dir + 1) % 8; };
    step(); mkT = window.setInterval(step, 110);
  };
  /** กล่องเลือกชุด T+: ดูชุด 5 ชิ้นของแต่ละอาชีพ · pick = รับรางวัล (เลือกอาชีพแล้วยืนยัน) */
  const tboxDlg = (tier: 1 | 2, pick?: (cls: string) => void) => {
    let cur: string = TPLUS_CLASSES[0];
    const draw = () => {
      const pc = TPLUS_PACK_CLASS[cur as keyof typeof TPLUS_PACK_CLASS];
      const items = tplusFullSet(cur, tier);
      const d = overlay(`<h4>กล่องเลือกชุด T${tier}+ 1 อาชีพ${tier === 2 ? " · ตีบวก +5" : ""}</h4>
        <div class="lk-cls">${TPLUS_CLASSES.map((c) => `<button data-c="${c}" class="${c === cur ? "lk-on" : ""}">${PACK_CLS_TH[c]}</button>`).join("")}</div>
        <div class="lk-gear">${TPLUS_SLOTS.map((s, k) => `<div><img src="/ui/tplus/gear/${pc}_t${tier}_${s}.webp" alt=""><br>${esc(nameOfItem(items[k]) || SLOT_TH[s])}</div>`).join("")}</div>
        <p>ชุด${esc(TPLUS_SET_NAME[cur as keyof typeof TPLUS_SET_NAME] ?? "")} 5 ชิ้น ค่าพลังสุ่มประจำชิ้น${tier === 2 ? " · ตีบวก +5 แล้ว" : ""}</p>
        <div class="lk-btns"><button class="lk-btn lk-red" data-close>${pick ? "ยกเลิก" : "ปิด"}</button>${pick ? `<button class="lk-btn" data-ok>รับชุด${esc(PACK_CLS_TH[cur])}</button>` : ""}</div>`);
      d.querySelectorAll<HTMLButtonElement>("[data-c]").forEach((b) => { b.onclick = () => { cur = b.dataset.c!; draw(); }; });
      if (pick) $<HTMLButtonElement>("[data-ok]", d).onclick = () => { closeOv(); pick(cur); };
    };
    draw();
  };
  const preview = (key: string) => {
    if (LOY_WINGS.some((w) => w.id === key)) return tryOn(key);
    const ws = LOY_WSKINS.find((x) => x.id === key);
    if (ws) { void import("./loyWskinPreview").then((m) => m.openLoyWskinPreview(ws.kind)); return; }
    if (key.startsWith("cd_")) return cardDlg(key.slice(3));
    if (key === "monkey") return monkeyDlg();
    if (key === "tbox" || key === "tbox2") return tboxDlg(key === "tbox2" ? 2 : 1);
    if (key === "tt3") return titleDlg(3);
  };
  const PREVIEW_TEXT = (key: string): string | null => LOY_WINGS.some((w) => w.id === key) ? "ลองใส่" : LOY_WSKINS.some((x) => x.id === key) ? "ดูตัวอย่าง" : key.startsWith("cd_") ? "ดูการ์ด" : key === "monkey" ? "ดูตัวอย่าง" : key === "tbox" || key === "tbox2" ? "ดูชุด" : key === "tt3" ? "ดูฉายา" : null;

  // ---------- ส่วนหัว ----------
  const head = () => {
    const now = Date.now(), end = v?.active ? LOY_END : LOY_SHOP_END, left = Math.max(0, end - now), dd = Math.floor(left / 86_400_000), hh = Math.floor((left % 86_400_000) / 3_600_000);
    $(".lk-info").innerHTML = `กิจกรรม <b>${thDate(LOY_START)} ถึง ${thDate(LOY_END - 1)}</b> · ${now < LOY_START ? "ยังไม่เริ่ม" : left > 0 ? `${v?.active ? "เหลือ" : "ร้านแลกเหลือ"} <b>${dd}</b> วัน <b>${hh}</b> ชม.` : "จบกิจกรรมแล้ว"} · ร้านแลกเปิดถึง ${thDate(LOY_SHOP_END - 1)}<br>
      <span class="lk-moon${v?.moon ? " lk-on" : ""}">คืนวันเพ็ญ ${thDate(LOY_MOON_FROM)} 19:00 ถึง 23:00 ดรอปและแต้มบุญ ×2${v?.moon ? " · ตอนนี้!" : ""}</span>`;
    $(".lk-purse").innerHTML = `<span class="lk-pill" title="แต้มบุญ"><img src="${TOK.merit}" alt="">${f(v?.merit ?? 0)}</span><span class="lk-pill" title="เหรียญแลก"><img src="${TOK.coin}" alt="">${f(v?.coins ?? 0)}</span><span class="lk-pill" title="ตั๋วลอยกระทง"><img src="${TOK.ticket}" alt="">${f(v?.tickets ?? 0)}</span>`;
  };
  const msClaimable = () => (v ? LOY_MISSIONS.filter((m) => loyMsDone(m, v!.ms) && !v!.ms.got.includes(m.id)).length + (LOY_MISSIONS.every((m) => loyMsDone(m, v!.ms)) && !v.ms.got.includes(LOY_ALL_ID) ? 1 : 0) : 0);
  const tabsBar = () => {
    const dot: Partial<Record<Tab, boolean>> = v ? {
      missions: v.active && msClaimable() > 0, miles: v.shopOpen && (LOY_MILES.some((m) => v!.ex >= m.at && !v!.mile.includes(m.at)) || LOY_TITLES.some((t) => t.fl && v!.fl >= t.fl && !v!.tt.includes(t.id))),
      topup: v.shopOpen && v.topOk && LOY_TOPUP.some((t) => v!.top >= t.baht && !v!.topGot.includes(t.baht)),
    } : {};
    $(".lk-tabs").innerHTML = TABS.map(([k, n]) => `<button class="lk-tab${k === tab ? " lk-on" : ""}" data-t="${k}" role="tab" aria-selected="${k === tab}">${n}${dot[k] ? '<i class="lk-dot"></i>' : ""}</button>`).join("");
    root.querySelectorAll<HTMLButtonElement>(".lk-tab").forEach((b) => { b.onclick = () => { tab = b.dataset.t as Tab; page.scrollTop = 0; render(); }; });
  };

  // ---------- แท็บ ----------
  const pFloat = (): string => {
    const tk = v?.tickets ?? 0, mr = v?.merit ?? 0, off = !v?.active || busy;
    const c1 = tk > 0 ? `ใช้ตั๋ว 1 ใบ (มี ${f(tk)})` : `${LOY_FLOAT_MERIT} แต้มบุญ`;
    const t10 = Math.min(10, tk), c10 = t10 ? `ตั๋ว ${t10} + ${(10 - t10) * LOY_FLOAT_MERIT} แต้มบุญ` : `${10 * LOY_FLOAT_MERIT} แต้มบุญ`;
    const groups = [3, 2, 1, 0].map((r) => {
      const ps = LOY_PRIZES.filter((p) => p.r === r);
      return `<div class="lk-grp" style="--rc:${RC[r]}"><div class="lk-gh"><span>${LOY_RARITY_TH[r]}</span><span>รวม ${LOY_RATES[r]}%</span></div><div class="lk-gl">${ps.map((p) => {
        const pv = p.cardT ? "แตะดูการ์ด" : LOY_WINGS.some((w) => w.id === p.id) ? "แตะลองใส่" : "";
        return `<${pv ? `button data-pv="${p.id}"` : "div"} class="lk-pz"><img src="${keyIcon(p.id)}" alt=""><span>${esc(p.name)}<small>${loyPrizePct(p).toFixed(2)}%${pv ? ` · ${pv}` : ""}</small></span></${pv ? "button" : "div"}>`;
      }).join("")}</div></div>`;
    }).join("");
    return `<div class="lk-river">${[0, 1, 2, 3].map((k) => `<i class="lk-kt" style="left:${k * 6}%;animation-delay:${-k * 4}s"></i>`).join("")}</div>
      <div class="lk-sec"><div class="lk-sh"><span>ของรางวัลในกระทง</span><small>ไม่มีการันตี · ของซ้ำแตกเป็นเหรียญ</small></div><div class="lk-sb">${groups}
      <div style="text-align:center;margin-top:6px"><button class="lk-btn lk-red" data-try>✦ ลองใส่ปีกทั้ง 4 แบบ</button></div></div></div>
      <div class="lk-acts"><button class="lk-btn lk-big" data-f="1" ${off ? "disabled" : ""}>ลอย 1 ใบ<small>${c1}</small></button>
      <button class="lk-btn lk-big" data-f="10" ${off ? "disabled" : ""}>ลอย 10 ใบ<small>${c10}</small></button></div>
      <div class="lk-note">ลอยแล้วมีโอกาส 50% ได้เหรียญแลก 1 ถึง 3 เหรียญ · มีตั๋วลอยกระทงจะใช้ตั๋วก่อน${v && !v.active ? " · หมดช่วงลอยกระทงแล้ว" : ""}</div>`;
  };
  const pExchange = (): string => {
    const left = v?.exLeft ?? LOY_EX_DAILY, used = LOY_EX_DAILY - left;
    let pts = 0;
    const rows = LOY_MATS.map((m, i) => { const have = v?.mats[i] ?? 0; if (sel[i] > have) sel[i] = have; pts += sel[i] * m.pt; return `<div class="lk-mat"><img src="${UI}${m.img}.png" alt=""><div class="lk-mi">${esc(m.name)} · ${m.pt} แต้ม<small>มี ${f(have)} ชิ้น · ${esc(loyMatDesc(m))}</small></div>
      <div class="lk-step"><button data-m="${i}" data-d="-1">−</button><span>${f(sel[i])}</span><button data-m="${i}" data-d="1">+</button><button class="lk-all" data-m="${i}" data-d="all">ทั้งหมด</button></div></div>`; }).join("");
    const gain = pts * (v?.moon ? 2 : 1);
    return `<div class="lk-npc"><img src="${UI}noppamas_avatar.png" alt=""><div><b>นางยักษ์นพมาศ:</b> เก็บใบตอง ดอกไม้ ธูปเทียนจากมอนมาให้ข้า ข้าจะแปลงเป็นแต้มบุญให้เจ้าไปลอยกระทง</div></div>
      <div class="lk-sec"><div class="lk-sh"><span>วัตถุดิบในกระเป๋า</span><small>แลกได้วันละ ${f(LOY_EX_DAILY)} แต้ม · รีเซ็ต 05:00</small></div><div class="lk-sb">${rows}</div></div>
      <div class="lk-quota"><div style="display:flex;justify-content:space-between"><span>โควตาแลกวันนี้</span><b>${f(used)} / ${f(LOY_EX_DAILY)}</b></div><div class="lk-bar"><i style="width:${(100 * used) / LOY_EX_DAILY}%"></i></div></div>
      <div class="lk-row"><span style="font-size:15px">ได้แต้มบุญ <b style="color:#b21e2c">${f(gain)}</b>${v?.moon ? " (คืนวันเพ็ญ ×2)" : ""}</span><button class="lk-btn" data-ex ${!v?.active || busy ? "disabled" : ""}>แลกแต้มบุญ</button></div>
      <div class="lk-row"><span class="lk-note" style="margin:0;text-align:left">วัตถุดิบดรอปเฉพาะช่วงกิจกรรม · ซื้อแต้มบุญด้วยทองได้ ${f(LOY_BUY_GOLD)} ทอง = ${f(LOY_BUY_MERIT)} แต้ม ไม่จำกัด (มีทอง ${f(v?.gold ?? 0)})</span><button class="lk-btn lk-sm" data-buy ${!v?.active || busy || (v?.gold ?? 0) < LOY_BUY_GOLD ? "disabled" : ""}>ซื้อ ${f(LOY_BUY_MERIT)} แต้ม</button></div>`;
  };
  const pShop = (): string => {
    const cats = `<div class="lk-cats">${LOY_SHOP_CATS.map(([k, n]) => `<button class="lk-cat${k === shopCat ? " lk-on" : ""}" data-cat="${k}">${n}</button>`).join("")}</div>`;
    const grid = LOY_SHOP.filter((s) => shopCat === "all" || s.c === shopCat).map((s) => {
      const n = v?.shop[s.id] ?? 0, left = s.lim - n, pv = PREVIEW_TEXT(s.id);
      const icon = s.card ? loyCardArt(s.card) : keyIcon(s.id);
      return `<div class="lk-card"><div class="lk-ic"><img src="${icon}" alt=""></div><b>${esc(s.name)}</b>${s.wing ? `<span class="lk-st">${esc(s.desc ?? "")}</span>` : s.desc ? `<small>${esc(s.desc)}</small>` : ""}
        ${pv ? `<button class="lk-mini" data-pv="${s.id}">${pv}</button>` : ""}<span class="lk-lim">แลกได้ ${Math.max(0, left)}/${s.lim}</span>
        <button class="lk-btn lk-sm lk-price" data-buyi="${s.id}" ${!v?.shopOpen || busy || left <= 0 ? "disabled" : ""}><img src="${TOK.coin}" alt="">${f(s.price)}</button></div>`;
    }).join("");
    return `<div class="lk-sec"><div class="lk-sh"><span>ร้านแลกเหรียญ</span><small>เปิดถึง ${thDate(LOY_SHOP_END - 1)}</small></div><div class="lk-sb">${cats}<div class="lk-grid">${grid}</div></div></div>
      <div class="lk-note">ของทุกชิ้นจากร้านแลกผูกตัวละคร (ยกเว้นผ้ายันต์) · จำนวนที่แลกได้นับต่อไอดีตลอดกิจกรรม (ทุกตัวละครในไอดีรวมกัน)</div>`;
  };
  const pMissions = (): string => {
    const ms = v?.ms ?? { c: {}, got: [] }, done = LOY_MISSIONS.filter((m) => loyMsDone(m, ms)).length;
    const earned = LOY_MISSIONS.filter((m) => ms.got.includes(m.id)).reduce((a, m) => a + m.merit, 0) + (ms.got.includes(LOY_ALL_ID) ? LOY_ALL_BONUS : 0);
    const row = (id: string, icon: string, name: string, desc: string, cur: number, need: number, merit: number) => {
      const ok = cur >= need, got = ms.got.includes(id);
      return `<div class="lk-ms${got ? " lk-got" : ok ? " lk-ok" : ""}"><img src="${UI}${icon}.png" alt=""><div class="lk-mi">${esc(name)}<small>${esc(desc)}</small><div class="lk-pbar"><i style="width:${(100 * Math.min(cur, need)) / need}%"></i><span>${f(Math.min(cur, need))}/${f(need)}</span></div></div>
        <span class="lk-mr"><img src="${TOK.merit}" alt="">+${merit}</span><button class="lk-btn lk-sm" data-ms="${id}" ${got || !ok || busy || !v?.active ? "disabled" : ""}>${got ? "รับแล้ว" : ok ? "รับ" : "ยังไม่ครบ"}</button></div>`;
    };
    const n = msClaimable();
    return `<div class="lk-sec"><div class="lk-sh"><span>ภารกิจวันนี้</span><small>รวมวันละ ${LOY_DAILY_TOTAL} แต้มบุญ${v?.moon ? " · คืนวันเพ็ญรับ ×2" : ""}</small></div><div class="lk-sb">
      <div class="lk-mshead"><div class="lk-mt">ได้วันนี้ ${f(earned)} / ${LOY_DAILY_TOTAL}<small>ทำแล้ว ${done} / ${LOY_MISSIONS.length} ข้อ · รีเซ็ต 05:00</small></div><button class="lk-btn lk-sm" data-msall ${n && !busy && v?.active ? "" : "disabled"}>รับทั้งหมด (${n})</button></div>
      ${LOY_MISSIONS.map((m) => row(m.id, m.icon, m.name, m.desc, loyMsProgress(m, ms), m.target, m.merit)).join("")}
      ${row(LOY_ALL_ID, "ms_all", "ทำครบทุกภารกิจ", `ทำครบ ${LOY_MISSIONS.length} ข้อในวันเดียว`, done, LOY_MISSIONS.length, LOY_ALL_BONUS)}</div></div>`;
  };
  const pMiles = (): string => {
    const ex = v?.ex ?? 0, fl = v?.fl ?? 0;
    const nodes = LOY_MILES.map((m) => {
      const ok = ex >= m.at, got = v?.mile.includes(m.at);
      return `<div class="lk-node${ok ? " lk-ok" : ""}"><div class="lk-ring"><img src="${keyIcon(m.key)}" alt=""></div><b>${f(m.at)}</b><small>${esc(m.name)}</small>
        ${m.card ? `<button class="lk-mini" data-pv="cd_${m.card}">ดูการ์ด</button>` : ""}<button class="lk-btn lk-sm" data-mile="${m.at}" ${got || !ok || busy || !v?.shopOpen ? "disabled" : ""}>${got ? "รับแล้ว" : ok ? "รับ" : "ยังไม่ถึง"}</button></div>`;
    }).join("");
    const pw = Math.min(330, Math.max(200, page.clientWidth - 220));
    const ttls = LOY_TITLES.map((t) => {
      const cur = t.top ? v?.top ?? 0 : fl, need = t.top ?? t.fl ?? 1, ok = cur >= need, got = v?.tt.includes(t.id);
      return `<div class="lk-ttl">${plateHtml(t, pw)}<div class="lk-tinfo">${t.top ? `เติมสะสม ฿${f(need)}` : `ลอยกระทงสะสม ${f(need)} ครั้ง`}<div class="lk-bar"><i style="width:${Math.min(100, (100 * cur) / need)}%"></i></div><small>${t.top ? "฿" : ""}${f(Math.min(cur, need))}/${t.top ? "฿" : ""}${f(need)}</small></div>
        ${t.top ? `<small style="color:#ffd9a0">${got ? "รับแล้ว" : "รับจากแท็บโปรเติม"}</small>` : `<button class="lk-btn lk-sm" data-tt="${t.id}" ${got || !ok || busy || !v?.shopOpen ? "disabled" : ""}>${got ? "รับแล้ว" : ok ? "รับ" : "ยังไม่ครบ"}</button>`}</div>`;
    }).join("");
    return `<div class="lk-sec"><div class="lk-sh"><span>รางวัลสะสม</span><small>นับจากแต้มบุญที่แลกกับนางยักษ์นพมาศ</small></div><div class="lk-sb"><div class="lk-track">${nodes}</div></div></div>
      <div class="lk-note">แลกสะสมแล้ว <b>${f(ex)}</b> แต้ม · ลอยกระทงแล้ว <b>${f(fl)}</b> ครั้ง</div>
      <div class="lk-sec"><div class="lk-sh"><span>ฉายาลอยกระทง</span><small>ใส่โชว์เหนือหัว · ไม่มีค่าพลัง</small></div><div class="lk-sb">${ttls}</div></div>`;
  };
  const pTopup = (): string => {
    const top = v?.top ?? 0;
    const tiers = LOY_TOPUP.map((t) => {
      const ok = top >= t.baht, got = v?.topGot.includes(t.baht);
      const rws = t.rewards.map((r) => { const pv = PREVIEW_TEXT(r.key); return `<span class="lk-rw"><img src="${keyIcon(r.key)}" alt="">${esc(r.name)}${pv ? ` <button class="lk-mini" data-pv="${r.key}">${pv}</button>` : ""}</span>`; }).join("");
      return `<div class="lk-tier${got ? " lk-got" : ""}"><div class="lk-tb">฿${f(t.baht)}<small>เติมสะสม</small></div><div class="lk-rws">${rws}</div>
        <button class="lk-btn lk-sm" data-top="${t.baht}" ${got || !ok || busy || !v?.shopOpen || !v?.topOk ? "disabled" : ""}>${got ? "รับแล้ว" : ok ? "รับ" : `ขาด ฿${f(t.baht - top)}`}</button></div>`;
    }).join("");
    return `<div class="lk-topsum"><span>ยอดเติมสะสม ${thDate(LOY_TOPUP_FROM)} ถึง ${thDate(LOY_END - 1)}</span><b>฿${f(top)}</b></div>
      <div class="lk-sec"><div class="lk-sh"><span>โปรเติมลอยกระทง</span><small>เติมครบยอดรับได้ทุกขั้น · ขั้นละครั้งต่อไอดี</small></div><div class="lk-sb">${tiers}</div></div>
      <div class="lk-note">นับยอดเติมทองที่ชำระสำเร็จของไอดีนี้ · รับรางวัลได้ถึง ${thDate(LOY_SHOP_END - 1)} · ของเข้ากระเป๋าตัวละครที่กดรับ${v && !v.topOk ? " · ตอนนี้โหลดยอดเติมไม่ได้ ลองเปิดใหม่อีกครั้ง" : ""}</div>`;
  };
  const pCards = (): string => [1, 2, 3, 4, 5].map((t) => `<div class="lk-cgh" style="--cc:${LOY_CARD_TIER_COLOR[t]}">${"★".repeat(t)} ${LOY_CARD_TIER_NAME[t]} <small>${loyCardsOfTier(t).length} ใบ</small></div>
    <div class="lk-cards">${loyCardsOfTier(t).map((c) => `<button class="lk-cd" data-pv="cd_${c.id}"><img src="${loyCardArt(c.id)}" alt="${esc(c.name)}" loading="lazy">${esc(c.src)}</button>`).join("")}</div>`).join("")
    + `<div class="lk-note">การ์ดลอยกระทง ${LOY_CARDS.length} ใบ · ใส่ช่องการ์ดกาชา · ผูกตัวละคร · แตะการ์ดเพื่อดูใหญ่</div>`;

  const render = () => {
    if (root.hidden) return;
    head(); tabsBar();
    const keep = page.scrollTop;
    page.innerHTML = !v ? `<div class="lk-note">กำลังโหลด...</div>` : tab === "float" ? pFloat() : tab === "exchange" ? pExchange() : tab === "shop" ? pShop() : tab === "missions" ? pMissions() : tab === "miles" ? pMiles() : tab === "topup" ? pTopup() : pCards();
    page.scrollTop = keep;
  };

  // ---------- ปุ่มในหน้า (event delegation) ----------
  page.addEventListener("click", (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>("button");
    if (!b || b.disabled || !v) return;
    const d = b.dataset;
    if (d.pv) return preview(d.pv);
    if (d.try !== undefined) return tryOn("wMoon");
    if (d.f) {
      const n = d.f === "10" ? 10 : 1, tk = Math.min(n, v.tickets), need = (n - tk) * LOY_FLOAT_MERIT;
      if (v.merit < need) { toast(`แต้มบุญไม่พอ: ลอย ${n} ใบใช้ตั๋ว ${n} ใบ หรือแต้มบุญ ${f(n * LOY_FLOAT_MERIT)} (ขาด ${f(need - v.merit)}) · เก็บวัตถุดิบจากมอนแล้วแลกที่แท็บแลกแต้มบุญ`); return; }   // ผู้เล่นแจ้ง 2026-11-18 ปุ่มเทาเฉย ๆ = "กดไม่ได้"
      send({ t: "loy_float", reqId: req(), n }); return;
    }
    if (d.m !== undefined) {
      const i = Number(d.m), have = v.mats[i] ?? 0, pt = LOY_MATS[i].pt;
      const otherPts = sel.reduce((a, x, k) => a + (k === i ? 0 : x * LOY_MATS[k].pt), 0), room = Math.max(0, Math.floor((v.exLeft - otherPts) / pt));
      sel[i] = d.d === "all" ? Math.min(have, room) : Math.max(0, Math.min(have, room, sel[i] + Number(d.d)));
      render(); return;
    }
    if (d.ex !== undefined) {
      const pts = sel.reduce((a, x, k) => a + x * LOY_MATS[k].pt, 0);
      if (!pts) { toast(Math.max(0, ...v.mats) > 0 ? "เลือกวัตถุดิบที่จะแลกก่อน (กด + หรือ ทั้งหมด)" : "ยังไม่มีวัตถุดิบ เก็บใบตอง ดอกไม้ ธูปเทียนจากมอนก่อน"); return; }
      if (pts > v.exLeft) { toast(`เกินโควตาแลกวันนี้ (เหลือ ${f(v.exLeft)} แต้ม · รีเซ็ต 05:00)`); return; }
      send({ t: "loy_ex", reqId: req(), sel: [...sel] }); return; }
    if (d.buy !== undefined) { ask("ซื้อแต้มบุญ", `ใช้ทอง <b>${f(LOY_BUY_GOLD)}</b> ซื้อแต้มบุญ <b>${f(LOY_BUY_MERIT)}</b> แต้ม?`, "ซื้อ", () => send({ t: "loy_buy", reqId: req() })); return; }
    if (d.cat) { shopCat = d.cat as LoyShopCat | "all"; render(); return; }
    if (d.buyi) { const s = LOY_SHOP.find((x) => x.id === d.buyi)!; if (v.coins < s.price) { toast(`เหรียญแลกไม่พอ (มี ${f(v.coins)} ต้องใช้ ${f(s.price)}) · ได้จากการลอยกระทงและของซ้ำ`); return; } ask("แลกของ", `แลก <b>${esc(s.name)}</b> ด้วยเหรียญ <b>${f(s.price)}</b>?`, "แลก", () => send({ t: "loy_shop", reqId: req(), id: s.id })); return; }
    if (d.ms) { send({ t: "loy_claim", reqId: req(), ms: d.ms }); return; }
    if (d.msall !== undefined) { claimAll(); return; }
    if (d.mile) { send({ t: "loy_claim", reqId: req(), mile: Number(d.mile) }); return; }
    if (d.tt) { send({ t: "loy_claim", reqId: req(), tt: d.tt }); return; }
    if (d.top) {
      const t = LOY_TOPUP.find((x) => x.baht === Number(d.top))!, tb = t.rewards.find((r) => r.tbox)?.tbox;
      if (tb) tboxDlg(tb, (cls) => send({ t: "loy_claim", reqId: req(), top: t.baht, cls }));
      else send({ t: "loy_claim", reqId: req(), top: t.baht });
    }
  });
  /** รับภารกิจที่ครบทั้งหมด: ส่งทีละรายการ (server ทำทีละคำขอ) */
  let queue: string[] = [];
  const claimAll = () => {
    if (!v) return;
    queue = LOY_MISSIONS.filter((m) => loyMsDone(m, v!.ms) && !v!.ms.got.includes(m.id)).map((m) => m.id);
    if (LOY_MISSIONS.every((m) => loyMsDone(m, v!.ms)) && !v.ms.got.includes(LOY_ALL_ID)) queue.push(LOY_ALL_ID);
    next();
  };
  const next = () => { const id = queue.shift(); if (id) send({ t: "loy_claim", reqId: req(), ms: id }); };

  const showFloat = (res: LoyFloatOut[]) => {
    const coins = res.reduce((a, r) => a + r.coins, 0);
    const html = res.map((r, k) => {
      const pz = LOY_PRIZES.find((p) => p.id === r.id)!, card = r.item ? LOY_CARDS.find((c) => r.item!.includes(c.id)) : undefined;
      const name = card ? `การ์ด${card.name}` : pz.name, img = card ? loyCardArt(card.id) : keyIcon(pz.id);
      return `<div class="lk-rs" style="--rc:${RC[pz.r]};animation-delay:${k * 0.06}s"><img src="${img}" alt="">${esc(name)}${r.dup ? `<br><small style="color:#ffd86a">ซ้ำ แตกเป็นเหรียญ ${r.coins - r.bonus}</small>` : ""}${r.bonus ? `<em>+${r.bonus} เหรียญ</em>` : ""}</div>`;
    }).join("");
    overlay(`<h4>ผลการลอยกระทง ${res.length} ใบ</h4><div class="lk-res">${html}</div><p>ได้เหรียญแลกรวม <b style="color:#ffd86a">${f(coins)}</b> เหรียญ</p><div class="lk-btns"><button class="lk-btn" data-close>ตกลง</button></div>`);
  };
  const npcDlg = () => {
    if (!v) return;
    const d = overlay(`<div style="display:flex;gap:10px;align-items:center;text-align:left"><img src="${UI}noppamas_avatar.png" alt="" style="width:72px;height:72px;border-radius:50%;border:2px solid #e0b050;flex:none"><div><h4 style="margin:0 0 4px">นางยักษ์นพมาศ</h4><p style="margin:0">คืนเพ็ญเดือนสิบสองมาถึงแล้ว จะอธิษฐานขอพรริมน้ำกับข้าก่อนไหม แล้วค่อยไปลอยกระทงด้วยกัน</p></div></div>
      <div class="lk-btns"><button class="lk-btn lk-red" data-close>ดูหน้ากิจกรรม</button><button class="lk-btn" data-pray ${v.prayed || !v.active ? "disabled" : ""}>${v.prayed ? "อธิษฐานแล้ววันนี้" : "อธิษฐานรับพร"}</button></div>`);
    $<HTMLButtonElement>("[data-pray]", d).onclick = () => { closeOv(); send({ t: "loy_pray", reqId: req() }); };
  };

  const close = () => { closeOv(); root.hidden = true; clearInterval(tick); };
  $(".lk-x").onclick = close;
  root.addEventListener("click", (e) => { if (e.target === root) close(); });
  document.addEventListener("keydown", (e) => {
    if (root.hidden || e.key !== "Escape" || document.getElementById("lkwsp")) return;
    e.stopPropagation(); if (ov) closeOv(); else close();
  }, true);
  for (const ev of ["keydown", "keyup", "wheel", "pointerdown"] as const) root.addEventListener(ev, (e) => { if (ev === "keydown" && (e as KeyboardEvent).key === "Escape") return; e.stopPropagation(); });
  let tick = 0;
  const show = () => { if (root.hidden) { root.hidden = false; clearInterval(tick); tick = window.setInterval(head, 30_000); } render(); };

  return {
    open(pg) { const t = pg ? PAGE_ALIAS[pg] : undefined; if (t) tab = t; npcAsk = false; show(); o.send({ t: "loy_open" }); },
    onMsg(m) {
      if (m.t === "loy_ev") { v = m.v; if (m.npc) { npcAsk = true; tab = "exchange"; show(); npcDlg(); } else render(); return; }
      busy = false;
      if (m.t === "loy_err") { toast(m.text); render(); queue = []; return; }
      v = m.v;
      if (m.t === "loy_floated") { render(); showFloat(m.results); return; }
      render();
      const got = m.got?.length ? ` · ${m.got.slice(0, 3).map((g) => `${nameOfItem(g.item)} ×${g.count}`).join(" · ")}` : "";
      if (!queue.length) { toast(m.text + (m.got && m.got.length > 3 ? "" : got)); if (m.got && m.got.length > 3) showGot(m.text, m.got); }
      else next();
    },
  };
  function showGot(text: string, got: { item: string; count: number }[]) {
    overlay(`<h4>${esc(text)}</h4><div class="lk-res">${got.map((g) => `<div class="lk-rs" style="--rc:var(--r3)"><img src="${iconOfItem(g.item)}" alt="">${esc(nameOfItem(g.item))} ×${f(g.count)}</div>`).join("")}</div><div class="lk-btns"><button class="lk-btn" data-close>ตกลง</button></div>`);
  }
}
