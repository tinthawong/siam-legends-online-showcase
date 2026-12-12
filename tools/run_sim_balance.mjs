// รัน tools/sim_balance.ts: bundle ด้วย esbuild แล้วรันด้วย node (ใช้ node:sqlite ในหน่วยความจำ) — ไม่ใช้ wrangler/ฐานข้อมูลของเกม
import { build } from "esbuild";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

const out = join(mkdtempSync(join(tmpdir(), "pt-")), "t.mjs");
await build({
  entryPoints: ["tools/sim_balance.ts"], bundle: true, platform: "node", format: "esm", outfile: out, logLevel: "error",
  plugins: [{
    name: "cf-stub",
    setup(b) {
      b.onResolve({ filter: /^cloudflare:workers$/ }, () => ({ path: "cf", namespace: "cf-stub" }));
      b.onLoad({ filter: /.*/, namespace: "cf-stub" }, () => ({ contents: "export class DurableObject { constructor(ctx, env) { this.ctx = ctx; this.env = env; } }", loader: "js" }));
    },
  }],
});
const r = spawnSync(process.execPath, [out, ...process.argv.slice(2)], { stdio: "inherit" });
process.exit(r.status ?? 1);
