// รัน tools/test_quest_claim.ts: bundle ด้วย esbuild (stub "cloudflare:workers") แล้วรันด้วย node — ไม่ใช้ wrangler/ฐานข้อมูล
// ชุดนี้ตรวจรางวัลตามข้อมูลเควส (reward.exp เดิม) จึงปิด QUEST_LEVEL_REWARD_ENABLED เฉพาะ bundle นี้ · ตัวสวิตช์ใหม่ทดสอบใน test_quest_level.ts
import { spawnSync } from "node:child_process";
const r = spawnSync(process.execPath, ["--no-warnings", "tools/run_ts.mjs", "tools/test_quest_claim.ts", "--questlevel-flag=off"], { stdio: "inherit" });
process.exit(r.status ?? 1);
