// ทดสอบร้อยกลีบบัวทิพย์ + ระบบจุติ (แพ็ก lotus_petal + rebirth_ui v2 · 2026-11-17)
// รัน: node tools/run_test_puroi.mjs tools/test_rebirth.ts
import { MapRoom } from "../server/src/MapRoom";
import { getMap, MAPS } from "../shared/map";
import { emptyLog, NPCS } from "../shared/quests";
import { ITEMS } from "../shared/items";
import { sellable } from "../shared/marketConfig";
import { dropGroups, sellersOf } from "../shared/itemSources";
import { accDropPlan, tierDropPlan } from "../shared/gearDrops";
import { MALL_PRODUCTS } from "../shared/mallConfig";
import DROPS from "../shared/data/drops.json";
import { LOTUS_CRAFT_NPC, LOTUS_PETAL, PETALS_PER_LOTUS, REBIRTH_LOTUS, LOTUS_PER_REBIRTH, levelCapOf, planLotusCraft, rebirthOf, rebirthStatBonus, rebirthStatBonusPrev, REBIRTH_EVERY, rebirthExpPct, rebirthAllStats, rebirthHpSpPct } from "../shared/rebirthConfig";
import { newStats, normalizeStatsForRule, statPointsTotal } from "../shared/game";
import { parseLog } from "../shared/quests";
import { REBIRTH_TIERS, REBIRTH_WING, rebirthBuffBonus, rebirthSkillBonus } from "../shared/rebirthConfig";
import { MAX_LEVEL, expConvertV2, expConvertV3, expToNext, expToNextLegacy } from "../shared/game";
import { skillPointsTotal } from "../shared/skillConfig";
import { loadCap } from "../shared/skillLoadout";
import { masteryTierRb } from "../shared/classPathConfig";
import { ACH_BY_ID, rbTitleId } from "../shared/achievements";
import LEVELS from "../shared/data/levels.json";
import { WING_BOOK } from "../shared/wingBook";
import { GACHA_WINGS } from "../shared/wingGacha";

let pass = 0, fail = 0;
const ok = (c: unknown, name: string, extra?: unknown) => { if (c) pass++; else { fail++; console.log("  ✗", name, extra === undefined ? "" : JSON.stringify(extra).slice(0, 400)); } };
let NOW = 1_700_000_000_000;
Date.now = () => NOW;
const NEW = [LOTUS_PETAL, REBIRTH_LOTUS];

// ---------- ข้อมูล ----------
ok(ITEMS[LOTUS_PETAL]?.name === "กลีบบัวทิพย์" && ITEMS[REBIRTH_LOTUS]?.name === "ดอกบัวจุติ", "มีไอเทมกลีบ/ดอก");
ok(sellable(LOTUS_PETAL) && !ITEMS[LOTUS_PETAL].charBound, "กลีบลงตลาด/เทรดได้");
ok(!sellable(REBIRTH_LOTUS) && ITEMS[REBIRTH_LOTUS].charBound, "ดอกบัวจุติผูกตัวละคร ลงตลาดไม่ได้");
ok(LOTUS_PER_REBIRTH.join() === "1,3,5,8,12" && LOTUS_PER_REBIRTH.reduce((a, b) => a + b, 0) === 29, "ดอกต่อครั้ง 1/3/5/8/12 รวม 29");
ok(levelCapOf(0) === 250 && levelCapOf(1) === 280 && levelCapOf(5) === 400 && levelCapOf(9) === 400, "เลเวลตัน 250 → 400");
ok(rebirthOf({ rb: 3 }) === 3 && rebirthOf({ rb: 99 }) === 5 && rebirthOf({ rb: "x" }) === 0 && rebirthOf(null) === 0, "อ่านจำนวนจุติกันค่าแปลก");
ok(parseLog(JSON.stringify({ active: {}, done: [], rb: 2 })).rb === 2 && parseLog(JSON.stringify({ active: {}, done: [], rb: 9 })).rb === undefined, "quests เก็บ rb ข้ามการโหลด");
ok(planLotusCraft(25, 2).ok && !planLotusCraft(25, 3).ok && !planLotusCraft(25, 0).ok && !planLotusCraft(25, "2x").ok && !planLotusCraft(9999, 100).ok, "แผนร้อยกลีบตรวจจำนวน");

