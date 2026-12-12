// เทสต์กาชาการ์ด (แพ็ก card_gacha 2026-11-12 · shared/cardGachaConfig.ts + shared/cardGacha.ts + server/src/cardGachaServer.ts)
// รัน: node --no-warnings tools/run_ts.mjs tools/test_card_gacha.ts
import { CARDS, CARD_BY_ID, CARD_BY_MOB, boundCardId } from "../shared/cardConfig";
import { ITEMS } from "../shared/items";
import {
  GACHA_CARDS, GC_BANNER, GC_DEVA_LIMIT, GC_EMBED_SCALE, GC_UNEQUIP_BIA, emptyGcFx, gcApplyFx, gcCard, gcCardsOf, gcEmbedStat, gcFxOf, gcItemId, isGachaCard,
} from "../shared/cardGachaConfig";
import { emptyGc, gcCardRates, gcFeaturedOf, gcWire, planGcFeature, gcLeftToday, gcJson, parseGc, planGcEquip, planGcPull, planGcUnequip, rollRank, type GcState } from "../shared/cardGacha";
import { BOOK_PAGES, bookMods, bookTotals, cardBookStat, emptyCardBook, needForNext, pageTitle, confirmDust } from "../shared/cardBook";
import { DUST_BUY_CARD, DUST_PER_CARD } from "../shared/cardBookConfig";
import { CardGachaSrv, type GcHost, type GcPlayer } from "../server/src/cardGachaServer";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, i?: unknown) => { if (c) pass++; else { fail++; console.log("  ✗", n, i === undefined ? "" : JSON.stringify(i)); } };
const group = (n: string) => console.log("•", n);
const seq = (xs: number[]) => { let i = 0; return () => xs[i++ % xs.length]; };
const mul32 = (a: number) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const DAY = 20_000;

group("ข้อมูลการ์ด");
ok(GACHA_CARDS.length === 20 && ["c", "r", "e", "l", "d"].every((r) => gcCardsOf(r as "c").length === 4), "20 ใบ ระดับละ 4");
ok(GACHA_CARDS.every((c) => CARD_BY_ID.get(c.id) === c && ITEMS[c.id]?.card && ITEMS[c.id].icon === `card-${c.slug}` && ITEMS[boundCardId(c.id)]?.charBound), "อยู่ใน CARDS + ไอเทม + ใบผูกตัวละคร");
ok(GACHA_CARDS.every((c) => c.fx.every((l) => gcApplyFx(emptyGcFx(), l))), "เอฟเฟกต์ใส่อุปกรณ์ทุกบรรทัดแปลงเป็นค่าในเกมได้", GACHA_CARDS.flatMap((c) => c.fx.filter((l) => !gcApplyFx(emptyGcFx(), l))));
ok(![...CARD_BY_MOB.values()].some((c) => isGachaCard(c.id)) && CARDS.length === 167, "ไม่ดรอปจากมอน")   // +1 การ์ดหน้า Pass (ปลาอานนท์ Siam Pass ฤดู 2)   // 166 = การ์ดมอน 141 (รวมสมุดสวรรค์ 48 ใบ 2026-12-03) + ดันเจี้ยน 5 (แพ็ก card_book_1203) + กาชา 20;
ok(gcCard(gcItemId("indra"))?.name === "พระอินทร์" && gcCard(boundCardId(gcItemId("indra")))?.name === "พระอินทร์" && !gcCard("card_xxx"), "gcCard รับใบผูก");
{ const f = gcFxOf({ weapon: gcItemId("indra"), acc: gcItemId("thorani") });
  ok(f.atkPct === 18 && f.matkPct === 18 && f.critPct === 8 && f.bossPct === 15 && f.skillPct === 10 && f.healGiven === 30 && f.spPct === 15 && f.regenPct === 8, "พระอินทร์ + แม่พระธรณี", f); }
{ const f = gcFxOf({ armor: gcItemId("narai"), cloak: gcItemId("tani"), shoes: gcItemId("sithanon"), helm: gcItemId("brahma") });
  ok(f.defPct === 18 && f.hpPct === 15 && f.reduce === 8 && f.elemRes.fire === 10 && f.elemRes.dark === 20 && f.fleePct === 9 && f.critDmg === 10 && f.critPct === 14 && f.cdr === 10 && f.spCost === 10 && f.matkPct === 25, "นารายณ์ ตานี ศรีธนญชัย พรหม", f); }
{ const f = gcFxOf({ acc: gcItemId("nangkwak"), helm: gcItemId("phosop") });
  ok(f.moneyPct === 8 && f.dropPct === 3 && f.expPct === 8 && f.regenPct === 3, "นางกวัก แม่โพสพ: เบี้ย ดรอป EXP ฟื้น HP", f); }

