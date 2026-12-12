// เทสต์ฝังการ์ดลงสมุด (แพ็ก card_book_embed 2026-11-04 · shared/cardBook.ts + shared/cardBookConfig.ts + server/src/cardBookServer.ts)
// รัน: node tools/run_ts.mjs tools/test_card_book.ts   (SCALE=1 พิมพ์ตารางสเกลค่าพลังเทียบตัวละครจริง)
import { MapRoom } from "../server/src/MapRoom";
import { getMap } from "../shared/map";
import { EQUIP, NO_GEAR, SLOTS, gearOf, slotsFor, type Equipped } from "../shared/equipment";
import { derive, newStats, statPointsTotal, STAT_MAX, type StatKey } from "../shared/game";
import { STAT_GUIDE } from "../shared/statGuide";
import { CARDS, CARD_BY_ID, DUNGEON_PAGE, boundCardId, cardBaseId, cardDefOf, cardModsOf, cardSplit, cardTotal, isBoundCard } from "../shared/cardConfig";
import { sellable, planMarketSell } from "../shared/marketConfig";
import {
  BOOK_PAGES, bookOfCard, pagesOfBook, DUNGEON_PAGE_INDEX, DUNGEON_PAGE_KEY, WORLD_BOSS_PAGE_INDEX, WORLD_BOSS_PAGE_KEY, addDust, buildBookPages, pageByKey, applyEmbeds, bookLevel, bookLevelHpPct, bookMods, bookTotals, cardBookStat, dustOffers, emptyCardBook, needForNext, needToMax,
  pageBonusRows, pageCanEmbed, parseCardBook, planBuy, planDust, planDustExtra, planEmbed, planEmbedAll, type CardBookState,
} from "../shared/cardBook";
import { DUST_BUY_CARD, DUST_PER_CARD, DUST_SHOP, NEED_PER_STAR } from "../shared/cardBookConfig";
import { rollDgCard } from "../shared/dungeonRewards";
import { ITEMS } from "../shared/items";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, i?: unknown) => { if (c) pass++; else { fail++; console.log("  ✗", n, i === undefined ? "" : JSON.stringify(i)); } };
const group = (n: string) => console.log("•", n);
const inv0 = (m: Record<string, number>) => (id: string) => m[id] ?? 0;
const yes = () => true;

