// แมพทั้งหมดของเกม อ่านจาก shared/data/maps/<id>.json (สร้างจาก Tiled ด้วย npm run map หรือผังที่ผู้ใช้ส่งมา)
//   terrain = ตัวอักษรต่อช่อง (G/S/W/D/P/F), props = ของประดับที่พิกัดพิกเซล (จุดยึดกึ่งกลางฐาน),
//   start = จุดเกิด, entries = จุดเข้าเมื่อวาปมาจากแมพอื่น, npcs, spawns, exits (to = id แมพปลายทาง, entry = ชื่อจุดเข้า)
// เพิ่มแมพใหม่: import ไฟล์แล้วใส่ใน MAPS ข้างล่าง · ทั้ง client และ server ใช้ไฟล์เดียวกัน
import BAN_PAK_AO from "./data/maps/ban-pak-ao.json";
import TOWER from "./data/maps/tower.json";   // ห้องหอคอย 100 ชั้น (tools/assemble_tower_arena.py · ผังผู้ใช้ 2026-10-25) · ไม่อยู่ใน MAPS (ไม่มีทางเข้าจากแมพ ไม่ขึ้นแผนที่โลก) ใช้ผ่าน getMap("tower")
import THUNG_NA from "./data/maps/thung-na.json";
import PA_CHAI_LEN from "./data/maps/pa-chai-len.json";
import NAKHON_SUWAN from "./data/maps/nakhon-suwan.json";
import SIAM_BEACH from "./data/maps/siam-beach.json";   // หาดสยาม (แมพพักผ่อน ไม่มีมอน/NPC · ต่อจากขอบซ้ายบ้านปากอ่าว · tools/assemble_siam_beach.py · ผู้ใช้ส่ง 2026-10-21)
import PEAT from "./data/maps/peat.json";
import EMERALD_CAVE from "./data/maps/emerald-cave.json";
import RAINFOREST_WATERFALL from "./data/maps/rainforest-waterfall.json";
import LOST_JUNGLE_CITY from "./data/maps/lost-jungle-city.json";
import MIST_MOUNTAIN from "./data/maps/mist-mountain.json";
import NAGA_RIVER from "./data/maps/naga-river.json";
import HIMMAPAN_FOREST from "./data/maps/himmapan-forest.json";
import PHU_PHA_YAK from "./data/maps/phu-pha-yak.json";
import KHAO_RAHU from "./data/maps/khao-rahu.json";
import MIRROR_DUNGEON from "./data/maps/mirror-dungeon.json";
import TIGER_DUNGEON from "./data/maps/tiger-dungeon.json";
import PUROI_DUNGEON from "./data/maps/puroi-boss.json";   // ตำหนักปู่ร้อยพระ (แพ็ก dungeon_puroi · tools/build_puroi_boss_map.py)
import ANODAT_DUNGEON from "./data/maps/anodat-boss.json";   // สระอโนดาตต้องสาป (แพ็ก pack-20261117/02_dungeon_anodat · tools/import_anodat.py)
import CHALAWAN_DUNGEON from "./data/maps/chalawan-boss.json";   // ชาละวันเกล็ดเพชร (แพ็ก dungeon_chalawan · tools/slice_chalawan_boss.py · ประตูปิดระหว่างสู้)
import WB_ERW from "./data/maps/world-boss-erw.json";   // ลานบอสโลก 3 ลาน (shared/worldBoss.ts WB_SLOTS · tools/import_wb_arenas.py)
import WB_NAG from "./data/maps/world-boss-nag.json";
import WB_TSK from "./data/maps/world-boss-tsk.json";   // เจ้าพยัคฆ์ยันต์ทอง (ดันเจี้ยนหินสี) · ไม่อยู่ใน MAPS เหมือนถ้ำกระจกมายา (tools/assemble_maya_arena.py --map-id tiger-dungeon)   // ถ้ำกระจกมายา (ดันเจี้ยนบอส) · ไม่อยู่ใน MAPS เหมือนหอคอย (tools/assemble_mirror_dungeon.py)
import RED_FIELD from "./data/maps/red-field.json";
import LOTUS_LANDING from "./data/maps/lotus-landing.json";   // ลานบัวทิพย์ (tools/assemble_lotus_landing.py · ผู้ใช้ส่งพื้น+ผัง 2026-10-28) · ลานพักปลอดภัย เข้าทางเทพธิดาในนครสุวรรณ Lv.180
import BAMBOO_LION from "./data/maps/bamboo-lion.json";   // ป่าไผ่สิงห์หิน เกาะสวรรค์ 3 (tools/assemble_bamboo_lion.py · ผู้ใช้ส่งพื้น+ผัง 2026-11-04)
import GOLDEN_FALLS from "./data/maps/golden-falls.json";   // ภูผาน้ำตกทอง เกาะสวรรค์ 11 (tools/assemble_golden_falls.py · ผู้ใช้ส่งผัง+builder 2026-11-26) · ยังไม่มีมอน
import FROST_ISLE from "./data/maps/frost-isle.json";   // เกาะน้ำแข็งทิพย์ เกาะสวรรค์ 10 (tools/assemble_frost_isle.py · ผู้ใช้ส่งผัง+builder 2026-11-26)
import WIND_GATE from "./data/maps/wind-gate.json";   // ซากประตูลม เกาะสวรรค์ 9 (tools/assemble_wind_gate.py · ผู้ใช้ส่งผัง+builder 2026-11-26) · ยังไม่มีมอน
import VIOLET_STORM from "./data/maps/violet-storm.json";   // พายุฟ้าม่วง เกาะสวรรค์ 8 (tools/assemble_violet_storm.py · heaven8_storm_pack 2026-11-25) · มอน mob115–120
import ASURA_CRYSTAL from "./data/maps/asura-crystal.json";   // ผลึกอสุรา เกาะสวรรค์ 7 (tools/assemble_asura_crystal.py · ผู้ใช้ส่งผัง+builder 2026-11-25) · ยังไม่มีมอน
import FLAME_BARGE from "./data/maps/flame-barge.json";   // ลานเพลิงเรือทอง เกาะสวรรค์ 6 (tools/assemble_flame_barge.py · heaven6_flame_barge_pack 2026-11-25) · มอน mob103–108
import GOLDEN_TREE from "./data/maps/golden-tree.json";   // ต้นไม้ทองคำ เกาะสวรรค์ 5 (tools/assemble_golden_tree.py · ผู้ใช้ส่งผัง+builder 2026-11-24) · ยังไม่มีมอน
import GOLDEN_LOTUS_MARSH from "./data/maps/golden-lotus-marsh.json";   // บึงบัวมังกรทอง เกาะสวรรค์ 4 (tools/assemble_lotus_dragon_marsh.py · ผู้ใช้ส่งผัง+builder+แพ็กมอน 2026-11-23) · มอน mob091–096
import SAKURA_GARDEN from "./data/maps/sakura-garden.json";   // สวนซากุระทิพย์ เกาะสวรรค์ 2 (tools/assemble_sakura_garden.py · ผู้ใช้ส่งพื้น+ผัง 2026-10-30)
import TOWER_LOBBY from "./data/maps/tower-lobby.json";   // ล็อบบี้รอเข้าหอคอย (tools/assemble_tower_lobby.py) · ปุ่มหอคอยวาปมาที่นี่ · บันไดเหนือเปิดหน้าต่างหอคอย
import DUEL_1 from "./data/maps/duel-1.json";   // แมพดวล 3 แมพ (tools/assemble_duel_maps.py · ผู้ใช้ส่งผัง+builder 2026-12-02 "เอาเข้าก่อน") · ยังไม่มีทางเข้า (รอระบบดวล) · จุดเข้า red/blue
import DUEL_2 from "./data/maps/duel-2.json";
import DUEL_3 from "./data/maps/duel-3.json";
import GUILDWAR_1 from "./data/maps/guildwar-1.json";   // ศึกชิงเมือง เมืองป้อมกรุงศรี (tools/assemble_guild_siege.py · guild_siege_pack 2026-12-07) · ห้องแยกต่อแมตช์ จุดเข้า red/blue/fort_top/fort_bottom
import PVP_ARENA from "./data/maps/pvp-arena.json";   // แมพนัว: ลานประลอง PK ทั้งแมพ (tools/assemble_pvp_arena.py · ผู้ใช้ส่งภาพ 2026-10-31) · เข้าจากปุ่ม "แมพนัว" ในเมนูเพิ่มเติม
import DUNGEON_LOBBY from "./data/maps/dungeon-lobby.json";   // ล็อบบี้ดันเจี้ยน (tools/assemble_dungeon_lobby.py) · เข้าจาก NPC นำทางในนครสุวรรณ
import P1 from "../client/public/sprites/props/set1/props.json";
import P2 from "../client/public/sprites/props/set2/props.json";
import P3 from "../client/public/sprites/props/set3/props.json";
import P4 from "../client/public/sprites/props/set4/props.json";
import P5 from "../client/public/sprites/props/set5/props.json";
import P6 from "../client/public/sprites/props/set6/props.json";
import P7 from "../client/public/sprites/props/bridges/props.json";
import P8 from "../client/public/sprites/props/v2/props.json";
import P10 from "../client/public/sprites/props/pcl/props.json";   // ชุดที่ 10: ป่าชายเลน (pa-chai-len) 52 ชนิด: tools/assemble_pa_chai_len.py
import P22 from "../client/public/sprites/props/sb/props.json";   // ชุดที่ 22: หาดสยาม (siam-beach) sb-*: tools/assemble_siam_beach.py
import P11 from "../client/public/sprites/props/ns/props.json";   // ชุดที่ 11: นครสุวรรณ (nakhon-suwan) 55 ชนิด ns-*: tools/assemble_nakhon_suwan.py
import P13 from "../client/public/sprites/props/red/props.json";   // ชุดที่ 13: ทุ่งดินแดง (red-field) 40 ชนิด red-*: tools/slice_jc_props.py red
import P14 from "../client/public/sprites/props/kc/props.json";   // ชุดที่ 14: คาสต์/ผลึกมรกต (ถ้ำมรกต) 20 ชนิด: tools/slice_jc_props.py kc
import P19 from "../client/public/sprites/props/rh/props.json";   // ชุดที่ 19: เขาราหู (khao-rahu) 16 ชนิด rh-* / decor-rh-*: tools/assemble_khao_rahu.py
import P23 from "../client/public/sprites/props/tw/props.json";   // ชุดที่ 23: ห้องหอคอย (tower) 18 ชนิด tw-* / stairs-tower / decor-*: tools/assemble_tower_arena.py
import P25 from "../client/public/sprites/props/lt/props.json";   // ชุดที่ 25: ลานบัวทิพย์ (lotus-landing) lt-*: tools/assemble_lotus_landing.py
import P35 from "../client/public/sprites/props/hv11/props.json";   // ชุดที่ 35: ภูผาน้ำตกทอง (golden-falls) h11a-/h11b-*: tools/assemble_golden_falls.py
import P36 from "../client/public/sprites/props/gw/props.json";   // ชุดที่ 36: ศึกชิงเมือง (ลังเสบียง ธงค่าย) tools/assemble_guild_siege.py
import P34 from "../client/public/sprites/props/hv10/props.json";   // ชุดที่ 34: เกาะน้ำแข็งทิพย์ (frost-isle) h10a-/h10b-*: tools/assemble_frost_isle.py
import P33 from "../client/public/sprites/props/hv9/props.json";   // ชุดที่ 33: ซากประตูลม (wind-gate) h9a-/h9b-*: tools/assemble_wind_gate.py
import P32 from "../client/public/sprites/props/hv8/props.json";   // ชุดที่ 32: พายุฟ้าม่วง (violet-storm) h8a-/h8b-*: tools/assemble_violet_storm.py
import P31 from "../client/public/sprites/props/hv7/props.json";   // ชุดที่ 31: ผลึกอสุรา (asura-crystal) h7a-/h7b-*: tools/assemble_asura_crystal.py
import P30 from "../client/public/sprites/props/hv6/props.json";   // ชุดที่ 30: ลานเพลิงเรือทอง (flame-barge) h6a-/h6b-*: tools/assemble_flame_barge.py
import P29 from "../client/public/sprites/props/hv5/props.json";   // ชุดที่ 29: ต้นไม้ทองคำ (golden-tree) h5a-/h5b-*: tools/assemble_golden_tree.py
import P28 from "../client/public/sprites/props/hv4/props.json";   // ชุดที่ 28: บึงบัวมังกรทอง (golden-lotus-marsh) h4a-/h4c-*: tools/assemble_lotus_dragon_marsh.py
import P27 from "../client/public/sprites/props/hv3/props.json";   // ชุดที่ 27: ป่าไผ่สิงห์หิน (bamboo-lion) hv3-*: tools/assemble_bamboo_lion.py
import P26 from "../client/public/sprites/props/hv/props.json";   // ชุดที่ 26: สวนซากุระทิพย์ (sakura-garden) hv-*: tools/assemble_sakura_garden.py
import P24 from "../client/public/sprites/props/mk/props.json";   // ชุดที่ 24: ล็อบบี้หอคอยชุดตลาด (tower-lobby) 12 ชนิด lb-pavilion ฯลฯ: tools/assemble_tower_lobby.py
import P21 from "../client/public/sprites/props/lb/props.json";   // ชุดที่ 21: ล็อบบี้ดันเจี้ยน (dungeon-lobby) 16 ชนิด lb-*: tools/assemble_dungeon_lobby.py
import P20 from "../client/public/sprites/props/dg/props.json";   // ชุดที่ 20: ถ้ำกระจกมายา (mirror-dungeon) 43 ชนิด dg-* / decor-dg-*: tools/assemble_mirror_dungeon.py
import P18 from "../client/public/sprites/props/py/props.json";   // ชุดที่ 18: ภูผายักษ์ (phu-pha-yak) 20 ชนิด py-*: tools/assemble_phu_pha_yak.py
import P17 from "../client/public/sprites/props/him/props.json";   // ชุดที่ 17: ป่าหิมพานต์ (himmapan-forest) 49 ชนิด him-* / decor-him-*: tools/assemble_himmapan_forest.py
import P16 from "../client/public/sprites/props/nr/props.json";   // ชุดที่ 16: แม่น้ำนาคา (naga-river) 34 ชนิด nr-* / pt-* / decor-pt-* / decor-pond-ripple-l: tools/assemble_naga_river.py
import P15 from "../client/public/sprites/props/mh/props.json";   // ชุดที่ 15: ดอยหมอก (mist-mountain) 50 ชนิด mh-*: tools/assemble_mist_mountain.py (หมอก mh-mist-* วาดทับตัวละคร)
import P12 from "../client/public/sprites/props/jc/props.json";   // ชุดที่ 12: เมืองโบราณร้าง (lost-jungle-city) 39 ชนิด jc-*: tools/slice_jc_props.py
import P9 from "../client/public/sprites/props/thungna/props.json";   // ชุดที่ 9: ของตั้งแมพทุ่งนาริมคลอง (ชื่อขึ้นต้น tn- กันชนชื่อกับชุดอื่น)
/** ขนาดภาพของประดับทุกชิ้น (จาก props.json ของแต่ละชุด) ใช้คิดฐานที่ขวางทาง */
const PROP_SIZE: Record<string, { width: number; height: number }> = { ...P22, ...P1, ...P2, ...P3, ...P4, ...P5, ...P6, ...P7, ...P8, ...P9, ...P10, ...P11, ...P12, ...P13, ...P14, ...P15, ...P16, ...P17, ...P18, ...P19, ...P20, ...P21, ...P23, ...P24, ...P25, ...P26, ...P27, ...P28, ...P29, ...P30, ...P31, ...P32, ...P33, ...P34, ...P35, ...P36 };

