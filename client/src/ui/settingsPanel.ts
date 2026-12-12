// หน้าตั้งค่า (#settings-panel): หมวดพับได้ + สวิตช์จอย/ปุ่มโจมตี/ลดการเคลื่อนไหว/ซูม/ประกายทอง/รีเซ็ต
// โครง HTML อยู่ใน index.html (id เดิมของบอท/โทนสี/ออกจากระบบยังเหมือนเดิม main.ts ผูกอยู่) · ค่าเก็บที่ devicePrefs.ts
import { setTitleShineOff, titleShineOff } from "./titlePlate";
import { rbAuraOff, setRbAuraOff } from "../rebirth/mapAura";   // ออร่าจุติ
import {
  OP_MAX, OP_MIN, UI_MAX, UI_MIN, applyUiScale, loadUiScale, saveUiScale, applyCard, applyCtl, applyReduceMotion, detectDevice, getReduceMotion, loadCard, loadCtl, loadOpenSections,
  reduceMotionFollowsSystem, resetAllPrefs, saveCard, saveCtl, saveOpenSections, setReduceMotion,
} from "./devicePrefs";
import { bossFxLow, setBossFxLow } from "../bossFx/quality";
import { gameCursorPref, setGameCursorPref } from "./gameCursors";
import { autoLeanOn, fps30On, gfxLowOn, hideOtherNamesOn, hideOtherTitlesOn, hideOthersFxOn, hideOthersOn, liteOn, setAutoLean, setFps30, setGfxLow, setHideOtherNames, setHideOtherTitles, setHideOthers, setHideOthersFx, setLitePref } from "./liteMode";
import { fpsCapOn, setFpsCapOn } from "./fpsCap";
import { applyNameScale, loadNameScale, saveNameScale } from "./worldLabels";
import { mapFx, mapFxPref, setMapFx, type MapFx } from "./mapFxPref";

export interface SettingsDeps {
  /** เปิดป๊อปอัปตั้งค่าแชทเดิม (anchor = กรอบปุ่มที่กด) */
  openChatSettings: (anchor: DOMRect) => void;
  /** ซูมแมพ: ขั้นเข้า/ออก, กลับอัตโนมัติ, ข้อความค่าปัจจุบัน (ไม่ส่ง = ซ่อนแถว) */
  zoom?: { step: (dir: 1 | -1) => void; reset: () => void; label: () => string };
}

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

let cur: SettingsDeps | null = null;
let bound = false;