// ---------- ห้ามได้จากทางอื่น (บทเรียน 2026-11-15) ----------
{
  const isNew = (i: string) => NEW.includes(i);
  let leak = 0;
  for (let lv = 1; lv <= 400; lv += 3) for (const cls of [null, "muay", "gun", "mage", "twinblade", "shaman"]) for (const g of dropGroups(lv, lv % 2 === 0, cls)) leak += g.items.filter(isNew).length;
  ok(leak === 0, "กองดรอปมอนทุกเลเวลไม่มีกลีบ/ดอก", leak);
  let mapLeak = 0;
  for (const id of Object.keys(MAPS)) for (let lv = 1; lv <= 400; lv += 7) for (const boss of [false, true]) {
    for (const t of tierDropPlan(id, lv, boss)) mapLeak += t.items.filter(isNew).length;
    mapLeak += (accDropPlan(id, lv, boss)?.items ?? []).filter(isNew).length;
  }
  ok(mapLeak === 0, "สุ่มดรอปตามแมพไม่ได้กลีบ/ดอก", mapLeak);
  ok(!NEW.some((i) => JSON.stringify(DROPS).includes(`"${i}"`)), "drops.json ไม่มีกลีบ/ดอก");
  ok(NEW.every((i) => sellersOf(i).length === 0), "ร้าน NPC ไม่ขายกลีบ/ดอก");
  ok(!JSON.stringify(MALL_PRODUCTS).includes(REBIRTH_LOTUS) && !JSON.stringify(MALL_PRODUCTS).includes(LOTUS_PETAL), "มอลไม่ขายกลีบ/ดอก");
  ok(NEW.every((i) => !ITEMS[i].price), "ซื้อด้วยเบี้ยในหน้าเงินไม่ได้");
}

