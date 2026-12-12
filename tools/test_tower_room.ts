// เทสต์ห้องหอคอย 100 ชั้นใน MapRoom (จำลองห้อง ไม่ใช้ wrangler/DB) · รัน: node tools/run_test_tower_room.mjs
import { MapRoom } from "../server/src/MapRoom";
import { MAPS, getMap } from "../shared/map";
import { derive, MOBS, STAT_START, mobStatsAtLevel } from "../shared/game";
import { emptyLog } from "../shared/quests";
import { DEATH_TOWN_MAP } from "../shared/deathConfig";
import { TOWER_PUBLIC, TOWER_TESTERS, towerAllowed, TOWER_END_IDLE_MS, TOWER_FLOORS, TOWER_ID, TOWER_WAVE_GAP_MS, TOWER_WIPE_MS, chestOf, floorMobs, towerDay } from "../shared/tower";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };
const group = (s: string) => console.log(`• ${s}`);
type Msg = Record<string, any> & { t: string };
const T = Date.now();

function makeRoom(mapId: string, tower = false) {
  const room = new MapRoom({ getWebSockets: () => [] } as never, {} as never) as unknown as Record<string, any>;
  room.map = getMap(mapId);
  const warps: { id: string; to: string }[] = [], opens: any[] = [], left: string[] = [], golds: { id: string; n: number }[] = [];
  const lobby: { leader: string; members: { userId: string; name: string; level: number; cls: string | null; room: string | null; online: boolean }[] } = { leader: "", members: [] };
  room.warp = async (p: Record<string, any>, to: string) => { warps.push({ id: p.id, to }); room.players.delete(p.id); };
  room.grantGold = async (p: Record<string, any>, n: number) => { golds.push({ id: p.id, n }); };
  room.chatHub = () => ({
    towerLobby: async (u: string) => (lobby.members.length ? lobby : { leader: u, members: [{ userId: u, name: u, level: 150, cls: null, room: null, online: true }] }),
    towerOpen: async (leader: string, uids: string[], floor: number, solo = false) => { opens.push({ leader, uids, floor, solo }); return { ok: true, inst: "t1", boot: "B1" }; },
    towerLeft: async (u: string) => { left.push(u); },
  });
  room.stats = () => ({});
  room.invOf = () => [];
  room.questInvChanged = () => {};
  if (tower) { room.tower = { inst: "t1", floor: 1, cleared: false, nextAt: 0, allDeadAt: 0, done: false, mobSeq: 0, endAt: 0, bossHp: 100, bossAt: 0, dmg: new Map(), hp: new Map(), dmgAt: 0, dmgSig: "", bossSeen: new Set(), bossId: null }; room.spawnTowerFloor(T); }
  const mk = (id: string, lv: number, extra: Record<string, any> = {}) => {
    const log: Msg[] = [];
    const der = derive(lv, { str: STAT_START, agi: STAT_START, vit: STAT_START, int: STAT_START, dex: STAT_START, luk: STAT_START });
    const p: Record<string, any> = {
      id, kind: "player", name: id, userId: id, x: 18, y: 18, hp: 999, maxHp: 999, sp: 10, maxSp: 50, level: lv, exp: 0, dead: false, cls: null,
      ws: { send: (s: string) => log.push(JSON.parse(s)) }, der, coat: null, st: { str: 5, agi: 5, vit: 5, int: 5, dex: 5, luk: 5 }, points: 0, money: 0,
      path: [], nextStepAt: 0, nextAttackAt: 0, target: null, auto: false, quests: emptyLog(), inv: new Map(), items: [], gearV: 1, gearRemoved: new Set(), skillReady: {}, skill: null, ...extra,
    };
    room.players.set(id, p);
    return { p, log };
  };
  const setParty = (leader: string, ids: string[], away: string[] = []) => {
    lobby.leader = leader;
    lobby.members = ids.map((u) => ({ userId: u, name: u, level: 150, cls: null, room: away.includes(u) ? "peat" : "ban-pak-ao", online: true }));
  };
  return { room, mk, warps, opens, left, golds, setParty };
}
const pick = (log: Msg[], t: string) => log.filter((m) => m.t === t);
const says = (log: Msg[]) => pick(log, "notice").map((m) => m.text).join(" | ");

