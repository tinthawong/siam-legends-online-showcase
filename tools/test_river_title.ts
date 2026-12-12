// เทสต์ฉายา "เจ้ามหานที" + กรอบชื่อสายน้ำ (แพ็ก river_title_namebar 2026-12-03 · Siam Pass ฤดู 2 พรีเมียมขั้น 45 / 35)
// รัน: node tools/run_test_river_title.mjs
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { MapRoom } from "../server/src/MapRoom";
import { getMap } from "../shared/map";
import { derive, newStats, MOBS } from "../shared/game";
import { NO_GEAR } from "../shared/equipment";
import { PLAYER_MOVE_MS } from "../shared/constants";
import { ITEMS, SPASS_S2_SOON } from "../shared/items";
import { MALL_PRODUCTS, NAMEPLATES, nameplateByItem, nameplateByKind } from "../shared/mallConfig";
import { GIFT_ENTRIES } from "../shared/mallGift";
import { sellable } from "../shared/marketConfig";
import { spRewards } from "../shared/siamPass";
import { ACH_BY_ID, ACH_CATEGORIES, ACH_VISIBLE, achEquip, achEvaluate, emptyAch, parseAch, titleOf } from "../shared/achievements";
import { RIVER_NAMEBAR, RIVER_NAMEBAR_ITEM, RIVER_NAMEBAR_KIND, RIVER_NAMEBAR_W, RIVER_TITLE, RIVER_TITLE_ACH_ID, RIVER_TITLE_ITEM } from "../shared/riverTitles";
import S2 from "../shared/data/siam_pass_s2.json";
import DROPS from "../shared/data/drops.json";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, i?: unknown) => { if (c) pass++; else { fail++; console.log("  ✗", n, i ?? ""); } };
const group = (n: string) => console.log("•", n);
const USER = "00000000-0000-0000-0000-00000000a406";

group("ข้อมูลแพ็ก / ภาพ");
const PACK = JSON.parse(readFileSync("art/spass_s2/river_title_namebar/river_titles.json", "utf8"));
ok(readFileSync("shared/data/river_titles.json", "utf8") === readFileSync("art/spass_s2/river_title_namebar/river_titles.json", "utf8"), "shared/data/river_titles.json = ไฟล์แพ็ก (ไม่แก้)");
const pT = PACK.items.find((x: any) => x.id === "title_lord_river"), pN = PACK.items.find((x: any) => x.id === "namebar_river");
ok(RIVER_TITLE.name === "เจ้ามหานที" && RIVER_TITLE.text.cy === 0.598 && RIVER_TITLE.text.cx === 0.5 && RIVER_TITLE.text.shine === "fast", "ฉายา: ข้อความ/ตำแหน่ง y 59.8%/แสงวิ่งเร็ว ตามแพ็ก", RIVER_TITLE);
ok(RIVER_NAMEBAR.text.cy === 0.544 && RIVER_NAMEBAR.text.shine === "none", "กรอบชื่อ: y 54.4% · ไม่มีแสงวิ่ง", RIVER_NAMEBAR);
ok(RIVER_TITLE.text.color === pT.textColor && RIVER_TITLE.text.stroke === pT.stroke && RIVER_TITLE.text.glow === pT.glow && RIVER_NAMEBAR.text.color === pN.textColor && RIVER_NAMEBAR.text.stroke === "#06204a" && RIVER_NAMEBAR.text.glow === "#4ad8ff", "สีตัวหนังสือ/ขอบ/เรือง ตามแพ็ก");
ok(RIVER_NAMEBAR_W >= 140 && RIVER_NAMEBAR_W <= 150, "กรอบชื่อในแมพกว้าง 140–150 px", RIVER_NAMEBAR_W);
const webpSize = (f: string): [number, number] => {
  const b = readFileSync(f), c = b.toString("ascii", 12, 16);
  if (c === "VP8X") return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)];
  if (c === "VP8L") { const v = b.readUInt32LE(21); return [(v & 0x3fff) + 1, ((v >> 14) & 0x3fff) + 1]; }
  return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
};
for (const [f, w, h] of [["client/public/ui/titles/lord_river-s.webp", 300, 99], ["client/public/ui/titles/lord_river-l.webp", 600, 197], ["client/public/ui/nameplate/np-river-s.webp", 300, 94], ["client/public/ui/nameplate/np-river-l.webp", 600, 188]] as const) {
  ok(existsSync(f) && JSON.stringify(webpSize(f)) === JSON.stringify([w, h]), `ภาพ ${f} ${w}×${h} (จากภาพ -300/-600 ของแพ็ก)`, existsSync(f) ? webpSize(f) : "ไม่มีไฟล์");
}

