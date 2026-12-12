// เทสต์ล็อบบี้ดันเจี้ยน (ผู้ใช้สั่ง 2026-10-19): แมพอยู่ใน MAPS · ทางออกกลับนครสุวรรณ (entry dungeon) · ประตูดันเจี้ยนยังไม่เปิด · คุย NPC นำทาง → วาปไปล็อบบี้
// รัน: node tools/run_ts.mjs tools/test_dungeon_lobby.ts
import { addPlayer, makeRoom, type R } from "./status_harness";
import { MAPS, getMap } from "../shared/map";
import { zoneOfMap } from "../shared/worldmap";

let pass = 0, fail = 0;
const ok = (c: boolean, name: string, info?: unknown) => { if (c) pass++; else { fail++; console.log("  ✗", name, info ?? ""); } };
const L = MAPS["dungeon-lobby"];
ok(!!L && L.W === 48 && L.H === 32, "แมพ dungeon-lobby 48×32 อยู่ใน MAPS");
ok(L.exits.some((e) => e.to === "nakhon-suwan" && e.entry === "dungeon") && !!MAPS["nakhon-suwan"].entries["dungeon"], "ทางออกกลับนครสุวรรณ → จุดเข้า dungeon มีจริง");
ok(L.exits.some((e) => e.to === "dungeon-1") && !MAPS["dungeon-1"], "ประตูดันเจี้ยน (dungeon-1) ยังไม่เปิด");
ok(L.isWalkable(L.entries["south"].x, L.entries["south"].y), "จุดเข้า south เดินได้");
ok(zoneOfMap("dungeon-lobby")?.id === "city", "แผนที่โลก: ล็อบบี้อยู่โซนนครสุวรรณ");
ok(!MAPS["nakhon-suwan"].npcPos["npc_dungeon_guide"], "นครสุวรรณไม่มีผู้นำทางดันเจี้ยนแล้ว (ผู้ใช้สั่งเอาออก 2026-11-02 · เข้าล็อบบี้จากปุ่มดันเจี้ยนในเมนู)");
for (const id of ["npc_dungeon_keeper", "npc_lobby_potion", "npc_lobby_smith"]) { const q = L.npcPos[id]; ok(!!q && L.isWalkable(q.x, q.y + 1), `NPC ${id} อยู่ในล็อบบี้ (ช่องหน้าเดินได้)`, q); }
{
  const room = makeRoom(); room.map = getMap("dungeon-lobby");
  const q = L.npcPos["npc_lobby_potion"], me = addPlayer(room, "p2", { x: q.x, y: q.y + 1 });
  room.openDialog(me.p, "npc_lobby_potion");
  const d = me.log.find((x: R) => x.t === "shop_open");
  ok(d?.npc === "npc_potion" && (me.p.remoteShopUntil ?? 0) > Date.now(), "คุยแม่ค้ายาล็อบบี้ → เปิดร้านแม่ค้ายา", d);
}
ok((L.dummyCells?.length ?? 0) === 3 && !!L.zones["training_dummy"], "หุ่นซ้อม 3 ตัวในล็อบบี้ (แทนหุ่นไม้)", L.dummyCells);
{
  const room = makeRoom(); room.map = getMap("nakhon-suwan");
  const g = MAPS["nakhon-suwan"].spawn, me = addPlayer(room, "p3", { x: g.x, y: g.y });
  await room.webSocketMessage(me.p.ws, JSON.stringify({ t: "dg_lobby" }));
  await new Promise((r) => setTimeout(r, 50));
  ok(me.log.find((x: R) => x.t === "warp")?.map === "dungeon-lobby", "ปุ่มหน้าต่างดันเจี้ยนนอกล็อบบี้ (dg_lobby) → วาปไปล็อบบี้");
}
console.log(`ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
