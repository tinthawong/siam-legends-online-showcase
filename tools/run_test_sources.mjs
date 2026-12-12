// รัน tools/test_sources.ts สองรอบ: สวิตช์ ITEM_SOURCES_ENABLED ปิด (ของจริง) และเปิด (จำลองใน bundle ไม่แก้ไฟล์ · เปิดระบบอาชีพ+อุปกรณ์ฐานให้ด้วย) · ไม่ใช้ wrangler/D1 ของเกม
import { spawnSync } from "node:child_process";
let code = 0;
for (const args of [["--gearset-flag=off"], ["--gearset-flag=off", "--sources-flag=on"]]) {   // ชุดนี้ตรวจกฎดรอป/ร้านตามช่วงเลเวลมอนเดิม → ปิดเซ็ตอุปกรณ์ใน bundle · เมื่อเปิดอยู่ใน test_gear_sets
  const r = spawnSync(process.execPath, ["--no-warnings", "tools/run_ts.mjs", "tools/test_sources.ts", ...args], { stdio: "inherit" });
  if (r.status !== 0) code = 1;
}
process.exit(code);
