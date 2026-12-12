// เทสต์สมุดสวรรค์ (แพ็ก card_book_1203 · แท็บที่ 4): ย้ายหน้าซากุระ/ไผ่ออกจากสมุดมอน · การ์ดมอนสวรรค์ 48 ใบ · ค่าฝังสวรรค์ · ข้อมูลผู้เล่นเดิมไม่หาย · ทางได้การ์ด
// รัน: node tools/run_ts.mjs tools/test_heaven_book.ts
import { readFileSync, existsSync } from "node:fs";
import { MapRoom } from "../server/src/MapRoom";
import { getMap } from "../shared/map";
import { NO_GEAR } from "../shared/equipment";
import { MOBS, derive, newStats } from "../shared/game";
import { ITEMS } from "../shared/items";
import { CARDS, CARD_BY_MOB, CARD_DROP, applyFxLine, cardModsOf, emptyCardMods } from "../shared/cardConfig";
import {
  BOOK_PAGES, DUNGEON_LEGACY_CARDS, DUNGEON_PAGE_KEY, HEAVEN_BOOK_MAPS, applyEmbeds, bookMods, bookOfCard, bookTotals, cardBookJson, cardBookStat, dustOffers, emptyCardBook, pageBonusRows, pageByKey, pageTitle, pagesOfBook, parseCardBook, starOf,
} from "../shared/cardBook";
import { DUST_SHOP, STAT_PER_STAR } from "../shared/cardBookConfig";
import { GACHA_CARDS, LOY_GC_CARDS } from "../shared/cardGachaConfig";
import { cardDropAt, CARD_HEAVEN_MAPS, CARD_HEAVEN_MAP_NAMES } from "../shared/cardHeavenDrop";
import { BOSS_CARD_IDS } from "../shared/achievements";
import { MAPS } from "../shared/map";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, i?: unknown) => { if (c) pass++; else { fail++; console.log("  ✗", n, i === undefined ? "" : JSON.stringify(i)); } };
const group = (n: string) => console.log("•", n);
const near = (a: number, b: number) => Math.abs(a - b) < 1e-12;

const NEW_MAPS = ["บึงบัวมังกรทอง", "ต้นไม้ทองคำ", "ลานเพลิงเรือทอง", "ผลึกอสุรา", "พายุฟ้าม่วง", "ซากประตูลม", "เกาะน้ำแข็งทิพย์", "ภูผาน้ำตกทอง"];
const NEW = CARDS.filter((c) => NEW_MAPS.includes(c.map));
const MOVED = CARDS.filter((c) => c.map === "สวนซากุระทิพย์" || c.map === "ป่าไผ่สิงห์หิน");

group("การ์ดมอนสวรรค์ 48 ใบ");
ok(NEW.length === 48 && NEW_MAPS.every((m) => NEW.filter((c) => c.map === m).length === 6 && NEW.filter((c) => c.map === m && c.tier === "b").length === 1), "8 แมพ × 6 ใบ (บอสแมพ 1)", NEW.length);
ok(NEW.every((c) => c.stars === 5 && !c.bookOnly && c.fx.length > 0 && c.fx.every((l) => applyFxLine(emptyCardMods(), l))), "★5 ใส่อุปกรณ์ได้ · ทุกบรรทัด fx แปลงได้");
ok(NEW.every((c) => MOBS[c.mob] && !MOBS[c.mob].minion && c.id === `card_${c.mob}` && CARD_BY_MOB.get(c.mob) === c && (c.tier === "b") === !!MOBS[c.mob].boss), "ผูกมอนตัวจริง (ไม่ใช่ลูกน้อง) · บอสแมพ = มอนบอส");
ok(NEW.every((c) => ITEMS[c.id]?.card && ITEMS[`${c.id}_cb`]?.charBound), "ไอเทมการ์ด + ใบผูกตัวละคร");
ok(NEW.every((c) => ["", "-16", "-32", "-64"].every((sz) => sz === "" || existsSync(`client/public/sprites/items/card-${c.slug}${sz}.png`)) && existsSync(`client/public/sprites/cards/${c.slug}.webp`) && existsSync(`client/public/sprites/cards/full/${c.slug}.webp`)), "ภาพการ์ด/ภาพเต็ม/ไอคอนครบ");
{
  const m = cardModsOf(["card_golden_lotus_crab"]), b = cardModsOf(["card_lotus_water_buffalo"]), g = cardModsOf(["card_dragon_scale_guard"]);
  ok(m.stats.int === 6 && m.matkPct === 6 && m.atkPct === 0, "MATK +6% เข้า matkPct อย่างเดียว (ไม่เพิ่ม ATK)", m);
  ok(b.stats.agi === 6 && b.aspdPct === 6, "ความเร็วโจมตี +6%", b);
  ok(g.atkPct === 7 && g.bossDmgPct === 8 && g.elemRes.water === 15, "ATK/MATK +7% · ดาเมจกับบอส +8% · ต้านธาตุน้ำ +15%", g);
}

