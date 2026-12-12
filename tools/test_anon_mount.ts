// เทสต์สัตว์ขี่ปลาอานนท์ (แพ็ก anon_mount 2026-12-03 · รางวัล Siam Pass ฤดูกาล 2 พรีเมียมขั้น 1 · ถาวร · เร็วขึ้น 20%)
// รัน: node tools/run_ts.mjs tools/test_anon_mount.ts
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { MapRoom } from "../server/src/MapRoom";
import { getMap } from "../shared/map";
import { derive, newStats, classMoveMs, MOBS } from "../shared/game";
import { NO_GEAR } from "../shared/equipment";
import { PLAYER_MOVE_MS } from "../shared/constants";
import { ANON_ID, ANON_ITEM, ANON_SKIN, ANON_SPEED_PCT, MONKEY_ID, isMountId, mountMoveMs, mountNameOf, mountSpeedPct } from "../shared/mountConfig";
import { ITEMS, SPASS_S2_SOON } from "../shared/items";
import { MALL_PRODUCTS } from "../shared/mallConfig";
import { sellable } from "../shared/marketConfig";
import { parseLog } from "../shared/quests";
import { spRewards } from "../shared/siamPass";
import S2 from "../shared/data/siam_pass_s2.json";
import DROPS from "../shared/data/drops.json";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, i?: unknown) => { if (c) pass++; else { fail++; console.log("  ✗", n, i ?? ""); } };
const group = (n: string) => console.log("•", n);
const USER = "00000000-0000-0000-0000-00000000a404";

group("ค่าคงที่ / ไฟล์ภาพ");
const PACK = JSON.parse(readFileSync("art/spass_s2/anon_mount/anon_mount.json", "utf8"));
const J = JSON.parse(readFileSync("client/public/sprites/mount/anon/anon_mount.json", "utf8"));
ok(ANON_SPEED_PCT === 20 && ANON_SPEED_PCT === PACK.speedBonusPct && J.speedBonusPct === 20, "ความเร็ว +20% ตรงแพ็ก (speedBonusPct)");
ok(mountSpeedPct(ANON_ID) === 20 && mountMoveMs(150, ANON_ID) === Math.round(150 / 1.2) && mountMoveMs(150, MONKEY_ID) === Math.round(150 / 1.1), "mountMoveMs: ปลา = ms / 1.2 (วิธีเดียวกับตัวอื่น)", mountMoveMs(150, ANON_ID));
ok(isMountId("anon") && mountNameOf(ANON_ID) === "ปลาอานนท์", "isMountId / ชื่อ");
ok(J.cell === 176 && J.scale === 0.65 && J.feetY === 150 && J.tex === Math.round(176 * 0.65 * 2) && J.columns === 9, "anon_mount.json: cell 176 · scale 0.65 · feet 150 · tex 2 เท่าของขนาดในเกม", J);
ok(["S", "SE", "E", "NE", "N"].every((d) => J.rows.walk[d] === PACK.rows.walk[d] - 1 && J.rows.idle[d] === PACK.rows.idle[d] - 1), "rows เลื่อน 1 แถว (ตัดแถว 0 ภาพหมุน)");
ok(Object.keys(PACK.seats).every((k) => JSON.stringify(J.seats[k]) === JSON.stringify(PACK.seats[k]) && J.seats[k].length === J.frames[k] && J.frames[k] === 9), "seats/frames ตรงแพ็ก ครบ 9 เฟรมทุกท่า");
ok(JSON.stringify(J._rider_seat_adjust) === JSON.stringify(PACK._rider_seat_adjust), "_rider_seat_adjust ตรงแพ็ก");
const webp = readFileSync("client/public/sprites/mount/anon/anon.webp");
const vp8x = webp.toString("ascii", 12, 16) === "VP8X", wW = vp8x ? 1 + webp.readUIntLE(24, 3) : 0, wH = vp8x ? 1 + webp.readUIntLE(27, 3) : 0;
ok(webp.toString("ascii", 0, 4) === "RIFF" && wW === J.tex * 9 && wH === J.tex * 10, "anon.webp ขนาด tex×9 คอลัมน์ × 10 แถว", [wW, wH]);
ok(existsSync(`client/public/sprites/items/${ITEMS[ANON_ITEM]?.icon}-64.png`), "ไอคอนไอเทม 64 มี");

group("ไอเทม mount_anon / รางวัลพาส");
const it = ITEMS[ANON_ITEM];
ok(!!it && it.kind === "use" && it.anonPass === true && it.charBound === true && it.mall === true, "ไอเทม use + anonPass + ผูกตัวละคร + แท็บมอล", it);
ok(it.price === undefined && !sellable(ANON_ITEM), "ไม่มีราคา · ลงตลาดไม่ได้");
ok(!SPASS_S2_SOON[ANON_ITEM], "ไม่อยู่ในรายการ 'เร็ว ๆ นี้' แล้ว");
ok(it.name === S2.rewards.find((r) => r.tier === 1)!.premium.name, "ชื่อไอเทมตาม siam_pass_s2.json");
const p1 = spRewards(1, "p", 2);
ok(p1.length === 1 && p1[0].kind === "item" && p1[0].item === ANON_ITEM && p1[0].qty === 1, "Siam Pass ฤดู 2 พรีเมียมขั้น 1 = mount_anon ×1", p1);
let other = 0;
for (let t = 1; t <= 50; t++) for (const l of ["f", "p"] as const) if (!(t === 1 && l === "p") && spRewards(t, l, 2).some((r) => r.item === ANON_ITEM)) other++;
for (let t = 1; t <= 50; t++) for (const l of ["f", "p"] as const) if (spRewards(t, l, 1).some((r) => r.item === ANON_ITEM)) other++;
ok(other === 0, "ไม่มีขั้นอื่น/ฤดู 1 ที่ให้ปลาอานนท์");

