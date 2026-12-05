"""4 Playable Hero Archetypes for Tervain 0.3 (BitCraft stylized, 15-bone humanoid rig, 6 NLA clips)."""

import math
from cast_kit import (
    CastBuilder,
    add_humanoid_base,
    add_sculpted_face,
    default_humanoid_spec,
)


def build_hero_waykeeper():
    """Templar Waykeeper — water-rite explorer with teal-and-ivory mantle & glowing spring-crystal staff."""
    sp = default_humanoid_spec(height=1.82, shoulder_w=0.25, hip_x=0.145, torso_w=0.41, torso_d=0.25, arm_spread=0.11)
    b = CastBuilder("tervain_hero_waykeeper", seed=601)
    add_humanoid_base(
        b, sp,
        skin="skin_warm", pants="wool_slate", boots="leather_dark", boot_cuff="brass_burnished",
        tunic="cloth_teal_rich", skirt_mat="cloth_teal_rich", belt="leather_brown", buckle="gold_crest",
        sleeve="cloth_teal_rich", forearm_mat="wool_cream", hand_mat="skin_warm", collar_mat="wool_cream",
        robe_length=0.45,
    )
    add_sculpted_face(b, sp, skin="skin_warm", brow_mat="hair_brown", eye_mat="eye_dark")

    # Tousled dark-brown hair crown & swept bangs
    cz, r = sp["head_c_z"], sp["head_r"]
    b.tag = "Head"
    b.rock_blob(r * 1.08, (1.02, 1.06, 0.88), (0.0, 0.025, cz + r * 0.36), mat="hair_brown", subdiv=2, jitter=0.06, flatten_bottom=False)
    b.box((r * 1.48, r * 0.56, r * 0.42), (0.0, -r * 0.62, cz + r * 0.72), rot=(0.24, 0, 0), mat="hair_brown", bevel=0.02)
    b.box((r * 0.90, r * 0.55, r * 0.92), (0.0, r * 0.76, cz - r * 0.10), rot=(0.14, 0, 0), mat="hair_brown", bevel=0.025)

    # Ivory-and-gold Templar sanctuary stole & asymmetric travel mantle
    b.tag = "Chest"
    b.box((0.12, 0.035, 0.48), (-0.11, -0.142, 1.24), mat="wool_cream", bevel=0.01)
    b.box((0.12, 0.035, 0.48), ( 0.11, -0.142, 1.24), mat="wool_cream", bevel=0.01)
    b.box((0.04, 0.042, 0.46), (-0.11, -0.146, 1.24), mat="gold_crest", bevel=0.005)
    b.box((0.04, 0.042, 0.46), ( 0.11, -0.146, 1.24), mat="gold_crest", bevel=0.005)
    # Shoulder half-cape draping down back
    b.cylinder(0.32, 0.22, 0.19, segs=8, center=(0.0, 0.02, 1.40), mat="wool_cream", bevel=0.025)
    b.box((0.44, 0.08, 0.82), (0.0, 0.175, 0.98), rot=(0.08, 0, 0), mat="cloth_teal_rich", bevel=0.025, taper_top=0.80)
    # Waterkeeper satchel & glowing spring water flask at left hip
    b.tag = "Pelvis"
    b.box((0.13, 0.10, 0.16), (-0.24, -0.05, 0.88), rot=(0, 0.12, 0.15), mat="leather_tan", bevel=0.02)
    b.cylinder(0.055, 0.042, 0.15, segs=7, center=(0.24, -0.08, 0.89), mat="glass_potion", bevel=0.01)

    # Waterkeeper's Lantern-Crook Staff gripped in Hand.R with glowing cyan spring-crystal
    hx, hy, hz = sp["hand"]
    b.tag = "Hand.R"
    staff_pts = [
        (hx, hy - 0.02, 0.06),
        (hx, hy - 0.03, hz),
        (hx, hy - 0.04, 1.56),
        (hx + 0.02, hy - 0.12, 1.88),
        (hx + 0.02, hy - 0.28, 2.02),
        (hx + 0.02, hy - 0.36, 1.90),
    ]
    b.curved_tube(staff_pts, [0.026, 0.028, 0.028, 0.025, 0.022, 0.018], segs=6, mat="oak_warm")
    # Brass binding ring + faceted glowing cyan spring-crystal suspended in crook
    b.cylinder(0.042, 0.042, 0.06, segs=6, center=(hx, hy - 0.04, 1.54), mat="brass_burnished")
    b.rock_blob(0.088, (0.85, 0.85, 1.35), (hx + 0.02, hy - 0.31, 1.78), mat="glow_rune", subdiv=1, jitter=0.08, flatten_bottom=False)
    b.cylinder(0.055, 0.015, 0.07, segs=6, center=(hx + 0.02, hy - 0.31, 1.90), mat="brass_burnished")

    return b, sp, "melee"


