// รัน tools/test_quest_level.ts (เควสละ 1 เลเวล) ทั้งสวิตช์เปิดและปิด — ไม่ใช้ wrangler/ฐานข้อมูล
import { spawnSync } from "node:child_process";
for (const mode of ["on", "off"]) {
  const r = spawnSync(process.execPath, ["--no-warnings", "tools/run_ts.mjs", "tools/test_quest_level.ts", `--questlevel-flag=${mode}`], { stdio: "inherit" });
  if (r.status !== 0) process.exit(r.status ?? 1);
}
