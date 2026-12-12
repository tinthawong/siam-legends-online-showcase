// เทสต์ "แหล่งได้ของอุปกรณ์" (ร้านค้า T1+T2 + ดรอปอุปกรณ์จากมอน/บอส) ตามสวิตช์ ITEM_SOURCES_ENABLED (shared/sourceConfig.ts)
// กฎ/ราคา/ดรอปเป็นฟังก์ชันล้วน (ทุกรอบ) · ฝั่ง server ใช้ MapRoom จริง + SQLite จริงในหน่วยความจำ (migrations ทั้งชุด) — ไม่แตะ D1 ของเกม ไม่ใช้ wrangler
// รัน 2 รอบ (ปิด = เท่าเดิม · เปิดจำลองด้วย esbuild ไม่แก้ไฟล์จริง): node tools/run_test_sources.mjs
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { MapRoom } from "../server/src/MapRoom";
import { getMap, MAPS } from "../shared/map";
import { derive, newStats, MOBS } from "../shared/game";
import { NPCS } from "../shared/quests";
import { BOSS_DROP_SCALE, ITEM_SOURCES_ACTIVE, ITEM_SOURCES_ENABLED, SHOP_RATE } from "../shared/sourceConfig";
import { CLASS_IDS } from "../shared/classConfig";
import { CLASSES } from "../shared/classRules";
import { STAT_ROWS, gearOf } from "../shared/equipment";
import { ITEMS } from "../shared/items";
import { CATALOG, DROP_RULES, KILLS_PER_MIN, dropGroups, formulaPrice, goldPerKill, goldPerMin, planShopBuy, rollGearDrops, shopRows, shopVisible, sellersOf, sourcesOf, entryOf, weaponClassOf } from "../shared/itemSources";
import SHOPJ from "../shared/data/shop.json";
import MONS from "../shared/data/monsters.json";
import { equipOf, type D1Like, type ItemInst } from "../server/src/gearStore";
import { EQUIP_BASE_LIST } from "../shared/equipmentBase";
import { WEAPON_CLASS_OF } from "../shared/classConfig";
import { WBW_DEFS } from "../shared/worldBossWeapons";
import BOSS_DROPS from "../shared/data/bossDrops.json";
import { GEAR_SET_ENABLED } from "../shared/gearSetConfig";
// หมายเหตุ (2026-10-18 commit 7910dcf7 เทียร์อุปกรณ์ใหม่ T1–T10): tier เดิม T1/T2 ของร้านพ่อค้าอาวุธ = "ชุด" (set) 1/2 ในข้อมูลใหม่ (ทั้งคู่เป็นเทียร์ใหม่ T1 ใส่ได้ Lv10)
//   shop.json ขายตาม set แล้ว → เทสต์นี้ใช้ STAT_ROWS[id].set แทน tier · ราคาสูตรเปลี่ยนตามเบี้ยมอนใหม่ใน monsters.json (แก้เงินเฟ้อ) · ยาแดง/ยาฟ้า 50 เบี้ย (items.ts ผู้ใช้สั่ง 2026-10-18)
const priceOf = (npc: string, item: string) => shopRows(npc).find((r) => r.item === item)!.price;
const PA = priceOf("npc_weapon", "armor_t2"), PC = priceOf("npc_weapon", "cloak_t2"), PW = priceOf("npc_weapon", "wpn_muay_wrap_t2"), PP = priceOf("npc_potion", "potion_red");

let pass = 0, fail = 0;
/** พาผู้เล่นไปยืนที่ NPC (สลับห้องเป็นแมพของ NPC นั้น · NPC อยู่หลายแมพ 2026-10-20) */
const goNpc = (r: { room: Record<string, any>; p: Record<string, any> }, id: string) => { const n = NPCS[id]; r.room.map = getMap(n.map); r.p.mapId = n.map; r.p.x = n.x; r.p.y = n.y; };

const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };
const group = (s: string) => console.log(`• ${s}`);
const J = JSON.stringify;
const ON = ITEM_SOURCES_ACTIVE;
console.log(`โหมดแหล่งได้ของอุปกรณ์: ${ON ? "เปิด" : "ปิด"} (ITEM_SOURCES_ENABLED=${ITEM_SOURCES_ENABLED})`);
// ชุดนี้ตรวจกฎดรอปตามช่วงเลเวลมอนเดิม (dropGroups → เข้ากระเป๋าตรง) ซึ่งใช้เมื่อ GEAR_SET_ENABLED ปิดเท่านั้น · ค่าจริงในไฟล์ = เปิด (ดรอปตามแมพ หล่นพื้น · ตรวจใน test_gear_sets)
// ต้องรันผ่าน node tools/run_test_sources.mjs (ใส่ --gearset-flag=off ให้) — รันตรงด้วย run_ts.mjs จะได้ผลดรอปผิดชุด จึงหยุดพร้อมบอกเหตุ
if (GEAR_SET_ENABLED) { console.error("test_sources ต้องรันด้วย --gearset-flag=off (ใช้ node tools/run_test_sources.mjs)"); process.exit(1); }

