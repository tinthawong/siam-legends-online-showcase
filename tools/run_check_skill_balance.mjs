// ตรวจสมดุลสกิลที่ออกฤทธิ์จริงเทียบ docs/skills_table_v1.csv (แพตช์สวิตช์เฉพาะใน bundle ไม่แก้ไฟล์) — node tools/run_check_skill_balance.mjs
import { spawnSync } from "node:child_process";
const r = spawnSync(process.execPath, ["--no-warnings", "tools/run_ts.mjs", "tools/check_skill_balance.ts", "--status-flag=on", "--skill-flag=on", "--class-flag=on"], { stdio: "inherit" });
process.exit(r.status ?? 1);