group("ทางได้การ์ด (ดรอปจากมอนของตัวเองเท่านั้น)");
{
  const heavenMapOf = new Map([...CARD_HEAVEN_MAPS].map((id) => [MAPS[id].name, id] as const));
  ok(NEW.every((c) => { const id = heavenMapOf.get(c.map); return !!id && near(cardDropAt(CARD_DROP[c.tier], id), c.tier === "b" ? 0.0002 : 0.00004); }), "ดรอปในแมพสวรรค์: มอน 0.004% · บอสแมพ 0.02% (cardDropAt)");
  ok(NEW.every((c) => [...CARD_BY_MOB.entries()].filter(([, d]) => d.id === c.id).length === 1), "มอนตัวเดียวต่อการ์ด 1 ใบ");
  ok(NEW.every((c) => !GACHA_CARDS.some((g) => g.id === c.id) && !LOY_GC_CARDS.some((g) => g.id === c.id) && !/^g/.test(c.tier)), "ไม่อยู่ในกาชาการ์ด/การ์ดลอยกระทง");
  ok(NEW.every((c) => { const d = ITEMS[c.id] as Record<string, unknown>; return !d.mall && !d.price && !d.npcSell && !d.shop; }), "ไม่อยู่ร้านทอง/ร้าน NPC (ไม่มีราคา)");
  ok(!DUST_SHOP.some((x) => NEW.some((c) => x.item.startsWith(c.id))), "ไม่อยู่ในร้านยันต์ของผง");
  const off = pagesOfBook("heaven").slice(2).flatMap((pg) => dustOffers(emptyCardBook(), pg).filter((o) => o.kind === "card"));
  ok(off.length === 48 && off.every((o) => o.item === `${o.key}_cb` && pageByKey(NEW.find((c) => c.id === o.key)?.map)?.cards.some((c) => c.id === o.key)), "แลกผงได้เฉพาะในหน้าของแมพตัวเอง และได้แบบผูกตัวละคร (เหมือนการ์ดสมุดมอนทุกใบ)");
  ok(!BOSS_CARD_IDS.some((id) => NEW.some((c) => c.id === id)) && BOSS_CARD_IDS.length === 15, "ความสำเร็จสะสมการ์ดบอส: เป้าเดิม 15 ใบ ไม่นับการ์ดบอสสวรรค์ชุดใหม่", BOSS_CARD_IDS.length);
  const src = readFileSync("server/src/MapRoom.ts", "utf8");
  ok(/CARD_BY_MOB\.get\(m\.type\)/.test(src) && /cardDropAt\(CARD_DROP\[cd\.tier\], this\.map\.id\)/.test(src), "server ดรอปการ์ดตามมอนที่ตาย × cardDropAt ของแมพ");
}

group("สมุดสวรรค์ / สมุดมอน");
ok([...HEAVEN_BOOK_MAPS].length === 11 && CARD_HEAVEN_MAP_NAMES.size === 11 && [...CARD_HEAVEN_MAP_NAMES].every((n) => HEAVEN_BOOK_MAPS.has(n)), "แมพสวรรค์ (heavenmap-zones.json) ตรงกับรายชื่อแมพดรอป 0.004%");
ok(MOVED.length === 12 && MOVED.every((c) => bookOfCard(c.id) === "heaven") && NEW.every((c) => bookOfCard(c.id) === "heaven"), "ซากุระ/ไผ่ 12 ใบ + ใหม่ 48 ใบ อยู่สมุดสวรรค์");
ok(CARDS.filter((c) => c.tier === "n" || c.tier === "b").filter((c) => !HEAVEN_BOOK_MAPS.has(c.map)).every((c) => bookOfCard(c.id) === "mon"), "การ์ดแมพโลกมนุษย์อยู่สมุดมอน");
ok(CARDS.filter((c) => (c.tier === "w" || c.tier === "d") && !c.passOnly).every((c) => bookOfCard(c.id) === "mon") && bookOfCard("card_pass_anon") === "gc", "บอสโลก/ดันเจี้ยนอยู่สมุดมอน · การ์ด Pass อยู่สมุดการ์ด");
ok(STAT_PER_STAR.heaven.hpAtkMul === 2 && STAT_PER_STAR.heaven.statN === 1 && STAT_PER_STAR.heaven.statB === 2 && STAT_PER_STAR.heaven.atkPctN === 0.5 && STAT_PER_STAR.heaven.bossPctB === 1, "ค่าฝังสวรรค์ตามแพ็ก");

