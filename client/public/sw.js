// service worker ขั้นต่ำ (ผู้ใช้สั่ง 2026-10-21: ให้ Android ติดตั้งเกมลงหน้าจอโฮมได้) · ลงทะเบียนที่ client/src/ui/pwaInstall.ts
// ไม่แคชไฟล์เกม (กันไฟล์เก่าค้างหลัง deploy) · ดักเฉพาะการเปิดหน้า: เน็ตหลุด = หน้าแจ้งให้ลองใหม่ · ซ็อกเก็ต/ภาพ/API ไม่ผ่านตัวนี้
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (e) => {
  if (e.request.mode !== "navigate") return;
  e.respondWith(fetch(e.request).catch(() => new Response(
    '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Siam Legends Online</title><body style="margin:0;display:grid;place-items:center;min-height:100vh;background:#1a0d0a;color:#f3d38a;font-family:sans-serif;text-align:center"><div><h2>ไม่ได้เชื่อมต่ออินเทอร์เน็ต</h2><p>ตรวจสอบเน็ตแล้วกดลองใหม่</p><button onclick="location.reload()" style="padding:10px 22px;font-size:16px;border-radius:20px;border:0;background:#f2c24a;color:#5a2a00;font-weight:800">ลองใหม่</button></div>',
    { headers: { "Content-Type": "text/html; charset=utf-8" } })));
});
