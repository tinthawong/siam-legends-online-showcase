// เทสต์ย้ายการเลือกสายไปขั้น 3 (ผู้ใช้สั่ง 2026-10-20): ตัวที่เลือกสายไว้แต่เลเวล < 100 → โหลดสกิลแล้วถอนสาย + คืนแต้มที่ลงในสาย (สกิลขั้นอื่นคงเดิม)
// ตัวที่เลเวล ≥ 100 ไม่ถูกแตะ · ตัวละครใหม่เกิดที่ลานหน้าวังนครสุวรรณ · รัน: node tools/run_ts.mjs tools/test_path_revoke.ts
import { DatabaseSync } from "node:sqlite";
import { readdirSync, readFileSync } from "node:fs";
import { MapRoom } from "../server/src/MapRoom";
import { getMap, NEW_CHAR_MAP, newCharSpawn } from "../shared/map";
import { PATH_UNLOCK_LEVEL } from "../shared/classPathConfig";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log("  ✗", n, info ?? ""); } };
function mk(level: number, rows: [string, number][], spent: number) {
  const db = new DatabaseSync(":memory:");
  for (const f of readdirSync("migrations").filter((x) => x.endsWith(".sql")).sort()) db.exec(readFileSync(`migrations/${f}`, "utf8"));
  db.prepare("INSERT INTO characters (user_id, name, level, exp, map, x, y, gender, hair, eyes, str, agi, vit, int, dex, luk, stat_points, created_at, updated_at, equip, money, \"class\") VALUES ('u1', 'ทดสอบ', ?, 0, 'ban-pak-ao', 5, 5, 'male', 'black', 'brown', 5, 5, 5, 5, 5, 5, 0, 0, 0, '{}', 0, 'muay')").run(level);
  db.prepare("UPDATE characters SET skill_points_spent = ? WHERE user_id = 'u1'").run(spent);
  for (const [k, v] of rows) db.prepare("INSERT INTO character_skills (user_id, skill_id, level) VALUES ('u1', ?, ?)").run(k, v);
  type S = { sql: string; params: unknown[]; bind(...v: unknown[]): S; all<T>(): Promise<{ results: T[] }>; first<T>(): Promise<T | null>; run(): Promise<unknown> };
  const st = (sql: string, params: unknown[] = []): S => ({ sql, params, bind: (...v) => st(sql, v), all: async <T,>() => ({ results: db.prepare(sql).all(...(params as never[])) as T[] }), first: async <T,>() => (db.prepare(sql).get(...(params as never[])) as T) ?? null, run: async () => db.prepare(sql).run(...(params as never[])) });
  const d1 = { prepare: (sql: string) => st(sql), batch: async (ss: S[]) => { db.exec("BEGIN"); try { for (const s of ss) db.prepare(s.sql).run(...(s.params as never[])); db.exec("COMMIT"); } catch (e) { db.exec("ROLLBACK"); throw e; } return []; } };
  const room = new MapRoom({ getWebSockets: () => [] } as never, { DB: d1, CHAT_HUB: { idFromName: () => "w", get: () => new Proxy({}, { get: () => () => Promise.resolve() }) } } as never) as unknown as Record<string, any>;
  room.map = getMap("ban-pak-ao");
  const log: Record<string, any>[] = [];
  const p: Record<string, any> = { id: "p1", kind: "player", userId: "u1", name: "ทดสอบ", level, cls: "muay", ws: { send: (s: string) => log.push(JSON.parse(s)), close: () => {} }, quests: { active: {}, done: [] } };
  room.players.set("p1", p);
  const q = <T,>(sql: string) => db.prepare(sql).all() as T[];
  return { room, p, log, q };
}
const rows: [string, number][] = [["muay_v1_a1", 3], ["path:muay_tiger", 1], ["muay_tiger_a1", 4], ["muay_tiger_t1", 2]];
{
  const r = mk(80, rows, 3 + 4 * 2 + 2 * 3);   // ขั้น 1: 3 แต้ม · สาย: a1 ค่า 2/ระดับ ×4 + t1 ค่า 3/ระดับ ×2 = 14
  r.room.recalc = () => {}; r.room.skillModsChanged = () => {};
  await r.room.skillWelcome(r.p);
  const left = r.q<{ skill_id: string }>("SELECT skill_id FROM character_skills WHERE user_id = 'u1'").map((x) => x.skill_id).sort();
  ok(left.join() === "muay_v1_a1", "Lv80 เลือกสายไว้ → ถอนแถว path + สกิลสายออก เหลือสกิลขั้น 1", left);
  ok(r.q<{ s: number }>("SELECT skill_points_spent AS s FROM characters").at(0)?.s === 3, "แต้มที่ใช้ไปเหลือเฉพาะขั้น 1 (คืนแต้มสาย 14)", r.q("SELECT skill_points_spent FROM characters"));
  ok(r.p.skl.spent === 3 && !r.p.skl.levels["path:muay_tiger"], "หน่วยความจำตรงกับ D1");
  ok(r.log.some((m) => m.t === "notice" && String(m.text).includes("คืนแต้ม")), "แจ้งผู้เล่น");
}
{
  const r = mk(PATH_UNLOCK_LEVEL, rows, 15);
  r.room.recalc = () => {}; r.room.skillModsChanged = () => {};
  await r.room.skillWelcome(r.p);
  ok(r.q("SELECT 1 FROM character_skills WHERE user_id = 'u1'").length === 4 && r.p.skl.spent === 15, "Lv100 ไม่ถูกแตะ");
}
{
  const s = newCharSpawn(), M = getMap(NEW_CHAR_MAP);
  // จุดเกิดย้ายเป็น (48,36) ตาม commit 11b300ae (entry newchar = 1552,1168 ใน nakhon-suwan.json)
  ok(NEW_CHAR_MAP === "nakhon-suwan" && s.x === 23 && s.y === 15 && M.isWalkable(s.x, s.y) && !M.exitAt(s.x, s.y), "ตัวละครใหม่เกิดกลางลานวังนครสุวรรณ (23,15) · ผัง v7", s);
}
console.log(`ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
