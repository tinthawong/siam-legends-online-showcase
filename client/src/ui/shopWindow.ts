// หน้าต่างร้านค้าแม่ค้ายา (ดีไซน์ artifact 2F42pRitj16Niju6dU8W2C: กรอบรักแดง-ทอง · ซื้อ/ขาย · รายการ + ตะกร้า · มือถือแบบรายการเดียว + แถบตะกร้าล่าง)
// server ตัดสินทุกอย่าง (เบี้ย/ระยะ/จำนวน/ราคา) ที่นี่แค่ส่งความตั้งใจ shop_buy / shop_sell ทีละรายการตามลำดับ แล้วรอผลทีละคำขอ (reqId)
// เรียกจาก classUi.showShop เมื่อ npc = แม่ค้ายา · ภาพ ui/shop/{cowrie,gold,empty,scroll,close}.png จากดีไซน์
import { MAX_BUY, maxBuyOf } from "../../../shared/constants";
import { isLocked } from "../itemLock";
import { QUALITY_GLOW, QUALITY_NAMES } from "../../../shared/gearRoll";
import { ITEMS, slotIcon } from "../../../shared/items";
import { EQUIP } from "../../../shared/equipment";
import { isPuroiAmulet } from "../../../shared/puroiAmulets";
import { isChalawanGear } from "../../../shared/chalawanGear";
import { isWbw } from "../../../shared/worldBossWeapons";
import { BOSS_DROP_DEFS } from "../../../shared/bossDropItems";
import { petFoodIcon, petFoodById } from "../../../shared/petSystemConfig";
import { SHOP_ERROR_TH } from "../../../shared/classErrors";
import type { ClientMsg, PlayerStats, ServerMsg } from "../../../shared/protocol";

type ShopOpen = Extract<ServerMsg, { t: "shop_open" }>;
type ShopResult = Extract<ServerMsg, { t: "shop_ok" | "shop_error" | "shop_sold" }>;
export interface ShopWindowDeps { send(m: ClientMsg): void; toast(t: string): void; stats(): PlayerStats | null; gold(): number }
export interface ShopWindow { show(m: ShopOpen): void; result(m: ShopResult): void; close(): void; isOpen(): boolean }

type Tab = "buy" | "sell";
interface Row { q?: number; key: string; item: string; name: string; cat: "use" | "mat" | "eq"; type: string; price: number; have: number; cap: number; payload: { item: string; inst?: string }; minLevel?: number; lv?: number; enh?: number }
/** อุปกรณ์มีค่า (สีแดง หรือ ตีบวกแล้ว): ปุ่มขายรวด/ขายตามเลเวลไม่เลือกให้ ต้องกดเลือกเองทีละชิ้น + ถามยืนยันก่อนขาย (ผู้เล่นแจ้ง 2026-11-06 อาวุธแดง +14 หายไปกับปุ่มขายรวด) */
const BOSS_GEAR = new Set(BOSS_DROP_DEFS.map((d) => d.item));
// + ของดันเจี้ยน/บอส (พระเครื่อง ชุดชาละวัน อาวุธบอส) ทุกสี (ผู้เล่นแจ้ง 2026-11-17: กดขายตามเกรด "ส้ม" แล้วพระ +10 ติดไปด้วย) · ขายได้เฉพาะกดทีละแถว
const precious = (x: Row): boolean => x.cat === "eq" && ((x.q ?? 0) >= 5 || (x.enh ?? 0) > 0 || isPuroiAmulet(x.item) || isChalawanGear(x.item) || isWbw(x.item) || BOSS_GEAR.has(x.item));
const CATS: Record<string, string> = { all: "ทั้งหมด", use: "ของใช้", mat: "วัตถุดิบ", eq: "อุปกรณ์" };
/** เกรดอุปกรณ์เรียงจากต่ำไปสูง (ดัชนี q → ชื่อที่ผู้เล่นเรียก): 0 ขาว(ธรรมดา) · 4 เขียว · 1 น้ำเงิน(ดี) · 2 ม่วง(ดีเยี่ยม) · 3 ส้ม(ยอด) */
const GRADES: readonly (readonly [number, string])[] = [[0, "ขาว"], [4, "เขียว"], [1, "น้ำเงิน"], [2, "ม่วง"], [3, "ส้ม"]];
const fmt = (n: number) => Math.round(n).toLocaleString("en-US");

