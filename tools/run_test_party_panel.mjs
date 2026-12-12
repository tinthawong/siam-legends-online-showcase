// รัน tools/test_party_panel.ts: bundle ด้วย esbuild แล้วรันด้วย node — ไม่ใช้ wrangler/ฐานข้อมูล/เบราว์เซอร์
//   node tools/run_test_party_panel.mjs              เทสต์ปกติ
//   node tools/run_test_party_panel.mjs --mutations  พิสูจน์ว่าเทสต์จับโค้ดที่ถูกแก้ผิดได้: แก้โค้ดจริงทีละจุดในสำเนา (ไม่แตะไฟล์จริง) แล้วเทสต์ต้อง "ไม่ผ่าน"
import { build } from "esbuild";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";

const F = "client/src/ui/partyPanelModel.ts";
const MUTATIONS = [
  { name: "ไม่ตัดตัวเองออกจากรายชื่อ", file: F, from: "if (!n || same(n, myName) || inParty.has(k) || seen.has(k)) continue;", to: "if (!n || inParty.has(k) || seen.has(k)) continue;" },
  { name: "ไม่ตัดคนที่อยู่ในปาตี้แล้ว", file: F, from: "if (!n || same(n, myName) || inParty.has(k) || seen.has(k)) continue;", to: "if (!n || same(n, myName) || seen.has(k)) continue;" },
  { name: "ชื่อซ้ำโผล่สองแถว", file: F, from: "if (!n || same(n, myName) || inParty.has(k) || seen.has(k)) continue;", to: "if (!n || same(n, myName) || inParty.has(k)) continue;" },
  { name: "รายชื่อไม่จำกัดจำนวน", file: F, from: ".slice(0, Math.max(0, max))", to: "" },
  { name: "ไม่เรียงชื่อ", file: F, from: "return out.sort((a, b) => a.localeCompare(b, \"th\")).slice(", to: "return out.slice(" },
  { name: "รับชื่อที่ผิดกติกา (ไม่ตรวจ NAME_RE)", file: F, from: "if (!NAME_RE.test(name)) return", to: "if (false) return" },
  { name: "ชวนตัวเองผ่าน", file: F, from: "if (same(name, myName)) return { ok: false, reason: \"ชวนตัวเองไม่ได้\" };", to: "" },
  { name: "ชวนคนที่อยู่ในปาตี้แล้วผ่าน", file: F, from: "if ((party?.members ?? []).some((m) => same(m.name, name))) return { ok: false, reason: \"คนนี้อยู่ในปาตี้แล้ว\" };", to: "" },
  { name: "ไม่ตัดช่องว่างหัวท้ายชื่อ", file: F, from: "const name = text.trim();", to: "const name = text;" },
  { name: "cooldown ไม่ทำงาน (กดชวนรัวได้)", file: F, from: "return t === undefined ? 0 : Math.max(0, t + ttl - now);", to: "return 0;" },
  { name: "cooldown แยกตามตัวพิมพ์ (Bob กับ bob เป็นคนละคน)", file: F, from: "const t = sentAt[name.toLowerCase()];", to: "const t = sentAt[name];" },
  { name: "prune ล้างทุกอย่างรวมที่ยังไม่หมดเวลา", file: F, from: "if (now - sentAt[k] >= ttl) delete sentAt[k];", to: "delete sentAt[k];" },
  { name: "ลายเซ็นไม่รวมหัวหน้า", file: F, from: 'party?.leader ?? "", mem', to: 'mem' },
  { name: "ลายเซ็นไม่รวม HP สมาชิก", file: F, from: "${m.hp ?? \"-\"}:", to: "" },
];

async function run(mutation) {
  const out = join(mkdtempSync(join(tmpdir(), "partypanel-")), "t.mjs");
  const target = mutation ? resolve(mutation.file) : null;
  await build({
    entryPoints: ["tools/test_party_panel.ts"], bundle: true, platform: "node", format: "esm", outfile: out, logLevel: "error",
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