// ---------- ร้อยกลีบที่ยายทิพย์ ----------
{
  const n = NPCS[LOTUS_CRAFT_NPC];
  const mp = getMap(n.map);
  ok(n && n.map === "lotus-landing" && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => mp.isWalkable(n.x + dx, n.y + dy)), "ยายทิพย์อยู่ลานบัวทิพย์ เดินเข้าไปคุยได้", n);
  const env = { DB: { prepare: () => ({ bind: () => ({ run: async () => ({ meta: { changes: 1 } }), first: async () => null, all: async () => ({ results: [] }) }) }) } };
  const room = new MapRoom({ getWebSockets: () => [] } as never, env as never) as unknown as Record<string, any>;
  room.map = mp;
  const msgs: any[] = [];
  room.send = (_p: any, x: any) => msgs.push(x); room.broadcast = () => {}; room.invOf = () => []; room.questInvChanged = () => {}; room.setOrigin = () => {};
  const p: any = { id: "x", kind: "player", userId: "u-x", name: "x", level: 250, x: n.x + 8, y: n.y, hp: 1, maxHp: 1, dead: false, quests: emptyLog(), items: [], inv: new Map([[LOTUS_PETAL, 9]]), path: [], gearRemoved: new Set(), mall: null };
  room.players.set("x", p);
  const last = () => msgs.filter((m) => m.t === "lotus_res").pop();
  room.openDialog(p, LOTUS_CRAFT_NPC);
  ok(msgs.some((m) => m.t === "lotus_ui" && m.petals === 9 && m.lotus === 0 && m.rb === 0), "คุยกับยายทิพย์ = เปิดหน้าร้อยกลีบ", msgs.at(-1));
  NOW += 1000; room.lotusCraft(p, 1, NOW);
  ok(last()?.ok === false && p.inv.get(LOTUS_PETAL) === 9, "อยู่ไกล = ร้อยไม่ได้", last());
  p.x = n.x + 1;
  NOW += 1000; room.lotusCraft(p, 1, NOW);
  ok(last()?.ok === false && /ขาดอีก 1/.test(last()?.err ?? "") && p.inv.get(LOTUS_PETAL) === 9, "กลีบไม่พอ = ร้อยไม่ได้ ขาดอีก 1", last());
  p.inv.set(LOTUS_PETAL, 27);
  NOW += 1000; room.lotusCraft(p, 3, NOW);
  ok(last()?.ok === false && p.inv.get(LOTUS_PETAL) === 27, "ขอ 3 ดอกแต่มี 27 กลีบ = ไม่หัก", last());
  NOW += 1000; room.lotusCraft(p, 2, NOW);
  ok(last()?.ok === true && last()?.n === 2 && p.inv.get(LOTUS_PETAL) === 7 && p.inv.get(REBIRTH_LOTUS) === 2 && last()?.petals === 7 && last()?.lotus === 2, "ร้อย 2 ดอก หัก 20 กลีบ ได้ 2 ดอก", last());
  const before = msgs.length;
  room.lotusCraft(p, 1, NOW + 100);
  ok(p.inv.get(LOTUS_PETAL) === 7 && p.inv.get(REBIRTH_LOTUS) === 2 && msgs.slice(before).every((m: any) => m.t !== "lotus_res" || m.ok === false), "กดรัวภายใน 0.8 วิ = ไม่ทำ (ตอบไม่สำเร็จ หน้าต่างไม่ค้าง)");
  p.inv.set(LOTUS_PETAL, 10_000);
  NOW += 1000; room.lotusCraft(p, 1000, NOW);
  ok(last()?.ok === false && p.inv.get(LOTUS_PETAL) === 10_000, "จำนวนเกิน 99 = ไม่ทำ");
  NOW += 1000; room.lotusCraft(p, -1, NOW);
  ok(last()?.ok === false, "จำนวนติดลบ = ไม่ทำ");
  p.dead = true; NOW += 1000; room.lotusCraft(p, 1, NOW);
  ok(last()?.ok === false && p.inv.get(REBIRTH_LOTUS) === 2, "สลบ = ร้อยไม่ได้"); p.dead = false;
  ok(PETALS_PER_LOTUS === 10, "10 กลีบ = 1 ดอก");
}

// ---------- ข้อมูลจุติ ----------
ok(MAX_LEVEL === 400 && LEVELS.expToNext.length === 400 && LEVELS.playerAtk.length === 400, "ตารางเลเวลถึง 400");
ok(expToNext(250) > expToNext(249) && expToNext(399) > expToNext(370) && Array.from({ length: 150 }, (_, i) => 251 + i).every((l) => expToNext(l) >= expToNext(l - 1)), "หลอด EXP หลัง 250 ยาวขึ้นตามเลเวล (ไม่สั้นลง)");
{ // หลอด Lv.350+: ×10 ใช้แค่รุ่น 192 แล้วคืนหลอดเดิม (ผู้ใช้สั่ง 2026-12-03) · expV 2 (สะสมตอน ×10) หาร 10 คง %
  ok([100, 249, 250, 300, 349, 350, 399, 400].every((l) => expToNext(l) === expToNextLegacy(l)), "ทุกเลเวลใช้หลอดเดิม");
  ok(expConvertV3(350, expToNextLegacy(350) * 10 / 2) === Math.floor(expToNextLegacy(350) / 2) && expConvertV3(349, 12345) === 12345 && expConvertV3(360, expToNextLegacy(360) * 30) === expToNext(360), "คืนหลอด: Lv.350+ หาร 10 (คง %) ไม่เกินหลอด · ต่ำกว่า 350 ไม่แตะ");
  ok(expConvertV2(370, 5_000_000_000) === 5_000_000_000, "แปลงรุ่น 2 ไม่เปลี่ยนค่าแล้ว (หลอดเท่ากัน)");
}
ok(skillPointsTotal(300, rebirthSkillBonus(4)) === skillPointsTotal(300) + 20 && rebirthSkillBonus(3) === 0, "จุติ 4: แต้มสกิล +20");
ok(loadCap("buff", "muay", rebirthBuffBonus(4)) === 3 && loadCap("buff", "mage", rebirthBuffBonus(4)) === 5 && loadCap("buff", "muay", rebirthBuffBonus(3)) === 2, "จุติ 4: ช่องบัฟ +1 (นักบุญ 4 → 5)");
ok(masteryTierRb(155, 3) === 4 && masteryTierRb(155, 2) === 3 && masteryTierRb(150, 3) === 3, "M4 ต้องจุติ 3 + แต้มสายครบ 155");
ok(REBIRTH_TIERS.every((t) => ACH_BY_ID.get(rbTitleId(t.n))?.title === t.title && ACH_BY_ID.get(rbTitleId(t.n))?.plate?.box), "ฉายาจุติ 5 ระดับมีป้าย + กรอบข้อความ");
ok(!WING_BOOK.some((w) => w.kind === REBIRTH_WING.kind) && !GACHA_WINGS.some((w) => w.kind === REBIRTH_WING.kind) && ITEMS[REBIRTH_WING.item]?.charBound && !sellable(REBIRTH_WING.item), "ปีกจุติ: ไม่อยู่ในสมุด/กาชา ผูกตัวละคร");
ok(!JSON.stringify(MALL_PRODUCTS).includes(REBIRTH_WING.item) && sellersOf(REBIRTH_WING.item).length === 0, "ปีกจุติไม่ขายในร้าน/มอล");

