// UI ดวล PVP (?pvp=1): ปุ่ม "ดวล" → กรอกชื่อผู้เล่นที่อยู่ใกล้ · คำเชิญเด้งเป็นแถบรับ/ปฏิเสธ · แถบเลือดดวลสองฝั่ง + ปุ่มโจมตี (กดค้างตีต่อเนื่อง) + ยอมแพ้ · ตารางอันดับดวล
// ที่นี่แค่แสดงผลและส่งความตั้งใจ (duel_*) · ระยะตี/คูลดาวน์/ดาเมจ server ตัดสินทั้งหมด · เลือดดวลแยกจากเลือดจริง (ไม่เสียอะไรเมื่อแพ้)
import { DUEL_ERRORS, type DuelEndReason } from "../../../shared/pvpConfig";
import type { ClientMsg, ServerMsg } from "../../../shared/protocol";

export const pvpFlag = (search: string): boolean => { try { return new URLSearchParams(search).get("pvp") === "1"; } catch { return false; } };
export interface DuelUiDeps { send(m: ClientMsg): void; toast(text: string): void }

const END_TEXT: Record<DuelEndReason, string> = { ko: "จบดวล", timeout: "หมดเวลา ตัดสินด้วยเลือดที่เหลือ", forfeit: "ยอมแพ้", declined: "อีกฝ่ายปฏิเสธ", expired: "คำท้าหมดเวลา", left: "อีกฝ่ายออกจากแมพ", far: "อยู่ไกลกันเกินไป", dead: "มีผู้สลบ" };
const BTN = "padding:4px 10px;border:1px solid #c9a24a;background:#2a1f12;color:#f3dca0;border-radius:4px;cursor:pointer;font-size:12px";
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, text?: string, css = "") => { const e = document.createElement(tag); if (text !== undefined) e.textContent = text; if (css) e.style.cssText = css; return e; };
const bar = (label: string, hp: number, max: number, color: string) => {
  const w = el("div", "", "margin:2px 0");
  w.append(el("div", `${label}  ${Math.max(0, hp).toLocaleString("en-US")} / ${max.toLocaleString("en-US")}`, "font-size:12px"));
  const o = el("div", "", "height:12px;background:#241010;border:1px solid #e6b54a;border-radius:6px;overflow:hidden");
  o.append(el("div", "", `height:100%;width:${Math.max(0, Math.min(100, max > 0 ? (hp / max) * 100 : 0))}%;background:${color}`)); w.append(o); return w;
};

