// ตั้งค่าบอทส่วนขยาย (หน้าต่างบอท) — เก็บในเครื่อง (localStorage "bot.x") แล้วแปลงเป็นข้อความ { t:"bot", ... } ให้ server · ตรรกะล้วน ทดสอบ node ได้
// ค่ากินยา/ยาฟ้า/สกิลอัตโนมัติ/วงบอท/เลือกมอน ยังเป็นของเดิม (main.ts · localStorage "bot", "bot.ring", "bot.mobs")
import { POTION_PREFS, type PotionPref } from "../../../shared/constants";
import { GEAR_SELL_QS, GEAR_SELL_TYPES, VIP_AUTOLOOT_DEFAULT, VIP_AUTOSELL_DEFAULT } from "../../../shared/vipAutoSell";
export type LootKind = "use" | "mat" | "tal" | "eq";
export const LOOT_KINDS: readonly LootKind[] = ["use", "mat", "tal", "eq"];
export interface BotExt {
  kinds: Record<LootKind, boolean>;   // หมวดของที่เก็บ
  off: string[];                      // ไอเทมที่ไม่เก็บ (รายชิ้น)
  minTier: number;                    // อุปกรณ์: เก็บเฉพาะขั้น T ตั้งแต่เท่านี้ขึ้นไป (0 = ทุกขั้น)
  qs: number[];                       // อุปกรณ์: ระดับสี/คุณภาพที่เก็บ (0 ธรรมดา 1 ฟ้า 2 ม่วง 3 ส้ม) · ครบ 4 = ทุกระดับ
  colors: number[];                   // อุปกรณ์: เก็บเฉพาะสีที่ติ๊ก (คุณภาพ 0 ขาว 4 เขียว 1 ฟ้า 2 ม่วง 3 ส้ม) · ค่าเริ่มต้นครบทุกสี (ผู้ใช้สั่ง 2026-10-22)
  minQ: number;                       // อุปกรณ์: เก็บเฉพาะคุณภาพค่าสุ่ม 0–3 ตั้งแต่เท่านี้ขึ้นไป (0 = ทุกระดับ)
  mode: "loot" | "exp";               // เก็บของก่อน / เอา EXP ก่อน
  atkAll: boolean;                    // ตีทุกตัว (ไม่สนชนิดที่ติ๊ก)
  buffOnly: boolean;                  // ใส่บัฟอย่างเดียว ไม่ตี ไม่เก็บของ
  keepMpOn: boolean; keepMp: number;  // ใช้สกิลโจมตีเมื่อ SP ≥ %
  limitOn: boolean;                   // จำกัดพื้นที่ (ปิด = ทั้งแมพ)
  pk: "both" | "players" | "mobs" | "revenge";   // revenge = ตีมอน + ตีสวนคนที่ตีเราก่อน (ผู้ใช้สั่ง 2026-10-30)   // ช่อง PK: บอทตีทั้งคนและมอน / ยิงคนอย่างเดียว / ยิงมอนอย่างเดียว (ผู้ใช้สั่ง 2026-10-22 · ค่าเริ่มต้น both)
  potion: PotionPref;                 // ยาที่บอทใช้: เล็กก่อนใหญ่ / ใหญ่ก่อน / เฉพาะเล็ก / เฉพาะใหญ่
  autoSell: boolean;                  // ขายของอัตโนมัติ (VIP): ของที่แม่ค้ายารับซื้อ เก็บแล้วเป็นเบี้ยทันที (server ตรวจ VIP เอง)
  sellQs: number[];                   // ขายอุปกรณ์อัตโนมัติ (VIP): สีที่ขาย (0 ขาว 4 เขียว 1 ฟ้า 2 ม่วง 3 ส้ม) · ว่าง = ไม่ขายอุปกรณ์ (ค่าเริ่มต้น)
  sellTypes: string[];                // ขายอุปกรณ์อัตโนมัติ (VIP): ประเภทที่ขาย (GEAR_SELL_TYPES) · ค่าเริ่มต้นครบทุกประเภท
  autoLoot: boolean;                  // เก็บของอัตโนมัติ (VIP): ของดรอปเข้ากระเป๋าทันที ไม่ต้องเดินเก็บ (ค่าเริ่มต้นเปิด)
}
export const KEY = "bot.x";
export const defaults = (): BotExt => ({ kinds: { use: true, mat: true, tal: true, eq: true }, off: [], minTier: 0, qs: [0, 1, 2, 3, 4], colors: [0, 4, 1, 2, 3], minQ: 0, mode: "loot", atkAll: false, buffOnly: false, keepMpOn: false, keepMp: 30, limitOn: true, pk: "both", potion: "small_first", autoSell: VIP_AUTOSELL_DEFAULT, sellQs: [], sellTypes: GEAR_SELL_TYPES.map((t) => t.k), autoLoot: VIP_AUTOLOOT_DEFAULT });

