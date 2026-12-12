// เทสต์ตารางจับคู่ hires ของทุ่งนา (tn-<x> → hires/<x>.png ของชื่อเดิม 17 ชนิด) — ไม่มี wrangler/ฐานข้อมูล
// รัน: node tools/run_test_props_hires.mjs
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { inflateSync } from "node:zlib";
import { MAPS, TN_HIRES_OF, hiresFileOf } from "../shared/map";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };
const group = (s: string) => console.log(`• ${s}`);
const J = (v: unknown) => JSON.stringify(v);
type Meta = Record<string, { file: string; width: number; height: number; anchor: { x: number; y: number }; shadowWidth: number }>;
const readJson = <T>(p: string): T => JSON.parse(readFileSync(p, "utf8"));

/** ถอดรหัส PNG 8 บิต RGBA ไม่สลับแถว (ชุดภาพ props ทั้งหมดเป็นแบบนี้) */
function decodePng(path: string): { w: number; h: number; px: Uint8Array } {
  const b = readFileSync(path);
  if (b.toString("latin1", 1, 4) !== "PNG") throw new Error(`${path} ไม่ใช่ PNG`);
  const w = b.readUInt32BE(16), h = b.readUInt32BE(20), depth = b[24], ctype = b[25], inter = b[28];
  if (depth !== 8 || ctype !== 6 || inter !== 0) throw new Error(`${path}: รองรับเฉพาะ RGBA 8 บิตไม่สลับแถว (ได้ ${depth}/${ctype}/${inter})`);
  const chunks: Buffer[] = [];
  for (let o = 8; o < b.length;) { const len = b.readUInt32BE(o), type = b.toString("latin1", o + 4, o + 8); if (type === "IDAT") chunks.push(b.subarray(o + 8, o + 8 + len)); o += 12 + len; }
  const raw = inflateSync(Buffer.concat(chunks)), bpp = 4, stride = w * bpp, out = new Uint8Array(h * stride);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)], line = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? out[y * stride + x - bpp] : 0, up = y ? out[(y - 1) * stride + x] : 0, c = x >= bpp && y ? out[(y - 1) * stride + x - bpp] : 0;
      let v = line[x];
      if (f === 1) v += a; else if (f === 2) v += up; else if (f === 3) v += (a + up) >> 1;
      else if (f === 4) { const p = a + up - c, pa = Math.abs(p - a), pb = Math.abs(p - up), pc = Math.abs(p - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? up : c; }
      out[y * stride + x] = v & 255;
    }
  }
  return { w, h, px: out };
}
const same = (a: ReturnType<typeof decodePng>, b: ReturnType<typeof decodePng>) => {
  if (a.w !== b.w || a.h !== b.h) return false;
  for (let i = 0; i < a.px.length; i += 4) {
    const ta = a.px[i + 3] === 0 && b.px[i + 3] === 0;   // โปร่งใสทั้งคู่ = เท่ากัน (ไม่สนค่าสีใต้ช่องโปร่งใส)
    if (!ta && (a.px[i] !== b.px[i] || a.px[i + 1] !== b.px[i + 1] || a.px[i + 2] !== b.px[i + 2] || a.px[i + 3] !== b.px[i + 3])) return false;
  }
  return true;
};

const P = "client/public/sprites/props";
const tnMeta = readJson<Meta>(`${P}/thungna/props.json`);
const orig: Meta = {}, origDir: Record<string, string> = {};
for (const set of readdirSync(P).filter((d) => d !== "thungna" && d !== "hires" && statSync(`${P}/${d}`).isDirectory() && existsSync(`${P}/${d}/props.json`))) {
  const m = readJson<Meta>(`${P}/${set}/props.json`);
  for (const [k, v] of Object.entries(m)) { orig[k] = v; origDir[k] = set; }
}

