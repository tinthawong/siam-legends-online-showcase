// รัน tools/test_equip_wearable.ts สองรอบ: สวิตช์ EQUIP_WEARABLE_ENABLED ปิด (ของจริง) และเปิด (จำลองใน bundle ไม่แก้ไฟล์) · ไม่ใช้ wrangler/DB
import { spawnSync } from "node:child_process";
let code = 0;
for (const args of [["--gearset-flag=off"], ["--gearset-flag=off", "--alias-flag=on"]]) {   // ชุดนี้ตรวจตารางอุปกรณ์เดิม (เลเวล 1,10,…,90) → ปิดเซ็ตอุปกรณ์ใน bundle · พฤติกรรมเมื่อเปิดอยู่ใน test_gear_sets
  const r = spawnSync(process.execPath, ["tools/run_ts.mjs", "tools/test_equip_wearable.ts", ...args], { stdio: "inherit" });
  if (r.status !== 0) code = 1;
}
process.exit(code);
