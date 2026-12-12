// เทสต์โมเดลสถานะ + derive + เรขาคณิตสกิล (ขั้น B2) — ฟังก์ชันล้วน ไม่ต้องเปิดสวิตช์ · node tools/run_test_status_model.mjs
import { spawnSync } from "node:child_process";
const r = spawnSync(process.execPath, ["--no-warnings", "tools/run_ts.mjs", "tools/test_status_model.ts", "--all-off"], { stdio: "inherit" });
process.exit(r.status ?? 1);
