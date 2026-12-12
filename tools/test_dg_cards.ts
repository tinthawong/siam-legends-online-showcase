// เทสต์การ์ดบอสดันเจี้ยน (แพ็ก card_book_1203 · dungeon_cards_3): 3 ใบใหม่ (ชาละวัน · ปู่ร้อยพระ · พญานาคบัวสวรรค์) + ค่าใหม่ของการ์ดดันทั้ง 5 ใบ
//   ค่าใส่อุปกรณ์ (fx) · ค่าฝังสมุดต่อดาวรายใบ (embPerStar) · ข้อมูลผู้เล่นเดิม (เสือ/กระจกที่ฝังไว้ได้ค่าใหม่ตามดาวเดิม) · ทางได้การ์ด · ภาพ
// รัน: node tools/run_ts.mjs tools/test_dg_cards.ts
import { readFileSync, existsSync, readdirSync } from "node:fs";
import { MapRoom } from "../server/src/MapRoom";
import { getMap } from "../shared/map";
import { NO_GEAR } from "../shared/equipment";
import { MOBS, derive, newStats } from "../shared/game";
import { ITEMS } from "../shared/items";
import { DUNGEON_DEFS } from "../shared/dungeon";
import { CARDS, CARD_BY_ID, CARD_BY_MOB, CARD_DROP, DG_CARD_FX, DG_CARD_FX_PENDING, applyFxLine, cardGcLinesOf, cardModsOf, emptyCardMods } from "../shared/cardConfig";
import { DUNGEON_PAGE_KEY, bookMods, bookOfCard, bookStatText, bookTotals, cardBookJson, cardBookStat, dustOffers, emptyCardBook, pageBonusRows, pageByKey, parseCardBook, starOf } from "../shared/cardBook";
import { DG_BOOK_STAT, DUST_SHOP, STAT_PER_STAR } from "../shared/cardBookConfig";
import { GACHA_CARDS, LOY_GC_CARDS, emptyGcFx, gcApplyFx } from "../shared/cardGachaConfig";
import { DG_CARD_DROP, DG_REWARDS, rollDgCard, rollDgReward } from "../shared/dungeonRewards";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, i?: unknown) => { if (c) pass++; else { fail++; console.log("  ✗", n, i === undefined ? "" : JSON.stringify(i)); } };
const group = (n: string) => console.log("•", n);
const r2 = (n: number) => Math.round(n * 100) / 100;

// ค่าในแพ็ก (dungeon_cards_3/dg_card_stats.json) ใส่ตรงนี้ตรง ๆ ไว้เทียบ
const PACK: Record<string, { name: string; emb: Record<string, number>; fx: string[] }> = {
  tiger: { name: "เจ้าพยัคฆ์ยันต์ทอง", emb: { "ATK/MATK": 1.6, คริติคอล: 1.2 }, fx: ["ATK/MATK +10%", "คริติคอล +12%", "ดาเมจคริติคอล +20%", "ต้านธาตุมืด +15%"] },
  mirror: { name: "จอมพลออร์คผลึกกระจก", emb: { DEF: 2.4, สะท้อนดาเมจ: 1.6 }, fx: ["DEF +14%", "สะท้อนดาเมจ 10%", "ลดดาเมจกายภาพ +10%", "ต้านธาตุแสง +15%"] },
  chalawan: { name: "พญาชาละวัน", emb: { "HP สูงสุด": 3, ลดดาเมจที่ได้รับ: 1.2 }, fx: ["HP สูงสุด +15%", "ลดดาเมจที่ได้รับ +10%", "ฟื้น HP เมื่อตี 3%", "ต้านธาตุน้ำ +20%"] },
  puroi: { name: "ปู่ร้อยพระ", emb: { MATK: 2, ลดคูลดาวน์: 1 }, fx: ["MATK +14%", "ลดคูลดาวน์ 10%", "ดาเมจสกิล +15%", "ต้านธาตุมืด +20%"] },
  anodat: { name: "พญานาคบัวสวรรค์", emb: { "ATK/MATK": 1.4, ดาเมจกับบอส: 2 }, fx: ["ATK/MATK +12%", "ดาเมจกับบอส +18%", "ดูดเลือด 5%", "ต้านธาตุน้ำ +20%"] },
};
const EMB_KEY: Record<string, string> = { "ATK/MATK": "atkPct", คริติคอล: "critPct", DEF: "defPct", สะท้อนดาเมจ: "reflect", "HP สูงสุด": "hpPct", ลดดาเมจที่ได้รับ: "reduce", MATK: "matkPct", ลดคูลดาวน์: "cdr", ดาเมจกับบอส: "bossPct" };
const DG = CARDS.filter((c) => c.tier === "d" && !c.passOnly);   // การ์ดหน้า Pass (ระดับ d) ตรวจใน test_spass_s2.ts
const cardOf = (k: string) => CARD_BY_ID.get(`card_dg_${k}`)!;

