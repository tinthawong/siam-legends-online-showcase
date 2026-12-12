"""ของประดับโซนที่ 1 หมู่บ้านกับท่าเรือ — กรอบ col 0–9, row 7–21 (ช่อง 64 px) อ่านจากภาพอ้างอิง art/ref/04_W_village_harbor.png + 00_overview_grid.png
ข้อมูลล้วน assemble_ban_pak_ao.py อ่านไฟล์นี้ (รูปแบบเดียวกับ ref_terrain_patches.py)
PROPS: (ชื่อ, col, row, dx, dy, flip) → จุดยึดกลางฐาน x = col*64 + dx, y = row*64 + dy (พิกเซลแมพ)
DOCKS: ชิ้นท่าเรือ (dock-*) ระบุ 'มุมซ้ายบนของภาพ' (col,row,dx,dy ช่อง 64 px เหมือนกัน) ช่องใต้ฐานของชิ้นเป็นสะพานเดินได้บนน้ำ (เปิดเฉพาะชิ้นที่วางจริง)
ZONE: ของเดิมที่ 'ฐาน' อยู่ในกรอบนี้ถูกล้างก่อน (ยกเว้นเสาไม้ boardwalk-post) แล้ววางตามรายการนี้แทน
"""

ZONE = (0, 7, 10, 22)   # col0, row0, col1, row1 (ไม่รวม col1/row1) หน่วยช่อง 64 px

PROPS = [
    ("house-large", 7, 12, 26, 30, False),
    ("house-small", 8, 9, 6, 51, False),
    ("house-small", 8, 8, 48, 32, True),
    ("house-small", 6, 9, 3, 19, False),
    ("hut-round", 8, 11, 48, 0, True),
    ("stall-white", 9, 11, 35, 51, False),
    ("stall-teal", 5, 9, 6, 51, False),
    ("stall-red", 5, 9, 51, 61, False),
    ("coconut-palm", 0, 8, 29, 36, False),
    ("coconut-palm", 1, 8, 16, 45, True),
    ("coconut-palm", 1, 9, 58, 13, False),
    ("coconut-palm", 2, 9, 19, 61, True),
    ("coconut-palm", 3, 7, 3, 48, False),
    ("coconut-palm", 4, 7, 0, 45, True),
    ("coconut-palm", 7, 8, 38, 45, False),
    ("coconut-palm-leaning", 8, 7, 13, 58, False),
    ("coconut-palm", 6, 10, 29, 35, False),
    ("coconut-palm", 7, 10, 58, 54, True),
    ("coconut-palm", 9, 10, 38, 51, False),
    ("coconut-palm-trio", 0, 10, 32, 3, False),
    ("berry-bush", 3, 9, 16, 29, False),
    ("berry-bush", 4, 9, 19, 19, True),
    ("berry-bush", 7, 9, 6, 48, False),
    ("berry-bush", 8, 10, 32, 26, False),
    ("berry-bush", 9, 9, 22, 3, False),
    ("clay-jars", 0, 9, 38, 38, False),
    ("baskets-goods", 1, 9, 29, 29, False),
    ("v2-barrel", 1, 9, 3, 48, False),
    ("v2-fence-wood", 2, 8, 29, 26, False),
    ("v2-fence-wood", 3, 8, 0, 26, False),
    ("v2-fence-wood", 4, 8, 10, 26, False),
    ("v2-fence-wood", 4, 8, 45, 26, False),
    ("v2-fence-bamboo", 3, 9, 3, 54, False),
    ("v2-fence-bamboo", 3, 9, 38, 54, False),
    ("v2-fence-bamboo", 4, 9, 10, 54, False),
    ("v2-barrel", 5, 8, 3, 54, False),
    ("barrels-two", 5, 9, 22, 16, False),
    ("v2-crate", 5, 11, 48, 29, False),
    ("barrels-two", 5, 12, 42, 10, False),
    ("boulder-mossy", 6, 11, 26, 32, False),
    ("crates-stack", 6, 12, 61, 26, False),
    ("clay-jars", 8, 12, 32, 3, False),
    ("v2-barrel", 8, 12, 13, 22, False),
    ("crates-stack", 9, 13, 19, 6, False),
    ("rice-sacks", 8, 13, 45, 0, False),
    ("v2-lantern-post", 4, 10, 58, 0, False),
    ("v2-lantern-post", 7, 13, 0, 16, False),
    ("v2-fish-rack", 5, 13, 38, 0, False),
    ("v2-fish-rack", 6, 13, 26, 0, False),
    ("v2-net-rack", 7, 13, 6, 10, False),
    ("net-heap", 3, 11, 16, 29, False),
    ("fish-traps", 2, 10, 22, 61, False),
    ("rope-buoys", 9, 14, 0, 3, False),
    ("v2-lantern-post", 1, 10, 10, 3, False),
    ("boat-sail", 1, 15, 38, 10, False),
    ("boat-row", 7, 16, 14, 0, False),
    ("boat-canoe", 4, 16, 10, 19, False),
    ("sea-stack", 0, 11, 38, 29, False),
    ("rock-cluster", 9, 15, 16, 54, False),
    ("sea-stack", 7, 17, 51, 29, False),
    ("sea-stack-cluster", 9, 18, 26, 3, False),
    ("sea-stack-cluster", 2, 21, 0, 10, False),
    ("sea-stack", 3, 21, 3, 42, False),
    ("rock-cluster", 4, 21, 0, 58, False),
    ("clay-jars", 2, 12, 5, 30, False),
]

DOCKS = [
    ("dock-platform", 1, 10, 0, 0, False),
    ("dock-t-up", 3, 13, 19, 45, False),
    ("dock-t-up", 6, 13, 19, 35, False),
]


def in_zone(px, py):
    """จุดฐาน (พิกเซล) อยู่ในกรอบโซนหรือไม่"""
    c0, r0, c1, r1 = ZONE
    return c0 * 64 <= px < c1 * 64 and r0 * 64 <= py - 1 < r1 * 64


def px(col, row, dx, dy):
    return col * 64 + dx, row * 64 + dy
