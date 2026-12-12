import csv, sys, json, subprocess
p='docs/skills_table_v1.csv'
raw=open(p,'rb').read().decode('utf-8'); bom=raw.startswith('﻿')
rows=list(csv.reader(raw.lstrip('﻿').splitlines(),delimiter=','))
def setv(sid,vals):
    for r in rows:
        if len(r)>3 and r[3]==sid:
            r[13:18]=[str(v) for v in vals]
            hits=int(r[12]); sp=float(r[8]); cd=float(r[9])
            r[18]=str(vals[0]*hits); r[19]=str(vals[4]*hits)
            r[20]=f"{vals[0]*hits/sp:.1f}"; r[21]=f"{vals[0]*hits/cd:.1f}"; r[22]=f"{vals[4]*hits/cd:.1f}"
            return
    raise SystemExit('ไม่พบ '+sid)
T=json.loads(sys.argv[1])
for k,v in T.items(): setv(k,v)
import io
buf=io.StringIO(); w=csv.writer(buf,lineterminator='\r\n'); w.writerows(rows)
open(p,'wb').write((('﻿' if bom else '')+buf.getvalue()).encode('utf-8'))