group("เข้าหอคอย: เกณฑ์ + หักรอบ (คนเดียว)");
{   // เปิดทุกคนแล้ว (TOWER_PUBLIC = true · 2026-10-27): ผู้เล่นทั่วไปเลเวลถึงเข้าได้
  const { room, mk, warps } = makeRoom("tower-lobby");
  const x = mk("stranger", 150);
  ok(TOWER_PUBLIC && towerAllowed("stranger", false), "เปิดให้ทุกคน");
  await room.towerEnter(x.p, T);
  ok(warps.length === 1 && !/เร็ว ๆ นี้/.test(says(x.log)), "ผู้เล่นทั่วไปเข้าได้", says(x.log));
}
TOWER_TESTERS.push("lo", "a", "b", "c", "d", "m", "n", "x", "y");   // ตัวละครในเทสต์ด้านล่าง
{
  const { room, mk, warps, opens } = makeRoom("tower-lobby");
  const lo = mk("lo", 99), a = mk("a", 100);
  await room.towerEnter(lo.p, T);
  ok(warps.length === 0 && /เข้าไม่ได้: lo \(เลเวลไม่ถึง 100\)/.test(says(lo.log)), "เลเวล 99 เข้าไม่ได้", says(lo.log));
  await Promise.all([room.towerEnter(a.p, T), room.towerEnter(a.p, T)]);   // กดรัว
  ok(warps.length === 1 && warps[0].to === TOWER_ID && opens.length === 1 && a.p.quests.tower.runs === 1, "กดรัว = เข้าครั้งเดียว หักรอบครั้งเดียว", { warps: warps.length, runs: a.p.quests.tower?.runs });
  ok(opens[0].floor === 1 && opens[0].uids.join() === "a" && opens[0].solo === false, "ไม่มีปาร์ตี้ = ปาร์ตี้ 1 คน เริ่มชั้น 1");
  room.players.set("a", a.p); a.p.warping = false;
  await room.towerEnter(a.p, T);
  ok(warps.length === 1 && a.p.quests.tower.runs === 1 && /รอบหมด/.test(says(a.log)), "รอบที่ 2 วันเดียวกันถูกปฏิเสธ (วันละ 1 ครั้ง)", says(a.log));
  await room.towerEnter(a.p, T + 24 * 3600_000);
  ok(warps.length === 2 && a.p.quests.tower.runs === 1 && a.p.quests.tower.day === towerDay(T + 24 * 3600_000), "ข้ามวัน = รอบใหม่");
}

group("ปาร์ตี้: ทุกคนต้องผ่านเกณฑ์ ไม่งั้นไม่มีใครเข้า · เฉพาะหัวหน้า · เล่นคนเดียว");
{
  const { room, mk, warps, opens, setParty } = makeRoom("tower-lobby");
  const a = mk("a", 150), b = mk("b", 140), c = mk("c", 99), d = mk("d", 160);
  a.p.quests.tower = { day: towerDay(T), runs: 0, best: 55 };
  b.p.quests.tower = { day: towerDay(T), runs: 0, best: 30 };
  d.p.quests.tower = { day: towerDay(T), runs: 2, best: 90 };
  setParty("a", ["a", "b", "c", "d"]);
  await room.towerEnter(a.p, T);
  ok(opens.length === 0 && warps.length === 0 && /เข้าไม่ได้: c \(เลเวลไม่ถึง 100\), d \(รอบหมด\)/.test(says(a.log)), "มีคนไม่ผ่านเกณฑ์ = ไม่มีใครเข้า แจ้งชื่อ+เหตุผล", says(a.log));
  ok(a.p.quests.tower.runs === 0 && b.p.quests.tower.runs === 0, "ไม่หักรอบใคร");
  setParty("a", ["a", "b"]);
  await room.towerEnter(b.p, T);
  ok(opens.length === 0 && /เฉพาะหัวหน้า/.test(says(b.log)), "ไม่ใช่หัวหน้า = กดไม่ได้", says(b.log));
  await room.towerEnter(a.p, T);
  ok(opens.length === 1 && opens[0].uids.join() === "a,b" && opens[0].floor === 1, "ทุกคนผ่าน → เข้าพร้อมกัน เริ่มชั้น 1", opens[0]);
  ok(warps.map((w) => w.id).join() === "a,b" && a.p.quests.tower.runs === 1 && b.p.quests.tower.runs === 1, "ทั้งคู่วาปเข้าและหักรอบ");
  const e = makeRoom("tower-lobby"); const x = e.mk("x", 150), y = e.mk("y", 150);
  e.setParty("x", ["x", "y"], ["y"]); e.room.players.delete("y");   // y อยู่คนละแมพ (ไม่อยู่ในห้องนี้)
  await e.room.towerEnter(x.p, T);
  ok(e.opens.length === 0 && /y \(ไม่อยู่แมพเดียวกัน\)/.test(says(x.log)), "สมาชิกอยู่คนละแมพ/ไม่อยู่ในห้องนี้ = ไม่เข้า", says(x.log));
  e.room.players.set("y", y.p);
  await e.room.towerEnter(x.p, T, true);
  ok(e.opens.length === 1 && e.opens[0].solo === true && e.opens[0].uids.join() === "x" && e.warps.length === 1 && e.warps[0].id === "x" && y.p.quests.tower === undefined, "เล่นคนเดียว (solo) พาแค่ตัวเอง ไม่หักรอบคนอื่น");
  const f = makeRoom("tower-lobby"); const m = f.mk("m", 150), n = f.mk("n", 150);
  f.setParty("m", ["m", "n"]);
  await f.room.towerEnter(n.p, T, true);
  ok(f.opens.length === 1 && f.opens[0].uids.join() === "n", "สมาชิกที่ไม่ใช่หัวหน้า เลือกเล่นคนเดียวได้");
}

