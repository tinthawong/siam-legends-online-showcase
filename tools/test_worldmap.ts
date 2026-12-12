// เทสต์โมเดลแผนที่โลก (shared/worldmap.ts + shared/data/worldmap-zones.json) — ฟังก์ชันล้วน · รัน: node tools/run_test_worldmap.mjs
import {
  CLOSED_MAPS, FAR_GAP, GO_LABEL, HERE_LABEL, WORLD_MAP_IMAGE, WORLD_MAP_SIZE, WORLD_ZONES, ZONE_MAP, goDecision, levelText, mapGraph, mapOfZone, nextHop,
  zoneById, zoneLevelState, zoneOfMap, zoneStatus,
} from "../shared/worldmap";
import { MAPS } from "../shared/map";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };
const group = (s: string) => console.log(`• ${s}`);
const J = JSON.stringify;
const reachable = (g: Record<string, string[]>, from: string, to: string): boolean => { const seen = new Set([from]); const q = [from]; for (let i = 0; i < q.length; i++) for (const n of g[q[i]] ?? []) if (!seen.has(n)) { seen.add(n); q.push(n); } return seen.has(to); };
const Z = (id: string) => zoneById(id)!;

group("ข้อมูลโซน (จาก worldmap-zones.json)");
{
  ok(WORLD_ZONES.length === 14 && WORLD_MAP_IMAGE === "world_map_graded.png", "14 รายการ (13 โซน + นครสุวรรณ) และชื่อภาพ", WORLD_ZONES.length);
  ok(WORLD_MAP_SIZE[0] === 1387 && WORLD_MAP_SIZE[1] === 1134, "เก็บขนาดภาพอ้างอิง 1387×1134");
  const main = WORLD_ZONES.filter((z) => !z.hub).sort((a, b) => a.order - b.order);
  ok(main.length === 13 && main.every((z, i) => z.order === i + 1), "โซนหลัก 13 โซน order 1–13 ต่อเนื่อง");
  ok(main.every((z, i) => i === 0 || z.lv[0] > main[i - 1].lv[0]) && main.every((z) => z.lv[0] <= z.lv[1]), "เลเวลเรียงขึ้นตามลำดับ และเริ่ม ≤ จบ");
  ok(WORLD_ZONES.every((z) => z.x > 0 && z.x < WORLD_MAP_SIZE[0] && z.y > 0 && z.y < WORLD_MAP_SIZE[1]), "ทุกจุดอยู่ในภาพ");
  ok(WORLD_ZONES.every((z) => "btlr".includes(z.lab) && z.name && z.desc), "ทุกโซนมีทิศป้าย ชื่อ และคำอธิบาย");
  ok(new Set(WORLD_ZONES.map((z) => z.id)).size === 14 && Z("city").hub === true && WORLD_ZONES.filter((z) => z.hub).length === 1, "id ไม่ซ้ำ · มีเมืองหลักเดียว (city)");
  ok(Z("rahu").lv[1] >= 999 && levelText(Z("rahu")) === "Lv.200+", "โซนสุดท้ายไม่มีเพดาน → Lv.200+");
  ok(levelText(Z("bay")) === "Lv.1–12" && levelText(Z("city")) === "เมืองหลัก", "ข้อความช่วงเลเวล");
}