group("ฉายาในหน้าความสำเร็จ (หมวด Siam Pass)");
const a = ACH_BY_ID.get(RIVER_TITLE_ACH_ID);
ok(!!a && a.cat === "spt" && a.title === "เจ้ามหานที" && !a.hidden && a.metric === "sp2t" && a.goal === 1, "ความสำเร็จ id 1402 หมวด spt แสดงอยู่", a);
ok(ACH_CATEGORIES.some((c) => c.key === "spt" && c.name === "Siam Pass") && ACH_VISIBLE.filter((x) => x.cat === "spt").length === 1, "มีหมวด Siam Pass (1 รายการ)");
ok(a?.plate?.id === "lord_river" && a.plate.shine === "fast" && a.plate.box?.cy === 0.598 && a.plate.stroke === "#06204a" && a.plate.glow === "#4ad8ff" && a.plate.color === "#ffffff", "ป้ายภาพ lord_river: แสงวิ่งเร็ว · ช่องข้อความ y 0.598 · ขอบ/เรือง", a?.plate);
ok(titleOf(RIVER_TITLE_ACH_ID)?.text === "เจ้ามหานที" && !!titleOf(RIVER_TITLE_ACH_ID)?.plate, "titleOf ใช้แสดงเหนือชื่อ/โปรไฟล์/อันดับ");
const s0 = emptyAch();
ok(achEquip(s0, RIVER_TITLE_ACH_ID) === "LOCKED", "ยังไม่ได้ = ใส่ไม่ได้");
ok(achEvaluate(emptyAch(), Date.now()).every((id) => id !== RIVER_TITLE_ACH_ID), "ไม่ปลดเองจากตัวนับอื่น");
const s1 = emptyAch(); s1.m.sp2t = 1;
ok(achEvaluate(s1, Date.now()).includes(RIVER_TITLE_ACH_ID) && achEquip(s1, RIVER_TITLE_ACH_ID) === null && s1.eq === RIVER_TITLE_ACH_ID, "sp2t = 1 → ปลด → ใส่ได้");
const re = parseAch(JSON.parse(JSON.stringify(s1)));
ok(re?.u[String(RIVER_TITLE_ACH_ID)] !== undefined && re.eq === RIVER_TITLE_ACH_ID, "บันทึก/อ่านกลับ (quests.ach) ยังปลดและใส่อยู่", re);

group("ไอเทม / รางวัลพาส");
const ti = ITEMS[RIVER_TITLE_ITEM], ni = ITEMS[RIVER_NAMEBAR_ITEM];
ok(!!ti && ti.kind === "use" && ti.achTitle === RIVER_TITLE_ACH_ID && ti.charBound === true && ti.mall === true && ti.price === undefined && !sellable(RIVER_TITLE_ITEM), "ไอเทมฉายา: กดใช้ ปลดฉายา · ผูกตัวละคร · ไม่มีราคา", ti);
ok(!!ni && ni.kind === "use" && ni.npToggle === true && ni.charBound === true && ni.mall === true && ni.price === undefined && !sellable(RIVER_NAMEBAR_ITEM), "ไอเทมกรอบชื่อ: กดใส่/ถอด (ระบบกรอบชื่อเดิม) · ผูกตัวละคร · ไม่มีราคา", ni);
ok(ti.name === S2.rewards.find((r) => r.tier === 45)!.premium.name.replace(/^ฉายา\s*/, "ฉายา ") || ti.name === `ฉายา ${RIVER_TITLE.name}`, "ชื่อไอเทมฉายา", ti.name);
ok(ni.name === S2.rewards.find((r) => r.tier === 35)!.premium.name, "ชื่อไอเทมกรอบชื่อตาม siam_pass_s2.json", ni.name);
ok(existsSync(`client/public/sprites/items/${ti.icon}-64.png`) && existsSync(`client/public/sprites/items/${ni.icon}-64.png`), "ไอคอนกระเป๋า 64 มี");
ok(!SPASS_S2_SOON[RIVER_TITLE_ITEM] && !SPASS_S2_SOON[RIVER_NAMEBAR_ITEM], "ไม่อยู่ในรายการ 'เร็ว ๆ นี้' แล้ว");
const np = nameplateByItem(RIVER_NAMEBAR_ITEM);
ok(!!np && np.kind === RIVER_NAMEBAR_KIND && nameplateByKind("river") === np && np.pass === true && np.img?.text.cy === 0.544 && nameplateByItem(`${RIVER_NAMEBAR_ITEM}_cb`) === np, "NAMEPLATES: kind river ภาพเดียว · รางวัลพาส", np);
ok(NAMEPLATES.filter((n) => n.item === RIVER_NAMEBAR_ITEM).length === 1, "ลงทะเบียนครั้งเดียว");
const t35 = spRewards(35, "p", 2), t45 = spRewards(45, "p", 2);
ok(t35.length === 1 && t35[0].kind === "item" && t35[0].item === RIVER_NAMEBAR_ITEM && t35[0].qty === 1, "ฤดู 2 พรีเมียมขั้น 35 = กรอบชื่อสายน้ำ ×1", t35);
ok(t45.length === 1 && t45[0].kind === "item" && t45[0].item === RIVER_TITLE_ITEM && t45[0].qty === 1, "ฤดู 2 พรีเมียมขั้น 45 = ฉายาเจ้ามหานที ×1", t45);
let other = 0;
for (const sid of [1, 2]) for (let t = 1; t <= 50; t++) for (const l of ["f", "p"] as const) {
  if (sid === 2 && l === "p" && (t === 35 || t === 45)) continue;
  if (spRewards(t, l, sid).some((r) => r.item === RIVER_TITLE_ITEM || r.item === RIVER_NAMEBAR_ITEM)) other++;
}
ok(other === 0, "ไม่มีขั้นอื่น/ฤดู 1 ที่ให้ฉายาหรือกรอบชื่อสายน้ำ");