group("ข้อมูลล็อบบี้ (tower_info)");
{
  const { room, mk, setParty } = makeRoom("tower-lobby");
  const a = mk("a", 150), b = mk("b", 140);
  a.p.quests.tower = { day: towerDay(T), runs: 0, best: 25 };
  setParty("a", ["a", "b", "z"], ["z"]);
  await room.towerInfo(a.p, T);
  const info = pick(a.log, "tower_info")[0];
  ok(!!info && info.leader === true && info.runsLeft === 1 && info.best === 25 && info.start === 1 && info.party.length === 3, "ข้อมูลของตัวเอง + ปาร์ตี้ 3 คน", info);
  const [pa, pb, pz] = info.party;
  ok(pa.leader && pa.start === 1 && pa.runs === 1 && pa.why === null && pb.start === 1 && pb.runs === 1 && pb.why === null, "สมาชิกในห้องเดียวกันรู้ชั้นเริ่ม/รอบ");
  ok(pz.start === null && pz.runs === null && pz.why === "away", "สมาชิกที่ไม่อยู่ห้องนี้ = ไม่รู้ รอบ/ชั้นเริ่ม · ขึ้นว่าไม่อยู่แมพเดียวกัน");
  await room.towerInfo(b.p, T);
  ok(pick(b.log, "tower_info")[0].leader === false, "สมาชิกที่ไม่ใช่หัวหน้า: leader = false");
}

