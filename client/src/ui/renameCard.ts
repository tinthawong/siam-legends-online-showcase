// หน้าต่างตั้งชื่อใหม่ตอนใช้บัตรเปลี่ยนชื่อ: client ตรวจรูปแบบ (NAME_RE) ก่อนส่ง · ชื่อซ้ำ/ผิดกติกา server ตัดสินและตอบ notice
import { NAME_RE } from "../../../shared/constants";

const CSS = `
#rn-ov { position: fixed; inset: 0; z-index: 2600; display: flex; align-items: center; justify-content: center; background: rgba(8,4,2,.62); font-family: 'Sarabun', sans-serif; }
#rn-ov[hidden] { display: none; }
#rn-ov .rn-box { width: min(420px, 92vw); background: #f7ecd2; color: #3b2314; border: 3px solid #d4a24a; box-shadow: 0 0 0 3px #8f1d1d, 0 12px 40px rgba(0,0,0,.5); padding: 18px 20px 16px; }
#rn-ov h3 { margin: 0 0 4px; font: 600 22px Pridi, serif; color: #7a1515; }
#rn-ov p { margin: 0 0 10px; font-size: 14px; color: #6b5a3c; }
#rn-ov input { width: 100%; box-sizing: border-box; height: 42px; padding: 0 12px; font: 600 18px 'Sarabun', sans-serif; border: 2px solid #b08a4a; border-radius: 8px; background: #fffaf0; color: #3b2314; }
#rn-ov .rn-err { min-height: 20px; margin: 6px 0 8px; font-size: 14px; color: #a82020; font-weight: 700; }
#rn-ov .rn-row { display: flex; gap: 10px; }
#rn-ov button { flex: 1; height: 42px; border-radius: 21px; font: 700 16px 'Sarabun', sans-serif; cursor: pointer; border: 2px solid #8f1d1d; background: #f7e3a8; color: #7a1515; }
#rn-ov button.ok { background: #a8201f; color: #fff0c8; border-color: #e8c36a; }
`;
let root: HTMLDivElement | null = null;

/** เปิดหน้าต่างตั้งชื่อใหม่ · onOk(ชื่อ) เรียกเมื่อผ่านการตรวจรูปแบบ */
export function askNewName(currentName: string, onOk: (name: string) => void): void {
  if (!root) {
    const st = document.createElement("style"); st.textContent = CSS; document.head.appendChild(st);
    root = document.createElement("div"); root.id = "rn-ov"; root.hidden = true;
    root.innerHTML = `<div class="rn-box"><h3>บัตรเปลี่ยนชื่อตัวละคร</h3><p>ใส่ชื่อใหม่ 2–16 ตัว (ไทย/อังกฤษ/ตัวเลข/_) ชื่อซ้ำกับผู้เล่นอื่นไม่ได้ · ใช้แล้วบัตรหมด</p><input id="rn-in" maxlength="16" autocomplete="off" spellcheck="false"><div class="rn-err" id="rn-err"></div><div class="rn-row"><button type="button" id="rn-cancel">ยกเลิก</button><button type="button" class="ok" id="rn-ok">ยืนยันเปลี่ยนชื่อ</button></div></div>`;
    document.body.appendChild(root);
  }
  const r = root, inp = r.querySelector<HTMLInputElement>("#rn-in")!, err = r.querySelector<HTMLElement>("#rn-err")!;
  inp.value = currentName; err.textContent = ""; r.hidden = false;
  setTimeout(() => { inp.focus(); inp.select(); }, 30);
  const close = () => { r.hidden = true; };
  const submit = () => {
    const v = inp.value.trim();
    if (!NAME_RE.test(v)) { err.textContent = "ชื่อต้องยาว 2–16 ตัว ใช้ได้เฉพาะตัวอักษร ตัวเลข และ _"; return; }
    if (v === currentName) { err.textContent = "เป็นชื่อเดิมอยู่แล้ว"; return; }
    close(); onOk(v);
  };
  r.querySelector<HTMLButtonElement>("#rn-ok")!.onclick = submit;
  r.querySelector<HTMLButtonElement>("#rn-cancel")!.onclick = close;
  inp.onkeydown = (e) => { if (e.key === "Enter") submit(); else if (e.key === "Escape") close(); };
}
