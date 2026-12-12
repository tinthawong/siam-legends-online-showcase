// ล็อกค่าสวิตช์ของ release/round2 (ค่าจริงในไฟล์ ไม่แพตช์): node tools/run_test_round2_switches.mjs
import { spawnSync } from "node:child_process";
const r = spawnSync(process.execPath, ["--no-warnings", "tools/run_ts.mjs", "tools/test_round2_switches.ts"], { stdio: "inherit" });
process.exit(r.status ?? 1);
