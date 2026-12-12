// ชุดมือใหม่ T0 (สเปกผู้ใช้ 2026-10-18 · เตรียมเปิด CBT) — ข้อมูลล้วน ไม่ import อะไร (items.ts / equipment.ts เรียกไฟล์นี้)
//   กดรับจาก NPC สนับสนุนมือใหม่ ได้ตัวละครละ 1 ครั้ง (เดิมไอดีละครั้ง · เปลี่ยน 2026-10-19 · ดู MapRoom.starterKey) · บันทึกใน mall_log product = STARTER_PRODUCT (ไม่ต้องมี migration)
//   ได้: ไม้กระบอง+5 หมวก+5 เสื้อ+5 รองเท้า+5 ผ้าคลุม+5 (T0 · ใส่ได้ตั้งแต่ Lv.1 · ทุกอาชีพ) + ยาแดง 5 + ยาฟ้า 5 + เบี้ย 1,000 (เข้าตัวละครที่กดรับ)
//   อุปกรณ์ T0 = ผูกไอดี (bound): ไม่มีออฟ ไม่มีเซ็ต · ตีบวก/เลื่อนขั้น/หลอม/ขาย/ลงตลาด/เทรดไม่ได้ · ทิ้งได้ (ผู้ใช้สั่ง 2026-10-20) · ฝากคลังได้ (หมุนเวียนในไอดี)
//   ค่าพลังตามสมดุลเดิม = ค่าของชุด T1 เดิมที่ออกแบบไว้ที่ Lv.1 (equipment_stats.json ก่อนรวมเทียร์) · ยังไม่มีรูป (ผู้ใช้จะเจนให้) = กระเป๋าแสดงชื่อแทน
export const STARTER_ENABLED = true;
export const STARTER_NPC = "npc_newbie";
export const STARTER_PRODUCT = "starter_kit";
/** เควสมือใหม่ "ของฝากจากชาวบ้าน" (quests.json · ผู้ใช้สั่ง 2026-10-20): คุยกับชาวบ้าน = ส่งเควส · รับชุดผ่านการ์ดรางวัลเควส · ส่งแล้วรับเควสปูนา (STARTER_NEXT_QUEST) ต่อทันที */
export const STARTER_QUEST = "q100";
export const STARTER_NEXT_QUEST = "q101";
export const STARTER_ENHANCE = 5;
export const STARTER_MONEY = 1000;
export const STARTER_ITEMS: readonly { item: string; count: number }[] = [{ item: "potion_red_cb", count: 500 }, { item: "potion_sky_cb", count: 500 }];   // ผูกตัวละคร (ตรวจบั๊ก 2026-11-15: เดิมย้ายได้ = สร้างตัวใหม่ปั๊มยาผ่านคลังรวม/ตลาด) ·   // อย่างละ 500 ส่งทางจดหมาย (ผู้ใช้สั่ง 2026-11-01 · เดิมอย่างละ 5 เข้ากระเป๋า)

export interface StarterGear { id: string; name: string; slot: string; atk?: number; matk?: number; def?: number; mdef?: number; flee?: number }
export const STARTER_GEAR: readonly StarterGear[] = [
  { id: "t0_club", name: "ไม้กระบอง", slot: "weapon", atk: 3, matk: 3 },
  { id: "t0_hat", name: "หมวกมือใหม่", slot: "head_top", def: 2, mdef: 1 },
  { id: "t0_shirt", name: "เสื้อมือใหม่", slot: "armor", def: 4, mdef: 2 },
  { id: "t0_shoes", name: "รองเท้ามือใหม่", slot: "shoes", def: 2, flee: 1 },
  { id: "t0_scarf", name: "ผ้าคลุมมือใหม่", slot: "garment", def: 2, mdef: 3 },   // ผู้ใช้สั่ง 2026-10-20 · ค่า = ผ้าคลุม T1 ที่ Lv.1 (cloak_t1) · รูปผ้าขาวม้า t0-scarf
];
export const STARTER_GEAR_IDS: ReadonlySet<string> = new Set(STARTER_GEAR.map((g) => g.id));
/** แถวค่าอุปกรณ์ (รวมเข้า STAT_ROWS ใน equipment.ts) · tier "T0" = ไม่มีเซ็ต ไม่หลอม/เลื่อนขั้น (forgeTier = 0) */
export const STARTER_ROWS: Record<string, { slot: string; level: number; cls: string; tier: string; atk?: number; matk?: number; def?: number; mdef?: number; flee?: number }> =
  Object.fromEntries(STARTER_GEAR.map(({ id, name: _n, ...s }) => [id, { ...s, level: 1, cls: "all", tier: "T0" }]));

/** ข้อความแจ้งเมื่อทำสิ่งที่ของผูกไอดีทำไม่ได้ */
export const BOUND_TEXT = "อุปกรณ์มือใหม่ (T0) ผูกไอดี: ขาย/ตีบวก/เลื่อนขั้น/หลอมไม่ได้ · ทิ้งหรือฝากคลังได้";
