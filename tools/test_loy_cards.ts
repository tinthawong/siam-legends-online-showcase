// เทสต์การ์ดลอยกระทง 20 ใบ (shared/loyCards.ts → shared/cardGachaConfig.ts LOY_GC_CARDS): ใส่ช่องการ์ดกาชาได้ · ไม่หลุดไปทางอื่น
// รัน: node tools/run_test_puroi.mjs tools/test_loy_cards.ts
import { existsSync } from "node:fs";
import { CARDS, CARD_BY_ID, CARD_BY_MOB, CARD_DROP, boundCardId, cardDefOf } from "../shared/cardConfig";
import { ITEMS } from "../shared/items";
import { GACHA_CARDS, GC_BANNER, GC_RANKS, LOY_GC_CARDS, emptyGcFx, gcApplyFx, gcCard, gcCardsOf, gcFxOf, gcItemId, isGachaCard, isLoyGcCard } from "../shared/cardGachaConfig";
import { emptyGc, planGcEquip, planGcPull } from "../shared/cardGacha";
import { BOOK_PAGES, bookTotals, dustOffers, emptyCardBook, parseCardBook, planBuy, planDust, planEmbed, pageOfCard } from "../shared/cardBook";
import { LOY_CARDS, loyCardArt, loyCardBaseItem, loyCardItem } from "../shared/loyCards";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, i?: unknown) => { if (c) pass++; else { fail++; console.log("  ✗", n, i === undefined ? "" : JSON.stringify(i)); } };
const mul32 = (a: number) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const TIER = ["", "gc", "gr", "ge", "gl", "gd"];

ok(LOY_GC_CARDS.length === 20 && LOY_CARDS.every((c) => { const d = gcCard(loyCardBaseItem(c.id)); return !!d && d.tier === TIER[c.t] && d.stars === c.t && d.name === c.name; }), "20 ใบ ระดับ 1..5 = gc..gd");
ok(LOY_GC_CARDS.every((c) => c.fx.length > 0 && c.fx.every((l) => gcApplyFx(emptyGcFx(), l))), "เอฟเฟกต์ทุกบรรทัดแปลงเป็นค่าในเกมได้", LOY_GC_CARDS.flatMap((c) => c.fx.filter((l) => !gcApplyFx(emptyGcFx(), l))));
ok(LOY_CARDS.every((c) => { const b = loyCardItem(c.id); return isGachaCard(b) && isLoyGcCard(b) && cardDefOf(b)?.id === loyCardBaseItem(c.id) && ITEMS[b]?.charBound && ITEMS[b]?.card && ITEMS[loyCardBaseItem(c.id)]?.card; }), "ใบผูก/ใบปกติ: ไอเทมการ์ด + gcCard + cardDefOf");
ok(LOY_GC_CARDS.every((c) => CARD_BY_ID.get(c.id) === c && ITEMS[c.id].icon === `card-${c.slug}`), "CARD_BY_ID + ไอคอน card-<slug>");
const pub = (p: string) => existsSync(`client/public${p}`);
ok(LOY_GC_CARDS.every((c) => pub(`/sprites/items/card-${c.slug}-16.png`) && pub(`/sprites/items/card-${c.slug}-32.png`) && pub(`/sprites/items/card-${c.slug}-64.png`) && pub(`/sprites/cards/${c.slug}.webp`) && pub(`/sprites/cards/full/${c.slug}.webp`)), "ไฟล์ภาพไอคอน/การ์ด/ภาพเต็มครบ");
ok(LOY_CARDS.every((c) => pub(loyCardArt(c.id))), "ภาพหน้ากิจกรรม /ui/loy/cards/<id>.webp ครบ");

