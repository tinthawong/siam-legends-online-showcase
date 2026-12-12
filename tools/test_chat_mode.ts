// เทสต์โหมดเริ่มต้นของแชทตามอุปกรณ์ + ตัวบอกข้อความใหม่ตอนพับ (ตรรกะล้วน) · node tools/run_test_chat_mode.mjs
import { readFileSync } from "node:fs";
import { _resetChatModeForTest, defaultChatMode, initialChatMode, isMobileScreen, rememberChatMode, shouldBadge } from "../client/src/ui/chatMode";
import { defaultOpen, trackerMode } from "../client/src/ui/questTrackerLayout";
import { SEND_ORDER } from "../client/src/ui/chatTheme";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };
const group = (s: string) => console.log(`• ${s}`);

group("โหมดเริ่มต้น: มือถือ/จอแคบ = พับ · PC = ย่อ (c) เหมือนเดิม");
for (const [w, h] of [[390, 844], [390, 660], [844, 390], [852, 300], [932, 320], [560, 900], [600, 450]] as const)
  ok(defaultChatMode(w, h) === "x" && isMobileScreen(w, h), `${w}×${h} (มือถือ) เริ่มพับ`, defaultChatMode(w, h));
for (const [w, h] of [[1366, 768], [1917, 910], [1280, 720], [561, 451], [800, 600]] as const)
  ok(defaultChatMode(w, h) === "c" && !isMobileScreen(w, h), `${w}×${h} (PC) เริ่ม c`, defaultChatMode(w, h));
group("สอดคล้องกับแผงเควส: เกณฑ์เดียวกับ trackerMode/defaultOpen ทุกขนาดในตาราง");
{
  let bad = 0;
  for (let w = 280; w <= 1920; w += 40) for (let h = 240; h <= 1000; h += 40) {
    const mobile = trackerMode(w, h) !== "pc";
    if (isMobileScreen(w, h) !== mobile || (defaultChatMode(w, h) === "c") !== defaultOpen(trackerMode(w, h))) bad++;
  }
  ok(bad === 0, "แชทเริ่มเปิดเมื่อแผงเควสเริ่มเปิดเท่านั้น (PC) ทุกขนาด", bad);
}

group("ผู้เล่นเลือกเอง: จำตลอดหน้านี้ ไม่ขึ้นกับอุปกรณ์");
_resetChatModeForTest();
ok(initialChatMode(390, 844) === "x", "ยังไม่เลือก = ตามอุปกรณ์ (มือถือพับ)");
rememberChatMode("c");
ok(initialChatMode(390, 844) === "c", "ผู้เล่นเปิดแล้ว สร้างแชทใหม่ (เช่นวาป) ยังเปิด");
rememberChatMode("x");
ok(initialChatMode(1366, 768) === "x", "ผู้เล่นพับแล้ว (แม้ PC) สร้างใหม่ยังพับ");
rememberChatMode("f");
ok(initialChatMode(390, 844) === "c", "โหมดเต็มนับเป็นเปิด (กลับมาเป็น c ตอนสร้างใหม่)");
_resetChatModeForTest();
ok(initialChatMode(1366, 768) === "c" && initialChatMode(852, 300) === "x", "รีเซ็ต (เข้าเกมใหม่) = ตามอุปกรณ์อีกครั้ง");

group("ตัวบอกข้อความใหม่ (shouldBadge)");
const mini = [...SEND_ORDER, "sys"] as string[];
const B = (o: Partial<Parameters<typeof shouldBadge>[0]>) => shouldBadge({ folded: true, mine: false, ch: "whisper", mini, mention: false, ...o });
ok(B({ ch: "whisper" }), "กระซิบตอนพับ → บอก");
ok(B({ ch: "party" }), "ข้อความปาตี้ตอนพับ → บอก");
ok(B({ ch: "world" }) && B({ ch: "map" }), "ช่องอื่นที่เปิดในแชทย่อ → บอก");
ok(!B({ folded: false }), "แชทเปิดอยู่ → ไม่บอก");
ok(!B({ mine: true }), "ข้อความของเราเอง → ไม่บอก");
ok(!B({ ch: "exp" }), "ข้อความ EXP → ไม่บอก");
ok(!B({ ch: "sys" }), "ข้อความระบบ (เช่นเข้าสู่แมพ) → ไม่บอก (เข้าเกมมือถือต้องไม่มีเลขค้างตั้งแต่แรก)");
ok(!B({ ch: "world", mini: ["party"] }), "ช่องที่ผู้เล่นปิดจากแชทย่อ → ไม่บอก");
ok(B({ ch: "world", mini: ["party"], mention: true }), "ถูกเอ่ยถึง → บอกแม้ช่องปิดอยู่");
ok(!B({ mention: true, folded: false }), "เอ่ยถึงแต่แชทเปิดอยู่ → ไม่บอก");

group("ซอร์ส chat.ts ต่อสายถูก (กันลืมต่อเมื่อแก้ภายหลัง)");
const src = readFileSync("client/src/ui/chat.ts", "utf8");
ok(/setMode\(initialChatMode\(innerWidth, innerHeight\), false\)/.test(src), "สร้างแชทด้วย initialChatMode (ไม่นับเป็นการเลือกของผู้เล่น)");
ok(/if \(byUser\) rememberChatMode\(m\)/.test(src), "setMode จำสถานะที่ผู้เล่นเลือก");
ok(/shouldBadge\(\{ folded: true/.test(src) && /bumpUnread\(mention\)/.test(src), "ข้อความใหม่ตอนพับผ่าน shouldBadge → bumpUnread");
ok(/case "party_invited": partyUi\?\.onMsg\(m\); if \(S\.mode === "x" && !S\.party\) bumpUnread\(true\)/.test(src), "คำเชิญปาตี้ตอนพับ → ตัวบอก");
ok(/if \(m !== "x"\) \{ S\.unread = 0; coinBd\.textContent = "";/.test(src), "เปิดแชท → ล้างตัวบอก");

console.log(`\nผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
