// พิสูจน์ว่าเทสต์จับได้จริง (mutation): แก้ซอร์สทีละจุด → เทสต์ต้องล้ม → คืนไฟล์เดิมเสมอ
// node tools/mutation_chat_fold.mjs <พอร์ตvite>   (ต้องเปิด vite ที่พอร์ตนั้นก่อน สำหรับส่วนเบราว์เซอร์)
import { readFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
const port = process.argv[2] ?? "5240";
const MUT = [
  { name: "M1 มือถือเริ่มเปิด (ไม่พับ)", file: "client/src/ui/chatMode.ts", from: 'trackerMode(vw, vh) !== "pc"', to: "false" },
  { name: "M2 PC ถูกพับตอนเริ่ม", file: "client/src/ui/chatMode.ts", from: '(isMobileScreen(vw, vh) ? "x" : "c")', to: '"x"' },
  { name: "M3 ไม่มีตัวบอกข้อความใหม่", file: "client/src/ui/chatMode.ts", from: "a.folded && !a.mine &&", to: "false && a.folded && !a.mine &&" },
  { name: "M4 ไม่ล้างตัวบอกเมื่อเปิดแชท", file: "client/src/ui/chat.ts", from: 'if (m !== "x") { S.unread = 0; coinBd.textContent = "";', to: 'if (m !== "x") {' },
  { name: "M5 คำเชิญปาตี้ตอนพับไม่ขึ้นตัวบอก", file: "client/src/ui/chat.ts", from: 'if (S.mode === "x" && !S.party) bumpUnread(true);', to: "" },
];
const run = (args, env = {}) => spawnSync(process.execPath, ["--no-warnings", ...args], { encoding: "utf8", env: { ...process.env, ...env } });
let allCaught = true;
for (const m of MUT) {
  const orig = readFileSync(m.file, "utf8");
  if (!orig.includes(m.from)) { console.log(`✗ ${m.name}: ไม่พบข้อความที่จะแก้ใน ${m.file}`); allCaught = false; continue; }
  writeFileSync(m.file, orig.replace(m.from, m.to));
  try {
    const u = run(["tools/run_test_chat_mode.mjs"]);
    const br = run(["tools/browser_test_chat_fold.mjs", port], { QUICK: "1" });
    const caughtU = u.status !== 0, caughtB = br.status !== 0;
    console.log(`${caughtU || caughtB ? "✓ จับได้" : "✗ หลุด"} ${m.name} · หน่วย:${caughtU ? "ล้ม" : "ผ่าน"} · เบราว์เซอร์:${caughtB ? "ล้ม" : "ผ่าน"}`);
    if (!(caughtU || caughtB)) allCaught = false;
  } finally { writeFileSync(m.file, orig); }
}
console.log(allCaught ? "ทุกจุดถูกจับได้" : "มีจุดที่หลุด");
process.exit(allCaught ? 0 : 1);