export const TILE_PX = 32; // ตารางเดิน (ทุกแมพ)
export const EXIT_REACH_IN = 3;     // ทางออกชิดขอบแมพ: ขยายพื้นที่วาปเข้าด้านในอีกกี่ช่อง (กดง่ายบนมือถือ ไม่ต้องไปสุดขอบแมพ)
export const EXIT_REACH_SIDE = 2;   // ขยายออกด้านข้างข้างละกี่ช่อง

// พื้น: รูปอยู่ที่ client/public/sprites/tiles/<ชื่อ>.png (64×64 ปูซ้ำ)
export const GRASS = 0;
export const WATER = 1; // เดินไม่ได้ (ยกเว้นช่องสะพาน)
export const SAND = 2;
export const DIRT = 3;
export const PADDY = 4;
export const FOREST = 5; // เดินไม่ได้ ใต้ป่าวาดเป็นหญ้า แล้วเติมต้นไม้ชุด 6 (client/src/forest.ts)
export const TERRAIN_NAMES = ["grass", "water", "sand", "dirt", "paddy"] as const; // ลายพื้นที่มีภาพ (ป่าใช้ลายหญ้า)
const LETTER: Record<string, number> = { G: GRASS, W: WATER, S: SAND, D: DIRT, P: PADDY, F: FOREST };