(async () => {
  const pairs = Object.entries(TN_HIRES_OF);

  group("ตารางจับคู่: 17 ชนิด ชัดเจน ไม่กว้าง");
  ok(pairs.length === 17, "มี 17 คู่", pairs.length);
  ok(pairs.every(([tn, o]) => tn === `tn-${o}` && tnMeta[tn] && orig[o]), "ทุกคู่เป็น tn-<x> → <x> และทั้งสองชื่อมีใน props.json");
  const EXCLUDED_DIFFERENT = ["tn-bamboo", "tn-barrel", "tn-coconut-palm", "tn-coconut-palm-leaning", "tn-crate", "tn-fence-bamboo", "tn-fence-wood", "tn-mango-tree", "tn-sugar-palm"];
  const NO_PAIR = ["tn-areca-group", "tn-buffalo-shed", "tn-farm-house", "tn-haystack-round", "tn-ox-cart-empty", "tn-ox-cart-loaded", "tn-papaya-pair", "tn-rice-shocks", "tn-sugar-palm-trio", "tn-threshing-canopy"];
  ok([...EXCLUDED_DIFFERENT, ...NO_PAIR].every((k) => !(k in TN_HIRES_OF) && hiresFileOf(k) === k), "9 ชนิดที่ภาพต่างจากของเดิม + 10 ชนิดที่ไม่มีคู่: ไม่อยู่ในตาราง ชื่อไฟล์ hires = kind เดิม (ทำงานเหมือนเดิม)");
  ok(Object.keys(tnMeta).every((k) => k in TN_HIRES_OF || EXCLUDED_DIFFERENT.includes(k) || NO_PAIR.includes(k)) && Object.keys(tnMeta).length >= 36, "ชนิด tn-* ทุกชนิดอยู่ในกลุ่มใดกลุ่มหนึ่ง (จับคู่ / ภาพต่าง / ไม่มีคู่) — มี tn-* ใหม่ที่ไม่ได้จัดกลุ่มจะล้มตรงนี้", Object.keys(tnMeta).filter((k) => !(k in TN_HIRES_OF) && !EXCLUDED_DIFFERENT.includes(k) && !NO_PAIR.includes(k)));

  group("ทุกคู่: ภาพ tn เหมือนต้นฉบับเดิมทุกพิกเซล + hires ใช้ได้");
  let hiBad: string[] = [];
  for (const [tn, o] of pairs) {
    const a = decodePng(`${P}/thungna/${tnMeta[tn].file}`), b = decodePng(`${P}/${origDir[o]}/${orig[o].file}`);
    ok(same(a, b), `${tn} = ${o}: พิกเซลเหมือนกันทุกจุด (${a.w}×${a.h})`);
    const mt = tnMeta[tn], mo = orig[o];
    ok(mt.width === mo.width && mt.height === mo.height && J(mt.anchor) === J(mo.anchor) && mt.shadowWidth === mo.shadowWidth, `${tn}: ขนาด/จุดยึด/เงาเท่ากับ ${o} (ตำแหน่งบนจอไม่เปลี่ยน)`);
    const hf = `${P}/hires/${hiresFileOf(tn)}.png`;
    if (!existsSync(hf)) { hiBad.push(`${tn}: ไม่มี ${hf}`); continue; }
    const h = decodePng(hf), rw = h.w / mt.width, rh = h.h / mt.height;
    if (rw < 2 || Math.abs(rw / rh - 1) > 0.05) hiBad.push(`${tn}: hires ${h.w}×${h.h} เทียบ base ${mt.width}×${mt.height}`);
    for (const tone of ["comfort", "soft"]) if (!existsSync(`client/public/tones/${tone}/sprites/props/hires/${hiresFileOf(tn)}.png`)) hiBad.push(`${tn}: ไม่มีไฟล์โทน ${tone}`);
  }
  ok(hiBad.length === 0, "hires ของทั้ง 17 คู่: มีไฟล์ · ละเอียด ≥ 2 เท่าของ base · สัดส่วนเดียวกัน (±5% — torch ต่าง 4% เหมือนของเดิมใน ban-pak-ao) · มีไฟล์โทน comfort/soft", hiBad);

  group("ทุ่งนา: จำนวนชิ้นที่ใช้ hires");
  const TN = MAPS["thung-na"];
  const scaled = TN.props.filter((p) => Math.abs(p.scale - 1) > 0.01 && Math.round(p.scale * 20) !== 20);
  const withHi = scaled.filter((p) => p.kind in TN_HIRES_OF);
  ok(scaled.length === 479 && withHi.length === 328, `ชิ้นที่ scale ≠ 1 = 479 · ใช้ hires = 328 (ได้ ${scaled.length} / ${withHi.length})`);
  // เดิม: ไม่มีชิ้นใดของทุ่งนามีไฟล์ hires ตรงชื่อ kind (นั่นคือสาเหตุที่พร่า) — ตรวจว่าไม่ใช่เพราะมีไฟล์ tn-*.png ใน hires อยู่แล้ว
  ok(readdirSync(`${P}/hires`).every((f) => !f.startsWith("tn-")), "ไม่มีไฟล์ tn-*.png ใน hires (ไม่คัดลอกไฟล์ซ้ำ ใช้ตารางจับคู่)");

  group("ban-pak-ao และ pa-chai-len ไม่เปลี่ยน");
  for (const id of ["ban-pak-ao", "pa-chai-len"]) {
    const kinds = [...new Set(MAPS[id].props.map((p) => p.kind))];
    ok(kinds.every((k) => hiresFileOf(k) === k && !(k in TN_HIRES_OF)), `${id}: ทุกชนิด (${kinds.length}) ชื่อไฟล์ hires = kind เดิม → URL/texture เหมือนเดิมทุกไบต์`);
  }
  ok(Object.keys(TN_HIRES_OF).every((k) => k.startsWith("tn-")), "ตารางมีเฉพาะ kind tn-*");

  group("จุดโหลด: แก้จุดเดียว และไฟล์ hires ไม่ถูกลากเข้า main chunk");
  const gs = readFileSync("client/src/GameScene.ts", "utf8");
  const uses = gs.match(/sprites\/props\/hires\/\$\{/g) ?? [];
  ok(uses.length === 1 && gs.includes("sprites/props/hires/${hiresFileOf(kind)}.png"), "GameScene ใช้ path hires จุดเดียว ผ่าน hiresFileOf(kind)", uses.length);
  const walk = (d: string): string[] => readdirSync(d).flatMap((f) => { const p = `${d}/${f}`; return statSync(p).isDirectory() ? walk(p) : [p]; });
  const srcFiles = [...walk("client/src"), ...walk("shared")].filter((f) => /\.(ts|tsx|js|json)$/.test(f));
  const importsHires = srcFiles.filter((f) => /^\s*import[^;\n]*["'][^"']*sprites\/props\/hires\//m.test(readFileSync(f, "utf8")));
  ok(importsHires.length === 0, "ไม่มีไฟล์ใด import ภาพใน sprites/props/hires (เป็น URL โหลดตอนเข้าแมพเท่านั้น)", importsHires);

  console.log(`\nผ่าน ${pass} · ไม่ผ่าน ${fail}`);
  process.exit(fail ? 1 : 0);
})();
