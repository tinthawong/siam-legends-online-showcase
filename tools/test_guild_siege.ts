// ศึกชิงเมือง: กติกาล้วน (shared/guildSiege.ts) · รัน: node tools/run_ts.mjs tools/test_guild_siege.ts
import {
  GS_COIN, GS_GATE, GS_MATCH_MS, GS_OPEN_AT, GS_STONE, GS_FORT, GsSim, gsBracketResult, gsCheckRoster, gsCoinCapped, gsCoinEligible, gsCoinOf,
  gsDow, gsGateStage, gsMakeBracket, gsPlanBuy, gsRegOpen, gsRoundMatches, gsSchedule, gsStructDmg, gsTimeUpWinner, gsWeek, type GsMemberInfo,
} from "../shared/guildSiege";
import { MAPS } from "../shared/map";
import OBJ from "../shared/data/guildSiegeObjects.json";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, i?: unknown) => { if (c) pass++; else { fail++; console.log("  ✗", n, i === undefined ? "" : JSON.stringify(i)); } };
const TH = 7 * 3_600_000;
const th = (y: number, mo: number, d: number, h = 0, mi = 0) => Date.UTC(y, mo - 1, d, h, mi) - TH;

// ---------- เวลา ----------
const mon = th(2026, 12, 7);
ok(GS_OPEN_AT === mon && gsDow(mon) === 0 && gsDow(th(2026, 12, 13, 20)) === 6, "7 ธ.ค. 2569 = จันทร์ (วันเปิด)");
const s = gsSchedule(gsWeek(mon));
ok(s.regFrom === mon && s.regTo === th(2026, 12, 12) && s.qual[0] === th(2026, 12, 12, 20) && s.qual[2] === th(2026, 12, 12, 20, 50) && s.siege === th(2026, 12, 13, 20), "ตาราง: ลงชื่อ จ.–ศ. · คัดเลือก ส. 20:00/20:25/20:50 · ศึก อา. 20:00", s);
ok(gsRegOpen(th(2026, 12, 7, 15)) && gsRegOpen(th(2026, 12, 11, 23, 59)) && !gsRegOpen(th(2026, 12, 12, 0, 1)) && !gsRegOpen(th(2026, 12, 6, 12)), "ลงชื่อได้ จ.–ศ. เท่านั้น (ก่อนเปิดระบบไม่ได้)");
ok(gsWeek(th(2026, 12, 13, 23)) === gsWeek(mon) && gsWeek(th(2026, 12, 14)) === gsWeek(mon) + 1, "สัปดาห์ขึ้นใหม่จันทร์ 00:00");
ok(s.qual[2] + GS_MATCH_MS < th(2026, 12, 12, 21, 15), "รอบสุดท้ายจบก่อน 21:15");

// ---------- สายแข่ง ----------
const E = (n: number) => Array.from({ length: n }, (_, i) => ({ gid: `g${i}`, name: `G${i}`, avg: 300 - i }));
{ const b = gsMakeBracket(1, E(13)); ok(b.seeds.length === 8 && b.cut.length === 5 && b.size === 8 && b.matches.length === 7, "13 กิลด์ = คัด 8 (เลเวลเฉลี่ยสูงสุด) 7 คู่", b.size);
  const r1 = gsRoundMatches(b, 1); ok(r1.length === 4 && r1[0].a === "g0" && r1[0].b === "g7", "รอบแรก 1v8", r1[0]);
  for (const m of r1) gsBracketResult(b, m.id, m.a!, "stone");
  const r2 = gsRoundMatches(b, 2); ok(r2.length === 2 && r2[0].a === "g0" && r2[0].b === "g3", "รอบสอง 1v4", r2);
  for (const m of r2) gsBracketResult(b, m.id, m.b!, "time");
  const r3 = gsRoundMatches(b, 3); ok(r3.length === 1 && r3[0].a === "g3" && r3[0].b === "g2", "ชิง g3 v g2", r3);
  ok(!gsBracketResult(b, r3[0].id, "g9", "x"), "ผู้ชนะที่ไม่อยู่ในคู่ = ปฏิเสธ");
  gsBracketResult(b, r3[0].id, "g2", "stone"); ok(b.champion === "g2", "ได้แชมป์"); }
{ const b = gsMakeBracket(1, E(5)); const r1 = gsRoundMatches(b, 1);
  ok(b.size === 8 && r1.length === 1 && r1[0].a === "g3" && r1[0].b === "g4", "5 กิลด์: 3 บาย เล่นคู่เดียว 4v5", r1);
  gsBracketResult(b, r1[0].id, "g4", "x"); const r2 = gsRoundMatches(b, 2); ok(r2.length === 2 && r2.some((m) => m.a === "g0" && m.b === "g4"), "บายผ่านรอบสอง", r2); }
{ const b = gsMakeBracket(1, E(1)); ok(b.champion === "g0" && !b.matches.length, "กิลด์เดียว = ได้สิทธิ์บุกเลย"); }
{ const b = gsMakeBracket(1, E(3)); const r1 = gsRoundMatches(b, 1); ok(b.size === 4 && r1.length === 1 && gsRoundMatches(b, 2).length === 0, "3 กิลด์: บาย 1", r1); gsBracketResult(b, r1[0].id, r1[0].a!, "x"); ok(gsRoundMatches(b, 2).length === 1, "ชิงชนะเลิศมาครบ"); }
ok(gsMakeBracket(1, []).champion === null, "ไม่มีใครลง = ไม่มีผู้บุก");

