import { spawnSync } from "node:child_process";
process.exit(spawnSync(process.execPath, ["--no-warnings", "tools/run_ts.mjs", "tools/test_exit_walk.ts"], { stdio: "inherit" }).status ?? 1);
