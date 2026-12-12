// รัน tools/test_element3.ts: bundle ด้วย esbuild (stub cloudflare:workers) แล้วรันด้วย node — ไม่ใช้ wrangler/ฐานข้อมูล — release/round2: สวิตช์จริงเปิดหมดแล้ว ชุดนี้ตรวจพฤติกรรมก่อนเปิดระบบ จึงรันผ่าน run_ts.mjs --all-off (assertion เดิมไม่แตะ)
import { spawnSync } from "node:child_process";
const r = spawnSync(process.execPath, ["--no-warnings", "tools/run_ts.mjs", "tools/test_element3.ts", "--all-off"], { stdio: "inherit" });
process.exit(r.status ?? 1);