group("การ์ด 5 ใบ (หน้าดันเจี้ยนในสมุดมอน)");
ok(DG.length === 5 && Object.keys(PACK).every((k) => cardOf(k)?.dg === k && DUNGEON_DEFS[k]), "ครบ 5 ดัน (tiger mirror chalawan puroi anodat)", DG.map((c) => c.id));
ok(Object.entries(PACK).every(([k, v]) => cardOf(k).name === `การ์ด${v.name}` && cardOf(k).monster === v.name), "ชื่อการ์ดตรงแพ็ก (อโนดาต = พญานาคบัวสวรรค์ ตามภาพ แม้บอสในเกมชื่อพญามกรบัว)", DG.map((c) => c.name));
ok(cardOf("anodat").mob === "makara_boss_hell" && MOBS.makara_boss_hell.name.startsWith("พญามกรบัว"), "อโนดาตผูกบอสระดับนรกของดัน");
ok(DG.every((c) => c.stars === 6 && c.slot === "weapon" && !c.bookOnly && c.map === "ดันเจี้ยน" && bookOfCard(c.id) === "mon"), "★6 ช่องอาวุธ · ไม่เป็น bookOnly · อยู่หน้าดันเจี้ยนของสมุดมอน");
ok(pageByKey(DUNGEON_PAGE_KEY)!.cards.length === 5 && pageByKey(DUNGEON_PAGE_KEY)!.index === 16, "หน้าดันเจี้ยน 5 ใบ · index คงเดิม 16 (โบนัสหน้าไม่เลื่อน)");
ok(cardOf("chalawan").element === "water" && cardOf("puroi").element === "dark" && cardOf("anodat").element === "water", "ธาตุตามบอส");
ok(DG.every((c) => ITEMS[c.id]?.card && ITEMS[`${c.id}_cb`]?.charBound && ITEMS[c.id].icon === `card-${c.slug}`), "ไอเทมการ์ด + ใบผูกตัวละคร");
ok(DG.every((c) => existsSync(`client/public/sprites/cards/${c.slug}.webp`) && existsSync(`client/public/sprites/cards/full/${c.slug}.webp`) && ["16", "32", "64"].every((z) => existsSync(`client/public/sprites/items/card-${c.slug}-${z}.png`))), "ภาพการ์ด/ภาพเต็ม/ไอคอนกระเป๋าครบ");