// ---------- ข้อมูลผู้เล่นเดิม (ก่อนมีสมุดสวรรค์) ----------
group("ข้อมูลผู้เล่นเดิม: ดาว/ผง/เลเวลสมุด/โบนัสหน้า/ฉายาไม่หาย");
// สถานะที่บันทึกไว้ในคอลัมน์ characters.card_book ก่อนอัปเดต (รหัสการ์ดเดิม · ซากุระครบ ★5 · ไผ่ ★1–3 · แมพโลกมนุษย์บางหน้า)
const sak = pageByKey("สวนซากุระทิพย์")!.cards, bam = pageByKey("ป่าไผ่สิงห์หิน")!.cards, home = pageByKey("บ้านปากอ่าว")!.cards, rahu = pageByKey("เขาราหู")!.cards;
const oldS: Record<string, number> = {};
for (const c of sak) oldS[c.id] = 5;
bam.forEach((c, i) => { oldS[c.id] = 1 + (i % 3); });
for (const c of home) oldS[c.id] = 3;
oldS[rahu[0].id] = 2;
const OLD_RAW = JSON.stringify({ s: oldS, d: 4321, x: 2500, l: [bam[0].id], c: [sak[0].id, bam[1].id], t: 1 });
const ps = parseCardBook(OLD_RAW);
ok(JSON.stringify(ps.s) === JSON.stringify(oldS) && ps.d === 4321 && ps.x === 2500 && ps.l[0] === bam[0].id && ps.c.length === 2 && ps.t === 1, "อ่านสถานะเดิม: ดาวทุกช่อง ผง exp ล็อก ยืนยันครั้งแรก ครบ", ps);
ok(JSON.parse(cardBookJson(ps)).s[sak[0].id] === 5, "บันทึกกลับรหัสเดิม (ไม่ย้าย/เปลี่ยนรหัสการ์ด)");
ok([...sak, ...bam].every((c) => starOf(ps, c.id) === oldS[c.id] && pagesOfBook("heaven").some((pg) => pg.cards.includes(c))), "ดาวเดิมของซากุระ/ไผ่แสดงในสมุดสวรรค์");
{
  // สูตรเดิมก่อนอัปเดต (สมุดมอน): HP/ATK = (base + index×perMap)×ดาว×(บอส 2.5) · โบนัสหน้า = PAGE_BONUS_CYCLE ตาม index (index ไม่เปลี่ยน)
  const n = STAT_PER_STAR.n, oldStat = (id: string, st: number) => {
    const c = CARDS.find((x) => x.id === id)!, mi = BOOK_PAGES.find((p) => p.cards.includes(c))!.index, mul = c.tier === "b" ? 2.5 : 1;
    return { hp: Math.round((n.hpBase + mi * n.hpPerMap) * st * mul), atk: Math.round((n.atkBase + mi * n.atkPerMap) * st * mul) };
  };
  const t = bookTotals(ps);
  const oldHp = Object.entries(oldS).reduce((a, [id, st]) => a + oldStat(id, st).hp, 0), oldAtk = Object.entries(oldS).reduce((a, [id, st]) => a + oldStat(id, st).atk, 0);
  const monHp = Object.entries(oldS).filter(([id]) => bookOfCard(id) === "mon").reduce((a, [id, st]) => a + oldStat(id, st).hp, 0);
  const monNow = Object.entries(oldS).filter(([id]) => bookOfCard(id) === "mon").reduce((a, [id, st]) => a + cardBookStat(CARDS.find((c) => c.id === id)!, st).hp, 0);
  ok(monNow === monHp, "การ์ดสมุดมอน: HP/ATK เท่าเดิมทุกใบ", [monNow, monHp]);
  ok(t.hp >= oldHp && t.atk >= oldAtk, "ค่ารวม HP/ATK ไม่ลดลง (สวรรค์แรงขึ้นตามที่เจ้าของเกมสั่ง)", [t.hp, oldHp, t.atk, oldAtk]);
  ok(Object.entries(oldS).filter(([id]) => bookOfCard(id) === "heaven").every(([id, st]) => { const c = CARDS.find((x) => x.id === id)!, b = cardBookStat(c, st), mi = pageByKey(c.map)!.index, mul = c.tier === "b" ? 5 : 2;
    return b.hp === Math.round((n.hpBase + mi * n.hpPerMap) * st * mul) && b.stat === st * (c.tier === "b" ? 2 : 1) && (c.tier === "b" ? b.bossPct === st && b.atkPct === 0 : b.atkPct === st / 2); }), "การ์ดซากุระ/ไผ่ที่ฝังไว้ได้ค่าสวรรค์ตามดาวเดิมทันที");
  const sakStat = 5 * 5 * 1 + 5 * 2, bamStat = bam.reduce((a, c) => a + (oldS[c.id] ?? 0) * (c.tier === "b" ? 2 : 1), 0);
  ok(t.stat === sakStat + bamStat && bookMods(t).stat === t.stat, "ทุกสเตตัสรวม = ดาว × 1 (บอส × 2)", [t.stat, sakStat + bamStat]);
  // โบนัสหน้า/ฉายา/เลเวลสมุด: index เดิม = ผลเดิม
  const expectPage = { exp: 0, drop: 0, money: 0, hp: 0, atk: 0, def: 0 } as Record<string, number>, titles: string[] = [];
  for (const pg of BOOK_PAGES) pageBonusRows(pg, ps).forEach((r) => { if (r.done) { if (r.kind === "title") titles.push(pageTitle(pg)); else expectPage[r.kind] += r.pct; } });
  ok(JSON.stringify(t.titles) === JSON.stringify(titles) && t.titles.includes("ผู้พิทักษ์สวนซากุระทิพย์") && t.titles.includes("ผู้พิทักษ์บ้านปากอ่าว") === false, "ฉายา ผู้พิทักษ์สวนซากุระทิพย์ ยังอยู่", t.titles);
  ok(JSON.stringify(t.page) === JSON.stringify(expectPage) && JSON.stringify(t.page) === JSON.stringify({ exp: 3, drop: 4, money: 6, hp: 0, atk: 0, def: 0 }), "โบนัสหน้าเท่าเดิม: บ้านปากอ่าว EXP+3 ดรอป+2 · ซากุระ (index 13) ดรอป+2 เบี้ย+3 · ไผ่ (index 14) เบี้ย+3", t.page);
  ok(pageBonusRows(pageByKey("บ้านปากอ่าว")!, ps).filter((r) => r.done).length === 2 && pageBonusRows(pageByKey("ป่าไผ่สิงห์หิน")!, ps)[0].done, "บ้านปากอ่าว ★3 ปลด 2 ขั้น · ไผ่ครบหน้า (★1) ปลด");
  ok(t.lv === 13, "เลเวลสมุดจาก exp เดิม (2,500 = Lv.13)", t.lv);
}