group("ห้องหอคอย: เกิดมอน/เคลียร์ชั้น/ขึ้นชั้น/รางวัลกล่องบอส");
{
  const { room, mk, golds } = makeRoom(TOWER_ID, true);
  const a = mk("a", 180), b = mk("b", 180);
  const total = floorMobs(1).reduce((s, m) => s + m.count, 0);
  // ระลอก: ฆ่ามอนที่อยู่ทั้งหมด แล้วรอระลอกถัดไปจนหมดระลอก (keepBoss = หยุดเมื่อบอสออก)
  const killWaves = (t: number, keepBoss = false) => {
    for (;;) {
      if (keepBoss && room.tower.bossId) return;
      for (const m of room.mobs.values()) (m as any).alive = false;
      room.towerOnKill(t);
      if (room.tower.cleared || room.tower.done || !room.tower.waveAt) return;
      room.towerTick(room.tower.waveAt);
    }
  };
  ok(room.tower.waves.length === 1 && room.tower.waves.flat().length === total && total === 20 && room.mobs.size === 20, "ชั้น 1 มอนมา 1 ระลอก 20 ตัว (2026-10-27)", room.tower.waves.map((w: any[]) => w.length));
  ok(room.mobs.size > 0 && [...room.mobs.values()].every((m: any) => m.alive && !!MOBS[m.type] && room.map.isWalkable(m.x, m.y)), "ระลอกแรกเกิด เดินได้ทุกตัว", room.mobs.size);
  ok(room.room === "tower^t1", "ชื่อห้อง tower^<รหัส>");
  const st0 = room.towerState(T);
  ok(st0.phase === "fight" && st0.floor === 1 && st0.left === room.mobs.size && st0.boss === false, "สถานะชั้น: กำลังสู้");
  room.towerTick(T);
  ok([...room.mobs.values()].every((m: any) => !!m.aggro), "มอนวิ่งเข้ารุมผู้เล่นทันที");
  const first = [...room.mobs.values()][0] as any;
  first.alive = false; room.towerOnKill(T);
  ok(!room.tower.cleared, "ยังเหลือมอน = ยังไม่เคลียร์");
  for (const m of room.mobs.values()) (m as any).alive = false;
  room.towerOnKill(T + 500);
  void TOWER_WAVE_GAP_MS;
  ok(room.tower.cleared && a.p.quests.tower.best === 1 && b.p.quests.tower.best === 1, "ตายครบ = เคลียร์ + บันทึกชั้นสูงสุด");
  ok(a.p.money === 0 && !a.p.inv.get("mat_enh_b"), "ชั้นธรรมดาไม่ได้กล่อง");
  const st1 = room.towerState(T + 1000);
  ok(st1.phase === "clear" && st1.secs === 4, "สถานะ: เคลียร์ชั้นแล้ว นับถอยหลัง 4 วินาที", st1);
  room.towerTick(T + 1500);
  ok(room.tower.floor === 1, "ยังไม่ครบเวลารอ = ยังไม่ขึ้นชั้น");
  room.towerTick(T + 1000 + 4001);
  ok(room.tower.floor === 2 && !room.tower.cleared && room.mobs.size === room.tower.waves[0].length, "ครบเวลา = ขึ้นชั้น 2 เกิดมอนชุดใหม่ ล้างชุดเก่า");
  ok(pick(a.log, "tower").some((m) => m.floor === 2 && m.phase === "fight"), "ส่งสถานะชั้นให้ผู้เล่น");

  // ชั้นบอส: กล่องตายตัวตามสูตรดีไซน์
  room.tower.floor = 30; room.spawnTowerFloor(T);
  ok(!room.tower.bossId, "ชั้นบอส: ลูกน้องมาก่อน");
  killWaves(T, true);
  const boss = room.mobs.get(room.tower.bossId) as any;
  ok(!!boss, "ชั้น 30 มีบอส");
  const bs = room.towerState(T);
  ok(bs.boss === true && bs.bossName === boss.name && bs.bossHp === 100, "สถานะบอส: ชื่อ + เลือด 100%", bs);
  boss.hp = Math.floor(boss.maxHp * 0.64); room.towerTick(T + 400);
  const lastHp = pick(a.log, "tower").at(-1)?.bossHp;
  ok(lastHp === 64 || lastHp === 65, "เลือดบอสเปลี่ยน → ส่งแถบ", lastHp);
  b.p.dead = true;
  killWaves(T + 9000);
  const c30 = chestOf(30);
  ok(a.p.money === 0 && a.p.inv.get("tower_lucky_box") === 1 && ["charm_protect_cb", "charm_luck_cb", "mat_enh_a", "mat_enh_b"].every((k) => !a.p.inv.get(k)) && JSON.stringify(a.p.towerBoxes) === "[30]", "ชั้น 30: ได้กล่องสุ่มหอคอย 1 กล่อง (ยังไม่เปิด) · ไม่มีเบี้ย", { money: a.p.money, inv: [...a.p.inv] });
  room.openBox(a.p, "tower_lucky_box");
  { const bo = pick(a.log, "box_open").at(-1); ok(!!bo && bo.item === "tower_lucky_box" && (bo.money > 0) !== (bo.got.length > 0), "เปิดกล่อง: ส่ง box_open (ป๊อปอัพ) ได้เบี้ยหรือของ 1 อย่าง", bo); }
  const got = () => ["charm_protect_cb", "charm_luck_cb", "mat_enh_a", "mat_enh_b"].filter((k) => a.p.inv.get(k)).length + (a.p.money > 0 ? 1 : 0);
  ok(!a.p.inv.get("tower_lucky_box") && got() === 1 && (a.p.money === 0 || (a.p.money >= 10_000 && a.p.money <= 50_000)), "เปิดกล่องสุ่ม: กล่องหาย ได้ 1 อย่าง (ของ หรือเบี้ย 10,000–50,000)", [[...a.p.inv], a.p.money]);
  const money0 = a.p.money; room.openBox(a.p, "tower_lucky_box");
  ok(got() === 1 && a.p.money === money0, "ไม่มีกล่องแล้วเปิดไม่ได้");
  {   // เปิดทีละหลายใบ (ผู้เล่นขอ 2026-10-28): ไม่เกิน 10 · ไม่เกินที่มี · ของรวมเป็นบรรทัดเดียว · ป๊อปอัพเดียว
    a.p.inv.set("tower_lucky_box", 15); const n0 = pick(a.log, "box_open").length;
    room.openBox(a.p, "tower_lucky_box", 99);
    const bo = pick(a.log, "box_open").at(-1);
    ok(a.p.inv.get("tower_lucky_box") === 5 && bo.n === 10 && pick(a.log, "box_open").length === n0 + 1, "เปิด ×10: หัก 10 ใบ (ขอ 99 ได้แค่ 10) ป๊อปอัพเดียว", { left: a.p.inv.get("tower_lucky_box"), n: bo?.n });
    ok(new Set(bo.got.map((g: { item: string }) => g.item)).size === bo.got.length, "ของชนิดเดียวกันรวมบรรทัดเดียว", bo.got);
    room.openBox(a.p, "tower_lucky_box", 10);
    ok(!a.p.inv.get("tower_lucky_box") && pick(a.log, "box_open").at(-1).n === 5, "เหลือ 5 ใบ ขอ 10 = เปิด 5");
  }
  ok(b.p.money === 0 && !b.p.towerBoxes && a.p.quests.tower.best === 30 && b.p.quests.tower.best === 1, "คนที่สลบไม่ได้กล่อง/ไม่เพิ่มชั้นสูงสุด");
  ok(/ได้รับกล่องบอสทองแดง \(ชั้น 30\)/.test(says(a.log)), "แจ้งกล่องที่ได้", says(a.log));

  // ไล่ตีเอง
  room.tower.floor = 3; room.spawnTowerFloor(T);
  const m0 = [...room.mobs.values()][0] as any; m0.x = a.p.x + 2; m0.y = a.p.y;
  room.towerTick(T + 20000);
  ok(!!m0.aggro, "มอนในหอคอยไล่ตีผู้เล่นเอง");

  // ชนะครบ 100 ชั้น
  room.tower.floor = TOWER_FLOORS; room.spawnTowerFloor(T);
  b.p.dead = false; a.log.length = 0; b.log.length = 0;
  killWaves(T + 30000);
  const c100 = chestOf(100);
  ok(room.tower.done && a.p.quests.tower.best === TOWER_FLOORS && a.p.towerBoxes.join() === "30,100" && golds.length === 0, "ชั้น 100: กล่องยอดหอคอย + ชนะหอ · ไม่มีทอง");
  ok(a.p.inv.get("stone_red") === 1 && b.p.inv.get("stone_red") === 1 && c100.items.length === 1 && a.p.inv.get("tower_lucky_box") === 1 && /เคลียร์ครบ 100 ชั้น/.test(says(a.log)), "ชั้น 100: ได้กล่องสุ่ม + หินแดง 1 เม็ดทุกคนที่ยังไม่สลบ", [a.p.inv.get("stone_red"), b.p.inv.get("stone_red")]);
  ok((a.p.inv.get("charm_protect_cb") ?? 0) >= 1 && /ได้รับ ยันต์กันลดระดับ \(ผูกตัวละคร\) ×1/.test(says(a.log)), "จบชั้น 100 (หาร 25 ลงตัว) = ยันต์กันลดระดับ (ผูกตัวละคร) ×1", a.p.inv.get("charm_protect_cb"));
  const end = pick(a.log, "tower_end")[0];
  ok(!!end && end.result === "win" && end.boxes.join() === "30,100" && end.start === 1 && end.runsLeft === 1 && end.runsMax === 1, "ส่งหน้าสรุปชนะ", end);
  ok(pick(a.log, "tower").at(-1)?.phase === "done", "สถานะ: เคลียร์ครบ");
  room.towerTick(T + 30000 + 5000);
  ok(room.players.size === 2, "จบรอบแล้วไม่ส่งกลับเมืองทันที รอกดกลับเมือง");
}

