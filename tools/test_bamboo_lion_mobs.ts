// มอนป่าไผ่สิงห์หิน (ผู้ใช้กำหนด 2026-11-04): mob085–090 Lv250–265 · 8 ตัว/เขต + บอส 1 ตามผัง · คูณ MOB_COUNT_MUL ×2 แบบแมพอื่น (ผู้ใช้สั่ง 2026-11-04 · บอสไม่คูณ) · วัตถุดิบประจำมอนพร้อมไอคอน ขายแม่ค้ายาได้
import { MapRoom } from "../server/src/MapRoom";
import { getMap, MAPS } from "../shared/map";
import { MOBS } from "../shared/game";
import { mobCountMulOf, MOB_COUNT_MUL } from "../shared/monsterTuningConfig";
import { ITEMS } from "../shared/items";
import { sellPriceOf } from "../shared/lootSell";
import MONS from "../shared/data/monsters.json";
import { tunedAtkAt } from "../shared/monsterTuning";
import { FIERCE_ATK_MUL, FIERCE_BOSS_ATK_MUL, FIERCE_HIT_MUL, FIERCE_MAPS } from "../shared/monsterTuningConfig";
import { aggroRangeOf, chaseRangeOf } from "../shared/aggroConfig";

let pass = 0, fail = 0;
const ok = (c: boolean, m: string, ...x: unknown[]) => { if (c) pass++; else { fail++; console.log("  ✗", m, ...x); } };
const room = (id: string) => { const r = new MapRoom({ getWebSockets: () => [] } as never, {} as never) as unknown as Record<string, any>; r.map = getMap(id); r.broadcast = () => {}; return r; };

const WANT: [string, number, boolean][] = [["bamboo_leopard", 250, false], ["bamboo_stone_ape", 253, false], ["jade_bamboo_viper", 256, false], ["bamboo_stone_tortoise", 259, false], ["emerald_bamboo_stag", 262, false], ["emperor_stone_lion", 265, true]];
for (const [id, lv, boss] of WANT) {
  const d = MOBS[id];
  ok(!!d && d.level === lv && !!d.boss === boss, `${id} Lv${lv}${boss ? " บอส" : ""}`, d?.level);
  ok(!!d?.drop && !!ITEMS[d.drop.item]?.icon && ITEMS[d.drop.item].kind === "material" && (sellPriceOf(d.drop.item) ?? 0) > 0, `${id} มีวัตถุดิบดรอปพร้อมไอคอน ขายได้`, d?.drop);
}
ok(mobCountMulOf("bamboo-lion") === MOB_COUNT_MUL && MOB_COUNT_MUL === 2, "ป่าไผ่คูณจำนวนมอน ×2 แบบแมพอื่น (2026-11-04)");
ok(MAPS["sakura-garden"].exits.some((e) => e.to === "bamboo-lion" && e.entry === "west") && MAPS["bamboo-lion"].exits.some((e) => e.to === "sakura-garden" && e.entry === "east"), "สวนซากุระ ↔ ป่าไผ่ เชื่อมกัน");
const r = room("bamboo-lion");
r.spawnMobs();
const mobs = [...(r.mobs as Map<string, any>).values()], per: Record<string, number> = {};
for (const m of mobs) per[m.type] = (per[m.type] ?? 0) + 1;
ok(mobs.length === 129, "ปล่อยมอนจริง 129 ตัว (ผัง 64 ×2 + บอส 1)", mobs.length, per);
ok(per.bamboo_leopard === 32 && per.bamboo_stone_ape === 16 && per.jade_bamboo_viper === 32 && per.bamboo_stone_tortoise === 32 && per.emerald_bamboo_stag === 16 && per.emperor_stone_lion === 1, "จำนวนต่อชนิด = ผัง ×2 (บอส 1)", per);
const M = r.map;
for (const t of ["bamboo_leopard", "jade_bamboo_viper", "bamboo_stone_tortoise"]) {
  const parts = M.zones[t].parts;
  ok(parts?.length === 2 && [0, 1].every((k) => mobs.filter((m) => m.type === t && m.home === k).length === 16), `${t}: 2 เขต เขตละ 16 (ผัง 8 ×2)`, parts);
}
ok(mobs.every((m) => M.inZone(m.type, m.x, m.y) && M.isWalkable(m.x, m.y)), "ทุกตัวอยู่ในเขต เดินได้");
// มอนโหด (ผู้ใช้สั่ง 2026-11-17): ป่าไผ่ตีก่อน + ATK ×8 (บอส ×5) HIT ×1.5 · สวนซากุระ/แมพอื่นเหมือนเดิม
{
  const raw = (id: string) => (MONS as { id: string; atk: number; hit: number }[]).find((x) => x.id === id)!;
  const plain = (id: string) => Math.max(1, Math.round(tunedAtkAt(raw(id).atk, MOBS[id === "mob090" ? "emperor_stone_lion" : "bamboo_leopard"].level!)));
  const L = MOBS.bamboo_leopard, B = MOBS.emperor_stone_lion, S = MOBS.sakura_deer;
  ok(L.fierce === true && B.fierce === true && !S.fierce && !MOBS.rahu_asura.fierce, "มอนโหด: เฉพาะป่าไผ่ (ซากุระ/เขาราหูไม่โหด)");
  ok(L.atk === Math.round(plain("mob085") * FIERCE_ATK_MUL) && B.atk === Math.round(plain("mob090") * FIERCE_BOSS_ATK_MUL), "ATK ×8 (บอส ×5)", L.atk, B.atk);
  ok(L.hit === Math.round(raw("mob085").hit * FIERCE_HIT_MUL) && S.hit === raw("mob083").hit, "HIT ×1.5 เฉพาะมอนโหด", L.hit, S.hit);
  ok(aggroRangeOf("bamboo-lion", L) === 3 && aggroRangeOf("bamboo-lion", B) === 5 && aggroRangeOf("sakura-garden", S) === 0, "ป่าไผ่ตีก่อน 3 ช่อง (บอส 5) · ซากุระไม่ตีก่อน");
  ok(chaseRangeOf("bamboo-lion", L, 8) === 6 && chaseRangeOf("bamboo-lion", B, 8) === 6, "ไล่ 6 ช่อง");
  ok(FIERCE_MAPS.has("ป่าไผ่สิงห์หิน") && !FIERCE_MAPS.has("สวนซากุระทิพย์"), "รายชื่อแมพโหดเริ่มที่ป่าไผ่");
  const rm = room("bamboo-lion"); rm.spawnMobs();
  const m = [...(rm.mobs as Map<string, any>).values()].find((x) => x.type === "bamboo_leopard")!;
  rm.players.set("p", { id: "p", x: m.x + 2, y: m.y, dead: false, warping: false });
  ok(rm.aggroScan(m, 1_000_000) === true && m.aggro === "p", "เดินผ่านใกล้ 2 ช่อง = มอนเข้าตีเอง");
}
console.log(`ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
if (fail) process.exit(1);
