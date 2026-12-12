// เทสต์คอสตูมพระนเรศวร (ผู้ใช้สั่ง 2026-11-08 · แพ็ก costume_gunner_royal): ขายมอลช่องคอสตูม 500 ทอง · ซื้อได้/ใส่ได้เฉพาะนักปืน (ทุกเพศ) · เปลี่ยนอาชีพแล้ว = ถอด
// รัน: node <runt.mjs> tools/test_costume_royal.ts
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
    inv: new Map([["costume_gunner_royal_item", 1]]), items: [], equip: {}, exp: 0, path: [], target: null, auto: false, skillReady: {}, party: null, dashEndAt: 0, cls, skl: null };
  room.players.set(id, p); return { p, log };
};
const prod = mallProductById("costume_gunner_royal");
const monk = COSTUMES.find((c) => c.kind === "royal")!;
ok(!!prod && prod.price === 500 && prod.once === true && prod.maxQty === 1 && prod.cat === "costume" && prod.name === "พระนเรศวร" && prod.grant?.[0]?.item === "costume_gunner_royal_item", "มอล: พระนเรศวร 500 ทอง ช่องคอสตูม ซื้อครั้งเดียว ได้ไอเท็มใส่/ถอด", prod);
ok(ITEMS.costume_gunner_royal_item?.costumeToggle === true && ITEMS.costume_gunner_royal_item?.icon === "costume-royal" && ITEMS.costume_gunner_royal_item?.name === "พระนเรศวร" && !!monk && monk.cls === "gun" && monk.buyOnlyFit === true, "ไอเท็ม + รายการชุด");
ok(costumeFits(monk, "gun", "male") && costumeFits(monk, "gun", "female") && !costumeFits(monk, "mage", "male") && !costumeFits(monk, null, "male"), "ใส่ได้เฉพาะนักปืน ทั้งชายและหญิง");
const gar = COSTUMES.find((c) => c.kind === "garuda")!;
ok(costumeFits(gar, "twinblade", "male") && !costumeFits(gar, "twinblade", "female"), "ชุดครุฑยังเป็นดาบคู่ชายเท่านั้น");
for (const g of ["male", "female"] as const) {
  const { p, log } = mk("a" + g, "gun", g);
  room.toggleCostume(p, "costume_gunner_royal_item");
  ok(p.costumeKind === "royal" && p.quests.costumeSel === "royal" && log.some((m) => m.t === "costume" && m.kind === "royal"), `นักปืน${g}: กดใส่ได้ + บอกทุกคน`, p.costumeKind);
  ok(room.view(p).costume === "royal", "ข้อมูลผู้เล่นที่คนอื่นเห็นมีชุด");
  log.length = 0; room.toggleCostume(p, "costume_gunner_royal_item");
  ok(!p.costumeKind && p.quests.costumeSel === "off" && log.some((m) => m.t === "costume" && m.kind === null), "กดซ้ำ = ถอด");
  room.toggleCostume(p, "costume_gunner_royal_item"); p.cls = "muay"; room.costumeRecheck(p);
  ok(!p.costumeKind && p.quests.costumeSel === "off", "เปลี่ยนอาชีพแล้วไม่ใช่นักปืน = ถอดให้");
}
for (const cls of ["muay", "mage", null] as const) {
  const { p, log } = mk(`b${cls}`, cls, "male");
  room.toggleCostume(p, "costume_gunner_royal_item");
  ok(!p.costumeKind && log.some((m) => m.t === "notice" && /นักปืน/.test(m.text)), `${cls ?? "ไม่มีอาชีพ"}: ใส่ไม่ได้ + แจ้งเหตุผล`, p.costumeKind);
}
{ // ซื้อได้เฉพาะนักปืน: อาชีพอื่นกดซื้อ = WRONG_CLASS ก่อนหักทอง
  const { p, log } = mk("buyer", "muay", "male");
  await room.mallBuy(p, { product: "costume_gunner_royal", reqId: "r1" }, Date.now());
  ok(log.some((m) => m.t === "mall_error" && m.code === "WRONG_CLASS" && m.reqId === "r1"), "นักมวยซื้อพระนเรศวรไม่ได้ (WRONG_CLASS)", log);
}
ok(parseLog(JSON.stringify({ active: {}, done: [], costumeSel: "royal" })).costumeSel === "royal", "quests.costumeSel บันทึก/อ่านกลับได้");
console.log(`ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
