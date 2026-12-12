// เทสต์ตรรกะหอคอย 100 ชั้น (shared/tower.ts) + ผังห้อง + ของในกล่อง
import { MOBS } from "../shared/game";
import { ITEMS } from "../shared/items";
import { TOWER_MAP, getMap, MAPS } from "../shared/map";
import { emptyLog, parseLog } from "../shared/quests";
import { mapOfRoom, parseRoom } from "../shared/channelConfig";
import {
  TOWER_ZONES, TOWER_WAVE_SIZE, floorWaves, rollTowerBox, bossNameOf, chestOf, unclearedRange, zoneOfFloor,
  TOWER_DAILY_RUNS, TOWER_FLOORS, TOWER_ID, boxItem, boxTier, floorLevel, floorMobs, isBossFloor, isTowerBox, parseTower, rollBox, towerBoxTier, towerCheckpoint, towerDay, towerRunsLeft, towerStartFloor,
} from "../shared/tower";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, i?: unknown) => { if (c) pass++; else { fail++; console.log("  ✗", n, i ?? ""); } };

// จุดเซฟ / ชั้นเริ่ม
ok([0, 9, 10, 55, 100].every((b) => towerCheckpoint(b) === 1), "เริ่มชั้น 1 ทุกรอบ (ผู้ใช้สั่ง 2026-10-25 รันยาว 1–100)");
ok(towerStartFloor([]) === 1 && towerStartFloor([55, 30]) === 1, "ปาร์ตี้เริ่มชั้น 1 เสมอ");

// รอบต่อวัน (รีเซ็ต 05:00 เวลาไทย = 22:00 UTC)
const day1 = Date.UTC(2026, 9, 11, 10, 0), same = Date.UTC(2026, 9, 11, 21, 59), next = Date.UTC(2026, 9, 11, 22, 1);
ok(towerDay(same) === towerDay(day1) && towerDay(next) === towerDay(day1) + 1, "ข้ามวันตอน 05:00 ไทย");
ok(towerRunsLeft(undefined, day1) === TOWER_DAILY_RUNS && TOWER_DAILY_RUNS === 1, "ไม่เคยเข้า = 1 รอบ (วันละ 1 ครั้ง)");
ok(towerRunsLeft({ day: towerDay(day1), runs: 1, best: 0 }, same) === 0, "ใช้ไปแล้ว = หมดรอบวันนี้");
ok(towerRunsLeft({ day: towerDay(day1), runs: 1, best: 0 }, next) === 1, "ข้ามวัน = รอบใหม่");

// อ่านสถานะจาก log
ok(parseTower(null) === undefined && parseTower({ day: 5, runs: 1, best: 500 })?.best === TOWER_FLOORS && parseTower({ day: "x", runs: -3, best: 1.7 })?.runs === 0, "parseTower ปลอดภัยกับข้อมูลเพี้ยน");
ok(parseLog({ active: {}, done: [], tower: { day: 9, runs: 1, best: 40 } }).tower?.best === 40 && emptyLog().tower === undefined, "QuestLog เก็บ/อ่านหอคอยได้");

