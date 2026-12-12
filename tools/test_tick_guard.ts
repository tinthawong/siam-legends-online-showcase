// เทสต์ tick ของ MapRoom ทนข้อผิดพลาด: ผู้เล่น/มอนตัวหนึ่งพัง ตัวอื่นและรอบบันทึก (autosave) ยังทำ · log ไม่ถี่ (2026-11-05)
// รัน: node tools/run_ts.mjs tools/test_tick_guard.ts
import { MapRoom } from "../server/src/MapRoom";
import { getMap } from "../shared/map";
import { derive, newStats } from "../shared/game";
import { NO_GEAR } from "../shared/equipment";
import { PLAYER_MOVE_MS } from "../shared/constants";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, i?: unknown) => { if (c) pass++; else { fail++; console.log("  ✗", n, i ?? ""); } };

const room = new MapRoom({ getWebSockets: () => [] } as never, { DB: { prepare: () => ({}), batch: async () => [] } } as never) as unknown as Record<string, any>;
room.map = getMap("ban-pak-ao");
room.spawnMobs();
const st = newStats(), der = derive(5, st, NO_GEAR);
const mk = (id: string) => ({ id, kind: "player", name: id, userId: `user-${id}-0000`, x: 10, y: 10, hp: der.maxHp, maxHp: der.maxHp, sp: der.maxSp, maxSp: der.maxSp, level: 5, dead: false, ws: { send: () => {} }, der, st: { ...st }, gear: NO_GEAR, money: 0, quests: { active: {}, done: [] }, inv: new Map(), equip: {}, items: [], path: [], target: null, auto: false, skillReady: {}, skill: null, mapId: "ban-pak-ao", moveMs: PLAYER_MOVE_MS, nextAttackAt: 0, dashEndAt: 0, cls: null, saveAt: 0 });
const a = mk("a"), b = mk("b");
room.players.set("a", a); room.players.set("b", b);
const updated: string[] = [], regen: string[] = [], saved: string[][] = [];
room.updatePlayer = (p: any) => { if (p.id === "a") throw new Error("พังทดสอบ"); updated.push(p.id); };
room.regen = (p: any) => { regen.push(p.id); };
room.autoPotion = () => {}; room.partyTick = () => {}; Object.defineProperty(room, "achs", { value: { poll: () => {} } });
room.save = async (ps: any[]) => { saved.push(ps.map((x) => x.id)); };
room.chatPresence = () => {};
let mobCalls = 0, first = true;
room.advance = (e: any) => { if (e.kind !== "player") { mobCalls++; if (first) { first = false; throw new Error("มอนพังทดสอบ"); } } };
room.nextSaveAt = 0;
const errs: string[] = [];
const oe = console.error;
console.error = (...x: unknown[]) => { errs.push(String(x[0])); };
let threw = false;
try { room.tick(); room.tick(); room.tick(); } catch { threw = true; }
console.error = oe;
ok(!threw, "tick ไม่โยนข้อผิดพลาดออกมา");
ok(updated.filter((x) => x === "b").length === 3, "ผู้เล่นอื่นยังอัปเดตทุก tick", updated);
ok(regen.includes("a") && regen.includes("b"), "ส่วนถัดไป (ฟื้นเลือด) ยังทำ รวมทั้งผู้เล่นที่พัง", regen);
ok(saved.length >= 1 && saved[0].includes("a") && saved[0].includes("b"), "รอบบันทึกยังทำ (รวมคนที่พัง)", saved);
ok(mobCalls > 1, "มอนตัวอื่นยังทำงาน", mobCalls);
const pErr = errs.filter((x) => x.includes("[tick-error]") && x.includes(" player"));
ok(pErr.length === 1, "log ผู้เล่นพังครั้งเดียวใน 10 วิ (ไม่ถี่ทุก tick)", errs);
ok(errs.some((x) => x.includes(" mob")), "log มอนพัง", errs);

console.log(`\nผล: ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
