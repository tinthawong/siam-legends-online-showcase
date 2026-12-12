// เทสต์สวม/ถอดปีกกาชาจากกระเป๋า (ผู้ใช้แจ้ง 2026-10-21: กดถอดแล้วถอดไม่ได้)
// รัน: node <runt.mjs> tools/test_wing_toggle.ts
import { MapRoom } from "../server/src/MapRoom";
import { getMap } from "../shared/map";
import { derive, newStats } from "../shared/game";
import { NO_GEAR } from "../shared/equipment";
let pass = 0, fail = 0;
const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };
const mkSt = (): any => ({ bind: () => mkSt(), first: async () => null, all: async () => ({ results: [] }), run: async () => ({}) });
const room = new MapRoom({ getWebSockets: () => [] } as never, { DB: { prepare: () => mkSt(), batch: async () => [] } } as never) as unknown as Record<string, any>;
room.map = getMap("ban-pak-ao");
const st = newStats(), der = derive(40, st, NO_GEAR), log: any[] = [];
const p: Record<string, any> = { id: "p", kind: "player", name: "t", userId: "u1", x: 5, y: 5, hp: der.maxHp, maxHp: der.maxHp, sp: der.maxSp, maxSp: der.maxSp, level: 40, dead: false,
  ws: { send: (s: string) => log.push(...[].concat(JSON.parse(s))) }, der, st, points: 0, gear: NO_GEAR, money: 0, quests: { active: {}, done: [] },
  inv: new Map([["wing_kinnari_item", 1], ["wing_hamsa_item", 1]]), items: [], equip: {}, exp: 0, path: [], target: null, auto: false, skillReady: {}, party: null, dashEndAt: 0, cls: null, skl: null };
room.players.set("p", p);
const use = (item: string) => { log.length = 0; room.toggleWing(p, item); };
use("wing_kinnari_item");
ok(p.wingKind === "kinnari", "กดครั้งแรก = สวม", p.wingKind);
use("wing_kinnari_item");
ok(!p.wingKind && p.quests.wingSel === "off", "กดซ้ำ = ถอด", [p.wingKind, p.quests.wingSel]);
use("wing_hamsa_item"); use("wing_kinnari_item");
ok(p.wingKind === "kinnari", "สลับปีกกาชาอีกใบ", p.wingKind);
{   // ปีกกาชาชุด v2 (2026-11-01): สวมได้แบบเดียวกัน · HP สูงสุด +5% (ไม่ใช่ทุกสเตตัส +1 ตามค่าตัวอย่างในแพ็ก) · ปีกลิมิเต็ดยังสวมได้ + HP +5% เท่ากัน
  p.inv.set("wing_v2_thunder_item", 1); p.inv.set("wing_garuda_item", 1);
  use("wing_kinnari_item");   // ถอด
  const base = p.maxHp, stBase = JSON.stringify(p.st);
  use("wing_v2_thunder_item");
  ok(p.wingKind === "v2_thunder" && p.maxHp > base && Math.abs(p.maxHp - base * 1.10) <= 1, "สวมปีก v2 ตำนาน = HP สูงสุด +10%", [p.wingKind, base, p.maxHp]);
  ok(JSON.stringify(p.st) === stBase && log.some((m) => m.t === "wing" && m.kind === "v2_thunder"), "ปีก v2 ไม่เพิ่มค่าสเตตัส · บอกทุกคนในแมพ");
  { const st0 = p.st, big = { ...p.st, str: 90, int: 90 }; const ref = derive(p.level, big, { ...p.gear, atkPct: (p.gear.atkPct ?? 0) + 10, matkPct: (p.gear.matkPct ?? 0) + 10 }), base0 = derive(p.level, big, p.gear);
    p.st = big; room.recalc(p, Date.now());
    ok(p.der.atk === ref.atk && p.der.matkMax === ref.matkMax && ref.atk > base0.atk && ref.matkMax > base0.matkMax, "ปีกตำนาน ATK/MATK +10%", [base0.atk, p.der.atk, ref.atk, base0.matkMax, p.der.matkMax]); p.st = st0; room.recalc(p, Date.now()); }
  const v2Hp = p.maxHp;
  use("wing_garuda_item");
  ok(p.wingKind === "garuda" && p.maxHp === v2Hp, "ปีกลิมิเต็ด (ครุฑ ตำนาน) ยังสวมได้ HP +10% เท่ากัน", [p.wingKind, p.maxHp]);
  p.inv.set("wing_v2_crystal_item", 1); p.inv.set("wing_v2_leaf_item", 1);
  use("wing_v2_crystal_item");
  ok(p.wingKind === "v2_crystal" && Math.abs(p.maxHp - base * 1.05) <= 1, "ปีกม่วง (มหากาพย์) HP +5% · สลับจากตำนานแล้วคิดใหม่", [base, p.maxHp]);
  use("wing_v2_leaf_item");
  ok(p.wingKind === "v2_leaf" && Math.abs(p.maxHp - base * 1.03) <= 1, "ปีกฟ้า (หายาก) HP +3%", [base, p.maxHp]);
  use("wing_v2_leaf_item");
  ok(!p.wingKind && p.maxHp === base, "ถอด = HP กลับค่าเดิม", p.maxHp);
}
console.log(`ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