// ชื่อมอนใน layout → id ในเกม (MOBS)
/** หุ่นซ้อมดาเมจ (ผู้ใช้สั่ง): เลือดไม่หมด ไม่ตีกลับ ไม่เดิน · วางตามตำแหน่งใน layout.dummies */
export const DUMMY_MOB = "training_dummy";
export const MOB_ID: Record<string, string> = {
  "rice-crab": "mud_crab",
  "lotus-frog": "lotus_frog",
  "grasshopper": "grasshopper",
  "mudskipper": "mudskipper",
  "fiddler-crab": "fiddler_crab",
  "monitor-lizard": "monitor_lizard",
  "field-rat": "field_rat",
  "haunted-scarecrow": "haunted_scarecrow",
  "banded-krait": "banded_krait",
  "water-buffalo": "water_buffalo",
  "giant-centipede": "giant_centipede",
  "macaque": "macaque",
  "mangrove-crab": "mangrove_crab",
  "horseshoe-crab": "horseshoe_crab",
  "water-spirit": "water_spirit",
  "giant-mosquito": "giant_mosquito",
  "fruit-bat": "fruit_bat",
  "swamp-boar": "swamp_boar",
  "king-cobra": "king_cobra",
  "krasue": "krasue",
  "river-crocodile": "river_crocodile",
  "fishing-tiger": "fishing_tiger",
  "mangrove-python": "mangrove_python",
  "were-tiger": "were_tiger",
  "cave-bat": "cave_bat",
  "limestone-spider": "limestone_spider",
  "cave-langur": "cave_langur",
  "stalagmite-golem": "stalagmite_golem",
  "hungry-ghost": "hungry_ghost",
  "emerald-scorpion": "emerald_scorpion",
  "forest-leech": "forest_leech",
  "poison-butterfly": "poison_butterfly",
  "pig-tailed-macaque": "pig_tailed_macaque",
  "leopard": "leopard",
  "gaur": "gaur",
  "musth-elephant": "musth_elephant",
  "giant-termite": "giant_termite",
  "dhole": "dhole",
  "red-armored-monitor": "red_armored_monitor",
  "field-vulture": "field_vulture",
  "laterite-golem": "laterite_golem",
  "muay-thai-giant": "muay_thai_giant",
  "skeleton-soldier": "skeleton_soldier",
  "ghost-bat": "ghost_bat",
  "ghost-dancer": "ghost_dancer",
  "stone-lion-guardian": "stone_lion_guardian",
  "gate-guardian": "gate_guardian",
  "undead-general": "undead_general",
  "mountain-wolf": "mountain_wolf",
  "black-bear": "black_bear",
  "spirit-owl": "spirit_owl",
  "fog-wraith": "fog_wraith",
  "snow-tiger": "snow_tiger",
  "white-tiger-king": "white_tiger_king",
  "mekong-catfish": "mekong_catfish",
  "giant-blue-crab": "giant_blue_crab",
  "electric-eel": "electric_eel",
  "gharial": "gharial",
  "blue-river-spirit": "blue_river_spirit",
  "river-guardian": "river_guardian",
  "kilen": "kilen",
  "makara": "makara",
  "kotchasi": "kotchasi",
  "singha": "singha",
  "hamsa-swan": "hamsa_swan",
  "celestial-bull": "celestial_bull",
  "rock-asura": "rock_asura",
  "iron-club-asura": "iron_club_asura",
  "cliff-hawk": "cliff_hawk",
  "snow-asura": "snow_asura",
  "asura-general": "asura_general",
  "asura-king": "asura_king",
  "shadow-wisp": "shadow_wisp",
  "eclipse-specter": "eclipse_specter",
  "lava-golem": "lava_golem",
  "shadow-asura": "shadow_asura",
  "volcanic-demon": "volcanic_demon",
  "rahu-asura": "rahu_asura",
  "heavenly-butterfly": "heavenly_butterfly",
  "floating-stone-turtle": "floating_stone_turtle",
  "crystal-crane": "crystal_crane",
  "jade-rabbit": "jade_rabbit",
  "sakura-deer": "sakura_deer",
  "sakura-golem": "sakura_golem",
  // ป่าไผ่สิงห์หิน (heaven3_monsters_pack · tools/import_monster_pack.py · mob085–090)
  "bamboo-leopard": "bamboo_leopard", "bamboo-stone-ape": "bamboo_stone_ape", "jade-bamboo-viper": "jade_bamboo_viper",
  "bamboo-stone-tortoise": "bamboo_stone_tortoise", "emerald-bamboo-stag": "emerald_bamboo_stag", "emperor-stone-lion": "emperor_stone_lion",
  // บึงบัวมังกรทอง (heaven4_lotus_marsh_pack 2026-11-23)
  "golden-lotus-crab": "golden_lotus_crab", "jade-egret": "jade_egret", "glasswing-dragonfly": "glasswing_dragonfly",
  "lotus-water-buffalo": "lotus_water_buffalo", "jade-dragon-water-spirit": "jade_dragon_water_spirit", "dragon-scale-guard": "dragon_scale_guard",
  // ต้นไม้ทองคำ (heaven5_golden_tree_pack 2026-11-24)
  "golden-fruit-squirrel": "golden_fruit_squirrel", "golden-honey-bee": "golden_honey_bee", "golden-peacock": "golden_peacock",
  "golden-root-golem": "golden_root_golem", "golden-mushroom-spirit": "golden_mushroom_spirit", "golden-giant-guardian": "golden_giant_guardian",
  // ลานเพลิงเรือทอง (heaven6_flame_barge_pack 2026-11-25)
  "flame-soldier": "flame_soldier", "flame-oarsman": "flame_oarsman", "flame-archer": "flame_archer",
  "flame-sorceress": "flame_sorceress", "flame-brute": "flame_brute", "thotsakan-flame-king": "thotsakan_flame_king",
  // พายุฟ้าม่วง (heaven8_storm_pack 2026-11-25)
  "storm-kinnari": "storm_kinnari", "thunder-elephant": "thunder_elephant", "sky-drummer": "sky_drummer",
  "rain-cloud-spirit": "rain_cloud_spirit", "thunder-serpent": "thunder_serpent", "ramasun-storm-lord": "ramasun_storm_lord",
  // ผลึกอสุรา (heaven7_asura_crystal_pack 2026-11-25)
  "six-arm-crawler": "six_arm_crawler", "crystal-centipede": "crystal_centipede", "crystal-wisp": "crystal_wisp",
  "backbend-crawler": "backbend_crawler", "crystal-golem": "crystal_golem", "rahu-eclipse-lord": "rahu_eclipse_lord",
  // ซากประตูลม (heaven9_windgate_pack 2026-11-26)
  "wind-garuda": "wind_garuda", "conch-giant": "conch_giant", "wind-flag-spirit": "wind_flag_spirit",
  "golden-wheel-asura": "golden_wheel_asura", "wind-gate-golem": "wind_gate_golem", "phraphai-wind-god": "phraphai_wind_god",
  // เกาะน้ำแข็งทิพย์ (heaven10_frost_pack 2026-11-26)
  "frost-kilen": "frost_kilen", "snow-swan": "snow_swan", "snow-yaksha": "snow_yaksha",
  "ice-candle-spirit": "ice_candle_spirit", "himmapan-ice-bear": "himmapan_ice_bear", "himavanta-frost-queen": "himavanta_frost_queen",
  // ภูผาน้ำตกทอง (heaven11_golden_falls_pack 2026-11-26)
  "golden-makara": "golden_makara", "gold-guardian-yaksha": "gold_guardian_yaksha", "black-gold-naga": "black_gold_naga",
  "golden-demon-lion": "golden_demon_lion", "amber-titan": "amber_titan", "seven-head-naga-king": "seven_head_naga_king",
  "wb-elephant": "wb_elephant", "wb-naga": "wb_naga", "wb-demon": "wb_demon",   // บอสโลก 3 ตัว (shared/worldBoss.ts) · เกิดตามเวลา ไม่เกิดเอง (count 0 ในผัง = ให้ client โหลดภาพ)
  "dungeon-boss": "mirror_boss",
  "puroi-boss": "puroi_boss_easy",   // ตำหนักปู่ร้อยพระ · MapRoom เปลี่ยนเป็นระดับที่เลือกตอนสร้างห้อง
  "makara-boss": "makara_boss_easy",   // สระอโนดาตต้องสาป (พญามกรบัว) · MapRoom เปลี่ยนเป็นระดับที่เลือกตอนสร้างห้อง
  "chalawan-boss": "chalawan_boss_easy",   // ชาละวันเกล็ดเพชร · MapRoom เปลี่ยนเป็นระดับที่เลือกตอนสร้างห้อง
  "tiger-boss": "tiger_boss_easy",   // ห้องเจ้าพยัคฆ์ยันต์ทอง · MapRoom เปลี่ยนเป็นระดับที่เลือกตอนสร้างห้อง   // ถ้ำกระจกมายา (mirror-dungeon) · dungeon-monster-1..4 ยังไม่มีมอนจริง
};

