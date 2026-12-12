// แสดง DEF/MDEF รวมของที่สวม: ค่าดิบรวม (ลด %) + เสริม · DEF ดิบเข้าสูตร defPctAtLevel ตั้งแต่ 2026-10-26
import { EQUIP, defPctAtLevel, gearOf } from "../shared/equipment";
import { derive, newStats } from "../shared/game";
import { format } from "../client/src/ui/statWindow";
let pass = 0, fail = 0;
const ok = (c: boolean, n: string, x?: unknown) => { if (c) pass++; else { fail++; console.log("  ✗", n, x ?? ""); } };
const withDef = Object.values(EQUIP).filter((e) => (e as { def?: number }).def).slice(0, 2);
const slots = withDef.map((e) => e.slot);
const g = gearOf(Object.fromEntries(slots.map((s, i) => [s === slots[0] && i ? "acc1" : s, withDef[i].item])) as never);
ok(!!g.rawDef && g.rawDef > 0, "มีค่า DEF ดิบรวม", g.rawDef);
const st = newStats(), d = derive(10, st, g), d0 = derive(10, st, { ...g, rawDef: undefined, rawMdef: undefined });
// DEF ดิบเข้าสูตรแล้ว (ผู้ใช้เลือก 2026-10-26 defPctAtLevel: 60 × DEF ÷ (DEF + 20 × เลเวล) · game.ts derive) — เดิม rawDef แสดงผลอย่างเดียว
ok(d.defPct === defPctAtLevel(g.rawDef!, g.defFlat ?? 0, 10) && d0.defPct === g.defPct, "DEF%: มี DEF ดิบ = defPctAtLevel ตามเลเวล · ไม่มี = gear.defPct เดิม", [d.defPct, d0.defPct]);
ok(d.defBonus === d0.defBonus && d.mdefPct === d0.mdefPct, "DEF เสริม / MDEF% ไม่เปลี่ยนตาม rawDef");
const t = format("DEF", d, d.maxHp, d.maxSp).text;
ok(t.startsWith(`${g.rawDef} (−${d.defPct}%)`) && t.endsWith(`+ ${d.defBonus}`), "ข้อความ DEF: ดิบ (−%) + เสริม", t);
const none = derive(10, st), tn = format("DEF", none, none.maxHp, none.maxSp).text;
ok(tn === `${none.defPct} + ${none.defBonus}`, "ไม่มีของสวม = รูปแบบเดิม", tn);
console.log(`ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
if (fail) process.exit(1);