def build_hero_warden():
    """Marcher Frontier Warden — steel half-plate fighter with open sallet helm, buckler & arming sword."""
    sp = default_humanoid_spec(height=1.86, shoulder_w=0.28, hip_x=0.155, torso_w=0.46, torso_d=0.29, arm_spread=0.12, bulky=1.08)
    b = CastBuilder("tervain_hero_warden", seed=602)
    add_humanoid_base(
        b, sp,
        skin="skin_tan", pants="wool_navy", boots="iron_dark", boot_cuff="steel_bright",
        tunic="hegemony_plum", skirt_mat="hegemony_plum", belt="leather_dark", buckle="gold_crest",
        sleeve="iron_dark", forearm_mat="steel_bright", hand_mat="iron_dark", collar_mat="steel_bright",
        robe_length=0.18,
    )
    add_sculpted_face(b, sp, skin="skin_tan", brow_mat="hair_black", eye_mat="eye_dark", beard_mat="hair_black")

    # Steel cuirass breastplate, tassets & fluted shoulder pauldrons
    b.tag = "Chest"
    b.box((0.49, 0.32, 0.44), (0.0, -0.01, 1.28), mat="steel_bright", bevel=0.055, taper_top=1.12)
    b.box((0.14, 0.04, 0.34), (0.0, -0.175, 1.27), mat="gold_crest", bevel=0.008)
    for sign, side in ((-1, ".L"), (1, ".R")):
        b.tag = "UpperArm" + side
        b.rock_blob(0.155, (1.15, 1.02, 0.82), (sign * 0.30, 0.0, 1.46), mat="steel_bright", subdiv=1, jitter=0.04, flatten_bottom=False)
        b.tag = "Thigh" + side
        b.box((0.15, 0.07, 0.18), (sign * 0.16, -0.09, 0.80), mat="steel_bright", bevel=0.02)

    # Open-faced steel sallet helm with clean cylindrical brass brow-band and plum crest plume
    cz, r = sp["head_c_z"], sp["head_r"]
    b.tag = "Head"
    b.rock_blob(r * 1.12, (1.05, 1.10, 0.88), (0.0, 0.02, cz + r * 0.48), mat="steel_bright", subdiv=2, jitter=0.02, flatten_bottom=False)
    b.cylinder(r * 1.17, r * 1.14, r * 0.24, segs=10, center=(0.0, 0.01, cz + r * 0.56), mat="brass_burnished", bevel=0.01)
    # Cheek guards & flared neck guard
    for sx in (-1, 1):
        b.box((0.045, 0.13, 0.18), (sx * r * 1.00, 0.0, cz + 0.02), mat="steel_bright", bevel=0.01)
    b.box((0.24, 0.16, 0.15), (0.0, r * 0.90, cz - 0.04), rot=(0.45, 0, 0), mat="steel_bright", bevel=0.015)
    b.box((0.055, 0.26, 0.13), (0.0, 0.05, cz + r * 1.28), rot=(-0.18, 0, 0), mat="hegemony_plum", bevel=0.012)

    # Left hand: strapped steel-rimmed heater buckler with plum field & gold boss
    hx, hy, hz = sp["hand"]
    b.tag = "Hand.L"
    sh_c = (-hx - 0.06, hy - 0.09, hz + 0.06)
    sh_r = (0.08, 0.0, -0.45)
    b.box((0.44, 0.065, 0.54), sh_c, rot=sh_r, mat="steel_bright", bevel=0.025, taper_top=1.18)
    b.box((0.34, 0.08, 0.42), sh_c, rot=sh_r, mat="hegemony_plum", bevel=0.015, taper_top=1.16)
    b.rock_blob(0.065, (1.0, 0.65, 1.0), (-hx - 0.08, hy - 0.13, hz + 0.06), mat="gold_crest", subdiv=1, jitter=0.02, flatten_bottom=False)

    # Right hand: forged broad arming sword projecting forward-upward cleanly
    b.tag = "Hand.R"
    b.tapered_limb((hx, hy, hz - 0.09), (hx, hy - 0.04, hz + 0.10), 0.024, 0.025, segs=6, mat="leather_brown")
    b.rock_blob(0.044, (1, 1, 1), (hx, hy + 0.01, hz - 0.10), mat="gold_crest", subdiv=1, jitter=0.01, flatten_bottom=False)
    b.box((0.24, 0.05, 0.046), (hx, hy - 0.04, hz + 0.10), mat="brass_burnished", bevel=0.01)
    b.tapered_limb((hx, hy - 0.04, hz + 0.11), (hx, hy - 0.34, hz + 0.92), 0.055, 0.008, segs=4, mat="steel_bright")

    return b, sp, "melee"


