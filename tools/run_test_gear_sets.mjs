// เซ็ตอุปกรณ์ T1–T10: node tools/run_test_gear_sets.mjs · รัน 2 รอบ: ค่าจริงในไฟล์ (เปิด) และ --gearset-flag=off (จำลองปิดใน bundle · ตารางเดิม)
import { spawnSync } from "node:child_process";
let code = 0;
for (const args of [[], ["--gearset-flag=off"]]) {
  const r = spawnSync(process.execPath, ["--no-warnings", "tools/run_ts.mjs", "tools/test_gear_sets.ts", ...args], { stdio: "inherit" });
  if (r.status !== 0) code = 1;
}
process.exit(code);
