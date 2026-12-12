// เทสต์การ์ดมอน + สมุดปีก (ผู้ใช้สั่ง 2026-11-01 · แพ็ก card_wing_book)
// รัน: node tools/run_ts.mjs tools/test_cards.ts
import { MapRoom } from "../server/src/MapRoom";
import { probeCards } from "../server/src/gearStore";
import { getMap } from "../shared/map";
import { MOBS, derive, newStats } from "../shared/game";
import { NO_GEAR } from "../shared/equipment";
import { emptyGcFx, gcApplyFx } from "../shared/cardGachaConfig";
import { CARDS, CARD_BY_MOB, CARD_DROP, UNCARD_ITEM, applyFxLine, cardInsertCost, cardModsOf, emptyCardMods, socketCount } from "../shared/cardConfig";
import { WING_BOOK, WING_TIER_BONUS, wingBookBonus } from "../shared/wingBook";
import { ITEMS } from "../shared/items";
import RAW from "../shared/data/cards.json";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, i?: unknown) => { if (c) pass++; else { fail++; console.log("  ✗", n, i ?? ""); } };
const group = (n: string) => console.log("•", n);

group("ข้อมูลการ์ด");
const NORMAL = CARDS.filter((c) => c.tier === "n" || c.tier === "b" || c.tier === "w");   // ไม่นับการ์ดบอสดันเจี้ยน (d) และการ์ดกาชา (g* · tools/test_card_gacha.ts)
ok(NORMAL.length === (RAW as { cards: unknown[] }).cards.length && NORMAL.length === 141, "การ์ด 141 ใบจับคู่มอนในเกมครบ (อสุร→อสูร · ชื่อมีวงเล็บต่อท้าย · +6 ป่าไผ่สิงห์หิน 2026-11-04 · +48 สมุดสวรรค์ 2026-12-03)", NORMAL.length);
{ const hv3 = CARDS.filter((c) => c.map === "ป่าไผ่สิงห์หิน");   // แพ็ก card_book_embed อัปเดตครั้งที่ 3
  ok(hv3.length === 6 && ["bamboo_leopard", "bamboo_stone_ape", "jade_bamboo_viper", "bamboo_stone_tortoise", "emerald_bamboo_stag", "emperor_stone_lion"].every((k) => CARD_BY_MOB.get(k)?.map === "ป่าไผ่สิงห์หิน") && CARD_BY_MOB.get("emperor_stone_lion")!.tier === "b" && hv3.every((c) => c.stars === 5 && c.fx.length >= 2), "การ์ดป่าไผ่สิงห์หิน 6 ใบ (มอน 5 · บอสแมพ 1) ★5", hv3.map((c) => `${c.id}:${c.slot}`)); }
ok(CARDS.filter((c) => !c.tier.startsWith("g")).every((c) => c.fx.every((l) => applyFxLine(emptyCardMods(), l) || (c.tier === "d" && gcApplyFx(emptyGcFx(), l)))), "ผลการ์ดทุกบรรทัดแปลงเป็นค่าจริงได้ (การ์ดกาชาใช้ gcApplyFx · การ์ดดันเจี้ยนบรรทัดที่การ์ดมอนไม่มีช่อง ใช้ gcApplyFx)");
ok(CARDS.every((c) => ITEMS[c.id]?.card && ITEMS[c.id].icon === `card-${c.slug}`), "ไอเทมการ์ดลงทะเบียนครบ + ไอคอน");
ok(CARD_DROP.n === 0.0001 && CARD_DROP.b === 0.0005 && CARD_DROP.w === 0.001, "อัตราดรอป (2026-11-03: มอน 0.01% · บอสแมพ 0.05% · บอสโลก 0.1%)");
{ const dg = CARDS.filter((c) => c.tier === "d" && !c.passOnly);   // การ์ด Siam Pass ตรวจใน test_spass_s2.ts   // แพ็ก card_book_embed 2026-11-04: การ์ดบอสดันเจี้ยนใช้ฝังสมุดอย่างเดียว
  ok(dg.length === 5 && dg.every((c) => !c.bookOnly && c.fx.length > 0 && c.fx.every((l) => applyFxLine(emptyCardMods(), l) || gcApplyFx(emptyGcFx(), l)) && /^card_dg_/.test(c.id)) && dg.some((c) => /พยัคฆ์ยันต์/.test(c.name)) && dg.some((c) => /ผลึกกระจก/.test(c.name)), "การ์ดบอสดันเจี้ยน 5 ใบ (แพ็ก card_book_1203) มีค่าสถานะ ใส่อาวุธได้", dg.map((c) => c.id));
  ok(dg.every((c) => !CARD_BY_MOB.has(c.mob) || CARD_BY_MOB.get(c.mob)!.tier !== "d") && CARD_DROP.d === 0, "การ์ดดันเจี้ยนไม่ดรอปตอนบอสตาย (แจกจากรางวัลเคลียร์)"); }
