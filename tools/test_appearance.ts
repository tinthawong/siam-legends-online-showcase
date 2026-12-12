// สีผม/ตา: สีสำเร็จรูป + สีอิสระ (shared/appearance.ts · ผู้ใช้สั่ง 2026-10-25 ตอนสร้างตัวละครอย่างเดียว)
import { hairRampOf, lookKey, parseLook, quantizeColor } from "../shared/appearance";
let pass = 0, fail = 0;
const ok = (c: boolean, name: string, extra?: unknown) => { if (c) pass++; else { fail++; console.log("  ✗", name, extra ?? ""); } };
ok(JSON.stringify(parseLook({ gender: "male", hair: "brown", eyes: "green" })) === '{"gender":"male","hair":"brown","eyes":"green"}', "สีสำเร็จรูปเดิมใช้ได้");
const c = parseLook({ gender: "female", hair: "#FF3399", eyes: "33ffcc" });
ok(!!c && c.hair === "#ff2492" && c.eyes === "#24ffdb", "สีอิสระ: ปัดเป็น 8 ระดับต่อช่อง + ตัวพิมพ์เล็ก + เติม #", c);
ok(quantizeColor("#000000") === "#000000" && quantizeColor("#ffffff") === "#ffffff", "ดำ/ขาวคงเดิม");
ok(parseLook({ gender: "male", hair: "constructor", eyes: "grey" }) === null && parseLook({ gender: "male", hair: "#12345", eyes: "grey" }) === null && parseLook({ gender: "male", hair: "red;", eyes: "grey" }) === null, "รหัสสีผิด/ชื่อแปลก = ไม่รับ");
ok(new Set(Array.from({ length: 4096 }, (_, i) => quantizeColor("#" + (i * 4099).toString(16).padStart(6, "0").slice(-6)))).size <= 512, "สีอิสระทั้งหมดไม่เกิน 512 แบบ");
const r = hairRampOf("#ff2492");
ok(!!r && r[0][0] < r[1][0] && r[1].every((x) => x <= 255), "ไล่เงา→สว่างจากสีที่เลือก", r);
ok(!lookKey(c!).includes("#"), "ชื่อ texture ไม่มี # (texture ชื่อมี # แสดงไม่ขึ้น)", lookKey(c!));
console.log(`ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
