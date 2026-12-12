// ทีมงาน (GM): ป้าย "GM" กรอบแดงหน้าชื่อบนหัวตัวละคร · ชื่อตัวละครซ้ำกันไม่ได้ (ไม่สนตัวพิมพ์) จึงใช้ชื่อระบุตัวได้ · เปลี่ยนชื่อ GM ต้องแก้ที่นี่ด้วย
export const GM_NAMES: readonly string[] = [];
const GM_SET = new Set(GM_NAMES.map((n) => n.toLowerCase()));
export const isGmName = (name: string | null | undefined): boolean => !!name && GM_SET.has(name.trim().toLowerCase());