const m1 = cardModsOf(["card_mud_crab", "card_mud_crab"]);
ok(m1.stats.luk === 2 && (m1.elemRes.earth ?? 0) === 8, "ผลการ์ดซ้อนกัน (ปูนา ×2 = LUK +2 · ต้านดิน +8%)", m1);
ok([0, 1, 2, 3, 4, 5].every((q) => socketCount(q, `x${q}`) === 1), "ช่องการ์ด: ทุกชิ้นทุกสี 1 ช่อง (blacksmith v2)");

group("สมุดปีก");
ok(WING_BOOK.length === 32, "ปีก 32 แบบในสมุด (เดิม 18 + กาชาปีก v2 8 แบบ 2026-11-01 + ลอยกระทง 4 แบบ 2026-11-18 + Siam Pass 1 ช่อง 2026-11-21 + ปีกสายน้ำ Siam Pass ฤดู 2 2026-12-03)", WING_BOOK.length);
ok(WING_BOOK.filter((w) => w.tier === "gold").length === 10 && WING_BOOK.filter((w) => w.tier === "purple").length === 12 && WING_BOOK.filter((w) => w.tier === "blue").length === 10, "ทอง 10 (+ปีกสายน้ำ) · ม่วง 12 (+Siam Pass) · ฟ้า 10 (v2: ตำนาน 3 ทอง · มหากาพย์ 3 ม่วง · หายาก 2 ฟ้า · ลอยกระทง: จันทร์เพ็ญ ทอง · โคม/สายน้ำ ม่วง · ใบตอง ฟ้า)", WING_BOOK.map((w) => w.tier).join(","));
ok(JSON.stringify(wingBookBonus(["garuda", "naga", "hamsa", "hamsa"])) === JSON.stringify({ hp: 1650, statPct: 9 }), "โบนัสรวม (ซ้ำนับครั้งเดียว)");
ok(WING_TIER_BONUS.gold.hp === 1000 && WING_TIER_BONUS.purple.statPct === 3 && WING_TIER_BONUS.blue.hp === 150, "ค่าโบนัสตามแพ็ก");

function mk() {
  const mkSt = (): any => ({ bind: () => mkSt(), first: async () => null, all: async () => ({ results: [] }), run: async () => ({}) });
  const db = { prepare: () => mkSt(), batch: async () => [] };
  const room = new MapRoom({ getWebSockets: () => [] } as never, { DB: db } as never) as unknown as Record<string, any>;
  room.map = getMap("ban-pak-ao");
  const log: any[] = [];
  const st = newStats(), der = derive(20, st, NO_GEAR);
  const p: Record<string, any> = { id: "p1", kind: "player", name: "t", userId: "u1", x: 5, y: 5, hp: der.maxHp, maxHp: der.maxHp, sp: der.maxSp, maxSp: der.maxSp, level: 20, dead: false, ws: { send: (s: string) => log.push(JSON.parse(s)) }, der, st: { ...st }, points: 0, gear: NO_GEAR, money: 1000, quests: { active: {}, done: [] }, inv: new Map(), equip: {}, items: [], gearV: 1, gearRemoved: new Set(), exp: 0, path: [], target: null, auto: false, skillReady: {}, skill: null, mapId: "ban-pak-ao", moveMs: 150, cls: null };
  room.players.set("p1", p);
  return { room, p, log, db };
}
const last = (log: any[], t: string) => [...log].reverse().find((m) => m.t === t);

