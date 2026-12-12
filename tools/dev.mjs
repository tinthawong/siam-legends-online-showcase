// npm run dev: คำสั่งเดียวสำหรับทำงานบนเครื่อง ใช้พอร์ตเดียว http://localhost:8787 (ตรงกับ redirect ของ Supabase)
// 1) ใช้ migration ใหม่กับ D1 บนเครื่อง (ถ้าไม่มีอะไรใหม่ก็ผ่านไปเฉย ๆ)
// 2) vite build --watch: แก้โค้ด client แล้ว build ใหม่ลง client/dist เอง (รอราว 10 วินาที แล้วกดรีเฟรชหน้าเกม)
// 3) wrangler dev: server + เสิร์ฟหน้าเกมจาก client/dist แก้โค้ด server แล้วโหลดใหม่เอง
// กด Ctrl+C ครั้งเดียวปิดทั้งคู่
import { spawn, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";

const env = { ...process.env, CI: "true" }; // wrangler d1 migrations apply ไม่ถามยืนยัน
const once = (cmd) => {
  const r = spawnSync(cmd, { shell: true, stdio: "inherit", env });
  if (r.status !== 0) process.exit(r.status ?? 1);
};

once("npx wrangler d1 migrations apply siam-legends-db --local");
if (!existsSync("client/dist/index.html")) once("npx vite build --config client/vite.config.ts");

const run = (cmd) => spawn(cmd, { shell: true, stdio: "inherit", env });
// vite build --watch รอบแรกลบ client/dist แล้วเขียนใหม่ทั้งหมด (emptyOutDir) — ถ้า wrangler dev เปิดพร้อมกัน มันสแกนโฟลเดอร์ตอนที่ยังเขียนไม่เสร็จ
// แล้วไม่เห็นไฟล์ที่เขียนทีหลัง (index.html ฯลฯ) → GET / 404 ค้าง จึงเปิด wrangler หลังจาก vite build รอบแรกจบ (ข้อความ "built in") เท่านั้น
// ท่อ stdout/stderr ของ vite ผ่านตัวนี้เพื่อจับข้อความ (บังคับสีไว้ให้เหมือนเดิม) · ถ้าไม่เห็นข้อความภายใน FIRST_BUILD_TIMEOUT_MS (build ล้ม/ข้อความเปลี่ยน) เปิด wrangler ต่อให้เอง
const FIRST_BUILD_TIMEOUT_MS = 180_000;
const procs = [];
let closing = false;
const stop = (code = 0) => {
  if (closing) return;
  closing = true;
  for (const p of procs) if (p.exitCode === null) p.kill();
  process.exit(code);
};
const track = (p) => { procs.push(p); p.on("exit", (code) => stop(code ?? 0)); return p; };

let wranglerStarted = false;
const startWrangler = (why) => {
  if (wranglerStarted || closing) return;
  wranglerStarted = true;
  if (why) console.log(`\n  ${why}`);
  track(run("npx wrangler dev"));
  console.log("\n  เปิดเกมที่ http://localhost:8787  (แก้โค้ดแล้วรอ build เสร็จ กดรีเฟรช · Ctrl+C เพื่อปิด)\n");
};
const FIRST_BUILD_DONE = /built in/;   // vite พิมพ์ "✓ built in 12345ms" เมื่อ build รอบแรกจบ

const vite = track(spawn("npx vite build --watch --config client/vite.config.ts", { shell: true, stdio: ["inherit", "pipe", "pipe"], env: { ...env, FORCE_COLOR: env.FORCE_COLOR ?? "1" } }));
const forward = (out) => (chunk) => { out.write(chunk); if (!wranglerStarted && FIRST_BUILD_DONE.test(chunk.toString())) startWrangler(); };
vite.stdout.on("data", forward(process.stdout));
vite.stderr.on("data", forward(process.stderr));
console.log("\n  กำลัง build รอบแรก… (wrangler จะเปิดหลัง build จบ)");
setTimeout(() => startWrangler(`ไม่เห็นข้อความ built in ภายใน ${FIRST_BUILD_TIMEOUT_MS / 1000} วินาที — เปิด wrangler ต่อ (ถ้าหน้าเกม 404 ให้ restart npm run dev)`), FIRST_BUILD_TIMEOUT_MS).unref();
process.on("SIGINT", () => stop(0));
process.on("SIGTERM", () => stop(0));
