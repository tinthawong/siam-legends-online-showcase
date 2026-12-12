// เทสต์ส่วนเพิ่มของหอคอย: บอสสุ่มจากรายชื่อมอนทั้งหมด + เลือดบอสคูณตามชั้น + ตารางดาเมจปาร์ตี้ + อันดับ (ChatHub) · รัน: node tools/run_test_tower_extra.mjs
import { MapRoom } from "../server/src/MapRoom";
import { ChatHub } from "../server/src/ChatHub";
import { getMap } from "../shared/map";
import { derive, MOBS, STAT_START } from "../shared/game";
import { emptyLog } from "../shared/quests";
import { TOWER_ID, TOWER_WAVE_SIZE, bossHpMul, bossPool, floorLevel, floorMobs, towerBossId } from "../shared/tower";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };
const group = (s: string) => console.log(`• ${s}`);
type Msg = Record<string, any> & { t: string };
const T = Date.now();
const pick = (log: Msg[], t: string) => log.filter((m) => m.t === t);

function makeRoom() {
  const room = new MapRoom({ getWebSockets: () => [] } as never, {} as never) as unknown as Record<string, any>;
  room.map = getMap(TOWER_ID);
  const ranks: any[][] = [];
  room.warp = async () => {};
  room.grantGold = async () => {};
  room.chatHub = () => ({ towerLeft: async () => {}, towerRankSubmit: async (...a: any[]) => { ranks.push(a); } });
  room.stats = () => ({});
  room.invOf = () => [];
  room.questInvChanged = () => {};
  room.tower = { inst: "t1", floor: 1, cleared: false, nextAt: 0, allDeadAt: 0, done: false, mobSeq: 0, endAt: 0, bossHp: 100, bossAt: 0, dmg: new Map(), hp: new Map(), dmgAt: 0, dmgSig: "", bossSeen: new Set(), bossId: null };
  room.spawnTowerFloor(T);
  const mk = (id: string, lv: number) => {
    const log: Msg[] = [];
    const der = derive(lv, { str: STAT_START, agi: STAT_START, vit: STAT_START, int: STAT_START, dex: STAT_START, luk: STAT_START });
    const p: Record<string, any> = {
      id, kind: "player", name: id, userId: id, x: 18, y: 18, hp: 999, maxHp: 999, sp: 10, maxSp: 50, level: lv, exp: 0, dead: false, cls: null,
      ws: { send: (s: string) => log.push(JSON.parse(s)) }, der, coat: null, st: { str: 5, agi: 5, vit: 5, int: 5, dex: 5, luk: 5 }, points: 0, money: 0,
      path: [], nextStepAt: 0, nextAttackAt: 0, target: null, auto: false, quests: emptyLog(), inv: new Map(), items: [], gearV: 1, gearRemoved: new Set(), skillReady: {}, skill: null,
    };
    room.players.set(id, p);
    return { p, log };
  };
  return { room, mk, ranks };
}

group("บอสหอคอย = บอสประจำแมพ 4–13 ตามลำดับ (ผู้ใช้สั่ง 2026-10-25 · เดิมสุ่มจากมอนทั้งหมด)");
{
  const pool = bossPool();
  ok(pool.length >= 13 && pool.every((id) => MOBS[id].boss && !!MOBS[id].sheet), "กองบอส = บอสประจำแมพเท่านั้น", pool.length);
  const names = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100].map((f) => floorMobs(f)[0]?.type);
  ok(names.every((t, k) => t === towerBossId((k + 1) * 10) && MOBS[t].towerOnly && MOBS[t].level === floorLevel((k + 1) * 10)), "ชั้น 10–100 = บอสหอคอยประจำชั้น เลเวลเท่าชั้น", names);
  ok(MOBS[towerBossId(100)].name.startsWith("อสูรราหูอมจันทร์") && MOBS[towerBossId(10)].name === "เสือสมิง", "ชั้น 10 = เสือสมิง (แมพ 4) · ชั้น 100 = ราหู (แมพ 13)", [MOBS[towerBossId(10)].name, MOBS[towerBossId(100)].name]);
  const r2 = () => 0.5;
  const fb = floorMobs(10, { rng: r2 });
  ok(fb[0].count === 1 && fb.slice(1).reduce((a, m) => a + m.count, 0) === TOWER_WAVE_SIZE, "ชั้นบอส = บอส 1 + ลูกสมุน 20", fb);
  ok(JSON.stringify(floorMobs(33, { rng: r2 })) === JSON.stringify(floorMobs(33)), "ชั้นธรรมดาไม่โดนสุ่ม");
  ok(bossHpMul(10) === 2.5 && bossHpMul(50) === 8.5 && bossHpMul(100) === 16 && bossHpMul(2) > bossHpMul(1), "เลือดบอสเพิ่มตามชั้น ×2.5 / ×8.5 / ×16");
}

