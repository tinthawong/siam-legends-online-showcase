import { build } from "esbuild";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
const out = join(mkdtempSync(join(tmpdir(), "vb-")), "t.mjs");
await build({ entryPoints: ["tools/test_veteran_bot.ts"], bundle: true, platform: "node", format: "esm", outfile: out, logLevel: "error" });
process.exit(spawnSync(process.execPath, [out], { stdio: "inherit" }).status ?? 1);
