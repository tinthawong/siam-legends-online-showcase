// ค่าสุ่มอุปกรณ์ฝั่ง server (SQLite ในหน่วยความจำ ไม่แตะ D1 จริง): node tools/run_test_gear_roll_store.mjs
import { spawnSync } from "node:child_process";
const r = spawnSync(process.execPath, ["--no-warnings", "tools/run_ts.mjs", "tools/test_gear_roll_store.ts"], { stdio: "inherit" });
process.exit(r.status ?? 1);
