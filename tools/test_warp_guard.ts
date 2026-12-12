// เทสต์การล็อกเปลี่ยนแมพฝั่ง server (อาการ 2): MapRoom จริงในโหนด (ไม่มี wrangler/DB: save/chat ถูกแทน)
//  • วาปครั้งเดียวต่อผู้เล่น (เรียก warp/เดินเข้าทางออกซ้ำ ไม่ส่ง warp สองครั้ง)
//  • เพิ่งเข้าแมพ (WARP_LOCK_MS) เดินเข้าทางออกทันที → ไม่วาปซ้ำ · พ้นเวลาแล้ววาปได้
//  • ข้อความที่ socket เก่าส่งมาช้าหลังวาป → ทิ้งเงียบ ๆ (เดิมถูกปิดด้วย 4000 "rejoin" ทำให้ client ต่อใหม่ซ้อนกับวาป)
//  • ข้อความ warp แนบ seq (หมายเลขรุ่นการเข้าห้อง) · node tools/run_test_warp_guard.mjs
import { MapRoom } from "../server/src/MapRoom";
import { getMap } from "../shared/map";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };
const group = (s: string) => console.log(`• ${s}`);
const settle = () => new Promise<void>((r) => setTimeout(r, 5));
type Msg = Record<string, any> & { t: string };

function makeRoom(mapId = "thung-na") {
  const room = new MapRoom({ getWebSockets: () => [] } as never, {} as never) as unknown as Record<string, any>;
  room.map = getMap(mapId);
  const saved: Record<string, any>[] = [];
  room.save = async (list: Record<string, any>[]) => { for (const p of list) saved.push({ mapId: p.mapId, x: p.x, y: p.y }); };
  room.chatLeft = () => {}; room.stopLoop = () => {};
  const log: Msg[] = [];
  const closes: { code: number }[] = [];
  const ws = { send: (s: string) => log.push(JSON.parse(s)), close: (code: number) => { closes.push({ code }); }, deserializeAttachment: () => ({ id: "p1" }) };
  const p: Record<string, any> = {
    id: "p1", kind: "player", name: "เทสต์", userId: "u1", x: 0, y: 0, hp: 999, maxHp: 999, dead: false, mapId: mapId, seq: 7,
    ws, path: [], nextStepAt: 0, target: null, auto: false, moveMs: 200, skill: null, pickup: null, talk: null,
  };
  room.players.set(p.id, p);
  return { room, p, log, closes, ws, saved };
}
/** วางผู้เล่นติดช่องทางออกแล้วสั่งก้าวเข้าไป */
function stepIntoExit(room: Record<string, any>, p: Record<string, any>, now: number) {
  const ex = room.map.exits[0];
  // ช่องข้างทางออก (ซ้ายหนึ่งช่องของมุมซ้ายบน) แล้วก้าวเข้ามุมซ้ายบนของทางออก
  p.x = ex.x0 + 1; p.y = ex.y0; p.path = [{ x: ex.x0, y: ex.y0 }]; p.nextStepAt = 0;
  const r = room.map.exitAt(ex.x0, ex.y0); if (!r) throw new Error("ทางออกไม่มีช่อง");
  room.advance(p, now);
}

group("วาปครั้งเดียว + แนบ seq");
{
  const { room, p, log } = makeRoom();
  p.warpLockUntil = 0;
  stepIntoExit(room, p, 1000); await settle();
  const w = log.filter((m) => m.t === "warp");
  ok(w.length === 1 && w[0].map === room.map.exits[0].to && w[0].seq === 7, "เดินเข้าทางออก → warp 1 ข้อความ แนบ seq ของผู้เล่น", log);
  // เรียกซ้ำ (เช่น tick ถัดไป/ข้อความซ้อน): ไม่ส่ง warp อีก
  p.warping = true;
  await room.warp(p, "ban-pak-ao", "north"); await settle();
  ok(log.filter((m) => m.t === "warp").length === 1, "เรียก warp ซ้ำ → ไม่ส่งซ้ำ");
}
group("เพิ่งเข้าแมพ: ล็อกไม่ให้วาปซ้ำทันที");
{
  const { room, p, log } = makeRoom();
  p.warpLockUntil = Date.now() + 2000;
  stepIntoExit(room, p, Date.now()); await settle();
  ok(!log.some((m) => m.t === "warp") && room.players.has("p1") && p.path.length === 0, "ในช่วงล็อก: ไม่วาป ผู้เล่นยังอยู่ในห้อง หยุดหน้าทางออก", log);
  p.warpLockUntil = Date.now() - 1;
  stepIntoExit(room, p, Date.now()); await settle();
  ok(log.filter((m) => m.t === "warp").length === 1, "พ้นช่วงล็อก → วาปได้");
}
group("ข้อความจาก socket ที่วาปไปแล้ว ถูกทิ้งเงียบ ๆ (ไม่ปิด 4000)");
{
  const { room, p, ws, closes, log } = makeRoom();
  p.warpLockUntil = 0;
  stepIntoExit(room, p, 1000); await settle();
  await room.webSocketMessage(ws, JSON.stringify({ t: "move", x: 3, y: 3 }));
  await room.webSocketMessage(ws, JSON.stringify({ t: "attack", target: "m1" }));
  ok(closes.every((c) => c.code !== 4000), "socket เก่าส่ง move/attack มาช้า ๆ → ไม่ถูกปิดด้วย 4000", closes);
  ok(log.filter((m) => m.t === "warp").length === 1, "ไม่มีผลข้างเคียง");
  // socket แปลกหน้า (ไม่เคยเข้าห้อง) ยังถูกปิดตามเดิม
  const stranger = { send: () => {}, close: (c: number) => closes.push({ code: c }), deserializeAttachment: () => ({ id: "zz" }) };
  await room.webSocketMessage(stranger, JSON.stringify({ t: "move", x: 1, y: 1 }));
  ok(closes.some((c) => c.code === 4000), "socket ที่ไม่รู้จักจริง ๆ ยังถูกปิด 4000 ตามเดิม");
}
console.log(`\nผ่าน ${pass} ข้อ ไม่ผ่าน ${fail} ข้อ`); process.exit(fail ? 1 : 0);
