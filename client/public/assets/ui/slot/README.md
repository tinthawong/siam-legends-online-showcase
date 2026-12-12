# ภาพของช่องไอเทม (assets/ui/slot)

ภาพ สี ขนาด สัญลักษณ์ธาตุของช่องไอเทมอยู่ที่นี่ + `client/src/ui/slotTheme.ts` ที่เดียว (ตรรกะอยู่ `itemSlot.ts`, สไตล์อยู่ `slotStyles.ts` ซึ่งอ้างตัวแปร `--slot-*` เท่านั้น)
ไฟล์เสิร์ฟที่ `/assets/ui/slot/...` (พาธฐานตั้งที่ `SLOT_ASSET_BASE`)

## ไฟล์ (มาจากชุดส่งมอบของผู้ใช้ `art/_incoming/ui/item_slot/`)

| ไฟล์ | ขนาด | ใช้ที่ไหน |
|---|---|---|
| `yantra_fire_128.png` / `_512.png` | 128×128 / 512×512 | ไอคอนยันต์เคลือบธาตุไฟ (128 = แสดงในช่อง, 512 = HiDPI/การ์ดไอเทม) |
| `yantra_water_*`, `yantra_wind_*`, `yantra_earth_*`, `yantra_light_*`, `yantra_dark_*` | เหมือนกัน | ธาตุน้ำ / ลม / ดิน / แสง / มืด |

พาธประกอบด้วยฟังก์ชัน `yantraIconUrl(ธาตุ, hidpi)` ใน slotTheme.ts · **ตอนนี้เกมยังไม่มีไอเทมยันต์** ไฟล์นี้เตรียมไว้ให้งานระบบธาตุ/ยันต์ใช้ (หน้า preview ใช้แสดงตัวอย่าง)

## ลูกแก้วธาตุ (มุมซ้ายบนของช่อง)

| ไฟล์ | ขนาด | ใช้ที่ไหน |
|---|---|---|
| `element_icons/sharp/<ธาตุ>_24.png` / `_48.png` / `_72.png` | 24 / 48 / 72 px | ลูกแก้วกรอบทองบนช่อง (กว้าง 38% ของช่อง ต่ำสุด 22 CSS px ยื่นออกมุม 7px) ผ่าน srcset 1x/2x/3x ย่อและเพิ่มความคมไว้แล้ว **ห้ามใช้ไฟล์ใหญ่ย่อในเบราว์เซอร์** |
| `element_icons/<ธาตุ>_128.png` / `_512.png` | 128 / 512 px | ภาพใหญ่ (การ์ดไอเทม หน้ารายละเอียด ป้ายธาตุเหนือมอน) ตอนนี้ยังไม่ได้ใช้ |

ธาตุ = fire, water, wind, earth, light, dark · ไฟล์ลูกแก้วหาย = แสดงสัญลักษณ์ SVG สำรองจาก `ELEMENT_STYLE.glyph` (สีธาตุบอกด้วยขอบ/เปลวเรือง + รูปทรงลูกแก้วและสัญลักษณ์ ไม่ใช้สีอย่างเดียว)

## สิ่งที่ปรับได้ใน slotTheme.ts

- `SLOT_THEME.sizes` ขนาดช่อง 48 / 60 / 72 (ตั้งต้น 60) · `radius` 9 · `minTouch` 44 · `iconInsetPct` 8 · สีพื้น/ขอบ/เงา · ความกว้างขอบธาตุ · ความแรงเปลวเรือง (%) · ขนาดเม็ดอัญมณี (36%, ต่ำสุด 20px, ยื่น 6px) · วงเลือก (ขาว 2px ห่าง 2px) · ฟอนต์จำนวน 12px · สีแถบเวลา/จุดกำลังใช้/ป้ายล็อก · จำนวนคอลัมน์ (6, แคบกว่า 480px = 5)
- `ELEMENT_STYLE` ชื่อ สี และสัญลักษณ์ SVG ของแต่ละธาตุ (เปลี่ยนสัญลักษณ์ได้ที่นี่ที่เดียว)
- ธาตุที่ไม่รู้จัก = ไม่มีธาตุ (ช่องพื้นฐาน)

## ใช้งาน

```ts
import { createItemSlot } from "./ui/itemSlot";
const { el, update } = createItemSlot({ name: "ยาแดง", iconUrl: "/sprites/items/potion-red-64.png", quantity: 5, selected: false });
// ข้อมูลที่รับ: name, iconUrl, quantity, element, active, remainingSeconds/totalSeconds, lockedLevel, selected, empty, pixel, size (small|medium|large|fill), onClick
```

- สวิตช์ย้อนกลับช่องเดิม: เติม `?slot=classic` ที่ URL (ใช้กับหน้ากระเป๋า อุปกรณ์ ร้านค้า)
- หน้า preview (dev เท่านั้น ไม่เข้า production): รัน `npm run dev:client` แล้วเปิด `/slot-preview.html`