group("ตารางโซน → แมพ: มีแค่ bay=ban-pak-ao, paddy=thung-na");
{
  ok(mapOfZone("bay") === "ban-pak-ao" && mapOfZone("paddy") === "thung-na" && mapOfZone("mangrove") === "pa-chai-len", "bay / paddy / mangrove ผูกแมพจริง (mangrove เปิดแล้วตอน C1: ทุ่งนาเชื่อมเข้ามา)");
  const others = WORLD_ZONES.filter((z) => !["bay", "paddy", "mangrove", "city", "peat", "cave", "fall", "red", "ruin", "mist", "naga", "hima", "giant", "rahu"].includes(z.id));
  ok(mapOfZone("city") === "nakhon-suwan" && mapOfZone("peat") === "peat" && mapOfZone("cave") === "emerald-cave" && mapOfZone("fall") === "rainforest-waterfall", "city ผูก nakhon-suwan · peat ผูก peat · cave/fall ผูกแมพจริง");
  ok(others.length === 0 && others.every((z) => mapOfZone(z.id) === null) && mapOfZone("mist") === "mist-mountain" && mapOfZone("naga") === "naga-river" && mapOfZone("hima") === "himmapan-forest" && mapOfZone("giant") === "phu-pha-yak" && mapOfZone("rahu") === "khao-rahu", "ที่เหลือ 4 รายการ ยังไม่มีแมพ (red=ทุ่งดินแดง ruin=เมืองโบราณร้าง mist=ดอยหมอก เปิดแล้ว)");
  ok(CLOSED_MAPS.size === 0, "CLOSED_MAPS ว่าง (ทุกแมพที่ผูกเปิดแล้ว)");
  ok(WORLD_ZONES.every((z) => z.id in ZONE_MAP) && Object.keys(ZONE_MAP).every((k) => !!zoneById(k)), "ตารางครบทุกโซนและไม่มีโซนที่ไม่รู้จัก");
  ok(Object.values(ZONE_MAP).filter((m): m is string => !!m).every((m) => m in MAPS), "ทุกแมพในตารางมีอยู่ใน MAPS จริง");
  ok(Object.keys(MAPS).every((m) => zoneOfMap(m) !== null), "ทุกแมพจริงของเกมอยู่ในโซนใดโซนหนึ่ง (เพิ่มแมพแล้วลืมผูกจะล้มตรงนี้)", Object.keys(MAPS));
  ok(zoneOfMap("ban-pak-ao")?.id === "bay" && zoneOfMap("thung-na")?.id === "paddy" && zoneOfMap("nowhere") === null && zoneOfMap(null) === null && zoneOfMap(undefined) === null, "zoneOfMap ย้อนกลับ");
}

group("สถานะจุดตามเลเวล (เกณฑ์เดียวกับต้นแบบ)");
{
  const paddy = Z("paddy");   // Lv.12–20
  ok(zoneLevelState(paddy, 21) === "cleared" && zoneLevelState(paddy, 20) === "now" && zoneLevelState(paddy, 12) === "now" && zoneLevelState(paddy, 11) === "next", "ผ่านแล้ว > จบ · เหมาะสม = ในช่วง (รวมขอบ) · ต่ำกว่าเริ่ม = ยังไม่ถึง");
  const peat = Z("peat");     // เริ่ม 30
  ok(zoneLevelState(peat, 15) === "next" && zoneLevelState(peat, 14) === "far" && zoneLevelState(peat, 29) === "next" && FAR_GAP === 15, "ขอบยากเกินไป: ต่ำกว่าเริ่มเกิน 15 (30−15=15 ยังเป็นยังไม่ถึง · 14 = ยากเกินไป)");
  ok(zoneLevelState(Z("rahu"), 999) === "now" && zoneLevelState(Z("rahu"), 250) === "now" && zoneLevelState(Z("rahu"), 100) === "far", "โซนไม่มีเพดาน: เลเวลสูงยังเหมาะสม");
  ok(zoneLevelState(Z("city"), 1) === "hub" && zoneLevelState(Z("city"), 250) === "hub", "เมืองหลักไม่มีสถานะตามเลเวล");
  ok(zoneLevelState(Z("bay"), 1) === "now" && zoneLevelState(Z("mangrove"), 1) === "far" && zoneLevelState(Z("mangrove"), 4) === "far" && zoneLevelState(Z("mangrove"), 5) === "next", "เลเวล 1: ปากอ่าวเหมาะสม · ป่าชายเลน (เริ่ม 20) ยากเกินไปจนถึงเลเวล 4 แล้วเป็นยังไม่ถึงตั้งแต่ 5");
  ok(zoneLevelState(Z("peat"), 1) === "far", "เลเวล 1 ป่าพรุ (เริ่ม 30): ยากเกินไป");
  // ครบทุกโซน เลเวล 1..250: ทุกค่าอยู่ในชุดสถานะที่รู้จัก และถ้าเปลี่ยนเลเวลขึ้นเรื่อย ๆ ลำดับสถานะไม่ถอยหลัง (far→next→now→cleared)
  const rank: Record<string, number> = { far: 0, next: 1, now: 2, cleared: 3 };
  let mono = true;
  for (const z of WORLD_ZONES.filter((q) => !q.hub)) { let prev = -1; for (let lv = 1; lv <= 250; lv++) { const r = rank[zoneLevelState(z, lv)]; if (r === undefined || r < prev) mono = false; prev = r; } }
  ok(mono, "เลเวลเพิ่ม → สถานะไม่ถอย (ทุกโซน เลเวล 1–250)");
}