/** ของประดับชิ้นหนึ่ง: px,py = จุดยึดกึ่งกลางฐาน (พิกเซล), x,y = ช่องที่ฐานอยู่ */
export interface MapProp {
  x: number;
  y: number;
  px: number;
  py: number;
  kind: string;
  flip: boolean;     // พลิกซ้าย-ขวา (ตั้งใน Tiled)
  solid?: boolean;   // จาก Tiled (props.tsx) ไม่มี = ใช้กฎ isSolidProp
  deck?: boolean;    // พื้นไม้เดินได้บนน้ำ (ท่าเรือ/แพ) จาก Tiled
  scale: number;     // คูณขนาดรอบจุดยึด (ค่าเริ่ม 1, จำกัด 0.3–3) ใช้ทั้งการวาดและฐานขวางทาง
}
/** ผังจาก Tiled (tools/build_map.py) มีช่องเดินไม่ได้เพิ่ม และค่าต่อชิ้น — ผังเก่าไม่มี */
type LayoutProp = { name: string; x: number; y: number; flipX?: boolean; solid?: boolean; deck?: boolean; scale?: number };
export const clampPropScale = (s: number | undefined) => (typeof s === "number" && Number.isFinite(s) ? Math.min(3, Math.max(0.3, s)) : 1);