group("ค่าใส่อุปกรณ์ (fx) ตามแพ็ก");
ok(Object.entries(PACK).every(([k, v]) => JSON.stringify([...cardOf(k).fx, ...(DG_CARD_FX_PENDING[k] ?? [])].sort()) === JSON.stringify([...v.fx].sort())), "fx = แพ็ก (ยกเว้นบรรทัดที่รอเจ้าของเกม)", DG.map((c) => c.fx));
ok(Object.keys(DG_CARD_FX_PENDING).length === 0 && cardOf("chalawan").fx.includes("ฟื้น HP เมื่อตี 3%"), "\"ฟื้น HP เมื่อตี 3%\" ใส่แล้ว (เจ้าของเกมกำหนด = ดูดเลือด)");
ok(DG.every((c) => c.fx.every((l) => applyFxLine(emptyCardMods(), l) || gcApplyFx(emptyGcFx(), l))), "ทุกบรรทัดเกมรู้จัก (การ์ดมอน หรือ ช่องการ์ดกาชา)");
{
  const m = (k: string) => cardModsOf([`card_dg_${k}`]), g = (k: string) => { const x = emptyGcFx(); for (const l of cardGcLinesOf([`card_dg_${k}`])) gcApplyFx(x, l); return x; };
  const t = m("tiger"), tg = g("tiger");
  ok(t.atkPct === 10 && t.critPct === 12 && t.elemRes.dark === 15 && tg.critDmg === 20 && tg.atkPct === 0 && tg.critPct === 0, "เสือ: ATK/MATK +10% คริ +12% ต้านมืด +15% · ดาเมจคริ +20% (ช่องกาชา)", [t, tg]);
  const mi = m("mirror"), mg = g("mirror");
  ok(mi.physReducePct === 10 && mi.elemRes.light === 15 && mg.defPct === 14 && mg.reflect === 10 && mg.reduce === 0, "กระจก: ลดดาเมจกายภาพ +10% ต้านแสง +15% · DEF +14% สะท้อน 10% (ช่องกาชา · ลดกายภาพไม่ซ้ำเป็นลดดาเมจทั้งหมด)", [mi, mg]);
  const c = m("chalawan"), cg = g("chalawan");
  ok(c.hpPct === 15 && c.elemRes.water === 20 && cg.reduce === 10 && cg.leech === 3 && cg.regenPct === 0, "ชาละวัน: HP +15% ต้านน้ำ +20% · ลดดาเมจที่ได้รับ 10% · ฟื้น HP เมื่อตี 3% = ดูดเลือด 3% (ไม่ใช่ฟื้น HP ปกติ)", [c, cg]);
  const p = m("puroi"), pg = g("puroi");
  ok(p.matkPct === 14 && p.atkPct === 0 && p.skillDmgPct === 15 && p.elemRes.dark === 20 && pg.cdr === 10, "ปู่ร้อยพระ: MATK +14% (ไม่เพิ่ม ATK) ดาเมจสกิล +15% ต้านมืด +20% · ลดคูลดาวน์ 10%", [p, pg]);
  const a = m("anodat"), ag = g("anodat");
  ok(a.atkPct === 12 && a.bossDmgPct === 18 && a.elemRes.water === 20 && ag.leech === 5, "อโนดาต: ATK/MATK +12% บอส +18% ต้านน้ำ +20% · ดูดเลือด 5%", [a, ag]);
  ok(cardGcLinesOf(CARDS.filter((x) => x.tier !== "d" && !x.tier.startsWith("g")).map((x) => x.id)).length === 0, "การ์ดมอน/บอสโลกเดิมไม่มีบรรทัดเข้าช่องกาชา (ผลเดิมไม่เปลี่ยน)");
}

