"""7 Canon Tervain NPC Models (Bellwether Vale, Rillford & Faction Representatives).

All 7 NPCs come straight from `docs/world/narrative.md` and `docs/world/factions.md`
(Mara Venn, Sister Edda Sorn, Darin Kest, Ila Rusk, Joss Merrin, Oren Halvek, Sel Anrit),
each rigged with the 15-bone Tervain 0.3 humanoid armature and 4 NLA clips (`Idle`, `Walk`, `Point`, `Work`).
"""

import math
from cast_kit import (
    CastBuilder,
    add_humanoid_base,
    add_sculpted_face,
    default_humanoid_spec,
)


def build_npc_mara_venn():
    """Mara Venn — Rillford elected reeve (`rillford_reeve`) with russet overcoat, reeve chain & ledger scroll."""
    sp = default_humanoid_spec(height=1.74, shoulder_w=0.23, hip_x=0.138, torso_w=0.39, torso_d=0.25, arm_spread=0.095, bulky=0.95)
    b = CastBuilder("tervain_npc_mara_venn", seed=611)
    add_humanoid_base(
        b, sp,
        skin="skin_weathered", pants="wool_slate", boots="leather_brown", boot_cuff="oak_warm",
        tunic="wool_russet", skirt_mat="wool_russet", belt="leather_dark", buckle="brass_burnished",
        sleeve="wool_russet", forearm_mat="wool_cream", hand_mat="skin_weathered", collar_mat="wool_cream",
        robe_length=0.52,
    )
    add_sculpted_face(b, sp, skin="skin_weathered", brow_mat="hair_silver", eye_mat="eye_dark")

    # Silver-streaked dark hair gathered in a practical village bun
    cz, r = sp["head_c_z"], sp["head_r"]
    b.tag = "Head"
    b.rock_blob(r * 1.07, (1.02, 1.04, 0.88), (0.0, 0.02, cz + r * 0.36), mat="hair_grey", subdiv=2, jitter=0.04, flatten_bottom=False)
    b.rock_blob(r * 0.56, (1.0, 0.95, 0.95), (0.0, r * 1.02, cz + r * 0.24), mat="hair_silver", subdiv=2, jitter=0.04, flatten_bottom=False)
    b.cylinder(r * 0.60, r * 0.60, 0.04, segs=8, center=(0.0, r * 0.92, cz + r * 0.24), rot=(math.pi * 0.5, 0, 0), mat="cloth_ochre")

    # Cream shirt front, Hearth League brass reeve medallion chain & ledger belt-pouch
    b.tag = "Chest"
    b.box((0.15, 0.035, 0.34), (0.0, -0.132, 1.18), mat="wool_cream", bevel=0.012)
    chain_pts = [
        (-0.15, -0.12, 1.36),
        (-0.09, -0.148, 1.24),
        ( 0.00, -0.155, 1.20),
        ( 0.09, -0.148, 1.24),
        ( 0.15, -0.12, 1.36),
    ]
    b.curved_tube(chain_pts, 0.016, segs=5, mat="gold_crest")
    b.cylinder(0.046, 0.046, 0.022, segs=6, center=(0.0, -0.158, 1.18), rot=(math.pi * 0.5, 0, 0), mat="gold_crest")
    b.tag = "Pelvis"
    b.box((0.14, 0.08, 0.16), (0.21, -0.07, 0.86), mat="leather_brown", bevel=0.02)

    # Rolled Rillford water-allocation ledger scroll held in Hand.L
    hx, hy, hz = sp["hand"]
    b.tag = "Hand.L"
    b.cylinder(0.044, 0.044, 0.34, segs=8, center=(-hx, hy - 0.05, hz + 0.04), rot=(0.45, 0.22, 0.0), mat="cloth_canvas", bevel=0.008)
    b.cylinder(0.049, 0.049, 0.045, segs=8, center=(-hx, hy - 0.05, hz + 0.04), rot=(0.45, 0.22, 0.0), mat="cloth_crimson")

    return b, sp, "melee"


