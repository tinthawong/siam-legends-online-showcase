// ตรวจหน้าโหลดของแมพ (client/public/loading/<แมพ>/info.json): ป่าชายเลน (pa-chai-len) มีภาพ/ชื่อ/ช่วงเลเวล/เคล็ดลับครบ, ไฟล์ภาพมีจริง,
// ภาพไม่ถูกลากเข้า bundle (อ้างผ่าน fetch + CSS var เท่านั้น), main.ts ใส่ .rich ก่อนจัดวางชื่อ — node tools/run_test_loading_info.mjs
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

let n = 0;
const pass = (s: string) => console.log(`PASS ${++n}. ${s}`);
const root = "client/public/loading";

interface Info { id?: string; name?: string; levelMin?: number; levelMax?: number; image?: string; imagePortrait?: string; tips?: string[] }
const read = (map: string): Info => JSON.parse(readFileSync(join(root, map, "info.json"), "utf8").replace(/^﻿/, ""));
/** webp จริงต้องขึ้นต้น RIFF....WEBP */
const isWebp = (f: string) => { const b = readFileSync(f); return b.length > 1000 && b.toString("latin1", 0, 4) === "RIFF" && b.toString("latin1", 8, 12) === "WEBP"; };

// ทุกแมพที่มี info.json: ภาพที่อ้างต้องมีจริง (แมพเดิมไม่ถูกแตะ)
for (const map of readdirSync(root).filter((d) => statSync(join(root, d)).isDirectory() && existsSync(join(root, d, "info.json")))) {
  const i = read(map);
  for (const f of [i.image, i.imagePortrait]) if (f) assert.ok(existsSync(join(root, map, f)), `${map}: ไม่พบภาพ ${f}`);
}
pass("ทุกแมพที่มี info.json: ไฟล์ภาพที่อ้างมีจริง");

const pcl = read("pa-chai-len");
assert.equal(pcl.name, "ป่าชายเลน");
assert.equal(pcl.levelMin, 20); assert.equal(pcl.levelMax, 30);
pass("pa-chai-len: ชื่อ ป่าชายเลน · เลเวล 20 - 30");

assert.deepEqual(pcl.tips, [
  "บอสพรายน้ำแรงมาก ชวนเพื่อนและเตรียมยาก่อนเข้าล่า",
  "ลิงแสมไม่ตีก่อน แต่จะสู้กลับทันทีที่ถูกตี",
  "ทางออกด้านใต้พากลับทุ่งนาริมคลอง ส่วนทางเหนือยังไม่เปิด",
]);
pass("pa-chai-len: เคล็ดลับ 3 ข้อตามที่กำหนด");

assert.ok(pcl.image && pcl.imagePortrait && pcl.image !== pcl.imagePortrait);
assert.ok(isWebp(join(root, "pa-chai-len", pcl.image!)), "ภาพแนวนอนไม่ใช่ webp จริง");
assert.ok(isWebp(join(root, "pa-chai-len", pcl.imagePortrait!)), "ภาพแนวตั้งไม่ใช่ webp จริง");
pass("pa-chai-len: ภาพแนวนอน/แนวตั้งเป็น webp จริงและมีไฟล์");

// แมพที่ไม่มีข้อมูลหน้าโหลดต้องใช้หน้าโหลดเรียบเดิม: โค้ดรับ fetch ล้ม/ไม่มีไฟล์ (null) แล้วไม่ทำอะไร
const main = readFileSync("client/src/main.ts", "utf8");
assert.ok(/r\.ok \? \(r\.json\(\) as Promise<LoadInfo>\) : null\)\)\.catch\(\(\) => null\)/.test(main), "fetchLoadInfo ต้องคืน null เมื่อไม่มีไฟล์/ล้ม");
assert.ok(/if \(!info \|\| token !== loadToken \|\| \$\("warp"\)\.hidden\) return;/.test(main), "applyLoadInfo ต้องออกเมื่อ info เป็น null");
assert.ok(!existsSync(join(root, "no-such-map")));
pass("แมพที่ไม่มี info.json: fetch ได้ null แล้วออกจาก applyLoadInfo (หน้าโหลดเรียบเดิม)");

// ภาพไม่เข้า bundle: ไม่มี import ภาพจาก loading/ ในซอร์สไคลเอนต์ (อ้างผ่าน URL ตอนรันเท่านั้น)
const walk = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]));
for (const f of walk("client/src").filter((p) => /\.(ts|css)$/.test(p))) {
  const src = readFileSync(f, "utf8");
  assert.ok(!/(import|from)\s+["'][^"']*loading\/[^"']*\.(webp|png)["']/.test(src), `${f}: import ภาพหน้าโหลดเข้า bundle`);
  assert.ok(!/pa-chai-len\/(wide|tall)\.webp/.test(src), `${f}: ฝังชื่อไฟล์ภาพหน้าโหลดในโค้ด`);
}
pass("ซอร์สไคลเอนต์ไม่ import ภาพหน้าโหลด (โหลดจาก /loading/<แมพ>/ ตอนรัน)");

// ถ้า build แล้ว: ภาพอยู่ใน dist/loading ไม่ใช่ใน JS chunk
if (existsSync("client/dist/assets")) {
  assert.ok(existsSync("client/dist/loading/pa-chai-len/wide.webp") && existsSync("client/dist/loading/pa-chai-len/tall.webp"), "dist ไม่มีภาพ pa-chai-len");
  for (const f of readdirSync("client/dist/assets").filter((x) => x.endsWith(".js"))) {
    const big = statSync(join("client/dist/assets", f)).size > 200_000 ? readFileSync(join("client/dist/assets", f), "latin1") : "";
    assert.ok(!big.includes("data:image/webp;base64,UklGR"), `${f}: มี webp ฝังใน chunk`);
  }
  pass("dist: ภาพ pa-chai-len อยู่ใน loading/ และไม่ฝังเป็น base64 ใน JS");
} else console.log("SKIP: ยังไม่ได้ build (ข้ามตรวจ dist)");

// ลำดับใน applyLoadInfo: ใส่ .rich ก่อนจัดวาง (ก่อนมี .rich ชื่อ display:none วัดได้ 0 → เคล็ดลับไม่หยุดก่อนชื่อ ถูกชื่อทับ)
const body = main.slice(main.indexOf("async function applyLoadInfo"), main.indexOf("function showLoadingBar"));
const iRich = body.indexOf('classList.add("rich")'), iLayout = body.indexOf("layoutLoadTitle();");
assert.ok(iRich > 0 && iLayout > 0 && iRich < iLayout, "applyLoadInfo ต้องใส่ .rich ก่อนเรียก layoutLoadTitle()");
pass("applyLoadInfo: ใส่ .rich ก่อน layoutLoadTitle (เคล็ดลับไม่ทับชื่อแมพ)");
