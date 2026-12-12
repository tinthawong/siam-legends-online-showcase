// รัน tools/test_class.ts สองรอบ: สวิตช์อาชีพปิด (ของจริง) และเปิด (จำลองใน bundle ไม่แก้ไฟล์ · เปิดอุปกรณ์ฐานให้ด้วย) · ไม่ใช้ wrangler/D1 ของเกม
import { spawnSync } from "node:child_process";
let code = 0;
// รอบ 3: เปิดสกิลที่ต้องเรียนด้วย (ทดสอบกรองสกิลตามอาชีพ) — ทุกรอบเป็นการแพตช์ใน bundle ไม่แก้ไฟล์จริง
for (const args of [["--all-off"], ["--all-off", "--class-flag=on"], ["--all-off", "--class-flag=on", "--skill-flag=on"]]) {
  const r = spawnSync(process.execPath, ["--no-warnings", "tools/run_ts.mjs", "tools/test_class.ts", ...args], { stdio: "inherit" });
  if (r.status !== 0) code = 1;
}
process.exit(code);
