// ผูกบัญชีผู้เยี่ยมชม (Guest) กับอีเมล+รหัสผ่าน เพื่อเข้าเล่นต่อจากเครื่องอื่นได้ (เช่น ย้ายจากคอมไปมือถือ)
// Supabase: anonymous user → updateUser({ email, password }) แปลงเป็นบัญชีถาวร (ต้องยืนยันอีเมลตามที่ตั้งในโปรเจกต์) · ตัวละครเดิมอยู่กับ user id เดิม จึงไม่หาย
const CSS = `
#link-ov { position: fixed; inset: 0; z-index: 70; display: grid; place-items: center; background: rgba(0,0,0,.6); padding: 12px; }
#link-ov[hidden] { display: none; }
#link-ov .lk { width: min(400px, 100%); box-sizing: border-box; padding: 16px; border-radius: 6px; border: 2px solid var(--gold, #e9b949); outline: 1px solid var(--gold-deep, #9a6a1c); outline-offset: -6px; background: radial-gradient(ellipse at 50% 0%, rgba(233,185,73,.12), transparent 55%), linear-gradient(180deg, var(--lacquer-2, #2a140e), var(--lacquer, #1a0d0a)); color: var(--ink, #fbf1dc); font-family: var(--font, sans-serif); font-size: 14px; line-height: 1.5; }
#link-ov h3 { margin: 0 0 6px; text-align: center; font-family: var(--font-title, inherit); color: var(--gold-lite, #ffe39a); font-size: 18px; }
#link-ov p { margin: 0 0 10px; opacity: .9; }
#link-ov label { display: block; margin: 8px 0 2px; font-size: 13px; }
#link-ov input { width: 100%; box-sizing: border-box; min-height: 44px; padding: 0 10px; border-radius: 8px; border: 1px solid var(--gold-deep, #9a6a1c); background: rgba(0,0,0,.45); color: var(--ink, #fbf1dc); font: inherit; -webkit-user-select: text; user-select: text; }
#link-ov .msg { min-height: 1.4em; margin-top: 8px; font-size: 13px; }
#link-ov .msg.err { color: #ff9a8a; } #link-ov .msg.ok { color: #9dffb4; }
#link-ov .row { display: flex; gap: 8px; margin-top: 10px; }
#link-ov button { flex: 1; min-height: 44px; border-radius: 8px; border: 1px solid var(--gold-deep, #9a6a1c); background: rgba(60,30,8,.85); color: var(--ink, #fbf1dc); font: inherit; cursor: pointer; }
#link-ov button.go { background: linear-gradient(var(--gold-lite, #ffe39a), var(--gold, #e9b949) 55%, var(--gold-deep, #9a6a1c)); color: #2b1d00; font-weight: 700; }
#link-ov button:disabled { opacity: .55; cursor: default; }
`;
export const linkErrorTh = (m: string): string => /already|registered|exists/i.test(m) ? "อีเมลนี้ถูกใช้แล้ว (ลองอีเมลอื่น หรือเข้าสู่ระบบด้วยอีเมลนี้)"
  : /password/i.test(m) && /(short|least|characters|weak)/i.test(m) ? "รหัสผ่านสั้นเกินไป (อย่างน้อย 6 ตัวอักษร)"
  : /invalid.*email|email.*invalid|valid email/i.test(m) ? "รูปแบบอีเมลไม่ถูกต้อง"
  : /rate|too many|seconds/i.test(m) ? "ลองบ่อยเกินไป รอสักครู่แล้วลองใหม่"
  : `ผูกบัญชีไม่สำเร็จ: ${m}`;

export function mountLinkAccount(deps: { link: (email: string, password: string) => Promise<{ error?: { message: string } | null }> }) {
  const st = document.createElement("style"); st.textContent = CSS; document.head.appendChild(st);
  const ov = document.createElement("div"); ov.id = "link-ov"; ov.hidden = true; document.body.appendChild(ov);
  ov.innerHTML = `<div class="lk" role="dialog" aria-label="ผูกบัญชี"><h3>ผูกบัญชีด้วยอีเมล</h3>
    <p>ผูกแล้วเข้าสู่ระบบด้วยอีเมล+รหัสผ่านเดิมจากเครื่องอื่น (เช่น มือถือ) ได้ ตัวละครเดิมไม่หาย</p>
    <label for="lk-email">อีเมล</label><input id="lk-email" type="email" autocomplete="email" inputmode="email" />
    <label for="lk-pw">รหัสผ่าน (อย่างน้อย 6 ตัวอักษร)</label><input id="lk-pw" type="password" autocomplete="new-password" />
    <div class="msg" id="lk-msg" role="status"></div>
    <div class="row"><button type="button" id="lk-close">ปิด</button><button type="button" class="go" id="lk-go">ผูกบัญชี</button></div></div>`;
  const q = <T extends HTMLElement>(id: string) => ov.querySelector<T>(`#${id}`)!;
  const msg = q("lk-msg"), go = q<HTMLButtonElement>("lk-go"), em = q<HTMLInputElement>("lk-email"), pw = q<HTMLInputElement>("lk-pw");
  const say = (t: string, kind: "err" | "ok" | "" = "") => { msg.textContent = t; msg.className = `msg ${kind}`; };
  q("lk-close").onclick = () => { ov.hidden = true; };
  ov.addEventListener("pointerdown", (e) => { if (e.target === ov) ov.hidden = true; });
  ov.addEventListener("keydown", (e) => { e.stopPropagation(); if (e.key === "Escape") ov.hidden = true; if (e.key === "Enter") go.click(); });   // ไม่ให้คีย์ลัดเกม (C/I/G...) ทำงานตอนพิมพ์
  go.onclick = async () => {
    const email = em.value.trim(), password = pw.value;
    if (!/^\S+@\S+\.\S+$/.test(email)) { say("รูปแบบอีเมลไม่ถูกต้อง", "err"); return; }
    if (password.length < 6) { say("รหัสผ่านสั้นเกินไป (อย่างน้อย 6 ตัวอักษร)", "err"); return; }
    go.disabled = true; say("กำลังผูกบัญชี…");
    try {
      const r = await deps.link(email, password);
      if (r.error) say(linkErrorTh(r.error.message), "err");
      else { say("สำเร็จ! ถ้าระบบส่งอีเมลยืนยัน ให้กดลิงก์ในอีเมลก่อน แล้วจึงเข้าสู่ระบบจากเครื่องอื่นได้", "ok"); pw.value = ""; }
    } catch (e) { say(linkErrorTh(String((e as Error)?.message ?? e)), "err"); }
    finally { go.disabled = false; }
  };
  return { open() { say(""); ov.hidden = false; setTimeout(() => em.focus(), 50); } };
}
