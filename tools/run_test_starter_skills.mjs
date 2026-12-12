// รัน tools/test_starter_skills.ts 2 รอบ: ค่าจริงในไฟล์ (STARTER_SKILLS_REMOVED_ON_CLASS = true) และแพตช์เป็น false เฉพาะในบันเดิล (ไม่แก้ไฟล์จริง) → ต้องกลับเป็นเดิมทุกอย่าง
//   node tools/run_test_starter_skills.mjs   (ไม่ใช้ wrangler/ฐานข้อมูลจริง)
import { build } from "esbuild";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

const run = async (sw) => {
  const out = join(mkdtempSync(join(tmpdir(), "ss-")), "t.mjs");
  await build({
    entryPoints: ["tools/test_starter_skills.ts"], bundle: true, platform: "node", format: "esm", outfile: out, logLevel: "error",
    plugins: [{
      name: "stubs",
      setup(b) {
        b.onResolve({ filter: /^cloudflare:workers$/ }, () => ({ path: "cf", namespace: "cf-stub" }));
        b.onLoad({ filter: /.*/, namespace: "cf-stub" }, () => ({ contents: "export class DurableObject { constructor(ctx, env) { this.ctx = ctx; this.env = env; } }", loader: "js" }));
        b.onLoad({ filter: /skillConfig\.ts$/ }, (a) => {
          const src = readFileSync(a.path, "utf8");
          const re = /export const STARTER_SKILLS_REMOVED_ON_CLASS = (?:false|true);/;
          if (!re.test(src)) throw new Error("แพตช์สวิตช์ไม่เจอบรรทัด STARTER_SKILLS_REMOVED_ON_CLASS");
          return { contents: src.replace(re, `export const STARTER_SKILLS_REMOVED_ON_CLASS = ${sw === "on"};`), loader: "ts" };
        });
      },
    }],
  });
  return spawnSync(process.execPath, ["--experimental-sqlite", "--no-warnings", out], { stdio: "inherit" }).status ?? 1;
};
let bad = 0;
for (const sw of ["on", "off"]) { console.log(`\n===== STARTER_SKILLS_REMOVED_ON_CLASS=${sw === "on"} =====`); bad += (await run(sw)) === 0 ? 0 : 1; }
process.exit(bad ? 1 : 0);
