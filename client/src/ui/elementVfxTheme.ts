// ธีมการแสดงผลธาตุบนจอ (เลขดาเมจสีธาตุ + ลูกศรได้เปรียบ/เสียเปรียบ + ลูกแก้วธาตุข้างชื่อมอน) ตามดีไซน์ art/_incoming/ui/element_vfx/
// ค่า/สี/ขนาด/พาธภาพอยู่ที่ไฟล์นี้ที่เดียว · หน้าจอ "รับค่า" ธาตุ/ความได้เปรียบจาก server เท่านั้น ไม่คำนวณแพ้ชนะเอง (ไม่มีตารางธาตุในฝั่ง client)
import { SLOT_ELEMENTS, asElement, type SlotElement } from "./slotTheme";

export type VfxElement = SlotElement;
export const VFX_ELEMENTS = SLOT_ELEMENTS;
export const asVfxElement = asElement;

/** advantage ที่ server ส่งมา: 1 ได้เปรียบ · 0 เป็นกลาง · -1 เสียเปรียบ (ค่าอื่น/ไม่มี = เป็นกลาง) */
export const asAdvantage = (v: unknown): 1 | 0 | -1 => (v === 1 || v === -1 ? v : 0);

export const VFX = {
  // สีเลขตามธาตุที่ตี (ไร้ธาตุ = ขาว)
  numColor: { fire: "#ff7a66", water: "#6bbcff", wind: "#7be39a", earth: "#ffc86b", light: "#fff3b8", dark: "#cf9bff", none: "#ffffff" } as Record<VfxElement | "none", string>,
  // ขนาดเลข (px บนจอ): เป็นกลาง / ได้เปรียบ / เสียเปรียบ · คริติคอลบวกเพิ่ม
  size: { neutral: 24, up: 28, down: 20, critBonus: 10 },
  downAlpha: 0.9, arrowScale: 0.62, arrowUp: "▲", arrowDown: "▼",
  outlinePx: 2, shadowOffset: 1,
  // การลอย
  riseMs: 1000, risePx: 52, popPct: 0.12, popScale: 1.5, startFracFromTop: 0.38, jitterPx: 22,
  otherScale: 0.6, maxPerMonster: 12,
  // ป้ายธาตุข้างชื่อมอน: ลูกแก้ว 16px (ที่ฟอนต์อ้างอิง 14px; ดีไซน์เดิม 22px ผู้ใช้ขอให้เล็กลง) ปรับตามฟอนต์ป้ายชื่อในเกม
  gemPx: 16, gemRefFont: 14, gemGap: 4,
  // ลูกแก้ว: ชุดย่อคมไว้แล้ว <ธาตุ>_24 (1x) _48 (2x) _72 (3x) · ใช้โฟลเดอร์เดียวกับช่องไอเทม (assets/ui/slot/element_icons/sharp)
  gemBase: "assets/ui/slot/element_icons/sharp/", gemSizes: [24, 48, 72],
};

export const gemTextureKey = (el: VfxElement, size: number) => `elgem_${el}_${size}`;
export const gemTextureFiles = () => VFX_ELEMENTS.flatMap((el) => VFX.gemSizes.map((s) => ({ key: gemTextureKey(el, s), url: `${VFX.gemBase}${el}_${s}.png` })));
/** เลือกไฟล์ลูกแก้วที่เล็กที่สุดที่ไม่ต่ำกว่าพิกเซลจริงบนจอ (ไม่ย่อไฟล์ใหญ่ลงมา = ไม่เบลอ) */
export const pickGemSize = (screenPx: number) => VFX.gemSizes.find((s) => s >= screenPx - 0.5) ?? VFX.gemSizes[VFX.gemSizes.length - 1];

// =====================================================================================================================
// ช่วง S2: ออร่าเหนือหัวมอน · ป้ายชื่อคอมโบ · สถานะบนมอน (ui/elementFx.ts) ตามดีไซน์ element_vfx.html · ทุกเวลา/จำนวนมาจาก server (หน้าจอไม่คำนวณเอง)
// ขนาดทั้งหมดเป็นพิกเซลบนจอ (ไม่ย่อขยายตามซูมของกล้อง) · ภาพสไปรท์เอฟเฟกต์ที่ผู้ใช้เจนทีหลังให้ใส่ที่ FX.sprites (ว่าง = วาดด้วยโค้ด)
// =====================================================================================================================
export const FX = {
  // ออร่า: ลูกแก้ว 24px ในวงแหวนนับถอยหลังเส้นผ่านศูนย์กลาง 32px (วงแหวนวาดด้วยโค้ด สีตามธาตุ พื้นวงเข้มโปร่ง)
  aura: { ring: 32, gem: 24, gap: 3, maxShown: 3, lineW: 3, bg: 0x0a0406, bgAlpha: 0.72, outline: 0x12070a, rowAboveHead: 36, popMs: 220, pingScale: 1.25, pingMs: 300, moreFont: 12, moreColor: "#ffe9a8" },
  // ป้ายชื่อคอมโบ: ป้ายแดงลงรักขอบทอง 2px + ขอบดำ 2px · เด้งเข้า 0.2 วิ ค้าง ~1 วิ ลอยขึ้นจาง รวม 1.5 วิ
  banner: {
    gemSize: 24, nameFont: 17, lineFont: 13, padX: 12, padY: 4, gemGap: 7, aboveHead: 82, floatPx: 14,
    top: 0x9a2a33, bottom: 0x5a1218, gold: 0xf2c14e, edge: 0x12070a, nameColor: "#ffe9a8",
    inMs: 200, holdMs: 800, outMs: 400, popFrom: 0.6, popTo: 1.12,
  },
  // เลขลูกที่จุดคอมโบ (34px) + ตัวคูณเล็กใต้เลข + ป้าย "+55% เวท" · ดาเมจต่อเนื่อง (ไหม้) 16px
  number: { combo: 34, tick: 16, mulFont: 12, tagColor: "#9fe8ff" },
  // สถานะบนมอน: ทินต์ตัว + ป้ายเวลาใต้ชื่อ
  status: {
    frozenTint: 0x7fd0ff, burnTint: 0xffb070,
    chipFont: 12, chipH: 20, chipPadX: 7, chipGap: 3, chipOutline: 0x12070a, belowName: 12,
    chipColor: { frozen: 0x3a86c8, burn: 0xc8581e, lava: 0x9a2a33 },
  },
  depth: 95000,
  /** ภาพเอฟเฟกต์ที่ผู้ใช้เจนทีหลัง (ว่าง = วาดด้วยโค้ด): ใส่คีย์ texture ที่โหลดไว้แล้ว เช่น { ice: "fx_ice", flame: "fx_flame" } */
  sprites: {} as Partial<Record<"ice" | "flame" | "smoke" | "spark" | "ring", string>>,
};

/** ชื่อคอมโบ + บรรทัดผลสั้น ๆ (ตัวเลข ×mul / ระยะเวลา มาจาก server หรือค่าคงที่ใน shared/elementConfig) */
export const COMBO_TH: Record<string, string> = {
  vaporize: "ไอระเหย", freeze: "แช่แข็ง", wildfire: "ไฟลามทุ่ง", lava: "ศิลาหลอมเหลว", crystallize: "ผลึกศิลา", eclipse: "สุริยุปราคา",
};
export const comboName = (kind: unknown) => COMBO_TH[String(kind)] ?? null;
