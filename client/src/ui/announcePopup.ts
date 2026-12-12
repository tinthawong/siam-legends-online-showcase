// หน้าต่างประกาศ (ดีไซน์ผู้ใช้ · ไฟล์ client/public/announce/) เด้งตอนเข้าเกม — แสดงหน้าเดิมเป๊ะใน iframe โปร่งใสทับเกม
// ขึ้นทีละหน้าตามลำดับ PAGES: ประกาศปิดปรับปรุง (maintenance.html) ก่อน แล้วจึงกิจกรรมแจกทอง (announce.html)
// เนื้อหาแก้ที่ maintenance.json / announce.json (enabled / version / ...) ไม่ต้องแก้โค้ด · "ไม่แสดงอีกวันนี้" จำตาม version + วันในเครื่องผู้เล่น
// หน้าในกรอบแจ้งปิด (หรือไม่ต้องแสดง) ด้วย postMessage {ann:"close"} → เอา iframe ออกแล้วเปิดหน้าถัดไป
const PAGES = ["/announce/maintenance.html?embed=1", "/announce/announce.html?embed=1"];

/** onDone = ทุกหน้าปิดแล้ว (คิวหน้าต่างตอนเข้าเกมใน main.ts รอสิ่งนี้ก่อนเปิดประกาศข่าวสาร) */
export function showAnnouncement(i = 0, onDone?: () => void): void {
  if (i >= PAGES.length || document.getElementById("announce-frame")) { onDone?.(); return; }
  const f = document.createElement("iframe");
  f.id = "announce-frame";
  f.src = PAGES[i];
  f.title = "ประกาศ";
  f.setAttribute("allowtransparency", "true");
  Object.assign(f.style, { position: "fixed", inset: "0", width: "100%", height: "100%", border: "0", zIndex: "1900", background: "transparent", colorScheme: "normal" });
  const onMsg = (e: MessageEvent) => {
    if (e.source !== f.contentWindow || e.origin !== location.origin || (e.data as { ann?: string } | null)?.ann !== "close") return;
    window.removeEventListener("message", onMsg);
    f.remove();
    showAnnouncement(i + 1, onDone);
  };
  window.addEventListener("message", onMsg);
  document.body.appendChild(f);
}
