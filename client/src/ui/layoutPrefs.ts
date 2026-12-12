// ตั้งค่าตำแหน่ง HUD (จอคอม): มินิแมพ ซ้าย/ขวา · เมนูเหรียญ บน/ล่าง · เก็บใน localStorage ของเครื่อง
// ใช้เป็นคลาสบน <body> (mm-right, menu-bottom) · มือถือ (ซ้ายบนเป็นกรอบสถานะ+เมนู) ไม่ใช้ค่านี้ ซ่อนแถวตั้งค่าไว้
type Prefs = { map: "left" | "right"; menu: "top" | "bottom" };
const KEY = "hudLayout";
const DEFAULT: Prefs = { map: "right", menu: "top" };   // มินิแมพค่าเริ่มต้น = ขวา (ผู้ใช้สั่ง) · ผู้เล่นที่เคยบันทึกค่าไว้ (hudLayout) ไม่ถูกเปลี่ยน
const PHONE = "(max-width: 900px) and (pointer: coarse), (max-width: 560px)";

/** อ่านค่าที่เก็บไว้: ไม่มี/เสีย = ค่าเริ่มต้น · ที่เคยเลือกไว้ (left/right, top/bottom) คงเดิมทุกกรณี */
export const parseLayout = (raw: string | null): Prefs => {
  try {
    const p = JSON.parse(raw ?? "null");
    return { map: p?.map === "left" ? "left" : p?.map === "right" ? "right" : DEFAULT.map, menu: p?.menu === "bottom" ? "bottom" : p?.menu === "top" ? "top" : DEFAULT.menu };
  } catch { return { ...DEFAULT }; }
};
const load = (): Prefs => { try { return parseLayout(localStorage.getItem(KEY)); } catch { return { ...DEFAULT }; } };

export function bindLayoutPrefs() {
  const panel = document.getElementById("settings-panel");
  if (!panel || document.getElementById("set-layout")) return;
  let prefs = load();
  const phone = matchMedia(PHONE);
  const apply = () => {
    document.body.classList.toggle("hs-top", !phone.matches);
    document.body.classList.toggle("mm-right", !phone.matches && prefs.map === "right");
    document.body.classList.toggle("menu-bottom", !phone.matches && prefs.menu === "bottom");
    window.dispatchEvent(new Event("resize"));   // ให้ส่วนที่คำนวณตำแหน่งตามกรอบ HUD (แถบบทพูด/ลิ้นชักเควส) จัดใหม่
  };
  const seg = (label: string, key: keyof Prefs, opts: [string, string][]) => {
    const row = document.createElement("div"); row.className = "set-seg";
    const l = document.createElement("span"); l.textContent = label; row.appendChild(l);
    const group = document.createElement("div"); group.setAttribute("role", "radiogroup"); group.setAttribute("aria-label", label);
    const btns = opts.map(([val, text]) => {
      const b = document.createElement("button"); b.type = "button"; b.setAttribute("role", "radio"); b.textContent = text;
      b.onclick = () => { (prefs as Record<string, string>)[key] = val; try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch {} paint(); apply(); };
      group.appendChild(b); return { b, val };
    });
    const paint = () => btns.forEach(({ b, val }) => { const on = (prefs as Record<string, string>)[key] === val; b.setAttribute("aria-checked", String(on)); b.classList.toggle("on", on); });
    paint(); row.appendChild(group); return row;
  };
  const wrap = document.createElement("div"); wrap.id = "set-layout";
  const slot = document.getElementById("set-layout-slot");   // หน้าตั้งค่าแบบหมวด: วางในหมวด "การแสดงผล" (หัวหมวดมีอยู่แล้ว)
  const head = document.createElement("p"); head.className = "set-head"; head.textContent = "ตำแหน่งหน้าจอ";
  if (!slot) wrap.append(head);
  wrap.append(seg("แผนที่", "map", [["left", "ซ้าย"], ["right", "ขวา"]]), seg("เมนู", "menu", [["top", "บน"], ["bottom", "ล่าง"]]));
  const account = Array.from(panel.querySelectorAll(".set-head")).find((e) => e.textContent === "บัญชี");
  if (slot) slot.appendChild(wrap); else panel.insertBefore(wrap, account ?? null);
  const hideOnPhone = () => { wrap.hidden = phone.matches; apply(); };
  phone.addEventListener?.("change", hideOnPhone);
  hideOnPhone();
}