def build_npc_sister_edda():
    """Sister Edda Sorn — Templar spring waterkeeper (`spring_steward`) in plum-and-cream robes with spring censor."""
    sp = default_humanoid_spec(height=1.76, shoulder_w=0.235, hip_x=0.14, torso_w=0.40, torso_d=0.26, arm_spread=0.095, bulky=0.96)
    b = CastBuilder("tervain_npc_sister_edda", seed=612)
    add_humanoid_base(
        b, sp,
        skin="skin_fair", pants="wool_slate", boots="leather_dark", boot_cuff="leather_brown",
        tunic="wool_cream", skirt_mat="wool_cream", belt="hegemony_plum", buckle="gold_crest",
        sleeve="wool_cream", forearm_mat="hegemony_plum", hand_mat="skin_fair", collar_mat="hegemony_plum",
        robe_length=0.82,
    )
    add_sculpted_face(b, sp, skin="skin_fair", brow_mat="hair_silver", eye_mat="eye_dark")

    # Folded monastic plum-and-cream wimple hood framing weathered face cleanly
    cz, r = sp["head_c_z"], sp["head_r"]
    b.tag = "Head"
    b.rock_blob(r * 1.16, (1.06, 1.08, 1.06), (0.0, 0.055, cz + 0.03), mat="hegemony_plum", subdiv=2, jitter=0.03, flatten_bottom=False)
    b.box((r * 2.18, r * 0.90, 0.065), (0.0, -0.02, cz + r * 1.05), rot=(0.14, 0, 0), mat="wool_cream", bevel=0.02)
    for sx in (-1, 1):
        b.box((0.05, 0.18, 0.28), (sx * r * 1.02, 0.0, cz - 0.02), mat="wool_cream", bevel=0.015)

    # Embroidered Hegemony plum-and-gold waterkeeper stole & hip brass bell
    b.tag = "Chest"
    b.box((0.20, 0.045, 0.50), (0.0, -0.142, 1.18), mat="hegemony_plum", bevel=0.012)
    b.box((0.06, 0.052, 0.48), (0.0, -0.146, 1.18), mat="gold_crest", bevel=0.006)
    b.box((0.40, 0.08, 0.88), (0.0, 0.165, 0.96), rot=(0.06, 0, 0), mat="hegemony_plum", bevel=0.02, taper_top=0.84)
    b.tag = "Pelvis"
    b.cylinder(0.055, 0.028, 0.095, segs=7, center=(-0.21, -0.09, 0.86), mat="brass_burnished")

    # Glowing cyan spring-water vial censor held in Hand.R
    hx, hy, hz = sp["hand"]
    b.tag = "Hand.R"
    b.tapered_limb((hx, hy - 0.02, hz + 0.04), (hx, hy - 0.04, hz - 0.16), 0.010, 0.010, segs=4, mat="brass_burnished")
    b.cylinder(0.075, 0.025, 0.07, segs=6, center=(hx, hy - 0.04, hz - 0.16), mat="brass_burnished")
    b.cylinder(0.058, 0.064, 0.14, segs=6, center=(hx, hy - 0.04, hz - 0.25), mat="glow_rune")
    b.cylinder(0.062, 0.042, 0.05, segs=6, center=(hx, hy - 0.04, hz - 0.34), mat="brass_burnished")

    return b, sp, "melee"


