// เทสต์หน่วยของระบบเพื่อน (server/src/chat/friends.ts + friendsStore.ts + migrations/0019_friends.sql) · ไม่ใช้ wrangler/D1 ของเกม (node:sqlite ในหน่วยความจำ)
//   node tools/run_test_friends.mjs              เทสต์ปกติ
//   node tools/run_test_friends.mjs --mutations  พิสูจน์ว่าเทสต์จับโค้ดที่ถูกแก้ผิดได้: แก้โค้ดจริงทีละจุดในสำเนา (ไม่แตะไฟล์จริง) แล้วเทสต์ต้อง "ไม่ผ่าน"
import { build } from "esbuild";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";

const CRLF = String.fromCharCode(13, 10);
const F = "server/src/chat/friends.ts", S = "server/src/chat/friendsStore.ts", M = "migrations/0019_friends.sql", C = "shared/friendsConfig.ts";
const MUTATIONS = [
  { name: "ไม่ตรวจสวิตช์ (ปิดแล้วยังทำงาน/แตะ DB)", file: F, from: 'if (!this.enabled) return fail("DISABLED");', to: "" },
  { name: "สวิตช์ปิดแต่ยังโหลดรายชื่อตอนต่อ", file: F, from: "if (!this.enabled) return [];\n    try { await this.reload(uid); }", to: "try { await this.reload(uid); }" },
  { name: "ผู้ส่งตอบรับคำขอของตัวเองได้ (ถอดทั้งด่านใน engine และเงื่อนไขใน SQL)", edits: [{ file: F, from: 'row.status !== "pending" || row.requester !== from', to: 'row.status !== "pending"' }, { file: S, from: "AND status = 'pending' AND requester = ?\").bind(now, a, b, requester)", to: "AND status = 'pending' AND ? IS NOT NULL\").bind(now, a, b, requester)" }] },
  { name: "ปฏิเสธไม่ตรวจผู้ส่ง (ผู้ส่งลบคำขอของตัวเองด้วย decline/คนนอกลบได้)", file: S, from: "DELETE FROM friendships WHERE a_id = ? AND b_id = ? AND status = 'pending' AND requester = ?", to: "DELETE FROM friendships WHERE a_id = ? AND b_id = ? AND status = 'pending' AND ? IS NOT NULL" },
  { name: "ไม่ normalize ลำดับคู่ (a<b)", file: S, from: "(x < y ? [x, y] : [y, x])", to: "[x, y]" },
  { name: "ไม่ตอบรับอัตโนมัติเมื่ออีกฝั่งส่งมาก่อน", file: F, from: "if (row) {   // อีกฝั่งส่งมาก่อน = ตอบรับอัตโนมัติ", to: "if (false as boolean) {   // อีกฝั่งส่งมาก่อน = ตอบรับอัตโนมัติ" },
  { name: "ส่งซ้ำไม่ถูกปฏิเสธ", file: F, from: 'if (row && row.requester === uid) return fail("ALREADY_SENT");', to: "" },
  { name: "เพื่อนเต็ม 50 ก็ยังส่งได้ (เพดานเลื่อน +1)", file: F, from: "if (mine >= FRIEND_MAX)", to: "if (mine > FRIEND_MAX)" },
  { name: "ไม่เช็กเพดานเพื่อนของผู้รับ", file: F, from: "if (theirs >= FRIEND_MAX)", to: "if (false as boolean)" },
  { name: "ตอบรับไม่เช็กเพดาน", file: F, from: 'if ((await store.countAccepted(uid)) >= FRIEND_MAX) return fail("FRIEND_LIMIT", { max: FRIEND_MAX });\n      if ((await store.countAccepted(from))', to: "if ((await store.countAccepted(from))" },
  { name: "ไม่จำกัดคำขอส่งออก", file: F, from: "(await store.countOutgoing(uid)) >= FRIEND_OUTGOING_MAX", to: "false" },
  { name: "ไม่จำกัดอัตราส่งคำขอ", file: F, from: "hist.length >= FRIEND_REQUEST_RATE.max", to: "false" },
  { name: "ต่อใหม่รีเซ็ตอัตราส่งคำขอ", file: F, from: "if (hist.length) this.rate.set(uid, hist); else this.rate.delete(uid);", to: "this.rate.delete(uid);" },
  { name: "คำขอหมดอายุยังขวางการส่งใหม่", file: F, from: 'if (row && row.status === "pending" && t - row.createdAt >= FRIEND_REQUEST_TTL_MS)', to: "if (false as boolean)" },
  { name: "ตอบรับคำขอที่หมดอายุได้", file: F, from: "if (t - row.createdAt >= FRIEND_REQUEST_TTL_MS) { await store.removeExpiredPair(uid, from", to: "if (false as boolean) { await store.removeExpiredPair(uid, from" },
  { name: "ไม่ล้างคำขอหมดอายุตอนอ่าน", file: F, from: "await this.deps.store.purgeStale(uid, now - FRIEND_REQUEST_TTL_MS);", to: "await this.deps.store.purgeStale(uid, 0);" },
  { name: "ถอดล็อก (คำสั่งชนกันได้)", file: F, from: "await Promise.all(prev);", to: "" },
  { name: "รายชื่อเพื่อนปนคำขอที่ยังไม่ accepted", file: F, from: 'if (r.status === "accepted") c.friends.set', to: "if (true as boolean) c.friends.set" },
  { name: "เพื่อนออฟไลน์ถูกแสดงว่าออนไลน์", file: F, from: "online: !!live,", to: "online: true," },
  { name: "ไม่เรียงออนไลน์ก่อน", file: F, from: "Number(b.online) - Number(a.online) || ", to: "" },
  { name: "เพื่อนออกแล้วไม่บอกเพื่อนคนอื่น", file: F, from: "const out = this.pushToFriendsOf(uid);\n    this.caches.delete(uid);", to: "const out: FriendOut[] = [];\n    this.caches.delete(uid);" },
  { name: "ส่ง presence ซ้ำทุกครั้ง (ไม่ dedupe)", file: F, from: "if (!force && this.lastSig.get(uid) === sig) return [];", to: "" },
  { name: "ไม่ล้างแถวกำพร้าตอนอ่าน", file: S, from: "a_id NOT IN (SELECT user_id FROM characters) OR b_id NOT IN (SELECT user_id FROM characters)", to: "0" },
  { name: "ไม่ตรวจชื่อตามกติกาตัวละคร", file: F, from: "if (!NAME_RE.test(n)) return fail(\"BAD_REQUEST\");", to: "" },
  { name: "ลบเพื่อนไม่ตรวจว่าเป็นสมาชิกของคู่ (ลบแถวไหนก็ได้ตาม id)", file: S, from: 'DELETE FROM friendships WHERE a_id = ? AND b_id = ?").bind(a, b).run()) === 1;\n    },\n    async removeExpiredPair', to: 'DELETE FROM friendships WHERE b_id = ?").bind(b).run()) >= 1;\n    },\n    async removeExpiredPair' },
  { name: "migration: ไม่ลบแถวตามตัวละคร (ถอด CASCADE ฝั่ง a)", file: M, from: "a_id        TEXT NOT NULL REFERENCES characters (user_id) ON DELETE CASCADE,", to: "a_id        TEXT NOT NULL REFERENCES characters (user_id),", sql: true },
  { name: "migration: ถอด CHECK a_id < b_id", file: M, from: "CHECK (a_id < b_id),", to: "", sql: true },
  { name: "migration: ถอด CHECK ผู้ส่งต้องเป็นสมาชิกคู่", file: M, from: "CHECK (requester = a_id OR requester = b_id)", to: "CHECK (1)", sql: true },
  { name: "migration: ถอด CHECK สถานะ", file: M, from: "CHECK (status IN ('pending', 'accepted'))", to: "", sql: true },
  { name: "migration: ถอด index ที่สำคัญ", file: M, from: "CREATE INDEX idx_friendships_requester ON friendships (requester, status);", to: "", sql: true },
  { name: "migration: แก้ตารางเดิมด้วย (ไม่ additive)", file: M, from: "CREATE INDEX idx_friendships_created", to: "ALTER TABLE characters ADD COLUMN zzz INTEGER;\nCREATE INDEX idx_friendships_created", sql: true },
  { name: "ChatHub: ข้อความเพื่อนไม่ผ่านด่านเดียว (เรียก DB ตรง)", hub: true, file: "server/src/ChatHub.ts", from: "return this.applyFriends(uid, m);", to: "return this.applyParty(this.party.leave(uid), uid);" },
  { name: "ChatHub: โหลดรายชื่อตอนต่อโดยไม่ดูสวิตช์", hub: true, file: "server/src/ChatHub.ts", from: "if (this.friends.isEnabled()) this.ctx.waitUntil(", to: "this.ctx.waitUntil(" },
];