def build_hero_forager():
    """Deepwood Bow-Scout — agile herbalist hunter with auburn braid, fur pelt, quiver & yew recurve bow."""
    sp = default_humanoid_spec(height=1.78, shoulder_w=0.235, hip_x=0.138, torso_w=0.38, torso_d=0.24, arm_spread=0.11, bulky=0.94)
    b = CastBuilder("tervain_hero_forager", seed=603)
    add_humanoid_base(
        b, sp,
        skin="skin_fair", pants="leather_brown", boots="leather_dark", boot_cuff="fur_rime",
        tunic="wool_forest", skirt_mat="mantle_moss", belt="leather_tan", buckle="bronze_aged",
        sleeve="wool_cream", forearm_mat="leather_brown", hand_mat="skin_fair", collar_mat="fur_rime",
    )
    add_sculpted_face(b, sp, skin="skin_fair", brow_mat="hair_auburn", eye_mat="eye_dark")

    # Swept auburn hair & dynamic braided ponytail falling behind head (soft organic bangs)
    cz, r = sp["head_c_z"], sp["head_r"]
    b.tag = "Head"
    b.rock_blob(r * 1.09, (1.03, 1.05, 0.88), (0.0, 0.025, cz + r * 0.38), mat="hair_auburn", subdiv=2, jitter=0.04, flatten_bottom=False)
    b.rock_blob(r * 0.55, (1.25, 0.65, 0.45), (-0.04, -r * 0.58, cz + r * 0.66), rot=(0.18, 0.15, 0), mat="hair_auburn", subdiv=1, jitter=0.05, flatten_bottom=False)
    b.rock_blob(r * 0.48, (1.05, 0.60, 0.42), (0.06, -r * 0.52, cz + r * 0.64), rot=(0.15, -0.18, 0), mat="hair_auburn", subdiv=1, jitter=0.05, flatten_bottom=False)
    braid_pts = [
        (0.0, r * 0.85, cz + r * 0.10),
        (0.03, r * 1.18, cz - r * 0.45),
        (0.05, r * 1.24, cz - r * 1.05),
        (0.04, r * 1.15, cz - r * 1.55),
    ]
    b.curved_tube(braid_pts, [0.062, 0.052, 0.040, 0.020], segs=6, mat="hair_auburn")
    b.cylinder(0.058, 0.058, 0.04, segs=6, center=(0.03, r * 1.18, cz - r * 0.45), mat="cloth_ochre")

    # Asymmetric wolf-fur shoulder mantle + back quiver filled with fletched arrows
    b.tag = "Chest"
    b.rock_blob(0.16, (1.2, 1.05, 0.72), (-0.23, 0.02, 1.40), mat="fur_rime", subdiv=1, jitter=0.08, flatten_bottom=False)
    b.tapered_limb((-0.20, -0.13, 1.38), (0.16, -0.14, 0.99), 0.026, 0.026, segs=5, mat="leather_dark")
    # Leather quiver strapped diagonally across back with 4 feathered arrow shafts
    b.tapered_limb((-0.14, 0.19, 1.04), (0.14, 0.18, 1.42), 0.072, 0.086, segs=7, mat="leather_brown")
    for dx, dy in ((-0.025, 0.015), (0.025, -0.015), (0.0, 0.03), (-0.01, -0.025)):
        b.tapered_limb((0.14 + dx, 0.18 + dy, 1.40), (0.21 + dx, 0.18 + dy, 1.56), 0.010, 0.010, segs=5, mat="plank_light")
        b.box((0.036, 0.012, 0.06), (0.21 + dx, 0.18 + dy, 1.56), rot=(0, -0.45, 0.4), mat="wool_cream", bevel=0.002)

    # Herbalist foraging pouch & belt knife
    b.tag = "Pelvis"
    b.box((0.13, 0.09, 0.14), (0.21, -0.07, 0.87), mat="leather_tan", bevel=0.02)
    b.rock_blob(0.05, (1.0, 1.0, 1.3), (0.22, -0.10, 0.96), mat="foliage_fern", subdiv=1, jitter=0.10, flatten_bottom=False)

    # Sculpted yew recurve bow gripped in Hand.L + taut bowstring
    hx, hy, hz = sp["hand"]
    b.tag = "Hand.L"
    bow_pts = [
        (-hx - 0.02, hy + 0.14, hz + 0.68),
        (-hx - 0.02, hy - 0.12, hz + 0.44),
        (-hx - 0.02, hy - 0.10, hz + 0.02),
        (-hx - 0.02, hy - 0.12, hz - 0.40),
        (-hx - 0.02, hy + 0.14, hz - 0.64),
    ]
    b.curved_tube(bow_pts, [0.014, 0.026, 0.032, 0.026, 0.014], segs=6, mat="oak_warm")
    b.tapered_limb((-hx - 0.02, hy + 0.14, hz + 0.68), (-hx - 0.02, hy + 0.14, hz - 0.64), 0.006, 0.006, segs=4, mat="rope_hemp")

    # Hunting arrow held ready in Hand.R
    b.tag = "Hand.R"
    b.tapered_limb((hx, hy + 0.18, hz - 0.05), (hx, hy - 0.46, hz + 0.10), 0.011, 0.011, segs=5, mat="plank_light")
    b.tapered_limb((hx, hy - 0.46, hz + 0.10), (hx, hy - 0.56, hz + 0.12), 0.024, 0.003, segs=4, mat="steel_bright")
    b.box((0.045, 0.08, 0.012), (hx, hy + 0.14, hz - 0.04), mat="cloth_crimson", bevel=0.002)

    return b, sp, "bow"


