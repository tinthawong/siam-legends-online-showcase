export interface Entry { gid: string; name: string; avg: number }
export interface BracketMatch { id: string; round: number; slot: number; a: string | null; b: string | null; winner: string | null; reason?: string }
export interface Bracket { week: number; seeds: Entry[]; size: number; matches: BracketMatch[]; champion: string | null; cut: Entry[] }

export const MAX_TEAMS = 8;
const SEED_ORDER: Record<number, number[]> = { 2: [0, 1], 4: [0, 3, 1, 2], 8: [0, 7, 3, 4, 1, 6, 2, 5] };

export function makeBracket(week: number, entries: readonly Entry[]): Bracket {
  const sorted = [...entries].sort((x, y) => y.avg - x.avg || x.name.localeCompare(y.name) || x.gid.localeCompare(y.gid));
  const seeds = sorted.slice(0, MAX_TEAMS), cut = sorted.slice(MAX_TEAMS);
  const b: Bracket = { week, seeds, size: 0, matches: [], champion: null, cut };
  if (seeds.length === 0) return b;
  if (seeds.length === 1) { b.size = 1; b.champion = seeds[0].gid; return b; }
  const size = seeds.length <= 2 ? 2 : seeds.length <= 4 ? 4 : 8;
  b.size = size;
  const order = SEED_ORDER[size].map((i) => seeds[i]?.gid ?? null);
  const rounds = Math.log2(size);
  for (let r = 1; r <= rounds; r++) {
    const n = size >> r;
    for (let s = 0; s < n; s++) b.matches.push({ id: `${week}-${r}-${s}`, round: r, slot: s, a: r === 1 ? order[2 * s] : null, b: r === 1 ? order[2 * s + 1] : null, winner: null });
  }
  settleByes(b);
  return b;
}

export function settleByes(b: Bracket): void {
  for (let guard = 0; guard < 16; guard++) {
    let changed = false;
    for (const m of b.matches) {
      if (!m.winner || m.round === Math.log2(b.size)) continue;
      const nx = b.matches.find((x) => x.round === m.round + 1 && x.slot === m.slot >> 1);
      if (!nx) continue;
      const k = m.slot % 2 === 0 ? "a" : "b";
      if (nx[k] !== m.winner) { nx[k] = m.winner; changed = true; }
    }
    for (const m of b.matches) {
      if (m.winner) continue;
      const feeding = m.round > 1 ? b.matches.filter((x) => x.round === m.round - 1 && (x.slot >> 1) === m.slot) : [];
      const settled = m.round === 1 || feeding.every((x) => !!x.winner || (!x.a && !x.b));
      if (!settled) continue;
      if (m.a && !m.b) { m.winner = m.a; m.reason = "bye"; changed = true; }
      else if (!m.a && m.b) { m.winner = m.b; m.reason = "bye"; changed = true; }
    }
    const last = b.matches.find((x) => x.round === Math.log2(b.size));
    if (last?.winner && b.champion !== last.winner) { b.champion = last.winner; changed = true; }
    if (!changed) break;
  }
}

export function recordResult(b: Bracket, id: string, winner: string, reason: string): boolean {
  const m = b.matches.find((x) => x.id === id);
  if (!m || m.winner || (winner !== m.a && winner !== m.b)) return false;
  m.winner = winner; m.reason = reason;
  settleByes(b);
  return true;
}

export const pendingMatches = (b: Bracket, round: number): BracketMatch[] =>
  b.matches.filter((m) => m.round === round && m.a && m.b && !m.winner);