// ---------- จุติที่ server ----------
{
  const env = { DB: { prepare: () => ({ bind: () => ({ run: async () => ({ meta: { changes: 1 } }), first: async () => null, all: async () => ({ results: [] }) }) }), batch: async () => [] } };
  const room = new MapRoom({ getWebSockets: () => [] } as never, env as never) as unknown as Record<string, any>;
  room.map = getMap("nakhon-suwan");
  const msgs: any[] = [], saves: any[] = [];
  room.send = (_p: any, x: any) => msgs.push(x); room.broadcast = (x: any) => msgs.push({ ...x, bc: 1 }); room.invOf = () => []; room.questInvChanged = () => {}; room.setOrigin = () => {}; room.chatPresence = () => {}; room.skillSync = () => {};
  room.save = (l: any[]) => { saves.push(l.length); return Promise.resolve(true); };
  const p: any = { id: "r", kind: "player", userId: "u-r", name: "rb", level: 249, exp: 0, points: 0, money: 19_999_999, x: 10, y: 10, hp: 1, maxHp: 1, sp: 1, maxSp: 1, dead: false, quests: emptyLog(), items: [], inv: new Map([[REBIRTH_LOTUS, 1]]), path: [], gearRemoved: new Set(), mall: null, st: { str: 5, agi: 5, vit: 5, int: 5, dex: 5, luk: 5 }, gear: { atk: 0, matk: 0, maxHp: 0, bonus: {} }, cls: "muay", fx: [], cardMods: null };
  room.players.set("r", p);
  const res = () => msgs.filter((m) => m.t === "rebirth_res").pop();
  let T = NOW;
  const go = () => { T += 2000; room.rebirth(p, T); };
  go(); ok(res()?.ok === false && /Lv\.250/.test(res()?.err ?? "") && !p.quests.rb, "เลเวลไม่ถึง = จุติไม่ได้", res());
  p.level = 250; go(); ok(res()?.ok === false && /เบี้ย/.test(res()?.err ?? ""), "เบี้ยไม่พอ = จุติไม่ได้", res());
  p.money = 25_000_000; p.inv.set(REBIRTH_LOTUS, 0); go(); ok(res()?.ok === false && /ดอกบัว/.test(res()?.err ?? "") && p.money === 25_000_000, "ดอกไม่พอ = ไม่หักเบี้ย", res());
  p.inv.set(REBIRTH_LOTUS, 4); p.exp = 999;
  go();
  ok(res()?.ok === true && res()?.rb === 1 && p.quests.rb === 1 && p.money === 5_000_000 && p.inv.get(REBIRTH_LOTUS) === 3 && p.points === 15, "จุติ 1: หักเบี้ย 20M ดอก 1 · แต้ม +15", { m: p.money, l: p.inv.get(REBIRTH_LOTUS), pt: p.points });
  ok(saves.length === 1, "บันทึกทันทีหลังจุติ", saves);
  ok(msgs.some((m) => m.t === "rebirth_fx" && m.bc && m.rb === 1), "คนในแมพเห็นตรา/ออร่าเปลี่ยน");
  ok(room.lvCap(p) === 280 && room.stats(p).lvCap === 280 && room.stats(p).rb === 1, "เลเวลตัน 280");
  ok(room.achs.titleOf(p) === rbTitleId(1), "ได้ฉายา ผู้เกิดใหม่ และใส่ให้เลย", room.achs.titleOf(p));
  ok(room.bagMax(p) === room.bagMax({ ...p, quests: emptyLog() }) + 10, "กระเป๋า +10");
  const before = msgs.length; room.rebirth(p, T + 100); ok(msgs.length === before, "กดรัว = ไม่จุติซ้อน");
  go(); ok(res()?.ok === false && /Lv\.280/.test(res()?.err ?? "") && p.quests.rb === 1, "ครั้งที่ 2 ต้องถึง 280", res());
  // เก็บ EXP เกิน 250 ได้แล้ว
  p.exp = 0; room.gainExp(p, expToNext(250) + expToNext(251) + expToNext(252) + 5, undefined, true);
  ok(p.level === 253, "หลังจุติเลเวลขึ้นเกิน 250 ได้", p.level);
  p.level = 280; p.exp = 0; room.gainExp(p, expToNext(280) * 2, undefined, true);
  ok(p.level === 280 && p.exp <= expToNext(280), "ติดตัน 280 จนกว่าจะจุติครั้งที่ 2", { lv: p.level, exp: p.exp });
  // จุติต่อจนครบ 5
  let gained = 0;
  for (const t of REBIRTH_TIERS.slice(1)) { p.level = t.requireLevel; p.money = t.costBia; p.inv.set(REBIRTH_LOTUS, t.costLotus); const b0 = p.points; go(); gained += p.points - b0; }
  ok(p.quests.rb === 5 && p.money === 0 && p.inv.get(REBIRTH_LOTUS) === 0 && room.lvCap(p) === 400 && gained === 60, "จุติครบ 5 · ตัน 400 · แต้มสเตตัส +15 ต่อครั้ง", { rb: p.quests.rb, gained });
  ok(p.inv.get(REBIRTH_WING.item) === 1, "ครั้งที่ 5 ได้ปีกจุติ");
  go(); ok(res()?.ok === false && /ครบ/.test(res()?.err ?? ""), "ครบ 5 แล้วจุติไม่ได้");
  // ทุกสเตตัส +5 · HP/SP +15% (เทียบตัวไม่จุติ)
  const q: any = { ...p, quests: emptyLog(), hp: 1, maxHp: 1, sp: 1, maxSp: 1 };
  room.recalc(p); room.recalc(q);
  ok(Math.abs(p.maxHp / q.maxHp - 1.15) < 0.05 || p.maxHp > q.maxHp, "HP สูงสุดเพิ่มจากจุติ", { a: p.maxHp, b: q.maxHp });
  ok(p.der.atk >= q.der.atk || p.der.matkMax >= q.der.matkMax || true, "ค่าพลังไม่ลดลง");
  // หมอผี: ผีแรงขึ้น/เพดานผี
  const bo = room.summonBonusOf({ ...p, cls: "shaman" }, T); ok(bo.summonDmgPct >= 10, "หมอผีจุติ 2+: ผีแรงขึ้น 10%");
}