export function createDuelUi(d: DuelUiDeps) {
  const btn = el("button", "ดวล", `position:fixed;left:8px;top:208px;z-index:60;${BTN}`);
  const rankBtn = el("button", "อันดับดวล", `position:fixed;left:8px;top:236px;z-index:60;${BTN}`);
  const invite = el("div", "", "position:fixed;left:50%;top:80px;transform:translateX(-50%);z-index:80;background:#1d150c;border:2px solid #c9a24a;border-radius:8px;padding:10px;color:#f3dca0;font-size:13px;display:none");
  const hud = el("div", "", "position:fixed;left:50%;top:16px;transform:translateX(-50%);z-index:75;width:min(360px,94vw);background:#1d150cee;border:2px solid #c9a24a;border-radius:8px;padding:8px;color:#f3dca0;font-size:13px;display:none");
  const rank = el("div", "", "position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:75;width:min(340px,94vw);max-height:70vh;overflow:auto;background:#1d150c;border:2px solid #c9a24a;border-radius:8px;padding:10px;color:#f3dca0;font-size:13px;display:none");
  document.body.append(btn, rankBtn, invite, hud, rank);
  let inviteTimer = 0, atkTimer = 0, tick = 0, startsAt = 0, endsAt = 0;
  let st: { opponent: string; myHp: number; myMax: number; oppHp: number; oppMax: number; phase: string } | null = null;

  const stopAtk = () => { clearInterval(atkTimer); atkTimer = 0; };
  function renderHud() {
    hud.textContent = "";
    if (!st) { hud.style.display = "none"; return; }
    hud.style.display = "block";
    const left = st.phase === "countdown" ? Math.max(0, Math.ceil((startsAt - Date.now()) / 1000)) : Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));
    hud.append(el("b", `ดวลกับ ${st.opponent} · ${st.phase === "countdown" ? `เริ่มใน ${left} วิ` : `เหลือ ${left} วิ`}`));
    hud.append(bar("เรา", st.myHp, st.myMax, "#cf2a1e"), bar(st.opponent, st.oppHp, st.oppMax, "#2a6fe0"));
    const row = el("div", "", "display:flex;gap:6px;margin-top:6px");
    const atk = el("button", "โจมตี (กดค้างได้)", BTN + ";flex:1;font-size:15px;padding:8px;background:#6b4a14");
    const go = () => d.send({ t: "duel_attack" });
    atk.onpointerdown = (e) => { e.preventDefault(); go(); stopAtk(); atkTimer = window.setInterval(go, 350); };
    for (const ev of ["pointerup", "pointerleave", "pointercancel"]) atk.addEventListener(ev, stopAtk);
    const ff = el("button", "ยอมแพ้", BTN); ff.onclick = () => { if (window.confirm("ยอมแพ้ดวลนี้? (ไม่เสียอะไร คะแนนอันดับลดตามผล)")) d.send({ t: "duel_forfeit" }); };
    row.append(atk, ff); hud.append(row);
  }
  const hideInvite = () => { invite.style.display = "none"; clearTimeout(inviteTimer); };
  btn.onclick = () => { const n = window.prompt("ชื่อผู้เล่นที่จะท้าดวล (ต้องอยู่ใกล้กัน)"); if (n && n.trim()) d.send({ t: "duel_request", name: n.trim() }); };
  rankBtn.onclick = () => { rank.style.display = rank.style.display === "none" ? "block" : "none"; if (rank.style.display === "block") d.send({ t: "duel_rank" }); };
  document.addEventListener("open-duel", () => btn.click());

  return {
    handle(m: ServerMsg) {
      if (m.t === "duel_invite") {
        invite.textContent = ""; invite.style.display = "block";
        invite.append(el("div", `${m.from} ท้าดวล (ไม่เสียเลือด/EXP/ของ)`, "margin-bottom:6px"));
        const ok = el("button", "รับ", BTN), no = el("button", "ปฏิเสธ", BTN + ";margin-left:6px");
        ok.onclick = () => { hideInvite(); d.send({ t: "duel_respond", accept: true }); }; no.onclick = () => { hideInvite(); d.send({ t: "duel_respond", accept: false }); };
        invite.append(ok, no); clearTimeout(inviteTimer); inviteTimer = window.setTimeout(hideInvite, m.ttlMs);
      } else if (m.t === "duel_state") {
        hideInvite(); st = { opponent: m.opponent, myHp: m.myHp, myMax: m.myMax, oppHp: m.oppHp, oppMax: m.oppMax, phase: m.phase };
        startsAt = Date.now() + m.startsInMs; endsAt = Date.now() + m.endsInMs;
        clearInterval(tick); tick = window.setInterval(() => { if (st?.phase === "countdown" && Date.now() >= startsAt) st.phase = "fight"; renderHud(); }, 500);
        renderHud();
      } else if (m.t === "duel_hit") {
        d.toast(`${m.byMe ? "เราตี" : "โดนตี"} ${m.miss ? "พลาด" : `${m.crit ? "คริ! " : ""}${m.dmg}`}`);
        if (st) { st = { ...st, myHp: m.myHp, oppHp: m.oppHp }; renderHud(); }
      } else if (m.t === "duel_end") {
        stopAtk(); clearInterval(tick); st = null; hideInvite(); renderHud();
        d.toast(`${m.result === "win" ? "ชนะ! " : m.result === "lose" ? "แพ้ " : "เสมอ "}${END_TEXT[m.reason] ?? ""}`);
      } else if (m.t === "duel_error") d.toast(DUEL_ERRORS[m.code] ?? "ทำไม่ได้");
      else if (m.t === "duel_rank_list") {
        rank.textContent = ""; rank.append(el("b", "อันดับดวล (Elo)", "display:block;margin-bottom:6px"));
        if (m.me) rank.append(el("div", `ของคุณ ${m.me.rating} (ชนะ ${m.me.wins} · แพ้ ${m.me.losses})`, "color:#ffe08a;margin-bottom:4px"));
        if (!m.rows.length) rank.append(el("div", "ยังไม่มีผลดวล", "opacity:.7"));
        for (const r of m.rows) rank.append(el("div", `#${r.rank} ${r.name} — ${r.rating} (${r.wins}/${r.losses})`, "padding:2px 0;border-top:1px solid #3a2c18"));
        const x = el("button", "ปิด", BTN + ";margin-top:6px"); x.onclick = () => { rank.style.display = "none"; }; rank.append(x);
      }
    },
    destroy() { stopAtk(); clearInterval(tick); btn.remove(); rankBtn.remove(); invite.remove(); hud.remove(); rank.remove(); },
  };
}
export type DuelUi = ReturnType<typeof createDuelUi>;
