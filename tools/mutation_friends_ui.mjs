// พิสูจน์ว่าเทสต์เบราว์เซอร์ของ UI เพื่อนจับโค้ดที่ถูกแก้ผิดได้: แก้ไฟล์จริงทีละจุด → รัน browser_test_friends (จอ 1366x768 หรือที่ระบุ, หยุดที่ข้อแรกที่ไม่ผ่าน) → ต้อง "ไม่ผ่าน" · จบแล้วคืนไฟล์เดิมเสมอ
// ต้องเปิด vite ก่อน: npx vite --config client/vite.config.ts --port 5277 --strictPort · node tools/mutation_friends_ui.mjs [พอร์ต] [พอร์ตดีบัก]
import { readFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
const port = process.argv[2] ?? "5277", dbg = process.argv[3] ?? "9395";
const K = "client/src/ui/coinMenu.ts", P = "client/src/ui/friendsPanel.ts", U = "client/src/ui/friendsUi.ts", C = "client/src/ui/chat.ts", PU = "client/src/ui/partyUi.ts", L = "client/src/ui/partyLayout.ts";
const MUT = [
  ["ปุ่มเพื่อนไม่ต่อกับแผง (ยังเป็น 'เร็ว ๆ นี้')", K, 'it.id === "friends" && friends ? (friends.open() || onSoon()) :', ""],
  ["ป้ายจำนวนคำขอที่ปุ่มไม่ขึ้น", K, "setBadge(id: string, text: string | null) { ext[id] = text; paintBadges(); },", "setBadge(id: string, text: string | null) { paintBadges(); },"],
  ["ตอบรับส่ง id ผิด (ส่งชื่อแทนรหัส)", P, 'send({ t: "friend_accept", id: r.id })', 'send({ t: "friend_accept", id: r.name })'],
  ["ปฏิเสธส่งข้อความผิดชนิด", P, 'send({ t: "friend_decline", id: r.id })', 'send({ t: "friend_remove", id: r.id })'],
  ["ลบเพื่อนไม่ต้องกดยืนยัน (กดครั้งเดียวลบ)", P, "if (pendingConfirm !== r.id) {", "if (false as boolean) {"],
  ["ปุ่มชวนปาร์ตี้ไม่ถูกปิดสำหรับเพื่อนออฟไลน์/ไม่ใช่หัวหน้า", P, "ib.disabled = inv.disabled || cd;", "ib.disabled = cd;"],
  ["ชวนปาร์ตี้ส่งชื่อผิด", P, 'send({ t: "party_invite", name: r.name })', 'send({ t: "party_invite", name: r.name + "x" })'],
  ["ช่องพิมพ์ไม่ตรวจก่อนส่ง", P, "if (!c.ok) { err.textContent = c.reason; return; }", "if (!c.ok) { err.textContent = c.reason; }"],
  ["Esc ไม่ปิดแผง", P, 'document.addEventListener("keydown", onKey, true);\n    timer', "timer"],
  ["ปุ่ม ✕ ไม่ปิดแผง", P, 'x.addEventListener("click", close);', ""],
  ["แผงไม่รีเฟรชทุกวินาที (ผู้เล่นในแมพ/cooldown ไม่อัปเดต)", P, "timer = window.setInterval(() => render(), 1000);", "timer = 0;"],
  ["ไม่ขอ friend_list ตอนต่อ", C, "if (friendsOn) wsSend({ t: \"friend_list\" });", ""],
  ["ข้อความ friend_state ไม่ถูกส่งต่อให้ UI", C, 'case "friend_state": case "friend_ok": case "friend_error": if (friendsUi) friendsUi.onMsg(m);', 'case "friend_state": case "friend_ok": case "friend_error": if (false as boolean) friendsUi?.onMsg(m);'],
  ["server ปิดสวิตช์ (DISABLED) แล้วไม่แจ้ง", U, 'if (m.code === "DISABLED") {', "if (false as boolean) {"],
  ["ป้ายจำนวนคำขอไม่อัปเดตเมื่อ state เปลี่ยน", U, "d.onBadge?.(badgeText(state)); panel.refresh(); break;", "panel.refresh(); break;"],
  ["เมนูแตะผู้เล่นของปาร์ตี้ไม่รับรายการเพิ่มเพื่อน", PU, "...(o.extra ?? []).map(", "...[].map("],
  ["เมนูเล็กของเพื่อน (ไม่เปิด party) ไม่ทำงาน", C, "if (!partyUi) { friendsUi?.openPlayerMenu({ name, x, y }); return; }", "if (!partyUi) return;"],
  ["แผงวางทับจอยสติ๊ก/แชท (ไม่มีทางถอยหลบของที่ใช้เล่น · ตรวจที่จอมือถือแนวนอน)", L, "  if (alt && (alt.fits || alt.maxBottom - alt.top > base.maxBottom - base.top)) return alt;\n  return base;\n}", "  return base;\n}", "844x390"],
  ["เรียงเพื่อนไม่ให้ออนไลน์ก่อน (ฝั่ง server)", "server/src/chat/friends.ts", "Number(b.online) - Number(a.online) || ", ""],
];
let survived = 0;
const only = process.env.ONLY ? new RegExp(process.env.ONLY) : null;   // ONLY=regex ชื่อ mutation ที่จะรัน (ไว้รันซ้ำเฉพาะจุด)
for (const [name, file, from0, to0, size = "1366x768"] of MUT) {
  if (only && !only.test(name)) continue;
  const orig = readFileSync(file, "utf8");
  const crlf = orig.includes("\r\n"), eol = (t) => (crlf ? t.split("\n").join("\r\n") : t);
  const from = eol(from0), to = eol(to0);
  if (!orig.includes(from)) { console.log(`✗ ${name}: ไม่พบข้อความเดิมใน ${file} (สคริปต์ mutation ล้าสมัย)`); survived++; continue; }
  try {
    writeFileSync(file, orig.replace(from, to));
    await new Promise((r) => setTimeout(r, 1200));   // ให้ vite เห็นไฟล์ใหม่
    const r = spawnSync(process.execPath, ["tools/browser_test_friends.mjs", port, size, dbg], { encoding: "utf8", env: { ...process.env, FAIL_FAST: "1" }, timeout: 420000 });
    const killed = r.status !== 0;
    if (!killed) survived++;
    console.log(`${killed ? "KILLED  " : "SURVIVED"} ${name}  [${file}]`);
  } finally { writeFileSync(file, orig); }
}
console.log(survived ? `\nมี ${survived} จุดที่เทสต์ไม่จับ` : `\nเทสต์จับได้ครบทั้ง ${MUT.length} จุด`);
process.exit(survived ? 1 : 0);
