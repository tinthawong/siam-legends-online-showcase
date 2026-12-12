// พิสูจน์ว่าเทสต์ bundle ของเพื่อน (run_test_friends_bundle) จับได้เมื่อโค้ด/CSS ของ UI เพื่อนหลุดเข้า main chunk: แก้ไฟล์จริงทีละจุด (คืนเดิมเสมอ) แล้ว build+เทสต์ต้อง "ไม่ผ่าน"
// node tools/mutation_friends_bundle.mjs   (~1 นาทีต่อจุด)
import { readFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
const M = [
  ["main import CSS ของ UI เพื่อนแบบ static", "client/src/ui/chat.ts", 'import { friendsEnabled } from "./friendsFlag";', 'import { friendsEnabled } from "./friendsFlag";\nimport "./friendsUi.css";'],
  ["main import แผงเพื่อนแบบ static", "client/src/main.ts", 'import { friendsEnabled } from "./ui/friendsFlag";', 'import { friendsEnabled } from "./ui/friendsFlag";\nimport { createFriendsPanel } from "./ui/friendsPanel";\n(window as unknown as { __fp: unknown }).__fp = createFriendsPanel;'],
  ["main import โมเดลเพื่อนแบบ static", "client/src/ui/chat.ts", 'import { friendsEnabled } from "./friendsFlag";', 'import { friendsEnabled } from "./friendsFlag";\nimport { friendRows } from "./friendsModel";\n(window as unknown as { __fr: unknown }).__fr = friendRows;'],
  ["main ไม่โหลด UI เพื่อนแบบ dynamic (ลืมต่อสาย)", "client/src/ui/chat.ts", 'void import("./friendsUi").then(', 'void Promise.resolve({ createFriendsUi: (_: unknown) => ({ onMsg() {} }) } as never).then('],
];
let survived = 0;
for (const [name, file, from0, to0] of M) {
  const orig = readFileSync(file, "utf8");
  const crlf = orig.includes("\r\n"), eol = (t) => (crlf ? t.split("\n").join("\r\n") : t);
  const from = eol(from0), to = eol(to0);
  if (!orig.includes(from)) { console.log(`✗ ${name}: ไม่พบข้อความเดิมใน ${file}`); survived++; continue; }
  try {
    writeFileSync(file, orig.replace(from, to));
    const r = spawnSync(process.execPath, ["--no-warnings", "tools/run_test_friends_bundle.mjs"], { encoding: "utf8" });
    const killed = r.status !== 0;
    if (!killed) survived++;
    console.log(`${killed ? "KILLED  " : "SURVIVED"} ${name}  [${file}]`);
  } finally { writeFileSync(file, orig); }
}
console.log(survived ? `\nมี ${survived} จุดที่เทสต์ไม่จับ` : `\nเทสต์จับได้ครบทั้ง ${M.length} จุด`);
process.exit(survived ? 1 : 0);
