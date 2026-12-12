"""รูปทรงพื้นแมพบ้านปากอ่าวที่อ่านจากภาพกริด art/ref/0X_*.png (1 ตัวอักษร = 1 ช่อง 64 px = 2×2 ช่อง 32 px ของเกม)

assemble_ban_pak_ao.py เรียก apply(lab) ต่อจากพื้นพื้นฐาน: ใช้ตามลำดับ ตัวหลังทับตัวก่อน (ช่องซ้อนกัน)
ตัวอักษร: . หญ้า (เห็นพื้น ต้นไม้บนหญ้าเป็น props) · j ป่าทึบ (ทรงพุ่มต่อเนื่องไม่เห็นพื้น ขวางทาง) · d ทางดิน · c ลานหิน · b ทราย · e ทรายเปียก
          k หินผา (ขวางทาง) · h น้ำตื้นติดทราย (เดินลุยได้) · W น้ำ/ทะเล · L บึงบัว (เดินลุยได้) · p นาข้าว · m โคลนโกงกาง (ขวางทาง) · r พื้นหิน/กรวด (ลานบอส) · ' ' ไม่แตะ
(c0, r0) = col,row ของมุมบนซ้ายของแต่ละ patch ตามเลขในภาพ
"""

PATCHES = [
    # 1) หมู่บ้านกับท่าเรือ (04_W_village_harbor: col 0–13, row 7–16)
    ("village-harbor", 0, 7, [
        "GGLLLLLGdddddc",   # row 7
        "GGdddddGdddddc",   # row 8
        "bdGGdGdddddccc",   # row 9
        "WWWWWdGGGGGccc",   # row 10
        "WWWWWdGdGdddGc",   # row 11
        "WWWWccbdddbbbb",   # row 12
        "WWWWWWWWWWWWhh",   # row 13
        "WWWWWWWWWWWhbb",   # row 14
        "WWWWWWWWWWWhbb",   # row 15
        "WWWWWWWWWWbbbb",   # row 16
    ]),
    # 2) ลานกลางกับหาด (05_C_plaza_beach: col 10–21, row 7–16) · ' ' = ปล่อยให้โซนอื่นกำหนด
    ("plaza-beach", 10, 7, [
        "dddcdddGGGd ",     # row 7
        "dddcddddGdd ",     # row 8
        "GccccGddGdd ",     # row 9
        "dcccccccddd ",     # row 10
        "ddGcGGGGGdd ",     # row 11
        "WWbbbbbbbWWW",     # row 12
        "WWhhhhhhhhWW",     # row 13
        "WhbbbhhhhhWW",     # row 14
        "WhbbbbhhhhhW",     # row 15
        "bbhhbbhhhWWW",     # row 16
    ]),
    # 3) บึงบัว (01_NW_pond: col 0–9, row 0–8 ส่วนบึง/หน้าผา/น้ำตก; ฝั่งนาข้าวโซน 4 ทำต่อ)
    ("lotus-pond", 0, 0, [
        "jjjjjjjW  ",       # row 0
        "jjjjjjjW  ",       # row 1
        "jjjjdjGd  ",       # row 2
        "GLLLLLLd  ",       # row 3
        "GLLLLLLLL ",       # row 4
        "GLLLLLLLL ",       # row 5
        "GLLLLLLLLL",       # row 6
        "GLLLLLLG  ",       # row 7
        "GGdddddG  ",       # row 8
    ]),
    # 4) นาข้าว (02_N_paddy_field: col 8–15, row 0–6) ส่วนทุ่งหญ้า col 16+ ทำในโซน 5
    ("paddy", 8, 0, [
        "jjjjjjjj",         # row 0
        "GGGGGjjj",         # row 1
        "GGGGGjjj",         # row 2
        "GGGGGGGG",         # row 3
        "LGGGGGGG",         # row 4
        "LGGGGGGG",         # row 5
        "  GGGcGG",         # row 6
    ]),
]

# ปรับละเอียดระดับช่อง 32 px (x0, y0, x1, y1 รวมขอบ = ช่อง 32 px ของเกม): แปลงนา 3 แปลงเรียงลงล่าง (02: แปลงขวาบน / แปลงกว้างกลาง / แปลงล่างสูง 2 แถว)
PATCHES32 = [
    ("paddy", "p", [(19, 4, 23, 4), (17, 5, 23, 5), (18, 7, 23, 8)]),
    # ทางดินแคบ (กว้าง 1 ช่อง 32 px): ทางเหนือใต้รั้ว → ทางใหญ่ลงใต้ x≈12.1 → เลี้ยวขวาที่ row 5 → ลงบันไดหินที่ (13,6) · ทางซ้ายริมบึง
    ("paddy", "d", [(16, 3, 21, 3), (16, 4, 16, 4), (24, 2, 24, 9), (24, 10, 26, 10), (26, 11, 27, 12), (17, 7, 17, 10), (17, 10, 20, 10)]),
]



