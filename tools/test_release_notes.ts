// เทสต์ประกาศอัปเดต (โทรโข่งในแชท) หลัง deploy · รัน: node tools/run_ts.mjs tools/test_release_notes.ts
import { ChatHub } from "../server/src/ChatHub";
import RELEASE from "../shared/data/release.json";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, i?: unknown) => { if (c) pass++; else { fail++; console.log("  ✗", n, i ?? ""); } };
const ctx = { storage: { get: async () => undefined, put: async () => {} }, blockConcurrencyWhile: (fn: () => Promise<void>) => fn(), getWebSockets: () => [] };
const hub = new ChatHub(ctx as never, { DB: {} } as never) as unknown as Record<string, any>;
const sent: Record<string, any[]> = {};
hub.sendTo = (u: string, m: unknown) => { (sent[u] ??= []).push(m); };

ok(typeof RELEASE.id === "string" && RELEASE.id.length > 0 && Array.isArray(RELEASE.notes) && RELEASE.notes.length >= 1 && RELEASE.notes.length <= 8, "ไฟล์ release.json: มี id + รายการ 1–8 บรรทัด");
ok(RELEASE.notes.every((n: string) => n.length <= 150), "แต่ละบรรทัดไม่เกิน 150 ตัวอักษร");

hub.sendReleaseNotes("a", null);
const a = sent.a ?? [];
ok(a.length === 1 + RELEASE.notes.length && a.every((m) => m.t === "announce") && !a[0].quiet && typeof a[0].banner === "string" && a[0].banner.length > 0 && a.slice(1).every((m) => m.quiet === true), "ต่อแชทครั้งแรก: หัวข้อขึ้นแถบประกาศกลางจอ (banner = สรุปรายการ เหมือนประกาศตีบวก) · ทุกบรรทัดลงแชทแบบเงียบ", a.length);
// หัวข้อ = "📢 " + title ของ release.json (title เปลี่ยนทุก deploy ไม่จำเป็นต้องมีคำว่า "อัปเดต" · เดิมเทสต์ผูกกับคำนั้น)
ok(a[0].rel === RELEASE.id && a[0].text === `📢 ${RELEASE.title}` && RELEASE.title.length > 0 && a.slice(1).every((m) => !m.rel && m.text.startsWith("• ")), "หัวข้อพกรหัสรุ่น (ให้ฝั่งเกมจำว่าเห็นแล้ว) · บรรทัดที่เหลือขึ้นต้น •");
hub.sendReleaseNotes("a", null);
ok(sent.a.length === a.length, "ต่อใหม่ในรอบเดียวกัน (หน้าเก่าไม่ส่ง rel) ไม่ส่งซ้ำ");
hub.sendReleaseNotes("b", RELEASE.id);
ok(!sent.b, "หน้าจอบอกว่าเห็นรุ่นนี้แล้ว = ไม่ส่ง");
hub.sendReleaseNotes("c", "รุ่นเก่า");
ok((sent.c ?? []).length === 1 + RELEASE.notes.length, "เห็นรุ่นเก่า = ส่งรุ่นใหม่");

console.log(`ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