group("ป้ายที่การ์ด: คุณอยู่ที่นี่ ทับป้ายสถานะ · จุดสีใช้ state ตามเลเวล");
{
  const here = zoneStatus(Z("bay"), 5, "ban-pak-ao");
  ok(here.here && here.tag === HERE_LABEL && here.state === "now" && !here.warn, "อยู่ที่ปากอ่าว: ป้าย 'คุณอยู่ที่นี่' แต่ state ยังเป็นตามเลเวล", J(here));
  const over = zoneStatus(Z("bay"), 30, "ban-pak-ao");
  ok(over.here && over.tag === HERE_LABEL && over.state === "cleared", "อยู่ที่นี่แต่เลเวลเกิน: ป้ายยังเป็นคุณอยู่ที่นี่ state = ผ่านแล้ว");
  ok(!zoneStatus(Z("paddy"), 5, "ban-pak-ao").here && zoneStatus(Z("paddy"), 5, "ban-pak-ao").tag === "ยังไม่ถึงเลเวล" && zoneStatus(Z("paddy"), 5, "ban-pak-ao").warn, "ทุ่งนา เลเวล 5: ยังไม่ถึงเลเวล (เตือน)");
  ok(zoneStatus(Z("peat"), 5, "ban-pak-ao").tag === "ยากเกินไป" && zoneStatus(Z("peat"), 5, "ban-pak-ao").warn, "ป่าพรุ เลเวล 5: ยากเกินไป (เตือน)");
  ok(zoneStatus(Z("bay"), 50, "thung-na").tag === "ผ่านแล้ว" && !zoneStatus(Z("bay"), 50, "thung-na").warn, "ปากอ่าว เลเวล 50 (อยู่ทุ่งนา): ผ่านแล้ว ไม่เตือน");
  ok(zoneStatus(Z("paddy"), 15, "thung-na").tag === HERE_LABEL, "อยู่ทุ่งนา = ที่นี่");
  ok(zoneStatus(Z("city"), 5, "ban-pak-ao").tag === null && zoneStatus(Z("city"), 5, "ban-pak-ao").state === "hub", "นครสุวรรณ: ไม่มีป้ายสถานะ");
  ok(Object.keys(MAPS).every((m) => WORLD_ZONES.filter((z) => zoneStatus(z, 10, m).here).length === 1), "แต่ละแมพ มีโซน 'ที่นี่' พอดี 1 โซน");
  ok(WORLD_ZONES.every((z) => !zoneStatus(z, 10, "nowhere").here && !zoneStatus(z, 10, null).here), "แมพที่ไม่ผูก/ไม่มีแมพ: ไม่มีโซน 'ที่นี่'");
}

