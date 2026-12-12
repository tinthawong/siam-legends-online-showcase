// รัน tools/test_party.ts: bundle ด้วย esbuild แล้วรันด้วย node — ไม่ใช้ wrangler/ฐานข้อมูล
//   node tools/run_test_party.mjs              เทสต์ปกติ
//   node tools/run_test_party.mjs --mutations  พิสูจน์ว่าเทสต์จับโค้ดที่ถูกแก้ผิดได้: แก้โค้ดจริงทีละจุดในสำเนา (ไม่แตะไฟล์จริง) แล้วเทสต์ต้อง "ไม่ผ่าน"
import { build } from "esbuild";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";

const MUTATIONS = [
  { name: "ไม่ตรวจว่าเป็นหัวหน้าก่อนเชิญ", file: "server/src/chat/party.ts", from: 'if (mine && mine.leader !== uid) return fail("NOT_LEADER");', to: "" },
  { name: "รับคำเชิญตอนปาตี้เต็มได้", file: "server/src/chat/party.ts", from: 'if (p && p.members.length >= PARTY_MAX) return fail("PARTY_FULL");', to: "" },
  { name: "คำเชิญไม่หมดอายุตอนรับ", file: "server/src/chat/party.ts", from: "if (!inv || inv.expires <= now)", to: "if (!inv)" },
  { name: "ผู้ถูกบล็อกเชิญได้", file: "server/src/chat/party.ts", from: "this.deps.isBlocked(target.userId, uid) || ", to: "" },
  { name: "ไม่จำกัดอัตราคำเชิญ", file: "server/src/chat/party.ts", from: "hist.length >= PARTY_INVITE_RATE.max", to: "false" },
  { name: "หัวหน้าออกแล้วส่งต่อคนสุดท้าย (ไม่ใช่คนที่เข้าก่อน)", file: "server/src/chat/party.ts", from: "p.leader = p.members[0];", to: "p.leader = p.members[p.members.length - 1];" },
  { name: "ไม่เอาสมาชิกที่หลุดเกิน 60 วิออก", file: "server/src/chat/party.ts", from: "if (now - since < PARTY_DISCONNECT_GRACE_MS) continue;", to: "continue;" },
  { name: "เหลือคนเดียวไม่ยุบปาตี้", file: "server/src/chat/party.ts", from: "if (p.members.length < 2) {   // เหลือ", to: "if (p.members.length < 1) {   // เหลือ" },
  { name: "คำเชิญค้างซ้ำคู่เดียวกันได้", file: "server/src/chat/party.ts", from: 'if (old && old.expires > now) return fail("INVITE_PENDING");', to: "" },
  { name: "ไม่เช็กตัวเลือก ไม่รับคำเชิญ", file: "server/src/chat/party.ts", from: " || this.noInvites.has(target.userId)", to: "" },
  { name: "สมาชิกที่ตายยังได้ EXP", file: "shared/partyExp.ts", from: "if (q.dead || cheb(", to: "if (cheb(" },
  { name: "ระยะ EXP หลวมเกิน (นับถึง 25 ช่อง)", file: "shared/partyExp.ts", from: "> PARTY_EXP_RANGE) continue;", to: "> PARTY_EXP_RANGE + 5) continue;" },
  { name: "ไม่เช็กว่าฝั่งเขาเห็นปาตี้เดียวกัน", file: "shared/partyExp.ts", from: "if (!q.party || !q.party.includes(killer.userId)) continue;", to: "" },
  { name: "คนนอกปาตี้ของผู้ฆ่าก็ได้ส่วนแบ่ง", file: "shared/partyExp.ts", from: "if (q.userId === killer.userId || !members.includes(q.userId)) continue;", to: "if (q.userId === killer.userId) continue;" },
  { name: "ใส่ party แม้ n=1 (ผู้เล่นเดี่ยวได้ field ใหม่)", file: "shared/partyExp.ts", from: "n !== undefined && n >= 2", to: "n !== undefined" },
  { name: "n นับรวมคนที่ไม่ได้ส่วนแบ่ง", file: "shared/partyExp.ts", from: "{ ...m, party: { n } }", to: "{ ...m, party: { n: n + 1 } }" },
  { name: "สูตรโบนัสผิด (ไม่คูณโบนัส)", file: "shared/chatConfig.ts", from: "return Math.floor(Math.round(exp * (1 + partyExpBonus(k)) * 1e6) / 1e6);", to: "return exp;" },
];

async function run(mutation) {
  const out = join(mkdtempSync(join(tmpdir(), "party-")), "t.mjs");
  const target = mutation ? resolve(mutation.file) : null;
  await build({
    entryPoints: ["tools/test_party.ts"], bundle: true, platform: "node", format: "esm", outfile: out, logLevel: "error",
    plugins: [{
      name: "mutate",
      setup(b) {
        b.onResolve({ filter: /^cloudflare:workers$/ }, () => ({ path: "cf", namespace: "cf-stub" }));
        b.onLoad({ filter: /.*/, namespace: "cf-stub" }, () => ({ contents: "export class DurableObject {}", loader: "js" }));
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
