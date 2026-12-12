// เทสต์ปรับมอน (HP/EXP) 2 รอบ: เปิด (ค่าจริงในไฟล์) และปิด (แพตช์ MONSTER_TUNING_ENABLED = false เฉพาะ bundle) — ไม่ใช้ wrangler/D1
import { spawnSync } from "node:child_process";
let code = 0;
for (const args of [[], ["--tuning-flag=off"]]) {
  const r = spawnSync(process.execPath, ["--no-warnings", "tools/run_ts.mjs", "tools/test_monster_tuning.ts", ...args], { stdio: "inherit" });
  if (r.status !== 0) code = 1;
}
process.exit(code);