// ชุดของประดับ: ไฟล์เกมที่ client/public/sprites/props/<ชุด>/ (มี props.json ของแต่ละชุด)
/** ซุ้มประตูที่มีช่องโค้งกลางเดินลอดได้: ความกว้างช่องโค้งในภาพ (px ก่อนคูณ scale) · ฐานที่เหลือขวางตามปกติ (นครสุวรรณ ผังใหม่ 2026-10-19) */
const GATE_ARCH_PX: Record<string, number> = { "ns-ns-gatehouse": 56 };
export const PROP_SETS: Record<string, string[]> = {
  set1: ["flowers-yellow", "flowers-pink", "tall-grass", "fern", "bush", "rock", "rocks-3", "mossy-boulder",
    "seashell", "starfish", "driftwood", "coconut", "beach-grass", "rice-straw", "clay-jar", "lotus"],
  set2: ["banyan", "coconut-palm", "sugar-palm", "coconut-palm-leaning", "bamboo", "hibiscus-bush"], // ต้นไม้ใหญ่
  set3: ["stilt-house", "stilt-hut", "sala", "market-stall", "fish-rack", "village-gate", "pier-plank", "longtail-boat", "dragon-jars"], // หมู่บ้าน (pier-plank = ท่าเรือแบบเก่า แผ่นไม้ต่อกัน)
  set4: ["fence-wood", "fence-bamboo", "fence-corner", "fence-gate", "clothesline", "firewood", "well", "potted-plant",
    "bench", "quest-board", "lantern-post", "baskets", "barrel", "crate", "stepping-stone", "signpost"], // บ้านเรือน/ลานกลาง
  set5: ["net-rack", "net-pile", "fish-trap", "rowboat-upturned", "oars", "rope-coil", "buoys", "anchor",
    "scarecrow", "ox-cart", "field-hut", "water-wheel", "shore-rocks", "tide-pool", "hammock", "morning-glory"], // ท่าเรือ/นา/หาด
  set6: ["mango-tree", "jackfruit-tree", "tamarind-tree", "rain-tree", "golden-shower", "flame-tree", "frangipani", "indian-almond",
    "banana-tree", "papaya-tree", "areca-palm", "round-tree", "tall-forest-tree", "young-tree", "dense-shrub", "shrub-cluster"], // ต้นไม้/ป่า
  // สะพานโค้ง/ท่าเรือ (docs/bridges.md) สะพานในผังชื่อ bridge-main / bridge-foot ภาพแยกเป็นชั้นหลัง (-back) กับชั้นหน้า (-front)
  // ชุด v2 (assets_all: อาคาร ต้นไม้ ท่าเรือ รั้ว ประมง หิน ของใช้ เรือ หน้าผา) ชื่อที่ซ้ำชุดเก่ามีคำนำหน้า v2-
  v2: Object.keys(P8),
  sb: Object.keys(P22),   // หาดสยาม (sb-*) จาก builder ขนาดเดิม · sb-decal-* / sb-decor-* แบนพื้น (SB_FLAT_PROPS)
  ns: Object.keys(P11),   // นครสุวรรณ 55 ชนิด (ns-*) จาก builder ขนาดเดิม · ns-decor-* / ns-decal-* แบนพื้น (ดู NS_FLAT_PROPS)
  red: Object.keys(P13),   // ทุ่งดินแดง 40 ชนิด (red-* / decor-red-*)
  kc: Object.keys(P14),   // ถ้ำมรกต: หินปูนคาสต์/ผลึก/หินงอก 20 ชนิด
  rh: Object.keys(P19),   // เขาราหู 16 ชนิด
  dg: Object.keys(P20),   // ถ้ำกระจกมายา 43 ชนิด
  lb: Object.keys(P21),   // ล็อบบี้ดันเจี้ยน 16 ชนิด
  tw: Object.keys(P23),   // ห้องหอคอย 18 ชนิด
  mk: Object.keys(P24),   // ล็อบบี้หอคอยชุดตลาด 12 ชนิด
  gw: Object.keys(P36),   // ศึกชิงเมือง (ของตั้งนิ่ง · ประตู/ป้อม/ศิลาวาดด้วยโค้ดศึก)
  hv11: Object.keys(P35),   // ภูผาน้ำตกทอง (เฉพาะชนิดที่ผังใช้)
  hv10: Object.keys(P34),   // เกาะน้ำแข็งทิพย์ (เฉพาะชนิดที่ผังใช้)
  hv9: Object.keys(P33),   // ซากประตูลม (เฉพาะชนิดที่ผังใช้)
  hv8: Object.keys(P32),   // พายุฟ้าม่วง (เฉพาะชนิดที่ผังใช้)
  hv7: Object.keys(P31),   // ผลึกอสุรา (เฉพาะชนิดที่ผังใช้)
  hv6: Object.keys(P30),   // ลานเพลิงเรือทอง (เฉพาะชนิดที่ผังใช้)
  hv5: Object.keys(P29),   // ต้นไม้ทองคำ (เฉพาะชนิดที่ผังใช้)
  hv4: Object.keys(P28),   // บึงบัวมังกรทอง (เฉพาะชนิดที่ผังใช้)
  hv3: Object.keys(P27),   // ป่าไผ่สิงห์หิน (เฉพาะชนิดที่ผังใช้)
  hv: Object.keys(P26),   // สวนซากุระทิพย์ (เฉพาะชนิดที่ผังใช้)
  lt: Object.keys(P25),   // ลานบัวทิพย์ (เฉพาะชนิดที่ผังใช้)
  py: Object.keys(P18),   // ภูผายักษ์ 20 ชนิด
  him: Object.keys(P17),   // ป่าหิมพานต์ 49 ชนิด
  nr: Object.keys(P16),   // แม่น้ำนาคา 34 ชนิด
  mh: Object.keys(P15),   // ดอยหมอก 50 ชนิด (mh-*) · หมอก mh-mist-* ดู MIST_PROPS
  jc: Object.keys(P12),   // เมืองโบราณร้าง 39 ชนิด (jc-*) ภาพใหญ่มี hires ที่ sprites/props/hires/
  pcl: Object.keys(P10),   // ป่าชายเลน 52 ชนิด (mg-* / decor-* / decal-*) ภาพใหญ่ 35 ชนิดมี hires ที่ sprites/props/hires/
  thungna: Object.keys(P9),   // ทุ่งนาริมคลอง 36 ชนิด (tn-*) ตัดจาก atlas ของเครื่องมือสร้างแมพ: tools/slice_thungna_atlas.py
  bridges: ["bridge-main-back", "bridge-main-front", "bridge-foot-back", "bridge-foot-front", "pier"],
};
/** ทุ่งนา (tn-*): 17 ชนิดที่ภาพ "เหมือนของเกมเดิมทุกพิกเซล" (ขนาด/จุดยึด/เงาเท่ากัน) ใช้ไฟล์ hires ของชื่อเดิมที่มีอยู่แล้ว (sprites/props/hires/<ชื่อเดิม>.png ~4 เท่าของ base)
 *  ตารางจับคู่ชัดเจน ไม่ตัดคำนำหน้าแบบกว้าง · tn-* ตัวอื่น (9 ชนิดภาพต่างจากของเดิม + 10 ชนิดไม่มีคู่) ไม่อยู่ในตาราง = ไม่มี hires เหมือนเดิม · ตรวจด้วย tools/test_props_hires.ts */
export const TN_HIRES_OF: Readonly<Record<string, string>> = {
  "tn-banana": "banana", "tn-barrels-two": "barrels-two", "tn-baskets-goods": "baskets-goods", "tn-berry-bush": "berry-bush",
  "tn-boulder-mossy": "boulder-mossy", "tn-boulder-pile": "boulder-pile", "tn-coconut-palm-trio": "coconut-palm-trio",
  "tn-jungle-tree": "jungle-tree", "tn-jungle-tree-fruit": "jungle-tree-fruit", "tn-jungle-tree-tall": "jungle-tree-tall",
  "tn-mangrove-large-clump": "mangrove-large-clump", "tn-mangrove-small-clump": "mangrove-small-clump", "tn-rice-sacks": "rice-sacks",
  "tn-rock-cluster": "rock-cluster", "tn-sea-stack": "sea-stack", "tn-sea-stack-cluster": "sea-stack-cluster", "tn-torch": "torch",
};
/** ชื่อไฟล์ใน sprites/props/hires/ (ไม่มี .png) ของชนิด prop: ชนิดอื่นทั้งหมดใช้ชื่อเดียวกับ kind เหมือนเดิม */
export const hiresFileOf = (kind: string): string => TN_HIRES_OF[kind] ?? kind;
/** สะพานโค้งในผัง: วาดชั้นหลัง (ใต้ตัวละคร) + ชั้นหน้า (เรียงความลึก) */
export const ARCH_BRIDGES = new Set(["bridge-main", "bridge-foot"]);
export const PROP_SET_OF: Record<string, string> = Object.fromEntries(
  Object.entries(PROP_SETS).flatMap(([set, kinds]) => kinds.map((k) => [k, set])),
);
// ชื่อใน layout ที่ต่างจากชื่อไฟล์
const PROP_ALIAS: Record<string, string> = { "lantern-pole": "lantern-post", "rattan-baskets": "baskets", "notice-board": "quest-board" };

// ขวางทาง (solid) ตาม docs/map-system.md: ทุกชิ้นขวาง ยกเว้นของเตี้ย/เล็กกว่าครึ่งช่อง
// บันไดหิน/ไม้/ทางลาด v2 (stairs-*, ramp-*): ไม่ขวางทาง วาดแบนใต้ตัวละคร (ช่องเดินได้/กำแพงข้างกำหนดตอนประกอบแมพ: tools/assemble_ban_pak_ao.py)
export const STAIR_PROPS = Object.keys(P8).filter((k) => k.startsWith("stairs-") || k.startsWith("ramp-"));
const NOT_SOLID = new Set([...Object.keys(P8).filter((k) => k.startsWith("dock-")), ...STAIR_PROPS, "flowers-yellow", "flowers-pink", "tall-grass", "fern", "seashell", "starfish", "stepping-stone",
  "rice-straw", "morning-glory", "lotus", "pier", "pier-plank"]);
