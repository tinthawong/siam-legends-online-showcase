// เทสต์โหมดเริ่มต้นแชทตามอุปกรณ์ (ตรรกะล้วน): node tools/run_test_chat_mode.mjs · เบราว์เซอร์: tools/browser_test_chat_fold.mjs · พิสูจน์ด้วย mutation: tools/mutation_chat_fold.mjs
import { spawnSync } from "node:child_process";
const r = spawnSync(process.execPath, ["--no-warnings", "tools/run_ts.mjs", "tools/test_chat_mode.ts"], { stdio: "inherit" });
process.exit(r.status ?? 1);