group("กลับเมือง + จบรอบอัตโนมัติ");
{
  const { room, mk, warps } = makeRoom(TOWER_ID, true);
  const a = mk("a", 160), b = mk("b", 160);
  room.tower.floor = TOWER_FLOORS; room.spawnTowerFloor(T);
  while (!room.tower.done) {
    for (const m of room.mobs.values()) (m as any).alive = false;
    room.towerOnKill(T);
    if (room.tower.waveAt) { room.tower.waveAt = 0; room.tower.wave++; room.spawnTowerWave(T); }
  }
  room.towerLeave(a.p, T + 100);
  ok(warps.length === 1 && warps[0].id === "a" && warps[0].to === DEATH_TOWN_MAP, "กด กลับเมือง = ออกจากห้อง", warps);
  room.towerTick(T + TOWER_END_IDLE_MS - 1);
  ok(warps.length === 1, "ยังไม่ครบเวลา ไม่ส่งคนอื่น");
  room.towerTick(T + TOWER_END_IDLE_MS + 1);
  ok(warps.map((w) => w.id).join() === "a,b", "ไม่กดเลยครบ 60 วิ = ส่งกลับให้เอง");
  const g = makeRoom(TOWER_ID, true); const c = g.mk("c", 160);
  g.room.towerLeave(c.p, T);
  ok(g.warps.length === 0, "ระหว่างสู้ (ยังไม่จบรอบ/ไม่สลบ) กด กลับเมือง ไม่ได้");
}

