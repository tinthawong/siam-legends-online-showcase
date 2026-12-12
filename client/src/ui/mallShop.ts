// ร้านทอง (ไอเทมมอลล์) — หน้าต่างตามต้นแบบ siam_gold_shop.html (2026-10-19): กรอบลายทองชุดเดียวกับสมุดเควสต์ · 3 คอลัมน์ หมวด/สินค้า/รายละเอียด
// มือถือแนวตั้ง: หมวดเลื่อนแนวนอน การ์ด 2 คอลัมน์ รายละเอียดเลื่อนขึ้นจากล่าง · มือถือแนวนอน: 3 คอลัมน์กะทัดรัด (media query ชุดเดียวกับต้นแบบ)
// ราคา/จำนวน/ซื้อได้ไหม server ตัดสินทั้งหมด (mall_open → mall_state · mall_buy → mall_ok/mall_error) · client แสดงและส่งความตั้งใจเท่านั้น
// CSS ยกจากต้นแบบ ขอบเขตใต้ #mall-ov.gs-ov และทุกคลาสขึ้นต้น gs- (กันชนคลาสกลางของ index.html) · ปุ่ม "เติมทอง" = หน้าเติมเงินเดิม (deps.openTopup)
import { CARD_DROP_PCT, CARD_DURATIONS, MALL_BOUND_TEXT, MALL_TRADABLE_TEXT, MALL_PRODUCTS, costumeByProduct, costumeFits, mallProductById, nameplateByProduct, wingByProduct, wskinByProduct, type MallProduct } from "../../../shared/mallConfig";
import { WingPreview, type CharFrameFn, type Costume } from "./wingPreview";
import { ITEMS, MALL_TRADABLE } from "../../../shared/items";
import type { ClientMsg, ServerMsg } from "../../../shared/protocol";
import { PETS, petSheetOf } from "../../../shared/petConfig";

type MallState = Extract<ServerMsg, { t: "mall_state" }>;
/** charFrame = ภาพท่ายืนของตัวเราตามทิศ (GameScene.previewFrame) ใช้ทำตัวอย่างปีก/สกินอาวุธหมุน 8 ทิศ · ไม่ส่ง = ภาพนิ่ง */
export interface MallShopDeps { send: (m: ClientMsg) => void; toast: (t: string) => void; onGold?: (g: number) => void; openTopup?: () => void; charFrame?: CharFrameFn; myName?: () => string; /** อาชีพ/เพศของตัวเรา (คอสตูมที่ซื้อได้เฉพาะอาชีพ) */ myFit?: () => { cls: string | null; gender: string | null }; /** คอสตูมที่สวมอยู่ (kind · null = ไม่สวม) */ wornCostume?: () => string | null }
export interface MallShop { open(cat?: string): void; close(): void; isOpen(): boolean; handle(m: ServerMsg): void }

const GOLD = "/ui/questbook2/gold.webp";
/** หน้าสินค้าคอสตูม: เล่นท่ายืนหายใจทิศใต้ ขยาย 2 เท่าเท่ากันทุกชุด + ปุ่มสวม/ถอด (แพ็กพระนเรศวร · ผู้ใช้สั่ง 2026-11-08 ให้ทุกคอสตูมแสดงแบบเดียวกัน) */
const COS_PREV: Record<string, { sheet: string; cell: number; row: number; frames: number; ms: number }> = {
  costume_gunner_royal: { sheet: "/sprites/class/royal/sheet.png", cell: 68, row: 14, frames: 9, ms: 200 },
  costume_dual_sword_bangrachan: { sheet: "/sprites/class/bangrachan/sheet.png", cell: 64, row: 48, frames: 9, ms: 200 },
  costume_monk: { sheet: "/sprites/class/monk/sheet.png", cell: 64, row: 11, frames: 9, ms: 200 },
  costume_muay_boran: { sheet: "/sprites/class/boran/sheet.png", cell: 64, row: 30, frames: 9, ms: 200 },   // แพ็ก: หน้าสินค้าเล่นแถว 30 (ยืนหายใจ S)
};
const cosImg = new Map<string, HTMLImageElement>();
/** รายการที่แสดง: สินค้าจริง 1 ชิ้น หรือบัตร VIP แยกตามระยะเวลา (card:7 / card:30 · ต้นแบบแสดงเป็นสินค้าคนละชิ้น) */
interface Entry { key: string; p: MallProduct; dur?: number }
const ENTRIES: Entry[] = MALL_PRODUCTS.flatMap((p): Entry[] => (p.id === "card" ? [...CARD_DURATIONS].sort((a, b) => b.d - a.d).map((d) => ({ key: `card:${d.d}`, p, dur: d.d })) : [{ key: p.id, p }]));
const CATS: { id: string; name: string; f: (e: Entry) => boolean }[] = [
  { id: "hot", name: "ยอดนิยม", f: (e) => !!e.p.hot && (e.dur === undefined || e.dur >= 30) },
  { id: "starter", name: "แพ็กเริ่มต้น", f: (e) => e.p.cat === "starter" },
  { id: "supply", name: "ของใช้เสริม", f: (e) => e.p.cat === "supply" },
  { id: "pet", name: "สัตว์เลี้ยง", f: (e) => e.p.cat === "pet" },
  { id: "mount", name: "สัตว์ขี่", f: (e) => e.p.cat === "mount" },   // ไก่ชนยักษ์ ย้ายจากหมวดคอสตูม (ผู้ใช้สั่ง 2026-11-06)
  // { id: "wing", name: "ปีก/ออร่า", ... } ซ่อนหมวด: ปีกร้านทอง 3 แบบเอาออกแล้ว (ผู้ใช้สั่ง 2026-10-25)
  { id: "wskin", name: "สกินอาวุธ", f: (e) => e.p.cat === "wskin" },
  { id: "costume", name: "คอสตูม", f: (e) => e.p.cat === "costume" },   // เปิดหมวดอีกครั้งพร้อมชุดพระ (ผู้ใช้สั่ง 2026-10-29 · ชุดครุฑยังไม่ขาย)
  { id: "nameplate", name: "กรอบชื่อ", f: (e) => e.p.cat === "nameplate" },   // ผู้ใช้สั่ง 2026-10-20
  { id: "card", name: "บัตร VIP", f: (e) => e.p.cat === "card" },
];
const ERR_TH: Record<string, string> = {
  NOT_ENOUGH_GOLD: "ทองไม่พอ", ALREADY_OWNED: "ซื้อแพ็กนี้ไปแล้ว (ครั้งเดียวต่อบัญชี)", LIMIT_REACHED: "ซื้อครบจำนวนสูงสุดแล้ว", SOON: "สินค้านี้ยังไม่เปิดขาย", BAD_QTY: "จำนวนไม่ถูกต้อง",
  UNKNOWN_PRODUCT: "ไม่พบสินค้า", NEED_MOUNT: "ซื้อได้เฉพาะคนที่มีควายศึก", WRONG_CLASS: "อาชีพของคุณซื้อคอสตูมนี้ไม่ได้", NOT_READY: "ร้านทองยังไม่เปิดใช้งาน", DISABLED: "ร้านทองปิดอยู่", BUSY: "กำลังทำรายการก่อนหน้า รอสักครู่", RATE_LIMITED: "กดเร็วเกินไป รอสักครู่", SAVE_FAILED: "บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง (ไม่หักทอง)", BAD_REQUEST: "คำขอไม่ถูกต้อง",
};
const fmt = (n: number) => n.toLocaleString("en-US");
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));

