// เทสต์กิจกรรม CBT แจกของตามเลเวล (ผู้ใช้สั่ง 2026-10-21) + หลอด EXP ×3
// รัน: node <runt.mjs> tools/test_cbt_event.ts
import { MapRoom } from "../server/src/MapRoom";
import { getMap } from "../shared/map";
import { derive, expLevelMult, expToNext, newStats } from "../shared/game";
import { NO_GEAR } from "../shared/equipment";
import { CBT_LEVEL_REWARDS, parseCbt } from "../shared/cbtEvent";
import { parseLog } from "../shared/quests";
import LEVELS from "../shared/data/levels.json";
let pass = 0, fail = 0;
const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };
ok(CBT_LEVEL_REWARDS.length === 10 && CBT_LEVEL_REWARDS[0].lv === 10 && CBT_LEVEL_REWARDS[9].lv === 100, "10 ขั้น Lv10–100");
ok(CBT_LEVEL_REWARDS.every((r) => r.money === r.lv * 100 && r.money <= 10_000), "เบี้ย = เลเวล × 100 ไม่เกิน 10,000");
ok(CBT_LEVEL_REWARDS.find((r) => r.lv === 30)!.items[0].item === "potion_red_cb" && CBT_LEVEL_REWARDS.find((r) => r.lv === 40)!.items[0].item === "potion_red_mid_cb" && CBT_LEVEL_REWARDS.find((r) => r.lv === 70)!.items[1].item === "potion_sky_big_cb", "ยาเล็ก/กลาง/ใหญ่ตามช่วง");
ok(JSON.stringify(parseCbt([10, 10, 25, "x", 20])) === "[10,20]" && parseCbt(null) === undefined, "อ่านค่าที่รับแล้ว: ตัดซ้ำ/ค่าเสีย");
ok(JSON.stringify(parseLog(JSON.stringify({ active: {}, done: [], cbt: [10, 20] })).cbt) === "[10,20]", "quests.cbt บันทึก/อ่านกลับได้");
ok(expLevelMult(30, 16) === 1 && expLevelMult(30, 15) === 0.25 && expLevelMult(30, 50) === 0.25 && expLevelMult(30, 51) === 0 && expLevelMult(30, 9) === 0, "EXP ตามเลเวลห่าง: <15 เต็ม · 15–20 = 25% · >20 = 0");
const L = LEVELS.expToNext as number[];
ok(expToNext(10) === L[9] && expToNext(29) === L[28] && expToNext(30) === L[29] * 2 && expToNext(59) === L[58] * 2 && expToNext(60) === L[59] * 3 && expToNext(149) === L[148] * 3 && expToNext(150) === L[149] * 9 && expToNext(200) === L[199] * 30 && expToNext(225) === L[224] * 45, "หลอด EXP (2026-11-02): Lv1–29 ×1 · 30–59 ×2 · 60–149 ×3 · 150–199 ×9 · 200–224 ×30 · 225+ ×45");

const mkSt = (): any => ({ bind: () => mkSt(), first: async () => null, all: async () => ({ results: [] }), run: async () => ({}) });
const room = new MapRoom({ getWebSockets: () => [] } as never, { DB: { prepare: () => mkSt(), batch: async () => [] } } as never) as unknown as Record<string, any>;
room.map = getMap("ban-pak-ao");
const st = newStats(), der = derive(25, st, NO_GEAR), log: any[] = [];
const p: Record<string, any> = { id: "p", kind: "player", name: "t", userId: "u1", x: 5, y: 5, hp: der.maxHp, maxHp: der.maxHp, sp: der.maxSp, maxSp: der.maxSp, level: 25, dead: false,
  ws: { send: (s: string) => log.push(...[].concat(JSON.parse(s))) }, der, st, points: 0, gear: NO_GEAR, money: 0, quests: { active: {}, done: [] }, inv: new Map(), items: [], equip: {}, exp: 0, path: [], target: null, auto: false, skillReady: {}, party: null, dashEndAt: 0, cls: null };
room.players.set("p", p);
room.cbtClaim(p, 10);
ok(p.money === 1000 && p.inv.get("potion_red") === 30 && p.inv.get("potion_sky") === 30 && JSON.stringify(p.quests.cbt) === "[10]", "Lv25 รับขั้น 10 ได้", [p.money, [...p.inv]]);
room.cbtClaim(p, 10);
ok(p.money === 1000, "รับซ้ำไม่ได้");
room.cbtClaim(p, 30);
ok(p.money === 1000 && !p.quests.cbt.includes(30), "ยังไม่ถึง Lv30 = รับไม่ได้");
room.cbtClaim(p, 20); room.cbtClaim(p, 15); room.cbtClaim(p, "20");
ok(p.money === 3000 && JSON.stringify(p.quests.cbt) === "[10,20]", "ขั้น 20 ได้ · เลขที่ไม่ใช่ขั้น/ข้อความ = ไม่ทำอะไร", [p.money, p.quests.cbt]);
console.log(`ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
