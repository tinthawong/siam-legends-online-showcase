// อันดับเคลียร์ดันเจี้ยนเร็วที่สุดรายสัปดาห์ (แพ็กหน้าต่างดันเจี้ยน แท็บสถิติ · ผู้ใช้สั่ง 2026-11-03)
//   ต่อดัน: ตัวละครละ 1 แถว = เวลาดีที่สุดของสัปดาห์นี้ (ทุกระดับรวมกัน ตามแบบ · แถวบอกระดับ) · ChatHub เก็บใน storage "dgRank" แบบเดียวกับอันดับหอคอย
//   สัปดาห์ = rankWeek (shared/rankConfig.ts) · เก็บแค่สัปดาห์นี้ + สัปดาห์ก่อน · ต่อดันเก็บไม่เกิน DG_RANK_KEEP แถว
import { rankWeek } from "../../shared/rankConfig";

export const DG_RANK_TOP = 5, DG_RANK_KEEP = 500;
export interface DgRankRec { uid: string; name: string; dg: string; tier: string; ms: number; cls: string[]; at: number; wk: number }
export interface DgRankRow { rank: number; name: string; tier: string; ms: number; cls: string[] }

export class DgRankBoard {
  private recs = new Map<string, DgRankRec>();   // "<wk>:<dg>:<uid>"
  private sorted(dg: string, wk: number): DgRankRec[] {
    return [...this.recs.values()].filter((r) => r.wk === wk && r.dg === dg).sort((a, b) => a.ms - b.ms || a.at - b.at);
  }
  /** ส่งเวลาเคลียร์ · คืน true = ดีกว่าของเดิมในสัปดาห์นี้ (บันทึกแล้ว) */
  submit(uid: string, name: string, dg: string, tier: string, ms: number, cls: string[], now: number): boolean {
    if (!uid || !dg || !Number.isFinite(ms) || ms <= 0) return false;
    const wk = rankWeek(now), key = `${wk}:${dg}:${uid}`, cur = this.recs.get(key);
    if (cur && cur.ms <= ms) { if (cur.name !== name) cur.name = name; return false; }
    this.recs.set(key, { uid, name: String(name).slice(0, 24), dg, tier, ms: Math.round(ms), cls: cls.slice(0, 4).map((c) => String(c).slice(0, 12)), at: now, wk });
    for (const [k, r] of this.recs) if (r.wk < wk - 1) this.recs.delete(k);
    const all = this.sorted(dg, wk);
    if (all.length > DG_RANK_KEEP) for (const r of all.slice(DG_RANK_KEEP)) this.recs.delete(`${wk}:${dg}:${r.uid}`);
    return true;
  }
  top(dg: string, uid: string, now: number, n = DG_RANK_TOP): { list: DgRankRow[]; me: DgRankRow | null } {
    const all = this.sorted(dg, rankWeek(now));
    const row = (r: DgRankRec, i: number): DgRankRow => ({ rank: i + 1, name: r.name, tier: r.tier, ms: r.ms, cls: r.cls });
    const mi = all.findIndex((r) => r.uid === uid);
    return { list: all.slice(0, n).map(row), me: mi >= 0 ? row(all[mi], mi) : null };
  }
  exportState(): [string, DgRankRec][] { return [...this.recs]; }
  importState(raw: unknown): void {
    if (!Array.isArray(raw)) return;
    for (const e of raw) {
      const [k, r] = (Array.isArray(e) ? e : []) as [unknown, DgRankRec | undefined];
      if (typeof k === "string" && r && typeof r.uid === "string" && typeof r.dg === "string" && Number.isFinite(r.ms) && Number.isFinite(r.wk)) this.recs.set(k, { ...r, cls: Array.isArray(r.cls) ? r.cls : [] });
    }
  }
}
