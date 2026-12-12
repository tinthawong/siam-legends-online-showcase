// พลังรบ (quests.pw) ไม่ลดเองเมื่ออยู่ช่อง PK/ลานประลอง (ผู้เล่นแจ้ง 2026-12-02: นักดาบคู่ Lv266 อุปกรณ์เท่าเดิมแต่พลังรบลดเอง ต้องถอดใส่ของ+เข้าเกมใหม่)
// สาเหตุ: recalc ในช่อง PK นอกเมือง/ลานประลองคิดจุติครึ่งเดียว + เซ็ต T+ ค่าก่อนยก แล้วบันทึกลง quests.pw → อันดับ/โปรไฟล์อ่านค่าที่ลดแล้ว
// รัน: node tools/run_test_puroi.mjs tools/test_power_pk.ts
import { MapRoom } from "../server/src/MapRoom";
import { getMap } from "../shared/map";
import { emptyLog } from "../shared/quests";
import { PK_CHANNEL } from "../shared/channelConfig";
import { ARENA_MAP } from "../shared/arenaConfig";

let pass = 0, fail = 0;
const ok = (c: unknown, name: string, extra?: unknown) => { if (c) pass++; else { fail++; console.log("  ✗", name, extra === undefined ? "" : JSON.stringify(extra).slice(0, 400)); } };

const env = { DB: { prepare: () => ({ bind: () => ({ run: async () => ({ meta: { changes: 1 } }), first: async () => null, all: async () => ({ results: [] }) }) }), batch: async () => [] } };
function mk(map: string, ch: number) {
  const room = new MapRoom({ getWebSockets: () => [] } as never, env as never) as unknown as Record<string, any>;
  room.map = getMap(map); room.channel = ch;
  room.send = () => {}; room.broadcast = () => {};
  return room;
}
const mkP = (): any => ({ id: "s", kind: "player", userId: "u-s", name: "s", level: 266, exp: 0, points: 0, money: 0, x: 10, y: 10, hp: 1, maxHp: 1, sp: 1, maxSp: 1, dead: false,
  quests: { ...emptyLog(), rb: 1 }, items: [], inv: new Map(), path: [], gearRemoved: new Set(), mall: null, st: { str: 90, agi: 60, vit: 60, int: 5, dex: 60, luk: 20 },
  gear: { atk: 300, matk: 0, maxHp: 2000, bonus: {} }, cls: "twinblade", fx: [], cardMods: null });

{
  const p = mkP();
  mk("peat", 1).recalc(p);
  const pw = p.quests.pw, hp = p.maxHp;
  ok(pw > 0, "ช่องปกติ: บันทึกพลังรบ", pw);

  const pk = mk("peat", PK_CHANNEL);
  pk.recalc(p);
  ok(p.maxHp < hp, "ช่อง PK นอกเมือง: ค่าสู้จริงยังลดตามกติกา (จุติครึ่ง)", { hp, pk: p.maxHp });
  ok(p.quests.pw === pw, "ช่อง PK นอกเมือง: พลังรบที่บันทึกไม่ลด", { pw, now: p.quests.pw });
  for (let i = 0; i < 5; i++) pk.recalc(p);
  ok(p.quests.pw === pw, "คิดค่าใหม่ซ้ำในช่อง PK (ใส่บัฟ/ถอดของ/เวลาผ่าน) พลังรบยังเท่าเดิม", p.quests.pw);

  const ar = mk(ARENA_MAP, 1);
  ar.recalc(p);
  ok(p.quests.pw === pw, "ลานประลอง: พลังรบไม่ลด", p.quests.pw);

  const town = mk("nakhon-suwan", PK_CHANNEL);
  town.recalc(p);
  ok(p.quests.pw === pw && p.maxHp === hp, "เมืองหลักในช่อง PK (ไม่ลดจุติ) = ค่าเต็ม ตรงกับช่องปกติ", { pw: p.quests.pw, hp: p.maxHp });

  // ใส่ของเพิ่มในเมือง → พลังรบอัปเดต
  p.gear = { ...p.gear, atk: 600 };
  town.recalc(p);
  ok(p.quests.pw > pw, "ของดีขึ้น (นอกช่อง PK) = พลังรบขึ้นตาม", { pw, now: p.quests.pw });
}

console.log(`\nพลังรบช่อง PK: ผ่าน ${pass} ไม่ผ่าน ${fail}`);
if (fail) process.exit(1);
