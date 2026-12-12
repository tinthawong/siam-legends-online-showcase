import { build } from "esbuild";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
const out = join(mkdtempSync(join(tmpdir(), "vbsp-")), "t.mjs");
await build({ entryPoints: ["tools/analyze_veteran_bot_spots.ts"], bundle: true, platform: "node", format: "esm", outfile: out, logLevel: "error" });
process.exit(spawnSync(process.execPath, [out], { stdio: "inherit", env: { ...process.env, VB_ANALYZE: "1" } }).status ?? 1);