group("ตายหมดทั้งปาร์ตี้ = จบรอบ แสดงหน้าสรุป");
{
  const { room, mk } = makeRoom(TOWER_ID, true);
  const a = mk("a", 160), b = mk("b", 160);
  const back: string[] = [];
  room.returnToTown = (p: Record<string, any>) => { back.push(p.id); };
  room.tower.floor = 37; room.spawnTowerFloor(T);
  a.p.towerBoxes = [10, 20, 30]; a.p.quests.tower = { day: towerDay(T), runs: 1, best: 30 };
  a.p.dead = true;
  room.towerTick(T); room.towerTick(T + 9000);
  ok(pick(a.log, "tower_end").length === 0, "ยังเหลือคนรอด = ไม่จบ");
  b.p.dead = true;
  room.towerTick(T + 10000);
  const sw = pick(a.log, "tower").at(-1);
  ok(sw?.phase === "wipe" && sw.secs === 8, "ตายหมด = เริ่มนับ 8 วินาที", sw);
  room.towerTick(T + 10000 + TOWER_WIPE_MS - 1);
  ok(pick(a.log, "tower_end").length === 0, "ยังไม่ครบ 8 วินาที");
  room.towerTick(T + 10000 + TOWER_WIPE_MS + 1);
  const e = pick(a.log, "tower_end")[0], e2 = pick(b.log, "tower_end")[0];
  ok(!!e && e.result === "wipe" && e.floor === 37 && e.boxes.join() === "10,20,30" && e.start === 1 && e.runsLeft === 0, "หน้าสรุป: ไกลสุดชั้น 37 · กล่อง 10,20,30 · รอบหน้าเริ่มชั้น 1 · รอบหมดวันนี้", e);
  ok(!!e2 && e2.boxes.length === 0 && e2.start === 1, "อีกคนที่ไม่มีกล่อง");
  ok(back.length === 0, "แสดงหน้าสรุปก่อน ยังไม่ส่งกลับเมืองเอง");
  room.towerTick(T + 10000 + TOWER_WIPE_MS + TOWER_END_IDLE_MS + 2);
  ok(back.sort().join() === "a,b", "ไม่กดครบ 60 วิ ส่งกลับ (คนสลบใช้ทางกลับเมืองเดิม)", back);
  const h = makeRoom(TOWER_ID, true); const x = h.mk("x", 160), y = h.mk("y", 160);
  x.p.dead = true; y.p.dead = true; h.room.returnToTown = () => {};
  h.room.towerTick(T); h.room.towerTick(T + 100); y.p.dead = false; h.room.towerTick(T + 200);
  ok(h.room.tower.allDeadAt === 0 && pick(x.log, "tower").at(-1)?.phase === "fight", "มีคนฟื้น = ยกเลิกนับ กลับเป็นสถานะสู้");
}

group("เปิดกล่องรุ่นแรก (เก็บไว้ให้ของเดิม)");
{
  const { room, mk } = makeRoom("tower-lobby");
  const a = mk("a", 160);
  room.openBox(a.p, "tower_box_2");
  ok(a.log.length === 0, "ไม่มีกล่อง = ไม่เกิดอะไร");
  a.p.inv.set("tower_box_2", 1);
  room.openBox(a.p, "tower_box_2");
  ok(a.p.inv.get("tower_box_2") === 0 && (a.p.inv.get("tower_shard") ?? 0) >= 1, "กล่องเดิมยังเปิดได้");
}