def build_npc_darin_kest():
    """Darin Kest — Quarry foreman (`quarry_foreman`) with stocky build, studded work apron, full beard & pickaxe."""
    sp = default_humanoid_spec(height=1.86, shoulder_w=0.295, hip_x=0.162, torso_w=0.49, torso_d=0.31, arm_spread=0.12, bulky=1.14)
    b = CastBuilder("tervain_npc_darin_kest", seed=613)
    add_humanoid_base(
        b, sp,
        skin="skin_tan", pants="wool_slate", boots="leather_dark", boot_cuff="leather_brown",
        tunic="cloth_canvas", skirt_mat="leather_brown", belt="leather_dark", buckle="iron_forged",
        sleeve="cloth_canvas", forearm_mat="skin_tan", hand_mat="skin_tan", collar_mat="leather_brown",
        robe_length=0.20,
    )
    add_sculpted_face(b, sp, skin="skin_tan", brow_mat="hair_brown", eye_mat="eye_dark", beard_mat="hair_brown")

    # Worker's weathered flat canvas cap
    cz, r = sp["head_c_z"], sp["head_r"]
    b.tag = "Head"
    b.cylinder(r * 1.15, r * 1.04, 0.075, segs=10, center=(0.0, 0.0, cz + r * 0.72), mat="wool_slate")
    b.rock_blob(r * 1.02, (1.06, 1.02, 0.52), (0.0, 0.02, cz + r * 0.96), mat="wool_slate", subdiv=2, jitter=0.03, flatten_bottom=False)
    b.box((0.23, 0.13, 0.028), (0.0, -r * 0.92, cz + r * 0.65), rot=(0.12, 0, 0), mat="leather_dark", bevel=0.012)

    # Heavy studded leather quarry apron & rolled linen sleeve cuffs
    b.tag = "Chest"
    b.box((0.40, 0.055, 0.46), (0.0, -0.165, 1.16), mat="leather_brown", bevel=0.02)
    for sx in (-0.15, 0.15):
        b.box((0.05, 0.035, 0.22), (sx, -0.155, 1.40), mat="leather_dark", bevel=0.008)
    for sign, side in ((-1, ".L"), (1, ".R")):
        b.tag = "Forearm" + side
        ex, ey, ez = sp["elbow"]
        b.cylinder(0.088, 0.092, 0.07, segs=8, center=(sign * ex, ey, ez), mat="cloth_canvas")

    # Heavy iron quarry pickaxe gripped in Hand.R
    hx, hy, hz = sp["hand"]
    b.tag = "Hand.R"
    b.tapered_limb((hx, hy + 0.06, hz - 0.22), (hx, hy - 0.14, hz + 0.66), 0.032, 0.034, segs=6, mat="oak_warm")
    b.box((0.10, 0.10, 0.11), (hx, hy - 0.14, hz + 0.64), mat="iron_forged", bevel=0.015)
    b.tapered_limb((hx, hy - 0.14, hz + 0.64), (hx, hy - 0.48, hz + 0.54), 0.044, 0.008, segs=4, mat="steel_blade")
    b.tapered_limb((hx, hy - 0.14, hz + 0.64), (hx, hy + 0.14, hz + 0.58), 0.044, 0.022, segs=4, mat="iron_forged")

    return b, sp, "heavy"


def build_npc_ila_rusk():
    """Ila Rusk — Rimeward Clan stoneworker (`maintenance_worker`) with fur-trimmed wool coat, braid & mason mallet."""
    sp = default_humanoid_spec(height=1.78, shoulder_w=0.25, hip_x=0.145, torso_w=0.42, torso_d=0.26, arm_spread=0.105, bulky=1.0)
    b = CastBuilder("tervain_npc_ila_rusk", seed=614)
    add_humanoid_base(
        b, sp,
        skin="skin_fair", pants="leather_dark", boots="leather_brown", boot_cuff="fur_rime",
        tunic="wool_slate", skirt_mat="wool_slate", belt="leather_tan", buckle="bronze_aged",
        sleeve="wool_slate", forearm_mat="leather_brown", hand_mat="skin_fair", collar_mat="fur_rime",
        robe_length=0.24,
    )
    add_sculpted_face(b, sp, skin="skin_fair", brow_mat="hair_blonde", eye_mat="eye_dark")

    # Blonde northern braid draped over left shoulder + warm woven ochre scarf
    cz, r = sp["head_c_z"], sp["head_r"]
    b.tag = "Head"
    b.rock_blob(r * 1.08, (1.03, 1.05, 0.88), (0.0, 0.02, cz + r * 0.35), mat="hair_blonde", subdiv=2, jitter=0.04, flatten_bottom=False)
    braid_pts = [
        (-r * 0.72, 0.02, cz - 0.02),
        (-r * 0.92, -0.08, cz - 0.24),
        (-r * 0.84, -0.14, cz - 0.44),
    ]
    b.curved_tube(braid_pts, [0.050, 0.042, 0.022], segs=6, mat="hair_blonde")

    b.tag = "Chest"
    # Thick fur collar mantle + warm ochre woven scarf tail
    b.cylinder(0.28, 0.23, 0.14, segs=9, center=(0.0, 0.0, 1.41), mat="fur_rime", bevel=0.03)
    b.box((0.11, 0.045, 0.34), (0.10, -0.15, 1.24), rot=(0.08, 0, -0.12), mat="cloth_ochre", bevel=0.012)
    # Stoneworker pack with rolled sluice blueprint on back
    b.box((0.28, 0.15, 0.34), (0.0, 0.21, 1.22), mat="leather_brown", bevel=0.025)
    b.cylinder(0.048, 0.048, 0.38, segs=8, center=(0.0, 0.23, 1.43), rot=(0, math.pi * 0.5, 0), mat="cloth_canvas")
    # Chisels tucked into hip belt
    b.tag = "Pelvis"
    for cx in (-0.18, -0.12):
        b.cylinder(0.015, 0.012, 0.18, segs=5, center=(cx, -0.14, 0.90), mat="steel_bright")

    # Steel mason's stone-mallet gripped in Hand.R
    hx, hy, hz = sp["hand"]
    b.tag = "Hand.R"
    b.tapered_limb((hx, hy + 0.04, hz - 0.12), (hx, hy - 0.10, hz + 0.34), 0.024, 0.026, segs=6, mat="oak_warm")
    b.cylinder(0.072, 0.072, 0.19, segs=8, center=(hx, hy - 0.10, hz + 0.34), rot=(math.pi * 0.5 + 0.2, 0, 0), mat="iron_forged", bevel=0.015)

    return b, sp, "melee"