/** ตัวสุ่มกำหนดได้ (mulberry32) */
const prng = (seed: number) => () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// =============== ข้อมูล/กฎ (ฟังก์ชันล้วน · ทุกรอบ) ===============
group("แค็ตตาล็อกและราคา");
{
  // เทียร์ใหม่ T1–T10 (379 ชิ้น รวมประดับตามเทียร์) + อาวุธพิเศษไม่มีเทียร์ 32 (ดันเจี้ยน bossDrops.json 8 + บอสโลก WBW 24 ผู้ใช้สั่ง 2026-10-23)
  ok(CATALOG.length === 411 && CATALOG.every((e) => !ITEMS[e.id]?.legacy && !ITEMS[e.id]?.bound), "แค็ตตาล็อก 411 ชิ้น (เทียร์ T1–T10 379 + อาวุธพิเศษ 32) ไม่มี legacy (เคียว หมวกฟาง หมวกเหล็ก สายสิญจน์) ไม่มีของผูกไอดี T0");
  ok(["sickle", "straw_hat", "iron_helmet", "sai_sin"].every((id) => !entryOf(id)), "ของ legacy ไม่เป็นแหล่งขาย/ดรอป");
  ok(CATALOG.filter((e) => e.high).length === 4 && CATALOG.filter((e) => e.slot === "accessory" && !e.tier).length === 5 && CATALOG.filter((e) => e.slot === "accessory").length === 69, "เครื่องประดับ 69 (ธรรมดาเดิม 5 + เกรดสูง 4 + ประดับตามเทียร์ 60)");
  // คำนวณราคาใหม่จาก monsters.json เองโดยไม่ใช้โค้ดที่ทดสอบ
  const mons = (MONS as { level: number; boss: boolean; moneyMin: number; moneyMax: number }[]).filter((m) => !m.boss);
  const nearest = (L: number) => mons.reduce((b, m) => (Math.abs(m.level - L) < Math.abs(b.level - L) || (Math.abs(m.level - L) === Math.abs(b.level - L) && m.level < b.level) ? m : b));
  const perMin = (L: number) => ((nearest(L).moneyMin + nearest(L).moneyMax) / 2) * (60 / SHOPJ.params.secPerKill);
  const r2 = (x: number) => { const p = Math.pow(10, Math.floor(Math.log10(x)) - 1); return Math.round(x / p) * p; };
  const rows = shopRows("npc_weapon").filter((r) => r.slot !== "use");
  const t2 = rows.filter((r) => STAT_ROWS[r.item].set === 2);
  ok(t2.length === 11, "T2 ที่ npc_weapon: เสื้อ ผ้าคลุม รองเท้า 3 + อาวุธ 8 (ยังไม่กรองสาย)", t2.length);
  let badPrice = 0;
  for (const r of t2) { const want = r2((SHOPJ.params.minutes as Record<string, number>)[r.slot] * perMin(STAT_ROWS[r.item].level)); if (r.price !== want) badPrice++; }
  ok(badPrice === 0, "ราคา T2 ทุกชิ้น = นาทีฟาร์มของช่อง × เบี้ยต่อนาทีที่เลเวลที่ใส่ได้ (คำนวณจาก monsters.json) ปัด 2 หลักสำคัญ");
  const minutesOf = (r: { price: number; item: string }) => r.price / perMin(STAT_ROWS[r.item].level);
  ok(t2.every((r) => minutesOf(r) >= 19.5 && minutesOf(r) <= 30.5), "ทุกชิ้นอยู่ที่ราว 20–30 นาทีของการฟาร์มที่เลเวลนั้น", t2.map((r) => [r.item, minutesOf(r).toFixed(1)]));
  ok(rows.filter((r) => STAT_ROWS[r.item].set === 1).map((r) => `${r.item}:${r.price}`).sort().join() === "armor_t1:40,cloak_t1:30,shoes_t1:30", "T1 ราคาเดิม 40/30/30");
  // เบี้ยต่อตัวมอนลดลงในชีตสมดุล (แก้เงินเฟ้อ) → ราคาสูตรลดตาม · ชุด 2 ใส่ได้ Lv10 ทั้งเสื้อและอาวุธ
  ok(goldPerKill(10) === 20 && Math.abs(KILLS_PER_MIN - 6.9) < 0.01 && Math.round(goldPerMin(10)) === 138 && formulaPrice("armor", 10) === 4100 && formulaPrice("weapon", 10) === 4100 && PA === 4100 && PC === 2800 && PW === 4100, "ตัวเลขอ้างอิง: Lv10 = 20 เบี้ย/ตัว · 6.9 ตัว/นาที · 138 เบี้ย/นาที · เสื้อชุด 2 = 4,100 · ผ้าคลุม 2,800 · อาวุธชุด 2 = 4,100", [goldPerKill(10), goldPerMin(10), PA, PC, PW]);
  ok(rows.every((r) => !ITEMS[r.item]?.legacy), "ร้านไม่ขาย legacy (หมวก T2 = iron_helmet ถูกตั้ง legacy จึงไม่มีขาย)");
  ok(SHOPJ.npcs.npc_potion.sell[0].item === "potion_red" && shopRows("npc_potion")[0].price === 50 && PP === ITEMS.potion_red.price, "แม่ค้ายาขาย potion_red ราคา 50 (จาก ITEMS · ผู้ใช้สั่ง 2026-10-18 แก้เงินเฟ้อ)");
  ok(sellersOf("potion_red").join() === "npc_potion" && sellersOf("armor_t2").join() === "npc_weapon" && sellersOf("armor_t5").length === 0, "sellersOf: ยา = แม่ค้ายา · เสื้อ T2 = พ่อค้าอาวุธ · T5 ไม่มีร้าน");
}
group("ร้าน: รายการที่ผู้เล่นเห็น (อาชีพ/เลเวล)");
{
  const vis = (lv: number, cls: string | null) => shopVisible("npc_weapon", lv, cls).filter((r) => r.slot !== "use").map((r) => r.item);
  ok(vis(5, null).join() === "armor_t1,cloak_t1,shoes_t1" || J(vis(5, null).sort()) === J(["armor_t1", "cloak_t1", "shoes_t1", "armor_t2", "cloak_t2", "shoes_t2"].sort()), "ไม่มีอาชีพ: ไม่เห็นอาวุธเลย (เห็นเสื้อ/ผ้าคลุม/รองเท้า)", vis(5, null));
  ok(vis(20, null).every((id) => STAT_ROWS[id].slot !== "weapon"), "ไม่มีอาชีพ Lv20: ยังไม่เห็นอาวุธ");
  for (const c of CLASS_IDS) {
    // หมอผีใช้อาวุธแบบฤๅษี (WEAPON_CLASS_OF ผู้ใช้สั่ง 2026-10-28) → ควรเห็นอาวุธสาย mage
    const wc = WEAPON_CLASS_OF[c] ?? c;
    const w = vis(20, c).filter((id) => STAT_ROWS[id].slot === "weapon");
    ok(w.length === 2 && w.every((id) => STAT_ROWS[id].cls === wc && STAT_ROWS[id].set === 2), `${c}: เห็นอาวุธชุด 2 ของสายตัวเอง (สายอาวุธ ${wc}) 2 ชิ้นเท่านั้น`, w);
  }
  ok(vis(9, "muay").includes("armor_t1") && !vis(10, "muay").includes("armor_t1") && vis(10, "muay").includes("armor_t2"), "T1 ขายถึง Lv9 · Lv10 ขึ้นไปเห็น T2");
  ok(!vis(1, "muay").some((id) => STAT_ROWS[id].tier === "T3"), "ไม่ขาย T3 ขึ้นไป");
}
group("ร้าน: planShopBuy (ฟังก์ชันล้วน)");
{
  const base = { npc: "npc_weapon", item: "armor_t2", count: 1, level: 10, money: PA, cls: "muay" as string | null, nearNpc: (n: string) => n === "npc_weapon", maxCount: 99, invLimit: null as number | null, haveKinds: [] as string[] };
  const code = (o: object) => { const r = planShopBuy({ ...base, ...o }); return r.ok ? "ok" : r.code; };
  ok(code({}) === "ok", "เงินพอดี เลเวลถึง ใกล้ร้าน = ผ่าน");
  ok(code({ money: PA - 1 }) === "NOT_ENOUGH_MONEY", "เงินขาด 1 = NOT_ENOUGH_MONEY");
  ok(code({ level: 9 }) === "LEVEL_TOO_LOW", "Lv9 ซื้อเสื้อ T2 (Lv10) = LEVEL_TOO_LOW");
  ok(code({ nearNpc: () => false }) === "TOO_FAR", "ไกลร้าน = TOO_FAR");
  ok(code({ item: "armor_t1", level: 10 }) === "LEVEL_TOO_HIGH" && code({ item: "armor_t1", level: 9 }) === "ok", "T1 Lv10 = LEVEL_TOO_HIGH · Lv9 ผ่าน");
  ok(code({ item: "wpn_muay_wrap_t2", level: 10, money: PW }) === "ok" && code({ item: "wpn_muay_wrap_t2", level: 9, money: PW }) === "LEVEL_TOO_LOW", "อาวุธชุด 2 สายตัวเอง (ใส่ได้ Lv10) Lv10 ผ่าน · Lv9 ไม่ผ่าน");
  ok(code({ item: "wpn_gun_rifle_t2", level: 20, money: PW }) === "WRONG_CLASS", "อาวุธสายอื่น = WRONG_CLASS");
  ok(code({ item: "wpn_muay_wrap_t2", level: 20, money: PW, cls: null }) === "NO_CLASS", "ไม่มีอาชีพซื้ออาวุธ = NO_CLASS");
  ok(code({ item: "armor_t5" }) === "NOT_FOR_SALE" && code({ npc: "npc_potion" }) === "NOT_FOR_SALE" && code({ item: "sickle" }) === "NOT_FOR_SALE", "ของนอกร้าน/ร้านผิด/legacy = NOT_FOR_SALE");
  ok(["x", 0, -1, 1.5, 100, NaN, null].every((c) => code({ count: c }) === "BAD_REQUEST") && code({ npc: 5 }) === "BAD_REQUEST" && code({ item: 5 }) === "BAD_REQUEST", "ข้อมูลผิดรูป = BAD_REQUEST");
  ok(code({ count: 2, money: PA * 2 }) === "ok" && code({ count: 2, money: PA * 2 - 1 }) === "NOT_ENOUGH_MONEY", "ซื้อ ×2 = ราคา × 2");
  ok(code({ invLimit: 2, haveKinds: ["a", "b"] }) === "INV_FULL" && code({ invLimit: 3, haveKinds: ["a", "b"] }) === "ok" && code({ invLimit: 2, haveKinds: ["a", "armor_t2"] }) === "ok", "กระเป๋าเต็ม (มีเพดาน) = INV_FULL · ชนิดที่มีอยู่แล้วไม่นับเพิ่ม");
  ok(code({ cls: "gun", item: "wpn_muay_wrap_t2", nearNpc: () => false }) === "WRONG_CLASS", "ลำดับตรวจ: อาชีพก่อนระยะ");
}