export const isSolidProp = (kind: string, scale = 1) => !NOT_SOLID.has(kind) && (PROP_SIZE[kind]?.width ?? 0) * scale >= TILE_PX / 2;
// ชิ้นที่แบนราบกับพื้น วาดใต้ตัวละครเสมอ (สะพาน, หินทางเดิน)
export const DOCK_PROPS = Object.keys(P8).filter((k) => k.startsWith("dock-"));   // ชิ้นท่าเรือ v2 (พื้นไม้เดินได้บนน้ำ ใน layout ใส่ deck: true)
/** ของแบนพื้นของป่าชายเลน (decor-* / decal-*): วาดใต้ตัวละคร ไม่ขวางทาง (ไฟล์ผังตั้ง solid:false ให้ต่อชิ้น) · รายชื่อชัดเจน ไม่ใช้กฎ prefix */
export const PCL_FLAT_PROPS = [
  "decal-beach-beach-grass", "decal-beach-coconut-half", "decal-beach-pebbles-pair", "decal-meadow-pebbles",
  "decor-forest-pebbles", "decor-forest-root-stubs",
  "decor-mg-cattails", "decor-mg-duckweed", "decor-mg-lilypads", "decor-mg-lotus-pads", "decor-mg-reed-grass", "decor-mg-root-spikes", "decor-mg-seedlings", "decor-mg-shell-pile",
  "decor-pond-lilypad-l", "decor-pond-lilypad-m", "decor-pond-lilypad-pair", "decor-pond-lilypad-s", "decor-pond-lotus-pink", "decor-pond-lotus-white", "decor-pond-reeds", "decor-pond-ripple-s",
];
/** ของแบนพื้นของนครสุวรรณ (ns-decor-* / ns-decal-*): วาดใต้ตัวละคร ไม่ขวางทาง (ไฟล์ผังตั้ง solid:false ต่อชิ้น) */
export const NS_FLAT_PROPS = Object.keys(P11).filter((k) => k.startsWith("ns-decor-") || k.startsWith("ns-decal-"));
/** หมอกของดอยหมอก (mh-mist-*): วาดทับตัวละคร/ต้นไม้ทุกชิ้น (ใต้ชื่อและแถบเลือด) เดินผ่านได้ ไม่มีเงา — เหมือนชั้นหมอกใน builder */
export const MIST_PROPS = new Set(Object.keys(P15).filter((k) => k.startsWith("mh-mist-")));
export const SB_FLAT_PROPS = Object.keys(P22).filter((k) => k.startsWith("sb-decor-") || k.startsWith("sb-decal-"));
export const FLAT_PROPS = new Set(["pier", "pier-plank", "stepping-stone", ...DOCK_PROPS, ...STAIR_PROPS, ...PCL_FLAT_PROPS, ...NS_FLAT_PROPS, ...SB_FLAT_PROPS]);

/** สะพานโค้ง: แถวที่เดินได้ + ข้อมูลคิดความโค้ง (docs/bridges.md) */
export interface ArchBridge { cx: number; left: number; right: number; row: number; width: number }

interface Layout {
  id: string; name?: string; width: number; height: number; tile: number; terrain: string[];
  props: LayoutProp[]; start: { x: number; y: number }; blocked?: number[][];
  bridge?: number[][];   // ช่องที่เดินได้แม้เป็นน้ำ (พื้นท่าเรือ/ทางไม้ ที่ tools/assemble_ban_pak_ao.py คิดจากภาพ)
  entries?: { name: string; x: number; y: number }[];
  exits?: { to: string; label: string; entry?: string; x: number; y: number; w: number; h: number }[];
  npcs?: { npc: string; x: number; y: number }[];
  spawns?: { monster: string; count: number; x: number; y: number; w: number; h: number }[];
  dummies?: { x: number; y: number }[];   // หุ่นซ้อมดาเมจ (training_dummy): ตำแหน่งตายตัว (พิกเซลกึ่งกลางช่อง) ไม่เดิน ไม่ตาย
}
export type ZoneRect = { x0: number; y0: number; x1: number; y1: number; count: number };
/** เขตเกิดของมอน 1 ชนิด · กรอบหลัก = กองแรก (client ใช้นำทาง/บอท) · count = รวมทุกกอง · parts = ทุกกอง เมื่อผังมีหลายกองของมอนชนิดเดียวกัน (สวนซากุระทิพย์) */
export type Zone = ZoneRect & { parts?: ZoneRect[] };
export type MapExit = { to: string; label: string; entry: string | null; x0: number; y0: number; x1: number; y1: number };

/** แมพหนึ่งแมพ: ตารางเดิน, ของประดับ, โซนมอน, ทางออก, จุดเข้า, NPC */
export class GameMap {
  readonly id: string;
  readonly name: string;
  readonly W: number;
  readonly H: number;
  readonly spawn: { x: number; y: number };
  readonly terrain: Uint8Array;
  readonly props: readonly MapProp[];
  readonly arches: readonly ArchBridge[];
  readonly zones: Record<string, Zone> = {};  // key = id มอนในเกม
  readonly dummyCells: { x: number; y: number }[] = [];   // ตำแหน่งหุ่นซ้อมดาเมจ (ช่อง)
  readonly exits: readonly MapExit[];
  readonly entries: Record<string, { x: number; y: number }> = {};
  readonly npcPos: Record<string, { x: number; y: number }> = {};
  private blocked: Uint8Array;
  private bridge: Uint8Array;
  /** พื้นที่ "เหยียบแล้ววาป" จริงของแต่ละทางออก (ขนานกับ exits): ขยายจากกรอบทางออกเข้าด้านในแมพ + ออกด้านข้าง ให้กดเข้าง่าย ไม่ต้องไปจิ้มขอบสุดแมพ (EXIT_REACH_*) · ไม่ครอบจุดเกิด/จุดเข้า */
  private reach: { x0: number; y0: number; x1: number; y1: number }[] = [];

