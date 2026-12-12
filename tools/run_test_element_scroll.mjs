// รัน tools/test_element_scroll.ts: bundle ด้วย esbuild แล้วรันด้วย node (ใช้ node:sqlite ในหน่วยความจำ) — ไม่ใช้ wrangler/ฐานข้อมูลของเกม — release/round2: สวิตช์จริงเปิดหมดแล้ว ชุดนี้ตรวจพฤติกรรมก่อนเปิดระบบ จึงรันผ่าน run_ts.mjs --all-off (assertion เดิมไม่แตะ)
import { spawnSync } from "node:child_process";
const r = spawnSync(process.execPath, ["--no-warnings", "tools/run_ts.mjs", "tools/test_element_scroll.ts", "--all-off"], { stdio: "inherit" });
process.exit(r.status ?? 1);
