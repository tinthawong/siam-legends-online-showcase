// เทสต์ฟิลด์ scale ของ prop ใน shared/map.ts (ไม่ต้องติดตั้งแพ็กเกจ ใช้ esbuild ที่มีอยู่)
//   node_modules/.bin/esbuild tools/test_prop_scale.ts --bundle --platform=node --format=esm --outfile=<tmp>/t.mjs && node <tmp>/t.mjs [ตัวเลือก]
//   --write-baseline <ไฟล์>   บันทึก blocked+bridge ของแมพทั้งหมดใน MAPS (ทำก่อนแก้โค้ด)
//   --baseline <ไฟล์>         เทียบกับที่บันทึกไว้ ต้องเหมือนกันทุกช่อง
//   --builder-file <ไฟล์>     อ่านไฟล์จากเครื่องมือสร้างแมพ (props + walk) สร้าง GameMap ด้วยกฎของเกมจริง แล้วพิมพ์ช่องเดินได้/เขตมอน
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { GameMap, MAPS, TILE_PX, clampPropScale } from "../shared/map";

const arg = (name: string) => { const i = process.argv.indexOf(name); return i >= 0 ? process.argv[i + 1] : undefined; };
const snap = (m: GameMap) => Array.from((m as any).blocked as Uint8Array).join("") + "|" + Array.from((m as any).bridge as Uint8Array).join("");
let n = 0;
const pass = (s: string) => console.log(`PASS ${++n}. ${s}`);

// ---- 1) แมพจริง: blocked/bridge ต้องเหมือนก่อนแก้
const wb = arg("--write-baseline");
if (wb) {
  writeFileSync(wb, JSON.stringify(Object.fromEntries(Object.entries(MAPS).map(([id, m]) => [id, snap(m)]))));
  console.log("บันทึก baseline", Object.keys(MAPS).join(", "));
}
const bl = arg("--baseline");
if (bl) {
  const base = JSON.parse(readFileSync(bl, "utf8")) as Record<string, string>;
  for (const [id, m] of Object.entries(MAPS)) {
    const a = snap(m), b = base[id];
    assert.ok(b !== undefined, `ไม่มี baseline ของ ${id}`);
    let diff = 0;
    for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) diff++;
    assert.equal(a.length, b.length, `${id}: ขนาดต่าง`);
    assert.equal(diff, 0, `${id}: ช่องที่ต่างจากก่อนแก้ ${diff}`);
    pass(`${id}: blocked+bridge เหมือนก่อนแก้ทุกช่อง (${a.length} ค่า, blocked ${(a.split("|")[0].match(/1/g) || []).length} ช่อง)`);
  }
}

// ---- 2) เคสสังเคราะห์: prop เดียวบนแมพหญ้าล้วน
const mk = (props: object[]) => new GameMap({
  id: "t", width: 60, height: 40, tile: 32, terrain: Array(40).fill("G".repeat(60)), props, start: { x: 5 * 32, y: 5 * 32 },
} as any);
const blockedCells = (m: GameMap) => {
  const b = (m as any).blocked as Uint8Array, out: string[] = [];
  for (let i = 0; i < b.length; i++) if (b[i]) out.push(`${i % 60},${(i / 60) | 0}`);
  return out.sort().join(" ");
};
const cells = (xs: number[], ys: number[]) => ys.flatMap((y) => xs.map((x) => `${x},${y}`)).sort().join(" ");
const P = { x: 960, y: 640 };   // แถวฐานล่างสุด = floor(639/32) = 19

// mangrove กว้าง 59: scale 1 → half 20.65 → x 29..30 แถวเดียว · scale 1.75 → กว้าง 103.25 (>96 = 2 แถว) half 36.14 → x 28..31
assert.equal(blockedCells(mk([{ name: "mangrove", ...P }])), cells([29, 30], [19]));
pass("mangrove scale ไม่ใส่ → ฐาน x29-30 แถว 19 (ค่าเดิม)");
assert.equal(blockedCells(mk([{ name: "mangrove", ...P, scale: 1.0 }])), cells([29, 30], [19]));
pass("mangrove scale 1.0 เหมือนไม่ใส่ทุกช่อง");
assert.equal(blockedCells(mk([{ name: "mangrove", ...P, scale: 1.75 }])), cells([28, 29, 30, 31], [18, 19]));
pass("mangrove scale 1.75 → ฐานกว้างขึ้น x28-31 สูง 2 แถว (18-19)");

// coconut กว้าง 10 (< 16 ไม่ขวาง): scale 1.5 → 15 ยังไม่ขวาง · scale 2 → 20 ขวาง half 7 → x 29..30
assert.equal(blockedCells(mk([{ name: "coconut", ...P }])), "");
assert.equal(blockedCells(mk([{ name: "coconut", ...P, scale: 1.5 }])), "");
assert.equal(blockedCells(mk([{ name: "coconut", ...P, scale: 2 }])), cells([29, 30], [19]));
pass("coconut กว้าง 10: scale 1 / 1.5 ไม่ขวาง, scale 2 (กว้าง 20 ≥ 16) ขวาง x29-30");

// solid ที่ตั้งไว้มาก่อน scale เสมอ
assert.equal(blockedCells(mk([{ name: "mangrove", ...P, scale: 1.75, solid: false }])), "");
assert.equal(blockedCells(mk([{ name: "coconut", ...P, solid: true }])), cells([29, 30], [19]));
pass("solid:false ไม่ขวางแม้ scale 1.75 · solid:true ขวางแม้ชิ้นกว้าง 10 (half 3.5 → x29-30)");

// จำกัดช่วง 0.3–3
const at = (s: unknown) => blockedCells(mk([{ name: "mangrove", ...P, scale: s }]));
assert.equal(at(10), at(3));
assert.equal(at(0.01), at(0.3));
assert.equal(at(Number.NaN), at(1));
assert.equal(at("x"), at(1));
assert.equal(mk([{ name: "mangrove", ...P, scale: 10 }]).props[0].scale, 3);
assert.equal(mk([{ name: "mangrove", ...P }]).props[0].scale, 1);
assert.equal(clampPropScale(0.3), 0.3);
pass("scale นอกช่วงปรับเข้า 0.3–3 (10→3, 0.01→0.3) · NaN/ไม่ใช่ตัวเลข → 1 · props[].scale เก็บค่าที่ปรับแล้ว");

// ---- 3) ไฟล์จากเครื่องมือสร้างแมพ (ตรวจกับกฎเกมจริง)
const bf = arg("--builder-file");
if (bf) {
  const src = JSON.parse(readFileSync(bf, "utf8"));
  const m = new GameMap({
    id: "bf", width: 60, height: 40, tile: 32,
    terrain: src.walk.map((r: string) => r.replace(/1/g, "G").replace(/0/g, "W")),
    props: src.props, start: { x: src.start[0] * 32 + 16, y: src.start[1] * 32 + 16 },
  } as any);
  let walk = 0, open = 0;
  for (let y = 0; y < 40; y++) for (let x = 0; x < 60; x++) { if (src.walk[y][x] === "1") walk++; if (m.isWalkable(x, y)) open++; }
  console.log(`ไฟล์ ${bf}: walk=1 ${walk} ช่อง · เกมจริงเดินถึง (ไม่ถูกของขวาง/ตัดขาด) ${open} ช่อง · props ${src.props.length}`);
}
console.log(`ผ่านทั้งหมด ${n} กลุ่ม TILE_PX=${TILE_PX}`);
