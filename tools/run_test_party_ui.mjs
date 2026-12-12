// รัน tools/test_party_ui.ts: bundle ด้วย esbuild แล้วรันด้วย node — ไม่ใช้ wrangler/ฐานข้อมูล/เบราว์เซอร์
//   node tools/run_test_party_ui.mjs              เทสต์ปกติ
//   node tools/run_test_party_ui.mjs --mutations  พิสูจน์ว่าเทสต์จับโค้ดที่ถูกแก้ผิดได้: แก้โค้ดจริงทีละจุดในสำเนา (ไม่แตะไฟล์จริง) แล้วเทสต์ต้อง "ไม่ผ่าน"
import { build } from "esbuild";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";

const F = "client/src/ui/partyModel.ts";
const MUTATIONS = [
  { name: "ไม่ตรวจ 'อยู่คนละแมพ'", file: F, from: "const otherMap = m.online && !!m.map && !!myMap && m.map !== myMap;", to: "const otherMap = false;" },
  { name: "คนที่หลุดยังนับว่าได้รับ EXP", file: F, from: "const noExp = !m.online || otherMap || down;", to: "const noExp = otherMap || down;" },
  { name: "คนสลบ (HP 0) ยังนับว่าได้รับ EXP", file: F, from: "const down = m.online && m.hp === 0;", to: "const down = false;" },
  { name: "สมาชิกที่ไม่ใช่หัวหน้าชวนได้", file: F, from: 'if (party.leader !== myId) return { ok: false, reason: "เฉพาะหัวหน้า" };', to: "" },
  { name: "ปาตี้เต็มแล้วยังชวนได้", file: F, from: "if (party.members.length >= PARTY_MAX) return { ok: false, reason: `เต็ม ${PARTY_MAX} คน` };", to: "" },
  { name: "คำเชิญหมดอายุแล้วไม่ถูกตัด", file: F, from: "list.filter((x) => x.until > now)", to: "list.filter(() => true)" },
  { name: "คำเชิญจากคนเดิมซ้อนกัน", file: F, from: "list.filter((x) => x.from !== e.from).concat(e)", to: "list.concat(e)" },
  { name: "แถบนับถอยหลังกลับด้าน", file: F, from: "(left / e.ttlMs) * 100", to: "100 - (left / e.ttlMs) * 100" },
  { name: "วินาทีปัดลงแทนขึ้น", file: F, from: "seconds: Math.ceil(left / 1000)", to: "seconds: Math.floor(left / 1000)" },
  { name: "รายงานโผล่ทั้งที่ไม่มีข้อความ", file: F, from: "if (ctx.canReport) out.push", to: "if (true) out.push" },
  { name: "โชว์ 'เพิ่มเป็นเพื่อน' ทั้งที่ยังไม่มีระบบเพื่อน", file: F, from: "  if (ctx.withBlock !== false) out.push", to: '  out.push({ key: "report", label: "เพิ่มเป็นเพื่อน" } as MenuItem); if (ctx.withBlock !== false) out.push' },
  { name: "แถวของเราไม่ใช้ HP ตัวเอง (กลับไปเป็นบั๊กเดิม)", file: F, from: "...(self ? { hp: self.hp, maxHp: self.maxHp, level: self.level } : {})", to: "...{}" },
  { name: "ค่าตัวเองทับแถวคนอื่นด้วย", file: F, from: "const m: PartyMemberView = m0.id === myId", to: "const m: PartyMemberView = true" },
  { name: "ไม่เติมค่าจาก stash ให้สมาชิกที่ hp เป็น null", file: F, from: "if (v && m.hp === null) {", to: "if (false && v) {" },
  { name: "เติมค่าจาก stash ทับค่าที่ server ส่งมา", file: F, from: "if (v && m.hp === null) {", to: "if (v) {" },
  { name: "ไม่ล้างค่าของคนที่ออกจากปาตี้", file: F, from: "if (!ids.has(k)) stash.delete(k);", to: "" },
  { name: "ออกจากปาตี้ไม่ล้าง stash", file: F, from: "if (!party) { stash.clear(); return null; }", to: "if (!party) { return null; }" },
  { name: "stash ไม่มีเพดาน", file: F, from: "while (stash.size > MAX_VITALS_STASH)", to: "while (false)" },
  { name: "แถวเราใช้แมพเก่าจาก server (บั๊กเดิม: ขึ้นคนละแมพกับตัวเอง)", file: F, from: "{ ...m0, map: myMap ?? m0.map,", to: "{ ...m0," },
  { name: "ป้ายแมพแถวเราเป็นแมพของ server แทนแมพปัจจุบัน", file: F, from: "map: myMap ?? m0.map,", to: "map: m0.map ?? myMap," },
  { name: "แถวเพื่อนคนละแมพไม่ถูกนับว่าไม่ได้ EXP", file: F, from: "const noExp = !m.online || otherMap || down;", to: "const noExp = !m.online || down;" },
  { name: "tip ไม่มี HP จริงของเพื่อนคนละแมพ", file: F, from: 'hpText ? `HP ${hpText}` : "",', to: '"",' },
  { name: "โบนัส EXP ปาตี้คำนวณผิด (นับตัวเองด้วย)", file: F, from: "Math.max(0, n - 1) * 100", to: "Math.max(0, n) * 100" },
];

async function run(mutation) {
  const out = join(mkdtempSync(join(tmpdir(), "partyui-")), "t.mjs");
  const target = mutation ? resolve(mutation.file) : null;
  await build({
    entryPoints: ["tools/test_party_ui.ts"], bundle: true, platform: "node", format: "esm", outfile: out, logLevel: "error",
    plugins: [{
      name: "mutate",
      setup(b) {
        if (!target) return;
        b.onLoad({ filter: /\.ts$/ }, (args) => {
          if (resolve(args.path) !== target) return undefined;
          const src = readFileSync(args.path, "utf8");
          if (!src.includes(mutation.from)) throw new Error(`mutation "${mutation.name}": ไม่พบข้อความที่จะแก้ในไฟล์ (โค้ดเปลี่ยนไปแล้ว ต้องปรับรายการ MUTATIONS)`);
          return { contents: src.replace(mutation.from, mutation.to), loader: "ts", resolveDir: resolve(args.path, "..") };
        });
      },
    }],
  });
  return spawnSync(process.execPath, [out], { encoding: "utf8" });
}

if (process.argv.includes("--mutations")) {
  const base = await run(null);
  if (base.status !== 0) { console.log(base.stdout); console.log("เทสต์ปกติต้องผ่านก่อนจึงพิสูจน์การกลายพันธุ์ได้"); process.exit(1); }
  let caught = 0;
  for (const m of MUTATIONS) {
    const r = await run(m);
    const failed = r.status !== 0;
    if (failed) caught++;
    console.log(`${failed ? "✓ จับได้" : "✗ หลุดรอด"}  ${m.name}`);
  }
  console.log(`\nจับได้ ${caught}/${MUTATIONS.length}`);
  process.exit(caught === MUTATIONS.length ? 0 : 1);
}
const r = await run(null);
process.stdout.write(r.stdout ?? ""); process.stderr.write(r.stderr ?? "");
process.exit(r.status ?? 1);