def build_npc_joss_merrin():
    """Joss Merrin — Roadside waystation trader with wide feathered felt hat, merchant vest, pack & brass lantern."""
    sp = default_humanoid_spec(height=1.76, shoulder_w=0.255, hip_x=0.148, torso_w=0.45, torso_d=0.30, arm_spread=0.105, bulky=1.06)
    b = CastBuilder("tervain_npc_joss_merrin", seed=615)
    add_humanoid_base(
        b, sp,
        skin="skin_warm", pants="oak_dark", boots="leather_brown", boot_cuff="cloth_ochre",
        tunic="wool_forest", skirt_mat="wool_forest", belt="leather_brown", buckle="gold_crest",
        sleeve="cloth_ochre", forearm_mat="cloth_ochre", hand_mat="skin_warm", collar_mat="wool_cream",
    )
    add_sculpted_face(b, sp, skin="skin_warm", brow_mat="hair_auburn", eye_mat="eye_dark", beard_mat="hair_auburn")

    # Wide-brimmed traveler merchant hat with jaunty crimson feather!
    cz, r = sp["head_c_z"], sp["head_r"]
    b.tag = "Head"
    b.cylinder(r * 1.75, r * 1.65, 0.036, segs=12, center=(0.0, 0.0, cz + r * 0.66), mat="leather_brown", bevel=0.01)
    b.cylinder(r * 1.06, r * 0.86, 0.19, segs=10, center=(0.0, 0.0, cz + r * 0.98), mat="leather_brown", bevel=0.02)
    b.cylinder(r * 1.08, r * 1.06, 0.048, segs=10, center=(0.0, 0.0, cz + r * 0.76), mat="cloth_ochre")
    b.box((0.032, 0.09, 0.24), (r * 0.95, 0.02, cz + r * 1.38), rot=(-0.22, 0.30, 0.2), mat="cloth_crimson", bevel=0.008)

    # Overflowing merchant backpack + coin pouch at belt
    b.tag = "Chest"
    b.box((0.36, 0.22, 0.44), (0.0, 0.25, 1.22), mat="leather_tan", bevel=0.035)
    b.cylinder(0.09, 0.09, 0.42, segs=8, center=(0.0, 0.28, 1.49), rot=(0, math.pi * 0.5, 0), mat="wool_russet")
    b.cylinder(0.065, 0.065, 0.36, segs=8, center=(0.0, 0.36, 1.12), rot=(0, math.pi * 0.5, 0), mat="cloth_canvas")
    b.tag = "Pelvis"
    b.rock_blob(0.095, (1.0, 0.9, 1.15), (0.23, -0.09, 0.86), mat="leather_tan", subdiv=1, jitter=0.05, flatten_bottom=False)
    b.cylinder(0.04, 0.04, 0.04, segs=6, center=(0.23, -0.09, 0.96), mat="gold_crest")

    # Warm glowing brass trade lantern held in Hand.L
    hx, hy, hz = sp["hand"]
    b.tag = "Hand.L"
    b.lantern((-hx, hy - 0.04, hz - 0.18), scale=0.88)

    return b, sp, "melee"


