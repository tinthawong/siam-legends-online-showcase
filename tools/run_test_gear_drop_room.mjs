// ดรอปอุปกรณ์เมื่อเปิดเซ็ตอุปกรณ์ (MapRoom จริง + SQLite ในหน่วยความจำ): node tools/run_test_gear_drop_room.mjs
import { spawnSync } from "node:child_process";
const r = spawnSync(process.execPath, ["--no-warnings", "tools/run_ts.mjs", "tools/test_gear_drop_room.ts", "--sources-flag=on"], { stdio: "inherit" });
process.exit(r.status ?? 1);