group("มอนหอคอย = มอนประจำแมพของช่วงชั้น เลเวลเท่าชั้น เลือด/ตี ×2 (2026-10-27) · มอนระยะไกลยืนตีจากระยะ");
{
  const baseOf = (id: string) => id.replace(/^tower_m\d+_/, "");
  for (const f of [1, 33, 99]) { const fm = floorMobs(f); ok(fm.length >= 3 && fm.every((m) => /^tower_m\d+_/.test(m.type) && !MOBS[m.type].boss) && fm.reduce((a, m) => a + m.count, 0) === 20, `ชั้น ${f}: มอนประจำแมพ 20 ตัว`, fm); }
  const seg1 = floorMobs(1).map((m) => baseOf(m.type)), segOf10 = Object.keys(MAPS).find((k) => MAPS[k].zones[MOBS["tower_boss_10"] ? Object.keys(MOBS).find((id) => MOBS[id].boss && MOBS[id].name === MOBS["tower_boss_10"].name && !MOBS[id].towerOnly) ?? "" : ""]);
  ok(!!segOf10 && seg1.every((t) => !!MAPS[segOf10!].zones[t]), "ชั้น 1–10 = มอนแมพเดียวกับบอสชั้น 10", [segOf10, seg1]);
  const m1 = floorMobs(1)[0].type, m100 = floorMobs(100)[1].type;
  ok(MOBS[m1].level === 100 && MOBS[m100].level === 250, "เลเวลตามชั้น (1 = 100 · 100 = 250)");
  { const st = mobStatsAtLevel(Object.values(MOBS).filter((d) => !d.boss && !d.dummy && !d.bossFight && !d.towerOnly && d.sheet && d.level && d.maxHp > 0).sort((a, b) => a.level! - b.level!), 100);
    ok(MOBS[m1].maxHp === Math.round(st.maxHp! * 2) && MOBS[m1].atk === Math.round(st.atk! * 2) && MOBS[m1].sheet === MOBS[baseOf(m1)].sheet && MOBS[m1].name === MOBS[baseOf(m1)].name, "เลือด ×2 · ตี ×2 · ภาพ/ชื่อเดิมของมอนแมพ", [MOBS[m1].maxHp, st.maxHp, MOBS[m1].atk, st.atk]); }
  ok(floorMobs(10)[0].type === "tower_boss_10" && floorMobs(10).slice(1).every((m) => /^tower_m10_/.test(m.type)), "ชั้นบอส: บอสชั้น + ลูกสมุนมอนแมพ");
  const bossNames = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100].map((f) => MOBS[floorMobs(f)[0].type]);
  ok(bossNames[0].name === "เสือสมิง" && /อสูรราหู/.test(bossNames[9].name) && new Set(bossNames.map((d) => d.name)).size === 10, "บอสเรียงแมพ 4–13: ชั้น 10 เสือสมิง … ชั้น 100 อสูรราหู ไม่ซ้ำ", bossNames.map((d) => d.name));
  ok(bossNames.every((d, i) => d.level === Math.round(100 + ((i + 1) * 10 - 1) * 150 / 99) && d.boss && d.sheet) && bossNames.every((d, i) => i === 0 || d.maxHp > bossNames[i - 1].maxHp), "บอสเลเวลเท่าชั้น ค่าพลังเพิ่มตามชั้น");
  const { room, mk } = makeRoom(TOWER_ID, true);
  const a = mk("a", 150, { x: 10, y: 10, hp: 5000, maxHp: 5000 });
  const mob = (id: string, type: string, x: number) => { const m = { id, kind: "mob", type, name: MOBS[type].name, x, y: 10, hp: 100, maxHp: 100, moveMs: 600, path: [], nextStepAt: 0, alive: true, respawnAt: 0, nextWanderAt: 0, aggro: "a", aggroFrom: { x, y: 10 }, nextAttackAt: 0, chaseKey: null, elem: { lavaUntil: 0 }, auraRefreshed: new Set() }; room.mobs.set(id, m); return m; };
  const mace = mob("mm", "tower_mace_150", 19), fist = mob("mf", "tower_orc_150", 19), far = mob("mx", "tower_mace_150", 10 + 20);
  for (const m of [mace, fist, far]) room.updateAggro(m, T);
  ok(mace.path.length === 0 && mace.nextAttackAt > T, "ยักษ์ค้อนห่าง 9 ช่อง: ยืนตีเลย ไม่เดิน");
  ok(fist.path.length > 0 && fist.nextAttackAt === 0, "ยักษ์มือเปล่าห่าง 9 ช่อง: เดินเข้าหา");
  ok(far.path.length > 0 && far.nextAttackAt === 0, "ยักษ์ค้อนห่าง 20 ช่อง: เดินเข้ามาให้ถึงระยะ 10 (หอคอยไล่ไม่จำกัดระยะ)");
}