group("ตู้ / อัตรา");
for (const b of ["coin", "gold"] as const) {
  const r = GC_BANNER[b].rates, sum = Math.round((r.c + r.r + r.e + r.l + r.d) * 1000) / 1000;
  ok(sum === 100, `${b} อัตรารวม 100%`, sum);
  const rows = gcCardRates(b), d = rows.find((x) => x.rank === "d")!;
  ok(rows.length === 5 && rows[0].rank === "d" && Math.abs(d.cards.reduce((a, c) => a + c.rate, 0) - r.d) < 1e-9 && d.cards.find((c) => c.featured)!.rate === r.d / 2, `${b} ตารางอัตราต่อใบ (เทพ: เด่นครึ่งหนึ่ง)`);
}
ok(GC_BANNER.coin.cost1 === 1_000_000 && GC_BANNER.coin.cost10 === 10_000_000 && GC_BANNER.coin.dailyCap === 50 && GC_BANNER.gold.cost1 === 100 && GC_BANNER.gold.cost10 === 900 && GC_BANNER.gold.dailyCap === null, "ราคา/โควต้าตามแพ็ก");
ok(GC_BANNER.coin.featured === gcItemId("indra") && GC_BANNER.gold.featured === gcItemId("indra"), "การ์ดเด่น พระอินทร์");
{ const rng = mul32(7), cnt = { c: 0, r: 0, e: 0, l: 0, d: 0 }, N = 200_000;
  for (let i = 0; i < N; i++) cnt[rollRank("gold", rng)]++;
  ok(Math.abs(cnt.c / N * 100 - 63.8) < 0.6 && Math.abs(cnt.r / N * 100 - 30) < 0.6 && Math.abs(cnt.e / N * 100 - 5) < 0.2 && Math.abs(cnt.l / N * 100 - 1) < 0.1 && Math.abs(cnt.d / N * 100 - 0.2) < 0.05, "สุ่มระดับตามอัตรา (ตู้ทอง 200,000 ครั้ง)", cnt); }