group("กฎดรอป: ช่วงเลเวล / tier / บอส / สาย");
{
  const W = DROP_RULES.window;
  let outside = 0, wrongWeapon = 0, legacy = 0;
  for (const L of [1, 5, 12, 20, 30, 45, 60, 80, 100, 150, 225]) for (const boss of [false, true]) for (const cls of [null, ...CLASS_IDS]) {
    for (const g of dropGroups(L, boss, cls)) for (const id of g.items) {
      const e = entryOf(id)!;
      if (e.level < L - W.below || e.level > L + W.above) outside++;
      if (e.slot === "weapon" && e.cls !== cls && e.cls !== weaponClassOf(cls)) wrongWeapon++;   // หมอผีได้อาวุธฤๅษี (WEAPON_CLASS_OF)
      if (ITEMS[id].legacy) legacy++;
    }
  }
  ok(outside === 0, "ทุกชิ้นที่เข้าข่ายมีเลเวลที่ใส่ได้อยู่ใน [เลเวลมอน −5, +10]", outside);
  ok(wrongWeapon === 0, "ไม่ดรอปอาวุธของสายอื่น/ไม่มีอาชีพ (ของที่สวมไม่ได้)");
  ok(legacy === 0, "ไม่ดรอป legacy");
  ok(dropGroups(20, false, null).every((g) => g.items.every((id) => entryOf(id)!.slot !== "weapon")), "ไม่มีอาชีพ: ไม่มีกลุ่มอาวุธ");
  const g20n = dropGroups(20, false, "muay"), g20b = dropGroups(20, true, "muay");
  ok(g20n.length > 0 && g20n.every((g) => g.chance >= 0.1 && g.chance <= 4), "มอนปกติ: โอกาสต่อกลุ่ม 0.1–4%", g20n.map((g) => [g.group, g.chance]));
  ok(BOSS_DROP_SCALE === 0.05, "ค่าคงที่ BOSS_DROP_SCALE = 0.05 (บอสเหลือ 5% ของตาราง)");
  const chBraw = DROP_RULES.boss.chance as Record<string, number>, rawOf = (g: string) => g === "acc" ? DROP_RULES.boss.acc : g === "accHigh" ? DROP_RULES.boss.accHigh.chance : chBraw[g];
  ok(g20b.length > 0 && g20b.every((g) => Math.abs(g.chance - rawOf(g.group) * BOSS_DROP_SCALE) < 1e-9 && g.chance >= 0.4 && g.chance <= 1.25), "บอส: โอกาสต่อกลุ่ม = ตาราง × BOSS_DROP_SCALE (0.4–1.25%)", g20b.map((g) => [g.group, g.chance]));
  ok(dropGroups(100, true, "muay").every((g) => Math.abs(g.chance - rawOf(g.group) * 0.05) < 1e-9) && dropGroups(80, true, null).filter((g) => g.group === "accHigh").every((g) => Math.abs(g.chance - 0.4) < 1e-9), "ทุก tier + เครื่องประดับ + เกรดสูงของบอสถูกคูณ (accHigh = 0.4%)");
  ok(g20n.every((g) => Math.abs(g.chance - (g.group === "acc" ? DROP_RULES.normal.acc : (DROP_RULES.normal.chance as Record<string, number>)[g.group])) < 1e-9), "มอนปกติ: โอกาสเท่าตารางเดิม ไม่ถูกคูณ");
  const chN = DROP_RULES.normal.chance as Record<string, number>, tiers = Object.keys(chN);
  ok(tiers.every((t, i) => i === 0 || chN[t] <= chN[tiers[i - 1]]), "ยิ่ง tier สูงยิ่งต่ำ/เท่าเดิม (มอนปกติ · T9=T10=1% ทุ่งดินแดง)");
  const chB = DROP_RULES.boss.chance as Record<string, number>, bt = Object.keys(chB);
  ok(bt.every((t, i) => i === 0 || chB[t] < chB[bt[i - 1]]) && bt.every((t) => chB[t] > (chN[t] ?? 0)), "ยิ่ง tier สูงยิ่งต่ำ (บอส) และตารางบอสสูงกว่ามอนปกติทุก tier (ก่อนคูณ)");
  // เทียร์ใหม่: T9/T10 ใส่ได้ Lv200 (เดิม Lv~96 ทุ่งดินแดง) · เครื่องประดับเกรดสูงใส่ได้ Lv15/30 (เดิม 80–95) — กฎ "ได้จากบอสเท่านั้น" ยังเหมือนเดิม (ช่วงเลเวลตาม window)
  ok(dropGroups(200, false, "muay").filter((g) => g.group === "T9" || g.group === "T10").every((g) => g.chance === 1) && dropGroups(200, false, "muay").some((g) => g.group === "T9") && dropGroups(200, false, "muay").some((g) => g.group === "T10"), "มอนปกติ Lv200: T9/T10 ดรอป 1%");
  ok(dropGroups(200, true, "muay").some((g) => g.group === "T9") && dropGroups(200, true, "muay").some((g) => g.group === "T10"), "T9 / T10 ดรอปจากบอส");
  ok(dropGroups(15, true, null).some((g) => g.group === "accHigh") && dropGroups(30, true, null).some((g) => g.group === "accHigh") && ![15, 30].some((L) => dropGroups(L, false, null).some((g) => g.group === "accHigh")), "เครื่องประดับเกรดสูง: เฉพาะบอส (มอนปกติไม่ดรอป)");
  ok(dropGroups(10, false, null).some((g) => g.group === "acc") && dropGroups(10, false, null).filter((g) => g.group === "acc")[0].items.includes("takrut"), "เครื่องประดับธรรมดาดรอปตามช่วงเลเวลมอน (ตะกรุด Lv10 จากมอน Lv~10)");
  // สุ่มจำนวนมาก: ความถี่ = โอกาส
  const trials = 400000;
  for (const [L, boss] of [[20, false], [20, true], [30, false], [45, true]] as [number, boolean][]) {
    const rng = prng(L * 7 + (boss ? 1 : 0)), groups = dropGroups(L, boss, "muay"), hits = new Map<string, number>();
    let any = 0;
    for (let i = 0; i < trials; i++) { const got = rollGearDrops(L, boss, "muay", rng); any += got.length; for (const id of got) { const g = groups.find((x) => x.items.includes(id))!; hits.set(g.group, (hits.get(g.group) ?? 0) + 1); } }
    const bad = groups.filter((g) => { const f = ((hits.get(g.group) ?? 0) / trials) * 100, sd = Math.sqrt((g.chance / 100) * (1 - g.chance / 100) / trials) * 100; return Math.abs(f - g.chance) > 5 * sd + 0.005; });
    ok(bad.length === 0, `สุ่ม ${trials.toLocaleString()} ครั้ง (Lv${L} ${boss ? "บอส" : "มอนปกติ"}): ความถี่ต่อกลุ่มตรงโอกาสในข้อมูล`, bad.map((g) => [g.group, g.chance, ((hits.get(g.group) ?? 0) / trials) * 100]));
    ok(Math.abs((any / trials) * 100 - groups.reduce((s, g) => s + g.chance, 0)) < 0.4, `  โอกาสรวมต่อครั้ง ≈ ผลรวมกลุ่ม (${groups.reduce((s, g) => s + g.chance, 0).toFixed(2)}%)`, (any / trials) * 100);
  }
  const rb = prng(5); let nb = 0, bb = 0;
  for (let i = 0; i < 100000; i++) { nb += rollGearDrops(30, false, "gun", rb).length; bb += rollGearDrops(30, true, "gun", rb).length; }
  ok(bb > 0, "บอสยังดรอปได้หลังคูณ (ไม่ใช่ 0 · ตัวคูณ 0.05 ทำให้บอสดรอปถี่กว่ามอนปกติต่อตัว)", [nb, bb]);
  // สุ่มเลือกชิ้นในกลุ่ม: ทุกชิ้นมีโอกาสถูกเลือก (ไม่เอนเอียงไปชิ้นแรก)
  const rr = prng(11), seen = new Set<string>();
  for (let i = 0; i < 200000; i++) for (const id of rollGearDrops(20, true, "mage", rr)) seen.add(id);
  const allMage20 = new Set(dropGroups(20, true, "mage").flatMap((g) => g.items));
  ok(seen.size === allMage20.size, "ทุกชิ้นในกลุ่มถูกสุ่มได้ (บอส Lv20 สาย mage)", [seen.size, allMage20.size]);
  ok(rollGearDrops(20, false, "muay", () => 0.999999).length === 0 && rollGearDrops(20, false, "muay", () => 0).length === dropGroups(20, false, "muay").length, "ตัวสุ่ม ~1 = ไม่ได้เลย · 0 = ได้ทุกกลุ่ม");
}