const CSS = `
#shop-ov { position: fixed; inset: 0; z-index: 1800; display: flex; align-items: center; justify-content: center; background: rgba(8,4,2,.6); font-family: 'Sarabun', var(--font, sans-serif); }
#shop-ov[hidden] { display: none; }
#shop-ov * { box-sizing: border-box; }
#shop-ov button { font: 700 16px/1.2 'Sarabun', var(--font, sans-serif); cursor: pointer; }
#shop-ov button:disabled { cursor: not-allowed; }
#shop-ov .shp-scale { position: relative; flex: none; width: 1100px; height: 760px; transform-origin: center center; color: #3b2314; background: #6e1111; }
#shop-ov .shp-frame { position: absolute; inset: 0; border: 4px solid #d4a24a; background: #6e1111; box-shadow: inset 0 0 0 4px #8f1d1d, inset 0 0 0 5px #e8c36a; }
#shop-ov .shp-dia { position: absolute; width: 22px; height: 22px; background: #d4a24a; transform: rotate(45deg) scale(.7); border: 3px solid #8f1d1d; }
#shop-ov .shp-main { position: absolute; left: 20px; top: 18px; right: 20px; bottom: 18px; display: flex; flex-direction: column; background: #f7ecd2; border: 2px solid #b08a4a; }
#shop-ov .shp-hd { position: relative; height: 80px; flex: none; display: flex; align-items: center; justify-content: center; background: #7a1515; border-bottom: 3px solid #d4a24a; }
#shop-ov .shp-ttl { font-family: 'Pridi', serif; font-weight: 600; font-size: 32px; line-height: 36px; color: #f7e3a8; letter-spacing: 1px; text-align: center; }
#shop-ov .shp-sub { font-size: 14px; line-height: 18px; color: #f0d9b0; font-weight: 600; text-align: center; }
#shop-ov .shp-x { position: absolute; right: 14px; top: 12px; width: 56px; height: 56px; padding: 0; background: transparent; border: 0; }
#shop-ov .shp-x img { width: 100%; height: 100%; image-rendering: pixelated; display: block; }
#shop-ov .shp-bar { flex: none; height: 54px; display: flex; align-items: center; justify-content: space-between; padding: 0 18px; background: #efe0bd; border-bottom: 2px solid #c9a96a; }
#shop-ov .shp-curs { display: flex; align-items: center; gap: 22px; flex: 1; }
#shop-ov .shp-cur { display: flex; align-items: center; gap: 8px; }
#shop-ov .shp-cur img { width: 34px; height: auto; flex: none; image-rendering: pixelated; }
#shop-ov .shp-cur b { font-size: 19px; } #shop-ov .shp-cur span { font-size: 15px; color: #7a5c3e; font-weight: 600; }
#shop-ov .shp-tabs { display: flex; gap: 10px; }
#shop-ov .shp-near { flex: 1; justify-content: flex-end; display: flex; align-items: center; gap: 8px; font-weight: 700; color: #1d6b35; font-size: 16px; }
#shop-ov .shp-near i { width: 11px; height: 11px; border-radius: 50%; background: #1f9a47; display: inline-block; }
#shop-ov .shp-body { flex: 1; min-height: 0; display: flex; gap: 14px; padding: 14px; }
#shop-ov .shp-panel { min-width: 0; display: flex; flex-direction: column; background: #fbf4e0; border: 2px solid #b08a4a; border-radius: 4px; overflow: hidden; }
#shop-ov .shp-panel.l { flex: 1.12; } #shop-ov .shp-panel.r { flex: 1; }
#shop-ov .shp-ph { flex: none; height: 46px; display: flex; align-items: center; justify-content: space-between; padding: 0 12px 0 14px; background: #7a1515; border-bottom: 2px solid #d4a24a; }
#shop-ov .shp-ph b { font-family: 'Pridi', serif; font-weight: 600; font-size: 20px; color: #f7e3a8; } #shop-ov .shp-ph span { font-size: 15px; font-weight: 700; color: #f0d9b0; }
#shop-ov .shp-tools { flex: none; padding: 10px 12px 6px; display: flex; flex-direction: column; gap: 8px; }
#shop-ov .shp-search { display: flex; align-items: center; gap: 8px; height: 40px; padding: 0 12px; background: #fffaf0; border: 2px solid #c9a96a; border-radius: 4px; }
#shop-ov .shp-search input { flex: 1; min-width: 0; border: 0; background: transparent; font: 15px 'Sarabun', sans-serif; color: #3b2314; outline: none; }
#shop-ov .shp-chips { display: flex; gap: 6px; overflow-x: auto; }
#shop-ov .shp-th { flex: none; display: flex; align-items: center; padding: 0 12px; height: 28px; background: #efe0bd; border-top: 1px solid #d6bd85; border-bottom: 1px solid #d6bd85; font-size: 13px; font-weight: 700; color: #7a5c3e; }
#shop-ov .shp-sl { flex: 1; min-height: 0; overflow-y: scroll; padding: 6px 8px; }
#shop-ov .shp-sl::-webkit-scrollbar { width: 16px; } #shop-ov .shp-sl::-webkit-scrollbar-track { background: #e6d3a6; border-left: 2px solid #c9a96a; }
#shop-ov .shp-sl::-webkit-scrollbar-thumb { min-height: 40px; border-style: solid; border-width: 6px 0; border-image: url(/ui/shop/scroll.png) 12 0 fill / 6px 0 stretch; background: transparent; }
@supports not selector(::-webkit-scrollbar) { #shop-ov .shp-sl { scrollbar-color: #d4a24a #e6d3a6; } }
#shop-ov .shp-row { display: flex; align-items: center; gap: 10px; height: 54px; padding: 0 6px; margin-bottom: 5px; background: #fffaf0; border: 1px solid #d6bd85; border-radius: 4px; }
#shop-ov .shp-ic { position: relative; flex: none; width: 44px; height: 44px; display: flex; align-items: center; justify-content: center; background: #ecdcb2; border: 2px solid #b08a4a; border-radius: 3px; box-shadow: inset 0 0 0 1px #fff4d6; }
#shop-ov .shp-ic img.it { width: 34px; height: 34px; object-fit: contain; }
#shop-ov .shp-bd { position: absolute; right: -6px; top: -6px; min-width: 18px; height: 18px; padding: 0 4px; background: #7a1515; color: #fff4d6; font-size: 12px; font-weight: 700; line-height: 16px; text-align: center; border: 1px solid #e8c36a; border-radius: 9px; }
#shop-ov .shp-nm { flex: 1; min-width: 0; } #shop-ov .shp-nm b { display: block; font-size: 16px; line-height: 20px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } #shop-ov .shp-nm small { display: block; font-size: 12.5px; line-height: 16px; color: #7a5c3e; }
#shop-ov .shp-q { width: 62px; text-align: center; font-weight: 700; font-size: 16px; }
#shop-ov .shp-pr { width: 84px; display: flex; align-items: center; justify-content: center; gap: 4px; font-weight: 700; font-size: 16px; } #shop-ov .shp-pr img { width: 21px; height: auto; image-rendering: pixelated; }
#shop-ov .shp-act { width: 132px; display: flex; gap: 5px; justify-content: flex-end; }
#shop-ov .pill { display: inline-flex; align-items: center; justify-content: center; height: 34px; padding: 0 16px; border-radius: 17px; background: #a8201f; color: #fff0c8; border: 2px solid #e8c36a; box-shadow: 0 0 0 1px #5a0d0d, inset 0 0 0 1px #7a1515; text-shadow: 0 1px 0 #5a0d0d; white-space: nowrap; }
#shop-ov .pill.gold { background: #f7e3a8; color: #7a1515; border-color: #d4a24a; text-shadow: none; box-shadow: 0 0 0 1px #7a1515, inset 0 0 0 1px #fff4d6; }
#shop-ov .pill.sm { height: 30px; padding: 0 14px; border-radius: 15px; } #shop-ov .pill.big { height: 50px; padding: 0 44px; border-radius: 25px; } #shop-ov .pill.round { width: 30px; height: 30px; padding: 0; border-radius: 50%; line-height: 1; }
#shop-ov .pill:disabled { background: #cfc4a8; color: #6b5a3c; border-color: #b9a679; box-shadow: none; text-shadow: none; }
#shop-ov .tab { position: relative; min-width: 110px; } #shop-ov .tab.on::before { content: ''; position: absolute; left: 50%; top: -8px; width: 9px; height: 9px; margin-left: -4.5px; transform: rotate(45deg); background: #c0392b; border: 2px solid #e8c36a; }
#shop-ov .shp-quick { flex: none; display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding: 8px 12px; border-top: 2px dashed #cdb27a; background: #f4e7c8; font-size: 14px; font-weight: 700; color: #7a5c3e; }
#shop-ov .shp-line { display: flex; align-items: center; gap: 8px; height: 48px; padding: 0 4px 0 6px; margin-bottom: 5px; background: #fffaf0; border: 1px solid #d6bd85; border-radius: 4px; }
#shop-ov .shp-line .shp-ic { width: 34px; height: 34px; } #shop-ov .shp-line .shp-ic img.it { width: 26px; height: 26px; }
#shop-ov .shp-line .shp-nm b { font-size: 15px; line-height: 18px; } #shop-ov .shp-line .shp-nm small { font-size: 12px; line-height: 15px; }
#shop-ov .shp-qi { width: 52px; height: 30px; text-align: center; font: 700 15px 'Sarabun', sans-serif; color: #3b2314; border: 2px solid #b08a4a; border-radius: 6px; background: #fffaf0; padding: 0 2px; outline: none; } #shop-ov .shp-qi:focus { border-color: #8f1d1d; }
#shop-ov .shp-qty { width: 128px; display: flex; align-items: center; justify-content: center; gap: 4px; } #shop-ov .shp-qty span { min-width: 26px; text-align: center; font-weight: 700; font-size: 16px; }
#shop-ov .shp-tot { width: 78px; text-align: right; font-weight: 700; font-size: 16px; }
#shop-ov .shp-rm { width: 30px; height: 30px; padding: 0; background: transparent; border: 0; display: flex; align-items: center; justify-content: center; }
#shop-ov .shp-empty { min-height: 200px; height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px; text-align: center; color: #7a5c3e; font-size: 15px; line-height: 22px; } #shop-ov .shp-empty img { width: 120px; height: auto; image-rendering: pixelated; }
#shop-ov .shp-ft { flex: none; height: 72px; display: flex; align-items: center; justify-content: space-between; padding: 0 18px; background: #efe0bd; border-top: 2px solid #c9a96a; }
#shop-ov .shp-ftl { display: flex; align-items: center; gap: 18px; } #shop-ov .shp-ftl small { display: block; font-size: 13px; line-height: 16px; color: #7a5c3e; font-weight: 600; }
#shop-ov .shp-sum { display: flex; align-items: center; gap: 8px; } #shop-ov .shp-sum img { width: 34px; height: auto; image-rendering: pixelated; } #shop-ov .shp-sum b { font-size: 26px; line-height: 30px; } #shop-ov .shp-sum span { font-size: 15px; color: #7a5c3e; font-weight: 600; }
#shop-ov .shp-sep { width: 2px; height: 40px; background: #c9a96a; } #shop-ov .shp-meta { font-size: 14px; color: #7a5c3e; font-weight: 600; } #shop-ov .shp-short { font-size: 14px; font-weight: 700; color: #a01818; }
#shop-ov .shp-msg { font-size: 14px; font-weight: 700; color: #a01818; min-height: 1em; }
#shop-ov .shp-m { display: none; } #shop-ov .shp-nm small.pm, #shop-ov .shp-act .less { display: none; }
@media (max-width: 760px) {
  #shop-ov { align-items: stretch; background: #6e1111; }
  #shop-ov .shp-scale { width: 100%; height: 100dvh; transform: none !important; background: #6e1111; border: 4px solid #d4a24a; box-shadow: inset 0 0 0 4px #8f1d1d, inset 0 0 0 5px #e8c36a; }
  #shop-ov .shp-frame, #shop-ov .shp-dia, #shop-ov .shp-d { display: none; }
  #shop-ov .shp-main { left: 10px; top: 10px; right: 10px; bottom: 10px; }
  #shop-ov .shp-hd { height: 64px; } #shop-ov .shp-ttl { font-size: 24px; line-height: 28px; } #shop-ov .shp-sub { font-size: 12.5px; line-height: 16px; } #shop-ov .shp-x { right: 6px; top: 4px; }
  #shop-ov .shp-bar { height: 46px; padding: 0 12px; } #shop-ov .shp-bar .shp-tabs { display: none; } #shop-ov .shp-curs { gap: 12px; } #shop-ov .shp-near { flex: none; } #shop-ov .shp-cur img { width: 29px; } #shop-ov .shp-cur b { font-size: 17px; } #shop-ov .shp-cur span, #shop-ov .shp-near { font-size: 13.5px; }
  #shop-ov .shp-body { padding: 0; gap: 0; flex-direction: column; } #shop-ov .shp-panel.r, #shop-ov .shp-ft, #shop-ov .shp-th, #shop-ov .shp-ph { display: none; }
  #shop-ov .shp-panel.l { flex: 1; border: 0; border-radius: 0; background: transparent; }
  #shop-ov .shp-m { display: flex; flex-direction: column; gap: 8px; flex: none; padding: 10px 12px 0; }
  #shop-ov .shp-m .tabs { display: flex; gap: 10px; padding-top: 6px; } #shop-ov .shp-m .tab { flex: 1; height: 44px; border-radius: 22px; min-width: 0; }
  #shop-ov .shp-tools { padding: 8px 12px 6px; } #shop-ov .shp-search { height: 44px; }
  #shop-ov .shp-sl { padding: 4px 10px 10px; } #shop-ov .shp-row { height: 64px; padding: 0 8px; margin-bottom: 6px; } #shop-ov .shp-q, #shop-ov .shp-pr, #shop-ov .shp-act .more:not(.sellall):not(.maxbuy) { display: none; } #shop-ov .shp-act .maxbuy { width: 58px !important; font-size: 13px; }
  #shop-ov .shp-act .pill.sellall { font-size: 13px; } #shop-ov .shp-quick { flex-wrap: wrap; gap: 6px; padding: 8px 10px; font-size: 13px; } #shop-ov .shp-quick .pill { height: 38px; padding: 0 12px; font-size: 14px; }
  #shop-ov .shp-nm small.pm { display: block; } #shop-ov .shp-act .less { display: inline-flex; } #shop-ov .shp-act { width: auto; } #shop-ov .shp-act .pill { width: 64px; height: 44px; border-radius: 22px; padding: 0; }
  #shop-ov .shp-cart-m { display: flex; flex: none; align-items: center; gap: 10px; padding: 10px 12px; background: #efe0bd; border-top: 3px solid #d4a24a; }
  #shop-ov .shp-cart-m .c { flex: 1; min-width: 0; } #shop-ov .shp-cart-m small { display: block; font-size: 13px; line-height: 16px; color: #7a5c3e; font-weight: 600; }
  #shop-ov .shp-cart-m .s { display: flex; align-items: center; gap: 6px; } #shop-ov .shp-cart-m .s img { width: 29px; height: auto; } #shop-ov .shp-cart-m .s b { font-size: 22px; line-height: 26px; } #shop-ov .shp-cart-m .s span { font-size: 14px; color: #7a5c3e; font-weight: 600; }
  #shop-ov .shp-cart-m .pill { height: 50px; padding: 0 22px; border-radius: 25px; }
}
#shop-ov .shp-cart-m .s { min-width: 0; } #shop-ov .shp-cart-m .s b { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: clamp(15px, 5vw, 22px); } #shop-ov .shp-cart-m .pill { flex: none; padding: 0 16px; }
@media (max-width: 430px) { #shop-ov .shp-near { display: none; } #shop-ov .shp-cur b { font-size: 15px; } }
@media (min-width: 761px) { #shop-ov .shp-cart-m { display: none; } }
`;

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = "", parent?: HTMLElement, text?: string): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; parent?.appendChild(e); return e;
};

