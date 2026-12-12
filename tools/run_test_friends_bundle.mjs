// ตรวจ "ไม่เปิด ?friends=1 = ไม่โหลดโค้ด UI เพื่อน": build จริงลงโฟลเดอร์ชั่วคราว (ไม่แตะ client/dist) แล้วดูว่า UI เพื่อนเป็น chunk แยก (js+css) ที่ main อ้างด้วย dynamic import เท่านั้น
// node tools/run_test_friends_bundle.mjs (~30 วิ)
import { mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import assert from "node:assert/strict";

const out = mkdtempSync(join(tmpdir(), "friends-dist-"));
try {
  const r = spawnSync("npx", ["vite", "build", "--config", "client/vite.config.ts", "--outDir", out, "--emptyOutDir"], { encoding: "utf8", shell: true });
  assert.equal(r.status, 0, `build ไม่ผ่าน: ${(r.stdout + r.stderr).slice(-400)}`);
  const files = readdirSync(join(out, "assets"));
  const read = (f) => readFileSync(join(out, "assets", f), "utf8");
  const chunk = files.find((f) => /^friendsUi-.*\.js$/.test(f)), css = files.find((f) => /^friendsUi-.*\.css$/.test(f));
  assert.ok(chunk && css, `ต้องมี chunk แยกของ UI เพื่อน (js+css) แต่พบ: ${files.filter((f) => /friend/i.test(f)).join(",") || "ไม่มี"}`);
  const mains = files.filter((f) => /^index-.*\.(js|css)$/.test(f));
  const mainJs = mains.find((f) => f.endsWith(".js")); assert.ok(mainJs, "ไม่พบ main js");
  // ข้อความ/คลาส/ไอดีที่มีเฉพาะใน UI เพื่อน (โมดูล + โมเดล + CSS) ต้องไม่อยู่ใน main (ในแชทมีแค่สายต่อ: ชื่อข้อความ WS + dynamic import)
  const FORBIDDEN = ["friends-panel", "friends-menu", "fp-row", "fp-input", "fp-incoming", "fm-item", "คำขอที่รอตอบ", "คำขอที่ส่งไป", "รายชื่อเพื่อน", "ยืนยันลบ", "พิมพ์ชื่อตัวละครที่จะขอเป็นเพื่อน", "ระบบเพื่อนยังไม่เปิดให้ใช้งาน", "ส่งคำขอเป็นเพื่อนถึง", "ขอเป็นเพื่อนกับคุณ", "ผู้ใช้นี้มีเพื่อนเต็ม", "ผู้เล่นคนนี้มีเพื่อนเต็มแล้ว", "ส่งคำขอค้างไว้เต็มแล้ว", "เพิ่มเพื่อน (ระบบยังไม่เปิด)", "กำลังย้ายแมพ", "friendRows", "nearbyCandidates", "FriendsEngine"];
  for (const f of mains) { const t = read(f); for (const s of FORBIDDEN) assert.ok(!t.includes(s), `main (${f}) มี "${s}" ทั้งที่ควรอยู่ใน chunk ของเพื่อน`); }
  const t = read(chunk), c = read(css);
  assert.ok(t.includes("friends-panel") && t.includes("คำขอที่รอตอบ") && t.includes("ยืนยันลบ") && t.includes("friends-menu") && t.includes("ระบบเพื่อนยังไม่เปิดให้ใช้งาน") && t.includes("friend_request") && t.includes("friend_accept") && t.includes("friend_remove"), "chunk ของเพื่อนต้องมีโค้ด/ข้อความครบ");
  assert.ok(c.includes(".fp-body") && c.includes(".fp-row") && c.includes("--z-win") && c.includes("--z-popup"), "CSS ของเพื่อนต้องมีสไตล์ครบและใช้ตัวแปร z");
  assert.ok(!/z-index:\s*\d/.test(c), "CSS เพื่อนต้องใช้ตัวแปร --z-* ห้ามใส่เลข z-index เอง");
  assert.ok(read(mainJs).includes("friendsUi-"), "main ต้องอ้าง chunk ของเพื่อนแบบ dynamic import");
  assert.ok(/friends/.test(read(mainJs)), "main ต้องมีตัวตรวจ flag ?friends");
  // ไม่เปิดแฟล็ก = ไม่ลาก chunk ของเพื่อนเข้า index.html (modulepreload) และไม่อยู่ใน main CSS
  const idx = readFileSync(join(out, "index.html"), "utf8");
  assert.ok(!idx.includes("friendsUi"), "index.html ต้องไม่ preload chunk ของเพื่อน");
  for (const f of mains.filter((x) => x.endsWith(".css"))) assert.ok(!read(f).includes(".fp-"), `main css (${f}) ต้องไม่มีสไตล์ของเพื่อน`);
  // โค้ดของปาร์ตี้ไม่ถูกลากเข้ามาโดยเพื่อน (chunk แยกกันอยู่)
  assert.ok(!t.includes("คำเชิญปาตี้") || files.some((f) => /^partyUi-.*\.js$/.test(f)), "chunk ปาร์ตี้ยังแยกอยู่");
  const kb = (f) => (statSync(join(out, "assets", f)).size / 1024).toFixed(1);
  console.log(`PASS main (${mains.map((f) => `${f} ${kb(f)}KB`).join(", ")}) ไม่มีโค้ด/ข้อความ/CSS ของ UI เพื่อน · แยก chunk ${chunk} ${kb(chunk)}KB + ${css} ${kb(css)}KB`);
  console.log("ผ่านทั้งหมด 1 กลุ่ม");
} finally { rmSync(out, { recursive: true, force: true }); }