/** เรียกซ้ำได้ (เข้าแมพ/ต่อใหม่ สร้างฉากกับแชทใหม่): ผูกปุ่มครั้งเดียว แต่ใช้ deps ล่าสุดเสมอ */
export function bindSettingsPanel(deps: SettingsDeps) {
  cur = deps;
  if (bound) { $("set-zoom-row").hidden = !deps.zoom; return; }
  bound = true;
  const panel = $("settings-panel");
  const secs = Array.from(panel.querySelectorAll<HTMLDetailsElement>("details.st-sec"));

  // หมวดที่เปิดอยู่ (จำข้ามรอบ) — ค่าเริ่มต้น: การเล่นเกม
  const open = new Set(loadOpenSections(["play"]));
  let ready = false;   // ตั้งค่าเริ่มต้นแล้ว "toggle" ยิงตามมา ไม่นับเป็นผู้เล่นกดเอง (ไม่งั้นรีเซ็ตแล้วเขียนค่ากลับทันที)
  setTimeout(() => { ready = true; }, 100);
  for (const d of secs) {
    d.open = open.has(d.dataset.sec!);
    d.addEventListener("toggle", () => {
      if (!ready) return;
      if (d.open) open.add(d.dataset.sec!); else open.delete(d.dataset.sec!);
      saveOpenSections([...open]);
    });
  }

  // การควบคุม: ค่าแยกตามอุปกรณ์ (คีย์ ctl.mobile / ctl.desktop)
  const dev = detectDevice();
  const joy = $<HTMLInputElement>("set-joy"), atk = $<HTMLInputElement>("set-atk"), op = $<HTMLInputElement>("set-ctl-op");
  $("set-dev").textContent = dev === "mobile" ? "มือถือ" : "คอม";
  op.min = String(OP_MIN); op.max = String(OP_MAX);
  const c0 = loadCtl(dev);
  joy.checked = c0.joy; atk.checked = c0.atk; op.value = String(c0.op); $("set-ctl-op-v").textContent = `${c0.op}%`;
  const saveFromUi = () => {
    const c = { joy: joy.checked, atk: atk.checked, op: Number(op.value) };
    saveCtl(c, dev); applyCtl(c); $("set-ctl-op-v").textContent = `${c.op}%`;
  };
  // ปิดจอยแล้วซ่อนแถว "แสดงวงจอยสติ๊ก" (ผู้เล่นปิดแถววงแล้วคิดว่าปิดจอย แต่จอยล่องหนยังใช้ได้ · ผู้ใช้แจ้ง 2026-11-09)
  const ringRow = () => { const r = document.getElementById("set-joyring-row"); if (r && dev === "mobile") r.style.display = joy.checked ? "" : "none"; };
  joy.onchange = () => { saveFromUi(); ringRow(); }; atk.onchange = saveFromUi; op.oninput = saveFromUi;
  ringRow();
  // ขนาด UI (ปุ่ม/แถบสถานะ/เมนู/แชท/หน้าต่าง) แยกตามอุปกรณ์
  const ui = $<HTMLInputElement>("set-ui-scale");
  ui.min = String(UI_MIN); ui.max = String(UI_MAX);
  const u0 = loadUiScale(dev); ui.value = String(u0); $("set-ui-scale-v").textContent = `${u0}%`;
  ui.oninput = () => { const v = Number(ui.value); saveUiScale(v, dev); applyUiScale(v); $("set-ui-scale-v").textContent = `${v}%`; window.dispatchEvent(new Event("resize")); };   // resize = ให้ปุ่มสกิล/เลย์เอาต์ที่คำนวณจากตำแหน่งจริงจัดใหม่
  $("set-ui-scale-reset").onclick = () => { ui.value = "100"; ui.oninput?.(new Event("input")); };

  // ขนาดชื่อมอน / ชื่อตัวเอง (เหนือหัว)
  applyNameScale();
  for (const k of ["mob", "self", "other"] as const) {
    const r = $<HTMLInputElement>(`set-nm-${k}`);
    r.value = String(loadNameScale(k)); $(`set-nm-${k}-v`).textContent = `${r.value}%`;
    r.oninput = () => { const v = Number(r.value); saveNameScale(k, v); applyNameScale(); $(`set-nm-${k}-v`).textContent = `${v}%`; };
  }

  // การ์ดข้อมูลตัวละคร: แสดง/ซ่อน (แยกตามอุปกรณ์)
  const card = $<HTMLInputElement>("set-card");
  card.checked = loadCard(dev);
  card.onchange = () => { saveCard(card.checked, dev); applyCard(card.checked); };

  // ลดการเคลื่อนไหว (ผูกจอสั่น + animation HUD; ไม่เคยตั้งเอง = ตามระบบ prefers-reduced-motion)
  const rm = $<HTMLInputElement>("set-reduce");
  const paintRm = () => { rm.checked = getReduceMotion(); $("set-reduce-note").textContent = reduceMotionFollowsSystem() ? "(ตามเครื่อง)" : ""; };
  rm.onchange = () => { setReduceMotion(rm.checked); applyReduceMotion(); paintRm(); };
  matchMedia("(prefers-reduced-motion: reduce)").addEventListener?.("change", () => { if (reduceMotionFollowsSystem()) { applyReduceMotion(); paintRm(); } });
  paintRm();

  // โหมดประหยัดเครื่อง: เปิด/ปิดเอง (ชนะอัตโนมัติเสมอ) · 30 FPS มีผลหลังรีเฟรช · จำนวนผู้เล่นที่วาดมีผลทันที
  const lite = $<HTMLInputElement>("set-lite");
  lite.checked = liteOn();
  lite.onchange = () => { setLitePref(lite.checked); $("set-lite-note").textContent = lite.checked ? "(เปิดแล้ว · รีเฟรชเกมเพื่อจำกัด 30 FPS เต็มรูปแบบ)" : "(ปิดแล้ว · รีเฟรชเกมเพื่อคืน 60 FPS)"; };
  window.addEventListener("lite-change", () => { lite.checked = liteOn(); });

  // จำกัด FPS จอรีเฟรชสูง (ui/fpsCap.ts) · มีผลหลังรีเฟรช
  const cap = $<HTMLInputElement>("set-fpscap");
  cap.checked = fpsCapOn();
  cap.onchange = () => { setFpsCapOn(cap.checked); $("set-fpscap-note").textContent = "(รีเฟรชเกมเพื่อให้มีผล)"; };

  // ซ่อนผู้เล่นอื่น (ตัว/ชื่อ/สกิล/เอฟเฟกต์ของคนอื่น) มีผลทันที
  const hideO = $<HTMLInputElement>("set-hide-others");
  hideO.checked = hideOthersOn();
  hideO.onchange = () => setHideOthers(hideO.checked);
  window.addEventListener("hide-others-change", () => { hideO.checked = hideOthersOn(); });
  // รายละเอียดภาพต่ำ / FPS สูงสุด 30 / ซ่อนเอฟเฟกต์สกิลคนอื่น (หน้าต่างเตือน FPS ตั้งค่าเหล่านี้ให้ได้ · ui/lowFpsHint.ts) · มีผลทันที
  const gfxSw: [string, () => boolean, (on: boolean) => void][] = [["set-gfx-low", gfxLowOn, setGfxLow], ["set-fps30", fps30On, setFps30], ["set-hide-others-fx", hideOthersFxOn, setHideOthersFx], ["set-hide-other-names", hideOtherNamesOn, setHideOtherNames], ["set-hide-other-titles", hideOtherTitlesOn, setHideOtherTitles]];
  const paintGfx = () => { for (const [id, get] of gfxSw) { const e = document.getElementById(id) as HTMLInputElement | null; if (e) e.checked = get(); } };
  for (const [id, , set] of gfxSw) { const e = document.getElementById(id) as HTMLInputElement | null; if (e) e.onchange = () => set(e.checked); }
  paintGfx(); window.addEventListener("gfx-pref-change", paintGfx);
  {   // เอฟเฟกต์แมพ ปิด/ต่ำ/สูง (ui/mapFxPref.ts · ambient/) · ปุ่มแบบเดียวกับตำแหน่งหน้าจอ (layoutPrefs.ts) · มีผลทันที
    const slot = document.getElementById("set-mapfx-slot");
    if (slot && !document.getElementById("set-mapfx")) {
      const label = "เอฟเฟกต์แมพ";
      const row = document.createElement("div"); row.className = "set-seg"; row.id = "set-mapfx";
      const l = document.createElement("span"); l.textContent = label;
      const auto = document.createElement("small"); auto.textContent = " (อัตโนมัติ)";
      l.appendChild(auto); row.appendChild(l);
      const group = document.createElement("div"); group.setAttribute("role", "radiogroup"); group.setAttribute("aria-label", label);
      const opts: [MapFx, string][] = [["off", "ปิด"], ["low", "ต่ำ"], ["high", "สูง"]];
      const btns = opts.map(([val, text]) => {
        const b = document.createElement("button"); b.type = "button"; b.setAttribute("role", "radio"); b.textContent = text;
        b.onclick = () => { setMapFx(val); paint(); };
        group.appendChild(b); return { b, val };
      });
      const paint = () => { const v = mapFx(); btns.forEach(({ b, val }) => { const on = v === val; b.setAttribute("aria-checked", String(on)); b.classList.toggle("on", on); }); auto.hidden = mapFxPref() !== null; };
      row.appendChild(group); slot.appendChild(row); paint();
      for (const ev of ["map-fx-change", "gfx-pref-change", "lite-change"]) window.addEventListener(ev, paint);
    }
  }
  { const ts = document.getElementById("set-title-shine-off") as HTMLInputElement | null; if (ts) { ts.checked = titleShineOff(); ts.onchange = () => setTitleShineOff(ts.checked); } }
  for (const self of [true, false]) { const el = document.getElementById(self ? "set-rb-aura-self-off" : "set-rb-aura-others-off") as HTMLInputElement | null; if (el) { el.checked = rbAuraOff(self); el.onchange = () => setRbAuraOff(self, el.checked); } }   // ออร่าดอกบัวจุติ (rebirth/mapAura.ts)   // แสงวิ่งบนป้ายฉายาดันเจี้ยน (ui/titlePlate.ts)
  {   // เคอร์เซอร์เกม (ui/gameCursors.ts) · จอสัมผัสซ่อนแถวนี้ (ไม่มีเคอร์เซอร์)
    const gc = document.getElementById("set-gcur") as HTMLInputElement | null, row = document.getElementById("set-gcur-row");
    let touchOnly = false; try { touchOnly = matchMedia("(pointer: coarse)").matches && !matchMedia("(any-pointer: fine)").matches; } catch { /* ข้าม */ }
    if (row && touchOnly) row.hidden = true;
    if (gc) { gc.checked = gameCursorPref(); gc.onchange = () => setGameCursorPref(gc.checked); }
  }
  const lean = document.getElementById("set-auto-lean") as HTMLInputElement | null;   // ลานบอส: ซ่อนตัวคนไกลเมื่อกระตุก (GameScene.applyLean)
  if (lean) { lean.checked = autoLeanOn(); lean.onchange = () => setAutoLean(lean.checked); }

  // ซ่อนชื่อมอน (ผู้ใช้ขอ 2026-10-28): ซ่อนเฉพาะป้ายชื่อ · ผีที่หมอผีเรียกยังแสดง · จำในเครื่อง
  const mobN = $<HTMLInputElement>("set-hide-mobnames");
  let mobHide = false; try { mobHide = localStorage.getItem("mob.names") === "off"; } catch { /* ignore */ }
  mobN.checked = mobHide; document.body.classList.toggle("no-mob-names", mobHide);
  mobN.onchange = () => { document.body.classList.toggle("no-mob-names", mobN.checked); try { localStorage.setItem("mob.names", mobN.checked ? "off" : "on"); } catch { /* ignore */ } };

  // คุณภาพเอฟเฟกต์สกิลบอส: ต่ำ = อนุภาคลดครึ่ง (มีผลกับท่าถัดไปทันที)
  const bfx = $<HTMLInputElement>("set-bossfx-low");
  bfx.checked = bossFxLow();
  bfx.onchange = () => setBossFxLow(bfx.checked);

  // พักจอ (client/src/ui/screenRest.ts): ปิดหน้าตั้งค่าแล้วเข้าโหมดพักจอ
  $("set-rest").onclick = () => { panel.querySelector<HTMLButtonElement>(".panel-close")?.click(); document.dispatchEvent(new Event("start-screen-rest")); };

  // ประกายทอง (หน้าล็อกอินใช้คีย์เดียวกัน)
  const fx = $<HTMLInputElement>("set-fx");
  let fxOn = true; try { fxOn = localStorage.getItem("fx") !== "off"; } catch { /* ignore */ }
  fx.checked = fxOn;
  fx.onchange = () => { document.body.classList.toggle("no-fx", !fx.checked); try { localStorage.setItem("fx", fx.checked ? "on" : "off"); } catch { /* ignore */ } };

  // ซูมแมพ
  const paintZ = () => { const z = cur?.zoom; if (z) $("set-zoom-v").textContent = z.label(); };
  $("set-zoom-in").onclick = () => { cur?.zoom?.step(1); paintZ(); };
  $("set-zoom-out").onclick = () => { cur?.zoom?.step(-1); paintZ(); };
  $("set-zoom-auto").onclick = () => { cur?.zoom?.reset(); paintZ(); };
  new MutationObserver(() => { if (!panel.hidden) paintZ(); }).observe(panel, { attributes: true, attributeFilter: ["hidden"] });
  $("set-zoom-row").hidden = !deps.zoom;
  paintZ();

  // ตั้งค่าแชท (ป๊อปอัปเดิม)
  $("set-chat-open").onclick = (e) => { e.stopPropagation(); cur?.openChatSettings((e.currentTarget as HTMLElement).getBoundingClientRect()); };

  // รีเซ็ต: แตะสองครั้ง (ครั้งแรกขอยืนยัน 4 วินาที) แล้วโหลดหน้าใหม่ให้ทุกระบบอ่านค่าตั้งต้น
  const reset = $<HTMLButtonElement>("set-reset"), label = reset.textContent!;
  let armed = 0;
  reset.onclick = () => {
    if (!armed) {
      reset.textContent = "แตะอีกครั้งเพื่อยืนยันรีเซ็ต"; reset.classList.add("armed");
      armed = window.setTimeout(() => { armed = 0; reset.textContent = label; reset.classList.remove("armed"); }, 4000);
      return;
    }
    clearTimeout(armed); resetAllPrefs(); location.reload();
  };
}