// ไอคอน SVG จากต้นแบบ (ใช้กับสินค้าที่ไม่มีภาพจริง)
const SPRITE = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
<symbol id="gs-s-box" viewBox="0 0 64 64"><path d="M32 8l22 11v26L32 56 10 45V19z" fill="#c8913f" stroke="#5a3a1a" stroke-width="3" stroke-linejoin="round"/><path d="M10 19l22 11 22-11M32 30v26" fill="none" stroke="#5a3a1a" stroke-width="3"/><path d="M21 13l22 11v8l-6-3v-4L15 16z" fill="#f0d48a" opacity=".85"/></symbol>
<symbol id="gs-s-card" viewBox="0 0 64 64"><rect x="16" y="6" width="32" height="52" rx="4" fill="#b8231a" stroke="#4a0d09" stroke-width="3" transform="rotate(-8 32 32)"/><circle cx="32" cy="32" r="9" fill="none" stroke="#ffd97a" stroke-width="3" transform="rotate(-8 32 32)"/><path d="M32 25l3 7-3 7-3-7z" fill="#ffd97a" transform="rotate(-8 32 32)"/></symbol>
<symbol id="gs-s-bag" viewBox="0 0 64 64"><path d="M14 24h36l4 32H10z" fill="#d9b98a" stroke="#5a3a1a" stroke-width="3" stroke-linejoin="round"/><path d="M22 24v-6a10 10 0 0 1 20 0v6" fill="none" stroke="#5a3a1a" stroke-width="3"/><path d="M12 38h40" stroke="#5a3a1a" stroke-width="2.5"/></symbol>
</defs></svg>`;
const svgUse = (id: string) => `<svg aria-hidden="true"><use href="#gs-s-${id}"/></svg>`;
const vipImg = (d: number) => `<img src="/ui/mall/vip-${d >= 30 ? 30 : 7}.png" alt="" style="image-rendering:pixelated">`;
/** สัตว์เลี้ยง: ท่ายืนหายใจทิศใต้ (แถว 9 ของแผ่นภาพ 44×44 · 9 เฟรม) เล่นวน */
const petArt = (p: MallProduct, s: number): string => {
  const sprite = PETS.find((d) => d.product === p.id)?.sprite;
  if (!sprite) return svgUse("box");
  const k = Math.max(1, Math.round(s / 44)), c = 44 * k, sh = petSheetOf(sprite), F = sh.frame, z = c / F;   // ขนาดเฟรมต่อสัตว์ (ลิง 48)
  return `<div class="gs-petspr" style="--c:${c}px;width:${c}px;height:${c}px;background:url(/sprites/pets/${sprite}/sheet.png) 0 ${-sh.idleSouthRow * c}px/${F * sh.cols * z}px ${F * sh.rows * z}px no-repeat"></div>`;
};
/** ไอเทมที่มีภาพต้นฉบับละเอียดใน /ui/mall/items/<icon>.png (ภาพวาดไม่ใช่ pixel art · ย่อจากแพ็กช่างตีบวก) */
const MALL_HI = new Set(["reroll-line", "reroll-lock", "yan-move-wht", "yan-move-grn", "yan-move-blu", "yan-move-pur", "yan-move-org", "yan-move-red"]);
const art = (e: Entry, s: number): string => {
  const p = e.p, it = ITEMS[p.grant[0]?.item ?? ""];
  if (p.id.startsWith("pack_") && (p.cat === "starter" || p.id === "pack_x2")) return `<img src="/ui/mall/${p.id}.png" alt="" style="image-rendering:auto">`;   // รูปแพ็กเติมเงิน (ผู้ใช้ส่ง 2026-10-21 · ถุง / หีบ / หีบทอง)
  if (p.cat === "wing") return `<img src="/ui/mall/wing-${p.id.replace("wing_", "")}.png" alt="" style="image-rendering:pixelated">`;
  if (p.cat === "pet" && p.id.startsWith("food_")) return `<img src="/sprites/items/${p.id.slice(5)}-64.png" alt="" style="image-rendering:auto">`;   // อาหารสัตว์: รูปจริง (2026-10-20)
  if (p.cat === "pet") return petArt(p, s);
  if (p.cat === "nameplate") {   // กรอบชื่อ: ภาพพิกเซล 120 px ขยายเป็นจำนวนเต็มเท่าของพิกเซลจอจริง (จอ 125% ก็คม · ผู้ใช้แจ้งว่าเบลอ 2026-10-20)
    const dpr = typeof devicePixelRatio === "number" && devicePixelRatio > 0 ? devicePixelRatio : 1;
    const k = Math.max(1, Math.floor((200 * dpr) / 120)), w = (120 * k) / dpr;   // การ์ดและช่องรายละเอียดขนาดเดียวกัน ~200 px (ขนาดเดิม · 3 เท่าล้นช่อง ผู้ใช้ไม่ชอบ 2026-10-20)
    return `<img src="/ui/nameplate/np-${p.id.replace("np_", "")}-icon.png" alt="${esc(nameplateByProduct(p.id)?.name ?? "")}" style="image-rendering:pixelated;width:${w}px;height:auto;max-width:none;flex:none">`;
  }   // กรอบชื่อ: ภาพเต็ม 120 px ขยาย 2 เท่า
  if (p.id === "card") return vipImg(e.dur ?? 30);
  if (p.cat === "supply" && it?.icon && MALL_HI.has(it.icon)) return `<img src="/ui/mall/items/${it.icon}.png" alt="" style="image-rendering:auto;width:auto;height:auto;max-width:${s}px;max-height:${s}px">`;   // ภาพต้นฉบับจากแพ็ก (ไอคอน 64 ขยายแบบพิกเซลแล้วเบลอ · ผู้ใช้แจ้ง 2026-11-01)
  if (it?.mall && it.icon && (p.cat === "supply" || p.cat === "wskin" || p.cat === "costume" || p.cat === "mount")) return `<img src="/sprites/items/${it.icon}-64.png" alt="" style="image-rendering:pixelated">`;
  if (p.cat === "supply" && it?.icon) return `<img src="/sprites/items/${it.icon}-64.png" alt="" style="image-rendering:pixelated">`;   // ของใช้ที่ได้จากที่อื่นด้วย (ยันต์รีออฟ · 2026-10-22)
  if (p.cat === "supply" && it?.eqIcon) return `<img src="/sprites/items/eq/${it.eqIcon}-96.png" alt="" style="image-rendering:pixelated">`;   // ยันต์กันลดระดับ/เสริมโชค (ภาพชุด eq)
  return svgUse(p.icon === "bag" ? "bag" : p.icon === "ticket" ? "card" : "box");
};
const G = `<img src="${GOLD}" alt="">`;
/** ตัวอย่างกรอบชื่อพร้อมชื่อเรา (ผู้ใช้ขอ 2026-10-20): ภาพซ้าย/กลาง/ขวาแบบเดียวกับในเกม (worldLabels) ขยายเป็นจำนวนเต็มเท่าของพิกเซลจอ · ไม่ใส่อักษรย่อกิลด์ */
const npPreview = (id: string, name: string): string => {
  const n = nameplateByProduct(id);
  if (!n) return "";
  const dpr = typeof devicePixelRatio === "number" && devicePixelRatio > 0 ? devicePixelRatio : 1, k = Math.max(1, Math.round(2 * dpr)) / dpr;
  const u = (x: string) => `url(/ui/nameplate/np-${n.kind}_${x}.png)`, sl = (n.cl ?? 34) * k, sr = (n.cr ?? 34) * k, h = n.h * k, pr = n.cl ? 0.9 : 0.62, ty = (n.ty ?? 0) * k;   // ชุดใหญ่: หัว/ท้ายเป็นลวดลายทั้งชิ้น ตัวหนังสือไม่ทับ (ผู้ใช้แจ้ง 2026-10-20)
  return `<div class="gs-npv" style="height:${h}px;min-width:${sl + sr + 8 * k}px;padding:${Math.max(0, 2 * ty)}px ${sr * pr}px ${Math.max(0, -2 * ty)}px ${sl * pr}px;background:${u("L")} left center/${sl}px ${h}px no-repeat border-box,${u("R")} right center/${sr}px ${h}px no-repeat border-box,${u("M")} ${sl - 1}px center/calc(100% - ${sl + sr - 2}px) 100% no-repeat border-box;font-size:${Math.round(8 * k)}px">${esc(name)}</div>`;
};

const R = "#mall-ov.gs-ov";
const CSS = `
${R}{--cream:#f9eed1;--cream2:#f6ead0;--card:#fff8e6;--ink:#3a1d12;--ink2:#7a5a40;--tan:#c9a96a;--tan2:#b8935a;--rd:#7d1812;--rd2:#a5271f;--gold:#e8b84a;--gold2:#ffd97a;--goldd:#a67a22;--jade:#2f9a52;--jade2:#46c06c;color-scheme:light;
 --fh:var(--font-ui,Sarabun),"Noto Sans Thai",Tahoma,sans-serif;--fb:var(--font-ui,Sarabun),"Noto Sans Thai",Tahoma,sans-serif;   /* ฟอนต์เดียวกับหน้าต่างอื่น (กิลด์ กระเป๋า) ผู้ใช้สั่ง 2026-10-20 · เดิมหัวข้อใช้ Pridi */
 position:fixed;inset:0;z-index:1850;display:grid;place-items:center;padding:8px max(8px,env(safe-area-inset-left,0px));background:transparent;
 color:var(--ink);font:15px/1.45 var(--fb);-webkit-font-smoothing:antialiased;letter-spacing:.01em;text-align:left}