// ---------- รายชื่อ ----------
const mem = new Map<string, GsMemberInfo>([...Array(14)].map((_, i) => [`u${i}`, { uid: `u${i}`, name: `n${i}`, level: i === 13 ? 99 : 200 }] as const));
const ids = (a: number, b: number) => Array.from({ length: b - a }, (_, i) => `u${a + i}`);
ok(gsCheckRoster(ids(0, 10), ids(10, 12), mem) === null, "10+2 ผ่าน");
ok(gsCheckRoster(ids(0, 11), [], mem) === "SIZE" && gsCheckRoster(ids(0, 5), ids(5, 8), mem) === "SUBS" && gsCheckRoster(["u1", "u1"], [], mem) === "DUP" && gsCheckRoster(["u13"], [], mem) === "LEVEL" && gsCheckRoster(["zz"], [], mem) === "NOT_MEMBER", "ผิดกติกา");

// ---------- เหรียญ / ร้าน ----------
ok(gsCoinOf("siege", true, true) === 60 && gsCoinOf("qual", false, false) === 10 && gsCoinCapped(90, 50) === 10 && gsCoinCapped(100, 5) === 0 && GS_COIN.weeklyCap === 100, "เหรียญ + เพดาน 100");
ok(gsCoinEligible(600_000, GS_MATCH_MS, 0) && !gsCoinEligible(599_000, GS_MATCH_MS, 0) && gsCoinEligible(300_000, 500_000, 0) && !gsCoinEligible(900_000, GS_MATCH_MS, 91_000), "อยู่ ≥ 10 นาที (หรือครึ่งแมตช์ที่จบเร็ว) · ยืนนิ่ง > 90 วิ ไม่ได้");
ok(typeof gsPlanBuy("ws_potion", 10, 4, false, true) === "object" && gsPlanBuy("ws_potion", 10, 5, false, true) === "LIMIT" && gsPlanBuy("ws_title", 999, 0, true, true) === "OWNED" && gsPlanBuy("ws_wing_token", 9999, 0, false, true) === "SOON" && gsPlanBuy("ws_bless", 99, 0, false, false) === "NO_GUILD" && gsPlanBuy("ws_stone", 29, 0, false, true) === "NO_COIN", "ร้าน: จำกัดสัปดาห์ / ครั้งเดียว / เร็วๆนี้ / ต้องมีกิลด์ / เหรียญไม่พอ");

// ---------- ดาเมจสิ่งก่อสร้าง ----------
const weak = gsStructDmg(2_000, false), whale = gsStructDmg(2_000_000, false), sk = gsStructDmg(2_000_000, true);
ok(whale === 300 && sk === 700 && weak > 30 && weak < 100 && gsStructDmg(0, false) === 0, "บีบดาเมจ: ตีธรรมดาเพดาน 300 สกิล 700 · คนอ่อนได้หลักสิบ", { weak, whale, sk });