group("ความครบ: ทั้ง 119 ชิ้นมีแหล่งได้อย่างน้อย 1 แบบในข้อมูล");
{
  const rows: string[] = [];
  const none: string[] = [], tierMap = new Map<string, { shop: number; normal: number; boss: number; none: number; total: number }>();
  const spawned = new Set<number>(); for (const mp of Object.values(MAPS)) for (const type of Object.keys(mp.zones)) { const d = MOBS[type]; if (d?.level) spawned.add(d.level); }
  const spawnedBoss = new Set<number>(); for (const mp of Object.values(MAPS)) for (const type of Object.keys(mp.zones)) { const d = MOBS[type]; if (d?.boss && d.level) spawnedBoss.add(d.level); }
  for (const e of CATALOG) {
    const s = sourcesOf(e.id), g = e.high ? "เกรดสูง" : e.slot === "accessory" ? "เครื่องประดับ" : (e.tier as string);
    const t = tierMap.get(g) ?? tierMap.set(g, { shop: 0, normal: 0, boss: 0, none: 0, total: 0 }).get(g)!;
    t.total++; if (s.shop.length) t.shop++; if (s.normalMobLevels.length) t.normal++; if (s.bossLevels.length) t.boss++;
    if (!s.shop.length && !s.normalMobLevels.length && !s.bossLevels.length) { none.push(e.id); t.none++; }
  }
  // อาวุธพิเศษไม่มีเทียร์ได้จากระบบอื่น: ดันเจี้ยน (bossDrops.json) และบอสโลก (WBW_DEFS) — ไม่อยู่ในกฎร้าน/ดรอปของไฟล์นี้
  const special = new Set<string>([...(BOSS_DROPS as { items: { item: string }[] }).items.map((x) => x.item), ...WBW_DEFS.map((d) => d.item)]);
  ok(none.filter((id) => !special.has(id)).length === 0 && none.every((id) => !entryOf(id)!.tier), `ไม่มีชิ้นใดไม่มีแหล่งได้ (ทั้ง ${CATALOG.length} · อาวุธพิเศษ ${special.size} ได้จากดันเจี้ยน/บอสโลก)`, none.filter((id) => !special.has(id)));
  for (const [g, t] of [...tierMap].sort((a, b) => (a[0] < b[0] ? -1 : 1))) rows.push(`${g}: ${t.total} ชิ้น · ร้าน ${t.shop} · มอนปกติ ${t.normal} · บอส ${t.boss} · ไม่มีแหล่ง ${t.none}`);
  console.log("  สรุปแหล่งได้ต่อกลุ่ม:\n    " + rows.join("\n    "));
  // ชิ้นที่ได้เฉพาะจากบอส (T9/T10/เกรดสูง) ต้องไม่มีทางได้จากมอนปกติ
  const bossOnly = CATALOG.filter((e) => e.high);
  ok(bossOnly.every((e) => { const s = sourcesOf(e.id); return s.shop.length === 0 && s.normalMobLevels.length === 0 && s.bossLevels.length > 0; }), "เครื่องประดับเกรดสูง ได้จากบอสเท่านั้น (ไม่มีร้าน ไม่มีมอนปกติ)");
  ok(CATALOG.filter((e) => e.set === 1 || e.set === 2).every((e) => sourcesOf(e.id).shop.length > 0 || e.slot === "weapon" && e.set === 1), "ชุด 1/2 (นอกจากอาวุธชุด 1) มีร้านขายทุกชิ้น");
  const hi = CATALOG.filter((e) => e.high).map((e) => sourcesOf(e.id).bossLevels);
  ok(hi.every((b) => b.length > 0), "เครื่องประดับเกรดสูง: มีบอสใน monsters.json ที่ดรอปได้ (ช่วงเลเวลตาม window · ใส่ได้ Lv15/30 ตามเทียร์ใหม่)", hi);
  const reach = CATALOG.filter((e) => { const s = sourcesOf(e.id); return s.shop.length || s.normalMobLevels.some((L) => spawned.has(L)) || s.bossLevels.some((L) => spawnedBoss.has(L)); });
  console.log(`  ได้จริงในแมพที่เปิดแล้ว (ban-pak-ao, thung-na, pa-chai-len): ${reach.length}/${CATALOG.length} · ข้อมูลมีแหล่งแต่รอแมพ/บอสที่ยังไม่เปิด: ${CATALOG.length - reach.length}`);
  ok(reach.length > 0, "มีชิ้นที่ได้จริงในแมพปัจจุบัน");
}

// =============== ฝั่ง server ===============
const D1_MAX_VARS = 100;
type S = { sql: string; params: unknown[]; bind(...v: unknown[]): S; all<T>(): Promise<{ results: T[] }>; first<T>(): Promise<T | null> };
function makeDb() {
  const db = new DatabaseSync(":memory:");
  for (const f of readdirSync("migrations").filter((x) => x.endsWith(".sql")).sort()) db.exec(readFileSync(`migrations/${f}`, "utf8"));
  const state = { failNextBatch: false, batches: 0 };
  const mk = (sql: string, params: unknown[] = []): S => ({
    sql, params,
    bind: (...v) => { if (v.length > D1_MAX_VARS) throw new Error("D1_ERROR: too many SQL variables"); return mk(sql, v.map((x) => (x === undefined ? null : x))); },
    all: async <T,>() => ({ results: db.prepare(sql).all(...(params as never[])) as T[] }),
    first: async <T,>() => ((db.prepare(sql).get(...(params as never[])) as T | undefined) ?? null),
  });
  const d1 = {
    prepare: (sql: string) => mk(sql),
    batch: async (stmts: S[]) => {
      state.batches++; db.exec("BEGIN");
      try { for (const s of stmts) db.prepare(s.sql).run(...(s.params as never[])); if (state.failNextBatch) { state.failNextBatch = false; throw new Error("จำลองบันทึกล้มกลางทาง"); } db.exec("COMMIT"); }
      catch (e) { db.exec("ROLLBACK"); throw e; }
    },
  };
  const q = <T,>(sql: string, ...p: unknown[]) => db.prepare(sql).all(...(p as never[])) as T[];
  return { db, d1: d1 as unknown as D1Like & { batch: (s: unknown[]) => Promise<void> }, state, q };
}
const seedChar = (db: DatabaseSync, uid: string, level: number, money: number, cls: string | null = null) => {
  db.prepare("INSERT INTO characters (user_id, name, level, exp, map, x, y, gender, hair, eyes, str, agi, vit, int, dex, luk, stat_points, created_at, updated_at, equip, money, \"class\") VALUES (?, ?, ?, 0, 'ban-pak-ao', 5, 5, 'male', 'black', 'brown', 5, 5, 5, 5, 5, 5, 0, 0, 0, '{}', ?, ?)").run(uid, "ชื่อ" + uid, level, money, cls);
};
const origErr = console.error; let saveFailed = 0;
console.error = (...a: unknown[]) => { const t = String(a[0]); if (t.includes("save failed")) saveFailed++; else origErr(...a); };

