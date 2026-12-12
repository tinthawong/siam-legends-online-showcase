// รัน tools/test_settings_prefs.ts: bundle ด้วย esbuild แล้วรันด้วย node — ไม่ใช้ wrangler/ฐานข้อมูล
import { build } from "esbuild";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

const out = join(mkdtempSync(join(tmpdir(), "settings-")), "t.mjs");
await build({ entryPoints: ["tools/test_settings_prefs.ts"], bundle: true, platform: "node", format: "esm", outfile: out, logLevel: "error" });
const r = spawnSync(process.execPath, [out], { stdio: "inherit" });
process.exit(r.status ?? 1);
