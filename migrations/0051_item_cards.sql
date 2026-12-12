-- การ์ดมอนที่ใส่ช่องบนอุปกรณ์ (ผู้ใช้สั่ง 2026-11-01 · shared/cardConfig.ts · server/src/gearStore.ts cardsStatement) · JSON array ของรหัสการ์ด/null ตามช่อง
ALTER TABLE item_instances ADD COLUMN cards TEXT;
