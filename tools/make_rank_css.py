import re
import sys

src, out = sys.argv[1], sys.argv[2]
lines = open(src, encoding='utf8').read().split('\n')
# สไตล์ของดีไซน์: บรรทัด 6–225 (ตัดสไตล์พื้นฐาน/หน้าเดโมออก)
css = '\n'.join(lines[5:225])
css = re.sub(r'/\*.*?\*/', '', css, flags=re.S)
SC = '#rk-ov'


def split_top(s, ch=','):
    parts, depth, cur = [], 0, ''
    for c in s:
        if c in '([':
            depth += 1
        elif c in ')]':
            depth -= 1
        if c == ch and depth == 0:
            parts.append(cur)
            cur = ''
        else:
            cur += c
    parts.append(cur)
    return parts


def scope_sel(sel):
    outp = []
    for p in split_top(sel):
        p = p.strip()
        if not p:
            continue
        if p.startswith('body') or '.demo' in p or p.startswith(':root') and False:
            continue
        if p.startswith(':root'):
            outp.append(SC)
            continue
        outp.append(f'{SC} {p}')
    return ','.join(outp)


def parse(text):
    res, i, n = [], 0, len(text)
    while i < n:
        j = text.find('{', i)
        if j < 0:
            break
        sel = text[i:j].strip()
        depth, k = 1, j + 1
        while k < n and depth:
            if text[k] == '{':
                depth += 1
            elif text[k] == '}':
                depth -= 1
            k += 1
        body = text[j + 1:k - 1]
        i = k
        if sel.startswith('@media'):
            inner = parse(body)
            if inner.strip():
                res.append(f'{sel}{{{inner}}}')
        elif sel.startswith('@keyframes'):
            name = sel.split()[1]
            res.append(f'@keyframes rk-{name}{{{body}}}')
        else:
            s2 = scope_sel(sel)
            if s2:
                res.append(f'{s2}{{{body}}}')
    return '\n'.join(res)


res = parse(css)
# ชื่อ keyframes ที่ถูกเรียกใช้
res = re.sub(r'animation:(spin|bob|pulse|fly) ', lambda m: 'animation:rk-' + m.group(1) + ' ', res)
# ฟอนต์ให้ใช้ตัวแปรของเกม
res = res.replace('Pridi,serif', '@@T@@').replace('Sarabun,sans-serif', '@@U@@')
res = re.sub(r'\bSarabun\b', '@@U@@', res).replace('@@T@@', 'var(--font-title,Pridi,serif)').replace('@@U@@', 'var(--font-ui,Sarabun,sans-serif)')
res = res.replace('var(--font-ui,var(--font-ui,Sarabun,sans-serif),sans-serif)', 'var(--font-ui,Sarabun,sans-serif)')
head = '''/* หน้าอันดับ (ดีไซน์ผู้ใช้) — สร้างจากดีไซน์ด้วย tools/make_rank_css.py · ทุกกฎอยู่ใต้ #rk-ov
 * ตัวแปรสีอยู่ที่ #rk-ov · overlay เต็มจอ + หน้าต่างกลางจอ (เลื่อนที่ตัวครอบเมื่อสูงเกินจอ)
 */
#rk-ov{--ink:#4a2f1a;--cream:#f7edd3;--gold:#d9b45a;--red:#a02024;--red2:#6a1014;--deep:#561210;--mute:#7a5a3a;
  position:fixed;inset:0;z-index:66;overflow:auto;display:flex;background:rgba(8,4,2,.72);color:var(--ink);font:15px/1.4 var(--font-ui,Sarabun,sans-serif);
  padding:max(10px,env(safe-area-inset-top,0px)) max(10px,env(safe-area-inset-right,0px)) max(10px,env(safe-area-inset-bottom,0px)) max(10px,env(safe-area-inset-left,0px))}
#rk-ov[hidden]{display:none}
'''

EXTRA = '''
/* เกมเพิ่ม: ตราที่ไม่มีภาพ (วงกลมสี+ตัวอักษร) · หน้ากำลังโหลดคำตอบใหม่ */
#rk-ov .rk-gem{display:flex;align-items:center;justify-content:center;border-radius:50%;background:linear-gradient(var(--c1),var(--c2));color:#fff;font-weight:800;font-size:22px;box-shadow:inset 0 0 0 2px #fff6}
#rk-ov .big .rk-gem{font-size:44px}#rk-ov .pq .sc .rk-gem{font-size:64px;width:120px;height:120px}
#rk-ov .body{transition:opacity .15s}#rk-ov .body.rk-busy{opacity:.72}
/* คอม: หน้าต่างเล็กลง (ผู้ใช้ขอซ้ำ) — กว้างไม่เกิน 860px สูงพอดีจอ · ปุ่ม/แท็บ/ตัวหนังสือเล็กลง */
@media (min-width:901px){
#rk-ov .win{max-width:860px}
#rk-ov .rk{grid-template-columns:290px minmax(0,1fr);height:min(430px,calc(100dvh - 170px));min-height:320px;gap:10px}
#rk-ov .hd{min-height:42px;padding:0 12px}#rk-ov .hd h1{font-size:20px}#rk-ov .hd h1 small{font-size:14px}#rk-ov .hd .key{font-size:12px;padding:1px 9px}#rk-ov .hd .x{width:34px;height:34px}
#rk-ov .tab{height:32px;padding:0 12px;font-size:13px;gap:5px}#rk-ov .tabs{gap:10px}#rk-ov .ti{width:22px;height:22px}
#rk-ov .fc,#rk-ov .seg button,#rk-ov .sch{height:26px;font-size:12px}#rk-ov .fc{padding:2px 9px}#rk-ov .sch{width:150px;min-width:110px;padding-left:30px;background-size:16px}#rk-ov .flt{gap:6px}
#rk-ov .body{padding:7px 9px 9px;gap:7px}
#rk-ov .card{padding:8px 10px;gap:6px}
#rk-ov .rw{min-height:44px;padding:3px 8px;grid-template-columns:40px 38px minmax(0,1fr) auto 44px;gap:8px}#rk-ov .av{--Sn:38}#rk-ov .rno{font-size:16px}#rk-ov .val b{font-size:14px}#rk-ov .val small{font-size:11px}#rk-ov .inf b{font-size:13.5px}#rk-ov .inf small{font-size:11px}
#rk-ov .lh h2{font-size:16px}#rk-ov .lh small{font-size:11.5px}
#rk-ov .mer{font-size:28px}#rk-ov .mer2 b{font-size:14px}#rk-ov .mer2 span{font-size:12px}#rk-ov .ib2 .btn{height:34px;font-size:13px}
#rk-ov .pn b{font-size:12.5px}#rk-ov .pv{font-size:12px}#rk-ov .big{--zz:1.5!important}#rk-ov .podt{font-size:13px;top:5px}
#rk-ov .ps[data-r="1"] .step{height:56px}#rk-ov .ps[data-r="2"] .step{height:42px}#rk-ov .ps[data-r="3"] .step{height:34px}#rk-ov .step{font-size:24px!important}
#rk-ov .mdl{width:min(400px,100%)}#rk-ov .mdl .t{height:40px;font-size:19px}#rk-ov .pq .sc{height:150px}#rk-ov .pq h3{font-size:21px}
}
#rk-ov .av img[data-av]:not([src]),#rk-ov .big img[data-av]:not([src]),#rk-ov .sc img[data-av]:not([src]){visibility:hidden}
'''
WIN = '\n#rk-ov .win{margin:auto;width:100%}\n'
open(out, 'w', encoding='utf8').write(head + res + WIN + EXTRA)
print(len(res))
