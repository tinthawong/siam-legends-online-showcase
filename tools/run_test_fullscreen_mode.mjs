// เทสต์ตรรกะโหมดเต็มจอ — node tools/run_test_fullscreen_mode.mjs
import { spawnSync } from "node:child_process";
const r = spawnSync(process.execPath, ["--no-warnings", "tools/run_ts.mjs", "tools/test_fullscreen_mode.ts"], { stdio: "inherit" });
process.exit(r.status ?? 1);
