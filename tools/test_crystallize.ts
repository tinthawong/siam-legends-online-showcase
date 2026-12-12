// เทสต์ผลึกศิลา = โล่ปาร์ตี้ (ผู้ใช้สั่ง 2026-11-16 "ทำให้มีผล") · MapRoom.crystalShield / crystalIn · รัน: node tools/run_ts.mjs tools/test_crystallize.ts
import { MapRoom } from "../server/src/MapRoom";
import { getMap } from "../shared/map";
import { CRYSTALLIZE_CD_MS, CRYSTALLIZE_RADIUS, CRYSTALLIZE_SHIELD_MS, CRYSTALLIZE_SHIELD_PCT } from "../shared/elementConfig";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };
const group = (s: string) => console.log(`• ${s}`);

type R = { players: Map<string, any>; map: any; crystalShield(p: any, now: number): void; crystalIn(q: any, dmg: number, now: number): number };
const room = new MapRoom({ getWebSockets: () => [] } as never, { CHAT_HUB: { idFromName: () => "w", get: () => new Proxy({}, { get: () => () => Promise.resolve() }) } } as never) as unknown as R;
room.map = getMap("ban-pak-ao");
const P = (id: string, x: number, maxHp: number, party: string[] | null) => ({ id, userId: `u-${id}`, x, y: 10, hp: maxHp, maxHp, dead: false, party: party ? { members: party, rev: 1 } : undefined });
const T = 1_000_000;

group("ผู้จุดคนเดียว (ไม่มีปาร์ตี้)");
{
  room.players = new Map();
  const a = P("a", 10, 10_000, null); room.players.set("a", a);
  room.crystalShield(a, T);
  ok(a.crystal?.amt === Math.round(10_000 * CRYSTALLIZE_SHIELD_PCT) && a.crystal?.until === T + CRYSTALLIZE_SHIELD_MS, "ได้โล่ % ของ MaxHP ตัวเอง", a.crystal);
  ok(room.crystalIn(a, 300, T + 100) === 0 && a.crystal.amt === 700, "ดาเมจน้อยกว่าโล่ = โดน 0 โล่ลดลง");
  ok(room.crystalIn(a, 1000, T + 200) === 300 && a.crystal === undefined, "ดาเมจเกินโล่ = ทะลุส่วนที่เกิน โล่หมด");
  room.crystalShield(a, T + 500);
  ok(a.crystal === undefined, `จุดซ้ำก่อนพ้นคูลดาวน์ ${CRYSTALLIZE_CD_MS / 1000} วิ = ไม่ได้โล่`);
  room.crystalShield(a, T + CRYSTALLIZE_CD_MS);
  ok(a.crystal?.amt === 1000, "พ้นคูลดาวน์ = จุดได้อีก");
  ok(room.crystalIn(a, 500, T + CRYSTALLIZE_CD_MS + CRYSTALLIZE_SHIELD_MS) === 500 && a.crystal === undefined, "โล่หมดเวลา = ไม่ดูดซับ");
}

group("เพื่อนปาร์ตี้ในรัศมีได้ · นอกรัศมี/คนนอกปาร์ตี้/คนสลบไม่ได้");
{
  room.players = new Map();
  const mem = ["u-a", "u-b", "u-c", "u-d"];
  const a = P("a", 10, 10_000, mem), b = P("b", 10 + CRYSTALLIZE_RADIUS, 20_000, mem), c = P("c", 10 + CRYSTALLIZE_RADIUS + 1, 20_000, mem), d = { ...P("d", 11, 20_000, mem), dead: true }, e = P("e", 11, 20_000, null);
  for (const q of [a, b, c, d, e]) room.players.set(q.id, q);
  room.crystalShield(a, T);
  ok(a.crystal?.amt === 1000, "ผู้จุดได้");
  ok(b.crystal?.amt === 2000, "เพื่อนในรัศมีได้ตาม MaxHP ของตัวเอง", b.crystal);
  ok(c.crystal === undefined, "เพื่อนนอกรัศมีไม่ได้");
  ok(d.crystal === undefined, "เพื่อนที่สลบไม่ได้");
  ok(e.crystal === undefined, "คนนอกปาร์ตี้ไม่ได้");
  // เพื่อนอีกคนจุดซ้อน: ไม่บวกกัน เอาค่าที่มากกว่า + ต่อเวลา
  b.crystal.amt = 500;
  room.crystalShield(b, T + 1000);
  ok(b.crystal.amt === 2000 && b.crystal.until === T + 1000 + CRYSTALLIZE_SHIELD_MS, "ได้ใหม่ = ค่าที่มากกว่า + ต่อเวลา (ไม่ซ้อน)", b.crystal);
  ok(a.crystal.amt === 1000, "ไม่บวกทบของผู้จุดคนแรก");
}

console.log(`ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
if (fail) process.exit(1);