export function createShopWindow(deps: ShopWindowDeps): ShopWindow {
  let ov: HTMLElement | null = null, msg: ShopOpen | null = null;
  let tab: Tab = "buy", cat = "all", q = "", busy = false, seq = 0, note = "";
  const cart: Record<Tab, Map<string, number>> = { buy: new Map(), sell: new Map() };
  let waiter: ((r: ShopResult) => void) | null = null;
  let render = () => {};

  const rowsOf = (t: Tab): Row[] => {
    if (!msg) return [];
    /** ยา: บอกว่าเพิ่มเท่าไหร่ (HP/SP · คูลดาวน์) แทนข้อความ "ใช้ได้ / ยา" (ผู้ใช้สั่ง 2026-10-19) */
    const useText = (d: (typeof ITEMS)[string] | undefined): string => {
      if (!d) return "ใช้ได้ / ยา";
      const parts = [d.heal ? `ฟื้น HP +${fmt(d.heal)}` : "", d.sp ? `ฟื้น SP +${fmt(d.sp)}` : ""].filter(Boolean);
      return parts.length ? `ยา · ${parts.join(" · ")}${d.cdMs ? ` · คูลดาวน์ ${d.cdMs / 1000} วิ` : ""}` : "ใช้ได้ / ยา";
    };
    if (t === "buy") return msg.items.map((x) => {
      const pf = petFoodById(x.item);
      if (pf) return { key: x.item, item: x.item, name: pf.name, cat: "use", type: `อาหารสัตว์เลี้ยง · อิ่ม +${pf.hunger}`, price: x.price, have: Infinity, cap: MAX_BUY, payload: { item: x.item } } as Row;
      const d = ITEMS[x.item]; const c = d?.kind === "use" ? "use" : "eq";
      return { key: x.item, item: x.item, name: d?.name ?? x.item, cat: c, type: c === "use" ? useText(d) : "อุปกรณ์", price: x.price, have: Infinity, cap: maxBuyOf(d?.kind), payload: { item: x.item }, minLevel: x.minLevel } as Row;
    });
    const mats = (msg.sell ?? []).filter((x) => !isLocked(x.item)).map((x) => ({ key: x.item, item: x.item, name: ITEMS[x.item]?.name ?? x.item, cat: "mat", type: "วัตถุดิบ / ของดรอป", price: x.price, have: x.count, cap: x.count, payload: { item: x.item } }) as Row);
    const gears = (msg.sellGear ?? []).filter((g) => !isLocked(g.item, g.inst)).map((g) => ({ q: g.q ?? 0, key: g.inst, item: g.item, name: `${ITEMS[g.item]?.name ?? g.item}${g.enhance ? ` +${g.enhance}` : ""}`, cat: "eq", type: "อุปกรณ์", lv: EQUIP[g.item]?.level, price: g.price, have: 1, cap: 1, enh: g.enhance ?? 0, payload: { item: g.item, inst: g.inst } }) as Row);   // lv = เลเวลอุปกรณ์ (ผู้ใช้สั่ง 2026-10-21: ตอนขายเห็นว่าของเลเวลสูง/ต่ำ)
    return [...mats, ...gears];
  };
  /** ของที่ผู้เล่นล็อกไว้ในกระเป๋า (ซ่อนจากรายการขาย) */
  const lockedCount = () => (msg?.sell ?? []).filter((x) => isLocked(x.item)).length + (msg?.sellGear ?? []).filter((g) => isLocked(g.item, g.inst)).length;
  const unit = (r: Row) => r.price;
  const setQty = (r: Row, n: number) => { const c = cart[tab]; const v = Math.min(n, r.cap); if (v <= 0) c.delete(r.key); else c.set(r.key, v); render(); };

  function close() {
    waiter = null; busy = false;
    ov?.remove(); ov = null; msg = null;
    document.removeEventListener("keydown", onKey, true); removeEventListener("resize", fit);
  }
  const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" && ov) { e.stopImmediatePropagation(); e.preventDefault(); if (!busy) close(); } };
  let scaleEl: HTMLElement | null = null;
  const fit = () => { if (!scaleEl) return; const k = Math.min(1, (innerWidth - 16) / 1100, (innerHeight - 16) / 760); scaleEl.style.transform = innerWidth <= 760 ? "none" : `scale(${k})`; };

  function itemImg(parent: HTMLElement, item: string, size = 34) {
    if (petFoodById(item)) { const img = el("img", "it", parent) as HTMLImageElement; img.alt = ""; img.width = size; img.height = size; img.src = petFoodIcon(item); img.style.objectFit = "contain"; return img; }   // รูปอาหารจริง (2026-10-20 · เดิม emoji)
    const si = slotIcon(ITEMS[item]); const img = el("img", "it", parent); img.alt = ""; img.width = size; img.height = size;
    if (si.iconSrcset) { img.srcset = si.iconSrcset; img.sizes = `${size}px`; } if (si.iconUrl) img.src = si.iconUrl; return img;
  }

  function show(m: ShopOpen) {
    msg = m; tab = "buy"; cat = "all"; q = ""; note = ""; cart.buy.clear(); cart.sell.clear();
    if (!document.getElementById("shop-css")) { const st = el("style"); st.id = "shop-css"; st.textContent = CSS; document.head.appendChild(st); }
    if (!document.getElementById("shop-fonts")) { const l = el("link"); l.id = "shop-fonts"; l.rel = "stylesheet"; l.href = "https://fonts.googleapis.com/css2?family=Pridi:wght@500;600&family=Sarabun:wght@400;600;700&display=swap"; document.head.appendChild(l); }
    ov?.remove();
    ov = el("div", "", document.body); ov.id = "shop-ov";
    ov.addEventListener("pointerdown", (e) => { if (e.target === ov && !busy && innerWidth > 760) close(); });
    document.addEventListener("keydown", onKey, true); addEventListener("resize", fit);
    const sc = el("div", "shp-scale", ov); scaleEl = sc; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-modal", "true"); ov.setAttribute("aria-label", "ร้านค้า");
    el("div", "shp-frame", sc);
    for (const p of ["left:-2px;top:-2px", "right:-2px;top:-2px", "left:-2px;bottom:-2px", "right:-2px;bottom:-2px"]) el("div", "shp-dia", sc).setAttribute("style", p);
    const main = el("div", "shp-main", sc);
    const hd = el("div", "shp-hd", main);
    const ttlBox = el("div", "", hd);
    ttlBox.setAttribute("style", "display:flex;align-items:center;gap:16px");
    const star = '<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1l3 9 9 2-9 3-3 9-3-9-9-3 9-2z" fill="#e8c36a"></path></svg>';
    ttlBox.insertAdjacentHTML("beforeend", `<span class="shp-d">${star}</span>`);
    const tt = el("div", "", ttlBox); el("div", "shp-ttl", tt, "ร้านค้า"); el("div", "shp-sub", tt, m.title ?? "แม่ค้ายา");
    ttlBox.insertAdjacentHTML("beforeend", `<span class="shp-d">${star}</span>`);
    const x = el("button", "shp-x", hd); x.type = "button"; x.setAttribute("aria-label", "ปิดร้านค้า"); x.innerHTML = '<img src="/ui/shop/close.png" alt="">'; x.onclick = () => { if (!busy) close(); };

    const bar = el("div", "shp-bar", main);
    const curs = el("div", "shp-curs", bar);
    const money = el("div", "shp-cur", curs); money.innerHTML = '<img src="/ui/shop/cowrie.png" alt=""><b></b><span>เบี้ย</span>';
    const goldE = el("div", "shp-cur", curs); goldE.innerHTML = '<img src="/ui/shop/gold.png" alt=""><b></b><span>ทอง</span>';
    const tabs = el("div", "shp-tabs", bar);
    const tBuy = el("button", "pill tab", tabs, "ซื้อของ"), tSell = el("button", "pill tab", tabs, "ขายของ"); tBuy.type = tSell.type = "button";
    const near = el("div", "shp-near", bar);  near.innerHTML = "<i></i>อยู่ใกล้พ่อค้า";

    const body = el("div", "shp-body", main);
    // ---- ซ้าย
    const L = el("div", "shp-panel l", body);
    const lh = el("div", "shp-ph", L); const lTitle = el("b", "", lh), lCount = el("span", "", lh);
    const mob = el("div", "shp-m", L); const mTabs = el("div", "tabs", mob);
    const mBuy = el("button", "pill tab", mTabs, "ซื้อของ"), mSell = el("button", "pill tab", mTabs, "ขายของ"); mBuy.type = mSell.type = "button";
    const tools = el("div", "shp-tools", L);
    const sb = el("label", "shp-search", tools); sb.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="6.5" fill="none" stroke="#7a5c3e" stroke-width="2.4"></circle><path d="M15 15l6 6" stroke="#7a5c3e" stroke-width="2.6" stroke-linecap="square"></path></svg>';
    const inp = el("input", "", sb); inp.placeholder = "ค้นหาชื่อไอเทม…"; inp.setAttribute("aria-label", "ค้นหาชื่อไอเทม");
    const chips = el("div", "shp-chips", tools);
    const th = el("div", "shp-th", L); th.innerHTML = '<span style="flex:1">ไอเทม</span><span class="qh" style="width:62px;text-align:center"></span><span style="width:84px;text-align:center">ราคา/ชิ้น</span><span style="width:132px"></span>';
    const list = el("div", "shp-sl", L);
    const quick = el("div", "shp-quick", L);
    const cartM = el("div", "shp-cart-m", L);
    // ---- ขวา
    const R = el("div", "shp-panel r", body);
    const rh = el("div", "shp-ph", R); const rTitle = el("b", "", rh); const clr = el("button", "pill gold sm", rh, "ล้างรายการ"); clr.type = "button";
    const rth = el("div", "shp-th", R); rth.setAttribute("style", "border-top:0"); rth.innerHTML = '<span style="flex:1">ไอเทม</span><span style="width:104px;text-align:center">จำนวน</span><span style="width:78px;text-align:right">รวม</span><span style="width:30px"></span>';
    const lines = el("div", "shp-sl", R);
    // ---- ท้าย
    const ft = el("div", "shp-ft", main);
    const ftl = el("div", "shp-ftl", ft);
    const totBox = el("div", "", ftl); const totLbl = el("small", "", totBox); const sum = el("div", "shp-sum", totBox); sum.innerHTML = '<img src="/ui/shop/cowrie.png" alt=""><b></b><span>เบี้ย</span>';
    el("div", "shp-sep", ftl); const meta = el("div", "shp-meta", ftl); const shortE = el("div", "shp-short", ftl); const msgE = el("div", "shp-msg", ftl); msgE.setAttribute("role", "alert");
    const confirm = el("button", "pill big", ft); confirm.type = "button";
    const cartLbl = el("small", "", el("div", "c", cartM)); const cs = el("div", "s", cartM.firstElementChild as HTMLElement); cs.innerHTML = '<img src="/ui/shop/cowrie.png" alt=""><b></b><span>เบี้ย</span>';
    const confirmM = el("button", "pill", cartM); confirmM.type = "button";

    const refreshCoins = () => { (money.querySelector("b") as HTMLElement).textContent = fmt(deps.stats()?.money ?? 0); (goldE.querySelector("b") as HTMLElement).textContent = fmt(deps.gold()); };

    render = () => {
      if (!msg) return;
      const buy = tab === "buy", all = rowsOf(tab), c = cart[tab];
      refreshCoins();
      tBuy.className = mBuy.className = `pill tab${buy ? " on" : " gold"}`; tSell.className = mSell.className = `pill tab${buy ? " gold" : " on"}`;   // ที่เลือกอยู่ = แดง · ไม่ได้เลือก = ครีม (ผู้เล่นแจ้ง 2026-10-25 สีสลับกันจนสับสน)
      lTitle.textContent = buy ? "สินค้าในร้าน" : "ย่ามของฉัน"; lCount.textContent = `${fmt(all.length)} รายการ`;
      (th.querySelector(".qh") as HTMLElement).textContent = buy ? "คงเหลือ" : "มีอยู่";
      rTitle.textContent = buy ? "ตะกร้าสินค้า" : "รายการที่จะขาย";
      const catKeys = ["all", ...Array.from(new Set(all.map((r) => r.cat)))]; if (!catKeys.includes(cat)) cat = "all";
      chips.replaceChildren(); for (const k of catKeys) { const b = el("button", `pill sm${cat === k ? "" : " gold"}`, chips, CATS[k]); b.type = "button"; b.onclick = () => { cat = k; render(); }; b.style.flex = "none"; }
      const shown = all.filter((r) => (cat === "all" || r.cat === cat) && (!q || r.name.toLowerCase().includes(q.toLowerCase())));
      list.replaceChildren();
      for (const r of shown) {
        const row = el("div", "shp-row", list); const ic = el("div", "shp-ic", row); itemImg(ic, r.item); const qc = r.q && r.q > 0 ? QUALITY_GLOW[Math.min(5, r.q)] : null; if (qc) { ic.style.borderColor = qc; ic.style.boxShadow = `0 0 7px ${qc}, inset 0 0 0 1px #fff4d6`; } const n = c.get(r.key) ?? 0; if (n) el("span", "shp-bd", ic, String(n));
        if (r.lv) { ic.style.position = "relative"; const lb = el("span", "", ic, `Lv.${r.lv}`); lb.style.cssText = "position:absolute;left:50%;bottom:1px;transform:translateX(-50%);padding:0 4px;border-radius:5px;background:#000000b0;color:#fff;font-size:10px;font-weight:800;line-height:1.35;white-space:nowrap;pointer-events:none"; }   // ป้ายเลเวลบนไอคอน แบบกระเป๋า
        row.title = [r.name, r.lv ? `Lv.${r.lv}` : "", r.q && r.q > 0 ? `คุณภาพ${QUALITY_NAMES[Math.min(5, r.q)]}` : ""].filter(Boolean).join(" · ");   // ชี้แล้วเห็นชื่อ/เลเวล/คุณภาพ
        const nm = el("div", "shp-nm", row); el("b", "", nm, r.name);
        const lvNeed = r.minLevel && r.minLevel > (deps.stats()?.level ?? 1);
        el("small", "", nm, lvNeed ? `${r.type} · ใส่ได้ Lv.${r.minLevel}` : r.lv ? `${r.type} · Lv.${r.lv}` : r.type);
        if (qc) { const qs = el("small", "", nm, `คุณภาพ${QUALITY_NAMES[Math.min(5, r.q!)]}`); qs.style.cssText = `color:${qc};font-weight:700;text-shadow:0 0 1px #3b2314,0 0 1px #3b2314`; }
        el("small", "pm", nm, `${fmt(r.price)} เบี้ย / ชิ้น`);
        el("div", "shp-q", row, r.have === Infinity ? "∞" : fmt(r.have));
        const pr = el("div", "shp-pr", row); pr.innerHTML = `<img src="/ui/shop/cowrie.png" alt="">${fmt(r.price)}`;
        const act = el("div", "shp-act", row);
        if (n) { const lo = el("button", "pill sm less", act, "−"); lo.type = "button"; lo.setAttribute("aria-label", "ลดหนึ่งชิ้น"); lo.style.cssText = "width:44px;padding:0"; lo.onclick = () => setQty(r, n - 1); }
        const a1 = el("button", "pill gold sm", act, "+1"); a1.type = "button"; a1.style.cssText = "width:40px;padding:0"; a1.setAttribute("aria-label", "เพิ่มหนึ่งชิ้น"); a1.onclick = () => setQty(r, (c.get(r.key) ?? 0) + 1);
        const a2 = el("button", buy ? "pill sm more" : "pill sm more sellall", act, buy ? "+10" : "ขายทั้งหมด"); a2.type = "button"; a2.style.cssText = "width:84px;padding:0"; a2.onclick = () => setQty(r, buy ? (c.get(r.key) ?? 0) + 10 : r.have);
        if (buy) {   // สูงสุด: เท่าที่เบี้ยที่เหลือ (หักของอื่นในตะกร้า) ซื้อได้ ไม่เกินครั้งละ MAX_BUY
          a2.style.width = "52px";
          const mx = el("button", "pill sm more maxbuy", act, "สูงสุด"); mx.type = "button"; mx.style.cssText = "width:64px;padding:0"; mx.setAttribute("aria-label", "ซื้อสูงสุดเท่าที่เบี้ยพอ");
          mx.onclick = () => {
            let others = 0; for (const [k, q] of c) if (k !== r.key) others += (all.find((x) => x.key === k)?.price ?? 0) * q;
            const afford = Math.floor(Math.max(0, (deps.stats()?.money ?? 0) - others) / Math.max(1, r.price));
            if (afford <= 0) { deps.toast("เบี้ยไม่พอ"); return; }
            setQty(r, Math.min(r.cap, afford));
          };
        }
      }
      if (!shown.length) el("div", "shp-empty", list, "ไม่พบไอเทมในหมวดนี้");
      {   // ข่าว "ไปร้านยา" (announce_1127): เลื่อนไปแถวยาใหม่ครั้งเดียว
        const g = window as unknown as { __shopFocus?: string };
        const fi = g.__shopFocus ? shown.findIndex((r) => r.item === g.__shopFocus) : -1;
        if (fi >= 0) { g.__shopFocus = undefined; const rowEl = list.querySelectorAll<HTMLElement>(".shp-row")[fi]; if (rowEl) { requestAnimationFrame(() => rowEl.scrollIntoView({ block: "center" })); rowEl.style.boxShadow = "0 0 0 2px #e0a82e inset"; } }
      }
      quick.replaceChildren();
      if (!buy) {
        el("span", "", quick, "ขายรวดเดียว:");
        const lk = lockedCount(); if (lk > 0) { const t = el("span", "", quick, `🔒 ซ่อนของที่ล็อกไว้ ${lk} ชิ้น`); t.style.cssText = "font-size:12.5px;font-weight:600;color:#7a5c3e;flex:1 1 100%;order:-1"; }
        for (const [k, label] of [["mat", "วัตถุดิบทั้งหมด"], ["eq", "อุปกรณ์ทั้งหมด"]] as const) { const b = el("button", "pill sm gold", quick, label); b.type = "button"; b.onclick = () => { for (const r of all.filter((x) => x.cat === k && !precious(x))) cart.sell.set(r.key, r.have); render(); }; }   // ปุ่มขายรวด: ครีม (สีแดง = ที่เลือกอยู่ · ผู้เล่นแจ้ง 2026-10-25)
        // ขายอุปกรณ์แยกตามเกรด (ผู้ใช้สั่ง): กดเกรดไหนเพิ่มอุปกรณ์เกรดนั้นทั้งหมดลงรายการขาย · กดซ้ำ = เอาออก · ของที่ล็อกไม่อยู่ในรายการอยู่แล้ว
        const gears = all.filter((x) => x.cat === "eq");
        if (gears.length) {
          const gl = el("div", "", quick); gl.style.cssText = "flex:1 1 100%;display:flex;flex-wrap:wrap;align-items:center;gap:6px";
          el("span", "", gl, "ขายตามเกรด:");
          for (const [q, label] of GRADES) {
            const of = gears.filter((x) => (x.q ?? 0) === q && !precious(x)); if (!of.length) continue;   // ของมีค่าไม่ติดไปกับปุ่มเกรด
            const on = of.every((x) => cart.sell.has(x.key)), col = QUALITY_GLOW[q];
            const b = el("button", `pill sm${on ? "" : " gold"}`, gl, `${on ? "✓ " : ""}${label} (${of.length})`); b.type = "button"; b.setAttribute("aria-pressed", String(on));
            if (col) b.style.borderColor = col;
            b.onclick = () => { for (const x of of) { if (on) cart.sell.delete(x.key); else cart.sell.set(x.key, x.have); } render(); };
          }
          // ขายตามเลเวลอุปกรณ์ (ผู้ใช้สั่ง 2026-10-22): กดเลเวลไหนเพิ่มอุปกรณ์เลเวลนั้นทั้งหมดลงรายการขาย · กดซ้ำ = เอาออก
          const lvs = [...new Set(gears.map((x) => x.lv ?? 0).filter((v) => v > 0))].sort((a, b) => a - b);
          if (lvs.length) {
            const ll = el("div", "", quick); ll.style.cssText = "flex:1 1 100%;display:flex;flex-wrap:wrap;align-items:center;gap:6px";
            el("span", "", ll, "ขายตามเลเวล:");
            for (const lv of lvs) {
              const of = gears.filter((x) => x.lv === lv && !precious(x)); if (!of.length) continue;
              const on = of.every((x) => cart.sell.has(x.key));
              const b = el("button", `pill sm${on ? "" : " gold"}`, ll, `${on ? "✓ " : ""}Lv.${lv} (${of.length})`); b.type = "button"; b.setAttribute("aria-pressed", String(on));
              b.onclick = () => { for (const x of of) { if (on) cart.sell.delete(x.key); else cart.sell.set(x.key, x.have); } render(); };
            }
          }
        }
      }
      lines.replaceChildren();
      const ls = all.filter((r) => c.has(r.key));
      for (const r of ls) {
        const qn = c.get(r.key)!; const ln = el("div", "shp-line", lines); const ic = el("div", "shp-ic", ln); itemImg(ic, r.item, 26); if (r.q && r.q > 0) { const qc2 = QUALITY_GLOW[Math.min(5, r.q)]; if (qc2) { ic.style.borderColor = qc2; ic.style.boxShadow = `0 0 5px ${qc2}`; } }
        const nm = el("div", "shp-nm", ln); el("b", "", nm, r.name); el("small", "", nm, `${fmt(r.price)} เบี้ย/ชิ้น`);
        const qt = el("div", "shp-qty", ln);
        const d = el("button", "pill round", qt, "−"); d.type = "button"; d.setAttribute("aria-label", "ลดหนึ่งชิ้น"); d.onclick = () => setQty(r, qn - 1);
        const qi = el("input", "shp-qi", qt) as HTMLInputElement; qi.type = "text"; qi.inputMode = "numeric"; qi.value = String(qn); qi.setAttribute("aria-label", "จำนวน (พิมพ์ได้)");
        qi.onfocus = () => qi.select();
        const apply = () => { const n = Math.floor(Number(qi.value.replace(/[^0-9]/g, ""))); setQty(r, Number.isFinite(n) && n > 0 ? n : qn); };
        qi.onchange = apply; qi.onkeydown = (e) => { if (e.key === "Enter") { e.preventDefault(); apply(); qi.blur(); } };
        const i = el("button", "pill round", qt, "+"); i.type = "button"; i.setAttribute("aria-label", "เพิ่มหนึ่งชิ้น"); i.onclick = () => setQty(r, qn + 1);
        el("div", "shp-tot", ln, fmt(r.price * qn));
        const rm = el("button", "shp-rm", ln); rm.type = "button"; rm.setAttribute("aria-label", "เอาออก"); rm.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" stroke="#8f1d1d" stroke-width="3.5" stroke-linecap="square"></path></svg>'; rm.onclick = () => setQty(r, 0);
      }
      if (!ls.length) { const e = el("div", "shp-empty", lines); e.innerHTML = '<img src="/ui/shop/empty.png" alt=""><div>แตะไอเทมทางซ้าย<br>เพื่อเพิ่มลงรายการ</div>'; }
      const total = ls.reduce((s, r) => s + r.price * c.get(r.key)!, 0), wallet = deps.stats()?.money ?? 0, short = buy && total > wallet;
      totLbl.textContent = buy ? "ต้องจ่าย" : "จะได้รับ"; (sum.querySelector("b") as HTMLElement).textContent = fmt(total);
      meta.textContent = `จำนวน ${ls.length} รายการ`; shortE.textContent = short ? `เบี้ยไม่พอ ขาดอีก ${fmt(total - wallet)}` : ""; msgE.textContent = note;
      const label = buy ? "ยืนยันการซื้อ" : "ยืนยันการขาย", ok = ls.length > 0 && !short && !busy;
      confirm.textContent = label; confirm.disabled = !ok; confirmM.textContent = label; confirmM.disabled = !ok;
      cartLbl.textContent = `ในตะกร้า ${ls.length} รายการ · ${buy ? "ต้องจ่าย" : "จะได้รับ"}`; (cs.querySelector("b") as HTMLElement).textContent = fmt(total);
    };

    const go = (t: Tab) => { if (busy) return; tab = t; cat = "all"; q = ""; inp.value = ""; note = ""; render(); };
    tBuy.onclick = mBuy.onclick = () => go("buy"); tSell.onclick = mSell.onclick = () => go("sell");
    inp.addEventListener("input", () => { q = inp.value.trim(); render(); });
    clr.onclick = () => { cart[tab].clear(); render(); };

    const sendOne = async (r: Row, count: number): Promise<boolean> => {
      // server จำกัดจำนวนคำสั่งขายต่อ 10 วิ (SHOP_RATE) · ขายหลายสิบชิ้นติดกัน (กระเป๋าเต็ม) เจอ RATE_LIMITED = รอแล้วส่งใหม่ ไม่หยุดทิ้งของที่เหลือค้าง
      for (let tries = 0; tries < 8; tries++) {
        const res = await sendOnce(r, count);
        if (res !== "rate") return res === true;
        note = "ขายถี่ รอสักครู่แล้วทำต่อ…"; render();
        await new Promise((ok) => setTimeout(ok, 1500));
      }
      note = "ขายถี่เกินไป หยุดรายการ ลองกดขายอีกครั้ง"; return false;
    };
    const sendOnce = (r: Row, count: number): Promise<boolean | "rate"> => new Promise((resolve) => {
      const reqId = `sw${Date.now().toString(36)}${(++seq).toString(36)}`;
      const timer = setTimeout(() => { waiter = null; note = "เซิร์ฟเวอร์ไม่ตอบ หยุดรายการ"; resolve(false); }, 8000);
      waiter = (res) => {
        if (res.reqId !== undefined && res.reqId !== reqId) return;
        clearTimeout(timer); waiter = null;
        if (res.t === "shop_error") { if (res.code === "RATE_LIMITED") { resolve("rate"); return; } note = SHOP_ERROR_TH[res.code] ?? "ทำรายการไม่สำเร็จ"; resolve(false); } else resolve(true);
      };
      if (tab === "buy") deps.send({ t: "shop_buy", npc: msg!.npc, item: r.payload.item, count, reqId });
      else deps.send({ t: "shop_sell", npc: msg!.npc, item: r.payload.item, count, ...(r.payload.inst ? { inst: r.payload.inst } : {}), reqId });
    });
    const run = async () => {
      if (busy || !msg) return;
      const buy = tab === "buy", all = rowsOf(tab), todo = all.filter((r) => cart[tab].has(r.key));
      const pre = buy ? [] : todo.filter(precious);
      if (pre.length && !window.confirm([`รายการขายมีอุปกรณ์สีแดง/ตีบวกแล้ว ${pre.length} ชิ้น:`, ...pre.slice(0, 8).map((r) => `• ${r.name}`), ...(pre.length > 8 ? ["…"] : []), "", "ขายแล้วเอาคืนไม่ได้ ยืนยันขายหรือไม่?"].join("\n"))) return;
      busy = true; note = ""; render();
      let n = 0, gain = 0;
      for (const r of todo) {
        const count = cart[tab].get(r.key)!;
        if (!(await sendOne(r, count))) break;
        n++; gain += r.price * count; cart[tab].delete(r.key);
        if (!buy) { if (r.payload.inst) msg.sellGear = msg.sellGear?.filter((g) => g.inst !== r.payload.inst); else { const s = msg.sell?.find((x) => x.item === r.item); if (s) { s.count -= count; if (s.count <= 0) msg.sell = msg.sell?.filter((x) => x !== s); } } }
      }
      busy = false;
      if (n) deps.toast(`${buy ? "ซื้อ" : "ขาย"} ${n} อย่าง ${buy ? "จ่าย" : "ได้"} ${fmt(gain)} เบี้ย`);
      render();
    };
    confirm.onclick = confirmM.onclick = () => { void run(); };
    render(); fit();
    setTimeout(() => { if (ov) refreshCoins(); }, 400);
  }

  return {
    show,
    result(m) { waiter?.(m); if (ov && !waiter) setTimeout(() => render(), 80); else setTimeout(() => render(), 80); },
    close, isOpen: () => !!ov,
  };
}
