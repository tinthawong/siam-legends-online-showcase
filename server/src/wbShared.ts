// บอสโลกหลายช่อง (ผู้ใช้สั่ง 2026-10-26 "เลือกแชแนลได้ แต่ตีบอสตัวเดียวกัน หลอดเลือดเดียวกัน และรวมดาเมจตอนตีเสร็จ")
// ตัวรวมกลาง (อยู่ใน ChatHub): ทุกห้องลานบอส (ทุกช่อง) ส่งดาเมจที่ตีได้มารวม → ได้เลือดบอสก้อนเดียว + อันดับรวมทุกช่อง
// ฟังก์ชันล้วน ไม่มี I/O (เทสต์ได้ตรง ๆ) · ChatHub เก็บ/โหลดด้วย exportState/importState
export interface WbDelta { u: string; n: string; d: number; h?: number; e?: 1 }   // h = เลือดที่บอสได้คืน (โล่ม่านน้ำดูดดาเมจ/ฮีลตอนโล่ครบเวลา) ไม่นับอันดับ · e = ฮีลตอนโล่ครบเวลา (ทุกช่องร่ายโล่เอง → รับครั้งเดียวต่อ WB_HEAL_GAP_MS ทั้งเซิร์ฟ)
export interface WbRankRow { userId: string; name: string; dmg: number; rank: number }
export interface WbSyncResult {
  hp: number;
  /** จบแล้ว (ฆ่าสำเร็จ / หมดเวลาหนีไป) · null = ยังสู้อยู่ */
  ended: "killed" | "fled" | null;
  /** ห้องนี้เป็นห้องแรกที่รู้ว่าจบ = ห้องที่แจกรางวัล (แจกครั้งเดียวทั้งเซิร์ฟ) */
  owner: boolean;
  top: WbRankRow[];
  /** อันดับของผู้เล่นที่ห้องถามมา (ask) */
  mine: Record<string, { rank: number; dmg: number }>;
  total: number;
  /** อันดับรวมทั้งหมด (ส่งเฉพาะตอนจบ ใช้แจกรางวัล/หน้าสรุป) */
  all?: WbRankRow[];
}
interface Entry { hp: number; maxHp: number; endAt: number; dmg: Map<string, { n: string; d: number }>; ended: "killed" | "fled" | null; owner: string | null; seen: number; healAt: number }

export const WB_TOP_N = 10;
/** เก็บรอบที่จบแล้วไว้นานเท่านี้ (ห้องที่ซิงก์ช้ายังได้ผลเดียวกัน) แล้วลบ */
export const WB_KEEP_MS = 30 * 60_000;
/** ฮีลตอนโล่ครบเวลารับได้ครั้งเดียวต่อช่วงนี้ทั้งเซิร์ฟ (= คูลดาวน์ม่านน้ำ 20 วิ) · เดิม 20 ช่องฮีลคนละ 3% → บอสค้าง ~70% จนหนี (ผู้เล่นแจ้ง 2026-10-30) */
export const WB_HEAL_GAP_MS = 20_000;

export class WbAgg {
  private e = new Map<string, Entry>();

  sync(key: string, maxHp: number, endAt: number, room: string, deltas: readonly WbDelta[], ask: readonly string[], now: number): WbSyncResult {
    for (const [k, x] of this.e) if (now - x.seen > WB_KEEP_MS && now > x.endAt + WB_KEEP_MS) this.e.delete(k);
    let x = this.e.get(key);
    if (!x) { x = { hp: maxHp, maxHp, endAt, dmg: new Map(), ended: null, owner: null, seen: now, healAt: -Infinity }; this.e.set(key, x); }
    x.seen = now;
    if (!x.ended) {
      for (const dl of deltas) {
        const h = Math.max(0, Math.floor(Number(dl.h) || 0));
        if (h && dl.e) { if (now - x.healAt >= WB_HEAL_GAP_MS) { x.healAt = now; x.hp = Math.min(x.maxHp, x.hp + h); } }
        else if (h) x.hp = Math.min(x.maxHp, x.hp + h);
        const d = Math.max(0, Math.floor(Number(dl.d) || 0));
        if (!d || typeof dl.u !== "string") continue;
        const cur = x.dmg.get(dl.u);
        if (cur) { cur.d += d; cur.n = String(dl.n ?? cur.n); } else x.dmg.set(dl.u, { n: String(dl.n ?? ""), d });
        x.hp = Math.max(0, x.hp - d);
      }
      if (x.hp <= 0) x.ended = "killed";
      else if (now >= x.endAt) x.ended = "fled";
    }
    let owner = false;
    if (x.ended && x.owner === null) { x.owner = room; owner = true; }
    const all = this.rank(x);
    const mine: Record<string, { rank: number; dmg: number }> = {};
    const by = new Map(all.map((r) => [r.userId, r]));
    for (const u of ask) { const r = by.get(u); if (r) mine[u] = { rank: r.rank, dmg: r.dmg }; }
    return { hp: x.hp, ended: x.ended, owner, top: all.slice(0, WB_TOP_N), mine, total: all.length, ...(x.ended ? { all } : {}) };
  }

  /** รอบล่าสุดที่จบแล้ว (ฆ่าได้/หนี) · key = "<mob>:<เวลาเกิด>" → at = เวลาเกิด · ใช้กู้ "บอสรอบนี้จบแล้ว" หลัง ChatHub รีสตาร์ต (เดิมจำในหน่วยความจำอย่างเดียว → deploy แล้วหน้าต่างบอสเกิดเด้งซ้ำ · 2026-10-30) */
  lastOver(): { at: number; outcome: "killed" | "fled" } | null {
    let best: { at: number; outcome: "killed" | "fled" } | null = null;
    for (const [k, x] of this.e) {
      if (!x.ended) continue;
      const at = Number(k.split(":").pop()) || 0;
      if (!best || at > best.at) best = { at, outcome: x.ended };
    }
    return best;
  }

  private rank(x: Entry): WbRankRow[] {
    return [...x.dmg.entries()].filter(([, r]) => r.d > 0).sort((a, b) => b[1].d - a[1].d).map(([userId, r], i) => ({ userId, name: r.n, dmg: r.d, rank: i + 1 }));
  }

  exportState(): unknown {
    return [...this.e].map(([k, x]) => [k, { ...x, dmg: [...x.dmg] }]);
  }
  importState(raw: unknown): void {
    if (!Array.isArray(raw)) return;
    for (const it of raw) {
      if (!Array.isArray(it) || typeof it[0] !== "string" || !it[1] || typeof it[1] !== "object") continue;
      const v = it[1] as Omit<Entry, "dmg"> & { dmg: [string, { n: string; d: number }][] };
      this.e.set(it[0], { hp: Number(v.hp) || 0, maxHp: Number(v.maxHp) || 0, endAt: Number(v.endAt) || 0, dmg: new Map(Array.isArray(v.dmg) ? v.dmg : []), ended: v.ended ?? null, owner: v.owner ?? null, seen: Number(v.seen) || 0, healAt: Number(v.healAt) || -Infinity });
    }
  }
}
