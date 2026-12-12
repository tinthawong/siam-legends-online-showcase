// สร้างวิกิ (tools/build_wiki.ts → client/public/wiki/): bundle ด้วย esbuild แล้วรันด้วย node
import { build } from "esbuild";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

const out = join(mkdtempSync(join(tmpdir(), "wb-")), "t.mjs");
await build({
  entryPoints: ["tools/build_wiki.ts"], bundle: true, platform: "node", format: "esm", outfile: out, logLevel: "error",
  plugins: [{
    name: "cf-stub",
    setup(b) {
      b.onResolve({ filter: /^cloudflare:workers$/ }, () => ({ path: "cf", namespace: "cf-stub" }));
      b.onLoad({ filter: /.*/, namespace: "cf-stub" }, () => ({ contents: "export class DurableObject { constructor(ctx, env) { this.ctx = ctx; this.env = env; } }", loader: "js" }));
    },
  }],
});
const r = spawnSync(process.execPath, [out], { stdio: "inherit", cwd: process.cwd() });
process.exit(r.status ?? 1);