function makeRoom(d1: D1Like, uid: string, level: number, o: { at?: string; money?: number; cls?: string | null; bag?: string[]; id?: string; party?: string[] } = {}) {
  const room = new MapRoom({ getWebSockets: () => [] } as never, { DB: d1, CHAT_HUB: { idFromName: () => "w", get: () => new Proxy({}, { get: () => () => Promise.resolve() }) } } as never) as unknown as Record<string, any>;
  room.map = getMap("ban-pak-ao");   // ตีมอนที่บ้านปากอ่าว · คุย NPC ใช้ goNpc (สลับไปแมพของ NPC)
  const log: Record<string, any>[] = [];
  const mkPlayer = (id: string, userId: string, lv: number, cls: string | null, at: string, money: number, bag: string[]) => {
    const ws = { send: (s: string) => log.push({ ...JSON.parse(s), _to: id }), deserializeAttachment: () => ({ id }), close: () => {} };
    const items: ItemInst[] = bag.map((item, i) => ({ id: `b${id}${i}`, item, enhance: 0, slot: null }));
    const st = newStats(), gear = gearOf(equipOf(items), {}), der = derive(lv, st, gear), pos = NPCS[at];
    const p: Record<string, any> = {
      id, kind: "player", name: "เทสต์" + id, userId, x: pos.x, y: pos.y, hp: der.maxHp, maxHp: der.maxHp, sp: der.maxSp, maxSp: der.maxSp, level: lv, dead: false,
      ws, der, st: { ...st }, points: 0, gear, money, quests: { active: {}, done: [] }, inv: new Map(), equip: equipOf(items), items, gearV: 1, gearRemoved: new Set(),
      exp: 0, path: [], target: null, auto: false, skillReady: {}, skill: null, mapId: "ban-pak-ao", cls, party: null,
    };
    room.players.set(id, p);
    return { p, ws };
  };
  const a = mkPlayer(o.id ?? "p1", uid, level, o.cls ?? null, o.at ?? "npc_weapon", o.money ?? 0, o.bag ?? []);
  const errors: unknown[] = [];
  const send = async (m: unknown, who = a) => { log.length = 0; if (RESET_RATE) who.p.shopTimes = []; try { await room.webSocketMessage(who.ws, J(m)); for (let i = 0; i < 500 && (who.p.shopBusy || who.p.clsBusy); i++) await new Promise((r) => setTimeout(r, 1)); } catch (e) { errors.push(e); } };
  const sendRaw = (m: unknown, who = a) => room.webSocketMessage(who.ws, J(m));
  return { room, p: a.p, log, send, sendRaw, errors, save: () => room.save([a.p]) as Promise<void>, add: (id: string, uid2: string, lv: number, cls: string | null, at = "npc_weapon") => mkPlayer(id, uid2, lv, cls, at, 0, []), types: () => log.map((m) => m.t) };
}
const countOf = (p: Record<string, any>, item: string) => p.items.filter((i: ItemInst) => i.item === item && i.slot === null).length;
const rowsOf = (q: ReturnType<typeof makeDb>["q"], uid: string) => q<{ id: string; item: string; slot: string | null }>("SELECT id, item, slot FROM item_instances WHERE owner_id = ? ORDER BY id", uid);
const moneyDb = (q: ReturnType<typeof makeDb>["q"], uid: string) => q<{ money: number }>("SELECT money FROM characters WHERE user_id = ?", uid)[0].money;
let RESET_RATE = true;   // ปกติล้างตัวนับอัตราก่อนส่งทุกครั้ง (เว้นเทสต์จำกัดอัตรา)
let rq = 0; const rid = () => `s${++rq}`;
const buy = (item: string, count = 1, reqId = rid(), npc = "npc_weapon") => ({ t: "shop_buy", npc, item, count, reqId });

if (!ON) {
  group("สวิตช์ปิด · พฤติกรรมเดิม 100% (ร้าน T1 เดิม / ไม่มีดรอปอุปกรณ์ / buy ไม่ตรวจ NPC)");
  const { db, d1, q, state } = makeDb(); seedChar(db, "u1", 5, 500);
  const r = makeRoom(d1, "u1", 5, { money: 500 });
  r.p.x = 3; r.p.y = 3;   // ไกลทุก NPC
  await r.send({ t: "buy", item: "potion_red", count: 3 });
  ok(r.p.money === 350 && r.p.inv.get("potion_red") === 3, "ปิดสวิตช์: buy ยาซื้อได้แม้ไม่อยู่ใกล้ NPC (ไม่ตรวจ NPC เหมือนเดิม) หัก 150 (3 × 50)", [r.p.money, r.p.inv.get("potion_red")]);
  const r2 = makeRoom(d1, "u1", 5, { money: 500 });
  await r2.send({ t: "shop_buy", npc: "npc_weapon", item: "armor_t1", count: 1 });
  ok(r2.log[0].t === "shop_error" && r2.log[0].code === "DISABLED", "shop_buy: ระบบอาชีพปิดอยู่ = DISABLED เหมือนเดิม");
  ok(state.batches === 0, "ไม่เรียก DB.batch");
  // ดรอป: ตัวสุ่มสุดทางที่ ON จะได้ทุกกลุ่ม แต่ OFF ต้องไม่มี gear_drop เลย
  const r3 = makeRoom(d1, "u1", 20, { cls: "muay" });
  r3.room.spawnMobs(); r3.room.gearRng = () => 0;
  const m = [...r3.room.mobs.values()][0] as Record<string, any>;
  const sv = Math.random; Math.random = () => 0.999;
  r3.log.length = 0; r3.room.killMob(m, r3.p, Date.now()); Math.random = sv;
  ok(!r3.log.some((x) => x.t === "gear_drop") && r3.p.items.length === 0, "ปิดสวิตช์: มอนตาย = ไม่มีดรอปอุปกรณ์ ไม่มี gear_drop", r3.types());
  const bossM = [...r3.room.mobs.values()].find((x: any) => MOBS[x.type]?.boss) as Record<string, any>;
  r3.log.length = 0; Math.random = () => 0.999; r3.room.killMob(bossM, r3.p, Date.now()); Math.random = sv;
  ok(!r3.log.some((x) => x.t === "gear_drop") && r3.p.items.length === 0, "ปิดสวิตช์: บอสตายก็ไม่ดรอปอุปกรณ์");
  ok(r.errors.length === 0 && r2.errors.length === 0 && r3.errors.length === 0, "ไม่มี exception");
}