  constructor(L: Layout) {
    const cell = (v: number) => Math.floor(v / TILE_PX);
    this.id = L.id; this.name = L.name ?? L.id; this.W = L.width; this.H = L.height;
    this.spawn = { x: cell(L.start.x), y: cell(L.start.y) };
    for (const s of L.spawns ?? []) {
      const id = MOB_ID[s.monster] ?? s.monster;
      const r: ZoneRect = { x0: cell(s.x), y0: cell(s.y), x1: cell(s.x + s.w - 1), y1: cell(s.y + s.h - 1), count: s.count };
      const z = this.zones[id];
      if (!z) { this.zones[id] = { ...r }; continue; }
      z.parts ??= [{ x0: z.x0, y0: z.y0, x1: z.x1, y1: z.y1, count: z.count }];   // กองที่สองขึ้นไป: เก็บทุกกอง ไม่ทับกองเดิม
      z.parts.push(r); z.count += r.count;
    }
    if (L.dummies?.length) {   // หุ่นซ้อม: zone ครอบทุกตัว (ให้ client โหลดภาพ) + ตำแหน่งตายตัว
      this.dummyCells = L.dummies.map((d) => ({ x: cell(d.x), y: cell(d.y) }));
      const xs = this.dummyCells.map((c) => c.x), ys = this.dummyCells.map((c) => c.y);
      this.zones[DUMMY_MOB] = { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys), count: this.dummyCells.length };
    }
    this.exits = (L.exits ?? []).map((e) => ({ to: e.to, label: e.label, entry: e.entry ?? null,
      x0: cell(e.x), y0: cell(e.y), x1: cell(e.x + e.w - 1), y1: cell(e.y + e.h - 1) }));
    for (const e of L.entries ?? []) this.entries[e.name] = { x: cell(e.x), y: cell(e.y) };
    for (const n of L.npcs ?? []) this.npcPos[n.npc] = { x: cell(n.x), y: cell(n.y) };
    this.reach = this.exits.map((e) => this.reachOf(e));
    const g = generate(L, this.spawn);
    this.terrain = g.T; this.props = g.props; this.arches = g.arches; this.blocked = g.blocked; this.bridge = g.bridge;
  }

  isWalkable(x: number, y: number): boolean {
    if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x >= this.W || y >= this.H) return false;   // NaN/ทศนิยม = เดินไม่ได้ (NaN ผ่านการเทียบขอบทุกข้อ)
    const i = y * this.W + x, t = this.terrain[i];
    return ((t !== WATER && t !== FOREST) || this.bridge[i] === 1) && !this.blocked[i];
  }
  inZone(zone: string, x: number, y: number): boolean {
    const z = this.zones[zone];
    return !!z && (z.parts ?? [z]).some((r) => x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1);
  }
  exitAt(x: number, y: number): MapExit | undefined {
    return this.exits.find((_, i) => { const r = this.reach[i]; return x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1; });
  }
  /** พื้นที่วาปจริงของทางออกลำดับที่ i (ของแสดงผล/เทสต์) */
  exitReach(i: number): { x0: number; y0: number; x1: number; y1: number } { return this.reach[i]; }
  /** ขยายทางออกที่ชิดขอบแมพ: เข้าด้านใน k ช่อง (สูงสุด EXIT_REACH_IN) + ด้านข้างข้างละ s ช่อง (สูงสุด EXIT_REACH_SIDE) · ลองใหญ่สุดก่อน ถอยลงจนไม่ครอบจุดเกิด/จุดเข้าของแมพนี้ (ผู้เล่นที่เพิ่งมาถึงไม่วาปกลับทันที) */
  private reachOf(e: MapExit): { x0: number; y0: number; x1: number; y1: number } {
    const top = e.y0 <= 0, bottom = e.y1 >= this.H - 1, left = e.x0 <= 0, right = e.x1 >= this.W - 1;
    const guard = [this.spawn, ...Object.values(this.entries)];
    for (let k = EXIT_REACH_IN; k >= 0; k--) for (let s = EXIT_REACH_SIDE; s >= 0; s--) {
      const r = { x0: e.x0, y0: e.y0, x1: e.x1, y1: e.y1 };
      if (top) r.y1 += k; if (bottom) r.y0 -= k; if (left) r.x1 += k; if (right) r.x0 -= k;
      if (top || bottom) { r.x0 -= s; r.x1 += s; }
      if (left || right) { r.y0 -= s; r.y1 += s; }
      r.x0 = Math.max(0, r.x0); r.y0 = Math.max(0, r.y0); r.x1 = Math.min(this.W - 1, r.x1); r.y1 = Math.min(this.H - 1, r.y1);
      if (!guard.some((g) => g.x >= r.x0 && g.x <= r.x1 && g.y >= r.y0 && g.y <= r.y1)) return r;
    }
    return { x0: e.x0, y0: e.y0, x1: e.x1, y1: e.y1 };
  }
  /** จุดเกิดเมื่อวาปเข้ามาทางจุดเข้าชื่อนี้ (ไม่มี = จุดเกิดปกติ) ถ้าช่องนั้นเดินไม่ได้ หาช่องเดินได้ใกล้สุด */
  entryCell(name: string | null): { x: number; y: number } {
    const e = (name && this.entries[name]) || this.spawn;
    for (let r = 0; r < 6; r++)
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++)
        if (this.isWalkable(e.x + dx, e.y + dy)) return { x: e.x + dx, y: e.y + dy };
    return this.spawn;
  }
  /** ความสูงที่ยกภาพตัวละครบนสะพานโค้ง (px) — แค่วาด ตำแหน่งจริงไม่เปลี่ยน
   *  t = min(1, |x - กึ่งกลาง| / (กว้าง × 0.37)), ยก = 16 × (1 - t²) */
  /** ชนิดพื้นของช่อง (นอกแมพ = หญ้า) */
  terrainAt(x: number, y: number): number { return x < 0 || y < 0 || x >= this.W || y >= this.H ? GRASS : this.terrain[y * this.W + x]; }
  /** ช่องนี้เป็นสะพาน/ทางไม้ (เดินบนน้ำได้) */
  isBridgeAt(x: number, y: number): boolean { return x >= 0 && y >= 0 && x < this.W && y < this.H && this.bridge[y * this.W + x] === 1; }
  bridgeLift(px: number, py: number): number {
    const row = Math.floor(py / TILE_PX);
    for (const b of this.arches) {
      if (row !== b.row || px < b.left || px >= b.right) continue;
      const t = Math.min(1, Math.abs(px - b.cx) / (b.width * 0.37));
      return 16 * (1 - t * t);
    }
    return 0;
  }
}

