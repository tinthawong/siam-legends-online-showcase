export interface PStmt { bind(...v: unknown[]): PStmt; first<T = unknown>(): Promise<T | null>; all<T = unknown>(): Promise<{ results: T[] }> }
export interface PDb { prepare(sql: string): PStmt; batch(stmts: PStmt[]): Promise<{ meta?: { changes?: number } }[]> }

export interface PremiumState { ready: boolean; gold: number; pet: string | null; petUntil: number }

export async function getPremium(db: PDb, userId: string): Promise<PremiumState> {
  try {
    const r = await db.prepare("SELECT gold, pet, pet_until FROM characters WHERE user_id = ?").bind(userId).first<{ gold: number; pet: string | null; pet_until: number }>();
    if (!r) return { ready: false, gold: 0, pet: null, petUntil: 0 };
    return { ready: true, gold: r.gold | 0, pet: r.pet ?? null, petUntil: Number(r.pet_until) || 0 };
  } catch { return { ready: false, gold: 0, pet: null, petUntil: 0 }; }
}
