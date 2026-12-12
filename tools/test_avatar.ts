// ทดสอบรูปโปรไฟล์ (server/src/avatar.ts): ตรวจ WebP 256×256 · ทิ้ง EXIF/XMP · จำกัดความถี่ · node tools/run_ts.mjs tools/test_avatar.ts
import { sanitizeWebp, handleAvatar, AVATAR_GAP_MS } from "../server/src/avatar";
let pass = 0, fail = 0;
const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };
const le = (n: number) => [n & 255, (n >> 8) & 255, (n >> 16) & 255, (n >>> 24) & 255];
const chunk = (id: string, body: number[]) => [...id].map((c) => c.charCodeAt(0)).concat(le(body.length), body, body.length & 1 ? [0] : []);
const vp8l = (w: number, h: number) => { const v = (w - 1) | ((h - 1) << 14); return chunk("VP8L", [0x2f, v & 255, (v >> 8) & 255, (v >> 16) & 255, (v >>> 24) & 255, 1, 2, 3]); };
const riff = (...cs: number[][]) => { const b = cs.flat(); return new Uint8Array([82, 73, 70, 70, ...le(4 + b.length), 87, 69, 66, 80, ...b]); };
const txt = (s: Uint8Array) => String.fromCharCode(...s);
const good = riff(vp8l(256, 256), chunk("EXIF", [...Array(40)].map(() => 7)), chunk("XMP ", [1, 2, 3]));
const out = sanitizeWebp(good);
ok(!!out && !txt(out).includes("EXIF") && !txt(out).includes("XMP") && txt(out).includes("VP8L"), "ภาพ 256×256: ผ่าน · ทิ้ง EXIF/XMP · เหลือชิ้นภาพ", out && txt(out).slice(0, 40));
ok(sanitizeWebp(riff(vp8l(512, 512))) === null, "ขนาดไม่ใช่ 256 = ไม่ผ่าน");
ok(sanitizeWebp(new TextEncoder().encode("<svg onload=alert(1)>")) === null, "ไม่ใช่ WebP = ไม่ผ่าน");
ok(sanitizeWebp(new Uint8Array([137, 80, 78, 71, ...Array(40).fill(0)])) === null, "PNG ดิบ = ไม่ผ่าน (client ต้องแปลงเป็น WebP)");
// handler กับฐานจำลอง
const rows = new Map<string, { data: Uint8Array; updated_at: number }>();
const db: any = { prepare: (sql: string) => { let a: any[] = []; const st: any = { bind: (...v: any[]) => { a = v; return st; },
  first: async () => (sql.startsWith("SELECT") ? rows.get(a[0]) ?? null : null),
  run: async () => { if (sql.startsWith("INSERT INTO avatars")) rows.set(a[0], { data: a[1], updated_at: a[2] }); if (sql.startsWith("DELETE")) rows.delete(a[0]); return {}; } }; return st; } };
const U = "11111111-2222-3333-4444-555555555555";
const post = (t: number, body: Uint8Array, uid: string | null = U) => handleAvatar(new Request("http://x/api/avatar", { method: "POST", body }), new URL("http://x/api/avatar"), db, async () => uid, t);
(async () => {
  ok((await post(1000, good, null))!.status === 401, "ไม่ล็อกอิน = 401");
  ok((await post(1000, good))!.status === 200 && rows.has(U), "อัปโหลดสำเร็จ เก็บผูกบัญชี");
  ok((await post(1000 + AVATAR_GAP_MS - 1, good))!.status === 429, "เปลี่ยนถี่เกิน = 429");
  ok((await post(1000 + AVATAR_GAP_MS + 1, riff(vp8l(100, 100))))!.status === 400, "ไฟล์ผิด = 400");
  const g = await handleAvatar(new Request(`http://x/api/avatar/${U}`), new URL(`http://x/api/avatar/${U}`), db, async () => null, 5);
  ok(g!.status === 200 && g!.headers.get("Content-Type") === "image/webp" && !txt(new Uint8Array(await g!.arrayBuffer())).includes("EXIF"), "อ่านรูปสาธารณะ = image/webp ไม่มี EXIF");
  ok((await handleAvatar(new Request("http://x/api/avatar/../../etc"), new URL("http://x/api/avatar/x"), db, async () => null, 5))!.status === 404, "uid แปลก = 404");
  console.log(`ผ่าน ${pass} · ไม่ผ่าน ${fail}`); process.exit(fail ? 1 : 0);
})();
