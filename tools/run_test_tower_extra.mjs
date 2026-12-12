// รัน tools/test_tower_extra.ts (esbuild bundle + node · ไม่ใช้ wrangler/ฐานข้อมูล)
import { spawnSync } from "node:child_process";
const r = spawnSync(process.execPath, ["--no-warnings", "tools/run_ts.mjs", "tools/test_tower_extra.ts"], { stdio: "inherit" });
process.exit(r.status ?? 1);
