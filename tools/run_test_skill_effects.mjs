// รัน tools/test_skill_effects.ts สองรอบ: สวิตช์ปิด (ไฟล์จริง) และเปิด (แพตช์ใน bundle เท่านั้น ไม่แก้ไฟล์) — node tools/run_test_skill_effects.mjs
import { spawnSync } from "node:child_process";
let code = 0;
for (const args of [["--all-off"], ["--all-off", "--status-flag=on", "--skill-flag=on", "--class-flag=on"], ["--all-off", "--status-flag=on", "--skill-flag=on", "--class-flag=on", "--ranged-flag=on"]]) {
  const r = spawnSync(process.execPath, ["--no-warnings", "tools/run_ts.mjs", "tools/test_skill_effects.ts", ...args], { stdio: "inherit" });
  if (r.status !== 0) code = 1;
}
process.exit(code);
