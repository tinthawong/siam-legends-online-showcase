// มอนสวนซากุระทิพย์ (ผู้ใช้สั่ง 2026-10-30): 6 ตัว Lv230–245 · ผัง 65 ตัว · คูณ MOB_COUNT_MUL ×2 แบบแมพอื่น (ผู้ใช้สั่ง 2026-11-04 · บอสไม่คูณ) · ดรอปต่อตัวหาร 1/MOB_COUNT_MUL แบบแมพอื่น
import { MapRoom } from "../server/src/MapRoom";
import { getMap } from "../shared/map";
import { MOBS } from "../shared/game";
import { MOB_COUNT_MUL, mobCountMulOf } from "../shared/monsterTuningConfig";
import { ITEMS } from "../shared/items";

let pass = 0, fail = 0;
const ok = (c: boolean, m: string, ...x: unknown[]) => { if (c) pass++; else { fail++; console.log("  ✗", m, ...x); } };
const room = (id: string) => { const r = new MapRoom({ getWebSockets: () => [] } as never, {} as never) as unknown as Record<string, any>; r.map = getMap(id); r.broadcast = () => {}; return r; };

const WANT: [string, number, boolean][] = [["heavenly_butterfly", 230, false], ["floating_stone_turtle", 233, false], ["crystal_crane", 236, false], ["jade_rabbit", 239, false], ["sakura_deer", 242, false], ["sakura_golem", 245, true]];
for (const [id, lv, boss] of WANT) {
  const d = MOBS[id];
  ok(!!d && d.level === lv && !!d.boss === boss, `${id} Lv${lv}${boss ? " บอส" : ""}`, d?.level);
  ok(!!d?.drop && !!ITEMS[d.drop.item]?.icon, `${id} มีของดรอปพร้อมไอคอน`, d?.drop);
}
ok(mobCountMulOf("sakura-garden") === MOB_COUNT_MUL && mobCountMulOf("khao-rahu") === MOB_COUNT_MUL && MOB_COUNT_MUL === 2, "สวนซากุระคูณ ×2 เหมือนแมพอื่น (2026-11-04)");
const r = room("sakura-garden");
r.spawnMobs();
const mobs = [...(r.mobs as Map<string, any>).values()], per: Record<string, number> = {};
for (const m of mobs) per[m.type] = (per[m.type] ?? 0) + 1;
ok(mobs.length === 129, "ปล่อยมอนจริง 129 ตัว (ผัง 64 ×2 + บอส 1)", mobs.length, per);
ok(per.heavenly_butterfly === 32 && per.floating_stone_turtle === 32 && per.crystal_crane === 32 && per.jade_rabbit === 16 && per.sakura_deer === 16 && per.sakura_golem === 1, "จำนวนต่อชนิด = ผัง ×2 (บอส 1)", per);
{   // หลายกอง: แต่ละกองได้จำนวนตามผัง อยู่ในกองตัวเอง เกิดใหม่กองเดิม
  const M = r.map, parts = M.zones.heavenly_butterfly.parts;
  ok(parts?.length === 2 && M.zones.heavenly_butterfly.count === 16 && !M.zones.jade_rabbit.parts, "ผีเสื้อ 2 กอง รวม 16 · กระต่ายกองเดียว", parts);
  const inPart = (m: any, k: number) => { const z = parts[k]; return m.x >= z.x0 && m.x <= z.x1 && m.y >= z.y0 && m.y <= z.y1; };
  const bf = mobs.filter((m) => m.type === "heavenly_butterfly");
  ok([0, 1].every((k) => bf.filter((m) => m.home === k && inPart(m, k)).length === 16), "แต่ละกองได้ 16 ตัว (ผัง 8 ×2) อยู่ในกองตัวเอง", bf.map((m) => [m.home, m.x, m.y]));
  let bad = 0;
  for (let t = 0; t < 50; t++) for (const m of bf) { r.respawnMob(m, Date.now()); if (!inPart(m, m.home)) bad++; }
  ok(bad === 0, "เกิดใหม่ 50 รอบ: อยู่กองเดิมทุกตัว", bad);
  ok(mobs.every((m) => M.inZone(m.type, m.x, m.y) && M.isWalkable(m.x, m.y)), "ทุกตัวอยู่ในเขต เดินได้");
}
{   // มอนหลุดนอกเขต (ไล่ผู้เล่นออกไปไกล) = เดินกลับเข้ากองตัวเอง
  const M = r.map, m = mobs.find((x) => x.type === "jade_rabbit"), z = M.zones.jade_rabbit;
  let c = null as null | { x: number; y: number };
  for (let y = 0; y < M.H && !c; y++) for (let x = 0; x < M.W && !c; x++) if (M.isWalkable(x, y) && !M.inZone("jade_rabbit", x, y) && Math.abs(x - z.x0) > 6 && Math.abs(x - z.x0) < 20) c = { x, y };
  m.x = c!.x; m.y = c!.y; m.path = [];
  r.wander(m, 1_000);
  const end = m.path[m.path.length - 1];
  ok(!!end && M.inZone("jade_rabbit", end.x, end.y), "หลุดนอกเขต: wander พากลับเข้าเขต", { at: c, end });
}
ok(r.fieldDropMul(mobs.find((m) => m.type === "jade_rabbit")) === 1 / MOB_COUNT_MUL, "ดรอปต่อตัวหาร 1/MOB_COUNT_MUL แบบแมพอื่น");
ok(r.fieldDropMul(mobs.find((m) => m.type === "sakura_golem")) === 1, "บอสไม่หารดรอป");
const k = room("khao-rahu"); k.spawnMobs();
ok(k.fieldDropMul([...k.mobs.values()].find((m: any) => !MOBS[m.type].boss)) === 1 / MOB_COUNT_MUL, "เขาราหูยังหาร 1/MOB_COUNT_MUL");
console.log(`ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
if (fail) process.exit(1);