group("ห้องหอคอย: บอสตามชั้น + เลือดตามชั้น");
{
  const { room } = makeRoom();
  const seen: string[] = [];
  for (const f of [10, 20, 30, 40, 50, 60, 70, 80, 90, 100]) {
    room.tower.floor = f; room.spawnTowerFloor(T);
    room.tower.wave = room.tower.waves.length - 1; room.spawnTowerWave(T);   // ระลอกสุดท้าย = บอส (ลูกสมุนมาก่อน)
    const b = room.mobs.get(room.tower.bossId);
    const def = MOBS[b.type];
    seen.push(b.type);
    ok(!!b && b.maxHp === Math.round(def.maxHp * bossHpMul(f)) && b.hp === b.maxHp, `ชั้น ${f}: เลือดบอส = เลือดเดิม × ${bossHpMul(f)}`, { max: b.maxHp, base: def.maxHp });
    ok([...room.mobs.values()].filter((m: any) => m.id !== b.id).every((m: any) => m.maxHp === MOBS[m.type].maxHp), `ชั้น ${f}: ลูกสมุนเลือดปกติ`);
  }
  ok(new Set(seen).size === 10, "บอส 10 ชั้นไม่ซ้ำกัน (บอสแมพ 4–13)", seen);
  room.tower.floor = 7; room.spawnTowerFloor(T);
  ok(room.tower.bossId === null && [...room.mobs.values()].every((m: any) => m.maxHp === MOBS[m.type].maxHp), "ชั้นธรรมดาไม่มีบอส ไม่คูณเลือด");
  room.tower.floor = 10; room.spawnTowerFloor(T);
  room.tower.wave = room.tower.waves.length - 1; room.spawnTowerWave(T);
  const st = room.towerState(T);
  ok(st.bossName === room.mobs.get(room.tower.bossId).name && st.bossHp === 100, "สถานะส่งชื่อบอสที่สุ่มได้ + เลือด 100%", st);
}

group("ตารางดาเมจในปาร์ตี้ (ใครทำมากสุด)");
{
  const { room, mk } = makeRoom();
  const a = mk("a", 80), b = mk("b", 80);
  const ms = [...room.mobs.values()] as any[];
  for (const m of ms) { m.hp = m.maxHp = 100000; }   // เลือดมากพอให้ดาเมจไม่ถูกตัดที่เลือดที่เหลือ (ยกเว้นเคส "เกินเลือด" ที่เทสต์เอง)
  const hit = (src: string, m: any, dmg: number) => { m.hp = Math.max(0, m.hp - dmg); room.broadcast({ t: "hit", src, dst: m.id, dmg, crit: false, hp: m.hp, miss: false }); };
  hit("a", ms[0], 100); hit("b", ms[1], 250); hit("a", ms[0], 50);
  ok(room.tower.dmg.get("a").dmg === 150 && room.tower.dmg.get("b").dmg === 250, "นับดาเมจแต่ละคนจากข้อความ hit");
  const over = ms[2]; over.hp = 40; room.tower.hp.set(over.id, 40); const left = 40; hit("a", over, left + 999);
  ok(room.tower.dmg.get("a").dmg === 150 + left, "ไม่นับดาเมจเกินเลือดที่เหลือ", room.tower.dmg.get("a"));
  const before = ms[3].hp; ms[3].hp -= 100;
  room.broadcast({ t: "skill_hit", src: "b", dst: ms[3].id, skill: "x", hits: [{ dmg: 40 }, { dmg: 60 }], hp: ms[3].hp });
  ok(room.tower.dmg.get("b").dmg === 350 && before - ms[3].hp === 100, "สกิลหลายนัดนับรวมจากเลือดที่ลดจริง", room.tower.dmg.get("b"));
  room.broadcast({ t: "hit", src: ms[0].id, dst: "a", dmg: 99, crit: false, hp: 1, miss: false });
  ok(room.tower.dmg.size === 2 && room.tower.dmg.get("a").dmg === 150 + left, "มอนตีผู้เล่น ไม่ถูกนับ");
  room.tower.dmgAt = 0; a.log.length = 0;
  room.towerDmgSend(T + 5000);
  const msg = pick(a.log, "tower_dmg")[0];
  ok(msg && msg.list[0].name === "b" && msg.list[0].dmg === 350 && msg.list[1].name === "a", "ส่งตารางเรียงมากไปน้อย", msg);
  a.log.length = 0; room.towerDmgSend(T + 9000);
  ok(pick(a.log, "tower_dmg").length === 0, "ไม่เปลี่ยน = ไม่ส่งซ้ำ");
  hit("a", ms[4], 1); room.tower.dmgAt = T + 9000; a.log.length = 0; room.towerDmgSend(T + 9500);
  ok(pick(a.log, "tower_dmg").length === 0, "ถี่เกิน 1 วินาที = รอก่อน");
  room.towerDmgSend(T + 10001);
  ok(pick(a.log, "tower_dmg").length === 1, "ครบเวลาแล้วส่ง");
  room.tower.floor = 30; room.spawnTowerFloor(T);
  for (const m of room.mobs.values()) (m as any).alive = false;
  room.towerOnKill(T + 1000);
  ok(room.tower.dmg.size === 2, "ข้ามชั้นแล้วตารางยังสะสมต่อทั้งรอบ");
  room.towerFinish("wipe", T + 2000);
  const e2 = pick(a.log, "tower_end").at(-1);
  ok(e2 && e2.dmg.length === 2 && e2.dmg[0].name === "b", "หน้าสรุปจบรอบแนบตารางดาเมจ", e2?.dmg);
}

