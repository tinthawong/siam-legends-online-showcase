// เทสต์วาปจากแผนที่โลก (เสีย 100,000 เบี้ย): ตัดสิน (ฟังก์ชันล้วน) + ผ่าน MapRoom จริง (หักเบี้ย · บันทึก · ส่ง warp · ไม่พอ/แมพเดิม/แมพไม่เปิด/สลบ = ปฏิเสธ ไม่หักเบี้ย)
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { MapRoom } from "../server/src/MapRoom";
import { getMap } from "../shared/map";
import { derive, newStats } from "../shared/game";
import { gearOf } from "../shared/equipment";
import { equipOf, type ItemInst } from "../server/src/gearStore";
import { WARP_COST, warpDecision, warpMapIds } from "../shared/worldmap";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };

ok(WARP_COST === 5_000, "ราคาวาป 5,000 เบี้ย (แก้เงินเฟ้อ 2026-10-18 · เดิม 100,000)");
ok(warpMapIds().includes("thung-na") && warpMapIds().includes("nakhon-suwan") && !warpMapIds().includes("mist"), "แมพที่วาปได้: มีแมพจริงและเปิดแล้วเท่านั้น", warpMapIds());
ok(warpDecision("thung-na", "ban-pak-ao", WARP_COST).ok && !warpDecision("thung-na", "ban-pak-ao", WARP_COST - 1).ok && warpDecision("thung-na", "thung-na", 1e9).reason === "คุณอยู่ที่แมพนี้แล้ว" && !warpDecision("nope", "ban-pak-ao", 1e9).ok && !warpDecision(null, "ban-pak-ao", 1e9).ok, "ตัดสินวาป: เบี้ยพอ/ไม่พอ/แมพเดิม/ไม่มีแมพ");

type S = { sql: string; params: unknown[]; bind: (...v: unknown[]) => S; all: <T>() => Promise<{ results: T[] }>; first: <T>() => Promise<T | null> };
const db = new DatabaseSync(":memory:");
for (const f of readdirSync("migrations").filter((x) => x.endsWith(".sql")).sort()) db.exec(readFileSync(`migrations/${f}`, "utf8"));
const mk = (sql: string, params: unknown[] = []): S => ({ sql, params, bind: (...v) => mk(sql, v.map((x) => (x === undefined ? null : x))), all: async <T,>() => ({ results: db.prepare(sql).all(...(params as never[])) as T[] }), first: async <T,>() => ((db.prepare(sql).get(...(params as never[])) as T | undefined) ?? null) });
const d1 = { prepare: (sql: string) => mk(sql), batch: async (stmts: S[]) => { db.exec("BEGIN"); try { for (const s of stmts) db.prepare(s.sql).run(...(s.params as never[])); db.exec("COMMIT"); } catch (e) { db.exec("ROLLBACK"); throw e; } return []; } };
db.prepare("INSERT INTO characters (user_id, name, level, exp, map, x, y, gender, hair, eyes, str, agi, vit, int, dex, luk, stat_points, created_at, updated_at, equip, money, \"class\") VALUES ('u1', 'ผู้เล่น', 20, 0, 'ban-pak-ao', 5, 5, 'male', 'black', 'brown', 5, 5, 5, 5, 5, 5, 0, 0, 0, '{}', 150000, NULL)").run();
const room = new MapRoom({ getWebSockets: () => [] } as never, { DB: d1, CHAT_HUB: { idFromName: () => "w", get: () => new Proxy({}, { get: () => () => Promise.resolve() }) } } as never) as unknown as Record<string, any>;
room.map = getMap("ban-pak-ao");
const log: Record<string, any>[] = []; let closed: number | null = null;
const ws = { send: (s: string) => log.push(JSON.parse(s)), deserializeAttachment: () => ({ id: "p1" }), close: (c: number) => { closed = c; } };
const items: ItemInst[] = []; const st = newStats(), gear = gearOf(equipOf(items), {}), der = derive(20, st, gear);
const p: Record<string, any> = { id: "p1", kind: "player", name: "ผู้เล่น", userId: "u1", x: 5, y: 5, hp: der.maxHp, maxHp: der.maxHp, sp: der.maxSp, maxSp: der.maxSp, level: 20, dead: false, ws, der, st: { ...st }, points: 0, gear, money: 150_000, quests: { active: {}, done: [] }, inv: new Map(), equip: equipOf(items), items, gearV: 1, gearRemoved: new Set(), exp: 0, path: [], target: null, auto: false, skillReady: {}, skill: null, mapId: "ban-pak-ao", cls: null, party: null, dashEndAt: 0 };
room.players.set("p1", p);
const send = async (m: unknown) => { log.length = 0; closed = null; await room.webSocketMessage(ws, JSON.stringify(m)); await new Promise((r) => setTimeout(r, 30)); };