# 5) ทุ่งหญ้า (03_NE_grass_crabs: col 16–29, row 0–8): ป่าล้อมเหนือ/ตะวันออก ทุ่งเล็กตรงกลาง
PATCHES += [
    ("meadow", 16, 0, [
        "jjjjjjjjjjjjjj",   # row 0
        "jjjjjjjjjjjjjj",   # row 1
        "GGGGGjjGjjjjjj",   # row 2
        "GGGGGGGGGGGGjW",   # row 3
        "GGGGGjjGGGGGGW",   # row 4
        "GGGGGjjjGGGGGW",   # row 5
        "GGGGGjjGGGGGGW",   # row 6
        "GGGGjjjjjjjjjW",   # row 7
        "GGGGGjjjjjjjjW",   # row 8
    ]),
]
PATCHES32 += [
    # ต้องเดินได้ (ผู้ใช้สั่ง start/npcs/spawns/entries/exits ต้องเดินได้): ทางออก A (24–26, 0–1) ใต้ป่า
    ("exit-A", "d", [(24, 0, 26, 1)]),
    # ทางเข้าลานบอส: ภาพ 06 ชี้ที่ col 24 (ขั้นไม้ท้ายทางไม้ (24,14) ลงช่องว่างระหว่างหินผา (23,14–15) กับรั้ว (24.5+,15)) กว้าง 1 ช่อง 64 px = 2 ช่อง 32 px · พื้นหิน R
    ("boss-gate", "r", [(48, 30, 49, 31)]),
    ("meadow", "d", [(44, 4, 44, 7), (40, 8, 47, 8), (47, 9, 47, 10), (46, 11, 47, 11), (46, 12, 48, 12), (45, 13, 46, 13), (42, 14, 46, 14), (40, 14, 41, 17)]),
]


PATCHES += [
    # 6) ชายเลนกับลานบอส (06_E_mangrove_boss: col 16–29, row 8–21) · m โคลนโกงกาง ขวางทาง (ทางไม้เดินได้ด้วย bridge) · k หินผา · r พื้นลานบอส
    ("mangrove-boss", 16, 8, [
        "dddGdmWmmmmmmW",   # row 8
        "dGGGdWWWWmmmmm",   # row 9
        "cccGdWWWWWmmmm",   # row 10
        "GGkGdWWWWmmmmm",   # row 11
        "bbkkWWWWWmmmmm",   # row 12
        "bbhhhWWWWWmmmm",   # row 13
        "hhhhhWWkkmmmmW",   # row 14
        "hhhhhWkkkkkkkW",   # row 15
        "bbhhkkrrrrrrrk",   # row 16
        "Wkkkkkrrrrrrrk",   # row 17
        "WWkkkkkrrrrrkk",   # row 18
        "WWWkkkkkkWWkkk",   # row 19
        "WWWWkkkkkWkkkW",   # row 20
        "WWWWWWWWWWWWWW",   # row 21
    ]),
]


# หินผา k (ภาพ 01/03): กำแพงหินซ้ายบนของบึงบัว + ผาน้ำตก (col 6–7, row 0–1) · หินผาบนซ้ายของทุ่งหญ้า (col 16–19, row 0–1) + หินชายฝั่งขวา (col 27–28, row 1–3)
# bake_ground_v2.py วาดผนังหน้าผาความสูง FACE_H ที่ขอบล่างของก้อน k เอง
PATCHES32 += [
    ("lotus-cliff", "k", [(0, 2, 9, 5), (12, 0, 15, 3)]),
    ("meadow-cliff", "k", [(32, 0, 39, 3), (54, 2, 57, 7)]),
]


def apply(lab, only=None):
    """เขียนป้ายพื้น 32 px ลง lab (list ของ list) ตาม PATCHES · only = ชื่อ patch ที่ต้องการ (None = ทั้งหมด) · คืนจำนวนช่อง 32 px ที่เปลี่ยน {ชื่อ: n}"""
    H, W = len(lab), len(lab[0])
    changed = {}
    for name, c0, r0, rows in PATCHES:
        if only and name not in only:
            continue
        n = 0
        for dr, row in enumerate(rows):
            for dc, ch in enumerate(row):
                if ch == " ":
                    continue
                ch = {"G": "."}.get(ch, ch)
                for dy in (0, 1):
                    for dx in (0, 1):
                        x, y = (c0 + dc) * 2 + dx, (r0 + dr) * 2 + dy
                        if 0 <= x < W and 0 <= y < H and lab[y][x] != ch:
                            lab[y][x] = ch
                            n += 1
        changed[name] = changed.get(name, 0) + n
    for name, ch, rects in PATCHES32:
        if only and name not in only:
            continue
        for x0, y0, x1, y1 in rects:
            for y in range(y0, y1 + 1):
                for x in range(x0, x1 + 1):
                    if 0 <= x < W and 0 <= y < H and lab[y][x] != ch:
                        lab[y][x] = ch
                        changed[name] = changed.get(name, 0) + 1
    return changed
