// ตรวจข้อมูล/ไฟล์ภาพมอน: ทุกมอนใน MOBS (และทุกมอนที่เกิดในแมพ) ต้องมี sheet.json + ทุกเฟรมที่ระบุอยู่ในโฟลเดอร์ client/public/sprites/monsters
// (ข้อมูลหาภาพไม่เจอ = ขึ้นภาพ "?" + รายงานรหัสใน client — เทสต์นี้รายงานรหัสที่หาไม่เจอจากฝั่งข้อมูล) · node tools/run_test_mob_assets.mjs
import { existsSync, readFileSync } from "node:fs";
import { MOBS } from "../shared/game";
import { MAPS } from "../shared/map";
let pass = 0, fail = 0;
const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };
const root = "client/public/sprites/monsters";
const missing: string[] = [];
for (const [id, d] of Object.entries(MOBS)) {
  if (d.structure) continue;   // ศึกชิงเมือง: ประตู/ศิลาเป็นภาพใน ui/siege/obj (siege/siegeWorld.ts) ไม่มี sheet
  if (!d.sheet) { missing.push(`${id}: ไม่มี sheet`); continue; }
  for (const part of ["", ...(d.sheetParts ?? [])]) {
    const dir = `${root}/${d.sheet}${part ? `/${part}` : ""}`, f = `${dir}/sheet.json`;
    if (!existsSync(f)) { missing.push(`${id}: ไม่มี ${f}`); continue; }
    const j = JSON.parse(readFileSync(f, "utf8")) as { animations: Record<string, { frames: string[] }> };
    for (const a of Object.values(j.animations)) for (const fr of a.frames) if (!existsSync(`${dir}/${fr}`)) missing.push(`${id}: ไม่มีเฟรม ${dir}/${fr}`);
  }
}
ok(missing.length === 0, "ทุกมอนใน MOBS มี sheet.json และเฟรมครบ", missing.slice(0, 20));
for (const [mid, m] of Object.entries(MAPS)) for (const t of Object.keys(m.zones)) ok(!!MOBS[t]?.sheet, `แมพ ${mid}: มอนที่เกิด "${t}" มีใน MOBS และมี sheet`);
console.log(`ผ่าน ${pass} ข้อ ไม่ผ่าน ${fail} ข้อ`); process.exit(fail ? 1 : 0);
