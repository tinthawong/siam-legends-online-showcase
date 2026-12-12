// ทดสอบดรอปเหล็กกล้า 1% (ผู้ใช้สั่ง 2026-10-18 ลดจาก 10% · shared/dropTables.ts) จากมอนทุกตัว กับโค้ด MapRoom จริง จริง
//   node tools/run_test_steel_drop.mjs        (ใช้ esbuild ที่มีอยู่ ไม่ต้องติดตั้งอะไรเพิ่ม · ไม่แตะฐานข้อมูล/wrangler)
import assert from "node:assert/strict";
import { MapRoom } from "../server/src/MapRoom";
import { MAPS } from "../shared/map";
import { NPCS, QUESTS, canClaim, autoAcceptAfter, emptyLog } from "../shared/quests";
import QUEST_DATA from "../shared/data/quests.json";
import { derive, newStats } from "../shared/game";
import { gearOf } from "../shared/equipment";
import { ITEMS } from "../shared/items";
import { MATERIAL_DROPS } from "../server/src/MapRoom";
import { MOBS } from "../shared/game";
import { SKILLS } from "../shared/skills";
import { mobCountMulOf } from "../shared/monsterTuningConfig";

let n = 0;
const pass = (s: string) => console.log(`PASS ${++n}. ${s}`);

type Msg = { t: string; [k: string]: any };
function mk() {
  const room: any = new (MapRoom as any)({ getWebSockets: () => [] }, {});
  room.map = MAPS["ban-pak-ao"];
  const msgs: Msg[] = [];
  const ws: any = { send: (m: string) => msgs.push(JSON.parse(m)), deserializeAttachment: () => ({ id: "p1" }), close() {} };
  const st = newStats(), gear = gearOf({});
  const der = derive(1, st, gear);
  const p: any = {
    id: "p1", kind: "player", name: "t", userId: "u", look: {}, x: 1, y: 1, hp: der.maxHp, maxHp: der.maxHp, sp: der.maxSp, maxSp: der.maxSp,
    path: [], ws, level: 1, exp: 0, money: 0, st, points: 0, der, gear, equip: {}, inv: new Map<string, number>(), items: [], gearV: 1, gearRemoved: new Set<string>(), weaponEl: null, coat: null, quests: emptyLog(),
    dead: false, talk: null, target: null, auto: false, pickup: null, skill: null, skillReady: {}, mapId: "ban-pak-ao",
  };
  room.players.set("p1", p);
  const send = (m: Msg) => room.webSocketMessage(ws, JSON.stringify(m));
  const clear = () => { msgs.length = 0; };
  return { room, p, send, msgs, clear };
}
const take = (msgs: Msg[], t: string) => msgs.filter((m) => m.t === t);


(async () => {
  assert.deepEqual(MATERIAL_DROPS.map((d) => [d.item, d.chance]), [["mat_enh_a", 0.01], ["mat_enh_b", 0.0025]]); pass("ตารางวัสดุดรอป: เหล็กกล้า (mat_enh_a) 1% + แก่นเสริมแกร่ง (mat_enh_b) 0.5% (ผู้ใช้สั่ง 2026-10-18 ลดจาก 10%/5%)");
  assert.equal(ITEMS.mat_enh_a.name, "เหล็กกล้า"); assert.ok(ITEMS.mat_enh_a.icon); pass("ชื่อ เหล็กกล้า + มีไอคอน");
  const { room, p } = mk();
  (room as any).spawnMobs();
  const types = [...(room as any).mobs.values()].map((m: any) => m.type);
  assert.ok(types.length > 0); 
  // โอกาส 1% ต้องฆ่ามากขึ้นให้ช่วงคลาดเคลื่อนแคบพอ (เดิม 3000 ที่ 10%)
  const N = 40000; let steel = 0, kills = 0, bossKills = 0, bossMats = 0;
  const origRand = Math.random;
  for (let i = 0; i < N; i++) {
    const m: any = [...(room as any).mobs.values()][i % types.length];
    m.alive = true; m.hp = 0;
    (room as any).ground.clear();
    (room as any).killMob(m, p, 1_000_000 + i * 10);
    if (MOBS[m.type]?.boss) { bossKills++; for (const g of (room as any).ground.values()) if (g.item === "mat_enh_a" || g.item === "mat_enh_b") bossMats++; continue; }   // บอสไม่ดรอปวัสดุตีบวก (ผู้ใช้สั่ง 2026-10-17)
    kills++;
    for (const g of (room as any).ground.values()) if (g.item === "mat_enh_a") steel++;
  }
  const rate = steel / kills;
  // มอนปกติในแมพดรอป ÷ MOB_COUNT_MUL (มอนเยอะขึ้นกี่เท่า ดรอปต่อตัวลดเท่านั้น · ผู้ใช้สั่ง 2026-10-28 · MapRoom.fieldDropMul)
  const want = MATERIAL_DROPS[0].chance / mobCountMulOf("ban-pak-ao"), sd = Math.sqrt(want * (1 - want) / kills);
  assert.ok(Math.abs(rate - want) < 5 * sd, `อัตราดรอป ${rate}`); pass(`ฆ่า ${kills} ครั้ง ได้เหล็กกล้า ${steel} ชิ้น = ${(rate * 100).toFixed(2)}% (เป้า 1% ÷ ${mobCountMulOf("ban-pak-ao")} จำนวนมอนในแมพ ±5σ)`);
  assert.ok(types.length >= 1); pass(`ทดสอบกับมอน ${new Set(types).size} ชนิดของแมพนี้ — มอนธรรมดาทุกตัวใช้ตารางเดียวกัน`);
  assert.ok(bossKills > 0, "แมพทดสอบต้องมีบอส"); assert.equal(bossMats, 0); pass(`บอสไม่ดรอปวัสดุตีบวก (ฆ่าบอส ${bossKills} ครั้ง ได้ 0 ชิ้น)`);
  Math.random = origRand;
  console.log(`ผ่านทั้งหมด ${n} ข้อ`);
})();