/** อ่านค่า (ค่าเสีย/ไม่มี = ค่าเริ่มต้น · ตรวจชนิดทุกช่อง) */
export function parse(raw: string | null): BotExt {
  const d = defaults();
  try {
    const o = JSON.parse(raw ?? "null");
    if (!o || typeof o !== "object") return d;
    for (const k of LOOT_KINDS) if (typeof o.kinds?.[k] === "boolean") d.kinds[k] = o.kinds[k];
    if (Array.isArray(o.off)) d.off = o.off.filter((x: unknown): x is string => typeof x === "string").slice(0, 400);
    const mt = Math.round(Number(o.minTier)); if (mt >= 0 && mt <= 20) d.minTier = mt;
    if (Array.isArray(o.colors)) { const cs = [...new Set(o.colors.map((x: unknown) => Math.round(Number(x))).filter((x: number) => x >= 0 && x <= 4))] as number[]; if (cs.length) d.colors = cs; }
    const mq = Math.round(Number(o.minQ)); if (mq >= 0 && mq <= 3) d.minQ = mq;
    if (Array.isArray(o.qs)) d.qs = [...new Set(o.qs.map((x: unknown) => Math.round(Number(x))).filter((x: number) => x >= 0 && x <= 5))] as number[];
    if (d.qs.length === 4 && !d.qs.includes(4)) d.qs.push(4);   // ค่าเก่า "ครบ 4 สี" = ทุกสี → รวมเขียวด้วย
    if (o.mode === "exp" || o.mode === "loot") d.mode = o.mode;
    for (const k of ["atkAll", "buffOnly", "keepMpOn", "limitOn", "autoSell", "autoLoot"] as const) if (typeof o[k] === "boolean") d[k] = o[k];
    if (Array.isArray(o.sellQs)) d.sellQs = [...new Set(o.sellQs.map((x: unknown) => Math.round(Number(x))).filter((x: number) => GEAR_SELL_QS.includes(x)))] as number[];
    if (Array.isArray(o.sellTypes)) { const ts = [...new Set(o.sellTypes.filter((x: unknown): x is string => typeof x === "string" && GEAR_SELL_TYPES.some((t) => t.k === x)))] as string[]; if (ts.length) d.sellTypes = ts; }   // ต้องเหลืออย่างน้อย 1 ประเภท
    if (o.pk === "both" || o.pk === "players" || o.pk === "mobs" || o.pk === "revenge") d.pk = o.pk; else if (o.pk === false) d.pk = "mobs";   // ค่าเก่า true/false
    if (POTION_PREFS.includes(o.potion)) d.potion = o.potion;
    const kv = Math.round(Number(o.keepMp)); if (kv >= 10 && kv <= 90) d.keepMp = kv;
  } catch { /* ใช้ค่าเริ่มต้น */ }
  return d;
}
export const load = (): BotExt => { try { return parse(localStorage.getItem(KEY)); } catch { return defaults(); } };
export const save = (e: BotExt) => { try { localStorage.setItem(KEY, JSON.stringify(e)); } catch { /* ไม่มีที่เก็บ: ข้าม */ } };

/** ส่วนที่เพิ่มในข้อความ bot: radius = รัศมีที่ผู้เล่นตั้ง (ปิดจำกัดพื้นที่ = 0) */
export function toWire(e: BotExt, radius: number) {
  const on = LOOT_KINDS.filter((k) => e.kinds[k]);
  return {
    radius: e.limitOn ? radius : 0,
    lootKinds: on.length === LOOT_KINDS.length ? null : on,
    lootOff: e.off,
    // ระดับขั้น/สีของอุปกรณ์ที่เก็บ: เอาออกจากหน้าตั้งค่าแล้ว (ผู้ใช้สั่ง 2026-10-19 · ตอนนี้ดรอปขาวอย่างเดียว) → ส่ง "ทุกขั้น ทุกสี" เสมอ กันค่าที่เคยตั้งไว้กรองของทิ้งโดยมองไม่เห็น
    lootMinTier: 0,
    lootMinQ: 0,
    lootQs: e.colors.length >= 5 ? [0, 1, 2, 3, 4] : [...e.colors, 5],   // เลือกสี: แดง (ดันเจี้ยน) เก็บเสมอ
    mode: e.mode,
    atkAll: e.atkAll,
    buffOnly: e.buffOnly,
    keepMp: e.keepMpOn ? e.keepMp : 0,
    potion: e.potion,
    pk: e.pk !== "mobs",
    pkOnly: e.pk === "players",
    pkRevenge: e.pk === "revenge",
    autoSell: e.autoSell,
    sellQs: e.sellQs,   // ว่าง = ไม่ขายอุปกรณ์
    sellTypes: e.sellTypes.length >= GEAR_SELL_TYPES.length ? null : e.sellTypes,
    vipLoot: e.autoLoot,
  };
}
/** หมวดของไอเทม (ตรงกับ server MapRoom.lootWanted) */
export function kindOf(def: { kind: string; scroll?: unknown } | undefined): LootKind {
  return !def ? "mat" : def.kind === "equip" ? "eq" : def.kind === "use" ? "use" : def.scroll ? "tal" : "mat";
}