// ---------- วัตถุ ----------
const sim = new GsSim(1000);
ok(!sim.canHit("outer", "blue") && sim.canHit("outer", "red") && !sim.canHit("inner", "red") && !sim.canHit("stone", "red"), "ตีได้ตามลำดับ (ฝ่ายบุกเท่านั้น)");
let ev = sim.hit("outer", "red", 1000, 2000).ev; ok(sim.gates.outer.hp === GS_GATE.outer.hp - 1000 && !ev.length, "ประตูลดเลือด");
sim.tick(2000 + 9000, 1000, { top: { red: 0, blue: 0 }, bottom: { red: 0, blue: 0 } }); ok(sim.gates.outer.hp === GS_GATE.outer.hp - 1000, "ยังไม่ครบ 10 วิไม่ซ่อม");
sim.tick(2000 + 10_000, 1000, { top: { red: 0, blue: 0 }, bottom: { red: 0, blue: 0 } }); ok(sim.gates.outer.hp === GS_GATE.outer.hp - 1000 + GS_GATE.outer.repair, "ซ่อม 800/วิ", sim.gates.outer.hp);
ok(gsGateStage(GS_GATE.outer.hp * 0.6, GS_GATE.outer.hp) === 0 && gsGateStage(GS_GATE.outer.hp * 0.4, GS_GATE.outer.hp) === 1 && gsGateStage(0, 1) === 2, "ภาพประตูตามเลือด");
ev = sim.hit("outer", "red", 9e9, 20_000).ev; ok(ev.some((e) => e.k === "gate_down") && sim.canHit("inner", "red"), "ประตูนอกพัง → ตีประตูในได้");
sim.hit("inner", "red", 9e9, 21_000); ok(sim.canHit("stone", "red"), "ประตูในพัง → ตีศิลาได้");
ok(sim.respawnMs("red", 1000 + 11 * 60_000, 1000 + 6 * 60_000) === 15_000 && sim.respawnMs("blue", 1000 + 11 * 60_000, null) === 20_000, "เกิดใหม่ 10 วิ +5 ทุก 5 นาที · ฝ่ายบุกหยุดเพิ่มหลังประตูในพัง");
ev = sim.tick(1000 + GS_STONE.shieldEveryMs, 100, { top: { red: 0, blue: 0 }, bottom: { red: 0, blue: 0 } }); ok(ev.some((e) => e.k === "shield_up") && sim.stone.shield === GS_STONE.shieldAbsorb, "โล่เกิดครบ 3 นาที");
let r = sim.hit("stone", "red", GS_STONE.shieldAbsorb + 100, 200_000); ok(r.ev.some((e) => e.k === "shield_break") && sim.stone.hp === GS_STONE.hp - 100 && r.dealt === GS_STONE.shieldAbsorb + 100, "โล่ดูดก่อน ที่เหลือเข้าศิลา", sim.stone);
r = sim.hit("stone", "red", GS_STONE.hp * 0.6, 201_000); ok(r.ev.some((e) => e.k === "stone_pct" && e.pct === 50), "ศิลาเหลือ 50%");
r = sim.hit("stone", "red", 9e9, 202_000); ok(r.ev.some((e) => e.k === "stone_down") && r.ev.some((e) => e.k === "stone_pct" && e.pct === 10) === false, "ศิลาแตก (ไม่ส่ง % ตอนแตก)");
// ป้อม
const s2 = new GsSim(0), ring = (red: number, blue: number) => ({ top: { red, blue }, bottom: { red: 0, blue: 0 } });
ok(s2.forts.top.own === "blue" && s2.spawnChoices("blue").length === 3 && s2.spawnChoices("red").length === 1, "ป้อมเริ่มเป็นของฝ่ายป้องกัน");
for (let t = 0; t < 14; t++) s2.tick(t * 1000, 1000, ring(2, 0));
ok(s2.forts.top.own === "blue" && s2.forts.top.prog === 14_000, "ยืน 14 วิยังไม่ได้");
s2.tick(14_000, 1000, ring(2, 1)); ok(s2.forts.top.prog === 0, "มีศัตรูในวง = เริ่มใหม่");
let got = false; for (let t = 0; t < 15; t++) got = s2.tick(20_000 + t * 1000, 1000, ring(1, 0)).some((e) => e.k === "fort") || got;
ok(got && s2.forts.top.own === "red" && s2.spawnChoices("red").includes("top"), "ยืนครบ 15 วิ = ยึดได้ เกิดที่ป้อมได้", GS_FORT.captureMs);
s2.forts.bottom.own = "red"; ok(s2.defenderComeback(), "ฝ่ายป้องกันเสียป้อมทั้ง 2 = บัฟลดดาเมจ");
// ตัดสินหมดเวลา
const s3 = new GsSim(0); ok(gsTimeUpWinner("siege", s3, { red: 50, blue: 0 }, { red: 1, blue: 0 }) === "blue", "ศึกจริงหมดเวลา = ฝ่ายป้องกันชนะ");
ok(gsTimeUpWinner("qual", s3, { red: 5, blue: 3 }, { red: 0, blue: 0 }) === "red" && gsTimeUpWinner("qual", s3, { red: 3, blue: 3 }, { red: 5, blue: 9 }) === "blue", "คัดเลือก: แต้มฆ่า แล้วดาเมจ");
s3.gates.outer.hp = 0; ok(gsTimeUpWinner("qual", s3, { red: 0, blue: 9 }, { red: 0, blue: 0 }) === "red", "ฝ่ายบุกได้ 10 แต้มต่อประตูที่พัง");
// แมพ
const m = MAPS["guildwar-1"];
ok(!!m && (OBJ.gates.outer.cells as number[][]).every(([x, y]) => m.isWalkable(x, y)) && m.entryCell("red") && m.entryCell("blue"), "แมพลงทะเบียน · ช่องประตูเดินได้ในแมพ (โค้ดบล็อกเอง)");
console.log(`ศึกชิงเมือง: ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
if (fail) process.exit(1);
