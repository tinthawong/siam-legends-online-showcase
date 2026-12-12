// จัดวางชื่อแมพ/เคล็ดลับบนหน้าโหลด (ใช้ร่วม main.ts กับหน้าทดสอบ dev) — วางตาม layout ของ info.json แล้วกันล้นจอ/ซ้อนทับ
export interface LoadPos { align?: "right" | "center" | "left"; x?: number; y?: number }
export interface LoadLayoutInfo { layout?: { wide?: LoadPos; portrait?: LoadPos }; titleSize?: { wide?: number; portrait?: number } }

const $ = (id: string) => document.getElementById(id)!;

/** วางชื่อแมพตาม layout.wide / layout.portrait (สัดส่วนของจอ, align ของมุมบล็อก) ขนาดตัวอักษรตาม titleSize (สัดส่วนความสูงจอ)
 *  แล้ววัดความกว้างจริงและย่อให้พอดี (แนวตั้ง ≤ 92% ของจอ · แนวนอน ≤ 48%) · แนวนอนที่ชื่ออยู่มุมขวา เคล็ดลับหยุดก่อนถึงชื่อ */
export function layoutLoadTitle(info: LoadLayoutInfo) {
  const portrait = window.matchMedia("(orientation: portrait)").matches;
  const pos: LoadPos = (portrait ? info.layout?.portrait : info.layout?.wide) ?? { align: "center", x: 0.5, y: 0.72 };
  const align = pos.align ?? "center";
  const box = $("warp-title"), w = $("warp"), tip = $("warp-tip");
  box.style.left = `${(pos.x ?? 0.5) * 100}%`;
  box.style.top = `${(pos.y ?? 0.72) * 100}%`;
  box.style.transform = `translateX(${align === "right" ? "-100%" : align === "center" ? "-50%" : "0"})`;
  box.style.textAlign = align;
  const size = (portrait ? info.titleSize?.portrait : info.titleSize?.wide) ?? (portrait ? 0.075 : 0.115);
  w.style.setProperty("--title-size", String(size));
  const maxW = innerWidth * (portrait ? 0.92 : 0.48);
  const bw = box.getBoundingClientRect().width;
  if (bw > maxW && bw > 0) w.style.setProperty("--title-size", String(size * (maxW / bw)));
  if (!portrait && align === "right") tip.style.right = `${Math.round(innerWidth * (1 - (pos.x ?? 0.94)) + Math.min(bw, maxW) + 20)}px`; else tip.style.right = "";
  tip.style.left = !portrait && align === "left" ? `${Math.round(innerWidth * (pos.x ?? 0.05) + Math.min(bw, maxW) + 20)}px` : "";   // ชื่อชิดซ้าย: เคล็ดลับเริ่มขวาของชื่อ (เดิมทับใต้ชื่อ · ผู้ใช้แจ้ง 2026-10-28 ลานบัวทิพย์)
}