group("หน้าสมุด");
// ลำดับอาร์เรย์: หน้าแมพทั้งหมด (โลกมนุษย์ 13 + สวรรค์ 10 · index 0–22 ตามลำดับแมพ) → บอสโลก → ดันเจี้ยน → กาชา 5 ระดับ · แท็บที่แสดงดูจาก book (สมุดสวรรค์ แพ็ก card_book_1203)
const P = (k: string) => pageByKey(k)!;
const HV_NAMES = ["สวนซากุระทิพย์", "ป่าไผ่สิงห์หิน", "บึงบัวมังกรทอง", "ต้นไม้ทองคำ", "ลานเพลิงเรือทอง", "ผลึกอสุรา", "พายุฟ้าม่วง", "ซากประตูลม", "เกาะน้ำแข็งทิพย์", "ภูผาน้ำตกทอง"];
ok(BOOK_PAGES.length === 31 && BOOK_PAGES[25].key === "spass" && BOOK_PAGES[25].book === "gc" && BOOK_PAGES.slice(26).every((p, i) => p.key === ["gacha_c", "gacha_r", "gacha_e", "gacha_l", "gacha_d"][i] && p.index === 20 + i && p.cards.length === 4 && p.book === "gc") && BOOK_PAGES[0].name === "บ้านปากอ่าว" && BOOK_PAGES[13].name === "สวนซากุระทิพย์" && BOOK_PAGES[14].name === "ป่าไผ่สิงห์หิน" && BOOK_PAGES[23].name === "บอสโลก" && BOOK_PAGES[24].name === DUNGEON_PAGE, "31 หน้า: 23 แมพ · บอสโลก · ดันเจี้ยน · Pass · กาชา 5 ระดับ (index 20–24)", BOOK_PAGES.map((p) => p.name));
const pg14 = P("ป่าไผ่สิงห์หิน");
ok(pg14.cards.length === 6 && pg14.cards.filter((c) => c.tier === "n").length === 5 && pg14.cards.filter((c) => c.tier === "b").length === 1 && pg14.cards.every((c) => ITEMS[c.id]?.card && c.stars === 5 && !c.bookOnly), "หน้าป่าไผ่สิงห์หิน (mapIndex 14): มอน 5 + บอสแมพ 1 ★5 ใส่อุปกรณ์ได้", pg14.cards.map((c) => c.id));
ok(P(DUNGEON_PAGE_KEY).cards.length === 5 && P(DUNGEON_PAGE_KEY).cards.every((c) => c.tier === "d" && ITEMS[c.id]?.card), "หน้าดันเจี้ยน: การ์ด d 5 ใบ (จาก DUNGEON_DEFS · แพ็ก card_book_1203 เพิ่มชาละวัน/ปู่ร้อยพระ/อโนดาต)");
ok(BOOK_PAGES.every((p) => p.cards.length <= 10), "ทุกหน้าไม่เกิน 10 ช่อง (ตาราง 2 แถว)");
ok(BOOK_PAGES.slice(0, 23).every((p, i) => p.index === i && p.key === p.name) && P(WORLD_BOSS_PAGE_KEY).index === 15 && P(DUNGEON_PAGE_KEY).index === 16, "รหัสหน้าคงที่: หน้าแมพ = ชื่อแมพ index = ลำดับแมพ · บอสโลก/ดันเจี้ยน index ตายตัว 15/16", BOOK_PAGES.map((p) => [p.key, p.index]));
ok(WORLD_BOSS_PAGE_INDEX === 15 && DUNGEON_PAGE_INDEX === 16 && new Set(BOOK_PAGES.map((p) => p.key)).size === BOOK_PAGES.length, "รหัสหน้าไม่ซ้ำ");
ok(pageByKey("บ้านปากอ่าว") === BOOK_PAGES[0] && pageByKey(WORLD_BOSS_PAGE_KEY)?.name === "บอสโลก" && pageByKey(DUNGEON_PAGE_KEY)?.name === DUNGEON_PAGE && !pageByKey(0) && !pageByKey("ไม่มี"), "pageByKey: รหัสหน้า (ตัวเลข/ไม่มี = undefined)");
ok(P("สวนซากุระทิพย์").index === 13 && P("ป่าไผ่สิงห์หิน").index === 14, "ซากุระ/ไผ่ index เดิม 13/14 (ย้ายแค่สมุดที่แสดง)");
{ // เพิ่มแมพใหม่ใน cards.json (ต่อท้ายหลังการ์ดบอสโลก) = หน้าเดิมไม่เลื่อน index · บอสโลก/ดันเจี้ยนโบนัสเดิม
  const fake = { ...BOOK_PAGES[0].cards[0], id: "card_fake_new", map: "แมพใหม่" };
  const wbAt = CARDS.findIndex((c) => c.tier === "w"), dgAt = CARDS.findIndex((c) => c.tier === "d");
  const pages = buildBookPages([...CARDS.slice(0, dgAt), fake, ...CARDS.slice(dgAt)]);
  const by = (k: string) => pages.find((p) => p.key === k)!;
  ok(wbAt < dgAt && pages.length === 32 && pages[23].key === "แมพใหม่" && pages[23].index === 23 && pages[23].book === "mon" && by(WORLD_BOSS_PAGE_KEY).index === 15 && by(DUNGEON_PAGE_KEY).index === 16 && pages[24].key === WORLD_BOSS_PAGE_KEY && pages[25].key === DUNGEON_PAGE_KEY, "แมพใหม่: ต่อท้ายหน้าแมพ (index 23) · บอสโลก/ดันเจี้ยนยังอยู่ท้าย index เดิม", pages.map((p) => [p.key, p.index]));
  ok(pages.slice(0, 23).every((p, i) => p.key === BOOK_PAGES[i].key && p.index === BOOK_PAGES[i].index), "หน้าแมพเดิมไม่เลื่อน");
  ok(JSON.stringify(pageBonusRows(by(WORLD_BOSS_PAGE_KEY), emptyCardBook()).map((r) => r.text)) === JSON.stringify(pageBonusRows(P(WORLD_BOSS_PAGE_KEY), emptyCardBook()).map((r) => r.text)), "โบนัสหน้าบอสโลกไม่เปลี่ยนเมื่อเพิ่มแมพ");
  const hvNew = buildBookPages([...CARDS.slice(0, dgAt), { ...fake, id: "card_fake_hv", map: "ภูผาน้ำตกทอง" }, ...CARDS.slice(dgAt)]).find((p) => p.key === "ภูผาน้ำตกทอง")!;
  ok(hvNew.book === "heaven" && hvNew.cards.length === 7, "การ์ดแมพสวรรค์ใหม่เข้าสมุดสวรรค์เอง (ตัดสินจาก heavenmap-zones.json)");
}
group("สมุดสวรรค์ (แพ็ก card_book_1203)");
{
  const hv = pagesOfBook("heaven"), mon = pagesOfBook("mon");
  ok(JSON.stringify(hv.map((p) => p.name)) === JSON.stringify(HV_NAMES) && hv.every((p) => p.cards.length === 6 && p.cards.filter((c) => c.tier === "b").length === 1), "สมุดสวรรค์ 10 หน้า ตามลำดับแมพ หน้าละ 6 ใบ (บอสแมพ 1)", hv.map((p) => p.name));
  ok(hv.reduce((a, p) => a + p.cards.length, 0) === 60 && hv.slice(2).reduce((a, p) => a + p.cards.length, 0) === 48, "การ์ดสวรรค์ 60 ใบ (ย้ายมา 12 + ใหม่ 48)");
  ok(mon.length === 15 && mon.slice(0, 13).every((p, i) => p.index === i) && mon[12].name === "เขาราหู" && mon[13].key === WORLD_BOSS_PAGE_KEY && mon[14].key === DUNGEON_PAGE_KEY && !mon.some((p) => HV_NAMES.includes(p.name)), "สมุดมอนเหลือ บ้านปากอ่าว ถึง เขาราหู + บอสโลก + ดันเจี้ยน", mon.map((p) => p.name));
  ok(hv.map((p) => p.index).join(",") === "13,14,15,16,17,18,19,20,21,22", "index หน้าสวรรค์ = ลำดับแมพ (ซากุระ 13 ไผ่ 14 เดิม)", hv.map((p) => p.index));
  ok(pagesOfBook("gc").length === 6 && pagesOfBook("mon").length + pagesOfBook("heaven").length + pagesOfBook("gc").length === BOOK_PAGES.length, "ทุกหน้าอยู่ในสมุดเดียว");
  ok(CARDS.filter((c) => c.lv && c.lv >= 270).every((c) => bookOfCard(c.id) === "heaven"), "การ์ดแมพสวรรค์ใหม่อยู่สมุดสวรรค์");
}

group("ดาว / จำนวนการ์ด");
ok(JSON.stringify(NEED_PER_STAR.n) === "[1,2,3,5,8]" && JSON.stringify(NEED_PER_STAR.b) === "[1,1,2,3,5]" && JSON.stringify(NEED_PER_STAR.d) === "[1,1,2,3,5]", "needPerStar ตามอัปเดตครั้งที่ 2");
ok(needToMax("n", 0) === 19 && needToMax("b", 0) === 12 && needToMax("n", 3) === 13 && needToMax("n", 5) === 0, "รวมถึง ★5: มอน 19 · บอส 12");
ok(needForNext("n", 0) === 1 && needForNext("n", 4) === 8 && needForNext("n", 5) === 0, "ใบที่ใช้ต่อดาวถัดไป");