group("คืนรอบเมื่อห้องหายเพราะเซิร์ฟรีโหลด · สิทธิ์กลับเข้าห้องนับจากความเคลื่อนไหวล่าสุด (ผู้ใช้สั่ง 2026-10-27)");
{
  const { room, mk } = makeRoom("tower-lobby");
  const a = mk("a", 150);
  await room.towerEnter(a.p, T);
  ok(a.p.quests.tower.runs === 1 && a.p.quests.tower.live?.boot === "B1", "เข้าหอคอย: หักรอบ + จำรอบที่กำลังลง", a.p.quests.tower);
  const check = (assigned: boolean, boot: string) => { room.chatHub = () => ({ towerCheck: async () => ({ assigned, boot }) }); };
  const r = mk("r", 150); r.p.quests.tower = { day: towerDay(Date.now()), runs: 1, best: 3, live: { boot: "B1" } };
  check(true, "B1"); await room.towerRefundCheck(r.p);
  ok(r.p.quests.tower.runs === 1 && !!r.p.quests.tower.live, "ยังมีสิทธิ์ห้อง = ไม่ทำอะไร (กลับเข้าห้องได้)");
  check(false, "B1"); await room.towerRefundCheck(r.p);
  ok(r.p.quests.tower.runs === 1 && !r.p.quests.tower.live, "ChatHub ตัวเดิม (หลุดนาน/ออกเอง) = ไม่คืนรอบ");
  r.p.quests.tower.live = { boot: "B1" }; r.log.length = 0;
  check(false, "B2"); await room.towerRefundCheck(r.p);
  ok(r.p.quests.tower.runs === 0 && !r.p.quests.tower.live && /คืนสิทธิ์ลงหอคอย 1 รอบ/.test(says(r.log)), "เซิร์ฟรีโหลด (boot เปลี่ยน) = คืนรอบ 1 + แจ้ง", [r.p.quests.tower, says(r.log)]);
  await room.towerRefundCheck(r.p);
  ok(r.p.quests.tower.runs === 0, "คืนครั้งเดียว");
  const { ChatHub } = await import("../server/src/ChatHub");
  const hub: any = Object.create(ChatHub.prototype); hub.towerAssign = new Map(); hub.party = { membersOf: () => null, leaderOf: () => null }; Object.defineProperty(hub, "boot", { value: "HB" });
  const realNow = Date.now; let clock = 1_000_000_000_000; Date.now = () => clock;
  const op = await hub.towerOpen("u1", ["u1"], 1, true);
  ok(op.ok && op.boot === "HB", "เปิดห้องคืนรหัสรอบเปิด", op);
  clock += 25 * 60_000; await hub.towerTouch(op.inst, ["u1"], 7);
  clock += 25 * 60_000;
  ok((await hub.towerCheck("u1")).assigned && (await hub.towerOf("u1"))?.floor === 7, "เคลื่อนไหวล่าสุด 25 นาทีก่อน = ยังมีสิทธิ์ (รวม 50 นาที) · จำชั้นล่าสุด");
  ok((await hub.towerOf("u1"))?.runAt === undefined, "ห้องยังไม่ส่งเวลาเริ่มรอบ = ไม่มี runAt");
  await hub.towerTouch(op.inst, ["u1"], undefined, 111); await hub.towerTouch(op.inst, ["u1"], 8, 222);
  ok((await hub.towerOf("u1"))?.runAt === 111 && (await hub.towerOf("u1"))?.floor === 8, "จำเวลาเริ่มรอบครั้งแรก (ห้องสร้างใหม่กลางรอบจับเวลาอันดับต่อจากเดิม · ตรวจบั๊ก 2026-11-15)", await hub.towerOf("u1"));
  clock += 31 * 60_000;
  ok(!(await hub.towerCheck("u1")).assigned, "เงียบเกิน 30 นาที = หมดสิทธิ์");
  Date.now = realNow;
}

console.log(`ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
