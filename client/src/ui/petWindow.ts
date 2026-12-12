// หน้าสัตว์เลี้ยง (ดีไซน์ผู้ใช้ siam_pets.html 2026-10-19 · คลาส pt- ขอบเขตใน #pw-ov) — สัตว์หลายตัว · ความอิ่ม · ความสนิท · ให้อาหาร · ระดับของที่เก็บ · สถิติ
// ที่นี่แค่แสดงผลและส่งความตั้งใจ (pets_open/call/name/set/feed) · server ตัดสินทุกอย่างแล้วส่ง pets_state กลับ
// ปุ่มให้อาหาร = ปุ่มเดียว เลือกอาหารให้เอง (ของโปรดก่อน แล้วชนิดที่มีในกระเป๋า) · ไม่มีอาหาร = เปิดหน้าเลือกอาหาร (บอกว่าหาได้จากไหน)
import "./petWindow.css";
import { PETS, petSheetOf } from "../../../shared/petConfig";
import { petFoodIcon, PET_ERRORS, PET_FOODS, PET_HUNGER_MAX, PET_HUNGRY_BELOW, PET_NAME_MAX, PET_RARITIES, PET_SLOTS_MAX, petFoodById, type PetErrorCode } from "../../../shared/petSystemConfig";
import { applyFeed, maxUseful } from "../../../shared/petSystem";
import type { ClientMsg, PetRowView, ServerMsg } from "../../../shared/protocol";
import { blockingOverlayOpen } from "./escapeKey";

export const petsFlag = (search: string): boolean => { try { return new URLSearchParams(search).get("pets") !== "0"; } catch { return false; } };
export interface PetWindowDeps { send(m: ClientMsg): void; toast(text: string): void; openShop?(): void }
export interface PetWindowApi { handle(m: ServerMsg): void; open(): void; close(): void; toggle(): void; isOpen(): boolean }

// ภาพสัตว์: แผ่น 44×44 · 11 คอลัมน์ · 17 แถว (แถว 9 = ยืนหายใจทิศใต้ 9 เฟรม) — เหมือน client/src/pets/petLayer.ts · แผ่นแบบอื่นต่อตัว (ปลาตะเพียนทอง 88×88 9 คอลัมน์ ยืนทิศใต้แถว 1): petSheetOf
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const kindName = (kind: string) => PETS.find((p) => p.id === kind)?.name ?? kind;
const spriteOf = (kind: string) => PETS.find((p) => p.id === kind)?.sprite ?? "elephant";
const spr = (kind: string, zoom: number, animate: boolean) => {
  const sp = spriteOf(kind), sh = petSheetOf(sp), F = sh.frame, z = zoom * 44 / F;   // ภาพใหญ่เท่ากันทุกตัวในหน้าต่าง
  const st = `--pw-z:${z};--pw-f:calc(${F}px*var(--pw-z));--pw-row:${sh.idleSouthRow};width:var(--pw-f);height:var(--pw-f);background-image:url(sprites/pets/${sp}/sheet.png);background-size:calc(${F * sh.cols}px*var(--pw-z)) calc(${F * sh.rows}px*var(--pw-z));background-position:0 calc(var(--pw-f)*-${sh.idleSouthRow});${sh.scale !== 1 ? "image-rendering:auto;" : ""}`;
  return `<div class="pw-spr ${animate ? "pw-strip" : ""}" style="${st}"></div>`;
};
const num = (n: number) => n.toLocaleString("en-US");