group("สูตรค่าพลังต่อช่อง");
const pg13 = P("สวนซากุระทิพย์"), n13 = pg13.cards.find((c) => c.tier === "n")!, b0 = BOOK_PAGES[0].cards.find((c) => c.tier === "b")!;
const n12 = P("เขาราหู").cards.find((c) => c.tier === "n")!;
// ตัวเลขชุดลดลง (ผู้ใช้สั่ง 2026-11-04): HP = (0.5 + map×0.5)×ดาว · ATK = (0.1 + map×0.08)×ดาว (ปัดเศษ) · บอสแมพ ×2.5
ok(JSON.stringify(cardBookStat(n12, 3)) === JSON.stringify({ hp: 20, atk: 3, atkPct: 0, critPct: 0, bossPct: 0, hpPct: 0, stat: 0, matkPct: 0, defPct: 0, reflect: 0, reduce: 0, cdr: 0 }), "สมุดมอน แมพ 12 ★3 = HP +20 ATK +3 (สูตรเดิม)", cardBookStat(n12, 3));
// สมุดสวรรค์ (เจ้าของเกมสั่ง แรงกว่าสมุดมอน): HP/ATK สูตรเดิม ×2 · ทุกสเตตัส +1/ดาว (บอส +2) · ATK/MATK +0.5%/ดาว (มอน) · ดาเมจกับบอส +1%/ดาว (บอส)
ok(JSON.stringify(cardBookStat(n13, 3)) === JSON.stringify({ hp: 42, atk: 7, atkPct: 1.5, critPct: 0, bossPct: 0, hpPct: 0, stat: 3, matkPct: 0, defPct: 0, reflect: 0, reduce: 0, cdr: 0 }), "สวรรค์ มอนแมพ 13 ★3 = HP +42 ATK +7 ATK/MATK +1.5% ทุกสเตตัส +3", cardBookStat(n13, 3));
ok(cardBookStat(n13, 1).hp === 14 && cardBookStat(n13, 5).hp === 70 && cardBookStat(n13, 5).atk === 11 && cardBookStat(n13, 5).stat === 5 && cardBookStat(n13, 5).atkPct === 2.5, "สวรรค์ ★1 HP +14 · ★5 HP +70 ATK +11 ทุกสเตตัส +5 ATK/MATK +2.5%", [cardBookStat(n13, 1), cardBookStat(n13, 5)]);
ok(cardBookStat(b0, 2).hp === 3 && cardBookStat(b0, 2).atk === 1 && cardBookStat(b0, 2).stat === 0, "บอสแมพ 0 ★2: 0.5×2×2.5 ≈ 3 · ATK 0.1×2×2.5 ≈ 1", cardBookStat(b0, 2));
const w = P(WORLD_BOSS_PAGE_KEY).cards[0], dg = P(DUNGEON_PAGE_KEY).cards[0];
ok(cardBookStat(w, 3).atkPct === 3 && cardBookStat(w, 3).critPct === 1.5 && cardBookStat(w, 3).hp === 0, "บอสโลก ★3: ATK +3% คริ +1.5%");
ok(dg.dg === "mirror" && cardBookStat(dg, 2).defPct === 4.8 && cardBookStat(dg, 2).reflect === 3.2 && cardBookStat(dg, 2).atkPct === 0 && cardBookStat(dg, 2).bossPct === 0, "บอสดันเจี้ยน (กระจก) ★2: DEF +4.8% สะท้อน 3.2% (ค่ารายใบ แพ็ก card_book_1203 แทนสูตร d เดิม)", cardBookStat(dg, 2));
ok(cardBookStat(n13, 0).hp === 0 && cardBookStat(n13, 0).stat === 0, "★0 = ไม่มีค่า");
{ const hb = P("ภูผาน้ำตกทอง").cards.find((c) => c.tier === "b")!, s5 = cardBookStat(hb, 5);
  ok(s5.stat === 10 && s5.bossPct === 5 && s5.atkPct === 0 && s5.hp === Math.round((0.5 + 22 * 0.5) * 5 * 2.5 * 2) && s5.atk === Math.round((0.1 + 22 * 0.08) * 5 * 2.5 * 2), "สวรรค์ บอสแมพ ★5 (mapIndex 22): ทุกสเตตัส +10 · ดาเมจกับบอส +5% · HP/ATK ×2.5×2", s5); }

group("โบนัสหน้า");
const st: CardBookState = emptyCardBook();
ok(pageBonusRows(pg13, st).map((r) => r.text).join("|") === "ดรอป +2%|เบี้ย +3%|ฉายา「ผู้พิทักษ์สวนซากุระทิพย์」", "หน้า 13: ครบหน้า ดรอป +2% · ★3 เบี้ย +3% · ★5 ฉายา (ตรงภาพ)", pageBonusRows(pg13, st).map((r) => r.text));
ok(pageBonusRows(pg14, st).map((r) => r.text).join("|") === "เบี้ย +3%|HP สูงสุด +2%|ฉายา「ผู้พิทักษ์ป่าไผ่สิงห์หิน」", "หน้า 14 ป่าไผ่สิงห์หิน: ครบหน้า เบี้ย +3% · ★3 HP สูงสุด +2% · ★5 ฉายา (ตรงภาพแพ็ก preview_hv3_page)", pageBonusRows(pg14, st).map((r) => r.text));
ok(pageBonusRows(P(DUNGEON_PAGE_KEY), st).map((r) => r.text).slice(0, 2).join("|") === "ATK/MATK +2%|DEF +2%", "หน้าดันเจี้ยน (index ตายตัว 16): ATK +2% · DEF +2%");
ok(pageBonusRows(P(WORLD_BOSS_PAGE_KEY), st).map((r) => r.text).slice(0, 2).join("|") === "HP สูงสุด +2%|ATK/MATK +2%", "หน้าบอสโลก (index ตายตัว 15): HP สูงสุด +2% · ATK +2%", pageBonusRows(P(WORLD_BOSS_PAGE_KEY), st).map((r) => r.text));
const b14 = pg14.cards.find((c) => c.tier === "b")!;
ok(cardBookStat(b14, 1).hp === Math.round(7.5 * 2.5 * 2) && cardBookStat(b14, 1).atk === Math.round((0.1 + 14 * 0.08) * 2.5 * 2) && cardBookStat(b14, 1).stat === 2 && cardBookStat(b14, 1).bossPct === 1, "บอสป่าไผ่สิงห์หิน ★1 ใช้ mapIndex 14 (สมุดสวรรค์ ×2 · ทุกสเตตัส +2 · บอส +1%)", cardBookStat(b14, 1));
for (const c of pg13.cards) st.s[c.id] = 1;
let t = bookTotals(st);
ok(pageBonusRows(pg13, st)[0].done && t.page.drop === 2 && t.pageCount === 1 && !t.titles.length, "ทุกช่อง ★1 = ปลดโบนัสหน้า");
for (const c of pg13.cards) st.s[c.id] = 5;
t = bookTotals(st);
ok(t.page.drop === 2 && t.page.money === 3 && t.titles[0] === "ผู้พิทักษ์สวนซากุระทิพย์", "★5 ครบ: 2 โบนัส + ฉายา", t);

group("เลเวลสมุด");
ok(bookLevel(0).lv === 1 && bookLevel(29).lv === 1 && bookLevel(30).lv === 2 && bookLevel(90).lv === 3 && bookLevel(89).cur === 59 && bookLevel(89).need === 60, "Lv L → L+1 ใช้ L×30");
ok(bookLevelHpPct(4) === 0 && bookLevelHpPct(5) === 1 && bookLevelHpPct(14) === 2, "HP ทั้งหมด +1% ทุก 5 เลเวล");
const m = bookMods(bookTotals({ s: {}, x: 15 * 5 * 4 }));
ok(m.hpPct === 1, "เลเวล 5 = hpPct 1 ใน mods", m);