group("การันตี");
{ // ใบที่ 10 ยกระดับ
  const allLow = () => 0.99;   // rollRank: x = 99 → ธรรมดา
  const p1 = planGcPull(emptyGc(), "coin", 10, allLow, 1, DAY);
  ok(p1.results.slice(0, 9).every((r) => r.rank === "c") && p1.results[9].rank === "r" && p1.results[9].pity === "ten", "ตู้เบี้ย 10 ครั้ง: ใบที่ 10 = หายาก");
  const p2 = planGcPull(emptyGc(), "gold", 10, allLow, 1, DAY);
  ok(p2.results[9].rank === "e", "ตู้ทอง 10 ครั้ง: ใบที่ 10 = ล้ำค่า");
  const p3 = planGcPull(emptyGc(), "coin", 1, allLow, 1, DAY);
  ok(p3.results[0].rank === "c", "สุ่ม 1 ครั้งไม่มีการันตี 10");
}
{ // ตำนานขึ้นไปครบ 200 / 100
  let s: GcState = emptyGc(); s.b.coin.l = 199; s.b.coin.d = 199;
  const p = planGcPull(s, "coin", 1, seq([0.99, 0.99]), 1, DAY);
  ok(p.results[0].rank === "l" && p.results[0].pity === "legend" && p.after.l === 0 && p.after.d === 200, "ครั้งที่ 200 ได้ตำนาน · รีเซ็ตตัวนับตำนาน", p.after);
  s = emptyGc(); s.b.gold.l = 99; s.b.gold.d = 99;
  const q = planGcPull(s, "gold", 1, seq([0.99, 0.01, 0.1]), 1, DAY);   // 0.01 × (1 + 0.2) = 0.012 < 0.2 → เทพ
  ok(q.results[0].rank === "d" && q.after.l === 0 && q.after.d === 0, "การันตีตำนานสุ่มได้เทพ = รีเซ็ตทั้งสอง");
  s = emptyGc(); s.b.coin.l = 198;
  ok(planGcPull(s, "coin", 1, seq([0.99]), 1, DAY).results[0].rank === "c", "ยังไม่ครบไม่ยก");
}
{ // เทพครบ 800 / 400
  const s = emptyGc(); s.b.gold.d = 399; s.b.gold.l = 50;
  const p = planGcPull(s, "gold", 1, seq([0.99, 0.1]), 1, DAY);
  ok(p.results[0].rank === "d" && p.results[0].pity === "deva" && p.after.d === 0 && p.after.l === 0, "ตู้ทองครั้งที่ 400 ได้เทพ");
  const c = emptyGc(); c.b.coin.d = 799;
  ok(planGcPull(c, "coin", 1, seq([0.99, 0.1]), 1, DAY).results[0].rank === "d", "ตู้เบี้ยครั้งที่ 800 ได้เทพ");
}
{ // การ์ดเด่น 50/50
  const s = emptyGc(); s.b.gold.d = 399;
  const lose = planGcPull(s, "gold", 1, seq([0.99, 0.9, 0.0]), 1, DAY);   // 0.9 ≥ 0.5 = พลาด → ใบอื่น
  ok(lose.results[0].card !== GC_BANNER.gold.featured && lose.after.f === 1, "พลาดเด่น: ได้ใบอื่น ตั้งการันตีเด่น", lose.results);
  const s2 = lose.state; s2.b.gold.d = 399;
  const win = planGcPull(s2, "gold", 1, seq([0.99, 0.9]), 1, DAY);
  ok(win.results[0].card === GC_BANNER.gold.featured && win.after.f === 0, "เทพใบถัดไป = การ์ดเด่นแน่นอน");
  const s3 = emptyGc(); s3.b.coin.d = 799;
  const w2 = planGcPull(s3, "coin", 1, seq([0.99, 0.2]), 1, DAY);
  ok(w2.results[0].card === GC_BANNER.coin.featured && w2.after.f === 0, "ออก 50% ได้เด่น");
  ok(s3.b.coin.d === 799, "ไม่แก้สถานะเดิม (คืนสำเนา)");
}
{ // ตัวนับแยกตู้ + ประวัติ + โควต้า
  const p = planGcPull(emptyGc(), "coin", 10, mul32(3), 123, DAY);
  ok(p.state.b.gold.n === 0 && p.state.b.coin.n === 10 && p.state.h.coin.length === 10 && p.state.h.gold.length === 0 && p.state.dn === 10 && p.state.day === DAY, "ตัวนับ/ประวัติแยกตู้ · โควต้าเฉพาะตู้เบี้ย");
  const g = planGcPull(p.state, "gold", 10, mul32(4), 124, DAY);
  ok(g.state.dn === 10, "ตู้ทองไม่นับโควต้า");
  ok(gcLeftToday(p.state, "coin", DAY) === 40 && gcLeftToday(p.state, "coin", DAY + 1) === 50 && gcLeftToday(p.state, "gold", DAY) === Infinity, "โควต้าเหลือ / วันใหม่รีเซ็ต");
  let s = emptyGc(); for (let i = 0; i < 6; i++) s = planGcPull(s, "gold", 10, mul32(i + 9), i, DAY).state;
  ok(s.h.gold.length === 50, "ประวัติเก็บ 50 รายการล่าสุด");
  ok(gcJson(parseGc(gcJson(s))) === gcJson(s) && gcJson(parseGc("{bad")) === gcJson(emptyGc()), "JSON round-trip / ค่าเสีย = ว่าง");
}
{ // ยืนยันว่าอัตราเฉลี่ยรวมการันตีใกล้ข้อมูลแพ็ก (~0.7% / ~0.2% ตู้เบี้ย)
  const rng = mul32(42); let s = emptyGc(), l = 0, d = 0; const N = 200_000;
  for (let i = 0; i < N / 10; i++) { const p = planGcPull(s, "coin", 10, rng, i, i); s = p.state; for (const r of p.results) { if (r.rank === "l") l++; if (r.rank === "d") d++; } }
  ok(Math.abs(l / N * 100 - 0.7) < 0.15 && Math.abs(d / N * 100 - 0.2) < 0.05, "ตู้เบี้ยรวมการันตี ตำนาน ~0.7% เทพ ~0.2%", { l: l / N * 100, d: d / N * 100 });
}