def build_hero_channelwright():
    """Saltward Engineer — heavy terracotta guild coat, brass survey goggles, bronze hammer & glow-lantern."""
    sp = default_humanoid_spec(height=1.84, shoulder_w=0.275, hip_x=0.152, torso_w=0.45, torso_d=0.28, arm_spread=0.12, bulky=1.06)
    b = CastBuilder("tervain_hero_channelwright", seed=604)
    add_humanoid_base(
        b, sp,
        skin="skin_deep", pants="cloth_ochre", boots="leather_dark", boot_cuff="copper_guild",
        tunic="tunic_terracotta", skirt_mat="leather_brown", belt="leather_dark", buckle="brass_burnished",
        sleeve="tunic_terracotta", forearm_mat="leather_brown", hand_mat="leather_dark", collar_mat="cloth_ochre",
        robe_length=0.28,
    )
    add_sculpted_face(b, sp, skin="skin_deep", brow_mat="hair_black", eye_mat="eye_dark", beard_mat="hair_black")

    # Headscarf wrap & pushed-up gleaming brass Saltward surveying goggles!
    cz, r = sp["head_c_z"], sp["head_r"]
    b.tag = "Head"
    b.rock_blob(r * 1.10, (1.04, 1.08, 0.85), (0.0, 0.02, cz + r * 0.44), mat="cloth_ochre", subdiv=2, jitter=0.04, flatten_bottom=False)
    b.cylinder(r * 1.06, r * 1.08, r * 0.34, segs=10, center=(0.0, 0.0, cz + r * 0.54), mat="leather_dark")
    for sx in (-1, 1):
        b.cylinder(0.052, 0.052, 0.05, segs=8, center=(sx * 0.068, -r * 0.96, cz + r * 0.56),
                   rot=(math.pi * 0.5, 0, 0), mat="brass_burnished")
        b.cylinder(0.036, 0.036, 0.056, segs=8, center=(sx * 0.068, -r * 0.97, cz + r * 0.56),
                   rot=(math.pi * 0.5, 0, 0), mat="glass_potion")

    # Heavy leather tool apron, diagonal brass tool bandolier & hip glow-lantern
    b.tag = "Chest"
    b.box((0.36, 0.04, 0.42), (0.0, -0.152, 1.18), mat="leather_brown", bevel=0.015)
    b.tapered_limb((-0.22, -0.155, 1.40), (0.20, -0.155, 1.00), 0.032, 0.032, segs=5, mat="leather_dark")
    for i in range(3):
        t = 0.25 + i * 0.25
        bx = -0.22 + 0.42 * t
        bz = 1.40 - 0.40 * t
        b.cylinder(0.024, 0.024, 0.075, segs=6, center=(bx, -0.175, bz), rot=(0, 0.6, 0), mat="brass_burnished")
    # Surveying astrolabe pack on back + hip lantern
    b.box((0.30, 0.16, 0.36), (0.0, 0.22, 1.24), mat="leather_tan", bevel=0.025)
    b.cylinder(0.11, 0.11, 0.035, segs=10, center=(0.0, 0.31, 1.32), rot=(math.pi * 0.5, 0, 0), mat="brass_burnished")
    b.tag = "Pelvis"
    b.lantern((-0.26, -0.06, 0.80), scale=0.65)

    # Heavy bronze-bound Channelwright engineer hammer gripped in Hand.R
    hx, hy, hz = sp["hand"]
    b.tag = "Hand.R"
    b.tapered_limb((hx, hy + 0.08, hz - 0.20), (hx, hy - 0.18, hz + 0.62), 0.030, 0.034, segs=6, mat="oak_warm")
    b.box((0.18, 0.34, 0.17), (hx, hy - 0.19, hz + 0.62), rot=(0.25, 0, 0), mat="copper_guild", bevel=0.024)
    b.box((0.20, 0.12, 0.19), (hx, hy - 0.19, hz + 0.62), rot=(0.25, 0, 0), mat="brass_burnished", bevel=0.015)

    return b, sp, "heavy"


HERO_BUILDERS = [
    ("heroes", "tervain_hero_waykeeper", "Playable Hero",
     "Templar Waykeeper explorer in sanctuary teal-and-ivory mantle wielding a glowing cyan spring-crystal crook staff",
     build_hero_waykeeper),
    ("heroes", "tervain_hero_warden", "Playable Hero",
     "Marcher Frontier Warden in burnished steel half-plate and open sallet helm with heater buckler and arming sword",
     build_hero_warden),
    ("heroes", "tervain_hero_forager", "Playable Hero",
     "Deepwood Bow-Scout and herbalist with auburn braid, fur shoulder pelt, fletched back quiver, and yew recurve bow",
     build_hero_forager),
    ("heroes", "tervain_hero_channelwright", "Playable Hero",
     "Saltward Guild engineer in terracotta work coat with brass survey goggles, hip lantern, and bronze channel hammer",
     build_hero_channelwright),
]