group("ฝัง 1 ขั้น");
const s1 = emptyCardBook(), c1 = BOOK_PAGES[0].cards[0];
ok(planEmbed(s1, c1.id, inv0({}), () => false) === "NOT_SEEN", "ไม่เคยได้ = ฝังไม่ได้");
ok(planEmbed(s1, c1.id, inv0({}), yes) === "NO_CARD", "การ์ดไม่พอ");
ok(planEmbed(s1, "card_nope", inv0({}), yes) === "BAD_REQUEST", "การ์ดไม่มีจริง");
const e1 = planEmbed(s1, c1.id, inv0({ [c1.id]: 1 }), () => false);
ok(typeof e1 === "object" && e1.from === 0 && e1.to === 1 && e1.used === 1, "มีในกระเป๋า (นับว่าเคยได้) ฝัง ★1 ใช้ 1 ใบ", e1);
const r1 = applyEmbeds(s1, [e1 as never]);
ok(s1.s[c1.id] === 1 && s1.x === 1 && s1.c.includes(c1.id) && r1.lvFrom === 1 && r1.lvTo === 1, "ใส่ผล: ดาว · exp 1 · ยืนยันครั้งแรกแล้ว", s1);
s1.l.push(c1.id);
ok(planEmbed(s1, c1.id, inv0({ [c1.id]: 9 }), yes) === "LOCKED", "การ์ดล็อกในสมุด = ฝังไม่ได้");
s1.l = []; s1.s[c1.id] = 5;
ok(planEmbed(s1, c1.id, inv0({ [c1.id]: 9 }), yes) === "MAXED", "★5 แล้ว = เต็ม");

group("ฝังทั้งหมด");
const s2 = emptyCardBook(), pg0 = BOOK_PAGES[0], [a, b, c, , , boss] = pg0.cards;
s2.l.push(c.id);
const inv2 = { [a.id]: 7, [b.id]: 2, [c.id]: 50, [boss.id]: 3 };
const all = planEmbedAll(s2, pg0, inv0(inv2), yes);
ok(JSON.stringify(all) === JSON.stringify([{ card: a.id, from: 0, to: 3, used: 6 }, { card: b.id, from: 0, to: 1, used: 1 }, { card: boss.id, from: 0, to: 2, used: 2 }]), "ไล่ดาวจนการ์ดไม่พอ (บอส 3 ใบ: 1+1 แล้ว ★3 ต้อง 2) · ข้ามการ์ดล็อก", all);
const r2 = applyEmbeds(s2, all);
ok(s2.x === 6 + 1 + 2 * 5 && r2.exp === 17, "exp สมุด = การ์ดที่ใช้ × ตามระดับ (มอน 1 · บอส 5)", s2.x);
ok(!pageCanEmbed(s2, pg0, inv0({ [a.id]: 1 }), yes) && pageCanEmbed(s2, pg0, inv0({ [a.id]: 5 }), yes), "จุดแดง/ฝังได้: ต้องมีการ์ดพอดาวถัดไป");

group("ย่อย / ย่อยเกิน");
const s3 = emptyCardBook(); s3.s[a.id] = 3; s3.l.push(c.id);
const ex = planDustExtra(s3, pg0, inv0({ [a.id]: 20, [b.id]: 5, [c.id]: 99, [boss.id]: 13 }));
ok(JSON.stringify(ex) === JSON.stringify([{ card: a.id, count: 7, dust: 35, boss: false }, { card: boss.id, count: 1, dust: 30, boss: true }]), "ย่อยเฉพาะส่วนเกินจาก ★5 · ไม่แตะการ์ดล็อก · บอสติดธง", ex);
ok(planDust(s3, a.id, 1, inv0({ [a.id]: 1 })) && (planDust(s3, a.id, 1, inv0({ [a.id]: 1 })) as { dust: number }).dust === DUST_PER_CARD.n, "ย่อย 1 ใบได้ทุกเมื่อ (ไม่ต้องรอ ★5)");
ok(planDust(s3, c.id, 1, inv0({ [c.id]: 5 })) === "LOCKED" && planDust(s3, a.id, 2, inv0({ [a.id]: 1 })) === "NO_CARD" && planDust(s3, a.id, 0, inv0({ [a.id]: 1 })) === "BAD_REQUEST", "ย่อย: ล็อก/ไม่พอ/จำนวนผิด");
group("ล็อกในกระเป๋า (QuestLog.locks) = เหมือนล็อกในสมุด");
{ const bl = (id: string) => id === a.id, s5 = emptyCardBook(), iv = inv0({ [a.id]: 30, [b.id]: 30 });
  ok(planEmbed(s5, a.id, iv, yes, bl) === "BAG_LOCKED" && planDust(s5, a.id, 1, iv, bl) === "BAG_LOCKED", "ฝัง/ย่อยใบที่ล็อกในกระเป๋า = BAG_LOCKED");
  ok(!planEmbedAll(s5, pg0, iv, yes, bl).some((x) => x.card === a.id) && planEmbedAll(s5, pg0, iv, yes, bl).some((x) => x.card === b.id), "ฝังทั้งหมด: ข้ามใบที่ล็อกในกระเป๋า");
  ok(!planDustExtra(s5, pg0, iv, bl).some((x) => x.card === a.id) && planDustExtra(s5, pg0, iv, bl).some((x) => x.card === b.id), "ย่อยเกิน: ข้ามใบที่ล็อกในกระเป๋า");
  ok(!pageCanEmbed(s5, pg0, inv0({ [a.id]: 30 }), yes, bl) && pageCanEmbed(s5, pg0, inv0({ [a.id]: 30 }), yes), "จุดเขียว/แดง: ใบที่ล็อกในกระเป๋าไม่นับ"); }
const s4 = emptyCardBook(); addDust(s4, 1e12);
ok(s4.d === 99_999_999, "ผงมีเพดาน");

group("แลกผง");
const s5 = emptyCardBook(); s5.d = 200; s5.s[a.id] = 5;
const offers = dustOffers(s5, pg0);
ok(offers.some((o) => o.key === a.id) && offers.some((o) => o.key === boss.id && o.item === boundCardId(boss.id) && o.cost === DUST_BUY_CARD.b) && offers.filter((o) => o.kind === "item").length === DUST_SHOP.length, "ร้านแลก: การ์ด ★5 แล้วยังแลกได้ (ไปใส่อุปกรณ์) · มียันต์", offers);
ok(typeof planBuy(s5, a.id) === "object" && planBuy({ ...s5, d: 0 }, a.id) === "NO_DUST" && planBuy(s5, boss.id) === "NO_DUST" && typeof planBuy(s5, b.id) === "object" && planBuy(s5, "zzz") === "BAD_REQUEST", "แลก: ★5 ก็แลกได้ / ผงไม่พอ / ได้ / ไม่รู้จัก");
ok(DUST_SHOP.every((x) => ITEMS[x.item]?.charBound), "ยันต์ในร้านผง = ไอเทมที่มีจริงแบบผูกตัวละคร", DUST_SHOP.map((x) => x.item));

