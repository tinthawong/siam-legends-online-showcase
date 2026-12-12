// เทสต์ฝั่ง client ของระบบสถานะ (โมเดลแสดงผล + ตัววางกล่องบัฟ + flag) — node tools/run_test_status_ui.mjs
import { spawnSync } from "node:child_process";
const r = spawnSync(process.execPath, ["--no-warnings", "tools/run_ts.mjs", "tools/test_status_ui.ts"], { stdio: "inherit" });
process.exit(r.status ?? 1);