group("ไม่หลุดทางอื่น");
ok(!MALL_PRODUCTS.some((p) => JSON.stringify(p).includes(ANON_ITEM)), "ร้านทอง/มอล: ไม่ขาย");
ok(!JSON.stringify(DROPS).includes(ANON_ITEM), "drops.json: ไม่ดรอป");
ok(!Object.values(MOBS).some((m) => JSON.stringify((m as { drops?: unknown }).drops ?? []).includes(ANON_ITEM)), "มอนทุกตัว: ไม่ดรอป");
const walk = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${d}/${e.name}`) : /\.(ts|json)$/.test(e.name) ? [`${d}/${e.name}`] : []));
const ALLOW = new Set(["shared/items.ts", "shared/mountConfig.ts", "shared/siamPass.ts", "shared/data/siam_pass_s2.json"]);
const srcHits = [...walk("shared"), ...walk("server/src")].filter((f) => !ALLOW.has(f) && /"mount_anon"|ANON_ITEM/.test(readFileSync(f, "utf8")));
ok(srcHits.length === 0, "shared/ + server/src ทั้งหมด (ร้าน กาชา รายวัน อัพสี หลอม หอคอย ดวล ดรอป): อ้างถึงปลาอานนท์เฉพาะไอเทม/พาส", srcHits);

group("QuestLog");
const lg = parseLog(JSON.stringify({ active: {}, done: [], anon: true, mountSel: "anon" }));
ok(lg.anon === true && lg.mountSel === "anon", "parseLog เก็บ anon + mountSel anon", lg);
ok(parseLog(JSON.stringify({ active: {}, done: [], anon: "yes" })).anon === undefined, "ค่าแปลก ๆ ไม่ผ่าน");

group("server: ใช้ไอเทม → มีปลา → ขี่");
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
  ok(!u.room.mountOwned(u.p, ANON_ID) && !u.room.mountOwned(u.p), "ยังไม่ใช้ไอเทม = ยังไม่มีปลา");
  await u.send({ t: "mount_select", id: "anon" });
  ok(u.p.quests.mountSel !== "anon" && /ปลาอานนท์/.test(last(u.log, "notice")?.text ?? ""), "เลือกปลาโดยไม่มี: ไม่ได้ + บอกที่มา", last(u.log, "notice"));
  await u.send({ t: "use", item: ANON_ITEM });
  ok(!u.p.quests.anon, "ไม่มีไอเทมในกระเป๋า: ใช้ไม่ได้");
  u.p.inv.set(ANON_ITEM, 1);
  await u.send({ t: "drop", item: ANON_ITEM, count: 1 });
  ok((u.p.inv.get(ANON_ITEM) ?? 0) === 1, "ทิ้งไม่ได้ (ผูกตัวละคร)");
  await u.send({ t: "use", item: ANON_ITEM });
  ok(u.p.quests.anon === true && u.room.mountOwned(u.p, ANON_ID) && (u.p.inv.get(ANON_ITEM) ?? 0) === 0, "ใช้ไอเทม: ได้ปลาอานนท์ถาวร + ไอเทมหมด", u.p.quests);
  ok(u.p.quests.mountSel === ANON_ID && u.p.saved === null, "ตั้งเป็นตัวหลัก + บันทึก");
  const ms = last(u.log, "mount_state")?.s;
  ok(ms?.owned === true && ms.sel === ANON_ID && ms.mounts.some((m: any) => m.id === ANON_ID && m.owned && m.speedPct === 20), "mount_state: มีปลาในคอก ความเร็ว 20%", ms);
  u.p.inv.set(ANON_ITEM, 1);
  await u.send({ t: "use", item: ANON_ITEM });
  ok((u.p.inv.get(ANON_ITEM) ?? 0) === 1 && /อยู่แล้ว/.test(last(u.log, "notice")?.text ?? ""), "มีปลาแล้วใช้อีก: ไม่หักไอเทม");

  await u.send({ t: "mount_ride", on: true });
  ok(u.p.riding === true && u.p.rideId === ANON_ID, "ขึ้นขี่ปลา", u.p.rideId);
  ok(u.p.moveMs === mountMoveMs(classMoveMs(PLAYER_MOVE_MS, null), ANON_ID) && u.p.moveMs < classMoveMs(PLAYER_MOVE_MS, null), "เดินเร็วขึ้น 20%", u.p.moveMs);
  ok(u.all.some((m) => m.t === "mount" && m.id === "p1" && m.skin === ANON_SKIN) && u.room.view(u.p).mount === ANON_SKIN, "ทุกคนเห็น skin anon");
  ok(/ปลาอานนท์/.test(last(u.log, "notice")?.text ?? "") && /20%/.test(last(u.log, "notice")?.text ?? ""), "แจ้งขึ้นขี่ + 20%");
  await u.send({ t: "mount_ride", on: false });
  ok(!u.p.riding && u.p.moveMs === classMoveMs(PLAYER_MOVE_MS, null), "ลง = ความเร็วเดิม");

  const r = mk(USER);
  r.p.quests = parseLog(JSON.stringify({ active: {}, done: [], anon: true, mountSel: "anon", mounted: true }));
  r.room.mountRestore(r.p);
  ok(r.p.riding === true && r.p.rideId === ANON_ID, "เข้าใหม่: ขี่ปลาต่อ (ถาวร ไม่หมดอายุ)");
})();

console.log(`ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
