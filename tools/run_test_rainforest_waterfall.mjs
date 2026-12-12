// รัน tools/test_rainforest_waterfall.ts: bundle ด้วย esbuild (stub cloudflare:workers) แล้วรันด้วย node — ไม่ใช้ wrangler/ฐานข้อมูล
import { build } from "esbuild";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

const out = join(mkdtempSync(join(tmpdir(), "peat-")), "t.mjs");
await build({
  entryPoints: ["tools/test_rainforest_waterfall.ts"], bundle: true, platform: "node", format: "esm", outfile: out, logLevel: "error",
  plugins: [{
    name: "cf-stub",
    setup(b) {
      b.onResolve({ filter: /^cloudflare:workers$/ }, () => ({ path: "cf", namespace: "cf-stub" }));
      b.onLoad({ filter: /.*/, namespace: "cf-stub" }, () => ({ contents: "export class DurableObject { constructor(ctx, env) { this.ctx = ctx; this.env = env; } }", loader: "js" }));
    },
  }],
});
const r = spawnSync(process.execPath, [out], { stdio: "inherit" });
process.exit(r.status ?? 1);