export function createPetWindow(d: PetWindowDeps): PetWindowApi {
  const ov = document.createElement("div"); ov.id = "pw-ov"; ov.hidden = true; document.body.appendChild(ov);
  const toastEl = document.createElement("div"); toastEl.className = "pt-toast"; toastEl.setAttribute("role", "status"); ov.appendChild(toastEl);
  const S = {
    ready: null as boolean | null, pets: [] as PetRowView[], foods: new Map<string, number>(), slots: 4, maxSlots: PET_SLOTS_MAX,
    sel: null as number | null, food: null as string | null, qty: 1, say: null as string | null, hop: false, modal: "" as "" | "feed", edit: false, v: 2,
  };
  let toastTimer = 0, sayTimer = 0;
  const toast = (t: string) => { toastEl.textContent = t; toastEl.classList.add("pt-on"); clearTimeout(toastTimer); toastTimer = window.setTimeout(() => toastEl.classList.remove("pt-on"), 2400); };
  const cur = (): PetRowView | undefined => S.pets.find((p) => p.id === S.sel) ?? S.pets.find((p) => p.out) ?? S.pets[0];
  const count = (id: string) => S.foods.get(id) ?? 0;
  /** อาหารที่ปุ่มเดียวจะใช้: ของโปรดที่มีก่อน แล้วชนิดแรกที่มีในกระเป๋า · ไม่มี = null */
  /** นับถอยหลังอายุสัตว์ (บัตร 7 วัน · อัปเดตทุกวินาทีขณะหน้าต่างเปิด ดู cdTimer) · 0 = ไม่มีอายุ ไม่แสดง */
  const cdText = (at: number): string => {
    const left = at - Date.now();
    if (left <= 0) return "หมดอายุแล้ว";
    const s = Math.floor(left / 1000), d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60), r = s % 60, p2 = (n: number) => String(n).padStart(2, "0");
    return `${d > 0 ? `${d} วัน ` : ""}${p2(h)}:${p2(m)}:${p2(r)}`;
  };
  const expText = (at?: number): string => (at ? ` · ⏳ <span data-exp="${at}">${cdText(at)}</span>` : "");
  const autoFood = (p: PetRowView): string | null => (p.fav && count(p.fav) > 0 ? p.fav : PET_FOODS.find((f) => count(f.id) > 0)?.id ?? null);

  function sayOf(p: PetRowView): [string, boolean] {
    if (S.say) return [S.say, false];
    if (p.hunger < PET_HUNGRY_BELOW) return ["หิวจังเลย…", true];
    if (p.hunger < 50) return ["ท้องร้องแล้วนะ", false];
    if (!p.out) return ["อยากออกไปเที่ยวจัง!", false];
    return ["วันนี้เก็บให้เต็มที่เลย! ♥", false];
  }
  const working = (p: PetRowView) => p.out && p.auto && p.hunger >= PET_HUNGRY_BELOW;

  const slotsView = () => {
    const c = cur();
    const rows = S.pets.map((p) => `<button class="pt-sl ${p.id === c?.id ? "pt-on" : ""}" data-p="${p.id}"><div class="pt-av">${spr(p.kind, 1.25, false)}</div><div class="pt-si"><b>${esc(p.name || kindName(p.kind))}</b><small>${esc(kindName(p.kind))} · สนิท Lv.${p.level}${expText(p.expiresAt)}</small><span class="pt-chp ${p.out ? "" : "pt-gray"}">${p.out ? "ออกมาอยู่" : "อยู่ในกระเป๋า"}</span><div class="pt-mb"><i class="${p.hunger < PET_HUNGRY_BELOW ? "pt-low" : ""}" style="width:${p.hunger}%"></i></div></div></button>`).join("");
    const rest = Array.from({ length: Math.max(0, S.maxSlots - S.pets.length) }, (_, i) => {
      const n = S.pets.length + i + 1, open = n <= S.slots;
      return open ? `<button class="pt-sl" data-empty="1"><div class="pt-av">＋</div><div class="pt-si"><b>ช่องที่ ${n}</b><small>ว่าง</small></div></button>`
        : `<button class="pt-sl" data-shop="1"><div class="pt-av">🔒</div><div class="pt-si"><b>ช่องที่ ${n}</b><small>ปลดล็อกที่ร้านทอง</small></div></button>`;
    }).join("");
    return `<section class="pt-pn pt-p1"><div class="pt-ph">สัตว์เลี้ยงของฉัน<small>${S.pets.length} / ${S.maxSlots} ช่อง</small></div><div class="pt-pl">${rows}${rest}</div><button class="pt-buy" data-shop="1">🛒 ซื้อสัตว์เลี้ยงเพิ่มที่ร้านทอง</button></section>`;
  };
  const careView = (p: PetRowView) => {
    const [t, low] = sayOf(p), nm = p.name || kindName(p.kind);
    const name = S.edit ? `<input id="pw-nm" class="pt-ni" value="${esc(nm)}" maxlength="${PET_NAME_MAX}" aria-label="ชื่อสัตว์เลี้ยง">` : `<b>${esc(nm)}</b><span>${esc(kindName(p.kind))}</span>`;
    return `<section class="pt-pn pt-p2"><div class="pt-stg"><div class="pt-bub ${low ? "pt-low" : ""}">${esc(t)}</div><div class="pt-sh"></div><div class="pt-pet ${S.hop ? "pt-hop" : ""} ${p.hunger < PET_HUNGRY_BELOW ? "pt-sad" : ""} ${p.out ? "" : "pt-away"}">${spr(p.kind, 2.9, true)}</div></div>
      <div class="pt-inf"><div class="pt-nm">${name}<button class="pt-ed" id="pw-edit" aria-label="${S.edit ? "บันทึกชื่อ" : "แก้ชื่อ"}" title="${S.edit ? "บันทึกชื่อ" : "แก้ชื่อ"}">${S.edit ? "✓" : "✎"}</button></div>
      ${p.expiresAt ? `<div class="pt-bl"><span>⏳ เวลาที่เหลือ</span><span data-exp="${p.expiresAt}">${cdText(p.expiresAt)}</span></div>` : ""}
      <div class="pt-g2"><div><div class="pt-bl"><span>ความอิ่ม</span><span>${p.hunger} / ${PET_HUNGER_MAX}</span></div><div class="pt-br ${p.hunger < PET_HUNGRY_BELOW ? "pt-low" : ""}"><i style="width:${p.hunger}%"></i></div></div>
      <div><div class="pt-bl"><span>ความสนิท Lv.${p.level}</span><span>${num(p.exp)} / ${num(p.need)} EXP</span></div><div class="pt-br"><i class="pt-y" style="width:${Math.min(100, (p.exp / Math.max(1, p.need)) * 100)}%"></i></div></div></div>
      <div class="pt-bt"><button class="pt-fd" id="pw-feed">🍌 ให้อาหาร</button><button class="pt-bg" id="pw-tog">${p.out ? "เก็บเข้ากระเป๋า" : "เรียกออกมา"}</button></div>
      <button class="pt-lnk" id="pw-pick">เลือกอาหารเอง (มี ${PET_FOODS.reduce((a, f) => a + count(f.id), 0)} ชิ้น)</button></div></section>`;
  };
  const abilView = (p: PetRowView) => {
    const on = working(p);
    const chips = PET_RARITIES.map((r, i) => `<button style="--c:${r.color}" class="${(p.mask >> i) & 1 ? "pt-on" : ""}" data-r="${i}"><i></i>${r.name}</button>`).join("");
    return `<section class="pt-pn pt-p3"><div class="pt-ab"><h2>ความสามารถ</h2>
      <div class="pt-lr"><div><b>เก็บของให้อัตโนมัติ</b><span class="pt-chp ${on ? "" : p.out && p.auto ? "pt-red" : "pt-gray"}">${on ? "กำลังทำงาน" : !p.out ? "อยู่ในกระเป๋า" : !p.auto ? "ปิดอยู่" : "หยุดเก็บ · หิว"}</span></div><button class="pt-tg" id="pw-auto" role="switch" aria-checked="${p.auto}" aria-label="เก็บของอัตโนมัติ"></button></div>
      <div class="${p.auto ? "" : "pt-off"}"><h3>เก็บของระดับ</h3><div class="pt-lv">${chips}</div></div>
      <hr class="pt-hr"><h3>สถิติ</h3>
      <div class="pt-sts"><div><small>เก็บให้วันนี้</small><b>${num(p.today)} ชิ้น</b></div><div><small>เก็บให้ทั้งหมด</small><b>${num(p.total)} ชิ้น</b></div></div>
      <div class="pt-wn">ความอิ่มต่ำกว่า ${PET_HUNGRY_BELOW}% สัตว์เลี้ยงจะหยุดเก็บของ · ความอิ่มลดลงเฉพาะตอนออนไลน์และสัตว์ออกมาข้างนอก</div></div></section>`;
  };
  const emptyView = () => `<section class="pt-pn pt-one"><div class="pt-stg"><div class="pt-bub">ยังไม่มีสัตว์เลี้ยง</div><div class="pt-sp4">${PETS.filter((p) => p.product).map((p) => `<div>${spr(p.id, 1.4, false)}<small>${esc(p.name)}</small></div>`).join("")}</div></div>
    <div class="pt-inf"><div class="pt-nm"><b>ว่างเปล่า</b></div><p class="pt-p">สัตว์เลี้ยงช่วยเก็บของที่ดรอปให้อัตโนมัติ · ซื้อที่ร้านทอง แล้วมาเลี้ยงที่นี่</p><button class="pt-fd" data-shop="1">ไปร้านทอง · หมวดสัตว์เลี้ยง</button></div></section>`;
  const msgView = (t: string) => `<section class="pt-pn pt-one"><div class="pt-stg"><div class="pt-bub">${esc(t)}</div></div></section>`;

  function modalView(): string {
    const p = cur(); if (!p || S.modal !== "feed") return "";
    const fav = p.fav, f = petFoodById(S.food ?? "") ?? PET_FOODS[0];
    const have = count(f.id), maxU = Math.max(1, Math.min(Math.max(have, 1), maxUseful(p.hunger, f)));
    S.qty = Math.min(Math.max(1, S.qty), maxU);
    const prev = applyFeed({ kind: p.kind, hunger: p.hunger, level: p.level, exp: p.exp }, f, S.qty);
    const full = p.hunger >= PET_HUNGER_MAX, none = have < 1;
    const grid = PET_FOODS.map((x) => `<button class="pt-fi ${x.id === f.id ? "pt-on" : ""}" data-f="${x.id}" ${count(x.id) <= 0 ? "disabled" : ""}><span class="pt-e"><img src="${petFoodIcon(x.id)}" alt="" style="width:1.6em;height:1.6em;object-fit:contain;vertical-align:middle"></span><span><b>${esc(x.name)}${x.gold ? '<em>ร้านทอง</em>' : ""}</b><small>x${count(x.id)} · อิ่ม +${x.hunger}</small></span>${x.id === fav ? '<span class="pt-fav">♥ ชอบ</span>' : ""}</button>`).join("");
    return `<div class="pt-mdl" role="dialog" aria-label="ให้อาหาร"><div class="pt-mt">ให้อาหาร · ${esc(p.name || kindName(p.kind))}</div><div class="pt-mc">
      <div class="pt-bl"><span>ความอิ่ม</span><span>${p.hunger}${prev.gain ? ` → ${p.hunger + prev.gain}` : ""} / ${PET_HUNGER_MAX}</span></div><div class="pt-br"><i style="width:${p.hunger}%"></i>${prev.gain ? `<span class="pt-gain" style="left:${p.hunger}%;width:${prev.gain}%"></span>` : ""}</div>
      <div class="pt-fg">${grid}</div>
      ${prev.fav ? `<div class="pt-wn" style="color:#c03a60">♥ ${esc(f.name)}เป็นของโปรดของ${esc(kindName(p.kind))} · ได้ความสนิท x2</div>` : ""}
      <div class="pt-qrow"><button class="pt-q" id="pw-qm" aria-label="ลด">−</button><b>${S.qty}</b><button class="pt-q" id="pw-qp" aria-label="เพิ่ม">+</button><button class="pt-bg pt-sm" id="pw-qx">MAX</button><small>เหลือ ${Math.max(0, have - S.qty)}</small></div>
      <div class="pt-bt"><button class="pt-bg" id="pw-mc">ปิด</button><button class="pt-fd" id="pw-mo" ${full || none ? "disabled" : ""}>${full ? "อิ่มเต็มแล้ว" : none ? "ไม่มีอาหารชนิดนี้" : "ให้อาหาร"}</button></div>
      ${PET_FOODS.every((x) => count(x.id) <= 0) ? '<div class="pt-wn">ยังไม่มีอาหารในกระเป๋า · ซื้อได้ที่ร้านค้า/ร้านทอง</div>' : ""}</div></div>`;
  }

  function render() {
    const keep = Array.from(ov.querySelectorAll<HTMLElement>(".pt-pl, .pt-ab, .pt-p2"), (e) => e.scrollTop);
    let body: string, tabs = "";
    if (S.ready === null) body = msgView("กำลังโหลด…");
    else if (!S.ready) body = msgView("ระบบสัตว์เลี้ยงยังไม่เปิด");
    else if (!S.pets.length) body = emptyView();
    else {
      const p = cur()!;
      tabs = `<div class="pt-tw">${["สัตว์เลี้ยง", "ดูแล", "ความสามารถ"].map((n, i) => `<button data-v="${i + 1}" class="${S.v === i + 1 ? "pt-on" : ""}">${n}</button>`).join("")}</div>`;
      body = `${slotsView()}${careView(p)}${abilView(p)}`;
    }
    ov.innerHTML = `<div class="pt-modal" role="dialog" aria-label="สัตว์เลี้ยง"><div class="pt-in"><header class="pt-hd"><div class="pt-ttl">สัตว์เลี้ยง <small>· Pets</small></div><button class="pt-x" id="pw-close" aria-label="ปิด"></button></header>
      ${tabs}<div class="pt-bd pt-v${S.v} ${S.pets.length && S.ready ? "" : "pt-single"}">${body}</div><div class="pt-ovl" ${S.modal ? "" : "hidden"}>${modalView()}</div></div></div>`;
    ov.appendChild(toastEl);
    ov.querySelectorAll<HTMLElement>(".pt-pl, .pt-ab, .pt-p2").forEach((e, i) => { e.scrollTop = keep[i] ?? 0; });
    if (S.edit) { const inp = ov.querySelector<HTMLInputElement>("#pw-nm"); if (inp && document.activeElement !== inp) { inp.focus(); inp.select(); } }
  }

  window.setInterval(() => { if (ov.hidden) return; ov.querySelectorAll<HTMLElement>("[data-exp]").forEach((e) => { e.textContent = cdText(Number(e.dataset.exp)); }); }, 1000);   // นับถอยหลังอายุสัตว์ (เฉพาะตอนหน้าต่างเปิด)
  const act = (m: ClientMsg) => d.send(m);
  const saveName = (p: PetRowView) => {
    const v = (ov.querySelector<HTMLInputElement>("#pw-nm")?.value ?? "").trim();
    S.edit = false;
    if (v && v !== (p.name || kindName(p.kind))) act({ t: "pets_name", id: p.id, name: v });
    render();
  };
  ov.addEventListener("click", (e) => {
    const t = e.target as HTMLElement, p = cur();
    if (t === ov || t.closest("#pw-close")) { api.close(); return; }
    const tv = t.closest<HTMLElement>("[data-v]"); if (tv) { S.v = Number(tv.dataset.v); render(); return; }
    if (t.closest("[data-shop]")) { if (d.openShop) { api.close(); d.openShop(); } else toast("ซื้อสัตว์เลี้ยงได้ที่ร้านทอง › หมวดสัตว์เลี้ยง"); return; }
    if (t.closest("[data-empty]")) { toast("ซื้อสัตว์เลี้ยงตัวใหม่ที่ร้านทอง แล้วจะมาอยู่ช่องนี้"); return; }
    const pc = t.closest<HTMLElement>("[data-p]"); if (pc) { S.sel = Number(pc.dataset.p); S.say = null; S.edit = false; S.v = 2; render(); return; }
    if (!p) return;
    if (t.closest("#pw-edit")) { if (S.edit) saveName(p); else { S.edit = true; render(); } return; }
    if (t.closest("#pw-feed")) {
      if (p.hunger >= PET_HUNGER_MAX) { S.say = "อิ่มแล้วจ้า"; toast("สัตว์เลี้ยงอิ่มเต็มแล้ว"); render(); return; }
      const f = autoFood(p);
      if (!f) { S.food = p.fav || PET_FOODS[0].id; S.qty = 1; S.modal = "feed"; render(); return; }
      act({ t: "pets_feed", id: p.id, food: f, qty: 1 }); return;
    }
    if (t.closest("#pw-pick")) { S.food = autoFood(p) ?? p.fav ?? PET_FOODS[0].id; S.qty = 1; S.modal = "feed"; render(); return; }
    if (t.closest("#pw-tog")) { act({ t: "pets_call", id: p.id, out: !p.out }); return; }
    if (t.closest("#pw-auto")) { act({ t: "pets_set", id: p.id, auto: !p.auto }); return; }
    const r = t.closest<HTMLElement>("[data-r]"); if (r) { act({ t: "pets_set", id: p.id, mask: p.mask ^ (1 << Number(r.dataset.r)) }); return; }
    const fd = t.closest<HTMLElement>("[data-f]"); if (fd && !(fd as HTMLButtonElement).disabled) { S.food = fd.dataset.f!; S.qty = 1; render(); return; }
    if (t.closest("#pw-mc")) { S.modal = ""; render(); return; }
    if (t.closest("#pw-qm")) { S.qty = Math.max(1, S.qty - 1); render(); return; }
    if (t.closest("#pw-qp")) { const f = petFoodById(S.food ?? "") ?? PET_FOODS[0]; const mx = Math.max(1, Math.min(count(f.id), maxUseful(p.hunger, f))); if (S.qty >= mx) { toast(count(f.id) <= S.qty ? "อาหารไม่พอ" : "พอแล้ว อิ่มเต็มพอดี"); return; } S.qty++; render(); return; }
    if (t.closest("#pw-qx")) { const f = petFoodById(S.food ?? "") ?? PET_FOODS[0]; S.qty = Math.max(1, Math.min(count(f.id), maxUseful(p.hunger, f))); render(); return; }
    if (t.closest("#pw-mo")) { const f = petFoodById(S.food ?? ""); if (!f || count(f.id) < S.qty) return; act({ t: "pets_feed", id: p.id, food: f.id, qty: S.qty }); S.modal = ""; render(); }
  });
  ov.addEventListener("keydown", (e) => {
    e.stopPropagation();
    if (e.key === "Escape") { if (S.modal) { S.modal = ""; render(); } else if (S.edit) { S.edit = false; render(); } else api.close(); }
    if (e.key === "Enter" && S.edit) { const p = cur(); if (p) saveName(p); }
  });
  window.addEventListener("keydown", (e) => {
    if (/INPUT|SELECT|TEXTAREA/.test((document.activeElement as HTMLElement | null)?.tagName ?? "") || e.ctrlKey || e.altKey || e.metaKey) return;
    if (blockingOverlayOpen(ov)) return;   // มีร้าน/ตลาด ฯลฯ เปิดอยู่: ไม่เปิดสัตว์เลี้ยงไปซ่อนข้างหลัง (ตรวจบั๊ก 2026-11-15)
    if (e.key === "p" || e.key === "P" || e.key === "ย") api.toggle();   // แป้นไทยตำแหน่งเดียวกับ P = ย
  });

  const api: PetWindowApi = {
    handle(m) {
      if (m.t === "pets_state") {
        S.ready = m.ready; S.pets = m.pets; S.slots = m.slots || S.slots; S.maxSlots = m.maxSlots || S.maxSlots;
        S.foods = new Map(m.foods.map((f) => [f.id, f.count]));
        if (S.sel !== null && !S.pets.some((p) => p.id === S.sel)) S.sel = null;
        if (m.focus !== undefined && S.pets.some((p) => p.id === m.focus)) { S.sel = m.focus; S.v = 2; S.edit = false; S.modal = ""; ov.hidden = false; render(); return; }   // เพิ่งใช้บัตรสัตว์: เด้งเปิดหน้าตัวนี้
        if (!ov.hidden && !S.edit) render();
      } else if (m.t === "pets_error") {
        toast(PET_ERRORS[m.code as PetErrorCode] ?? "ทำรายการไม่สำเร็จ");
      } else if (m.t === "pets_note") {
        toast(m.text);
        if (/กินแล้ว|เลเวลอัป/.test(m.text)) { S.say = "อร่อยจัง! ♥"; S.hop = true; clearTimeout(sayTimer); sayTimer = window.setTimeout(() => { S.say = null; S.hop = false; if (!ov.hidden && !S.edit) render(); }, 1200); if (!ov.hidden && !S.edit) render(); }
      }
    },
    open() { ov.hidden = false; render(); d.send({ t: "pets_open" }); },
    close() { ov.hidden = true; S.modal = ""; S.edit = false; },
    toggle() { if (ov.hidden) api.open(); else api.close(); },
    isOpen: () => !ov.hidden,
  };
  return api;
}
