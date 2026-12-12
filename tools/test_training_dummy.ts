// หุ่นซ้อมดาเมจในนครสุวรรณ: 5 ตัว เรียงแถว ห่างกัน ยืนบนช่องเดินได้ · ไม่ตาย/ไม่ตีกลับ (ตามนิยาม)
import { getMap, DUMMY_MOB } from "../shared/map";
import { MOBS } from "../shared/game";
import { existsSync } from "node:fs";
let pass = 0, fail = 0;
const ok = (c: boolean, n: string, x?: unknown) => { if (c) pass++; else { fail++; console.log("  ✗", n, x ?? ""); } };
const m = getMap("nakhon-suwan"), d = MOBS[DUMMY_MOB];
ok(!!d && d.dummy === true && d.sheet === "training-dummy", "มีนิยามหุ่นซ้อม");
ok(m.dummyCells.length === 0 && !m.zones[DUMMY_MOB], "นครสุวรรณไม่มีหุ่นซ้อมแล้ว (ผู้ใช้สั่งเอาออก 2026-11-02)", m.dummyCells.length);
ok(!d.retaliate && !d.atk && d.maxHp >= 1e9 && d.exp === 0 && !d.drop, "ไม่ตีกลับ ไม่ให้ EXP/ของ เลือดมหาศาล");
ok(existsSync("client/public/sprites/monsters/training-dummy/sheet.json") && existsSync("client/public/sprites/monsters/training-dummy/idle_0.png") && existsSync("client/public/sprites/monsters/training-dummy/walk_0.png"), "ไฟล์ภาพครบ");
ok(Object.keys(getMap("ban-pak-ao").zones).every((k) => k !== DUMMY_MOB), "แมพอื่นไม่มีหุ่น");
console.log(`ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
if (fail) process.exit(1);
