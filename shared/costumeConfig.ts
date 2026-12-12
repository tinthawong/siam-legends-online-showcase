// คอสตูมพิเศษ (ภาพล้วน ไม่มีผลต่อสถานะ/ดาเมจ) — ไฟล์เล็ก ไม่ import อะไร

export const DEMON_WING_OWNERS: readonly string[] = [];

export const hasDemonWings = (name: string | undefined | null): boolean =>
  !!name && DEMON_WING_OWNERS.some((n) => n.toLowerCase() === name.toLowerCase());

export const PURPLE_AURA_OWNERS: readonly string[] = [];
export const hasPurpleAura = (name: string | undefined | null): boolean =>
  !!name && PURPLE_AURA_OWNERS.some((n) => n.toLowerCase() === name.toLowerCase());