await (async () => {
  const { room, p, log, db } = mk();
  await probeCards(db as never);
  group("ใส่/ถอดการ์ด");
  const cards = [...CARDS];
  const weaponCard = cards.find((c) => c.slot === "weapon" && c.fx.some((l) => /^ATK/.test(l)))!;
  const statCard = cards.find((c) => c.slot === "armor" && c.fx.some((l) => /^VIT/.test(l)))!;
  p.items.push({ id: "w1", item: "wpn_muay_wrap_t1", enhance: 0, slot: "weapon", roll: { q: 3, m: 1, x: [] } });
  p.items.push({ id: "a1", item: "armor_t1", enhance: 0, slot: "armor", roll: { q: 1, m: 1, x: [] } });
  p.inv.set(weaponCard.id, 1); p.inv.set(statCard.id, 2);
  p.st.str = 99; room.gearChanged(p);   // ATK พื้นฐานต้องสูงพอให้ +% ไม่ปัดหาย
  const atk0 = p.der.atk, vit0 = p.der.maxHp;
  p.money = 1_000_000;
  await room.cardInsert(p, "r1", statCard.id, "w1");
  ok(!p.items[0].cards?.[0] && last(log, "card_error")?.code === "WRONG_SLOT", "การ์ดเสื้อใส่อาวุธไม่ได้");
  await room.cardInsert(p, "r2", weaponCard.id, "w1");
  ok(p.items[0].cards?.[0] === weaponCard.id && (p.inv.get(weaponCard.id) ?? 0) === 0 && p.money === 1_000_000 - cardInsertCost(weaponCard.id) && last(log, "card_result")?.reqId === "r2", "ใส่การ์ดอาวุธ: การ์ดออกจากกระเป๋า เสียเบี้ย ดาว × 20,000");
  ok(p.der.atk > atk0, "ATK เพิ่มตามการ์ด", [atk0, p.der.atk]);
  p.inv.set(weaponCard.id, 1);
  await room.cardInsert(p, "r3", weaponCard.id, "w1");
  ok(last(log, "card_error")?.code === "SLOT_FULL" && p.inv.get(weaponCard.id) === 1, "ช่องเต็ม: ต้องถอดก่อน");
  p.inv.set(weaponCard.id, 0);
  p.items[1].slot = null; room.gearChanged(p);
  await room.cardInsert(p, "r4", statCard.id, "a1");
  ok(p.items[1].cards?.[0] === statCard.id && p.der.maxHp === vit0, "ใส่การ์ดของในกระเป๋าได้ (ค่ายังไม่บวกจนกว่าจะสวม)", [vit0, p.der.maxHp]);
  p.items[1].slot = "armor"; room.gearChanged(p);
  ok(p.der.maxHp > vit0, "สวมแล้วได้ค่าการ์ด (VIT → HP)", [vit0, p.der.maxHp]);
  const money0 = p.money; p.money = 0; p.inv.set(statCard.id, 2);
  p.items.push({ id: "a2", item: "armor_t1", enhance: 0, slot: null, roll: { q: 0, m: 1, x: [] } });
  await room.cardInsert(p, "r5", statCard.id, "a2");
  ok(last(log, "card_error")?.code === "NO_MONEY" && !p.items[2].cards, "เบี้ยไม่พอ = ใส่ไม่ได้"); p.money = money0; p.items.pop();
  const bs = last(log, "book_state")?.s;
  ok(bs && bs.equip.find((e: any) => e.inst === "w1")?.sockets.length === 1 && bs.cards[statCard.id] === 2 && bs.seen.includes(statCard.id), "book_state: 1 ช่อง · การ์ดในกระเป๋า", bs);
  await room.cardRemove(p, "r6", "w1");
  ok(last(log, "card_error")?.code === "NO_UNCARD" && p.items[0].cards?.[0] === weaponCard.id, "ถอดต้องมียันต์ถอดการ์ด");
  p.inv.set(UNCARD_ITEM, 1);
  await room.cardRemove(p, "r7", "w1");
  ok(!p.items[0].cards?.[0] && p.inv.get(weaponCard.id) === 1 && p.inv.get(UNCARD_ITEM) === 0 && p.der.atk === atk0 && last(log, "card_result")?.op === "remove", "ถอด: ใช้ยันต์ 1 ใบ การ์ดกลับเข้ากระเป๋า ATK กลับเท่าเดิม");
  ok(p.quests.cardSeen?.includes(weaponCard.id), "การ์ดที่ได้กลับมาถูกบันทึกในสมุด");
  // ของเก่าที่ใส่ไว้ 2 ใบ (ก่อนเปลี่ยนเป็น 1 ช่อง): เข้าเกมแล้วใบที่ 2 คืนกระเป๋า
  p.items.push({ id: "w9", item: "wpn_muay_wrap_t1", enhance: 0, slot: null, roll: { q: 3, m: 1, x: [] }, cards: [weaponCard.id, weaponCard.id] });
  room.trimCards(p);
  ok(JSON.stringify(p.items.at(-1).cards) === JSON.stringify([weaponCard.id]) && p.inv.get(weaponCard.id) === 2, "ของที่มี 2 ใบ: ใบที่ 2 คืนกระเป๋า"); p.items.pop();
  // อุปกรณ์ออกจากตัว: การ์ดกลับเข้ากระเป๋า
  p.items[1].slot = null; room.gearChanged(p);
  room.take(p, "armor_t1", 1);
  ok(!p.items.some((i: any) => i.id === "a1") && p.inv.get(statCard.id) === 3, "อุปกรณ์ที่มีการ์ดถูกเอาออก (ขาย/ทิ้ง): การ์ดกลับเข้ากระเป๋า");

  { const odd = CARDS.find((c) => !p.quests.cardSeen?.includes(c.id))!; p.inv.set(odd.id, 1);   // ได้การ์ดโดยไม่ผ่าน give() (เช่นรับจากจดหมาย · บัคที่ผู้ใช้แจ้ง)
    ok(room.bookState(p).seen.includes(odd.id), "การ์ดในกระเป๋า = มีในสมุดเสมอ (ได้จากจดหมาย)"); p.inv.delete(odd.id); }

  group("ผลการ์ดในการต่อสู้");
  p.cardMods = { ...emptyCardMods(), physReducePct: 20, elemRes: { fire: 50 } };
  ok(room.cardIn(p, 100, true, null) === 80 && room.cardIn(p, 100, true, "fire") === 40 && room.cardIn(p, 100, false, "water") === 100, "ลดดาเมจกายภาพ 20% · ต้านไฟ 50%");
  p.cardMods = { ...emptyCardMods(), physReducePct: 99 };
  ok(room.cardIn(p, 100, true, null) === 40, "ลดดาเมจเพดาน 60%");
  p.cardMods = { ...emptyCardMods(), bossDmgPct: 10, elemDmg: { wind: 20 }, skillDmgPct: 5 };
  ok(Math.abs(room.cardOut(p, { boss: true }, "wind", true) - 1.1 * 1.2 * 1.05) < 1e-9 && room.cardOut(p, { boss: false }, null, false) === 1, "ดาเมจขาออก: บอส × ธาตุ × สกิล");
  p.cardMods = { ...emptyCardMods(), movePct: 10 };
  ok(room.playerMoveMs(p, null) === Math.round(150 / 1.1), "ความเร็วเดิน +10%");
  p.cardMods = { ...emptyCardMods(), statusResPct: 100 };
  const rnd0 = Math.random; Math.random = () => 0;   // สุ่มต้าน (เพดาน 90%) ให้ติดแน่นอน
  const r = room.applyFx(p, { kind: "stun", src: "m1", durationMs: 1000, by: "m1" }, Date.now()); Math.random = rnd0;
  ok(r === "ignored", "ต้านสถานะผิดปกติ (เพดาน 90% · สุ่มแล้วไม่ติด)", r);

  group("ดรอปการ์ด");
  const crab = CARD_BY_MOB.get("mud_crab")!;
  room.spawnMobs();
  const m0: any = [...room.mobs.values()].find((m: any) => m.type === "mud_crab");
  if (m0) {
    const rnd = Math.random; Math.random = () => 0.00001;
    try { m0.alive = true; m0.hp = 0; room.killMob(m0, p, Date.now()); } finally { Math.random = rnd; }
    ok([...room.ground.values()].some((g: any) => g.item === crab.id && g.owner === "p1"), "สุ่มติด: การ์ดหล่นให้คนฆ่า");
  } else ok(true, "(ไม่มีปูนาในแมพ ข้าม)");

  group("สมุดปีก: เก็บเข้าสมุด");
  const w = WING_BOOK.find((x) => x.tier === "gold")!;
  p.cardMods = emptyCardMods(); p.items.length = 0; room.gearChanged(p);
  const hp0 = p.der.maxHp, str0 = p.der.str ?? p.st.str;
  room.wingRegister(p, w.item, Date.now());
  ok(/ไม่มีปีกนี้/.test(last(log, "notice")?.text ?? "") && !(p.quests.wingBook ?? []).length, "ไม่มีปีกในกระเป๋า = เก็บไม่ได้");
  p.inv.set(w.item, 1); p.wingKind = w.kind; p.quests.wingSel = w.kind;
  room.wingRegister(p, w.item, Date.now());
  ok((p.inv.get(w.item) ?? 0) === 0 && p.quests.wingBook?.includes(w.kind), "เก็บแล้ว: ปีกหายจากกระเป๋า (ผู้ใช้สั่ง) · บันทึกในสมุด");
  ok(p.quests.wingSel === "off" && !p.wingKind, "ปีกที่สวมอยู่ถูกถอด");
  ok(p.der.maxHp >= hp0 + 1000, "HP +1,000 (ทอง)", [hp0, p.der.maxHp]);
  p.inv.set(w.item, 1);
  room.wingRegister(p, w.item, Date.now());
  ok(/เก็บปีกนี้เข้าสมุดแล้ว/.test(last(log, "notice")?.text ?? "") && p.inv.get(w.item) === 1, "เก็บซ้ำไม่ได้ ปีกไม่หาย");
  group("สมุดปีก: เอาออกจากสมุด (ผู้ใช้สั่ง 2026-11-01)");
  const hpReg = p.der.maxHp;
  room.wingUnregister(p, w.item, Date.now());
  ok(p.inv.get(w.item) === 2 && !p.quests.wingBook?.includes(w.kind), "เอาออก: ปีกกลับเข้ากระเป๋า · ไม่อยู่ในสมุด", [p.inv.get(w.item), p.quests.wingBook]);
  ok(p.der.maxHp <= hpReg - 1000, "โบนัสของปีกหาย", [hpReg, p.der.maxHp]);
  room.wingUnregister(p, w.item, Date.now());
  ok(/ไม่ได้อยู่ในสมุด/.test(last(log, "notice")?.text ?? "") && p.inv.get(w.item) === 2, "เอาออกซ้ำไม่ได้ ปีกไม่เพิ่ม");
  room.wingRegister(p, w.item, Date.now());
  ok(p.inv.get(w.item) === 1 && p.quests.wingBook?.includes(w.kind) && p.der.maxHp >= hpReg, "เก็บเข้าใหม่ได้ โบนัสกลับมา");
  void str0;
})();