group("การ์ดผูกตัวละคร (แลกผง · ผู้ใช้สั่ง 2026-11-04)");
ok(DUST_BUY_CARD.w === 2000 && DUST_BUY_CARD.n === 40 && DUST_BUY_CARD.b === 250 && DUST_BUY_CARD.d === 400, "ราคาแลก: บอสโลก 2000 · อื่นเท่าเดิม", DUST_BUY_CARD);
{ const wOff = dustOffers(emptyCardBook(), P(WORLD_BOSS_PAGE_KEY)).find((o) => o.kind === "card"); ok(wOff?.cost === 2000, "หน้าบอสโลก: แลก 2000 ผง", wOff); }
{ const r = planBuy({ ...emptyCardBook(), d: 9999 }, b.id); ok(typeof r === "object" && r.item === boundCardId(b.id) && r.key === b.id, "แลกการ์ด = ได้ใบผูกตัวละคร <การ์ด>_cb", r); }
ok(CARDS.every((c) => { const d = ITEMS[boundCardId(c.id)]; return !!d && d.card && d.charBound && d.icon === ITEMS[c.id].icon && d.name.includes("ผูกตัวละคร"); }), "การ์ดทุกใบมีแบบผูกตัวละคร (รูปเดียวกัน ชื่อมีป้ายผูกตัวละคร)");
ok(isBoundCard(boundCardId(a.id)) && !isBoundCard(a.id) && !isBoundCard("charm_protect_cb") && cardBaseId(boundCardId(a.id)) === a.id && cardDefOf(boundCardId(a.id)) === a && cardDefOf(a.id) === a && !CARD_BY_ID.has(boundCardId(a.id)), "รหัสผูก ↔ รหัสปกติ · CARD_BY_ID มีแต่รหัสปกติ");
ok(!sellable(boundCardId(a.id)) && sellable(a.id), "ใบผูกลงตลาดไม่ได้ (ใบปกติได้)");
ok(planMarketSell({ item: boundCardId(a.id), gear: false, qty: 1, price: 100, quality: 0, enhance: 0, have: 5, used: 0, money: 1e6 }).ok === false, "planMarketSell ปฏิเสธใบผูก");
ok(JSON.stringify(cardModsOf([boundCardId(a.id)])) === JSON.stringify(cardModsOf([a.id])), "ใบผูกในช่องอุปกรณ์ได้เอฟเฟกต์เท่าใบปกติ");
{ const cnt = inv0({ [a.id]: 2, [boundCardId(a.id)]: 3 }); ok(cardTotal(a.id, cnt) === 5 && JSON.stringify(cardSplit(a.id, 4, cnt)) === JSON.stringify([[boundCardId(a.id), 3], [a.id, 1]]) && JSON.stringify(cardSplit(a.id, 2, cnt)) === JSON.stringify([[boundCardId(a.id), 2]]), "นับรวม · หักใบผูกก่อน"); }

group("อ่าน/บันทึก");
const raw = JSON.stringify({ s: { [a.id]: 9, card_nope: 2, [b.id]: 2 }, d: -5, x: 12.7, l: [a.id, "bad"], c: [b.id, b.id], t: 1 });
const ps = parseCardBook(raw);
ok(ps.s[a.id] === 5 && !("card_nope" in ps.s) && ps.d === 0 && ps.x === 12 && ps.l.length === 1 && ps.c.length === 1 && ps.t === 1, "ค่าเสียถูกตัด", ps);
ok(JSON.stringify(parseCardBook(null)) === JSON.stringify(emptyCardBook()) && JSON.stringify(parseCardBook("{oops")) === JSON.stringify(emptyCardBook()), "ว่าง/เสีย = เริ่มใหม่");

group("การ์ดดันเจี้ยน (ดรอปรางวัลเคลียร์)");
ok(rollDgCard("tiger", () => 0) === "card_dg_tiger" && rollDgCard("tiger", () => 0.5) === null && rollDgCard("mirror", () => 0.0014) === "card_dg_mirror" && rollDgCard("mirror", () => 0.0016) === null, "โอกาสตาม DG_CARD_DROP (เสือ 0.1% · กระจก 0.15%)");
ok(!CARD_BY_ID.get("card_dg_tiger")?.bookOnly && (CARD_BY_ID.get("card_dg_tiger")?.fx.length ?? 0) > 0, "การ์ดดันเจี้ยนมีค่าสถานะ ใส่อุปกรณ์ได้");

