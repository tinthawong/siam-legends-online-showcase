// เทสต์เลือดมอนฟื้น 2 รอบ: เปิด (ค่าจริงในไฟล์) และปิด (แพตช์ MONSTER_REGEN_ENABLED = false เฉพาะ bundle) — ไม่ใช้ wrangler/D1
import { spawnSync } from "node:child_process";
let code = 0;
for (const args of [[], ["--regen-flag=off"]]) {
  const r = spawnSync(process.execPath, ["--no-warnings", "tools/run_ts.mjs", "tools/test_monster_regen.ts", ...args], { stdio: "inherit" });
  if (r.status !== 0) code = 1;
}
process.exit(code);