group("ใส่ / ถอดการ์ด");
{ const s = emptyGc(), indra = gcItemId("indra"), narai = gcItemId("narai"), kum = gcItemId("kumarn");
  const e1 = planGcEquip(s, indra, 1, 0, false);
  ok(typeof e1 === "object" && e1.slot === "weapon" && e1.cost === 0 && e1.old === null, "ใส่ช่องว่าง ฟรี · ช่องตามชนิดการ์ด", e1);
  ok(planGcEquip(s, indra, 0, 0, false) === "NO_CARD" && planGcEquip(s, indra, 1, 0, true) === "BAG_LOCKED" && planGcEquip(s, "card_xx", 1, 0, false) === "BAD_REQUEST", "ไม่มีการ์ด / ล็อก / รหัสผิด");
  s.eq.weapon = indra;
  ok(GC_DEVA_LIMIT === 2 && typeof planGcEquip(s, narai, 1, 9e9, false) === "object", "การ์ดเทพใบที่ 2 ใส่ได้ (เพดาน 2 ใบ · 2026-11-23)");
  ok(planGcEquip({ ...s, eq: { ...s.eq, armor: narai } }, gcItemId("brahma"), 1, 9e9, false) === "DEVA_LIMIT", "การ์ดเทพใบที่ 3 ใส่ไม่ได้");
  const rep = planGcEquip(s, kum, 1, GC_UNEQUIP_BIA, false);
  ok(typeof rep === "object" && rep.old === indra && rep.cost === GC_UNEQUIP_BIA, "ใส่ทับ = ใบเดิมคืน เสีย 100K");
  ok(planGcEquip(s, kum, 1, GC_UNEQUIP_BIA - 1, false) === "NO_MONEY", "ใส่ทับเบี้ยไม่พอ");
  ok(planGcEquip(s, indra, 1, 9e9, false) === "BAD_REQUEST", "ใบเดิมซ้ำ");
  const s2 = emptyGc(); s2.eq.armor = narai;
  ok(typeof planGcEquip(s2, gcItemId("narai"), 1, 9e9, false) === "string", "ใบเดิมซ้ำ (เทพ)");
  s2.eq.armor = boundCardId(narai); s2.eq.weapon = boundCardId(indra);
  ok(planGcEquip(s2, gcItemId("brahma"), 1, 0, false) === "DEVA_LIMIT", "นับเทพที่เป็นใบผูกด้วย");
  const u = planGcUnequip(s, "weapon", GC_UNEQUIP_BIA);
  ok(typeof u === "object" && u.old === indra && !u.eq.weapon && u.cost === GC_UNEQUIP_BIA, "ถอด = คืนการ์ด เสีย 100K");
  ok(planGcUnequip(s, "armor", 9e9) === "EMPTY_SLOT" && planGcUnequip(s, "weapon", 1) === "NO_MONEY" && planGcUnequip(s, "head_top", 9e9) === "BAD_REQUEST", "ถอดช่องว่าง / เบี้ยไม่พอ / ช่องผิด");
}

group("ฝังสมุด / ผง");
{ const indra = gcCard(gcItemId("indra"))!, nk = gcCard(gcItemId("nangkwak"))!;
  ok(GC_EMBED_SCALE === 0.25 && JSON.stringify(gcEmbedStat("d", 5)) === JSON.stringify({ atkPct: 3.75, critPct: 1.75, hpPct: 2.5, bossPct: 2.5 }), "เทพ ★5 = ค่าแพ็ก × 0.25", gcEmbedStat("d", 5));
  ok(JSON.stringify(cardBookStat(nk, 1)) === JSON.stringify({ hp: 0, atk: 0, atkPct: 0.2, critPct: 0, bossPct: 0, hpPct: 0.15, stat: 0, matkPct: 0, defPct: 0, reflect: 0, reduce: 0, cdr: 0 }), "ธรรมดา ★1", cardBookStat(nk, 1));
  ok(needForNext(indra.tier, 0) === 1 && needForNext(indra.tier, 4) === 5 && needForNext(indra.tier, 5) === 0, "ใช้การ์ด 1/1/2/3/5");
  ok(DUST_PER_CARD.gd === 300 && DUST_BUY_CARD.gc === 40 && DUST_PER_CARD.gc === 5, "ผง ย่อย/แลก ตามแพ็ก");
  ok(confirmDust(indra) && !confirmDust(nk) && confirmDust(gcCard(gcItemId("aphai"))!), "ย่อยตำนาน/เทพต้องยืนยัน");
  const s = emptyCardBook(); for (const c of GACHA_CARDS) s.s[c.id] = 5;
  const t = bookTotals(s), m = bookMods(t);
  ok(Math.abs(t.atkPct - 41) < 0.01 && Math.abs(t.hpPct - 29) < 0.01 && Math.abs(t.critPct - 18) < 0.1 && Math.abs(t.bossPct - 15) < 0.01, "ฝังครบ 20 ใบ ★5: ATK +41% HP +29% คริ +18% บอส +15%", t);
  ok(m.hpPct >= 29 && m.atkPct >= 41, "เข้า BookMods (HP% แยกจาก HP บวกตรง)", m);
  const gp = BOOK_PAGES.filter((p) => p.key.startsWith("gacha_"));
  ok(gp.length === 5 && pageTitle(gp[4]) === "นักสะสมเทวา" && pageTitle(gp[0]) === "นักสะสมสามัญ" && t.titles.includes("นักสะสมเทวา"), "หน้ากาชา 5 หน้า + ฉายาครบ ★5", gp.map(pageTitle));
}