// ---------- server (MapRoom + DB จำลอง) ----------
await (async () => {
  group("server: ฝัง/ย่อย/แลก/ล็อก ผ่าน MapRoom");
  const batches: { sql: string; args: unknown[] }[][] = [];
  let stored: string | null = null, failNext = false;
  const mkSt = (sql: string, args: unknown[] = []): any => ({
    sql, args, bind: (...v: unknown[]) => mkSt(sql, v),
    first: async () => { if (/SELECT card_book/.test(sql)) return { card_book: stored }; if (/UPDATE characters SET card_book/.test(sql)) stored = String(args[0]); return null; },
    all: async () => ({ results: [] }), run: async () => ({}),
  });
  const db = { prepare: (sql: string) => mkSt(sql), batch: async (st: any[]) => { if (failNext) { failNext = false; throw new Error("boom"); } batches.push(st.map((x) => ({ sql: x.sql, args: x.args }))); for (const x of st) if (/UPDATE characters SET card_book/.test(x.sql)) stored = String(x.args[0]); return []; } };
  const room = new MapRoom({ getWebSockets: () => [] } as never, { DB: db } as never) as unknown as Record<string, any>;
  room.map = getMap("ban-pak-ao");
  const log: any[] = [];
  const s0 = newStats(), der = derive(50, s0, NO_GEAR);
  const p: Record<string, any> = { id: "p1", kind: "player", name: "t", userId: "u1", x: 5, y: 5, hp: der.maxHp, maxHp: der.maxHp, sp: der.maxSp, maxSp: der.maxSp, level: 50, dead: false, ws: { send: (s: string) => log.push(JSON.parse(s)) }, der, st: { ...s0 }, points: 0, gear: NO_GEAR, money: 1000, quests: { active: {}, done: [] }, inv: new Map(), equip: {}, items: [], gearV: 1, gearRemoved: new Set(), exp: 0, path: [], target: null, auto: false, skillReady: {}, skill: null, mapId: "ban-pak-ao", moveMs: 150, cls: null };
  room.players.set("p1", p);
  const last = (tt: string) => [...log].reverse().find((x) => x.t === tt);
  const send = (msg: any) => room.cbookSrv.handle(p, msg, Date.now());
  await send({ t: "cbook_embed", card: a.id });
  ok(last("cbook_error")?.code === "NOT_READY", "ยังไม่โหลด = NOT_READY");
  stored = JSON.stringify({ s: {}, d: 100, x: 0, l: [], c: [] });
  await room.cbookSrv.welcome(p);
  ok(p.cbook?.d === 100 && last("book_state")?.s.book?.d === 100, "โหลดจากคอลัมน์ + ส่ง book_state", p.cbook);
  room.recalc(p); const hp0 = p.maxHp, atk0 = p.der.atk;
  p.inv.set(a.id, 3);
  await send({ t: "cbook_embed", card: a.id });
  const bt = batches.at(-1)!;
  ok(p.cbook.s[a.id] === 1 && p.inv.get(a.id) === 2 && bt.length === 3 && bt.some((x) => /INSERT INTO inventory/.test(x.sql) && x.args[2] === 2) && bt.some((x) => /card_book_log/.test(x.sql)), "ฝัง: batch เดียว (card_book + กระเป๋า + log) การ์ดหาย 1 ใบ", bt.map((x) => x.sql.slice(0, 30)));
  ok(p.maxHp === hp0 + cardBookStat(a, 1).hp && p.der.atk >= atk0 + cardBookStat(a, 1).atk, "ค่าพลังสมุดเข้าตัวละคร (HP/ATK บวกตรง)", [hp0, p.maxHp, atk0, p.der.atk]);
  ok(last("cbook_done")?.op === "embed" && room.stats(p).book?.hp === cardBookStat(a, 1).hp, "ตอบ cbook_done + stats.book (ที่มาของค่า)");
  failNext = true; p.inv.set(a.id, 5);
  await send({ t: "cbook_embed", card: a.id });
  ok(last("cbook_error")?.code === "SAVE_FAILED" && p.cbook.s[a.id] === 1 && p.inv.get(a.id) === 5, "บันทึกล้ม = ไม่เปลี่ยนอะไร");
  const pr = [send({ t: "cbook_embed", card: a.id }), send({ t: "cbook_embed", card: a.id })];   // กดรัว
  await Promise.all(pr);
  ok(p.cbook.s[a.id] === 2 && last("cbook_error")?.code === "BUSY", "กดรัว: ทำทีละคำสั่ง (BUSY)", p.cbook.s);
  await send({ t: "cbook_lock", card: a.id, on: true });
  await send({ t: "cbook_dust", card: a.id, n: 1 });
  ok(p.cbook.l.includes(a.id) && last("cbook_error")?.code === "LOCKED" && JSON.parse(stored!).l.includes(a.id), "ล็อก: บันทึก · ย่อยไม่ได้");
  await send({ t: "cbook_lock", card: a.id, on: false });
  // ล็อกในกระเป๋า (ใบปกติ หรือใบผูก) = ฝัง/ย่อยไม่ได้ · ผิดพลาด = ส่งแค่ cbook_error (ไม่ส่ง inv/book_state ทั้งชุด)
  p.quests.locks = [`s:${a.id}`]; log.length = 0;
  await send({ t: "cbook_dust", card: a.id, n: 1 });
  ok(last("cbook_error")?.code === "BAG_LOCKED" && p.inv.get(a.id) === 3 && !last("inv") && !last("book_state"), "ล็อกในกระเป๋า: ย่อยไม่ได้ · ไม่ส่งกระเป๋า/สมุดใหม่ตอนผิดพลาด", log.map((x) => x.t));
  p.quests.locks = [`s:${boundCardId(a.id)}`];
  await send({ t: "cbook_embed", card: a.id });
  ok(last("cbook_error")?.code === "BAG_LOCKED" && p.cbook.s[a.id] === 2, "ล็อกใบผูกในกระเป๋า = ถือว่าล็อกการ์ดนี้");
  p.quests.locks = undefined;
  // card_book_log: ลบของเก่ากว่า 90 วัน แบบสุ่มโอกาส (แยกคำสั่ง หลังบันทึกสำเร็จ)
  { const { CardBookSrv, CBOOK_LOG_KEEP_MS } = await import("../server/src/cardBookServer");
    const ran: { sql: string; args: unknown[] }[] = [], mk = (sql: string, args: unknown[] = []): any => ({ bind: (...v: unknown[]) => mk(sql, v), first: async () => { ran.push({ sql, args }); return null; }, all: async () => ({ results: [] }) });
    const pdb = { prepare: (sql: string) => mk(sql), batch: async () => [] };
    const host = { db: () => pdb, send: () => {}, here: () => true, otherBusy: () => false, give: () => {}, changed: () => {} } as any;
    const pp: any = { id: "x", userId: "ux", name: "x", dead: false, inv: new Map([[a.id, 5]]), quests: {}, cbook: emptyCardBook() };
    const t0 = Date.now();
    await new CardBookSrv(host, () => 0.5).handle(pp, { t: "cbook_dust", card: a.id, n: 1 }, t0);
    ok(!ran.some((x) => /DELETE FROM card_book_log/.test(x.sql)) && pp.inv.get(a.id) === 4, "ส่วนใหญ่ไม่ลบ log");
    await new CardBookSrv(host, () => 0).handle(pp, { t: "cbook_dust", card: a.id, n: 1 }, t0);
    const del = ran.find((x) => /DELETE FROM card_book_log WHERE at < \?/.test(x.sql));
    ok(!!del && Math.abs(Number(del.args[0]) - (t0 - CBOOK_LOG_KEEP_MS)) < 5000 && CBOOK_LOG_KEEP_MS === 90 * 86_400_000, "ถึงโอกาส: ลบ log เก่ากว่า 90 วัน", del); }
  // ระหว่างรอ DB: ตั้ง shopBusy = "cbook" (ล็อกรวมกับคลัง/ตลาด/จดหมาย/เทรด) · จบแล้วปลด
  { let seenBusy: unknown = null; const ob = db.batch; db.batch = async (x: any[]) => { seenBusy = p.shopBusy; return ob(x); };
    p.inv.set(a.id, 10); await send({ t: "cbook_dust", card: a.id, n: 1 }); db.batch = ob;
    ok(seenBusy === "cbook" && !p.shopBusy && p.inv.get(a.id) === 9, "ระหว่างบันทึก shopBusy = cbook · จบแล้วปลด", seenBusy);
    p.shopBusy = "mkt:x"; log.length = 0; await send({ t: "cbook_dust", card: a.id, n: 1 }); p.shopBusy = null;
    ok(last("cbook_error")?.code === "BUSY" && p.inv.get(a.id) === 9 && !last("inv"), "ตลาด/คลังกำลังบันทึก = สมุดตอบ BUSY (ไม่ส่งกระเป๋าใหม่)");
    p.inv.set(a.id, 3); }
  const d0 = p.cbook.d;
  await send({ t: "cbook_dust", card: a.id, n: 1 });
  ok(p.cbook.d === d0 + DUST_PER_CARD.n && p.inv.get(a.id) === 2, "ย่อย 1 ใบ +ผง");
  p.inv.set(b.id, 30);
  await send({ t: "cbook_dust_extra", page: 0 });
  ok(last("cbook_error")?.code === "BAD_REQUEST", "ส่งเลขลำดับหน้า (แบบเก่า) = BAD_REQUEST · ต้องส่งรหัสหน้า");
  await send({ t: "cbook_dust_extra", page: BOOK_PAGES[0].key });
  ok(p.inv.get(b.id) === 19 && p.inv.get(a.id) === 2 && p.cbook.d === d0 + 5 + 11 * 5, "ย่อยเกิน: เหลือพอถึง ★5 (คิดใหม่ที่ server)", [p.inv.get(b.id), p.inv.get(a.id), p.cbook.d]);
  await send({ t: "cbook_embed_all", page: BOOK_PAGES[0].key });
  ok(p.cbook.s[b.id] === 5 && p.inv.get(b.id) === 0 && p.cbook.s[a.id] === 2, "ฝังทั้งหมด: ไล่ดาว (คิดที่ server)", p.cbook.s);
  const dd = p.cbook.d;
  await send({ t: "cbook_buy", key: c.id });
  const cb = boundCardId(c.id);
  ok(p.cbook.d === dd - DUST_BUY_CARD.n && p.inv.get(cb) === 1 && !p.inv.get(c.id) && p.quests.cardSeen?.includes(c.id) && !p.quests.cardSeen?.includes(cb), "แลกการ์ดด้วยผง: ได้ใบผูกตัวละคร + บันทึกว่าเคยได้ (รหัสปกติ)", [p.inv.get(cb), p.quests.cardSeen]);
  ok(batches.at(-1)!.some((x) => /INSERT INTO inventory/.test(x.sql) && x.args[1] === cb && x.args[2] === 1), "บันทึกใบผูกลงกระเป๋าใน batch เดียว");
  { const bs = room.bookState(p); ok(bs.cards[c.id] === 1 && bs.bound?.[c.id] === 1 && !(cb in bs.cards), "book_state: นับใบผูกรวมในรหัสปกติ + แยก bound", bs.cards); }
  // ฝัง: ใช้ใบผูกก่อน แล้วค่อยใบปกติ (★1 1 ใบ → ★2 2 ใบ)
  p.inv.set(c.id, 2);
  await send({ t: "cbook_embed", card: c.id });
  ok(p.cbook.s[c.id] === 1 && p.inv.get(cb) === 0 && p.inv.get(c.id) === 2, "ฝัง: หักใบผูกก่อน", [p.inv.get(cb), p.inv.get(c.id)]);
  p.inv.set(cb, 1);
  await send({ t: "cbook_embed", card: c.id });
  ok(p.cbook.s[c.id] === 2 && p.inv.get(cb) === 0 && p.inv.get(c.id) === 1, "ฝัง 2 ใบ: ใบผูก 1 + ใบปกติ 1", [p.inv.get(cb), p.inv.get(c.id)]);
  // ย่อยใบผูกได้ (ผงเท่าใบปกติ)
  p.inv.set(cb, 2); const dB = p.cbook.d;
  await send({ t: "cbook_dust", card: c.id, n: 2 });
  ok(p.cbook.d === dB + 2 * DUST_PER_CARD.n && p.inv.get(cb) === 0 && p.inv.get(c.id) === 1, "ย่อย: ใบผูกก่อน ผงเท่าใบปกติ", [p.cbook.d - dB, p.inv.get(cb), p.inv.get(c.id)]);
  // ส่งรหัสผูกมาตรง ๆ = ไม่ใช่การ์ดในสมุด
  await send({ t: "cbook_embed", card: cb });
  ok(last("cbook_error")?.code === "BAD_REQUEST", "cbook_embed ด้วยรหัสผูก = BAD_REQUEST (สถานะสมุดเก็บรหัสปกติเท่านั้น)");
  p.cbook.d = 1000;
  await send({ t: "cbook_buy", key: DUST_SHOP[0].item });
  ok(p.inv.get(DUST_SHOP[0].item) === 1 && p.cbook.d === 1000 - DUST_SHOP[0].cost, "แลกยันต์ด้วยผง");
  await send({ t: "cbook_buy", key: "card_wb_x" });
  ok(last("cbook_error")?.code === "BAD_REQUEST", "แลกของที่ไม่มี = ปฏิเสธ");
  // การ์ดดันเจี้ยนใส่อาวุธได้ (2026-11-06 มีค่าสถานะแล้ว)
  p.items.push({ id: "w1", item: "wpn_muay_wrap_t1", enhance: 0, slot: "weapon", roll: { q: 3, m: 1, x: [] } }); p.money = 1e7; p.inv.set("card_dg_tiger", 1);
  room.env.DB = db; const { probeCards } = await import("../server/src/gearStore"); await probeCards(db as never);
  p.items.push({ id: "w0", item: "wpn_muay_wrap_t1", enhance: 0, slot: null, roll: { q: 3, m: 1, x: [] } });
  await room.cardInsert(p, "r1", "card_dg_tiger", "w0");
  ok(last("card_result")?.card === "card_dg_tiger" && p.inv.get("card_dg_tiger") === 0 && JSON.stringify(p.items.find((x: any) => x.id === "w0").cards) === JSON.stringify(["card_dg_tiger"]), "ใส่การ์ดดันเจี้ยนในอาวุธได้ (มีค่าสถานะแล้ว)", last("card_error"));
  // ใบผูกใส่อุปกรณ์ที่ช่างตีบวกได้ (ใช้ใบผูกก่อน) · ถอดแล้วกลับเป็นใบผูก · เอฟเฟกต์เท่าใบปกติ
  { const wc = CARDS.find((x) => x.slot === "weapon" && !x.bookOnly && x.tier === "n")!, wb = boundCardId(wc.id);
    p.inv.set(wb, 1); p.inv.set(wc.id, 1); const m0 = p.money;
    await room.cardInsert(p, "r2", wc.id, "w1");
    const w1 = p.items.find((x: any) => x.id === "w1");
    ok(JSON.stringify(w1.cards) === JSON.stringify([wb]) && p.inv.get(wb) === 0 && p.inv.get(wc.id) === 1 && p.money === m0 - wc.stars * 20000 && last("card_result")?.card === wb, "ใส่การ์ด: ใช้ใบผูกก่อน (ช่องเก็บรหัสผูก)", [w1.cards, p.inv.get(wb), p.inv.get(wc.id)]);
    ok(JSON.stringify(room.cardModsFor(p)) === JSON.stringify(cardModsOf([wc.id])), "ใบผูกในอาวุธที่สวม = เอฟเฟกต์เท่าใบปกติ");
    ok(room.bookState(p).seen.includes(wc.id) && !room.bookState(p).seen.includes(wb), "ช่องที่มีใบผูก: บันทึกเคยได้เป็นรหัสปกติ");
    p.inv.set("yan_uncard", 1);
    await room.cardRemove(p, "r3", "w1");
    ok(!w1.cards && p.inv.get(wb) === 1 && p.inv.get(wc.id) === 1, "ถอด: คืนเป็นใบผูก (ไม่กลายเป็นใบปกติ)", [w1.cards, p.inv.get(wb)]);
    p.inv.set(wb, 1); await room.cardInsert(p, "r4", wb, "w1");
    ok(JSON.stringify(w1.cards) === JSON.stringify([wb]) && p.inv.get(wb) === 0, "ส่งรหัสผูกมาตรง ๆ ก็ใส่ได้", w1.cards);
    room.releaseCards(p, w1);
    ok(p.inv.get(wb) === 1 && !w1.cards, "อุปกรณ์ออกจากตัว (ขาย/ตลาด/คลัง): ใบผูกกลับกระเป๋าเป็นใบผูก");
    // คลังเก็บของ: ใบผูกฝากไม่ได้
    const stoLog: any[] = []; const sErr = room.stoErr; room.stoErr = (_p: unknown, _r: unknown, code: string) => stoLog.push(code);
    await room.storagePut(p, { t: "storage_put", item: wb, qty: 1 }, "s1", Date.now(), db, "u1", "account", { extra: 0, v2: true });
    room.stoErr = sErr;
    ok(stoLog[0] === "NOT_ALLOWED" && p.inv.get(wb) === 1, "ฝากคลังใบผูกไม่ได้", stoLog);
  }
  // โบนัส EXP/ดรอป/เบี้ย
  p.cbookMods = { ...p.cbookMods, expPct: 3, dropPct: 2 };
  ok(Math.abs(room.dropMult(p, Date.now()) / (p.cbookMods.dropPct = 0, room.dropMult(p, Date.now())) - 1.02) < 1e-9, "โบนัสหน้า ดรอป +2% คูณเข้า dropMult");
})();