${R}[hidden]{display:none}
${R} *{box-sizing:border-box}
${R} button{margin:0;width:auto;min-width:0;max-width:none;height:auto;text-shadow:none;letter-spacing:normal;text-transform:none;-webkit-text-stroke:0;-webkit-tap-highlight-color:transparent}
${R} button{font:inherit;color:inherit}
${R} .gs-stage{max-width:900px;margin:0 auto;position:relative}
${R} .gs-modal{--bw:72px;position:relative;border:var(--bw) solid transparent;filter:drop-shadow(0 10px 22px #0005);display:flex;flex-direction:column;height:min(640px,calc(100dvh - 84px));min-height:0}
${R} .gs-modal::after{content:"";position:absolute;inset:calc(-1*var(--bw));border:var(--bw) solid transparent;border-image:url(/ui/questbook2/frame.webp) 144 / var(--bw) round;pointer-events:none;z-index:5}
${R} .gs-in{position:relative;margin:calc(var(--bw)*-.5);border-radius:6px;background:var(--cream);overflow:hidden;flex:1;min-height:0;display:flex;flex-direction:column}
${R} .gs-hd{position:relative;flex:none;display:flex;align-items:center;gap:10px;padding:8px calc(var(--bw)*.62) 8px calc(var(--bw)*.62);min-height:56px;background:linear-gradient(180deg,#9a1c15,#7a130e);border-bottom:2px solid #5a0c08;box-shadow:inset 0 -2px 0 #c0392b55}
${R} .gs-ttl{font:700 26px/1 Pridi,serif;color:#fff3d0;text-shadow:0 2px 0 #4a0d09;white-space:nowrap}
${R} .gs-cur{margin-left:auto;display:flex;gap:8px;margin-right:46px}
${R} .gs-pill{display:inline-flex;align-items:center;gap:7px;padding:3px 16px 3px 10px;min-height:32px;border-radius:999px;background:#7a130e;border:2px solid #d8a14a;font:700 16px Pridi,serif;color:#fff3d0;font-variant-numeric:tabular-nums;box-shadow:inset 0 2px 4px #0006}
${R} .gs-pill svg,${R} .gs-pill .gs-ic{width:24px;height:24px;object-fit:contain;flex:none}
${R} .gs-x{z-index:6;position:absolute;right:calc(var(--bw)*.1);top:calc(var(--bw)*.08);width:40px;height:40px;border:0;padding:0;background:url(/ui/questbook2/close.webp) center/contain no-repeat;cursor:pointer;image-rendering:pixelated;filter:drop-shadow(0 3px 4px #0009);transition:transform .15s,filter .15s}
${R} .gs-x:hover{transform:scale(1.08) rotate(6deg);filter:brightness(1.15) drop-shadow(0 3px 4px #0009)}
${R} .gs-tabs{flex:none;display:flex;gap:6px;padding:10px 10px 8px;flex-wrap:wrap}
${R} .gs-tab{position:relative;cursor:pointer;border:1.5px solid var(--goldd);background:linear-gradient(#fff6dc,#f0d995);color:#6b2a14;border-radius:999px;padding:3px 14px;min-height:32px;font:700 14px Pridi,serif;box-shadow:0 2px 0 #a67a2299;white-space:nowrap}
${R} .gs-tab.gs-on{background:linear-gradient(#c0332a,#8a1912);border-color:#ffd97a;color:#fff;box-shadow:0 2px 0 #3a0d09}
${R} .gs-tab i{position:absolute;right:-3px;top:-3px;width:11px;height:11px;border-radius:50%;background:#ff4a3a;border:2px solid #fff3d0;animation:gsPulse 1.4s infinite}
@keyframes gsPulse{50%{transform:scale(1.25)}}
@keyframes gsGlow{50%{box-shadow:0 0 10px #ffd97a}}
${R} .gs-bar{flex:1;height:9px;border-radius:99px;background:#e4d3a4;border:1px solid #c9b07a;overflow:hidden}
${R} .gs-bar i{display:block;height:100%;background:linear-gradient(90deg,#d94a3a,#a5271f);border-radius:99px;transition:width .5s}
${R} .gs-empty{padding:20px 10px;text-align:center;color:var(--ink2);font-size:13.5px}
${R} .gs-btn{cursor:pointer;white-space:nowrap;border-radius:9px;padding:0 18px;min-height:36px;font:700 14.5px Pridi,serif;border:2px solid var(--goldd);display:inline-flex;align-items:center;justify-content:center;gap:6px;transition:.15s;background:linear-gradient(#fff6dc,#f0d48a);color:#6b2a14;box-shadow:0 2px 0 #a67a22aa}
${R} .gs-btn:hover{filter:brightness(1.06)}
${R} .gs-btn:active{transform:translateY(2px);box-shadow:none}
${R} .gs-btn.gs-pri{margin-left:auto;min-width:170px;min-height:40px;font-size:16px;border-color:var(--gold2);background:linear-gradient(#d23a2f,#8a1912);color:#fff3d0;box-shadow:0 3px 0 #3a0d09,0 0 14px #e8b84a55}
${R} .gs-btn[disabled]{cursor:not-allowed;filter:none;background:#e4d7b8;border-color:#cbb98c;color:#9a8a6a;box-shadow:none;transform:none}
${R} .gs-btn svg{width:16px;height:16px}
${R} button,${R} input{font-family:var(--fb)}
${R} .gs-modal{height:min(660px,calc(100dvh - 84px))}
${R} .gs-stage{max-width:1000px}
${R} .gs-ttl,${R} .gs-tab,${R} .gs-btn,${R} .gs-pill,${R} .gs-pn,${R} .gs-pp,${R} .gs-cn,${R} .gs-tot b,${R} .gs-bn h3,${R} .gs-dn .gs-h2,${R} .gs-bdg{font-family:var(--fh)}
${R} .gs-ttl{font-size:28px;line-height:1.35}
${R} .gs-ttl small{font:500 13px var(--fb);color:#ffd97a;margin-left:8px;letter-spacing:.02em}
${R} .gs-cur{margin-right:46px}
${R} .gs-pill .gs-add{margin-left:4px;border:0;border-radius:99px;background:linear-gradient(#ffe9a0,#e8b84a);color:#5a2a08;font:700 12.5px var(--fh);padding:2px 10px;cursor:pointer;min-height:22px}
${R} .gs-main{flex:1;min-height:0;display:grid;grid-template-columns:176px minmax(0,1fr) 290px;position:relative}
${R} .gs-cats{min-height:0;overflow-y:auto;padding:12px 10px;background:#efe0b8;border-right:2px solid var(--tan2);display:flex;flex-direction:column;gap:7px;scrollbar-width:none}
${R} .gs-cats h5{margin:0 2px 2px;font:600 12.5px var(--fb);color:var(--ink2);letter-spacing:.03em}
${R} .gs-cat{display:flex;align-items:center;gap:8px;width:100%;cursor:pointer;border:1.5px solid var(--goldd);border-radius:999px;background:linear-gradient(#fff6dc,#f0d995);color:#6b2a14;padding:4px 12px;min-height:38px;font:700 14.5px var(--fh);text-align:left;box-shadow:0 2px 0 #a67a2299;line-height:1.4}
${R} .gs-cat span{flex:1;white-space:nowrap}
${R} .gs-cat em{font:600 12px var(--fb);font-style:normal;opacity:.75}
${R} .gs-cat.gs-on{background:linear-gradient(#c0332a,#8a1912);border-color:#ffd97a;color:#fff;box-shadow:0 2px 0 #3a0d09}
${R} .gs-note{margin-top:4px;padding:8px 10px;border:1px dashed var(--tan2);border-radius:10px;font-size:12px;line-height:1.5;color:var(--ink2);background:#fbf3dc99}
${R} .gs-shop{min-width:0;min-height:0;overflow-y:auto;padding:10px 14px 14px;background:linear-gradient(#f9eed1d0,#f9eed1d0),var(--cream) url(/ui/questbook2/paper.webp) 0 0/360px 360px;scrollbar-width:thin;scrollbar-color:#b08a55 #e6d2a2}
${R} .gs-tst{padding:6px 12px;text-align:center;font:600 13.5px var(--fh);color:var(--rd);border:1.5px solid #d3b97f;border-radius:10px;background:#fff8e6;line-height:1.5}
${R} .gs-bn{margin-top:10px;display:flex;align-items:center;gap:14px;padding:12px 16px;border-radius:14px;border:2px solid #d8a14a;background:radial-gradient(120% 140% at 0 0,#b0261c,#6e100b);color:#fff3d0;box-shadow:inset 0 0 0 2px #5a0c08,0 3px 0 #3a0d09;cursor:pointer;width:100%;text-align:left;flex-wrap:nowrap}
${R} .gs-bn .gs-ic{flex:none;width:72px;height:72px;border-radius:50%;border:3px solid #e8b84a;background:radial-gradient(#d9483a,#7a130e);display:grid;place-items:center}
${R} .gs-bn .gs-ic img{width:46px;height:46px;object-fit:contain}
${R} .gs-bn .gs-tx{flex:1 1 0;min-width:0}
${R} .gs-bn .gs-tg{display:inline-block;font:700 11.5px var(--fh);background:#ffe9a8;color:#7d1812;border-radius:99px;padding:0 10px;line-height:20px}
${R} .gs-bn h3{margin:3px 0 2px;font-size:22px;line-height:1.35;color:#ffe9a8;text-shadow:0 2px 0 #3a0d09}
${R} .gs-bn small{font-size:13px;opacity:.9}
${R} .gs-bn .gs-pr{flex:none;text-align:center}
${R} .gs-bn .gs-pr b{display:flex;align-items:center;gap:6px;font:700 24px var(--fh);justify-content:center}
${R} .gs-bn .gs-pr img{width:26px;height:26px;object-fit:contain}
${R} .gs-bn .gs-btn{margin-top:4px;min-height:34px}
${R} .gs-sh{margin:14px 2px 8px;font:700 19px/1.4 var(--fh);color:var(--rd)}
${R} .gs-pg{display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:10px}
${R} .gs-p{position:relative;display:flex;flex-direction:column;text-align:left;padding:0;cursor:pointer;border:2px solid #d3b97f;border-radius:12px;background:var(--card);overflow:hidden;transition:.15s;color:inherit}
${R} .gs-p:hover{border-color:var(--gold);transform:translateY(-2px)}
${R} .gs-p.gs-on{border-color:var(--rd2);box-shadow:0 0 0 2px #a5271f44}
${R} .gs-pi{height:92px;display:grid;place-items:center;background:radial-gradient(circle at 50% 55%,#fff6d8,#f1d99a)}
${R} .gs-pi svg{width:62px;height:62px;filter:drop-shadow(0 3px 2px #5a3a1a44)}
${R} .gs-bdg{position:absolute;left:6px;top:6px;font-size:11.5px;line-height:19px;padding:0 9px;border-radius:99px;background:linear-gradient(#d23a2f,#8a1912);color:#ffe9a8;border:1px solid #ffd97a}
${R} .gs-bdg.gs-nw{background:linear-gradient(#46c06c,#2f9a52);color:#fff;border-color:#c9f5d4}
${R} .gs-pt{padding:6px 10px 6px;flex:1}
${R} .gs-pn{font-size:14.5px;line-height:1.4;font-weight:700;color:var(--ink);display:block}
${R} .gs-pd{font-size:12px;line-height:1.45;color:var(--ink2);display:block;margin-top:1px}
${R} .gs-pp{display:flex;align-items:center;gap:6px;padding:5px 10px;background:linear-gradient(#9a1c15,#7a130e);color:#fff3d0;font-size:16px;font-weight:700}
${R} .gs-pp img{width:22px;height:22px;object-fit:contain}
${R} .gs-pp span{margin-left:auto;font:500 11.5px var(--fb);opacity:.85}
${R} .gs-p.gs-soon{filter:grayscale(.6);opacity:.65;cursor:default}
${R} .gs-p.gs-soon:hover{transform:none;border-color:#d3b97f}
${R} .gs-p.gs-own .gs-pp{background:#6a8a5a}
${R} .gs-dt{min-height:0;overflow-y:auto;padding:12px 14px;border-left:2px solid var(--tan2);background:#efe0b8;display:flex;flex-direction:column;scrollbar-width:thin}
${R} .gs-dt h5{margin:0 0 6px;font:600 12.5px var(--fb);color:var(--ink2);letter-spacing:.03em}
${R} .gs-dv{height:150px;border-radius:10px;border:2px solid #d3b97f;display:grid;place-items:center;background:repeating-conic-gradient(from 0deg at 50% 60%,#fff6d8 0 8deg,#f3dc9c 8deg 16deg)}
${R} .gs-dv svg{width:96px;height:96px;filter:drop-shadow(0 4px 3px #5a3a1a55)}
${R} .gs-dn .gs-h2{margin:10px 0 2px;font-size:22px;line-height:1.4;color:var(--rd)}
${R} .gs-dn p{margin:0 0 6px;font-size:13.5px;line-height:1.55;color:#5a3a28}
${R} .gs-dn ul{margin:0 0 8px;padding:0;list-style:none;font-size:13.5px;line-height:1.7}
${R} .gs-bnd{margin:0 0 8px;padding:5px 9px;border:1px solid #c9a24a;border-radius:8px;background:#fff4d6;font-size:12.5px;line-height:1.5;color:#7a4a12}
${R} .gs-dn li::before{content:"";display:inline-block;width:7px;height:7px;background:var(--rd2);transform:rotate(45deg);margin-right:8px;vertical-align:1px}
${R} .gs-qr{display:flex;align-items:center;gap:8px;margin-top:auto;padding-top:8px}
${R} .gs-qr b{font:700 14px var(--fh)}
${R} .gs-qr .gs-st{margin-left:auto;display:flex;align-items:center;gap:6px}
${R} .gs-qr .gs-st button{width:30px;height:30px;border-radius:50%;border:2px solid var(--goldd);background:linear-gradient(#fff6dc,#f0d48a);cursor:pointer;font:700 18px/1 var(--fh);color:#6b2a14;padding:0}
${R} .gs-qr .gs-st button:disabled{opacity:.4;cursor:default}
${R} .gs-qr .gs-st span{min-width:26px;text-align:center;font:700 17px var(--fh)}
${R} .gs-tot{display:flex;align-items:center;gap:8px;margin-top:8px;padding:8px 12px;border:1.5px solid #d3b97f;border-radius:10px;background:#fffdf3;font-size:13.5px}
${R} .gs-tot b{margin-left:auto;display:flex;align-items:center;gap:6px;font-size:20px}
${R} .gs-tot img{width:24px;height:24px;object-fit:contain}
${R} .gs-lack{text-align:right;font-size:12.5px;color:#b0281e;min-height:20px;margin-top:3px;font-weight:600}
${R} .gs-dt .gs-btn{width:100%;min-height:44px;font-size:17px;margin:4px 0 0}
${R} .gs-btn.gs-pri{margin-left:0}
${R} .gs-btn.gs-bk{display:none}
${R} .gs-cfm{display:flex;gap:8px}
${R} .gs-cfm .gs-btn{flex:1}
${R} .gs-sheetx{display:none}
@media(max-width:900px) and (min-height:521px){
${R} .gs-main{grid-template-columns:150px minmax(0,1fr)}
${R} .gs-dt{position:absolute;right:0;top:0;bottom:0;width:min(300px,86%);z-index:4;transform:translateX(105%);transition:transform .3s;box-shadow:-8px 0 18px #0005}
${R} .gs-dt.gs-open{transform:none}
${R} .gs-sheetx{display:block;position:absolute;right:10px;top:8px;width:30px;height:30px;border:0;border-radius:50%;background:#7a130e;color:#fff3d0;font:700 16px/1 var(--fh);cursor:pointer;z-index:2}
${R} .gs-dt h5{padding-right:34px}
}
@media(max-width:700px) and (min-height:521px){
${R} .gs-modal{--bw:48px;height:calc(100dvh - 76px)}
${R} .gs-hd{padding:8px calc(var(--bw)*.5);min-height:48px}
${R} .gs-ttl{font-size:20px}
${R} .gs-ttl small{display:none}
${R} .gs-cur{margin-right:38px}
${R} .gs-pill{min-height:26px;font-size:13px;padding:1px 8px 1px 6px;gap:5px}
${R} .gs-pill .gs-ic{width:18px;height:18px}
${R} .gs-pill .gs-add{font-size:11.5px;padding:1px 8px}
${R} .gs-main{grid-template-columns:minmax(0,1fr);grid-template-rows:auto minmax(0,1fr)}
${R} .gs-cats{flex-direction:row;overflow-x:auto;padding:8px 10px;border-right:0;border-bottom:2px solid var(--tan2);gap:6px}
${R} .gs-cats h5,${R} .gs-note{display:none}
${R} .gs-cat{width:auto;flex:none;min-height:34px;font-size:13.5px;padding:3px 12px}
${R} .gs-cat span{flex:none}
${R} .gs-cat em{display:none}
${R} .gs-shop{padding:8px 10px 12px}
${R} .gs-pg{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
${R} .gs-pi{height:78px}
${R} .gs-pi svg{width:54px;height:54px}
${R} .gs-pn{font-size:13.5px}
${R} .gs-pd{display:none}
${R} .gs-pp{font-size:15px}
${R} .gs-pp span{display:none}
${R} .gs-bn{padding:10px 12px;gap:10px}
${R} .gs-bn .gs-ic{width:54px;height:54px}
${R} .gs-bn .gs-ic img{width:34px;height:34px}
${R} .gs-bn h3{font-size:17px}
${R} .gs-bn small{font-size:12px}
${R} .gs-bn .gs-pr{margin-left:auto}
${R} .gs-bn .gs-pr b{font-size:19px}
${R} .gs-bn .gs-btn{display:none}
${R} .gs-dt{inset:auto 0 0 0;width:auto;top:auto;max-height:82%;border-left:0;border-top:2px solid var(--tan2);border-radius:16px 16px 0 0;transform:translateY(105%)}
${R} .gs-dt.gs-open{transform:none}
${R} .gs-dv{height:96px}
${R} .gs-dv svg{width:64px;height:64px}
${R} .gs-dn .gs-h2{font-size:19px;margin-top:6px}
}
@media(max-height:520px){
${R} .gs-modal{--bw:36px;height:calc(100dvh - 48px)}
${R} .gs-hd{padding:3px calc(var(--bw)*.7);min-height:34px}
${R} .gs-ttl{font-size:16px;line-height:1.3}
${R} .gs-ttl small{display:none}
${R} .gs-cur{margin-right:30px}
${R} .gs-pill{min-height:22px;font-size:12px;padding:0 6px 0 5px}
${R} .gs-pill .gs-ic{width:16px;height:16px}
${R} .gs-pill .gs-add{font-size:10.5px;padding:0 7px;min-height:18px}
${R} .gs-x{width:26px;height:26px}
${R} .gs-main{grid-template-columns:118px minmax(0,1fr) 210px}
${R} .gs-cats{padding:6px;gap:4px}
${R} .gs-cats h5,${R} .gs-note{display:none}
${R} .gs-cat{min-height:28px;padding:1px 8px;font-size:12px}
${R} .gs-cat em{display:none}
${R} .gs-shop{padding:6px 8px 8px}
${R} .gs-tst{font-size:11.5px;padding:3px 8px}
${R} .gs-bn{margin-top:6px;padding:6px 10px;gap:8px}
${R} .gs-bn .gs-ic{width:40px;height:40px}
${R} .gs-bn .gs-ic img{width:26px;height:26px}
${R} .gs-bn h3{font-size:15px;margin:1px 0}
${R} .gs-bn small{font-size:11px}
${R} .gs-bn .gs-btn{display:none}
${R} .gs-bn .gs-pr b{font-size:16px}
${R} .gs-bn .gs-tg{font-size:10px;line-height:16px}
${R} .gs-sh{font-size:15px;margin:8px 2px 5px}
${R} .gs-pg{grid-template-columns:repeat(auto-fill,minmax(112px,1fr));gap:6px}
${R} .gs-pi{height:56px}
${R} .gs-pi svg{width:40px;height:40px}
${R} .gs-pt{padding:3px 7px}
${R} .gs-pn{font-size:12px}
${R} .gs-pd{display:none}
${R} .gs-pp{font-size:13px;padding:3px 7px}
${R} .gs-pp img{width:17px;height:17px}
${R} .gs-pp span{display:none}
${R} .gs-bdg{font-size:10px;line-height:16px;padding:0 6px}
${R} .gs-dt{padding:6px 18px 6px 10px}
${R} .gs-dt h5{display:none}
${R} .gs-dv{height:62px}
${R} .gs-dv svg{width:44px;height:44px}
${R} .gs-dn .gs-h2{font-size:15px;margin:4px 0 1px}
${R} .gs-dn p{font-size:11.5px;margin:0 0 3px;line-height:1.4}
${R} .gs-dn ul{font-size:11.5px;line-height:1.5;margin:0 0 3px}
${R} .gs-qr{padding-top:2px}
${R} .gs-qr .gs-st button{width:24px;height:24px;font-size:15px}
${R} .gs-tot{margin-top:4px;padding:3px 8px;font-size:12px}
${R} .gs-tot b{font-size:15px}
${R} .gs-tot img{width:18px;height:18px}
${R} .gs-lack{min-height:14px;font-size:11px;margin-top:1px}
${R} .gs-dt .gs-btn{min-height:32px;font-size:14px}
${R} .gs-cfm{gap:5px}
${R} .gs-cfm .gs-btn{padding:0 4px;font-size:13px}
}
${R} .gs-stage{width:min(1000px,100%);margin:0}
${R} .gs-modal{height:min(660px,calc(100dvh - 40px))}
${R} .gs-npv{display:flex;align-items:center;justify-content:center;box-sizing:border-box;max-width:96%;white-space:nowrap;overflow:hidden;image-rendering:pixelated;color:#fff;font-weight:700;line-height:1;text-shadow:1.5px 0 #1b0f08,-1.5px 0 #1b0f08,0 1.5px #1b0f08,0 -1.5px #1b0f08}
${R} .gs-pi img,${R} .gs-dv img{height:62px;max-width:90%;width:auto;object-fit:contain;filter:drop-shadow(0 3px 2px #5a3a1a44)}
${R} .gs-dv img{height:96px}
${R} .gs-pp img,${R} .gs-tot img,${R} .gs-bn .gs-pr img{filter:none}
${R} .gs-off{padding:60px 20px;text-align:center;font:700 20px var(--fh);color:var(--rd)}
${R} .gs-off small{display:block;font:400 15px var(--fb);color:#5a3a28}
@keyframes gs-petbreath{to{background-position-x:calc(var(--c) * -9)}}
${R} .gs-petspr{image-rendering:pixelated;animation:gs-petbreath 1.1s steps(9) infinite}
${R} .ml-wp{display:flex;align-items:center;justify-content:center;gap:6px;width:100%;height:100%}
${R} .ml-wp canvas{height:140px;width:auto;image-rendering:pixelated;touch-action:pan-y;cursor:grab}
${R} .ml-wp .pill.round{flex:none;width:30px;height:30px;padding:0;border-radius:50%;border:2px solid var(--goldd);background:linear-gradient(#fff6dc,#f0d48a);color:#6b2a14;font:700 18px/1 var(--fh);display:inline-flex;align-items:center;justify-content:center;box-shadow:none;cursor:pointer}
${R} .gs-dv{position:relative;overflow:hidden;flex:none}
${R} .gs-dv canvas.ml-cp{max-height:100%;width:auto;image-rendering:pixelated}   /* ไม่ให้กล่องตัวอย่างหดเมื่อรายละเอียดยาว (ตัวละครถูกตัด) */
${R} .gs-dt>*{flex-shrink:0}
${R} .ml-wp canvas{max-height:calc(100% - 8px)}
@media(max-width:700px) and (min-height:521px){${R} .gs-modal{height:calc(100dvh - 24px)} ${R} .ml-wp canvas{height:90px} ${R} .gs-pi img{height:54px} ${R} .gs-dv img{height:64px}}
@media(max-height:520px){${R}{padding:4px} ${R} .gs-modal{height:calc(100dvh - 14px)} ${R} .gs-pi img{height:40px} ${R} .gs-dv img{height:44px} ${R} .ml-wp canvas{height:58px} ${R} .ml-wp .pill.round{width:22px;height:22px;font-size:14px}}
`;

export function mountMallShop(deps: MallShopDeps): MallShop {
  if (!document.getElementById("mall-css")) {
    const st = document.createElement("style"); st.id = "mall-css"; st.textContent = CSS; document.head.appendChild(st);
    const d = document.createElement("div"); d.innerHTML = SPRITE; document.body.appendChild(d.firstElementChild!);
  }
  const ov = document.createElement("div"); ov.id = "mall-ov"; ov.className = "gs-ov"; ov.hidden = true; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-label", "ร้านทอง");
  document.body.appendChild(ov);
  let ms: MallState | null = null, cat = "hot", sel = "pack", qty = 1, busy: string | null = null, err = "", cf = false, sheetOpen = false;
  let seq = 0;
  const wp = deps.charFrame ? new WingPreview(deps.charFrame) : null;
  const entry = (key: string): Entry => ENTRIES.find((e) => e.key === key) ?? ENTRIES[0];
  const costumeOf = (id: string): Costume | null => {
    const w = wingByProduct(id), k = wskinByProduct(id);
    return w ? { type: "wing", kind: w.kind as "crystal" | "angel" | "phoenix" } : k ? { type: "wskin", kind: k.kind } : null;
  };
  /** ปีก/สกินอาวุธที่เลือกอยู่: ใส่ตัวอย่างหมุนได้ลงกล่องรายละเอียด · ทำไม่ได้ = ภาพนิ่งเดิม */
  const attachPreview = () => {
    const c = costumeOf(entry(sel).p.id);
    if (!wp || !c || !wp.ready(c)) return;
    const host = ov.querySelector<HTMLElement>("[data-wprev]");
    if (!host) return;
    wp.setCostume(c);
    wp.mount(host);
  };

  const counts = () => ms?.counts ?? {};
  const owned = (p: MallProduct) => !!p.once && (counts()[p.id] ?? 0) >= 1;
  const priceOf = (e: Entry) => (e.p.id === "card" ? (CARD_DURATIONS.find((d) => d.d === e.dur) ?? CARD_DURATIONS.find((d) => d.best) ?? CARD_DURATIONS[0]).p : e.p.price);
  const gold = () => ms?.gold ?? 0;
  const listOf = (c: string) => ENTRIES.filter((CATS.find((x) => x.id === c) ?? CATS[0]).f);
  const maxQtyOf = (p: MallProduct) => (p.once || p.id === "card" ? 1 : p.maxQty);
  const nameOf = (e: Entry) => (e.p.id === "card" ? `บัตร VIP ${e.dur} วัน` : e.p.name);
  const shortOf = (e: Entry) => (e.p.id === "card" ? (e.dur ?? 30) >= 30 ? "EXP +20% และของขวัญรายวัน" : "ทดลองสิทธิ VIP" : e.p.short);
  const linesOf = (e: Entry) => (e.p.id === "card" ? [`EXP +20% นาน ${e.dur} วัน`, `ดรอป +${CARD_DROP_PCT}% (ไม่มีผลในดันเจี้ยน)`, "มีสัตว์เลี้ยงให้ใช้ตลอดอายุ", "ของขวัญรายวัน 1 กล่อง (ยาแดง 20 · ยาฟ้า 20) ส่งเข้าจดหมาย", "วาปฟรีทั่วแมพ ไม่เสียเบี้ย", "ต่ออายุซ้อนได้ ไม่เสียวันที่เหลือ"] : e.p.lines);
  const stateOf = (e: Entry): { label: string; can: boolean } => {
    const p = e.p;
    if (!ms?.ready) return { label: "ยังไม่เปิดใช้งาน", can: false };
    if (p.soon) return { label: "เร็ว ๆ นี้", can: false };
    if (owned(p)) return { label: "ซื้อแล้ว ✓", can: false };
    const cos = costumeByProduct(p.id), fit = deps.myFit?.();
    if (cos?.buyOnlyFit && fit && !costumeFits(cos, fit.cls, fit.gender)) return { label: `เฉพาะ${cos.fitText}`, can: false };   // พระนเรศวร: ซื้อได้เฉพาะนักปืน (server ตรวจซ้ำ)
    if (p.limit !== undefined && (counts()[p.id] ?? 0) >= p.limit) return { label: "ซื้อครบแล้ว", can: false };
    if (p.daily !== undefined && (counts()[p.id] ?? 0) >= p.daily) return { label: "วันนี้ซื้อแล้ว · รีเที่ยงคืน", can: false };
    if (gold() < priceOf(e) * Math.min(qty, maxQtyOf(p))) return { label: "ทองไม่พอ", can: false };
    return { label: "ซื้อเลย", can: true };
  };
  const sheet = () => matchMedia("(max-width:900px) and (min-height:521px)").matches;

  const cardHtml = (e: Entry) => {
    const p = e.p, own = owned(p);
    const badge = p.soon ? `<span class="gs-bdg">เร็ว ๆ นี้</span>` : p.hot ? `<span class="gs-bdg">ขายดี</span>` : "";
    return `<button type="button" class="gs-p${p.soon ? " gs-soon" : ""}${e.key === sel ? " gs-on" : ""}${own ? " gs-own" : ""}" data-p="${e.key}">${badge}<span class="gs-pi">${art(e, 62)}</span><span class="gs-pt"><span class="gs-pn">${esc(nameOf(e))}</span><span class="gs-pd">${esc(shortOf(e))}</span></span><span class="gs-pp">${G}${priceOf(e) ? fmt(priceOf(e)) : "ฟรี"}<span>${own ? "ซื้อแล้ว" : "ดูรายละเอียด"}</span></span></button>`;
  };

  const shopHtml = () => {
    if (ms && !ms.ready) return `<div class="gs-off">ร้านทองยังไม่เปิดใช้งาน<small>กลับมาใหม่เร็ว ๆ นี้</small></div>`;
    const c = CATS.find((x) => x.id === cat) ?? CATS[0], pack = entry("pack");
    const banner = cat === "hot" ? `<button type="button" class="gs-bn" data-p="pack"><span class="gs-ic">${G}</span><span class="gs-tx"><span class="gs-tg">ซื้อได้ครั้งเดียวต่อบัญชี</span><h3>${esc(pack.p.name)}</h3><small>${esc(pack.p.lines.join(" · "))}</small></span><span class="gs-pr"><b>${G}${fmt(pack.p.price)}</b><span class="gs-btn">ดูรายละเอียด</span></span></button>` : "";
    return `<div class="gs-tst">ช่วงทดสอบ: เมื่อเปิด CBT หรือ OBT จะคืนทองให้เต็มจำนวน</div>${banner}<div class="gs-sh">${esc(c.name)}</div><div class="gs-pg">${listOf(cat).map(cardHtml).join("")}</div>`;
  };

  const detailHtml = () => {
    const e = entry(sel), p = e.p, q = Math.min(qty, maxQtyOf(p)), tot = priceOf(e) * q, st = stateOf(e), lack = tot - gold(), own = owned(p);
    const qr = maxQtyOf(p) > 1 ? `<div class="gs-qr"><b>จำนวน</b><div class="gs-st"><button type="button" data-dec ${q <= 1 ? "disabled" : ""} aria-label="ลด">−</button><span>${q}</span><button type="button" data-inc ${q >= maxQtyOf(p) ? "disabled" : ""} aria-label="เพิ่ม">+</button></div></div>` : `<div class="gs-qr"></div>`;
    const lackTx = err || (ms?.ready && !p.soon && !own && lack > 0 ? `ขาดอีก ${fmt(lack)} ทอง` : "");
    const cos = costumeByProduct(p.id), fit = deps.myFit?.(), worn = !!cos && deps.wornCostume?.() === cos.kind;
    const wear = own && cos && COS_PREV[p.id] ? (fit && !costumeFits(cos, fit.cls, fit.gender) ? `<button type="button" class="gs-btn" disabled>เฉพาะ${esc(cos.fitText)}</button>` : `<button type="button" class="gs-btn gs-pri" data-wear>${worn ? "ถอดคอสตูม" : "สวมคอสตูม"}</button>`) : "";   // แพ็กพระนเรศวร: หน้าสินค้ามีปุ่มสวม/ถอด
    const btn = wear || !st.can ? wear || `<button type="button" class="gs-btn" disabled>${esc(st.label)}</button>`
      : cf ? `<div class="gs-cfm"><button type="button" class="gs-btn" data-cn ${busy ? "disabled" : ""}>ยกเลิก</button><button type="button" class="gs-btn gs-pri" data-ok ${busy ? "disabled" : ""}>${busy ? "กำลังซื้อ…" : "ยืนยันซื้อ"}</button></div>`
      : `<button type="button" class="gs-btn gs-pri" data-by>ซื้อเลย</button>`;
    return `<button type="button" class="gs-sheetx" data-sx aria-label="ปิด">×</button><h5>รายละเอียดสินค้า</h5><div class="gs-dv"${costumeOf(p.id) ? " data-wprev" : ""}>${p.cat === "nameplate" ? npPreview(p.id, deps.myName?.() || "ชื่อตัวละคร") : COS_PREV[p.id] ? `<canvas class="ml-cp" data-cprev="${esc(p.id)}" width="${COS_PREV[p.id].cell}" height="${COS_PREV[p.id].cell}" style="height:${COS_PREV[p.id].cell * 2}px" aria-label="${esc(p.name)}"></canvas>` : art(e, 96)}</div><div class="gs-dn"><div class="gs-h2">${esc(nameOf(e))}</div><p>${esc(p.desc)}</p><ul>${linesOf(e).map((l) => `<li>${esc(l)}</li>`).join("")}</ul><div class="gs-bnd">${esc(p.grant.length && p.grant.every((g) => MALL_TRADABLE(g.item)) ? MALL_TRADABLE_TEXT : MALL_BOUND_TEXT)}</div></div>
      ${qr}<div class="gs-tot">รวมทั้งหมด<b>${G}${fmt(tot)}</b></div><div class="gs-lack">${esc(lackTx)}</div>${btn}`;
  };

  const render = () => {
    if (ov.hidden) return;
    const keep = ov.querySelector<HTMLElement>(".gs-shop")?.scrollTop ?? 0, keepC = ov.querySelector<HTMLElement>(".gs-cats")?.scrollLeft ?? 0;
    ov.innerHTML = `<div class="gs-stage"><div class="gs-modal"><div class="gs-in">
      <header class="gs-hd"><div class="gs-ttl">ร้านทอง<small>ไอเทมมอลล์ · ใช้ทองซื้อของพิเศษ</small></div>
        <div class="gs-cur"><span class="gs-pill"><img class="gs-ic" src="${GOLD}" alt="ทอง"><span>${fmt(gold())}</span><button type="button" class="gs-add" data-topup>เติมทอง</button></span></div>
        <button type="button" class="gs-x" data-close aria-label="ปิด"></button></header>
      <div class="gs-main"><nav class="gs-cats"><h5>หมวดสินค้า</h5>${CATS.map((c) => `<button type="button" class="gs-cat${cat === c.id ? " gs-on" : ""}" data-c="${c.id}"><span>${c.name}</span><em>${listOf(c.id).length}</em></button>`).join("")}<div class="gs-note">ทองได้จากการเติมเงินเท่านั้น ของในร้านนี้ไม่ใช่ของที่ทำให้เก่งกว่าคนอื่นโดยตรง · ของผูกตัวละคร ลงตลาด/เทรดไม่ได้ ยกเว้นบัตร x2 EXP/ดรอป</div></nav>
      <section class="gs-shop">${shopHtml()}</section><aside class="gs-dt${sheetOpen ? " gs-open" : ""}">${detailHtml()}</aside></div>
    </div></div></div>`;
    const s = ov.querySelector<HTMLElement>(".gs-shop"); if (s) s.scrollTop = keep;
    const c = ov.querySelector<HTMLElement>(".gs-cats"); if (c) c.scrollLeft = keepC;
    attachPreview();
    attachCosPreview();
  };
  /** ภาพตัวอย่างคอสตูม: เล่นท่ายืนหายใจวนจากแผ่นคอสตูม จนกว่าผืนผ้าใบหลุดจากหน้า (render ใหม่/ปิดร้าน) */
  const attachCosPreview = () => {
    const cv = ov.querySelector<HTMLCanvasElement>("canvas[data-cprev]"), d = cv ? COS_PREV[cv.dataset.cprev ?? ""] : undefined;
    if (!cv || !d) return;
    let im = cosImg.get(d.sheet);
    if (!im) { im = new Image(); im.src = d.sheet; cosImg.set(d.sheet, im); }
    const g = cv.getContext("2d"); if (!g) return;
    g.imageSmoothingEnabled = false;
    const t0 = performance.now();
    const tick = () => {
      if (!cv.isConnected) return;
      if (im!.complete && im!.naturalWidth) { const f = Math.floor((performance.now() - t0) / d.ms) % d.frames; g.clearRect(0, 0, d.cell, d.cell); g.drawImage(im!, f * d.cell, d.row * d.cell, d.cell, d.cell, 0, 0, d.cell, d.cell); }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };

  const doBuy = () => {
    const e = entry(sel), p = e.p;
    if (busy || !stateOf(e).can) return;
    busy = `mb${Date.now().toString(36)}${(++seq).toString(36)}`; err = "";
    const q = Math.min(qty, maxQtyOf(p));
    deps.send({ t: "mall_buy", product: p.id, ...(q > 1 ? { qty: q } : {}), ...(p.id === "card" ? { dur: e.dur ?? 30 } : {}), reqId: busy });
    render();
    window.setTimeout(() => { if (busy) { busy = null; err = "เซิร์ฟเวอร์ไม่ตอบ ลองใหม่อีกครั้ง"; render(); } }, 10_000);
  };

  ov.addEventListener("click", (ev) => {
    const t = (ev.target as HTMLElement).closest<HTMLElement>("[data-close],[data-topup],[data-c],[data-p],[data-by],[data-ok],[data-cn],[data-inc],[data-dec],[data-sx],[data-wear]");
    if (!t) { if (ev.target === ov) close(); return; }
    if (t.hasAttribute("data-close")) { close(); return; }
    if (t.hasAttribute("data-topup")) { deps.openTopup?.(); return; }
    if (t.dataset.c) { cat = t.dataset.c; cf = false; err = ""; qty = 1; sel = (listOf(cat)[0] ?? ENTRIES[0]).key; render(); const s = ov.querySelector<HTMLElement>(".gs-shop"); if (s) s.scrollTop = 0; return; }
    if (t.dataset.p) { sel = t.dataset.p; qty = 1; cf = false; err = ""; sheetOpen = sheet(); render(); return; }
    if (t.hasAttribute("data-sx")) { sheetOpen = false; ov.querySelector(".gs-dt")?.classList.remove("gs-open"); return; }
    if (t.hasAttribute("data-inc")) { qty = Math.min(qty + 1, maxQtyOf(entry(sel).p)); cf = false; render(); return; }
    if (t.hasAttribute("data-dec")) { qty = Math.max(qty - 1, 1); cf = false; render(); return; }
    if (t.hasAttribute("data-by")) { if (stateOf(entry(sel)).can) { cf = true; err = ""; } render(); return; }
    if (t.hasAttribute("data-cn")) { if (!busy) { cf = false; render(); } return; }
    if (t.hasAttribute("data-ok")) doBuy();
    if (t.hasAttribute("data-wear")) { const c = costumeByProduct(entry(sel).p.id); if (c) { deps.send({ t: "use", item: c.item }); window.setTimeout(render, 400); } }   // สวม/ถอดคอสตูม (server ตัดสิน · ข้อความ costume กลับมาแล้ว render ใหม่)
  });
  addEventListener("keydown", (e) => { if (e.key === "Escape" && !ov.hidden) { if (cf && !busy) { cf = false; render(); } else if (!busy) close(); } });

  function open(c?: string) { const cd = c ? CATS.find((x) => x.id === c) : undefined, first = cd ? ENTRIES.find(cd.f) : undefined; if (cd && first) { cat = cd.id; sel = first.key; } ov.hidden = false; err = ""; cf = false; sheetOpen = false; render(); deps.send({ t: "mall_open" }); }   // c = เปิดที่หมวดนี้ (ป้าย VIP → หมวดบัตร VIP)
  function close() { ov.hidden = true; ov.innerHTML = ""; cf = false; }
  function handle(m: ServerMsg) {
    if (m.t === "mall_state") { ms = m; deps.onGold?.(m.gold); render(); }
    else if (m.t === "mall_ok") {
      busy = null; cf = false;
      const p = mallProductById(m.product);
      deps.toast(`ซื้อ “${p?.name ?? "สินค้า"}”${m.qty > 1 ? ` ×${m.qty}` : ""} แล้ว ไอเทมส่งเข้ากระเป๋า`);
      if (ms) { ms = { ...ms, gold: m.gold, counts: { ...ms.counts, [m.product]: (ms.counts[m.product] ?? 0) + m.qty } }; deps.onGold?.(m.gold); }
      qty = 1; if (sheet()) sheetOpen = false; render();
    } else if (m.t === "mall_error") {
      busy = null; cf = false; err = ERR_TH[m.code] ?? "ซื้อไม่สำเร็จ";
      if (ov.hidden) deps.toast(err);
      render();
    }
  }
  return { open, close, isOpen: () => !ov.hidden, handle };
}