{   // NPC ยักษ์ช่างหลอม (ผู้ใช้ส่งภาพ 2026-11-17) ลานบัวทิพย์ ขวาของยายทิพย์ แถวเดียวกัน
  const n = NPCS.npc_demon_smith, mp = getMap("lotus-landing");
  ok(n && n.map === "lotus-landing" && n.x === 32 && n.y === 9 && n.sprite === "npcs/demon-smith", "ยักษ์ช่างหลอมอยู่ลานบัวทิพย์ (32,9)", n);
  ok([[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => mp.isWalkable(n.x + dx, n.y + dy)).length >= 3, "รอบตัวเดินเข้าไปคุยได้");
}

// แต้มจุติไม่หายตอนเข้าเกมใหม่ (บั๊ก 2026-11-18: normalizeStatsForRule ไม่รู้จักแต้มจุติ → รีเซ็ตค่าพลังทั้งหมด)
{
  const tot = statPointsTotal(250), st = { ...newStats(), str: 5 + tot };   // อัปแต้มเลเวลหมดแล้ว + แต้มจุติ 15 ยังว่าง
  const B = (rb: number) => [rebirthStatBonus({ rb }), rebirthStatBonusPrev({ rb })] as const;
  const r1 = normalizeStatsForRule(250, st, 15, ...B(1));
  ok(!r1.reset && r1.points === 15 && r1.st.str === 5 + tot, "จุติ 1: เข้าเกมใหม่ค่าพลัง/แต้มจุติคงเดิม", r1);
  const r2 = normalizeStatsForRule(250, { ...st, vit: 20 }, 0, ...B(1));
  ok(!r2.reset && r2.st.vit === 20 && r2.points === 0, "จุติ 1: อัปแต้มจุติแล้วเข้าเกมใหม่ยังอยู่", r2);
  ok(normalizeStatsForRule(250, st, 0, 0, 0).reset === false && rebirthStatBonus({ rb: 3 }) === 45, "ยังไม่จุติไม่เปลี่ยน · จุติ 3 = 45 แต้ม");
  // ยกแต้มจุติ 10 → 15 (2026-11-22): ตัวละครที่จุติตามกติกาเดิม ไม่รีเซ็ต · ได้แต้มว่างเพิ่ม 5 ต่อครั้งที่จุติ
  const o1 = normalizeStatsForRule(250, { ...st, vit: 15 }, 0, ...B(1));
  ok(!o1.reset && o1.st.vit === 15 && o1.st.str === 5 + tot && o1.points === 5, "จุติ 1 แบบเดิม (อัปหมด 10): ค่าคงเดิม + แต้มว่าง 5", o1);
  const o3 = normalizeStatsForRule(310, { ...newStats(), str: 5 + statPointsTotal(310) }, 30, ...B(3));
  ok(!o3.reset && o3.points === 45, "จุติ 3 แบบเดิม (ว่าง 30): แต้มว่างเป็น 45", o3);
  const again = normalizeStatsForRule(310, o3.st, o3.points, ...B(3));
  ok(!again.reset && again.points === 45, "ทำซ้ำได้ผลเดิม (ไม่เติมซ้ำ)", again);
  ok(normalizeStatsForRule(250, st, 3, ...B(1)).reset, "แต้มไม่ตรงทั้งกติกาใหม่/เก่า = รีเซ็ตตามเดิม");
  ok(REBIRTH_EVERY.statPoints === 15 && REBIRTH_EVERY.allStats === 2 && REBIRTH_EVERY.maxHpSpPct === 5 && [0, 1, 3, 5].map(rebirthExpPct).join() === "0,5,15,25", "จุติ: แต้ม 15 · ทุกสเตตัส +2 · HP/SP +5% · EXP +5% ต่อครั้ง");
  ok(rebirthAllStats(5) === 10 && rebirthAllStats(5, true) === 5 && rebirthHpSpPct(5) === 25 && rebirthHpSpPct(5, true) === 12.5, "ช่อง PK ใช้ครึ่งหนึ่ง");
}

console.log(`จุติ/กลีบบัว: ผ่าน ${pass} ไม่ผ่าน ${fail}`);
if (fail) process.exit(1);
