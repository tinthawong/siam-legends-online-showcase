// รัน tools/test_skill_server.ts สองรอบ: SKILL_SWITCH=off (ค่าจริงในไฟล์ = ปิด) และ on (แพตช์ SKILL_LEARN_ENABLED เป็น true เฉพาะในบันเดิลทดสอบ ไม่แก้ไฟล์จริง)
// ไม่ใช้ wrangler/ฐานข้อมูลจริง · node tools/run_test_skill_server.mjs [--mutate-config=<regex>=<แทน>]  (ใช้โดย tools/mutation_skill_server.mjs)
import { build } from "esbuild";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

const run = async (sw) => {
  const out = join(mkdtempSync(join(tmpdir(), "sk-")), "t.mjs");
  await build({
    entryPoints: ["tools/test_skill_server.ts"], bundle: true, platform: "node", format: "esm", outfile: out, logLevel: "error",
    plugins: [{
      name: "stubs",
      setup(b) {
        b.onResolve({ filter: /^cloudflare:workers$/ }, () => ({ path: "cf", namespace: "cf-stub" }));
        b.onLoad({ filter: /.*/, namespace: "cf-stub" }, () => ({ contents: "export class DurableObject { constructor(ctx, env) { this.ctx = ctx; this.env = env; } }", loader: "js" }));
        // release/round2: ชุดนี้ตรวจสกิล B1 ล้วน ๆ → สวิตช์อื่น (อาชีพ/อุปกรณ์/สถานะ/แหล่งไอเท็ม/ยิงไกล) ปิดในบันเดิล (ค่าจริงในไฟล์เป็น true หมด)
        for (const [mod, flag] of [["classConfig", "CLASS_SYSTEM_ENABLED"], ["equipmentConfig", "EQUIP_WEARABLE_ENABLED"], ["effectConfig", "STATUS_EFFECTS_ENABLED"], ["sourceConfig", "ITEM_SOURCES_ENABLED"], ["rangedConfig", "RANGED_ENABLED"]])
          b.onLoad({ filter: new RegExp(`${mod}\.ts$`) }, (a) => ({ contents: readFileSync(a.path, "utf8").replace(new RegExp(`export const ${flag} = (?:false|true);`), `export const ${flag} = false;`), loader: "ts" }));
        // release/round2: ค่าจริงในไฟล์เป็น true — รอบ off แพตช์เป็น false (เหมือนก่อนเปิดระบบ) · รอบ on แพตช์เป็น true
        b.onLoad({ filter: /skillConfig\.ts$/ }, (a) => {
          const src = readFileSync(a.path, "utf8");
          const next = src.replace(/export const SKILL_LEARN_ENABLED = (?:false|true);/, `export const SKILL_LEARN_ENABLED = ${sw === "on"};`);
          if (next === src && !src.includes(`SKILL_LEARN_ENABLED = ${sw === "on"};`)) throw new Error("แพตช์สวิตช์ไม่เจอบรรทัด SKILL_LEARN_ENABLED");
          return { contents: next, loader: "ts" };
        });
      },
    }],
  });
  return spawnSync(process.execPath, ["--experimental-sqlite", "--no-warnings", out], { stdio: "inherit", env: { ...process.env, SKILL_SWITCH: sw } }).status ?? 1;
};
let bad = 0;
for (const sw of ["off", "on"]) { console.log(`\n===== SKILL_SWITCH=${sw} =====`); bad += (await run(sw)) === 0 ? 0 : 1; }
process.exit(bad ? 1 : 0);
