// รัน tools/test_ranged.ts 4 รอบ (แพตช์สวิตช์ใน bundle เท่านั้น ไม่แก้ไฟล์จริง · ไม่ใช้ wrangler/D1 ของเกม):
//   1) ปิดทั้งหมด (ค่าจริงในไฟล์)  2) เปิดอาชีพ ปิดยิงไกล = เล่นเหมือนเดิม  3) เปิดยิงไกล ปิดอาชีพ = ไม่ทำงาน  4) เปิดทั้งคู่
import { spawnSync } from "node:child_process";
let code = 0;
for (const args of [["--all-off"], ["--all-off", "--class-flag=on"], ["--all-off", "--ranged-flag=on"], ["--all-off", "--class-flag=on", "--ranged-flag=on"], []]) {   // รอบสุดท้าย [] = ค่าจริงในไฟล์ (release/round2: เปิดหมด)
  console.log(`\n===== tools/test_ranged.ts ${args.join(" ") || "(ค่าจริงในไฟล์ = เปิดหมด)"} =====`);
  const r = spawnSync(process.execPath, ["--experimental-sqlite", "--no-warnings", "tools/run_ts.mjs", "tools/test_ranged.ts", ...args], { stdio: "inherit" });
  if (r.status !== 0) code = 1;
}
process.exit(code);
