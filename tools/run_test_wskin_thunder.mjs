// รัน tools/test_wskin_thunder.ts: bundle ด้วย esbuild (stub cloudflare:workers) แล้วรันด้วย node — ไม่ใช้ wrangler/ฐานข้อมูล
import { build } from "esbuild";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

const out = join(mkdtempSync(join(tmpdir(), "wm-")), "t.mjs");
await build({
  entryPoints: ["tools/test_wskin_thunder.ts"], bundle: true, platform: "node", format: "esm", outfile: out, logLevel: "error",
  plugins: [{
    name: "cf-stub",
    setup(b) {
      b.onResolve({ filter: /^cloudflare:workers$/ }, () => ({ path: "cf", namespace: "cf-stub" }));
      b.onResolve({ filter: /^phaser$/ }, () => ({ path: "phaser", namespace: "ph-stub" }));   // damageSkin.ts นำเข้า Phaser (เทสต์ใช้เฉพาะฟังก์ชันวาดล้วน)
      b.onLoad({ filter: /.*/, namespace: "ph-stub" }, () => ({ contents: "export default {};", loader: "js" }));
      b.onLoad({ filter: /.*/, namespace: "cf-stub" }, () => ({ contents: "export class DurableObject { constructor(ctx, env) { this.ctx = ctx; this.env = env; } }", loader: "js" }));
    },
  }],
});
const r = spawnSync(process.execPath, [out], { stdio: "inherit" });
process.exit(r.status ?? 1);
