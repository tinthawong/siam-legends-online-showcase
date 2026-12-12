// เทสต์สไปรต์รายอาชีพ (ตรรกะ + ข้อมูล) · ไม่ใช้เบราว์เซอร์/DB: node tools/run_test_class_sprites.mjs
// ตรวจเพิ่ม: node tools/run_test_class_sprites_bundle.mjs (main chunk) · node tools/browser_test_class_sprites.mjs (เบราว์เซอร์ ต้องเปิด vite)
// ตรวจข้อมูลตรงกับแผ่นภาพ: python tools/build_class_sprites.py --check
import { spawnSync } from "node:child_process";
const r = spawnSync(process.execPath, ["--no-warnings", "tools/run_ts.mjs", "tools/test_class_sprites.ts"], { stdio: "inherit" });
process.exit(r.status ?? 1);