// ไม่หลุด
ok(GACHA_CARDS.length === 20 && !GACHA_CARDS.some((c) => isLoyGcCard(c.id)) && GC_RANKS.every((r) => !gcCardsOf(r).some((c) => isLoyGcCard(c.id))), "ไม่อยู่ในตู้สุ่ม/คลังกาชา 20 ใบ");
ok(!isLoyGcCard(GC_BANNER.coin.featured) && !isLoyGcCard(GC_BANNER.gold.featured), "ไม่เป็นการ์ดเด่น");
{ let s = emptyGc(), hit = 0; const rng = mul32(7);
  for (let i = 0; i < 300; i++) { const p = planGcPull(s, i % 2 ? "gold" : "coin", 10, rng, i, 1); s = p.state; hit += p.results.filter((r) => isLoyGcCard(r.card)).length; }
  ok(hit === 0, "สุ่ม 3,000 ครั้งไม่ได้การ์ดลอยกระทง", hit); }
ok(!CARDS.some((c) => isLoyGcCard(c.id)) && CARDS.length === 167 && ![...CARD_BY_MOB.values()].some((c) => isLoyGcCard(c.id)), "ไม่อยู่ใน CARDS / ไม่ดรอปจากมอน");
ok(LOY_GC_CARDS.every((c) => (CARD_DROP[c.tier] ?? 0) === 0), "อัตราดรอปของระดับ g* = 0");
ok(!BOOK_PAGES.some((p) => p.cards.some((c) => isLoyGcCard(c.id))) && LOY_GC_CARDS.every((c) => !pageOfCard(c.id)), "ไม่อยู่ในหน้าสมุด");
{ const s = emptyCardBook(); s.d = 1e9; const id = LOY_GC_CARDS[0].id, inv = () => 99;
  ok(planEmbed(s, id, inv, () => true) === "BAD_REQUEST" && planDust(s, id, 1, inv) === "BAD_REQUEST" && planBuy(s, id) === "BAD_REQUEST", "ฝัง/ย่อย/แลกผงไม่ได้");
  ok(BOOK_PAGES.every((p) => !dustOffers(s, p).some((o) => isLoyGcCard(o.key))), "ไม่อยู่ในร้านแลกผง");
  const pb = parseCardBook(JSON.stringify({ s: { [id]: 5 }, d: 0, x: 0, l: [id], c: [] }));
  ok(!pb.s[id] && !pb.l.includes(id) && bookTotals({ s: { [id]: 5 }, x: 0 }).atkPct === 0, "สถานะสมุดที่มีการ์ดลอยกระทงถูกทิ้ง ไม่มีค่าฝัง"); }

// ใส่ช่องการ์ดกาชา
{ const naga = loyCardBaseItem("c17_naga"), moon = loyCardBaseItem("c20_moon_god"), kh = loyCardBaseItem("c19_khongkha");
  const p1 = planGcEquip(emptyGc(), moon, 1, 0, false);
  ok(typeof p1 !== "string" && p1.slot === "weapon" && p1.cost === 0, "ใส่การ์ดเทพลอยกระทงช่องอาวุธ", p1);
  const s = emptyGc(); s.eq = { weapon: boundCardId(moon), armor: gcItemId("narai") };
  ok(planGcEquip(s, kh, 1, 0, false) === "DEVA_LIMIT", "การ์ดเทพลอยกระทงนับเพดานการ์ดเทพ");
  const f = gcFxOf({ weapon: boundCardId(moon), armor: naga, helm: loyCardBaseItem("c13_bua_thip"), shoes: loyCardBaseItem("c14_kinnari"), cloak: loyCardBaseItem("c04_ranat"), acc: loyCardBaseItem("c02_vendor") });
  ok(f.atkPct === 32 && f.matkPct === 32 && f.critPct === 7 && f.bossPct === 20 && f.elemRes.water === 15 && f.expPct === 8 && f.regenPct === 10 && f.spRegenPct === 15 && f.aspdPct === 5 && f.moneyPct === 5, "ผลรวม (ใบผูกใช้ได้)", f); }
{ const f = gcFxOf({ shoes: loyCardBaseItem("c03_boatman"), helm: loyCardBaseItem("c10_firefly"), armor: loyCardBaseItem("c09_turtle") });
  ok(f.movePct === 3 && f.spPct === 6 && f.cdr === 2 && f.defPct === 6 && f.hpPct === 4, "SPD / MP สูงสุด / ลดคูลดาวน์ / DEF / HP", f); }

console.log(`\nการ์ดลอยกระทง: ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
if (fail) process.exit(1);