group("ค่าฝังสมุดต่อดาวรายใบ (embPerStar)");
ok(Object.entries(PACK).every(([k, v]) => JSON.stringify(Object.fromEntries(Object.entries(v.emb).map(([n, x]) => [EMB_KEY[n], x])).valueOf()) === JSON.stringify(DG_BOOK_STAT[k])), "DG_BOOK_STAT = แพ็ก", DG_BOOK_STAT);
ok(Object.entries(PACK).every(([k, v]) => [1, 2, 3, 4, 5].every((st) => { const b = cardBookStat(cardOf(k), st) as unknown as Record<string, number>; return Object.entries(v.emb).every(([n, x]) => b[EMB_KEY[n]] === r2(x * st)) && b.hp === 0 && b.atk === 0 && b.stat === 0
  && Object.keys(b).filter((f) => b[f] && !Object.values(EMB_KEY).includes(f)).length === 0 && Object.values(EMB_KEY).filter((f) => !Object.entries(v.emb).some(([n]) => EMB_KEY[n] === f)).every((f) => b[f] === 0); })), "ทุกดาว 1–5: ค่า = ต่อดาว × ดาว เฉพาะ 2 ค่าของใบนั้น");
{
  const t5 = cardBookStat(cardOf("tiger"), 5);
  ok(t5.atkPct === 8 && t5.critPct === 6, "เสือ ★5 = ATK/MATK +8% คริ +6% (ตัวอย่างในแพ็ก)", t5);
  ok(bookStatText(cardBookStat(cardOf("mirror"), 5)) === "DEF +12% · สะท้อนดาเมจ 8%" && bookStatText(cardBookStat(cardOf("puroi"), 5)) === "MATK +10% · ลดคูลดาวน์ 5%" && bookStatText(cardBookStat(cardOf("chalawan"), 5)) === "HP สูงสุด +15% · ลดดาเมจที่ได้รับ 6%", "ข้อความค่าฝัง", [bookStatText(cardBookStat(cardOf("mirror"), 5)), bookStatText(cardBookStat(cardOf("chalawan"), 5))]);
  ok(STAT_PER_STAR.d.atkPct === 0.8 && STAT_PER_STAR.d.bossPct === 1, "สูตร d เดิมยังอยู่ (ดันใหม่ที่ยังไม่มีค่ารายใบ)");
}

// ---------- ข้อมูลผู้เล่นเดิม ----------
group("ผู้เล่นเดิม: เสือ/กระจกที่ฝังไว้ ได้ค่าใหม่ตามดาวเดิม · ดาว/ผง/ค่าอื่นไม่หาย");
const home = pageByKey("บ้านปากอ่าว")!.cards;
const oldS: Record<string, number> = { card_dg_tiger: 3, card_dg_mirror: 5 };
for (const c of home) oldS[c.id] = 2;
const OLD_RAW = JSON.stringify({ s: oldS, d: 777, x: 900, l: ["card_dg_tiger"], c: [], t: 1 });
const ps = parseCardBook(OLD_RAW);
ok(JSON.stringify(ps.s) === JSON.stringify(oldS) && ps.d === 777 && ps.x === 900 && ps.l[0] === "card_dg_tiger", "อ่านสถานะเดิมครบ (ดาว ผง exp ล็อก)", ps);
ok(JSON.parse(cardBookJson(ps)).s.card_dg_mirror === 5 && starOf(ps, "card_dg_tiger") === 3, "รหัสการ์ดเดิม ดาวเดิม");
const t0 = bookTotals(ps), mods = bookMods(t0);
{
  // ค่าเดิมก่อนอัปเดต (สูตร d: ATK 0.8% บอส 1% ต่อดาว) = เสือ★3 + กระจก★5 → ATK +6.4% บอส +8%
  const homeAtkPct = 0;   // การ์ดบ้านปากอ่าวไม่มี %
  ok(t0.atkPct === r2(3 * 1.6 + homeAtkPct) && t0.critPct === r2(3 * 1.2) && t0.defPct === 12 && t0.reflect === 8 && t0.bossPct === 0, "ค่าใหม่: เสือ★3 ATK/MATK +4.8% คริ +3.6% · กระจก★5 DEF +12% สะท้อน 8%", t0);
  ok(mods.atkPct === r2(4.8 + t0.page.atk) && mods.critPct === 3.6 && mods.defPct === r2(12 + t0.page.def) && mods.reflect === 8 && mods.reduce === 0 && mods.cdr === 0 && mods.matkPct === 0, "BookMods ส่งค่าใหม่ (DEF รวมกับโบนัสหน้า DEF)", mods);
  { const dgRows = pageBonusRows(pageByKey(DUNGEON_PAGE_KEY)!, ps); ok(dgRows[0].done && dgRows[1].done && !dgRows[2].done && dgRows.every((r) => r.legacy && r.total === 2), "โบนัสหน้าดันเจี้ยนเดิม (เสือ★3 + กระจก★5 = ครบหน้า + ครบ ★3) ยังปลดอยู่หลังเพิ่มการ์ด 3 ใบ", dgRows); }
  const homeHp = home.reduce((a, c) => a + cardBookStat(c, 2).hp, 0);
  ok(t0.hp === homeHp && homeHp > 0, "การ์ดหน้าอื่นค่าเท่าเดิม", [t0.hp, homeHp]);
}