await send({ t: "map_warp", map: "ban-pak-ao" });
ok(p.money === 150_000 && closed === null && log.some((m) => m.t === "notice"), "แมพเดิม: ปฏิเสธ ไม่หักเบี้ย", log);
await send({ t: "map_warp", map: "mist" });
ok(p.money === 150_000 && closed === null, "แมพที่ยังไม่เปิด: ปฏิเสธ");
p.money = WARP_COST - 1; await send({ t: "map_warp", map: "thung-na" });
ok(p.money === WARP_COST - 1 && closed === null && log.some((m) => m.t === "notice" && /เบี้ยไม่พอ/.test(m.text)), "เบี้ยไม่พอ: ปฏิเสธ ไม่หักเบี้ย", log);
p.money = 150_000; p.dead = true; await send({ t: "map_warp", map: "thung-na" });
ok(p.money === 150_000 && closed === null, "สลบอยู่: วาปไม่ได้"); p.dead = false;
await send({ t: "map_warp", map: "thung-na" });
ok(p.money === 150_000 - WARP_COST && closed !== null && log.some((m) => m.t === "warp" && m.map === "thung-na"), "วาปสำเร็จ: หัก WARP_COST · ส่ง warp ไป thung-na · ปิด socket", [p.money, closed, log.map((m) => m.t)]);
ok(db.prepare("SELECT money, map FROM characters WHERE user_id = 'u1'").get()!.money === 150_000 - WARP_COST && db.prepare("SELECT map FROM characters WHERE user_id = 'u1'").get()!.map === "thung-na", "บันทึกเบี้ยและแมพใหม่ลง D1");
await send({ t: "map_warp", map: "peat" });
ok(p.money === 150_000 - WARP_COST, "ผู้เล่นที่วาปไปแล้ว (warping): สั่งซ้ำไม่หักอีก");
// ---- บัตร VIP: วาปทั่วโลกฟรี (ไม่หักเบี้ย · เบี้ยน้อยกว่าราคาปกติก็วาปได้ · บัตรหมดอายุ = เสียเบี้ยตามปกติ)
ok(warpDecision("thung-na", "ban-pak-ao", 0, true).ok && !warpDecision("thung-na", "ban-pak-ao", 0).ok && !warpDecision("thung-na", "thung-na", 0, true).ok, "warpDecision: VIP เบี้ย 0 วาปได้ · ปกติไม่ได้ · แมพเดิม/แมพปิดยังปฏิเสธแม้เป็น VIP");
{
  const r2 = new MapRoom({ getWebSockets: () => [] } as never, { DB: d1, CHAT_HUB: { idFromName: () => "w", get: () => new Proxy({}, { get: () => () => Promise.resolve() }) } } as never) as unknown as Record<string, any>;
  r2.map = getMap("ban-pak-ao");
  const log2: Record<string, any>[] = []; let closed2: number | null = null;
  const ws2 = { send: (s: string) => log2.push(JSON.parse(s)), deserializeAttachment: () => ({ id: "p2" }), close: (c: number) => { closed2 = c; } };
  const p2: Record<string, any> = { ...p, id: "p2", ws: ws2, warping: false, dead: false, money: 5, mall: { cardUntil: Date.now() + 86_400_000, boostMs: 0 } };
  r2.players.set("p2", p2);
  await r2.webSocketMessage(ws2, JSON.stringify({ t: "map_warp", map: "thung-na" })); await new Promise((res) => setTimeout(res, 30));
  ok(p2.money === 5 && closed2 !== null && log2.some((m) => m.t === "warp" && m.map === "thung-na") && log2.some((m) => m.t === "notice" && /ฟรี/.test(m.text)), "บัตร VIP: เบี้ย 5 ก็วาปได้ ไม่หักเบี้ย ขึ้นข้อความฟรี", [p2.money, closed2, log2.map((m) => m.t)]);
  const p3: Record<string, any> = { ...p, id: "p2", ws: ws2, warping: false, dead: false, money: 5, mall: { cardUntil: Date.now() - 1000, boostMs: 0 } };
  r2.players.clear(); r2.players.set("p2", p3); log2.length = 0; closed2 = null;
  await r2.webSocketMessage(ws2, JSON.stringify({ t: "map_warp", map: "thung-na" })); await new Promise((res) => setTimeout(res, 30));
  ok(p3.money === 5 && closed2 === null && log2.some((m) => m.t === "notice" && /เบี้ยไม่พอ/.test(m.text)), "บัตร VIP หมดอายุ: เสียเบี้ยตามปกติ (เบี้ยไม่พอ = ปฏิเสธ)", log2.map((m) => m.t));
}

{ // เทพธิดา (นครสุวรรณ): ถามก่อนพาไปลานบัวทิพย์ (ผู้ใช้สั่ง 2026-10-30) · ตอบ "ไป" แล้วถึงวาป
  const { NPCS } = await import("../shared/quests");
  const n = NPCS["npc_deva"];
  room.map = getMap(n.map); room.players.clear(); room.players.set("p1", p);
  Object.assign(p, { x: n.x, y: n.y + 1, level: 200, dead: false, warping: false, npcAsk: undefined });
  await send({ t: "npc_yes", npc: "npc_deva" });
  ok(closed === null && !log.some((m) => m.t === "warp"), "เทพธิดา: ตอบ npc_yes โดยไม่ได้ถาม = ไม่วาป", log);
  log.length = 0; room.openDialog(p, "npc_deva"); await new Promise((r) => setTimeout(r, 30));
  ok(log.some((m) => m.t === "npc_ask" && m.npc === "npc_deva" && /ลานบัวทิพย์/.test(m.text)) && !log.some((m) => m.t === "warp") && closed === null, "เทพธิดา: คุยแล้วถามก่อน ยังไม่วาป", log);
  await send({ t: "npc_yes", npc: "npc_deva" });
  ok(log.some((m) => m.t === "warp" && m.map === "lotus-landing"), "เทพธิดา: ตอบไป = วาปไปลานบัวทิพย์", log);
  Object.assign(p, { warping: false, level: 100 }); log.length = 0; room.openDialog(p, "npc_deva"); await new Promise((r) => setTimeout(r, 30));
  ok(!log.some((m) => m.t === "npc_ask") && log.some((m) => m.t === "notice" && /180/.test(m.text)), "เทพธิดา: เลเวลไม่ถึง 180 = ไม่ถาม แจ้งเงื่อนไข", log);
}

console.log(`ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
