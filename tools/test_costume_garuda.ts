// เทสต์สกินชุดครุฑ (ผู้ใช้สั่ง 2026-10-22): ขายมอล 2,000 ทอง · ใส่/ถอดจากกระเป๋า · ใส่ได้เฉพาะดาบคู่ชาย · บัตรเปลี่ยนเพศ/อาชีพแล้วไม่ตรง = ถอด
// รัน: node <runt.mjs> tools/test_costume_garuda.ts
import { MapRoom } from "../server/src/MapRoom";
import { getMap } from "../shared/map";
import { derive, newStats } from "../shared/game";
import { NO_GEAR } from "../shared/equipment";
import { ITEMS } from "../shared/items";
import { COSTUMES, costumeFits, mallProductById } from "../shared/mallConfig";
import { parseLog } from "../shared/quests";
let pass = 0, fail = 0;
const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };
const mkSt = (): any => ({ bind: () => mkSt(), first: async () => null, all: async () => ({ results: [] }), run: async () => ({}) });
const room = new MapRoom({ getWebSockets: () => [] } as never, { DB: { prepare: () => mkSt(), batch: async () => [] } } as never) as unknown as Record<string, any>;
room.map = getMap("ban-pak-ao");
const mk = (id: string, cls: string | null, gender: "male" | "female") => {
  const st = newStats(), der = derive(40, st, NO_GEAR), log: any[] = [];
  const p: Record<string, any> = { id, kind: "player", name: id, userId: "u-" + id, x: 5, y: 5, hp: der.maxHp, maxHp: der.maxHp, sp: der.maxSp, maxSp: der.maxSp, level: 40, dead: false,
    ws: { send: (s: string) => log.push(...[].concat(JSON.parse(s))) }, der, st, points: 0, gear: NO_GEAR, money: 0, quests: { active: {}, done: [] }, look: { gender, hair: "black", eyes: "grey" },
    inv: new Map([["costume_garuda_item", 1]]), items: [], equip: {}, exp: 0, path: [], target: null, auto: false, skillReady: {}, party: null, dashEndAt: 0, cls, skl: null };
  room.players.set(id, p); return { p, log };
};
const prod = mallProductById("costume_garuda");
// ชุดครุฑเอาออกจากร้าน (mallConfig.ts: ผู้ใช้สั่ง 2026-10-22 · ยังไม่มีคนซื้อ) ระบบสกินชุดยังอยู่ → ตรวจว่าไม่ขายแล้ว แต่ข้อมูลชุด/ไอเท็มยังอยู่ (คนที่มีไอเท็มยังใส่ได้)
ok(!prod && COSTUMES.some((c) => c.kind === "garuda" && c.item === "costume_garuda_item" && c.product === "costume_garuda"), "มอล: ชุดครุฑไม่ขายแล้ว · ข้อมูลชุดครุฑยังอยู่ (ไอเท็มเดิมใส่/ถอดได้)", prod);
ok(ITEMS.costume_garuda_item?.costumeToggle === true && COSTUMES.some((c) => c.kind === "garuda" && c.cls === "twinblade" && c.gender === "male"), "ไอเท็ม + รายการชุด");
ok(costumeFits(COSTUMES[0], "twinblade", "male") && !costumeFits(COSTUMES[0], "twinblade", "female") && !costumeFits(COSTUMES[0], "muay", "male"), "ใส่ได้เฉพาะดาบคู่ชาย");
{
  const { p, log } = mk("a", "twinblade", "male");
  room.toggleCostume(p, "costume_garuda_item");
  ok(p.costumeKind === "garuda" && p.quests.costumeSel === "garuda" && log.some((m) => m.t === "costume" && m.kind === "garuda"), "ดาบคู่ชาย: กดใส่ได้ + บอกทุกคน", p.costumeKind);
  ok(room.view(p).costume === "garuda", "ข้อมูลผู้เล่นที่คนอื่นเห็นมีชุด");
  log.length = 0; room.toggleCostume(p, "costume_garuda_item");
  ok(!p.costumeKind && p.quests.costumeSel === "off" && log.some((m) => m.t === "costume" && m.kind === null), "กดซ้ำ = ถอด");
  room.toggleCostume(p, "costume_garuda_item"); p.cls = "muay"; room.costumeRecheck(p);
  ok(!p.costumeKind && p.quests.costumeSel === "off", "เปลี่ยนอาชีพแล้วไม่ใช่ดาบคู่ = ถอดให้");
}
for (const [cls, g] of [["muay", "male"], ["twinblade", "female"], [null, "male"]] as const) {
  const { p, log } = mk(`b${cls}${g}`, cls, g);
  room.toggleCostume(p, "costume_garuda_item");
  ok(!p.costumeKind && log.some((m) => m.t === "notice" && /ดาบคู่ชาย/.test(m.text)), `${cls ?? "ไม่มีอาชีพ"}/${g}: ใส่ไม่ได้ + แจ้งเหตุผล`, p.costumeKind);
}
{
  const { p } = mk("c", "twinblade", "male");
  p.inv.set("costume_garuda_item", 0); room.toggleCostume(p, "costume_garuda_item");
  ok(!p.costumeKind, "ไม่มีไอเท็ม = ใส่ไม่ได้");
}
ok(parseLog(JSON.stringify({ active: {}, done: [], costumeSel: "garuda" })).costumeSel === "garuda", "quests.costumeSel บันทึก/อ่านกลับได้");
console.log(`ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
