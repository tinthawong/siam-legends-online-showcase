// รูปโปรไฟล์บัญชี (ผู้ใช้สั่ง 2026-11-01 · แพ็ก play_pack): เก็บในฐานเกม (ตาราง avatars ผูกกับบัญชี ไม่ใช่เบราว์เซอร์ · Guest ผูก Google ต่อ = user id เดิม รูปตามไปเอง)
// client ตัด 256×256 แล้วเข้ารหัส WebP เอง (canvas = ไม่มี EXIF) · server ตรวจซ้ำ: ไฟล์ WebP จริง · 256×256 · ไม่เกิน AVATAR_MAX_BYTES
// แล้วสร้างไฟล์ใหม่จากชิ้นภาพเท่านั้น (ทิ้ง EXIF/XMP/ICCP และชิ้นอื่นทั้งหมด) · เปลี่ยนได้ไม่ถี่กว่า AVATAR_GAP_MS · ใช้ในหน้าบัญชีอย่างเดียว (ยังไม่โชว์ให้ผู้เล่นอื่น)
export const AVATAR_SIZE = 256, AVATAR_MAX_BYTES = 200_000, AVATAR_GAP_MS = 30_000;

interface Stmt { bind(...v: unknown[]): Stmt; first<T>(): Promise<T | null>; run(): Promise<unknown> }
interface Db { prepare(sql: string): Stmt }

let tableOk = false;
async function table(db: Db) {
  if (tableOk) return;
  await db.prepare("CREATE TABLE IF NOT EXISTS avatars (user_id TEXT PRIMARY KEY, data BLOB NOT NULL, updated_at INTEGER NOT NULL)").run();
  tableOk = true;
}

const u32 = (b: Uint8Array, i: number) => (b[i] | (b[i + 1] << 8) | (b[i + 2] << 16) | (b[i + 3] << 24)) >>> 0;
const fourcc = (b: Uint8Array, i: number) => String.fromCharCode(b[i], b[i + 1], b[i + 2], b[i + 3]);

/** ตรวจ + สร้าง WebP ใหม่เฉพาะชิ้นภาพ (VP8 / VP8L / VP8X+ALPH+VP8) · ไม่ผ่าน = null */
export function sanitizeWebp(buf: Uint8Array): Uint8Array | null {
  if (buf.length < 30 || buf.length > AVATAR_MAX_BYTES || fourcc(buf, 0) !== "RIFF" || fourcc(buf, 8) !== "WEBP") return null;
  const keep: Uint8Array[] = [];
  let w = 0, h = 0, i = 12;
  while (i + 8 <= buf.length) {
    const id = fourcc(buf, i), len = u32(buf, i + 4), end = i + 8 + len + (len & 1);
    if (end > buf.length + 1) return null;
    const body = buf.subarray(i + 8, i + 8 + len);
    if (id === "VP8 " && body.length >= 10) { w = (body[6] | (body[7] << 8)) & 0x3fff; h = (body[8] | (body[9] << 8)) & 0x3fff; }
    else if (id === "VP8L" && body.length >= 5) { const v = body[1] | (body[2] << 8) | (body[3] << 16) | (body[4] << 24); w = (v & 0x3fff) + 1; h = ((v >>> 14) & 0x3fff) + 1; }
    else if (id === "VP8X" && body.length >= 10) { w = 1 + (body[4] | (body[5] << 8) | (body[6] << 16)); h = 1 + (body[7] | (body[8] << 8) | (body[9] << 16)); }
    if (id === "VP8 " || id === "VP8L" || id === "ALPH") keep.push(buf.subarray(i, Math.min(end, buf.length)));
    i = end;
  }
  if (w !== AVATAR_SIZE || h !== AVATAR_SIZE || !keep.some((c) => fourcc(c, 0) === "VP8 " || fourcc(c, 0) === "VP8L")) return null;
  const hasAlpha = keep.some((c) => fourcc(c, 0) === "ALPH");
  const parts: Uint8Array[] = [];
  if (hasAlpha) {   // ALPH ต้องอยู่ใต้ VP8X (ตั้งแฟล็ก alpha อย่างเดียว ไม่มี EXIF/XMP/ICC)
    const x = new Uint8Array(18); x.set([86, 80, 56, 88, 10, 0, 0, 0, 0x10, 0, 0, 0]);
    const W = AVATAR_SIZE - 1, H = AVATAR_SIZE - 1; x.set([W & 255, (W >> 8) & 255, (W >> 16) & 255, H & 255, (H >> 8) & 255, (H >> 16) & 255], 12);
    parts.push(x);
  }
  parts.push(...keep);
  const size = 4 + parts.reduce((a, c) => a + c.length, 0), out = new Uint8Array(8 + size);
  out.set([82, 73, 70, 70, size & 255, (size >> 8) & 255, (size >> 16) & 255, (size >>> 24) & 255, 87, 69, 66, 80], 0);
  let o = 12; for (const c of parts) { out.set(c, o); o += c.length; }
  return out;
}