// ---------- server: โหลดสถานะเดิมจากคอลัมน์ → ค่าพลังเข้าตัวละคร ----------
await (async () => {
  group("server: โหลดสถานะเดิม (MapRoom + DB จำลอง)");
  let stored: string | null = OLD_RAW;
  const mkSt = (sql: string, args: unknown[] = []): any => ({
    sql, args, bind: (...v: unknown[]) => mkSt(sql, v),
    first: async () => { if (/SELECT card_book/.test(sql)) return { card_book: stored }; if (/UPDATE characters SET card_book/.test(sql)) stored = String(args[0]); return null; },
    all: async () => ({ results: [] }), run: async () => ({}),
  });
  const db = { prepare: (sql: string) => mkSt(sql), batch: async () => [] };
  const room = new MapRoom({ getWebSockets: () => [] } as never, { DB: db } as never) as unknown as Record<string, any>;
  room.map = getMap("ban-pak-ao");
  const log: any[] = [];
  const s0 = newStats(), der = derive(250, s0, NO_GEAR);
  const p: Record<string, any> = { id: "p1", kind: "player", name: "t", userId: "u1", x: 5, y: 5, hp: der.maxHp, maxHp: der.maxHp, sp: der.maxSp, maxSp: der.maxSp, level: 250, dead: false, ws: { send: (s: string) => log.push(JSON.parse(s)) }, der, st: { ...s0 }, points: 0, gear: NO_GEAR, money: 1000, quests: { active: {}, done: [] }, inv: new Map(), equip: {}, items: [], gearV: 1, gearRemoved: new Set(), exp: 0, path: [], target: null, auto: false, skillReady: {}, skill: null, mapId: "ban-pak-ao", moveMs: 150, cls: null };
  room.players.set("p1", p);
  room.recalc(p); const d0 = { ...p.der };
  await room.cbookSrv.welcome(p);
  room.recalc(p);
  const bs = [...log].reverse().find((x) => x.t === "book_state")?.s.book;
  ok(JSON.stringify(bs?.s) === JSON.stringify(oldS) && bs?.d === 4321 && bs?.x === 2500, "book_state ส่งดาว/ผง/exp เดิมครบ", bs);
  const t = bookTotals(ps);
  ok(p.cbookMods.stat === t.stat && p.cbookMods.hp === t.hp && room.stats(p).book?.stat === t.stat, "ค่าพลังสมุด (รวมทุกสเตตัส) เข้าตัวละคร", p.cbookMods);
  { // ทุกสเตตัส +N เข้าสูตรค่าตัวละคร (เทียบ derive ที่ใส่โบนัสสเตตัสเท่ากันเอง)
    const b = Object.fromEntries((["str", "agi", "vit", "int", "dex", "luk"] as const).map((k) => [k, t.stat])), ref = derive(250, s0, { ...NO_GEAR, bonus: b as typeof NO_GEAR.bonus });
    ok(p.der.hit === ref.hit && p.der.flee === ref.flee && p.der.crit === ref.crit && p.der.hit > d0.hit && p.der.crit > d0.crit, "ทุกสเตตัส +N เข้าโบนัสค่าพลัง (HIT/FLEE/คริ ตรงกับ derive ที่บวกสเตตัส)", [p.der.hit, ref.hit, p.der.crit, ref.crit]);
  }
  ok(stored === OLD_RAW, "โหลดอย่างเดียวไม่เขียนทับคอลัมน์");
})();

