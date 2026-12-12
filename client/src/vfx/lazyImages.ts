// ภาพของโมดูลเอฟเฟกต์นักมวย (client/src/vfx/*Vfx.js · ดึงจาก base64 เป็นไฟล์ด้วย tools/extract_vfx_images.py)
// โมดูลเข้าคิว [Image, url] ไว้ใน globalThis.__lazyVfxImg ตอนโหลดโค้ด · ยังไม่เริ่มดาวน์โหลดจนกว่าจะเรียก startLazyVfxImages()
// เรียกเมื่อมีนักมวยในฉาก (ตัวเราหรือคนอื่น) หรือตอนสร้างเอฟเฟกต์ครั้งแรก · ผู้เล่นอาชีพอื่นที่ไม่เจอนักมวยไม่ต้องโหลด ~3.8 MB
type Lazy = { q: [HTMLImageElement, string][]; go: boolean };

export function startLazyVfxImages(): void {
  const g = globalThis as unknown as { __lazyVfxImg?: Lazy };
  const l = (g.__lazyVfxImg ??= { q: [], go: false });
  if (l.go) return;
  l.go = true;   // โมดูลที่โหลดทีหลังตั้ง src เองทันที
  for (const [img, url] of l.q) img.src = url;
  l.q.length = 0;
}