// มอนต่อชั้น
let bad = 0, bossOk = 0;
for (let f = 1; f <= TOWER_FLOORS; f++) {
  const ms = floorMobs(f);
  if (!ms.length || ms.some((m) => !MOBS[m.type] || m.count < 1)) bad++;
  if (isBossFloor(f)) { if (ms[0].count === 1 && MOBS[ms[0].type].boss && ms.slice(1).reduce((a, m) => a + m.count, 0) === TOWER_WAVE_SIZE) bossOk++; } else if (ms.some((m) => MOBS[m.type].boss)) bad++;
}
ok(bad === 0, "ทุกชั้นมีมอนที่ใช้ได้จริง · ชั้นธรรมดาไม่มีบอส", bad);
ok(bossOk === 10, "ชั้นบอสทั้ง 10 ชั้นมีบอส 1 ตัว", bossOk);
ok([1, 51, 99].every((f) => floorWaves(floorMobs(f), false).every((w) => w.length === TOWER_WAVE_SIZE)) && floorWaves(floorMobs(10), true)[0].length === TOWER_WAVE_SIZE, "ระลอกละ 20 ตัว (ชั้นบอส: ลูกสมุน 20 แล้วบอส)");
ok(floorLevel(1) === 100 && floorLevel(100) === 250 && floorLevel(50) > floorLevel(49), "เลเวลเป้าหมายไล่ 100 → 250 (ผู้ใช้สั่ง 2026-10-25)");
const lv = (f: number) => MOBS[floorMobs(f)[floorMobs(f).length > 1 && isBossFloor(f) ? 1 : 0].type].level ?? 0;
const topLv = Math.max(...Object.values(MOBS).filter((d) => d.sheet && d.maxHp > 0 && !d.boss).map((d) => d.level ?? 1));
ok(Math.abs(lv(1) - 100) <= 12 && lv(95) >= Math.min(floorLevel(95), topLv) - 25, "มอนชั้นต่ำใกล้ Lv.100 · ชั้นสูงใช้มอนเลเวลสูงสุดที่มี", [lv(1), lv(95), topLv]);
ok(floorMobs(7).length === floorMobs(7).length && JSON.stringify(floorMobs(33)) === JSON.stringify(floorMobs(33)), "ชั้นเดิมได้มอนชุดเดิม (คงที่)");

// กล่อง
ok(boxTier(10) === 1 && boxTier(30) === 1 && boxTier(40) === 2 && boxTier(60) === 2 && boxTier(70) === 3 && boxTier(90) === 3 && boxTier(100) === 4, "ขั้นกล่องตามชั้น");
ok(isTowerBox(boxItem(1)) && isTowerBox("tower_box_4") && !isTowerBox("tower_box_5") && !isTowerBox("potion_red") && towerBoxTier("tower_box_3") === 3, "รหัสกล่อง");
ok([1, 2, 3, 4].every((t) => ITEMS[boxItem(t)]?.box), "กล่องทุกขั้นมีใน ITEMS และเป็นกล่อง");
let seed = 7; const rng = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
let allKnown = true, shardAlways = true, seal4 = 0, sealLow = 0, core = 0;
for (let i = 0; i < 4000; i++) for (const t of [1, 2, 3, 4]) {
  const d = rollBox(t, rng);
  if (d.some((x) => !ITEMS[x.item] || x.count < 1)) allKnown = false;
  if (!d.some((x) => x.item === "tower_shard")) shardAlways = false;
  if (t === 4 && d.some((x) => x.item === "tower_seal")) seal4++;
  if (t <= 2 && d.some((x) => x.item === "tower_seal")) sealLow++;
  if (d.some((x) => x.item === "tower_core")) core++;
}
ok(allKnown && shardAlways, "ของในกล่องมีใน ITEMS ทุกชิ้น · ได้เศษศิลาเสมอ");
ok(sealLow === 0 && seal4 > 0 && core > 0, "ตราหอคอยออกเฉพาะกล่องขั้น 3 ขึ้นไป", { sealLow, seal4, core });
ok(ITEMS.tower_tonic.heal! > ITEMS.potion_red_big.heal! && !ITEMS.tower_tonic.price, "ยาหอคอยแรงกว่ายาแดงใหญ่ · ไม่ขายในร้าน");