def build_npc_oren_halvek():
    """Oren Halvek — Marcher estate steward in tailored plum-and-navy doublet, plumed cap & brass office staff."""
    sp = default_humanoid_spec(height=1.82, shoulder_w=0.25, hip_x=0.14, torso_w=0.41, torso_d=0.25, arm_spread=0.095, bulky=0.96)
    b = CastBuilder("tervain_npc_oren_halvek", seed=616)
    add_humanoid_base(
        b, sp,
        skin="skin_fair", pants="wool_navy", boots="leather_dark", boot_cuff="gold_crest",
        tunic="hegemony_plum", skirt_mat="wool_navy", belt="leather_dark", buckle="gold_crest",
        sleeve="wool_navy", forearm_mat="hegemony_plum", hand_mat="skin_fair", collar_mat="gold_crest",
        robe_length=0.32,
    )
    add_sculpted_face(b, sp, skin="skin_fair", brow_mat="hair_black", eye_mat="eye_dark", beard_mat="hair_black")

    # Aristocratic velvet cap with crisp white/gold plume
    cz, r = sp["head_c_z"], sp["head_r"]
    b.tag = "Head"
    b.cylinder(r * 1.18, r * 1.32, 0.14, segs=10, center=(0.0, 0.01, cz + r * 0.82), rot=(-0.08, 0.10, 0), mat="hegemony_plum", bevel=0.025)
    b.cylinder(r * 1.12, r * 1.12, 0.042, segs=10, center=(0.0, 0.0, cz + r * 0.64), mat="gold_crest")
    b.box((0.036, 0.08, 0.24), (-r * 0.98, 0.05, cz + r * 1.32), rot=(-0.18, -0.35, 0), mat="wool_cream", bevel=0.008)

    # Gold-braided estate sash & stiff high doublet collar
    b.tag = "Chest"
    b.tapered_limb((-0.20, -0.14, 1.38), (0.18, -0.145, 1.00), 0.040, 0.040, segs=5, mat="gold_crest")
    b.box((0.34, 0.08, 0.14), (0.0, 0.08, 1.46), mat="hegemony_plum", bevel=0.015)

    # Brass-crowned estate staff of office held in Hand.R
    hx, hy, hz = sp["hand"]
    b.tag = "Hand.R"
    b.tapered_limb((hx, hy - 0.02, 0.06), (hx, hy - 0.03, 1.54), 0.022, 0.026, segs=6, mat="oak_dark")
    b.rock_blob(0.062, (1.0, 1.0, 1.2), (hx, hy - 0.03, 1.60), mat="gold_crest", subdiv=1, jitter=0.04, flatten_bottom=False)
    b.cylinder(0.045, 0.035, 0.06, segs=6, center=(hx, hy - 0.03, 1.52), mat="brass_burnished")

    return b, sp, "melee"