// ---------- สเกลค่าพลังเทียบตัวละครจริง (ข้อเสนอสมดุล) ----------
if (process.env.SCALE) {
  console.log("\nสเกล: สมุดเต็มทุกหน้าที่เลเวลนี้เข้าถึงได้ (★5) เทียบ HP/ATK ตัวละครนักมวย (สเตตัสตามคำแนะนำ + อุปกรณ์ดีสุดที่ใส่ได้ ไม่ตีบวก)");
  const cls = "muay" as const;
  const best = (lv: number): Equipped => {
    const eq: Equipped = {};
    for (const s of SLOTS) {
      let pick: string | undefined, top = -1;
      for (const [id, d] of Object.entries(EQUIP)) { if ((d.level ?? 0) > lv || (d.cls && d.cls !== "all" && d.cls !== cls) || !slotsFor(id).includes(s.key)) continue; if ((d.level ?? 0) > top) { top = d.level ?? 0; pick = id; } }
      if (pick && !Object.values(eq).includes(pick)) (eq as Record<string, string>)[s.key] = pick;
    }
    return eq;
  };
  const build = (lv: number) => { const s = newStats(); const pts = statPointsTotal(lv); (STAT_GUIDE[cls].order as StatKey[]).slice(0, 3).forEach((k, i) => { let n = Math.floor(pts * [0.6, 0.25, 0.15][i]); while (s[k] < STAT_MAX && n > 0) { s[k]++; n--; } }); return s; };
  for (const lv of [30, 100, 150, 200, 250]) {
    const g = gearOf(best(lv), {}), d = derive(lv, build(lv), g);
    const sb: CardBookState = emptyCardBook();
    for (const pg of BOOK_PAGES) if (pg.cards.some((c) => c.lv !== null && c.lv <= lv)) for (const c of pg.cards) if (c.lv !== null && c.lv <= lv + 15) sb.s[c.id] = 5;
    const tt = bookTotals(sb);
    console.log(`  Lv${lv}: ตัวละคร HP ${d.maxHp.toLocaleString()} ATK ${d.atk.toLocaleString()} · สมุด HP +${tt.hp.toLocaleString()} (${Math.round((tt.hp / d.maxHp) * 100)}%) ATK +${tt.atk.toLocaleString()} (${Math.round((tt.atk / d.atk) * 100)}%)`);
    // ข้อเสนอ: HP (0.5 + mapIndex×0.5)×ดาว · ATK (0.1 + mapIndex×0.08)×ดาว (บอสแมพ ×2.5 เท่าเดิม)
    let hpP = 0, atkP = 0;
    for (const [id, star] of Object.entries(sb.s)) { const c = CARD_BY_ID.get(id)!, mi = BOOK_PAGES.findIndex((x) => x.cards.includes(c)), mul = c.tier === "b" ? 2.5 : c.tier === "n" ? 1 : 0; hpP += Math.round((0.5 + mi * 0.5) * star * mul); atkP += Math.round((0.1 + mi * 0.08) * star * mul); }
    console.log(`         ข้อเสนอ: HP +${hpP.toLocaleString()} (${Math.round((hpP / d.maxHp) * 100)}%) ATK +${atkP.toLocaleString()} (${Math.round((atkP / d.atk) * 100)}%)`);
  }
}

console.log(`\ncard book: ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
if (fail) process.exit(1);
CARDS.length;
