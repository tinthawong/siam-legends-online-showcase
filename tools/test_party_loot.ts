// เทสต์ "แบ่งของเท่ากัน" (ผู้ใช้สั่ง 2026-10-19): ปาร์ตี้ loot=random → ของดรอปสุ่มเจ้าของจากสมาชิกในห้องที่อยู่ใกล้ (ไม่สลบ) · killer/ไม่อยู่ปาร์ตี้ = ผู้ฆ่า
// รัน: node tools/run_ts.mjs tools/test_party_loot.ts
import { MapRoom } from "../server/src/MapRoom";
import { getMap } from "../shared/map";
let pass = 0, fail = 0;
const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };
const room = new MapRoom({ getWebSockets: () => [] } as never, { DB: { prepare: () => ({}) } } as never) as unknown as Record<string, any>;
room.map = getMap("ban-pak-ao");
const P = (id: string, x: number, party: any, dead = false) => { const p: Record<string, any> = { id, userId: "u" + id, x, y: 5, dead, party }; room.players.set(id, p); return p; };
const pt = { members: ["ua", "ub", "uc"], rev: 1, loot: "random" };
const a = P("a", 5, pt), b = P("b", 6, pt), c = P("c", 200, pt), d = P("d", 5, pt, true);
void d;
const seen = new Set<string>();
for (let i = 0; i < 300; i++) seen.add(room.lootOwner(a, { x: 5, y: 5 }).id);
// PARTY_EXP_RANGE = Infinity (shared/chatConfig.ts · ผู้ใช้สั่ง 2026-10-26 "แชร์ปาร์ตี้ทั้งแมพไม่ต้องยืนใกล้") → c ที่อยู่ไกลก็ได้ · สลบ/กำลังวาป ยังไม่ได้
ok(seen.has("a") && seen.has("b") && seen.has("c") && !seen.has("d"), "สุ่มระหว่างสมาชิกในแมพ (a,b,c แม้ไกล) · สลบ ไม่ได้", [...seen]);
c.warping = true;
const seenW = new Set<string>();
for (let i = 0; i < 300; i++) seenW.add(room.lootOwner(a, { x: 5, y: 5 }).id);
ok(seenW.has("a") && seenW.has("b") && !seenW.has("c") && !seenW.has("d"), "สมาชิกที่กำลังวาป ไม่ได้", [...seenW]);
c.warping = false;
a.party = { ...pt, loot: "killer" };
ok([...Array(50)].every(() => room.lootOwner(a, { x: 5, y: 5 }).id === "a"), "ตั้งของเป็นของผู้ฆ่า = ผู้ฆ่าทุกครั้ง");
a.party = null;
ok(room.lootOwner(a, { x: 5, y: 5 }).id === "a", "ไม่อยู่ปาร์ตี้ = ผู้ฆ่า");
void b; void c;
console.log(`ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
