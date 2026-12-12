// รัน tools/test_gc_equip_count.ts (การ์ดกาชาใส่อุปกรณ์แล้วจำนวนในคลังการ์ดลดสองเท่า): bundle ด้วย esbuild (stub cloudflare:workers) แล้วรันด้วย node — ไม่ใช้ wrangler/ฐานข้อมูล
import { build } from "esbuild";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

const out = join(mkdtempSync(join(tmpdir(), "wm-")), "t.mjs");
await build({
  entryPoints: ["tools/test_gc_equip_count.ts"], bundle: true, platform: "node", format: "esm", outfile: out, logLevel: "error", loader: { ".css": "empty" },   // หน้ากาชาฝั่ง client import CSS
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
