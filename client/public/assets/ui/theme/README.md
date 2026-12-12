# ภาพของธีมหน้าต่างกลาง (assets/ui/theme)

ภาพ สี ขนาดกรอบของ UI Kit อยู่ที่นี่ + `client/src/ui/theme/uiTheme.ts` ที่เดียว (ตัวแปร CSS `--uw-*` สร้างจากไฟล์นั้น) ชิ้นส่วน (`uiKit.ts`) และสไตล์ (`uiKitStyles.ts`) ไม่ฝังพาธ/สี/ขนาดกรอบเอง
ไฟล์เสิร์ฟที่ `/assets/ui/theme/...` (พาธฐานคือ `UW_ASSET`) · ภาพทั้งหมดมาจากชุดส่งมอบของผู้ใช้ (`art/_incoming/ui/theme/`) ผู้ช่วยเขียนโค้ดไม่ได้วาด/เจนภาพเอง

## ไฟล์ที่ใช้อยู่

| ไฟล์ | ขนาด | ใช้ที่ไหน |
|---|---|---|
| `frame_red_M.png` | 117×118 | กรอบหน้าต่างจอปกติ/คอม (กรอบแดงลงรักลายกนกทอง) border-image: slice ทุกด้าน = C 48, border-image-width = 48px, border-width T24 R23 B25 L23, repeat `round`, pixelated · ค่าอยู่ `UW_FRAMES.M` |
| `frame_red_S.png` | 102×103 | กรอบสำหรับจอเตี้ย/แคบ (สูง ≤ 430px หรือกว้าง ≤ 420px) C 42, T21 R20 B22 L20 · ค่าอยู่ `UW_FRAMES.S` และเงื่อนไขใน `UW_FRAMES.S_WHEN` |
| `title_plaque_pixel_261x55.png` | 261×55 | ป้ายชื่อกลางบนหน้าต่าง (วางที่ top −14px) ตัวหนังสือทับด้วย Chonburi 22px |
| `icons/bag_128.png`, `bag_512.png` | 128 / 512 | ไอคอนประจำหน้าต่างกระเป๋า มุมซ้ายบน 62px (`icon: "bag"`) |
| `icons/emblem_128.png` | 128 | ไอคอนประจำหน้าสเตตัส (ห้าอัญมณี) (`icon: "emblem"`) หน้าต่างอื่นส่ง URL ภาพเองได้ |
| `frame_pixel.png` | 120×77 | กรอบทองเดิม (สำรอง ใช้เมื่อไม่มี frame_red) · `UW_FRAMES.FALLBACK` |
| `skin_red/*.png` | หลายขนาด | ชิ้นส่วนสกินแดงสำหรับหน้าต่างกระเป๋าฉบับ v3 (แท็บ tab_normal/tab_selected 232×40, plate 215×38, crest 150×75, gem 32×32, close 44×44, sb_track/sb_thumb แถบเลื่อน, title_banner 274×64) **ยังไม่ได้ใช้** เก็บไว้ให้งานย้ายหน้าต่างกระเป๋า |

ปุ่มปิด หัวข้อส่วน แถว ปุ่ม เหรียญ ฯลฯ วาดด้วย CSS (ไม่ใช้ภาพ) เปลี่ยนสีที่ `UW_TOKENS`

## ปรับแต่ง (uiTheme.ts)
- `UW_TOKENS` สีหลัก/ธาตุ/ฟอนต์ (Kanit เนื้อหา, Chonburi หัวหน้าต่าง)/ขนาด (ปุ่ม ≥ 44px, ตัวอักษร ≥ 12px)/ชั้น z-index
- `UW_FRAMES` ค่า C T R B L ของกรอบ · เปลี่ยนภาพกรอบ = วางไฟล์ทับ + แก้ค่าเหล่านี้ เนื้อหาในหน้าต่างเว้นระยะจากค่าเดียวกัน (`--uw-frame-*`)

## หน้าทดสอบ (dev เท่านั้น ไม่เข้า production)
`npm run dev:client` แล้วเปิด `/ui-kit-preview.html`

## หมายเหตุฟอนต์
Chonburi ยังโหลดจาก Google Fonts ใน `client/index.html` (เหมือนหน้าโหลดแมพ) ถ้าต้องการใช้ออฟไลน์ ควรดาวน์โหลดไฟล์ woff2 มาไว้ใน `client/public/fonts/` แล้วเพิ่ม `@font-face`
