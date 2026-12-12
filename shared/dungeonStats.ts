// สถิติการเคลียร์ดันเจี้ยน (แพ็กหน้าต่างดันเจี้ยน แท็บ "สถิติการเคลียร์" · ผู้ใช้สั่ง 2026-11-03 เริ่มเก็บตั้งแต่อัปเดตนี้)
//   ต่อตัวละคร: เก็บใน quests.dgs (คอลัมน์ quests JSON เดิม ไม่ต้องเพิ่มตาราง) = จำนวนครั้ง + เวลาดีที่สุดต่อ ดัน+ระดับ
//   เวลาเคลียร์ = server วัดจากบอสเริ่ม (นับถอยหลัง 3 2 1 จบ) ถึงบอสร่างสุดท้ายตาย
//   อันดับรายสัปดาห์ต่อดัน (5 อันดับ + อันดับตัวเอง) อยู่ที่ ChatHub (server/src/dgRank.ts · storage แบบเดียวกับอันดับหอคอย)
export const DG_TIER_ORDER = ["easy", "normal", "hard", "hell"] as const;
export const DG_TIER_LABEL: Readonly<Record<string, string>> = { easy: "ง่าย", normal: "ปกติ", hard: "ยาก", hell: "นรก" };
/** "<ดัน>:<ระดับ>" → n = ครั้งที่เคลียร์ · b = เวลาดีที่สุด (ms) */
export interface DgStats { c: Record<string, { n: number; b: number }> }
const KEY_RE = /^[a-z]{1,12}:[a-z]{1,8}$/;
const MAX_MS = 24 * 3600_000;

export function parseDgStats(raw: unknown): DgStats | undefined {
  const v = raw as { c?: unknown } | null | undefined;
  if (!v || typeof v !== "object" || !v.c || typeof v.c !== "object") return undefined;
  const c: DgStats["c"] = {};
  for (const [k, x] of Object.entries(v.c as Record<string, unknown>).slice(0, 32)) {
    const r = x as { n?: unknown; b?: unknown };
    if (!KEY_RE.test(k) || !r || typeof r !== "object") continue;
    const n = Math.max(0, Math.floor(Number(r.n)) || 0), b = Math.max(0, Math.min(MAX_MS, Math.floor(Number(r.b)) || 0));
    if (n > 0) c[k] = { n, b };
  }
  return { c };
}
/** บันทึกเคลียร์ 1 ครั้ง · คืน true = เวลาดีที่สุดใหม่ของดัน+ระดับนี้ */
export function recordDgClear(s: DgStats, dg: string, tier: string, ms: number): boolean {
  const k = `${dg}:${tier}`;
  if (!KEY_RE.test(k)) return false;
  const t = Math.max(1, Math.min(MAX_MS, Math.round(ms)));
  const cur = s.c[k] ?? (s.c[k] = { n: 0, b: 0 });
  cur.n++;
  if (!cur.b || t < cur.b) { cur.b = t; return true; }
  return false;
}
export interface DgStatsSummary { total: number; topTier: string | null; bestMs: number; rows: { dg: string; tier: string; n: number; best: number }[] }
export function dgStatsSummary(s: DgStats | undefined): DgStatsSummary {
  const rows = Object.entries(s?.c ?? {}).map(([k, r]) => { const [dg, tier] = k.split(":"); return { dg, tier, n: r.n, best: r.b }; });
  const top = rows.reduce((a, r) => Math.max(a, DG_TIER_ORDER.indexOf(r.tier as never)), -1);
  const bests = rows.map((r) => r.best).filter((b) => b > 0);
  return { total: rows.reduce((a, r) => a + r.n, 0), topTier: top >= 0 ? DG_TIER_ORDER[top] : null, bestMs: bests.length ? Math.min(...bests) : 0, rows };
}
/** แสดงเวลาแบบ นาที:วินาที (02:41) · ชั่วโมงขึ้นไป = ชม:นาที:วินาที */
export const fmtClear = (ms: number): string => {
  const t = Math.max(0, Math.round(ms / 1000)), h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), s = t % 60;
  const p = (n: number) => String(n).padStart(2, "0");
  return h ? `${h}:${p(m)}:${p(s)}` : `${p(m)}:${p(s)}`;
};