group("อันดับหอคอย (ChatHub)");
{
  const store = new Map<string, unknown>();
  const ctx = { storage: { get: async (k: string) => store.get(k), put: async (k: string, v: unknown) => { store.set(k, v); }, getAlarm: async () => 1, setAlarm: async () => {} }, blockConcurrencyWhile: (fn: () => Promise<void>) => fn(), getWebSockets: () => [] };
  const hub = new ChatHub(ctx as never, { DB: {} } as never) as unknown as Record<string, any>;
  await hub.towerRankSubmit("u1", "A", "muay", 50, 20);
  await hub.towerRankSubmit("u2", "B", null, 60, 30);
  await new Promise((r) => setTimeout(r, 5));
  await hub.towerRankSubmit("u3", "C", "gun", 70, 30);   // เท่า B แต่ถึงทีหลัง
  await hub.towerRankSubmit("u1", "A", "muay", 51, 10);   // ต่ำกว่าเดิม ไม่ทับ
  let r = await hub.towerRankTop("u1");
  ok(r.list.map((x: any) => x.name).join() === "B,C,A" && r.list.map((x: any) => x.rank).join() === "1,2,3" && r.list[2].best === 20, "เรียงตามชั้น · เท่ากันถึงก่อนอยู่สูงกว่า · ชั้นต่ำกว่าเดิมไม่ทับ", r.list);
  ok(r.me?.rank === 3 && r.me.best === 20, "อันดับของตัวเอง");
  ok((await hub.towerRankTop("nobody")).me === null, "ไม่เคยเคลียร์ = ไม่มีอันดับ");
  await hub.towerRankSubmit("u1", "A", "muay", 52, 40);
  r = await hub.towerRankTop("u1", 2);
  ok(r.list.length === 2 && r.list[0].name === "A" && r.me.rank === 1, "ชั้นสูงขึ้น = ขึ้นอันดับ · จำกัดจำนวนที่แสดง", r);
  await new Promise((r2) => setTimeout(r2, 5));
  ok(Array.isArray(store.get("towerRank")) && (store.get("towerRank") as any[]).length === 3, "เก็บลง storage (รอด deploy)");
  const hub2 = new ChatHub(ctx as never, { DB: {} } as never) as unknown as Record<string, any>;
  ok((await hub2.towerRankTop("u2")).list.length === 3, "DO เริ่มใหม่ = โหลดอันดับกลับมา");
}

group("ส่งอันดับตอนเคลียร์ชั้น");
{
  const { room, mk, ranks } = makeRoom();
  const a = mk("a", 80), b = mk("b", 80); b.p.dead = true;
  room.tower.wave = room.tower.waves.length - 1; for (const m of room.mobs.values()) (m as any).alive = false;   // ระลอกสุดท้ายตายหมด = เคลียร์ชั้น
  room.towerOnKill(T);
  ok(ranks.length === 1 && ranks[0][0] === "a" && ranks[0][4] === 1 && typeof ranks[0][5] === "number", "เคลียร์ชั้น = ส่งอันดับ (ชั้น + เวลา) เฉพาะคนที่ยังมีชีวิต", ranks);
  room.tower.floor = 2; room.spawnTowerFloor(T); room.tower.wave = room.tower.waves.length - 1; for (const m of room.mobs.values()) (m as any).alive = false;
  a.p.quests.tower.best = 5; room.towerOnKill(T + 10);
  ok(ranks.length === 2 && ranks[1][4] === 2, "อันดับรายสัปดาห์: ส่งทุกชั้นที่เคลียร์ (ChatHub เก็บเฉพาะที่ดีกว่า) แม้ไม่เกินสถิติตลอดกาล", ranks);
}

console.log(`ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
