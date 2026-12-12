// รัน tools/test_friends_ui.ts: bundle ด้วย esbuild แล้วรันด้วย node — ไม่ใช้ wrangler/ฐานข้อมูล/เบราว์เซอร์
//   node tools/run_test_friends_ui.mjs              เทสต์ปกติ
//   node tools/run_test_friends_ui.mjs --mutations  พิสูจน์ว่าเทสต์จับโค้ดที่ถูกแก้ผิดได้ (แก้ในสำเนา ไม่แตะไฟล์จริง)
import { build } from "esbuild";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";

const M = "client/src/ui/friendsModel.ts", FL = "client/src/ui/friendsFlag.ts";
const MUTATIONS = [
  { name: "แฟล็กเปิดโดยไม่ต้องใส่ ?friends=1", file: FL, from: '.get("friends") === "1"', to: '.get("friends") !== "0"' },
  { name: "ไม่ตรวจชื่อตัวเองก่อนส่ง", file: M, from: 'if (same(name, myName)) return { ok: false, reason: "เพิ่มตัวเองเป็นเพื่อนไม่ได้" };', to: "" },
  { name: "ไม่ตรวจกติกาชื่อตัวละคร", file: M, from: "if (!NAME_RE.test(name))", to: "if (false)" },
  { name: "ส่งคำขอซ้ำได้ (ไม่เช็กคำขอที่ส่งไปแล้ว)", file: M, from: "if (st?.outgoing.some((f) => same(f.name, name)))", to: "if (false)" },
  { name: "ลิสต์ผู้เล่นในแมพไม่ตัดเพื่อนที่มีอยู่", file: M, from: 'relationOf(st, n) !== "none"', to: "false" },
  { name: "ลิสต์ผู้เล่นในแมพไม่ตัดตัวเอง", file: M, from: "!n || same(n, myName) || seen.has(k)", to: "!n || seen.has(k)" },
  { name: "ป้ายคำขอแสดง 0 / ไม่ตัดที่ 99+", file: M, from: 'n <= 0 ? null : n > 99 ? "99+" : String(n)', to: "String(n)" },
  { name: "เพื่อนออฟไลน์ยังโชว์แมพ", file: M, from: 'const where = f.online ? (f.map ? mapNameOf(f.map) || "ออนไลน์" : "กำลังย้ายแมพ") : "ออฟไลน์";', to: 'const where = f.map ? mapNameOf(f.map) || "ออนไลน์" : f.online ? "กำลังย้ายแมพ" : "ออฟไลน์";' },
  { name: "ชวนเพื่อนออฟไลน์เข้าปาร์ตี้ได้", file: M, from: 'if (!f.online) return { disabled: true, label: "ชวนเข้าปาร์ตี้", reason: "เพื่อนออฟไลน์" };', to: "" },
  { name: "สมาชิกที่ไม่ใช่หัวหน้าชวนได้", file: M, from: "if (!c.ok) return { disabled: true, label: \"ชวนเข้าปาร์ตี้\", reason: c.reason };", to: "" },
  { name: "ลายเซ็นแผงไม่รวมแมพของเรา", file: M, from: 'party ? `${party.leader}:${party.members.map((m) => m.id).join(",")}` : "-", myMap ?? "-"]', to: 'party ? `${party.leader}:${party.members.map((m) => m.id).join(",")}` : "-"]' },
  { name: "ข้อความ RATE_LIMITED ไม่บอกเวลา", file: M, from: 'if (code === "RATE_LIMITED" && typeof extra?.retryAfter === "number")', to: "if (false)" },
  { name: "ตอบรับคำขอเก่าแสดงผิด: ไม่ตัดช่องว่างชื่อ", file: M, from: "const name = text.trim();", to: "const name = text;" },
];

async function run(mutation) {
  const out = join(mkdtempSync(join(tmpdir(), "friends-ui-")), "t.mjs");
  const target = mutation ? resolve(mutation.file) : null;
  await build({
    entryPoints: ["tools/test_friends_ui.ts"], bundle: true, platform: "node", format: "esm", outfile: out, logLevel: "error",
    plugins: [{
      name: "mutate",
      setup(b) {
        if (!target) return;
        b.onLoad({ filter: /\.ts$/ }, (args) => {
          if (resolve(args.path) !== target) return undefined;
          const src = readFileSync(args.path, "utf8").split(String.fromCharCode(13, 10)).join("\n");
          if (!src.includes(mutation.from)) throw new Error(`mutation "${mutation.name}": ไม่พบข้อความที่จะแก้ในไฟล์ (โค้ดเปลี่ยนไปแล้ว ต้องปรับรายการ MUTATIONS)`);
          return { contents: src.replace(mutation.from, mutation.to), loader: "ts", resolveDir: resolve(args.path, "..") };
        });
      },
    }],
  });
  return spawnSync(process.execPath, ["--no-warnings", out], { encoding: "utf8" });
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