group("ไม่หลุดทางอื่น");
const RE = /namebar_river|title_lord_river|np_river/;
ok(!MALL_PRODUCTS.some((p) => RE.test(JSON.stringify(p))), "ร้านทอง/มอล: ไม่ขาย (np_river ถูกกรอง)");
ok(!GIFT_ENTRIES.some((g) => RE.test(JSON.stringify(g.p))), "ส่งของขวัญร้านทอง: ไม่มี");
ok(!RE.test(JSON.stringify(DROPS)), "drops.json: ไม่ดรอป");
ok(!Object.values(MOBS).some((m) => RE.test(JSON.stringify((m as { drops?: unknown }).drops ?? []))), "มอนทุกตัว: ไม่ดรอป");
const walk = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${d}/${e.name}`) : /\.(ts|json)$/.test(e.name) ? [`${d}/${e.name}`] : []));
const ALLOW = new Set(["shared/items.ts", "shared/mallConfig.ts", "shared/riverTitles.ts", "shared/siamPass.ts", "shared/data/siam_pass_s2.json", "shared/data/river_titles.json"]);
const srcHits = [...walk("shared"), ...walk("server/src")].filter((f) => !ALLOW.has(f) && /"namebar_river"|"title_lord_river"|RIVER_TITLE_ITEM|RIVER_NAMEBAR_ITEM|RIVER_NAMEBAR_KIND|"np_river"/.test(readFileSync(f, "utf8")));
ok(srcHits.length === 0, "shared/ + server/src ทั้งหมด (ร้าน กาชา รายวัน อัพสี หลอม หอคอย ดวล ดรอป ลอยกระทง ฮาโลวีน): อ้างถึงเฉพาะไอเทม/พาส/กรอบชื่อ", srcHits);
const achHits = [...walk("shared"), ...walk("server/src")].filter((f) => !["shared/achievements.ts", "shared/riverTitles.ts", "shared/items.ts"].includes(f) && /RIVER_TITLE_ACH_ID|"sp2t"/.test(readFileSync(f, "utf8")));
ok(achHits.length === 0, "ฉายา 1402 ปลดได้ทางเดียว (ไอเทม achTitle)", achHits);
ok(Object.entries(ITEMS).filter(([, d]) => d.achTitle !== undefined).map(([k]) => k).join() === RIVER_TITLE_ITEM, "ไอเทม achTitle มีชิ้นเดียว");

group("ห้ามขีดยาวในไฟล์ใหม่");
for (const f of ["shared/riverTitles.ts", "client/src/ui/riverTitleTry.ts", "tools/import_river_plates.py"]) ok(!readFileSync(f, "utf8").includes("—"), `ไม่มี em dash: ${f}`);

group("server: ใช้ไอเทมฉายา / ใส่กรอบชื่อ");
function mk(userId: string) {
  const mkSt = (): any => ({ bind: () => mkSt(), first: async () => null, all: async () => ({ results: [] }), run: async () => ({}) });
  const room = new MapRoom({ getWebSockets: () => [] } as never, { DB: { prepare: () => mkSt(), batch: async () => [] } } as never) as unknown as Record<string, any>;
  room.map = getMap("ban-pak-ao");
  const log: any[] = [], all: any[] = [];
  const st = newStats(), der = derive(20, st, NO_GEAR);
  const p: Record<string, any> = { id: "p1", kind: "player", name: "t", userId, x: 5, y: 5, hp: der.maxHp, maxHp: der.maxHp, sp: der.maxSp, maxSp: der.maxSp, level: 20, dead: false, ws: { send: (s: string) => log.push(JSON.parse(s)) }, der, st: { ...st }, points: 0, gear: NO_GEAR, money: 1000, quests: { active: {}, done: [] }, inv: new Map(), equip: {}, items: [], gearV: 1, gearRemoved: new Set(), exp: 0, path: [], target: null, auto: false, skillReady: {}, skill: null, mapId: "ban-pak-ao", moveMs: PLAYER_MOVE_MS, nextAttackAt: 0, cls: null };
  room.players.set("p1", p);
  room.playerOf = () => p;
  const bc = room.broadcast.bind(room); room.broadcast = (m: any, ex?: string) => { all.push(m); return bc(m, ex); };
  return { room, p, log, all, send: (m: any) => room.handleMessage(p.ws, JSON.stringify(m)) };
}
const last = (log: any[], t: string) => [...log].reverse().find((m) => m.t === t);
await (async () => {
  const u = mk(USER);
  await u.send({ t: "use", item: RIVER_TITLE_ITEM });
  ok(u.p.quests.ach?.u?.[String(RIVER_TITLE_ACH_ID)] === undefined, "ไม่มีไอเทม: ใช้ไม่ได้");
  await u.send({ t: "ach_equip", id: RIVER_TITLE_ACH_ID });
  ok(u.p.quests.ach?.eq !== RIVER_TITLE_ACH_ID, "ยังไม่ปลด: ส่ง ach_equip เองไม่ได้");
  u.p.inv.set(RIVER_TITLE_ITEM, 1);
  await u.send({ t: "drop", item: RIVER_TITLE_ITEM, count: 1 });
  ok((u.p.inv.get(RIVER_TITLE_ITEM) ?? 0) === 1, "ทิ้งไม่ได้ (ผูกตัวละคร)");
  await u.send({ t: "use", item: RIVER_TITLE_ITEM });
  ok(u.p.quests.ach?.u?.[String(RIVER_TITLE_ACH_ID)] > 0 && u.p.quests.ach.eq === RIVER_TITLE_ACH_ID && (u.p.inv.get(RIVER_TITLE_ITEM) ?? 0) === 0, "ใช้ไอเทม: ปลดฉายา + ใส่ให้เลย + ไอเทมหมด", u.p.quests.ach);
  ok(u.log.some((m) => m.t === "ach_state" && m.fresh?.includes(RIVER_TITLE_ACH_ID)), "ach_state fresh (ป๊อปอัปได้ฉายาใหม่)");
  ok(u.all.some((m) => m.t === "title" && m.id === "p1" && m.title === RIVER_TITLE_ACH_ID), "ทุกคนเห็นฉายา (broadcast title)");
  ok(/เจ้ามหานที/.test(last(u.log, "notice")?.text ?? "") && !(last(u.log, "notice")?.text ?? "").includes("—"), "แจ้งได้ฉายา", last(u.log, "notice"));
  u.p.inv.set(RIVER_TITLE_ITEM, 1);
  await u.send({ t: "use", item: RIVER_TITLE_ITEM });
  ok((u.p.inv.get(RIVER_TITLE_ITEM) ?? 0) === 1 && /อยู่แล้ว/.test(last(u.log, "notice")?.text ?? ""), "มีฉายาแล้วใช้อีก: ไม่หักไอเทม");
  await new Promise((r) => setTimeout(r, 320));   // ach_equip เว้นช่วง 300 ms (EQUIP_GAP_MS)
  await u.send({ t: "ach_equip", id: null });
  ok(u.p.quests.ach.eq === undefined && u.all.some((m) => m.t === "title" && m.title === null), "ถอดฉายาที่หน้าความสำเร็จได้");
  await new Promise((r) => setTimeout(r, 320));   // ach_equip เว้นช่วง 300 ms (EQUIP_GAP_MS)
  await u.send({ t: "ach_equip", id: RIVER_TITLE_ACH_ID });
  ok(u.p.quests.ach.eq === RIVER_TITLE_ACH_ID, "ใส่กลับได้");

  await u.send({ t: "use", item: RIVER_NAMEBAR_ITEM });
  ok(!u.all.some((m) => m.t === "nameplate"), "ไม่มีกรอบชื่อในกระเป๋า: ใส่ไม่ได้");
  u.p.inv.set(RIVER_NAMEBAR_ITEM, 1);
  await u.send({ t: "use", item: RIVER_NAMEBAR_ITEM });
  ok(u.p.npKind === "river" && u.p.quests.npSel === "river" && u.all.some((m) => m.t === "nameplate" && m.id === "p1" && m.kind === "river") && (u.p.inv.get(RIVER_NAMEBAR_ITEM) ?? 0) === 1, "ใส่กรอบชื่อสายน้ำ: ทุกคนเห็น · ไอเทมไม่หาย");
  await u.send({ t: "use", item: RIVER_NAMEBAR_ITEM });
  ok(u.p.npKind === undefined && u.p.quests.npSel === "off" && last(u.all, "nameplate")?.kind === null, "กดอีกครั้ง = ถอด");
})();

console.log(`ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