async function run(mutation) {
  const dir = mkdtempSync(join(tmpdir(), "friends-"));
  const out = join(dir, "t.mjs");
  const edits = mutation ? (mutation.edits ?? [mutation]) : [];
  const byPath = new Map(edits.filter((e) => !e.hub).map((e) => [resolve(e.file), e]));
  const env = { ...process.env };
  for (const e of edits.filter((x) => x.hub)) {   // ChatHub ถูกอ่านเป็นข้อความโดยเทสต์ (ไม่ผ่าน bundle) → เขียนสำเนาที่แก้แล้วแล้วชี้ด้วย env
    const src = readFileSync(e.file, "utf8").replaceAll(CRLF, "\n");
    if (!src.includes(e.from)) throw new Error(`mutation "${mutation.name}": ไม่พบข้อความที่จะแก้ใน ${e.file}`);
    env.FRIENDS_HUB_SRC = join(dir, "ChatHub.mutated.ts"); writeFileSync(env.FRIENDS_HUB_SRC, src.replace(e.from, e.to));
  }
  await build({
    entryPoints: ["tools/test_friends.ts"], bundle: true, platform: "node", format: "esm", outfile: out, logLevel: "error", loader: { ".sql": "text" },
    plugins: [{
      name: "mutate",
      setup(b) {
        b.onResolve({ filter: /^cloudflare:workers$/ }, () => ({ path: "cf", namespace: "cf-stub" }));
        b.onLoad({ filter: /.*/, namespace: "cf-stub" }, () => ({ contents: "export class DurableObject {}", loader: "js" }));
        // release/round2: ค่าจริง FRIENDS_ENABLED = true — ชุดนี้ตรวจพฤติกรรมปิดสวิตช์ จึงแพตช์เป็น false ในบันเดิล (ค่าจริง true ล็อกใน test_round2_switches.ts)
        b.onLoad({ filter: /friendsConfig\.ts$/ }, (a) => ({ contents: readFileSync(a.path, "utf8").replace(/export const FRIENDS_ENABLED = (?:false|true);/, "export const FRIENDS_ENABLED = false;"), loader: "ts" }));
        if (!byPath.size) return;
        b.onLoad({ filter: /\.(ts|sql)$/ }, (args) => {
          const e = byPath.get(resolve(args.path));
          if (!e) return undefined;
          const src = readFileSync(args.path, "utf8").replaceAll(CRLF, "\n");
          if (!src.includes(e.from)) throw new Error(`mutation "${mutation.name}": ไม่พบข้อความที่จะแก้ในไฟล์ ${e.file} (โค้ดเปลี่ยนไปแล้ว ต้องปรับรายการ MUTATIONS)`);
          return { contents: src.replace(e.from, e.to), loader: e.sql ? "text" : "ts", resolveDir: resolve(args.path, "..") };
        });
      },
    }],
  });
  return spawnSync(process.execPath, ["--no-warnings", out], { encoding: "utf8", env });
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