{ // เลือกการ์ดเด่นเอง (ผู้ใช้สั่ง 2026-12-07)
  const devas = gcCardsOf("d").map((c) => c.id), pick = devas.find((x) => x !== GC_BANNER.gold.featured)!;
  ok(gcFeaturedOf(emptyGc(), "gold") === GC_BANNER.gold.featured, "ไม่เลือก = การ์ดเด่นของรอบ");
  ok(planGcFeature(emptyGc(), "gold", "card_g_nope") === "BAD_REQUEST" && planGcFeature(emptyGc(), "x", pick) === "BAD_REQUEST" && planGcFeature(emptyGc(), "gold", gcCardsOf("l")[0].id) === "BAD_REQUEST", "เลือกได้เฉพาะการ์ดเทพ / ตู้ที่มีจริง");
  const s = planGcFeature(emptyGc(), "gold", pick) as GcState;
  ok(gcFeaturedOf(s, "gold") === pick && gcFeaturedOf(s, "coin") === GC_BANNER.coin.featured, "เลือกแยกตู้");
  s.b.gold.d = 399;
  const w = planGcPull(s, "gold", 1, seq([0.99, 0.2]), 1, DAY);
  ok(w.results[0].card === pick, "ออก 50% = ใบที่เลือก", w.results);
  const l = planGcPull(s, "gold", 1, seq([0.99, 0.9, 0.0]), 1, DAY);
  ok(l.results[0].card !== pick && l.after.f === 1, "พลาด = ใบอื่น ตั้งการันตี");
  const s2 = l.state; s2.b.gold.d = 399;
  ok(planGcPull(s2, "gold", 1, seq([0.99, 0.9]), 1, DAY).results[0].card === pick, "การันตีหลังพลาด = ใบที่เลือก");
  const rt = parseGc(gcJson(s));
  ok(rt.fx?.gold === pick && gcWire(rt, DAY).fx?.gold === pick && !parseGc(JSON.stringify({ fx: { gold: "zzz" } })).fx, "บันทึก/อ่านกลับ · ค่าเสียทิ้ง");
  const rr = gcCardRates("gold", pick).find((r) => r.rank === "d")!;
  ok(rr.cards.find((c) => c.featured)?.id === pick, "ตารางอัตราแสดงใบที่เลือกเป็นใบเด่น");
}
group("server: สุ่ม / ใส่ / ถอด");
await (async () => {
  type St = { sql: string; args: unknown[] };
  const batches: St[][] = [];
  let goldRow = 1000, failNext = false, zeroChanges = false;
  const mk = (sql: string): any => ({ sql, args: [] as unknown[], bind(...a: unknown[]) { this.args = a; return this; }, async first() { if (/SELECT card_gacha/.test(sql)) return { card_gacha: null }; if (/SELECT gold/.test(sql)) return { gold: goldRow }; return null; } });
  const db: any = { prepare: mk, batch: async (st: St[]) => { if (failNext) { failNext = false; throw new Error("boom"); } batches.push(st); const ch = zeroChanges ? 0 : 1; if (!zeroChanges) for (const x of st) if (/gold = gold - \?1/.test(x.sql)) goldRow -= Number(x.args[0]); return st.map(() => ({ meta: { changes: ch } })); } };
  const sent: any[] = [];
  const p: GcPlayer = { id: "p1", userId: "u1", name: "ทดสอบ", dead: false, money: 30_000_000, inv: new Map(), quests: { cardSeen: [] } };
  let changed = 0, goldMsg = 0;
  const host: GcHost = {
    db: () => db, send: (_p, m) => sent.push(m), here: () => true, otherBusy: () => false, owner: async () => "u1#1",
    give: (q, item, n) => { q.inv.set(item, (q.inv.get(item) ?? 0) + n); const s = (q.quests.cardSeen ??= []); if (!s.includes(item)) s.push(item); },
    money: (q, d) => { q.money += d; }, gold: async () => goldRow, dust: () => 0, changed: () => { changed++; }, goldChanged: () => { goldMsg++; },
  };
  const srv = new CardGachaSrv(host, mul32(5));
  const now = Date.UTC(2026, 10, 12, 5);
  await srv.welcome(p);
  ok(!!p.gc && Object.keys(p.gc.eq).length === 0, "โหลดสถานะ");
  await srv.pull(p, "coin", 10, "r1", now);
  const res = sent.at(-1);
  ok(res?.t === "gc_result" && res.results.length === 10 && p.money === 20_000_000 && [...p.inv.values()].reduce((a, b) => a + b, 0) === 10, "ตู้เบี้ย 10 ครั้ง: หัก 10M ได้การ์ด 10 ใบ", res);
  const bt = batches.at(-1)!;
  ok(/UPDATE characters SET money = \?, card_gacha = \?/.test(bt[0].sql) && bt[0].args[0] === 20_000_000 && bt.some((x) => /card_gacha_log/.test(x.sql)) && bt.filter((x) => /INSERT INTO inventory/.test(x.sql)).length >= 1, "batch เดียว: เบี้ย+สถานะ · log · กระเป๋า");
  ok(res.results.filter((r: any) => r.isNew).length === new Set(res.results.map((r: any) => r.card)).size, "ป้ายใหม่: ใบแรกของแต่ละการ์ดที่ไม่เคยได้");
  const nb = batches.length;
  await srv.pull(p, "coin", 10, "r1", now);
  ok(batches.length === nb && sent.at(-1) === res, "reqId ซ้ำ = ส่งผลเดิม ไม่หักซ้ำ");
  await srv.pull(p, "coin", 10, "r2", now);
  ok(p.money === 10_000_000 && p.gc!.dn === 20, "สุ่มต่อ (โควต้า 20/50)");
  p.gc!.dn = 45;
  await srv.pull(p, "coin", 10, "r3", now);
  ok(sent.at(-1)?.code === "DAILY_CAP" && p.money === 10_000_000, "เหลือโควต้า < 10 = สุ่ม 10 ไม่ได้");
  p.money = 999_999;
  await srv.pull(p, "coin", 1, "r4", now);
  ok(sent.at(-1)?.code === "NO_MONEY", "เบี้ยไม่พอ");
  { // เลือกการ์ดเด่น: บันทึก card_gacha แล้วส่ง gc_state
    const pick = gcCardsOf("d").map((c) => c.id).find((x) => x !== GC_BANNER.coin.featured)!, nb2 = batches.length;
    await srv.feature(p, "coin", pick, now);
    const bt2 = batches.at(-1)!;
    ok(batches.length === nb2 + 1 && /UPDATE characters SET card_gacha = \?/.test(bt2[0].sql) && JSON.parse(String(bt2[0].args[0])).fx?.coin === pick && p.gc!.fx?.coin === pick && sent.at(-1)?.t === "gc_state" && sent.at(-1)?.st.fx?.coin === pick, "server: เลือกการ์ดเด่น บันทึก + ส่งสถานะ", sent.at(-1));
    await srv.feature(p, "coin", "card_g_nope", now);
    ok(sent.at(-1)?.code === "BAD_REQUEST" && p.gc!.fx?.coin === pick, "server: การ์ดไม่ใช่เทพ = ปฏิเสธ");
    failNext = true; const keep = p.gc!.fx?.coin;
    await srv.feature(p, "coin", GC_BANNER.coin.featured, now);
    ok(sent.at(-1)?.code === "SAVE_FAILED" && p.gc!.fx?.coin === keep, "server: บันทึกไม่สำเร็จ = ไม่เปลี่ยน");
  }
  // ตู้ทอง
  const inv0 = [...p.inv.values()].reduce((a, b) => a + b, 0);
  await srv.pull(p, "gold", 10, "g1", now);
  const gb = batches.at(-1)!;
  ok(sent.at(-1)?.t === "gc_result" && goldRow === 100 && /gold = gold - \?1, card_gacha = \?3 WHERE user_id = \?2 AND gold >= \?1/.test(gb[0].sql) && gb.some((x) => /mall_log/.test(x.sql) && /changes\(\) > 0/.test(x.sql)) && goldMsg === 1, "ตู้ทอง 10 ครั้ง: หัก 900 ทอง (WHERE gold >= ราคา) + mall_log", sent.at(-1));
  ok([...p.inv.values()].reduce((a, b) => a + b, 0) === inv0 + 10 && gb.filter((x) => /INSERT INTO inventory/.test(x.sql)).every((x) => /EXISTS \(SELECT 1 FROM mall_log WHERE req = \?\)/.test(x.sql)), "การ์ดเข้ากระเป๋าเฉพาะเมื่อหักทองสำเร็จ");
  zeroChanges = true; const before = gcJson(p.gc!), invB = [...p.inv.values()].reduce((a, b) => a + b, 0);
  await srv.pull(p, "gold", 1, "g2", now); zeroChanges = false;
  ok(sent.at(-1)?.code === "NO_GOLD" && gcJson(p.gc!) === before && [...p.inv.values()].reduce((a, b) => a + b, 0) === invB, "ทองไม่พอที่ฐาน = ไม่เปลี่ยนอะไร");
  failNext = true; p.money = 5_000_000; p.gc!.dn = 0;
  await srv.pull(p, "coin", 1, "f1", now);
  ok(sent.at(-1)?.code === "SAVE_FAILED" && p.money === 5_000_000 && !p.shopBusy, "บันทึกล้ม = ไม่หักเบี้ย ปลดล็อก");
  // ใส่ / ถอด
  const indra = gcItemId("indra"), narai = gcItemId("narai");
  p.inv.set(indra, 2); p.inv.set(boundCardId(indra), 1); p.inv.set(narai, 1); p.money = 1_000_000;
  await srv.equip(p, indra, now);
  ok(p.gc!.eq.weapon === boundCardId(indra) && p.inv.get(boundCardId(indra)) === 0 && p.inv.get(indra) === 2 && p.money === 1_000_000 && sent.at(-1)?.t === "gc_done", "ใส่: หักใบผูกก่อน · ช่องว่างฟรี", p.gc!.eq);
  await srv.equip(p, narai, now);
  ok(sent.at(-1)?.t === "gc_done" && p.gc!.eq.armor === narai && p.inv.get(narai) === 0, "เทพใบที่ 2 ใส่ได้");
  p.inv.set(gcItemId("brahma"), 1); await srv.equip(p, gcItemId("brahma"), now);
  ok(sent.at(-1)?.code === "DEVA_LIMIT" && p.inv.get(gcItemId("brahma")) === 1, "เทพใบที่ 3 ไม่ได้");
  await srv.unequip(p, "weapon", now);
  ok(!p.gc!.eq.weapon && p.inv.get(boundCardId(indra)) === 1 && p.money === 1_000_000 - GC_UNEQUIP_BIA, "ถอด: คืนใบผูกเดิม เสีย 100K");
  p.inv.set(gcItemId("kumarn"), 0); p.inv.set(boundCardId(gcItemId("kumarn")), 0);
  await srv.equip(p, gcItemId("kumarn"), now);
  ok(sent.at(-1)?.code === "NO_CARD", "ไม่มีการ์ดในกระเป๋า");
  p.quests.locks = [indra];
  await srv.equip(p, indra, now);
  ok(p.gc!.eq.weapon === boundCardId(indra), "ล็อกใบปกติ: ใช้ใบผูก (ไม่ล็อก) ได้");
  p.gc = null;
  await srv.pull(p, "coin", 1, "x1", now);
  ok(sent.at(-1)?.code === "DISABLED", "ไม่มีคอลัมน์ = ปิด");
  ok(changed > 0, "แจ้ง MapRoom คิดค่าใหม่");
})();

console.log(`card gacha: ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
if (fail) process.exit(1);