// กล่องบอสตามดีไซน์ (chestOf)
{
  const c10 = chestOf(10), c30 = chestOf(30), c60 = chestOf(60), c90 = chestOf(90), c100 = chestOf(100);
  ok([c10, c30, c60, c90, c100].every((c) => c.money === 0 && c.gold === 0 && c.items.length === 1 && c.items[0].item === "tower_lucky_box" && c.items[0].count === 1) && c10.name === "กล่องบอสทองแดง" && c60.name === "กล่องบอสเงิน" && c90.name === "กล่องบอสทอง" && c100.name === "กล่องยอดหอคอย", "กล่องบอส: กล่องสุ่มหอคอย 1 กล่อง · ไม่มีเบี้ย/ทอง");
  { const cnt: Record<string, number> = {}, sum: Record<string, number> = {}, lowBand: Record<string, number> = {}; let bad = 0; const N = 100000;
    for (let i = 0; i < N; i++) { const d = rollTowerBox(Math.random); cnt[d.item] = (cnt[d.item] ?? 0) + 1; sum[d.item] = (sum[d.item] ?? 0) + d.count;
      const mat = /^mat_enh_[ab]$/.test(d.item), money = d.item === "money";
      if (mat ? d.count < 1 || d.count > 20 : money ? d.count < 10_000 || d.count > 50_000 : d.count !== 1) bad++;
      if ((mat && d.count <= 5) || (money && d.count <= 20_000)) lowBand[d.item] = (lowBand[d.item] ?? 0) + 1; }
    const pc = (k: string) => ((cnt[k] ?? 0) / N) * 100, avg = (k: string) => sum[k] / cnt[k], low = (k: string) => (lowBand[k] / cnt[k]) * 100;
    ok(bad === 0 && Math.abs(pc("money") - 40) < 1 && Math.abs(pc("mat_enh_a") - 30) < 1 && Math.abs(pc("mat_enh_b") - 28) < 1 && Math.abs(pc("charm_luck_cb") - 1) < 0.3 && Math.abs(pc("charm_protect_cb") - 1) < 0.3, "กล่องสุ่ม: เบี้ย 40% · เหล็กกล้า 30% · เสริมแกร่ง 28% · ยันต์เพิ่มโชค 1% · ยันต์กันแตก 1%", cnt);
    ok(Math.abs(low("mat_enh_a") - 60) < 2 && Math.abs(avg("mat_enh_a") - 6.15) < 0.3 && Math.abs(low("money") - 60) < 2 && Math.abs(avg("money") - 21_500) < 600, "จำนวนออกน้อยบ่อยกว่า: x1–5 60% เฉลี่ย ~x6.2 · เบี้ย 10k–20k 60% เฉลี่ย ~21,500", [avg("mat_enh_a"), avg("money"), low("mat_enh_a"), low("money")]); }
  ok([10, 20, 30, 40, 50, 60, 70, 80, 90, 100].every((f) => chestOf(f).items.every((it) => !!ITEMS[it.item])), "ของในกล่องทุกชั้นมีใน ITEMS");
  ok(chestOf(33).floor === 30 && chestOf(0).floor === 10 && chestOf(999).floor === 100, "ชั้นไม่ลงตัวปัดเข้าชั้นบอสใกล้สุด");
  ok(TOWER_ZONES.length === 10 && zoneOfFloor(1) === 0 && zoneOfFloor(10) === 0 && zoneOfFloor(11) === 1 && zoneOfFloor(100) === 9, "10 โซน โซนละ 10 ชั้น");
  ok([10, 20, 30, 40, 50, 60, 70, 80, 90, 100].every((f) => bossNameOf(f).length > 0), "ทุกชั้นบอสมีชื่อบอสจริงของเกม");
  ok(JSON.stringify(unclearedRange(37)) === "[31,37]" && JSON.stringify(unclearedRange(40)) === "[31,40]" && JSON.stringify(unclearedRange(41)) === "[41,41]", "ช่วงชั้นที่ยังไม่ผ่านบอส");
}

// ผังห้อง
ok(getMap(TOWER_ID) === TOWER_MAP && TOWER_MAP.id === TOWER_ID && !(TOWER_ID in MAPS), "getMap(tower) ได้ผังหอคอย · ไม่ปนใน MAPS (ไม่ขึ้นแผนที่โลก)");
ok(TOWER_MAP.isWalkable(TOWER_MAP.spawn.x, TOWER_MAP.spawn.y) && TOWER_MAP.exits.length === 0, "จุดเกิดเดินได้ · ไม่มีทางออกให้เดินหลุด");
let walk = 0; for (let y = 0; y < TOWER_MAP.H; y++) for (let x = 0; x < TOWER_MAP.W; x++) if (TOWER_MAP.isWalkable(x, y)) walk++;
ok(walk > 400, "ลานกว้างพอให้สู้ 15 ตัว", walk);

// ชื่อห้อง
ok(parseRoom("tower^abc123").map === "tower" && mapOfRoom("tower^abc123") === "tower" && parseRoom("ban-pak-ao~3").ch === 3 && parseRoom("ban-pak-ao").ch === 1, "ชื่อห้องหอคอย tower^<รหัส> แยกแมพได้ · ห้องปกติเหมือนเดิม");

console.log(`ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