function generate(L: Layout, SPAWN: { x: number; y: number }) {
  const MAP_W = L.width, MAP_H = L.height, LAYOUT = L;
  const T = new Uint8Array(MAP_W * MAP_H);
  LAYOUT.terrain.forEach((row, y) => { for (let x = 0; x < MAP_W; x++) T[y * MAP_W + x] = LETTER[row[x]] ?? GRASS; });

  const props: MapProp[] = LAYOUT.props.map((p) => {
    const kind = PROP_ALIAS[p.name] ?? p.name;
    return { kind, px: p.x, py: p.y, x: Math.floor(p.x / TILE_PX), y: Math.floor((p.y - 1) / TILE_PX), flip: !!p.flipX, solid: p.solid, deck: p.deck, scale: clampPropScale(p.scale) };
  });

  const blocked = new Uint8Array(MAP_W * MAP_H);
  const bridge = new Uint8Array(MAP_W * MAP_H);
  const arches: ArchBridge[] = [];
  const mark = (arr: Uint8Array, x: number, y: number) => { if (x >= 0 && y >= 0 && x < MAP_W && y < MAP_H) arr[y * MAP_W + x] = 1; };
  for (const p of props) {
    if (p.kind === "pier-plank") { // ท่าเรือแบบเก่า ชิ้นละ 40px ต่อกันแนวตั้ง: ทุกช่องที่ชิ้นทับเดินได้
      for (let y = Math.floor((p.py - 40) / TILE_PX); y <= p.y; y++) mark(bridge, p.x, y);
      continue;
    }
    if (ARCH_BRIDGES.has(p.kind)) {
      // สะพานโค้ง: แถวช่องใต้เส้นเท้า (ขอบบนของภาพ + 37 px) เดินได้ตลอดความกว้าง แม้เป็นช่องน้ำ
      const s = PROP_SIZE[`${p.kind}-back`];
      if (!s) continue;
      const left = p.px - s.width / 2, row = Math.floor((p.py - s.height + 37) / TILE_PX);
      for (let x = Math.floor(left / TILE_PX); x <= Math.floor((left + s.width - 1) / TILE_PX); x++) mark(bridge, x, row);
      arches.push({ cx: p.px, left, right: left + s.width, row, width: s.width });
      continue;
    }
    if (p.deck && p.kind !== "pier" && p.kind !== "pier-plank") {
      // พื้นไม้อื่นจาก Tiled (deck = true): ช่องที่กึ่งกลางอยู่ในภาพ (หักขอบ 8 px) เดินได้ ยังไม่มีภาพ = ไม่รู้ขนาด ข้าม
      const s = PROP_SIZE[p.kind];
      if (!s) continue;
      const x0 = p.px - s.width / 2 + 8, x1 = p.px + s.width / 2 - 8, y0 = p.py - s.height + 8;
      for (let y = Math.floor(y0 / TILE_PX); y <= Math.floor((p.py - 1) / TILE_PX); y++)
        for (let x = Math.floor(x0 / TILE_PX); x <= Math.floor((x1 - 1) / TILE_PX); x++) {
          const cx = x * TILE_PX + TILE_PX / 2, cy = y * TILE_PX + TILE_PX / 2;
          if (cx >= x0 && cx < x1 && cy >= y0 && cy < p.py) mark(bridge, x, y);
        }
      continue;
    }
    if (p.kind === "pier") {
      // ท่าเรือ: ทุกช่องใต้พื้น (ภาพกว้าง 72 ตัดราวข้างละ 12 px) นับช่องที่กึ่งกลางอยู่บนพื้น
      const s = PROP_SIZE.pier;
      const x0 = p.px - s.width / 2 + 12, x1 = p.px + s.width / 2 - 12, y0 = p.py - s.height;
      for (let y = Math.floor(y0 / TILE_PX); y <= Math.floor((p.py - 1) / TILE_PX); y++)
        for (let x = Math.floor(x0 / TILE_PX); x <= Math.floor((x1 - 1) / TILE_PX); x++) {
          const cx = x * TILE_PX + TILE_PX / 2, cy = y * TILE_PX + TILE_PX / 2;
          if (cx >= x0 && cx < x1 && cy >= y0 && cy < p.py) mark(bridge, x, y);
        }
      continue;
    }
    if (!(p.solid ?? isSolidProp(p.kind, p.scale)) || !PROP_SIZE[p.kind]) continue;
    if (p.kind === "village-gate" || p.kind === "gate-wood") { // ขวางเฉพาะเสาสองข้าง เดินผ่านช่องกลางได้
      const half = p.kind === "gate-wood" ? 32 : 34;
      mark(blocked, Math.floor((p.px - half) / TILE_PX), p.y);
      mark(blocked, Math.floor((p.px + half - 1) / TILE_PX), p.y);
      continue;
    }
    // ฐาน = แถบล่างของภาพ กว้าง 70% ตรงกลาง สูง 1 ช่อง (ภาพกว้างเกิน 3 ช่อง ฐานสูง 2 ช่อง)
    const w = PROP_SIZE[p.kind].width * p.scale, half = w * 0.35;
    const rows = w > TILE_PX * 3 ? 2 : 1;
    const gap = (GATE_ARCH_PX[p.kind] ?? 0) * p.scale / 2;   // ซุ้มประตูมีช่องโค้งกลาง: ช่องที่กึ่งกลางอยู่ในช่องโค้ง = เดินผ่านได้
    for (let y = p.y - rows + 1; y <= p.y; y++)
      for (let x = Math.floor((p.px - half) / TILE_PX); x <= Math.floor((p.px + half - 1) / TILE_PX); x++) {
        if (gap > 0 && Math.abs(x * TILE_PX + TILE_PX / 2 - p.px) < gap) continue;
        mark(blocked, x, y);
      }
  }

  for (const [x, y] of LAYOUT.bridge ?? []) mark(bridge, x, y);
  // ช่องเดินไม่ได้ที่ระบายเองในเลเยอร์ block ของ Tiled
  for (const [x, y] of LAYOUT.blocked ?? []) mark(blocked, x, y);

  // ช่องที่เดินได้แต่ไปไม่ถึงจากจุดเกิด → กันไว้ ไม่ให้มอนเกิดในที่ปิดตาย
  const open = (i: number) => ((T[i] !== WATER && T[i] !== FOREST) || bridge[i]) && !blocked[i];
  const seen = new Uint8Array(MAP_W * MAP_H);
  const stack = [SPAWN.y * MAP_W + SPAWN.x];
  seen[stack[0]] = 1;
  while (stack.length) {
    const i = stack.pop()!;
    const x = i % MAP_W, y = (i / MAP_W) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= MAP_W || ny >= MAP_H) continue;
      const n = ny * MAP_W + nx;
      if (!seen[n] && open(n)) { seen[n] = 1; stack.push(n); }
    }
  }
  for (let i = 0; i < T.length; i++) if (open(i) && !seen[i]) blocked[i] = 1;

  return { T, props, blocked, bridge, arches };
}

/** แมพทั้งหมด (id = ชื่อไฟล์) */
export const MAPS: Record<string, GameMap> = Object.fromEntries(
  [BAN_PAK_AO, THUNG_NA, PA_CHAI_LEN, NAKHON_SUWAN, SIAM_BEACH, PEAT, EMERALD_CAVE, RAINFOREST_WATERFALL, RED_FIELD, LOST_JUNGLE_CITY, MIST_MOUNTAIN, NAGA_RIVER, HIMMAPAN_FOREST, PHU_PHA_YAK, KHAO_RAHU, DUNGEON_LOBBY, TOWER_LOBBY, LOTUS_LANDING, SAKURA_GARDEN, BAMBOO_LION, GOLDEN_LOTUS_MARSH, GOLDEN_TREE, FLAME_BARGE, ASURA_CRYSTAL, VIOLET_STORM, WIND_GATE, FROST_ISLE, GOLDEN_FALLS, PVP_ARENA, DUEL_1, DUEL_2, DUEL_3, GUILDWAR_1].map((L) => [L.id, new GameMap(L as unknown as Layout)]),
);
/** แมพเริ่มต้น (ตัวละครใหม่ / ข้อมูลแมพที่ไม่รู้จัก) */
export const DEFAULT_MAP = "ban-pak-ao";
/** ตัวละครใหม่เกิดที่ลานหน้าวังนครสุวรรณ (ผู้ใช้สั่ง 2026-10-20) · จุดเข้า "newchar" ในผังนครสุวรรณ */
export const NEW_CHAR_MAP = "nakhon-suwan";
export const newCharSpawn = (): { x: number; y: number } => getMap(NEW_CHAR_MAP).entryCell("newchar");
export const TOWER_MAP = new GameMap(TOWER as unknown as Layout);
export const DUNGEON_MAP = new GameMap(MIRROR_DUNGEON as unknown as Layout);   // ห้องดันเจี้ยนถ้ำกระจกมายา (id mirror-dungeon · ยังไม่มีทางเข้า รอระบบห้องดันเจี้ยน)
export const TIGER_DUNGEON_MAP = new GameMap(TIGER_DUNGEON as unknown as Layout);   // ห้องเจ้าพยัคฆ์ยันต์ทอง (id tiger-dungeon)
export const PUROI_DUNGEON_MAP = new GameMap(PUROI_DUNGEON as unknown as Layout);   // ตำหนักปู่ร้อยพระ (id puroi-boss)
export const ANODAT_DUNGEON_MAP = new GameMap(ANODAT_DUNGEON as unknown as Layout);   // สระอโนดาตต้องสาป (id anodat-boss · บอสพญามกรบัว)
export const CHALAWAN_DUNGEON_MAP = new GameMap(CHALAWAN_DUNGEON as unknown as Layout);   // ชาละวันเกล็ดเพชร (id chalawan-boss · บอสพญาชาละวัน)
export const WORLD_BOSS_MAPS: Readonly<Record<string, GameMap>> = Object.fromEntries([WB_ERW, WB_NAG, WB_TSK].map((l) => [l.id, new GameMap(l as unknown as Layout)]));   // ลานบอสโลก (world-boss-erw/nag/tsk)
export const getMap = (id: string | null | undefined): GameMap => MAPS[id ?? ""] ?? (id === TOWER_MAP.id ? TOWER_MAP : id === DUNGEON_MAP.id ? DUNGEON_MAP : id === TIGER_DUNGEON_MAP.id ? TIGER_DUNGEON_MAP : id === PUROI_DUNGEON_MAP.id ? PUROI_DUNGEON_MAP : id === CHALAWAN_DUNGEON_MAP.id ? CHALAWAN_DUNGEON_MAP : id === ANODAT_DUNGEON_MAP.id ? ANODAT_DUNGEON_MAP : WORLD_BOSS_MAPS[id ?? ""] ?? MAPS[DEFAULT_MAP]);