group("กราฟแมพ และแมพถัดไป");
{
  const g = mapGraph(MAPS);
  ok(J([...g["ban-pak-ao"]].sort()) === J(["nakhon-suwan", "siam-beach"]) && g["nakhon-suwan"].includes("ban-pak-ao") && g["nakhon-suwan"].includes("thung-na") && g["thung-na"].includes("nakhon-suwan") && !g["thung-na"].includes("ban-pak-ao"), "กราฟจริง: ปากอ่าว ↔ นครสุวรรณ ↔ ทุ่งนา (เส้นทางใหม่ 2026-10-20)");
  ok(g["thung-na"].includes("nakhon-suwan") && g["nakhon-suwan"].includes("thung-na") && Object.values(g).every((l) => l.every((m) => m in g)), "ทุ่งนา ↔ นครสุวรรณ อยู่ในกราฟ และทุกปลายทางมีแมพจริง");
  const line = { a: ["b"], b: ["a", "c"], c: ["b", "d"], d: ["c"], z: [] as string[] };
  ok(nextHop(line, "a", "d") === "b" && nextHop(line, "d", "a") === "c" && nextHop(line, "a", "c") === "b" && nextHop(line, "b", "c") === "c", "nextHop ตามเส้นสั้นที่สุด");
  ok(nextHop(line, "a", "a") === null && nextHop(line, "a", "z") === null && nextHop(line, "q", "a") === null, "จุดเดียวกัน/ไปไม่ถึง/ต้นทางไม่รู้จัก = null");
  const ring = { a: ["b", "d"], b: ["a", "c"], c: ["b", "d"], d: ["c", "a"] };
  ok(["b", "d"].includes(nextHop(ring, "a", "c")!), "วงแหวน: ได้ทางใดทางหนึ่งที่สั้นเท่ากัน");
}

group("ปุ่ม 'นำไป': ใช้ได้เมื่อติดกันและมีแมพจริงเท่านั้น");
{
  const g = mapGraph(MAPS);
  const atBay = (z: string) => goDecision(z, "ban-pak-ao", g), atPaddy = (z: string) => goDecision(z, "thung-na", g);
  let d = atBay("paddy");
  ok(d.enabled && d.exitTo === "thung-na" && d.label === GO_LABEL && d.reason === null, "ปากอ่าว → ทุ่งนา (ติดกัน มีแมพ): ใช้ได้ → goToExitTo('thung-na')", J(d));
  d = atPaddy("bay");
  ok(d.enabled && d.exitTo === "ban-pak-ao", "ทุ่งนา → ปากอ่าว: ใช้ได้");
  d = atBay("bay");
  ok(!d.enabled && d.label === "อยู่ที่นี่แล้ว" && d.reason === null && d.exitTo === null, "โซนที่อยู่ตอนนี้: 'อยู่ที่นี่แล้ว' ปิดปุ่ม");
  const mg = [atBay("mangrove"), atPaddy("mangrove")];
  ok(mg[0].enabled && mg[0].exitTo === "pa-chai-len" && mg[1].enabled && mg[1].exitTo === "pa-chai-len", "mangrove (เปิดแล้ว): จากปากอ่าว (ข้าม 2 แมพ) และจากทุ่งนา ใช้ได้ทั้งคู่ · ปลายทาง pa-chai-len", J(mg));
  {
    const x = atBay("rahu");
    ok(x.exitTo === "khao-rahu", "rahu (เปิดแล้ว): มีแมพ → ผูกทางไปเขาราหู", J(x));
  }
  d = goDecision("nope", "ban-pak-ao", g);
  ok(!d.enabled && d.reason === "ไม่พบโซนนี้", "โซนที่ไม่รู้จัก → ปิดปุ่ม");
  // มีแมพแต่ไม่ติดกัน: "ไปที่ <แมพที่ต้องผ่านก่อน> ก่อน"
  const chain = { "ban-pak-ao": ["mid"], mid: ["ban-pak-ao", "thung-na"], "thung-na": ["mid"] };
  d = goDecision("paddy", "ban-pak-ao", chain);
  ok(d.enabled && d.exitTo === "thung-na", "ไม่ติดกัน (ต้องผ่าน mid): ใช้ได้ → ตัวเดินทางข้ามแมพให้ (exitTo = แมพปลายทาง)", J(d));
  d = goDecision("bay", "thung-na", { "ban-pak-ao": ["thung-na"], "thung-na": ["ban-pak-ao"] });
  ok(d.enabled, "กราฟจริงแบบสองแมพ: ใช้ได้");
  d = goDecision("paddy", "ban-pak-ao", { "ban-pak-ao": [], "thung-na": [] });
  ok(!d.enabled && d.reason === "ยังไม่มีเส้นทาง", "มีแมพทั้งคู่แต่ไม่มีเส้นทาง: ยังไม่มีเส้นทาง");
  d = goDecision("paddy", "ban-pak-ao", { "ban-pak-ao": ["thung-na"] });
  ok(!d.enabled && d.reason === "ยังไม่เปิด", "แมพปลายทางไม่อยู่ในกราฟ (ยังไม่เปิดจริง): ยังไม่เปิด");
  d = goDecision("paddy", null, g);
  ok(!d.enabled && d.reason === "ยังไม่มีเส้นทาง", "ไม่รู้แมพปัจจุบัน: ไม่ส่งไปมั่ว");
  d = goDecision("paddy", "somewhere-else", g);
  ok(!d.enabled && d.exitTo === null, "แมพปัจจุบันที่ไม่อยู่ในกราฟ: ปิดปุ่ม");
  // ทุกโซน × ทุกแมพ: enabled ก็ต่อเมื่อมีเส้นทางจริงบนกราฟ และ exitTo เป็นแมพของโซนนั้น
  let bad = 0, n = 0;
  for (const z of WORLD_ZONES) for (const m of Object.keys(MAPS)) {
    const x = goDecision(z.id, m, g); n++;
    if (x.enabled !== (x.exitTo !== null) || (x.enabled && (mapOfZone(z.id) !== x.exitTo || !reachable(g, m, x.exitTo!)))) bad++;
    if (!x.enabled && !x.reason && x.label !== "อยู่ที่นี่แล้ว") bad++;
  }
  ok(bad === 0 && n === WORLD_ZONES.length * Object.keys(MAPS).length, `ทุกโซน × ทุกแมพ (${n} กรณี): ปุ่มเปิดก็ต่อเมื่อมีเส้นทางไปได้จริง · ปิดต้องมีเหตุผลเสมอ`, bad);
}