/** GET /api/avatar/<uid> (สาธารณะ) · POST /api/avatar (WebP ดิบใน body) · DELETE /api/avatar · คืน null = ไม่ใช่เส้นทางนี้ */
export async function handleAvatar(req: Request, url: URL, db: Db | undefined, authUser: () => Promise<string | null>, now: number): Promise<Response | null> {
  if (url.pathname !== "/api/avatar" && !url.pathname.startsWith("/api/avatar/")) return null;
  if (!db) return Response.json({ error: "ยังไม่พร้อม" }, { status: 503 });
  await table(db);
  if (req.method === "GET") {
    const uid = decodeURIComponent(url.pathname.slice("/api/avatar/".length));
    if (!/^[0-9a-f-]{20,64}$/i.test(uid)) return new Response(null, { status: 404 });
    const row = await db.prepare("SELECT data, updated_at FROM avatars WHERE user_id = ?").bind(uid).first<{ data: ArrayBuffer | ArrayLike<number>; updated_at: number }>();
    if (!row) return new Response(null, { status: 404 });
    return new Response(new Uint8Array(row.data as ArrayLike<number>), {   // D1 คืน ArrayBuffer/array · better-sqlite3 คืน Buffer
 headers: { "Content-Type": "image/webp", "Cache-Control": "public, max-age=60", "X-Content-Type-Options": "nosniff" } });
  }
  const uid = await authUser();
  if (!uid) return Response.json({ error: "กรุณาเข้าสู่ระบบใหม่" }, { status: 401 });
  const prev = await db.prepare("SELECT updated_at FROM avatars WHERE user_id = ?").bind(uid).first<{ updated_at: number }>();
  if (prev && now - prev.updated_at < AVATAR_GAP_MS) return Response.json({ error: "เปลี่ยนรูปถี่เกินไป รอสักครู่" }, { status: 429 });
  if (req.method === "DELETE") { await db.prepare("DELETE FROM avatars WHERE user_id = ?").bind(uid).run(); return Response.json({ ok: true }); }
  if (req.method !== "POST") return new Response(null, { status: 405 });
  const len = Number(req.headers.get("Content-Length") ?? 0);
  if (len > AVATAR_MAX_BYTES) return Response.json({ error: "ไฟล์ใหญ่เกินไป" }, { status: 413 });
  const raw = new Uint8Array(await req.arrayBuffer());
  const clean = sanitizeWebp(raw);
  if (!clean) return Response.json({ error: "ไฟล์รูปไม่ถูกต้อง (ต้องเป็นภาพ 256×256)" }, { status: 400 });
  await db.prepare("INSERT INTO avatars (user_id, data, updated_at) VALUES (?1, ?2, ?3) ON CONFLICT (user_id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at").bind(uid, clean, now).run();
  return Response.json({ ok: true, updated: now });
}