await (async () => {
  group("server: โหลดสถานะเดิม (MapRoom + DB จำลอง) → ค่าพลังเข้าตัวละคร");
  let stored: string | null = OLD_RAW;
  const mkSt = (sql: string, args: unknown[] = []): any => ({
    sql, args, bind: (...v: unknown[]) => mkSt(sql, v),
    first: async () => { if (/SELECT card_book/.test(sql)) return { card_book: stored }; if (/UPDATE characters SET card_book/.test(sql)) stored = String(args[0]); return null; },
    all: async () => ({ results: [] }), run: async () => ({}),
  });
  const db = { prepare: (sql: string) => mkSt(sql), batch: async () => [] };
  const room = new MapRoom({ getWebSockets: () => [] } as never, { DB: db } as never) as unknown as Record<string, any>;
  room.map = getMap("ban-pak-ao");
  const s0 = newStats(), der = derive(250, s0, NO_GEAR);
  const p: Record<string, any> = { id: "p1", kind: "player", name: "t", userId: "u1", x: 5, y: 5, hp: der.maxHp, maxHp: der.maxHp, sp: der.maxSp, maxSp: der.maxSp, level: 250, dead: false, ws: { send: () => {} }, der, st: { ...s0 }, points: 0, gear: NO_GEAR, money: 1000, quests: { active: {}, done: [] }, inv: new Map(), equip: {}, items: [], gearV: 1, gearRemoved: new Set(), exp: 0, path: [], target: null, auto: false, skillReady: {}, skill: null, mapId: "ban-pak-ao", moveMs: 150, cls: null };
  room.players.set("p1", p);
  p.items.push({ id: "a1", item: "armor_t1", enhance: 0, slot: "armor", roll: { q: 0, m: 1, x: [] } });   // มี DEF% ฐาน (DEF +% คูณ DEF% ที่มี)
  p.st.vit = 150; p.st.str = 100;   // DEF% ฐานจาก VIT (DEF +% คูณ DEF% ที่มี · ฐานเล็กปัดแล้วไม่เห็นผล)
  room.gearChanged(p); const d0 = { ...p.der };
  ok(!p.gcFx && room.yv(p, "nam2") === 0, "ก่อนโหลดสมุด: ไม่มีสะท้อน");
  await room.cbookSrv.welcome(p);
  room.recalc(p);
  ok(p.cbookMods.reflect === 8 && p.cbookMods.defPct === mods.defPct, "ค่าสมุดเข้าตัวละคร", p.cbookMods);
  ok(room.yv(p, "nam2") === 8 && p.gcFx?.reflect === 8, "สะท้อนดาเมจจากสมุดเข้าระบบเดียวกับการ์ดกาชา/ยันต์ (yv nam2)", p.gcFx);
  ok(p.der.crit > d0.crit && p.der.atk > d0.atk && p.cbookMods.defPct === mods.defPct && mods.defPct === r2(12 + t0.page.def) && /bk\.defPct\) p\.der = \{ \.\.\.p\.der, defPct/.test(readFileSync("server/src/MapRoom.ts", "utf8")), "คริ/ATK ขึ้นจากการ์ดดันในสมุด · DEF +12% เข้าช่อง DEF% ของสมุด (คูณ DEF% ที่มี)", [d0.crit, p.der.crit, d0.atk, p.der.atk]);
  ok(stored === OLD_RAW, "โหลดอย่างเดียวไม่เขียนทับคอลัมน์");

  group("server: ใส่การ์ดดันในอาวุธที่สวม");
  const base = { ...p.der };
  p.items.unshift({ id: "w1", item: "wpn_muay_wrap_t1", enhance: 0, slot: "weapon", roll: { q: 3, m: 1, x: [] }, cards: ["card_dg_puroi"] });
  room.gearChanged(p);
  ok(room.yv(p, "samathi") === 10 && p.cardMods.matkPct === 14 && p.cardMods.skillDmgPct === 15, "ปู่ร้อยพระ: ลดคูลดาวน์ 10% (yv samathi) · MATK +14% · ดาเมจสกิล +15%", [room.yv(p, "samathi"), p.cardMods.matkPct]);
  ok(room.yanCd(p, 10_000) === 9_000, "คูลดาวน์สกิล 10 วิ → 9 วิ");
  p.items[0].cards = ["card_dg_mirror"]; room.gearChanged(p);
  ok(room.yv(p, "nam2") === 18 && p.cardMods.physReducePct === 10 && p.gcFx?.defPct === 14, "กระจก: สะท้อน 10% (+สมุด 8% = 18) · ลดกายภาพ 10% · DEF +14% (ช่องการ์ดกาชา คูณ DEF%)", [room.yv(p, "nam2"), p.gcFx?.defPct, base.defPct]);
  p.items[0].cards = ["card_dg_anodat"]; room.gearChanged(p);
  ok(p.gcFx?.leech === 5 && p.cardMods.bossDmgPct === 18, "อโนดาต: ดูดเลือด 5% · ดาเมจกับบอส +18%", p.gcFx);
  p.items[0].cards = ["card_dg_tiger"]; room.gearChanged(p);
  ok(room.yv(p, "sing") === 20 && room.yv(p, "nam2") === 8, "เสือ: ดาเมจคริ +20% (yv sing) · ถอดกระจกแล้วสะท้อนเหลือจากสมุด 8", [room.yv(p, "sing"), room.yv(p, "nam2")]);
  p.items[0].cards = ["card_dg_chalawan"]; room.gearChanged(p);
  ok(room.yv(p, "krawtong") === 10 && p.gcFx?.regenPct === 0, "ชาละวัน: ลดดาเมจที่ได้รับ 10% (yv krawtong) · ไม่มีฟื้น HP", p.gcFx);
  p.items[0].slot = null; room.gearChanged(p);
  ok(room.yv(p, "krawtong") === 0 && p.gcFx?.reflect === 8, "ถอดอาวุธ: ผลการ์ดหาย เหลือค่าสมุด");
})();

