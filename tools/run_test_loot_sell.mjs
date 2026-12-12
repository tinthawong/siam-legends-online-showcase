// เทสต์ขายของมอน 2 รอบ: ปิด (แพตช์ LOOT_SELL_ENABLED = false เฉพาะ bundle · ค่าจริงในไฟล์เปิดแล้ว) และเปิด (ค่าจริง) — ไม่ใช้ wrangler/D1
import { spawnSync } from "node:child_process";
let code = 0;
for (const args of [["--loot-flag=off"], ["--loot-flag=on"]]) {
  const r = spawnSync(process.execPath, ["--no-warnings", "tools/run_ts.mjs", "tools/test_loot_sell.ts", ...args], { stdio: "inherit" });
  if (r.status !== 0) code = 1;
}
process.exit(code);
