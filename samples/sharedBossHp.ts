export interface DamageDelta { u: string; n: string; d: number; h?: number; e?: 1 }
export interface RankRow { userId: string; name: string; dmg: number; rank: number }
export interface SyncResult {
  hp: number;
  ended: "killed" | "fled" | null;
  owner: boolean;
  top: RankRow[];
  mine: Record<string, { rank: number; dmg: number }>;
  total: number;
  all?: RankRow[];
}
interface Entry { hp: number; maxHp: number; endAt: number; dmg: Map<string, { n: string; d: number }>; ended: "killed" | "fled" | null; owner: string | null; seen: number; healAt: number }

export const TOP_N = 10;
export const KEEP_MS = 30 * 60_000;
export const HEAL_GAP_MS = 20_000;

export class SharedBossHp {
  private e = new Map<string, Entry>();

  sync(key: string, maxHp: number, endAt: number, room: string, deltas: readonly DamageDelta[], ask: readonly string[], now: number): SyncResult {
    for (const [k, x] of this.e) if (now - x.seen > KEEP_MS && now > x.endAt + KEEP_MS) this.e.delete(k);
    let x = this.e.get(key);
    if (!x) { x = { hp: maxHp, maxHp, endAt, dmg: new Map(), ended: null, owner: null, seen: now, healAt: -Infinity }; this.e.set(key, x); }
    x.seen = now;
    if (!x.ended) {
      for (const dl of deltas) {
        const h = Math.max(0, Math.floor(Number(dl.h) || 0));
        if (h && dl.e) { if (now - x.healAt >= HEAL_GAP_MS) { x.healAt = now; x.hp = Math.min(x.maxHp, x.hp + h); } }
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
    return { hp: x.hp, ended: x.ended, owner, top: all.slice(0, TOP_N), mine, total: all.length, ...(x.ended ? { all } : {}) };
  }

  private rank(x: Entry): RankRow[] {
    return [...x.dmg.entries()]
      .filter(([, r]) => r.d > 0)
      .sort((a, b) => b[1].d - a[1].d)
      .map(([userId, r], i) => ({ userId, name: r.n, dmg: r.d, rank: i + 1 }));
  }

  exportState(): unknown {
    return [...this.e].map(([k, x]) => [k, { ...x, dmg: [...x.dmg] }]);
  }

  importState(raw: unknown): void {
    if (!Array.isArray(raw)) return;
    for (const it of raw) {
      if (!Array.isArray(it) || typeof it[0] !== "string" || !it[1] || typeof it[1] !== "object") continue;
      const v = it[1] as Omit<Entry, "dmg"> & { dmg: [string, { n: string; d: number }][] };
      this.e.set(it[0], {
        hp: Number(v.hp) || 0, maxHp: Number(v.maxHp) || 0, endAt: Number(v.endAt) || 0,
        dmg: new Map(Array.isArray(v.dmg) ? v.dmg : []), ended: v.ended ?? null, owner: v.owner ?? null,
        seen: Number(v.seen) || 0, healAt: Number(v.healAt) || -Infinity,
      });
    }
  }
}
