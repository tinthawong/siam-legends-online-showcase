// เทสต์ความสอดคล้องของเอฟเฟกต์บัฟอาชีพ (classSprites/buffVfx.ts): id สกิลบัฟ ↔ ตารางสกิล/สถานะที่ server ส่ง ↔ ขนาดเซลล์สไปรต์ ↔ ชุดใน GameScene
// ส่วนการวาด/จางออก/เก็บกวาดทดสอบในเบราว์เซอร์จริง (fix-preview.html?cls=...) · รัน: node tools/run_test_buff_vfx.mjs
import { readFileSync } from "node:fs";
import SK from "../shared/data/skills.json";
import { CLASSES } from "../client/src/classSprites/vfx/classBuff";
import { ANCHORS } from "../client/src/classSprites/vfx/eyeFlame";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };
const group = (s: string) => console.log(`• ${s}`);
const anims = JSON.parse(readFileSync("client/public/sprites/class/class_anims.json", "utf8")) as { classes: Record<string, { cell: number; anims: Record<string, Record<string, unknown>> }> };
const learn = (SK as unknown as { learnable: { id: string; kind: string; class: string; implemented: boolean }[] }).learnable;
// buffVfx.ts import Phaser (ใช้ในเบราว์เซอร์เท่านั้น) จึงอ่านตาราง BUFF_VFX จากข้อความต้นฉบับแทนการ import
const bsrc = readFileSync("client/src/classSprites/buffVfx.ts", "utf8");
const BUFF_VFX: Record<string, string> = Object.fromEntries([...(/export const BUFF_VFX = \{([\s\S]*?)\} as const/.exec(bsrc)?.[1] ?? "").matchAll(/(\w+):\s*"(\w+)"/g)].map((x) => [x[1], x[2]]));
const buffs = learn.filter((s) => s.kind === "buff");

group("ทุกสกิลบัฟในตารางมีเอฟเฟกต์ และกลับกัน");
ok(buffs.length === 5 && buffs.every((s) => s.implemented), "ตารางมีสกิลบัฟ 5 ตัว (ทุกอาชีพ + พรปราบมาร) ใช้งานจริงทั้งหมด", buffs.map((s) => s.id));
ok(Object.keys(BUFF_VFX).sort().join() === buffs.map((s) => s.id).sort().join(), "BUFF_VFX ครอบคลุมสกิลบัฟทุกตัวพอดี", Object.keys(BUFF_VFX));

group("ขนาดเซลล์ของเอฟเฟกต์ตรงกับแผ่นสไปรต์อาชีพ");
ok(anims.classes.muay.cell === 64, "นักมวย 64 (ตาลุกเป็นไฟ)");
ok(CLASSES.gun.cell === anims.classes.gun.cell && CLASSES.dual.cell === anims.classes.twinblade.cell && CLASSES.hermit.cell === anims.classes.mage.cell, "ปืน/ดาบคู่/ฤๅษี ขนาดเซลล์ตรงกับ class_anims.json", [CLASSES.gun.cell, anims.classes.gun.cell, CLASSES.dual.cell, anims.classes.twinblade.cell, CLASSES.hermit.cell, anims.classes.mage.cell]);
ok(Object.keys(anims.classes).every((c) => !!anims.classes[c].anims.skill_buff?.east), "ทุกอาชีพมีท่า skill_buff ทิศ east ในแผ่น (ใช้เล่นตอนใช้บัฟ)");

group("ตำแหน่งตา 5 ทิศ และแผงทิศในเกม");
const dirs = ["S", "SE", "E", "W", "SW"];
ok(dirs.every((d) => (ANCHORS as Record<string, number[][]>)[d]?.length > 0) && dirs.every((d) => [CLASSES.gun, CLASSES.dual, CLASSES.hermit].every((c) => (c.anchors as Record<string, number[][]>)[d]?.length > 0)), "ทุกอาชีพมีตำแหน่งตาครบ S/SE/E/W/SW");

group("GameScene ไม่ฝังรหัสสกิลบัฟ");
const gs = readFileSync("client/src/GameScene.ts", "utf8");
ok(!Object.keys(BUFF_VFX).some((id) => gs.includes(id)), "GameScene (main chunk) ไม่มีรหัสสกิลบัฟ — รหัสอยู่ใน chunk ของ buffVfx เท่านั้น (เทสต์ status bundle ห้ามมีใน main)");
ok(/buffVfx\?\.isBuff\(m\.skill\)/.test(gs), "GameScene ถาม buffVfx.isBuff ตอน cast");
ok(!/from "\.\/classSprites\/buffVfx"/.test(gs.replace(/import type[^\n]*\n/g, "")), "GameScene ไม่ import buffVfx แบบ static (มีแต่ import type)");

console.log(`\nผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
