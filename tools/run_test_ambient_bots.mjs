// ตัวละครประกอบฉาก (MapRoom จริง + SQLite ในหน่วยความจำ): node tools/run_test_ambient_bots.mjs · รันสองรอบ (สวิตช์ตามไฟล์ + ปิด)
import { spawnSync } from "node:child_process";
let code = 0;
for (const extra of [[], ["--ambient-flag=off"]]) {
  const r = spawnSync(process.execPath, ["--no-warnings", "tools/run_ts.mjs", "tools/test_ambient_bots.ts", ...extra], { stdio: "inherit" });
  if (r.status !== 0) code = r.status ?? 1;
}
process.exit(code);