{ // แผนที่สวรรค์ (ผู้ใช้สั่ง 2026-10-30): ยืนบนเกาะสวรรค์ = เปิดแผนที่สวรรค์ · ที่อื่น = แผนที่โลก
  const W = await import("../shared/worldmap");
  const H = W.HEAVEN_ATLAS;
  ok(W.atlasOfMap("lotus-landing") === H && W.atlasOfMap("sakura-garden") === H && W.atlasOfMap("nakhon-suwan") === W.WORLD_ATLAS && W.atlasOfMap(null) === W.WORLD_ATLAS, "แผนที่สวรรค์: ลานบัวทิพย์/สวนซากุระทิพย์ = แผนที่สวรรค์ · เมือง = แผนที่โลก");
  ok(H.zones.length === 11 && H.zones.filter((z) => z.hub).length === 1 && W.zoneOfMap("lotus-landing", H)?.id === "h1" && W.zoneOfMap("sakura-garden", H)?.id === "h2", "แผนที่สวรรค์: 11 จุด · ลานบัวทิพย์ = จุด 1 (เมืองกลาง) · สวนซากุระทิพย์ = จุด 2");
  ok(Object.values(H.zoneMap).filter((m): m is string => !!m).every((m) => m in MAPS), "แผนที่สวรรค์: แมพที่ผูกมีอยู่จริง");
  const g = W.mapGraph(MAPS);
  ok(W.goDecision("h2", "lotus-landing", g, H).enabled && W.goDecision("h3", "lotus-landing", g, H).enabled && W.goDecision("h4", "lotus-landing", g, H).enabled && W.goDecision("h5", "lotus-landing", g, H).enabled && W.goDecision("h6", "lotus-landing", g, H).enabled && W.goDecision("h7", "lotus-landing", g, H).enabled && W.goDecision("h8", "lotus-landing", g, H).enabled && W.goDecision("h9", "lotus-landing", g, H).enabled && W.goDecision("h10", "lotus-landing", g, H).enabled && W.goDecision("h11", "lotus-landing", g, H).enabled, "แผนที่สวรรค์: นำไปสวนซากุระ/ป่าไผ่สิงห์หินได้ · จุดที่ยังไม่มีแมพ = ยังไม่เปิด");
  ok(W.zoneStatus(W.zoneById("h2", H)!, 200, "sakura-garden", H).here && !W.zoneStatus(W.zoneById("h1", H)!, 200, "sakura-garden", H).here, "แผนที่สวรรค์: คุณอยู่ที่นี่ ตรงจุดสวนซากุระ");
}

console.log(`\nผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
