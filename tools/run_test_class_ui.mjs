// รัน tools/test_class_ui.ts: bundle ด้วย esbuild แล้วรันด้วย node (DOM จำลอง · ไม่ใช้เบราว์เซอร์ ไม่ใช้พอร์ต)
import { build } from "esbuild";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

const out = join(mkdtempSync(join(tmpdir(), "cu-")), "t.mjs");
await build({ entryPoints: ["tools/test_class_ui.ts"], bundle: true, platform: "node", format: "esm", outfile: out, logLevel: "error" });
const r = spawnSync(process.execPath, [out], { stdio: "inherit" });
process.exit(r.status ?? 1);