if (ON) {
  group("เปิดสวิตช์ · ร้าน: เปิดหน้าร้านตามอาชีพ/เลเวล");
  {
    const { db, d1 } = makeDb(); seedChar(db, "u1", 20, 0);
    const r = makeRoom(d1, "u1", 20, { cls: "gun" });
    r.log.length = 0; r.room.openDialog(r.p, "npc_weapon");
    const m = r.log[0];
    ok(m.t === "shop_open" && m.title === "ร้านพ่อค้าอาวุธ" && m.items.every((x: { item: string }) => STAT_ROWS[x.item].slot !== "weapon" || STAT_ROWS[x.item].cls === "gun") && m.items.filter((x: { item: string }) => STAT_ROWS[x.item].slot === "weapon").length === 2, "Lv20 สายปืน: เห็นอาวุธ T2 สายปืน 2 ชิ้น (ไม่เห็นสายอื่น)", m.items);
    ok(m.items.every((x: { price: number; minLevel: number }) => x.price > 0 && x.minLevel >= 1), "ทุกรายการมีราคาและเลเวลที่ใส่ได้");
    r.p.cls = null; r.log.length = 0; r.room.openDialog(r.p, "npc_weapon");
    ok(r.log[0].t === "shop_open" && r.log[0].items.every((x: { item: string }) => STAT_ROWS[x.item].slot !== "weapon"), "ไม่มีอาชีพ: หน้าร้านไม่มีอาวุธ");
    r.p.level = 10; r.p.cls = "muay"; r.log.length = 0; r.room.openDialog(r.p, "npc_weapon");
    ok(!r.log[0].items.some((x: { item: string }) => x.item === "armor_t1") && r.log[0].items.some((x: { item: string }) => x.item === "armor_t2"), "Lv10: ไม่มี T1 แล้ว มี T2");
    r.log.length = 0; r.room.openDialog(r.p, "npc_potion");
    // ร้านยาเพิ่มยาหลายขนาด (shop.json) + อาหารสัตว์เลี้ยง pf_* (ระบบสัตว์เลี้ยง) ภายหลัง → ตรวจว่ายาครบตาม shopRows ราคาจาก ITEMS และไม่มีอุปกรณ์
    const pots = r.log[0].items.filter((x: { item: string }) => /^potion_/.test(x.item)).map((x: { item: string; price: number }) => `${x.item}:${x.price}`).join();
    ok(r.log[0].t === "shop_open" && pots === shopRows("npc_potion").map((x) => `${x.item}:${ITEMS[x.item].price}`).join() && r.log[0].items.every((x: { item: string }) => !STAT_ROWS[x.item]), "แม่ค้ายา: หน้าต่างร้านมียาครบตาม shop.json ราคาจาก ITEMS (ไม่มีอุปกรณ์ให้ซื้อ)", r.log[0]);
  }
  group("เปิดสวิตช์ · ร้าน: ซื้อสำเร็จ (DB.batch เดียว หักเงิน+เพิ่มไอเทม)");
  {
    const { db, d1, q, state } = makeDb(); seedChar(db, "u1", 10, 500000, "muay");
    const r = makeRoom(d1, "u1", 10, { money: 500000, cls: "muay" });
    const id = rid();
    await r.send(buy("armor_t2", 1, id));
    const ok1 = r.log.find((m) => m.t === "shop_ok");
    ok(!!ok1 && ok1.reqId === id && ok1.item === "armor_t2", "ตอบ shop_ok พร้อม reqId", r.types());
    ok(r.p.money === 500000 - PA && moneyDb(q, "u1") === 500000 - PA && state.batches === 1, `หัก ${PA} เบี้ย ทั้งในหน่วยความจำและ D1 (batch เดียว)`, [r.p.money, moneyDb(q, "u1")]);
    ok(rowsOf(q, "u1").length === 1 && rowsOf(q, "u1")[0].item === "armor_t2" && rowsOf(q, "u1")[0].slot === null && countOf(r.p, "armor_t2") === 1, "D1 มี instance เสื้อ T2 1 ชิ้นในกระเป๋า · หน่วยความจำตรงกัน");
    ok(r.log.some((m) => m.t === "inv") && r.log.some((m) => m.t === "stats" && m.self.money === 500000 - PA), "ส่ง inv + stats ใหม่");
    await r.send(buy("armor_t2", 1, id));
    ok(r.log[0].t === "shop_ok" && r.p.money === 500000 - PA && rowsOf(q, "u1").length === 1 && state.batches === 1, "reqId ซ้ำ = ผลเดิม ไม่หักซ้ำ ไม่เพิ่มของ ไม่เขียน D1 ซ้ำ");
    await r.send(buy("cloak_t2", 2));
    ok(r.p.money === 500000 - PA - PC * 2 && countOf(r.p, "cloak_t2") === 2 && rowsOf(q, "u1").length === 3, "ซื้อ ×2 หัก 2 เท่า ได้ 2 instance");
    await r.save();
    ok(saveFailed === 0 && rowsOf(q, "u1").length === 3 && moneyDb(q, "u1") === 500000 - PA - PC * 2, "save รอบถัดไปไม่ซ้ำ/ไม่ทับ (3 แถว เงินตรง)", [saveFailed, rowsOf(q, "u1").length, moneyDb(q, "u1")]);
    // สวมใส่ได้จริง
    await r.send({ t: "equip", item: "armor_t2" });
    ok(equipOf(r.p.items).armor === "armor_t2", "ของที่ซื้อสวมได้ (ผ่านด่านเลเวล/สาย)");
  }
  group("เปิดสวิตช์ · แม่ค้ายา: ซื้อยาแดง/ยาฟ้าจากหน้าต่างร้าน (shop_buy) 50 เบี้ย เข้ากระเป๋า + D1");
  {
    const { db, d1, q, state } = makeDb(); seedChar(db, "u1", 20, 1000, "muay");
    const r = makeRoom(d1, "u1", 20, { money: 1000, cls: "muay" });
    const invDb = (item: string) => q<{ count: number }>("SELECT count FROM inventory WHERE user_id='u1' AND item=?", item)[0]?.count ?? 0;
    goNpc(r, "npc_potion");
    await r.send(buy("potion_red", 1, rid(), "npc_potion"));
    ok(r.log.some((m) => m.t === "shop_ok" && m.item === "potion_red") && r.p.money === 1000 - PP && r.p.inv.get("potion_red") === 1 && invDb("potion_red") === 1 && moneyDb(q, "u1") === 1000 - PP && state.batches === 1, `ซื้อยาแดง 1 ขวด: หัก ${PP} เข้ากระเป๋า และ D1 ตรง`, [r.p.money, r.p.inv.get("potion_red"), invDb("potion_red")]);
    ok(r.log.some((m) => m.t === "inv") && r.log.some((m) => m.t === "stats" && m.self.money === 1000 - PP), "ส่ง inv + stats ใหม่");
    await r.send(buy("potion_red", 1, rid(), "npc_potion")); await r.send(buy("potion_sky", 1, rid(), "npc_potion"));
    ok(r.p.money === 1000 - PP * 3 && r.p.inv.get("potion_red") === 2 && r.p.inv.get("potion_sky") === 1 && invDb("potion_red") === 2 && invDb("potion_sky") === 1 && moneyDb(q, "u1") === 1000 - PP * 3, "ซื้อต่อเนื่อง: ยาแดงรวม 2 ยาฟ้า 1 (กองซ้อน) หักรวม 3 ขวด");
    const id = rid(); await r.send(buy("potion_red", 1, id, "npc_potion")); const m1 = r.p.money; await r.send(buy("potion_red", 1, id, "npc_potion"));
    ok(r.p.money === m1 && r.p.inv.get("potion_red") === 3, "reqId ซ้ำ = ผลเดิม ไม่หักซ้ำ");
    r.p.money = 40; await r.send(buy("potion_red", 1, rid(), "npc_potion"));
    ok(r.log[0].code === "NOT_ENOUGH_MONEY" && r.p.inv.get("potion_red") === 3, "เบี้ยไม่พอ → NOT_ENOUGH_MONEY ไม่ได้ยา");
    r.p.money = 1000; r.p.x = 3; r.p.y = 3; await r.send(buy("potion_red", 1, rid(), "npc_potion"));
    ok(r.log[0].code === "TOO_FAR" && r.p.inv.get("potion_red") === 3, "ไกลแม่ค้า → TOO_FAR");
    goNpc(r, "npc_potion"); state.failNextBatch = true;
    await r.send(buy("potion_red", 1, rid(), "npc_potion"));
    ok(r.log[0].code === "SAVE_FAILED" && r.p.money === 1000 && r.p.inv.get("potion_red") === 3 && invDb("potion_red") === 3, "บันทึก D1 ล้ม → ไม่หักเบี้ย ไม่ได้ยา (ย้อนทั้งก้อน)");
  }
  group("เปิดสวิตช์ · ร้าน: ปฏิเสธ (เงิน/ระยะ/อาชีพ/เลเวล/รัว/ล้มกลางทาง)");
  {
    const { db, d1, q, state } = makeDb(); seedChar(db, "u1", 20, 1000000, "muay");
    const r = makeRoom(d1, "u1", 20, { money: 1000000, cls: "muay" });
    const snap = () => J([r.p.money, r.p.items.length, moneyDb(q, "u1"), rowsOf(q, "u1").length]);
    r.p.money = 100;
    const s0 = snap();
    await r.send(buy("armor_t2"));
    ok(r.log[0]?.t === "shop_error" && r.log[0].code === "NOT_ENOUGH_MONEY" && snap() === s0 && state.batches === 0, "เงินไม่พอ → NOT_ENOUGH_MONEY ไม่หักเงิน ไม่เขียน D1", [r.log[0], snap()]);
    r.p.money = 1000000;
    const s1 = snap();
    r.p.x = 3; r.p.y = 3; await r.send(buy("armor_t2")); ok(r.log[0].code === "TOO_FAR" && snap() === s1, "ไกลร้าน → TOO_FAR"); goNpc(r, "npc_weapon");
    r.p.cls = "gun"; await r.send(buy("wpn_muay_wrap_t2")); ok(r.log[0].code === "WRONG_CLASS" && snap() === s1, "อาวุธสายอื่น → WRONG_CLASS");
    r.p.cls = null; await r.send(buy("wpn_muay_wrap_t2")); ok(r.log[0].code === "NO_CLASS" && snap() === s1, "ไม่มีอาชีพซื้ออาวุธ → NO_CLASS"); r.p.cls = "muay";
    r.p.level = 9; await r.send(buy("wpn_muay_wrap_t2")); ok(r.log[0].code === "LEVEL_TOO_LOW" && snap() === s1, "Lv9 ซื้ออาวุธชุด 2 (ใส่ได้ Lv10) → LEVEL_TOO_LOW");
    r.p.level = 20; await r.send(buy("armor_t1")); ok(r.log[0].code === "LEVEL_TOO_HIGH" && snap() === s1, "Lv20 ซื้อ T1 → LEVEL_TOO_HIGH");
    await r.send(buy("armor_t5")); ok(r.log[0].code === "NOT_FOR_SALE", "ของที่ร้านไม่ขาย → NOT_FOR_SALE");
    await r.send(buy("potion_red")); ok(r.log[0].code === "NOT_FOR_SALE" && snap() === s1, "ยาผ่าน shop_buy ไม่ได้ (ต้องใช้ buy ที่แม่ค้า)");
    await r.send({ t: "shop_buy", npc: "npc_weapon", item: "armor_t2", count: 1 });
    ok(r.log[0].code === "BAD_REQUEST" && r.log[0].reqId === undefined, "ไม่มี reqId → BAD_REQUEST");
    await r.send(buy("armor_t2", 0)); await r.send(buy("armor_t2", 1.5)); ok(r.log[0].code === "BAD_REQUEST" && snap() === s1, "จำนวนผิดรูป → BAD_REQUEST");
    await r.send({ t: "shop_buy", npc: "npc_weapon", item: "armor_t2", count: 1, reqId: "x".repeat(65) }); ok(r.log[0].code === "BAD_REQUEST", "reqId ยาวเกิน → BAD_REQUEST");
    r.room.invLimit = 1; r.p.inv.set("aa", 1); r.p.inv.set("bb", 1);
    await r.send(buy("armor_t2")); ok(r.log[0].code === "INV_FULL" && snap() === s1, "กระเป๋าเต็ม (มีเพดาน) → INV_FULL ไม่หักเงิน"); r.room.invLimit = null; r.p.inv.clear();
    ok(r.errors.length === 0 && state.batches === 0, "ไม่มี exception · ไม่เรียก DB เลยตลอดการปฏิเสธ");
  }
  {
    const { db, d1, q, state } = makeDb(); seedChar(db, "u1", 10, 500000, "muay");
    const r = makeRoom(d1, "u1", 10, { money: 500000, cls: "muay" });
    const before = J([r.p.money, r.p.items, moneyDb(q, "u1")]);
    state.failNextBatch = true; saveFailed = 0;
    const id = rid();
    await r.send(buy("armor_t2", 1, id));
    ok(r.log.length === 1 && r.log[0].t === "shop_error" && r.log[0].code === "SAVE_FAILED" && r.log[0].reqId === id, "batch ล้มกลางทาง → SAVE_FAILED", r.log);
    ok(J([r.p.money, r.p.items, moneyDb(q, "u1")]) === before && rowsOf(q, "u1").length === 0 && r.p.shopBusy === null, "ล้ม = ไม่แตะหน่วยความจำ · D1 ย้อนทั้งก้อน (เงินไม่หัก ไม่มี instance) · ไม่ค้าง busy");
    await r.send(buy("armor_t2", 1, id));
    ok(r.log.some((m) => m.t === "shop_ok") && r.p.money === 500000 - PA && rowsOf(q, "u1").length === 1, "ลองใหม่ด้วย reqId เดิมสำเร็จ");
  }
  {
    // รัว: ยิงเร็วเกินอัตรา / ซ้อนระหว่างบันทึก
    const { db, d1, q, state } = makeDb(); seedChar(db, "u1", 10, 5000000, "muay");
    const r = makeRoom(d1, "u1", 10, { money: 5000000, cls: "muay" });
    const a = r.sendRaw(buy("armor_t2", 1, "A")), b = r.sendRaw(buy("armor_t2", 1, "B"));
    await Promise.all([a, b]);
    for (let i = 0; i < 500 && r.p.shopBusy; i++) await new Promise((x) => setTimeout(x, 1));
    ok(r.log.filter((m) => m.t === "shop_ok").length === 1 && r.log.some((m) => m.t === "shop_error" && m.code === "BUSY" && m.reqId === "B"), "คำขอที่สองระหว่างบันทึก = BUSY (ผ่านได้คำขอเดียว)", r.log.map((m) => m.t + (m.code ?? "")));
    ok(r.p.money === 5000000 - PA && countOf(r.p, "armor_t2") === 1 && rowsOf(q, "u1").length === 1, "ผลมีแค่ซื้อครั้งเดียว (เงิน/ของ/D1 ตรงกัน)");
    // จำกัดอัตรา 40 ครั้ง/10 วิ
    const codes: string[] = []; RESET_RATE = false; r.p.shopTimes = [];
    // SHOP_RATE.max เพิ่มจาก 40 เป็น 60 (commit 5ed2636a ขายของจำนวนมากติดกัน) → อ่านค่าจาก config
    for (let i = 0; i < SHOP_RATE.max + 8; i++) { await r.send(buy("armor_t5")); codes.push(r.log[0].code); }
    RESET_RATE = true;
    ok(codes.slice(0, SHOP_RATE.max).every((c) => c === "NOT_FOR_SALE") && codes.slice(SHOP_RATE.max).every((c) => c === "RATE_LIMITED"), `ยิงถี่เกิน ${SHOP_RATE.max} ครั้ง/10 วิ = RATE_LIMITED`, codes);
    ok(state.batches === 1, "DB.batch ถูกเรียกครั้งเดียวตลอด");
  }
  group("เปิดสวิตช์ · buy ยา: ต้องอยู่ใกล้แม่ค้ายา");
  {
    const { db, d1 } = makeDb(); seedChar(db, "u1", 5, 1000);
    const r = makeRoom(d1, "u1", 5, { money: 1000, at: "npc_weapon" });
    r.p.y -= 1;   // ยืนด้านเหนือพ่อค้าอาวุธ: แม่ค้ายาอยู่ห่างลงไป 2 ช่อง (ย้ายมาใกล้ลานกลางแล้ว) ต้องห่างเกินระยะคุย (TALK_RANGE 2) ถึงเป็นกรณี "ไม่ได้อยู่ใกล้แม่ค้ายา"
    await r.send({ t: "buy", item: "potion_red", count: 3 });
    ok(r.p.money === 1000 && !r.p.inv.get("potion_red") && r.log.some((m) => m.t === "notice"), "อยู่ที่พ่อค้าอาวุธ (ไม่ใช่แม่ค้ายา): ซื้อยาไม่ได้ + แจ้งข้อความ");
    goNpc(r, "npc_potion");
    await r.send({ t: "buy", item: "potion_red", count: 3 });
    ok(r.p.money === 1000 - 3 * PP && r.p.inv.get("potion_red") === 3 && r.log.some((m) => m.t === "inv"), `ใกล้แม่ค้ายา: ซื้อได้ (หัก 3 × ${PP})`);
    r.p.shopBusy = "x"; await r.send({ t: "buy", item: "potion_red", count: 1 });
    ok(r.p.money === 1000 - 3 * PP, "ระหว่างบันทึกการซื้อในร้าน: buy ถูกเมิน (กันเบี้ยติดลบ)"); r.p.shopBusy = null;
    await r.send({ t: "buy", item: "armor_t2", count: 1 });
    ok(r.p.money === 1000 - 3 * PP && countOf(r.p, "armor_t2") === 0, "buy ซื้ออุปกรณ์ไม่ได้ (ไม่มีราคาใน ITEMS)");
  }

  group("เปิดสวิตช์ · ดรอปอุปกรณ์ (MapRoom.killMob จริง)");
  {
    const { db, d1 } = makeDb(); seedChar(db, "u1", 20, 0, "muay");
    const r = makeRoom(d1, "u1", 20, { cls: "muay", at: "npc_muay" });
    r.room.spawnMobs(); r.room.gearRng = () => 0;   // ติดทุกกลุ่ม · เลือกชิ้นแรกของกลุ่ม
    const mobs = [...r.room.mobs.values()] as Record<string, any>[];
    const normal = mobs.find((x) => !MOBS[x.type].boss && MOBS[x.type].level === 5) ?? mobs.find((x) => !MOBS[x.type].boss)!;
    const boss = mobs.find((x) => MOBS[x.type].boss)!;
    const kill = (m: Record<string, any>, who = r) => { who.log.length = 0; const sv = Math.random; Math.random = () => 0.999; try { who.room.killMob(m, who.p, Date.now()); } finally { Math.random = sv; } };
    const expectFor = (m: Record<string, any>, cls: string | null) => dropGroups(MOBS[m.type].level ?? 1, MOBS[m.type].boss === true, cls).map((g) => g.items[0]);
    kill(normal);
    let got = r.p.items.map((i: ItemInst) => i.item).sort();
    ok(J(got) === J(expectFor(normal, "muay").sort()) && got.length > 0, `มอนปกติ Lv${MOBS[normal.type].level}: ได้ตามกลุ่มที่เข้าข่าย (ตัวสุ่ม 0 = ทุกกลุ่ม)`, [got, expectFor(normal, "muay")]);
    ok(r.log.filter((m) => m.t === "gear_drop").map((m) => m.item).sort().join() === got.join() && r.log.some((m) => m.t === "inv"), "ส่ง gear_drop ต่อชิ้น + inv");
    ok(got.every((id: string) => { const e = entryOf(id)!; return e.slot !== "weapon" || e.cls === "muay"; }), "อาวุธที่ได้เป็นสายผู้เล่นเท่านั้น");
    r.p.items.length = 0;
    kill(boss);
    got = r.p.items.map((i: ItemInst) => i.item).sort();
    ok(J(got) === J(expectFor(boss, "muay").sort()) && got.length >= dropGroups(MOBS[normal.type].level ?? 1, false, "muay").length, "บอสตาย: ได้ตามกลุ่มของบอส (ไม่น้อยกว่ามอนปกติ)", got);
    r.p.items.length = 0;
    // บอสใช้ตารางโอกาสของบอส: ตัวสุ่ม 5% → มอนปกติ (โอกาส ≤1.5%) ไม่ได้ แต่บอส (โอกาส ≥8%) ได้ทุกกลุ่ม
    r.room.gearRng = () => 0.0036; kill(normal); const nGot = r.p.items.length; r.p.items.length = 0; kill(boss); const bGot = r.p.items.length; r.p.items.length = 0;   // ตัวสุ่ม 0.36%: ต่ำกว่าโอกาสมอนปกติทุกกลุ่ม แต่สูงกว่าบางกลุ่มของบอส
    const nExp = dropGroups(MOBS[normal.type].level ?? 1, false, "muay").filter((g) => g.chance > 0.36).length, bExp = dropGroups(MOBS[boss.type].level ?? 1, true, "muay").filter((g) => g.chance > 0.36).length, bAll = dropGroups(MOBS[boss.type].level ?? 1, true, "muay").length;
    ok(nGot === nExp && nGot > 0 && bGot === bExp && bGot > 0 && bGot <= bAll, "บอสใช้โอกาสหลังคูณ (ตัวสุ่ม 0.36%: มอนปกติได้ทุกกลุ่ม · บอสได้เฉพาะกลุ่มที่โอกาส > 0.36%)", [nGot, nExp, bGot, bExp]);
    r.room.gearRng = () => 0;
    // ตัวสุ่มสูง = ไม่ได้
    r.room.gearRng = () => 0.9999; kill(normal); ok(r.p.items.length === 0 && !r.log.some((m) => m.t === "gear_drop"), "ตัวสุ่มพลาด = ไม่ได้อุปกรณ์");
    // ไม่มีอาชีพ: ไม่ได้อาวุธ
    r.room.gearRng = () => 0; r.p.cls = null; kill(boss);
    ok(r.p.items.length > 0 && r.p.items.every((i: ItemInst) => entryOf(i.item)!.slot !== "weapon"), "ไม่มีอาชีพ: ได้เฉพาะเสื้อผ้า/เครื่องประดับ ไม่ได้อาวุธ");
    r.p.items.length = 0; r.p.cls = "muay";
    // วัตถุดิบ/ยาเดิมยังดรอปตามเดิม (ไม่ชนกัน)
    r.log.length = 0; const sv = Math.random; Math.random = () => 0; r.room.killMob(normal, r.p, Date.now()); Math.random = sv;
    const drops = r.log.filter((m) => m.t === "drop").map((m) => m.g.item);
    ok(!drops.includes("potion_red") && !drops.includes("potion_sky") && drops.some((d: string) => ITEMS[d].kind === "material") && r.p.items.length > 0, "ไม่ดรอปยาแล้ว (ผู้ใช้สั่ง) · วัตถุดิบยังหล่นพื้น และอุปกรณ์เข้ากระเป๋าแยกกัน", drops);
    r.p.items.length = 0;
    // กระเป๋าเต็ม (มีเพดาน): หล่นที่พื้น ไม่หาย
    r.room.invLimit = 1; r.p.inv.set("z1", 1); r.p.inv.set("z2", 1);
    kill(normal);
    const ground = [...r.room.ground.values()].filter((g: any) => g.owner === r.p.id && entryOf(g.item));
    ok(r.p.items.length === 0 && ground.length === dropGroups(MOBS[normal.type].level ?? 1, false, "muay").length && !r.log.some((m) => m.t === "gear_drop"), "กระเป๋าเต็ม: อุปกรณ์หล่นที่พื้นให้เจ้าของเก็บ (ไม่หาย ไม่เข้ากระเป๋า)", [r.p.items.length, ground.length]);
    ok(r.log.some((m) => m.t === "drop" && entryOf(m.g.item)), "ส่ง drop ให้ผู้ฆ่า"); r.room.invLimit = null; r.room.ground.clear(); r.p.inv.clear();
    ok(r.errors.length === 0, "ไม่มี exception", r.errors);
  }
  {
    // ปาตี้: ผู้ได้แบ่ง EXP สุ่มคนละครั้งตามอาชีพของตัวเอง
    const { db, d1 } = makeDb(); seedChar(db, "u1", 30, 0, "muay");
    const r = makeRoom(d1, "u1", 30, { cls: "muay", at: "npc_muay", id: "p1" });
    const o = r.add("p2", "u2", 30, "gun", "npc_muay");
    const o3 = r.add("p3", "u3", 30, "mage", "npc_muay");   // คนนอกปาตี้ ไม่ได้
    r.room.spawnMobs(); r.room.gearRng = () => 0;
    const m = [...r.room.mobs.values()].find((x: any) => MOBS[x.type].boss) as Record<string, any>;
    r.p.x = m.x; r.p.y = m.y; o.p.x = m.x; o.p.y = m.y; o3.p.x = m.x; o3.p.y = m.y;
    r.p.party = { members: ["u1", "u2"], rev: 1 }; o.p.party = { members: ["u1", "u2"], rev: 1 };
    const sv = Math.random; Math.random = () => 0.999; r.log.length = 0; r.room.killMob(m, r.p, Date.now()); Math.random = sv;
    const L = MOBS[m.type].level ?? 1;
    const g1 = r.p.items.map((i: ItemInst) => i.item).sort(), g2 = o.p.items.map((i: ItemInst) => i.item).sort();
    ok(J(g1) === J(dropGroups(L, true, "muay").map((g) => g.items[0]).sort()) && J(g2) === J(dropGroups(L, true, "gun").map((g) => g.items[0]).sort()), "ผู้ฆ่าได้ตามสายมวย · เพื่อนปาตี้ได้ตามสายปืน (สุ่มคนละครั้ง)", [g1, g2]);
    ok(r.log.filter((x) => x.t === "gear_drop" && x._to === "p2").length === g2.length, "ข้อความ gear_drop ส่งถึงเพื่อนร่วมปาตี้ด้วย");
    // เทียร์ใหม่รวมอาวุธกับเสื้อผ้าในกลุ่มเทียร์เดียวกัน (ชิ้นแรกของกลุ่มเป็นเสื้อ) → ฆ่าบอสอีกครั้งด้วยตัวสุ่ม "ติดทุกกลุ่ม แต่เลือกชิ้นท้ายของกลุ่ม" (อาวุธ เรียง id ท้าย)
    r.p.items.length = 0; o.p.items.length = 0; let k = 0; r.room.gearRng = () => (k++ % 2 === 0 ? 0 : 0.9999);
    Math.random = () => 0.999; r.room.killMob(m, r.p, Date.now()); Math.random = sv;
    const h1 = r.p.items.map((i: ItemInst) => i.item), h2 = o.p.items.map((i: ItemInst) => i.item);
    ok(h1.some((id: string) => STAT_ROWS[id].slot === "weapon" && STAT_ROWS[id].cls === "muay") && h2.some((id: string) => STAT_ROWS[id].slot === "weapon" && STAT_ROWS[id].cls === "gun"), "อาวุธที่ได้ต่างกันตามสายของแต่ละคน", [h1, h2]);
    r.room.gearRng = () => 0;
    ok(o3.p.items.length === 0, "ผู้เล่นนอกปาตี้ในแมพเดียวกันไม่ได้อะไร");
  }
}
console.error = origErr;
group("ยาฟ้า (ยามานา): แม่ค้ายาขายราคาเดียวกับยาแดง");
ok(sellersOf("potion_sky").join() === "npc_potion" && ITEMS.potion_sky.price === ITEMS.potion_red.price && ITEMS.potion_sky.price === 50, "ยาฟ้าขายที่แม่ค้ายา (npc_potion) ราคา 50 เบี้ย เท่ายาแดง (ผู้ใช้สั่ง)");
// ร้านยาเพิ่มขนาดกลาง/พิเศษ/โถ/ยาม่วง ภายหลัง (commits 9f559ec1, 6af70e57) · ราคาตาม ITEMS
ok(shopRows("npc_potion").map((r) => `${r.item}:${r.price}`).join() === "potion_red:50,potion_sky:50,potion_red_mid:120,potion_sky_mid:120,potion_red_big:250,potion_sky_big:250,potion_red_xl:840,potion_sky_xl:1660,potion_red_jar:1340,potion_sky_jar:2660,potion_purple:8000", "รายการร้านแม่ค้ายา = ยาแดง/ยาฟ้า 50 · กลาง 120 · ใหญ่ 250 · พิเศษ 840/1,660 · โถ 1,340/2,660 · ยาม่วง 8,000");

console.log(`\nผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
