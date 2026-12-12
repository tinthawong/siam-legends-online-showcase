// รัน tools/test_quest_tracker.ts: bundle ด้วย esbuild แล้วรันด้วย node — ไม่ใช้ wrangler/ฐานข้อมูล
import { build } from "esbuild";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

const out = join(mkdtempSync(join(tmpdir(), "qtm-")), "t.mjs");
await build({ entryPoints: ["tools/test_quest_tracker.ts"], bundle: true, platform: "node", format: "esm", outfile: out, logLevel: "error" });
const r = spawnSync(process.execPath, [out], { stdio: "inherit" });
process.exit(r.status ?? 1);
