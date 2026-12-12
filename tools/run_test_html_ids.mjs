import { build } from "esbuild";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
const out = join(mkdtempSync(join(tmpdir(), "hi-")), "t.mjs");
await build({ entryPoints: ["tools/test_html_ids.ts"], bundle: true, platform: "node", format: "esm", outfile: out, logLevel: "error" });
process.exit(spawnSync(process.execPath, [out, ...process.argv.slice(2)], { stdio: "inherit" }).status ?? 1);