group("ทางได้การ์ด: ดรอปจากรางวัลเคลียร์ดันของตัวเองเท่านั้น");
{
  ok(Object.keys(PACK).every((k) => rollDgCard(k, () => 0) === `card_dg_${k}` && rollDgCard(k, () => 0.99) === null && DG_CARD_DROP[k]?.name === cardOf(k).name), "rollDgCard ได้การ์ดของดันนั้น (ชื่อตรงการ์ด)");
  ok(DG_CARD_DROP.puroi.pct === 0.1 && DG_CARD_DROP.chalawan.pct === 0.1 && DG_CARD_DROP.anodat.pct === 0.1 && DG_CARD_DROP.tiger.pct === 0.1 && DG_CARD_DROP.mirror.pct === 0.15, "โอกาส: ใหม่ 3 ใบ 0.1% (เจ้าของเกมกำหนด 2026-12-03 · ระบุรายดัน) · เสือ 0.1 กระจก 0.15 เดิม");
  ok(["puroi", "chalawan", "anodat"].every((k) => rollDgCard(k, () => 0.00099) === `card_dg_${k}` && rollDgCard(k, () => 0.001) === null) && rollDgCard("no_such_dg", () => 0) === null, "สุ่มจริง 0.1% ต่อคนต่อรอบ · ดันที่ไม่อยู่ในตาราง = ไม่มีการ์ด (ไม่มีค่าเริ่มต้น)");
  const src = readFileSync("server/src/MapRoom.ts", "utf8");
  ok(/const card = CARDS_ENABLED \? rollDgCard\(dgKey\) : null;/.test(src) && !/CARDS_ENABLED && dgKey !== "puroi"/.test(src), "server สุ่มการ์ดทุกดัน (เลิกกันชาละวัน/ปู่ร้อยพระ/อโนดาต)");
  ok(DG.every((c) => !CARD_BY_MOB.has(c.mob) || CARD_BY_MOB.get(c.mob)!.tier !== "d") && CARD_DROP.d === 0, "ไม่ดรอปตอนบอสตาย (เฉพาะรางวัลเคลียร์)");
  ok(Object.keys(DG_REWARDS).every((k) => Object.keys(DG_REWARDS[k]).every((t) => [0, 0.5, 0.999].every((x) => !rollDgReward(k, t, () => x).items.some((i) => /^card_/.test(i.item))))), "ตารางรางวัลดัน (DG_REWARDS) ไม่มีการ์ด");
  ok(DG.every((c) => !GACHA_CARDS.some((g) => g.id === c.id) && !LOY_GC_CARDS.some((g) => g.id === c.id)), "ไม่อยู่ในกาชาการ์ด/การ์ดลอยกระทง");
  ok(DG.every((c) => { const d = ITEMS[c.id] as Record<string, unknown>; return !d.mall && !d.price && !d.npcSell && !d.shop; }), "ไม่อยู่ร้านทอง/ร้าน NPC (ไม่มีราคา)");
  ok(!DUST_SHOP.some((x) => DG.some((c) => x.item.startsWith(c.id))), "ไม่อยู่ในร้านยันต์ของผง");
  const off = dustOffers(emptyCardBook(), pageByKey(DUNGEON_PAGE_KEY)!).filter((o) => o.kind === "card");
  ok(off.length === 5 && off.every((o) => o.item === `${o.key}_cb`), "แลกผงได้ในหน้าดันเจี้ยน เป็นใบผูกตัวละคร (เหมือนเสือ/กระจกเดิม)", off.map((o) => o.item));
  // ไฟล์ข้อมูลร้าน/กาชา/กล่อง/รางวัลอื่น ๆ ไม่มีรหัสการ์ดดันใหม่
  const files = readdirSync("shared/data").filter((f) => f.endsWith(".json")).map((f) => `shared/data/${f}`)
    .concat(readdirSync("shared").filter((f) => f.endsWith(".ts") && !["cardConfig.ts", "dungeonRewards.ts", "cardBook.ts", "cardBookConfig.ts"].includes(f)).map((f) => `shared/${f}`));
  const hits = files.filter((f) => /card_dg_(puroi|chalawan|anodat)/.test(readFileSync(f, "utf8")));
  ok(hits.length === 0, "ไม่มีไฟล์ shared อื่นอ้างถึงการ์ดใหม่ (ร้าน/กาชา/กล่อง/เควส)", hits);
}

group("หน้าต่างดันเจี้ยน: ช่องการ์ดบอส");
{
  const src = readFileSync("client/src/ui/dungeonWindow.ts", "utf8");
  ok(["puroi", "chalawan", "anodat"].every((k) => src.includes(`${k}: "/sprites/cards/dg-${k}.webp"`)) && /\.\.\.base, \.\.\.dgCardReward\(dg\)/.test(src) && /rw\.length > 8 \? " dg2-rw5"/.test(src), "ไอคอนการ์ด 3 ใบใหม่ · ต่อท้ายทุกดัน · เกิน 8 ช่องใช้ 5 คอลัมน์");
}

console.log(`การ์ดบอสดันเจี้ยน: ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
if (fail) process.exit(1);
