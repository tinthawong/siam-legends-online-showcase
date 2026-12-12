// ตรวจ id ซ้ำใน client/index.html (id ซ้ำ = getElementById เจอแค่ตัวแรก ตัวที่สองใช้ไม่ได้เงียบ ๆ) — node tools/run_test_html_ids.mjs [ไฟล์.html]
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

let n = 0;
const pass = (s: string) => console.log(`PASS ${++n}. ${s}`);

/** id ที่ปรากฏเกิน 1 ครั้งในมาร์กอัป (ตัดคอมเมนต์ <script> <style> ออกก่อน) → { id: จำนวน } */
export function dupIds(html: string): Record<string, number> {
  const markup = html.replace(/<!--[\s\S]*?-->/g, "").replace(/<script[\s\S]*?<\/script>/gi, "").replace(/<style[\s\S]*?<\/style>/gi, "");
  const count = new Map<string, number>();
  for (const m of markup.matchAll(/\sid\s*=\s*"([^"]+)"/g)) count.set(m[1], (count.get(m[1]) ?? 0) + 1);
  return Object.fromEntries([...count].filter(([, c]) => c > 1));
}

// ตัวตรวจต้องจับ id ซ้ำจริง และไม่ฟ้องมั่ว
assert.deepEqual(dupIds('<a id="x"></a><b id="y"></b>'), {});
assert.deepEqual(dupIds('<a id="x"></a><b id="x"></b><c id="x"></c>'), { x: 3 });
assert.deepEqual(dupIds('<!-- <i id="x"></i> --><a id="x"></a><script>var s=\'<p id="x">\'</script>'), {});
pass("ตัวตรวจ id ซ้ำ: จับซ้ำได้ ไม่นับคอมเมนต์/สคริปต์");

const file = process.argv[2] ?? "client/index.html";
const dups = dupIds(readFileSync(file, "utf8"));
assert.deepEqual(dups, {}, `${file} มี id ซ้ำ: ${JSON.stringify(dups)}`);
pass(`${file}: ไม่มี id ซ้ำ`);
console.log(`ผ่านทั้งหมด ${n} กลุ่ม`);