group("server: การ์ดใส่อุปกรณ์ MATK% / ความเร็วโจมตี%");
{
  const src = readFileSync("server/src/MapRoom.ts", "utf8");
  ok(/cm\.atkPct \+ cm\.matkPct \+ bk\.atkPct/.test(src) && /cm\.aspdPct\) p\.der = \{ \.\.\.p\.der, aspdMs/.test(src) && /\(bk\.stat \?\? 0\)/.test(src), "MapRoom ใช้ matkPct / aspdPct ของการ์ด และทุกสเตตัสจากสมุด");
}

group("หน้าดันเจี้ยน: ผู้เล่นเดิมที่ครบชุดเดิม 2 ใบไม่เสียโบนัสหน้า (แพ็กเพิ่มการ์ด 3 ใบ)");
{
  const dg = pageByKey(DUNGEON_PAGE_KEY)!;
  const NEW_DG = ["card_dg_chalawan", "card_dg_puroi", "card_dg_anodat"];
  ok(dg.cards.length === 5 && DUNGEON_LEGACY_CARDS.every((id) => dg.cards.some((c) => c.id === id)) && NEW_DG.every((id) => dg.cards.some((c) => c.id === id)), "หน้าดันเจี้ยน 5 ใบ (ชุดเดิม เสือ+กระจก + ใหม่ 3)", dg.cards.map((c) => c.id));
  // สถานะที่บันทึกก่อนแพ็ก: เสือ + กระจก ★5 (หน้าเดิม 2 ใบครบ ★5 = ปลดครบหน้า/★3/ฉายา)
  const OLD_RAW = JSON.stringify({ s: { card_dg_tiger: 5, card_dg_mirror: 5 }, d: 0, x: 100, l: [], c: ["card_dg_tiger", "card_dg_mirror"] });
  const old = parseCardBook(OLD_RAW), rows = pageBonusRows(dg, old), t = bookTotals(old);
  const title = pageTitle(dg), b0 = rows[0], b1 = rows[1];
  ok(rows.every((r) => r.done && r.legacy && r.total === 2 && r.got === 2), "ครบหน้า / ★3 / ★5 ปลดทั้งหมด (นับชุดเดิม 2/2)", rows);
  ok(t.titles.includes(title) && t.page[b0.kind as "atk"] >= b0.pct && t.page[b1.kind as "def"] >= b1.pct && t.pageCount === 2, "ค่ารวม: โบนัสหน้าดันเจี้ยน 2 ขั้น + ฉายา「" + title + "」ยังอยู่", t);
  const m = bookMods(t);
  ok(m.atkPct >= b0.pct && m.defPct >= b1.pct, "bookMods (ค่าที่ server ใส่ตัวละคร) มีโบนัสหน้าดันเจี้ยน", m);
  // ฝังการ์ดใหม่เพิ่ม: โบนัสไม่ซ้ำ/ไม่ประกาศปลดใหม่
  const s2 = parseCardBook(OLD_RAW), r = applyEmbeds(s2, [{ card: "card_dg_chalawan", from: 0, to: 1, used: 1 }]);
  ok(r.pagesUnlocked.length === 0 && bookTotals(s2).pageCount === 2 && bookTotals(s2).titles.filter((x) => x === title).length === 1, "ฝังการ์ดใหม่ต่อ: ไม่ปลดซ้ำ ไม่นับโบนัสสองรอบ", r);
  // ผู้เล่นใหม่: กติกาเดียวกัน (ถึงเกณฑ์บนหน้าเต็ม 5 ใบ หรือชุดเดิม 2 ใบ)
  const mk = (st: Record<string, number>) => pageBonusRows(dg, { s: st }).map((x) => x.done);
  ok(JSON.stringify(mk({})) === "[false,false,false]" && pageBonusRows(dg, { s: {} })[0].total === 2 && pageBonusRows(dg, { s: {} })[0].got === 0, "ยังไม่ฝัง: ยังไม่ปลด · ความคืบหน้า 0/2");
  ok(JSON.stringify(mk({ card_dg_tiger: 1 })) === "[false,false,false]" && pageBonusRows(dg, { s: { card_dg_tiger: 1 } })[0].got === 1, "ใบเดียว: ยังไม่ครบหน้า (1/2)");
  ok(JSON.stringify(mk({ card_dg_chalawan: 5, card_dg_puroi: 5, card_dg_anodat: 5 })) === "[false,false,false]", "การ์ดใหม่ 3 ใบ ★5 อย่างเดียว: ไม่ปลด (ต้องมีชุดเดิม)");
  ok(JSON.stringify(mk({ card_dg_tiger: 3, card_dg_mirror: 1 })) === "[true,false,false]", "ชุดเดิม ★3/★1: ปลดครบหน้า ยังไม่ปลด ★3");
  ok(JSON.stringify(mk({ card_dg_tiger: 4, card_dg_mirror: 3 })) === "[true,true,false]", "ชุดเดิม ★4/★3: ปลดครบหน้า + ★3 ยังไม่ปลดฉายา");
  ok(JSON.stringify(mk(Object.fromEntries(dg.cards.map((c) => [c.id, 5])))) === "[true,true,true]" && pageBonusRows(dg, { s: Object.fromEntries(dg.cards.map((c) => [c.id, 5])) }).every((x) => !x.legacy && x.total === 5), "ครบ 5 ใบ ★5: ปลดทั้งหมด (นับหน้าเต็ม 5/5)");
  // หน้าอื่นไม่ใช้กติกานี้
  ok(BOOK_PAGES.filter((pg) => pg.key !== DUNGEON_PAGE_KEY).every((pg) => pageBonusRows(pg, { s: {} }).every((x) => !x.legacy && x.total === pg.cards.length)), "หน้าอื่นนับทุกช่องเหมือนเดิม");
  // client แสดงจาก pageBonusRows/bookTotals ชุดเดียวกับ server
  const cb = readFileSync("client/src/ui/collectionBook.ts", "utf8"), sv = readFileSync("server/src/cardBookServer.ts", "utf8");
  ok(/pageBonusRows\(pg, st\)/.test(cb) && /bookTotals\(st\)/.test(cb) && /bookMods\(bookTotals\(p\.cbook\)\)/.test(sv), "client (แถวโบนัส/ค่ารวม) และ server (ค่าตัวละคร) ใช้ฟังก์ชันเดียวกัน");
}

console.log(`สมุดสวรรค์: ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
if (fail) process.exit(1);