def build_npc_sel_anrit():
    """Sel Anrit — Ash Witness recorder in layered charcoal cloak, amber spectacles, codex & glowing witness rod."""
    sp = default_humanoid_spec(height=1.79, shoulder_w=0.24, hip_x=0.14, torso_w=0.40, torso_d=0.25, arm_spread=0.10, bulky=0.95)
    b = CastBuilder("tervain_npc_sel_anrit", seed=617)
    add_humanoid_base(
        b, sp,
        skin="skin_weathered", pants="wool_ash", boots="leather_dark", boot_cuff="wool_ash",
        tunic="wool_ash", skirt_mat="wool_ash", belt="leather_brown", buckle="copper_guild",
        sleeve="wool_ash", forearm_mat="leather_brown", hand_mat="skin_weathered", collar_mat="wool_russet",
        robe_length=0.58,
    )
    add_sculpted_face(b, sp, skin="skin_weathered", brow_mat="hair_grey", eye_mat="eye_dark")

    # Weathered silver-grey hair, dropped hood shawl, and distinct round amber spectacles!
    cz, r = sp["head_c_z"], sp["head_r"]
    b.tag = "Head"
    b.rock_blob(r * 1.08, (1.04, 1.06, 0.88), (0.0, 0.03, cz + r * 0.34), mat="hair_grey", subdiv=2, jitter=0.06, flatten_bottom=False)
    for sx in (-1, 1):
        b.cylinder(0.044, 0.044, 0.022, segs=8, center=(sx * 0.058, -r * 0.96, cz + r * 0.16),
                   rot=(math.pi * 0.5, 0, 0), mat="brass_burnished")
        b.cylinder(0.032, 0.032, 0.028, segs=8, center=(sx * 0.058, -r * 0.965, cz + r * 0.16),
                   rot=(math.pi * 0.5, 0, 0), mat="glow_amber")
    b.box((0.04, 0.018, 0.014), (0.0, -r * 0.97, cz + r * 0.18), mat="brass_burnished", bevel=0.002)

    # Layered charcoal archivist cloak with russet-ochre trim
    b.tag = "Chest"
    b.cylinder(0.30, 0.24, 0.18, segs=8, center=(0.0, 0.03, 1.40), mat="wool_ash", bevel=0.025)
    b.box((0.44, 0.08, 0.88), (0.0, 0.17, 0.98), rot=(0.07, 0, 0), mat="wool_ash", bevel=0.025, taper_top=0.80)
    b.box((0.06, 0.04, 0.44), (-0.12, -0.14, 1.20), mat="wool_russet", bevel=0.008)
    b.box((0.06, 0.04, 0.44), ( 0.12, -0.14, 1.20), mat="wool_russet", bevel=0.008)

    # Bound charcoal archive codex in Hand.L + amber witness censor-rod in Hand.R
    hx, hy, hz = sp["hand"]
    b.tag = "Hand.L"
    b.box((0.18, 0.24, 0.06), (-hx - 0.02, hy - 0.08, hz + 0.03), rot=(0.35, 0.25, 0.15), mat="leather_dark", bevel=0.01)
    b.box((0.15, 0.21, 0.042), (-hx - 0.02, hy - 0.09, hz + 0.03), rot=(0.35, 0.25, 0.15), mat="cloth_canvas", bevel=0.005)
    b.tag = "Hand.R"
    b.tapered_limb((hx, hy - 0.02, hz - 0.16), (hx, hy - 0.08, hz + 0.54), 0.020, 0.022, segs=6, mat="oak_dark")
    b.rock_blob(0.062, (0.9, 0.9, 1.25), (hx, hy - 0.08, hz + 0.60), mat="glow_amber", subdiv=1, jitter=0.06, flatten_bottom=False)

    return b, sp, "melee"


NPC_BUILDERS = [
    ("npcs", "tervain_npc_mara_venn", "Canon NPC (Rillford Reeve)",
     "Mara Venn, elected reeve of Rillford, in russet wool overcoat with brass chain of office and rolled water ledger",
     build_npc_mara_venn),
    ("npcs", "tervain_npc_sister_edda", "Canon NPC (Spring Steward)",
     "Sister Edda Sorn, Templar spring waterkeeper, in plum-and-cream robes carrying a glowing cyan spring-vial censor",
     build_npc_sister_edda),
    ("npcs", "tervain_npc_darin_kest", "Canon NPC (Quarry Foreman)",
     "Darin Kest, stocky quarry foreman in canvas work shirt, studded leather apron, flat cap, and iron pickaxe",
     build_npc_darin_kest),
    ("npcs", "tervain_npc_ila_rusk", "Canon NPC (Rimeward Stoneworker)",
     "Ila Rusk, Rimeward Clan stoneworker in fur-trimmed slate coat, ochre scarf, blonde braid, and steel mason mallet",
     build_npc_ila_rusk),
    ("npcs", "tervain_npc_joss_merrin", "Canon NPC (Waystation Trader)",
     "Joss Merrin, Hearth League roadside merchant in wide feathered hat, overflowing pack, and warm brass trade lantern",
     build_npc_joss_merrin),
    ("npcs", "tervain_npc_oren_halvek", "Canon NPC (Estate Steward)",
     "Oren Halvek, Marcher estate steward in gold-braided plum doublet, plumed cap, and brass staff of office",
     build_npc_oren_halvek),
    ("npcs", "tervain_npc_sel_anrit", "Canon NPC (Ash Witness Recorder)",
     "Sel Anrit, Ash Witness archivist in layered charcoal cloak with round amber spectacles, archive codex, and witness rod",
     build_npc_sel_anrit),
]
