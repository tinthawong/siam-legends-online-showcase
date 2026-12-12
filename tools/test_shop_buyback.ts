// เทสต์ "ร้านรับซื้อคืนไม่เกินครึ่งราคาร้าน" (กันปั๊มเบี้ย: ซื้อจากร้าน NPC แล้วขายคืนแพงกว่า · ช่องโหว่ armor_t1 ซื้อ 40 ขาย 615)
// วนทุกแถวร้านของทุก NPC (shop.json ทุกกฎ ทุกเลเวล/ราคาคงที่) + ร้านชุดมือใหม่ (classes.json) + ไอเทมที่มี price (คำสั่ง buy)
// ตรวจราคาขายเอง (gearSellPrice / sellPriceOf) ทุกคุณภาพ ทุกตีบวก และราคาขายอัตโนมัติ VIP · รัน: node tools/run_ts.mjs tools/test_shop_buyback.ts
import { shopNpcIds, shopRows } from "../shared/itemSources";
import { CLASS_SHOP } from "../shared/classRules";
import { ITEMS } from "../shared/items";
import { SHOP_BUYBACK_MAX, gearSellPrice, sellPriceOf, shopMinPrice } from "../shared/lootSell";
import { GEAR_SELL_QS, autoSellPrice } from "../shared/vipAutoSell";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };

type Row = { src: string; item: string; price: number };
const rows: Row[] = [];
for (const npc of shopNpcIds()) for (const r of shopRows(npc)) rows.push({ src: npc, item: r.item, price: r.price });
for (const r of CLASS_SHOP.items) rows.push({ src: "class_shop", item: r.item, price: r.price });
for (const [id, d] of Object.entries(ITEMS)) if ((d as { price?: number }).price) rows.push({ src: "buy", item: id, price: (d as { price: number }).price });
ok(rows.length > 10, "มีแถวร้านให้ตรวจ", rows.length);
ok(rows.some((r) => r.item === "armor_t1" && r.price === 40), "มีแถว armor_t1 ราคา 40 (ช่องโหว่เดิม)");

const QS = [0, 1, 2, 3, 4, 5];
let checked = 0;
for (const r of rows) {
  ok((shopMinPrice(r.item) ?? Infinity) <= r.price, `${r.src}/${r.item}: ราคาร้านต่ำสุดถูกนับ`);
  const limit = r.price * SHOP_BUYBACK_MAX;
  for (const q of QS) for (let n = 0; n <= 10; n++) {
    const g = gearSellPrice(r.item, n, q);
    if (g !== undefined) { checked++; ok(g <= limit && g < r.price, `${r.src}/${r.item} q${q} +${n}: ขายคืน ${g} ≥ ครึ่งราคาร้าน ${r.price}`); }
  }
  const s = sellPriceOf(r.item);
  if (s !== undefined) { checked++; ok(s <= limit && s < r.price, `${r.src}/${r.item}: ขายวัตถุดิบ ${s} ≥ ครึ่งราคาร้าน ${r.price}`); }
  for (const q of GEAR_SELL_QS) {
    const v = autoSellPrice(r.item, { on: true, vip: true, gearQs: GEAR_SELL_QS }, { q });
    if (v !== undefined) { checked++; ok(v <= limit && v < r.price, `${r.src}/${r.item} q${q}: VIP ขายอัตโนมัติ ${v} ≥ ครึ่งราคาร้าน ${r.price}`); }
  }
}
ok(checked > 50, "ตรวจราคาขายคืนจริงหลายรายการ", checked);
// ช่องโหว่เดิมโดยตรง
ok((gearSellPrice("armor_t1") ?? 0) <= 20, "armor_t1 ขายคืน ≤ 20", gearSellPrice("armor_t1"));
ok((gearSellPrice("cloak_t1") ?? 0) <= 15 && (gearSellPrice("shoes_t1") ?? 0) <= 15, "cloak_t1/shoes_t1 ขายคืน ≤ 15", [gearSellPrice("cloak_t1"), gearSellPrice("shoes_t1")]);
// ของที่ร้านไม่ขาย: ราคาไม่ถูกเพดาน (เทียบสูตรเดิม · ยังขายได้มากกว่า 0)
const notInShop = Object.keys(ITEMS).find((id) => ITEMS[id].kind === "equip" && shopMinPrice(id) === undefined && (gearSellPrice(id) ?? 0) > 100);
ok(!!notInShop, "อุปกรณ์ที่ร้านไม่ขายยังมีราคารับซื้อตามสูตร", notInShop);

console.log(`\nผล: ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
if (fail) process.exit(1);
