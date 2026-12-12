// รัน tools/test_death.ts สองรอบ: สวิตช์ DEATH_REVIVE_ENABLED เปิด (ค่าจริง) และปิด (จำลองใน bundle ไม่แก้ไฟล์ = พฤติกรรมเดิม) · ไม่ใช้ wrangler/D1 ของเกม
import { spawnSync } from "node:child_process";
let code = 0;
for (const args of [[], ["--death-flag=off"]]) {
  const r = spawnSync(process.execPath, ["--no-warnings", "tools/run_ts.mjs", "tools/test_death.ts", ...args], { stdio: "inherit" });
  if (r.status !== 0) code = 1;
}
process.exit(code);
