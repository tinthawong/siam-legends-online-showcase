import { spawnSync } from "node:child_process";
process.exit(spawnSync(process.execPath, ["--no-warnings", "tools/run_ts.mjs", "tools/test_warp_guard.ts"], { stdio: "inherit" }).status ?? 1);