// การ์ดผูกตัวละคร (แลกผง · ผู้ใช้สั่ง 2026-11-04): ฝั่ง client นับ/ใส่/ทูลทิปเหมือนใบปกติ
await (async () => {
  const { boundCardId } = await import("../shared/cardConfig");
  const { bagCards, planCardInsert, cardOf, cardFits } = await import("../client/src/ui/enhanceModel");
  const { buildTooltip } = await import("../client/src/ui/tooltipModel");
  const wc = CARDS.find((c) => c.slot === "weapon" && !c.bookOnly)!, wb = boundCardId(wc.id);
  const bc = bagCards([{ item: wc.id, count: 1 }, { item: wb, count: 2 }] as never);
  ok(bc.length === 1 && bc[0].def.id === wc.id && bc[0].n === 3 && bc[0].bound === 2, "ช่างตีบวก: ใบผูกรวมกับใบปกติเป็นรายการเดียว (bound แยก)", bc.map((x) => [x.def.id, x.n, x.bound]));
  const it = { id: "i1", item: "wpn_muay_wrap_t1", enhance: 0, slot: null, cards: null };
  const have = (m: Record<string, number>) => ({ money: 1e9, count: (k: string) => m[k] ?? 0 });
  ok(planCardInsert(it as never, wc.id, have({ [wb]: 1 })).ok && !planCardInsert(it as never, wc.id, have({})).ok, "ใส่การ์ดได้เมื่อมีแต่ใบผูก");
  ok(cardOf({ cards: [wb] }) === wb && cardFits(wb, "wpn_muay_wrap_t1"), "ช่องที่มีใบผูก = มีการ์ด · ใบผูกใส่ชิ้นเดียวกันได้");
  const tip = buildTooltip({ item: wb } as never);
  ok(!!tip && /ผูกตัวละคร/.test(tip.name) && /ผูกตัวละคร/.test(tip.hint ?? ""), "ทูลทิปใบผูก: ชื่อ + คำเตือนผูกตัวละคร", tip && [tip.name, tip.hint]);
})();

console.log(`\ncards: ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
