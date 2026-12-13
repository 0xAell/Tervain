"""7 Hostile Enemy & Monster Models for Tervain 0.3 (BitCraft stylized, rigged & animated with 6 combat clips).

Covers human adversaries (Marcher Levy Spearman, Alder Basin Highwayman, Ash Witness Zealot),
wilderness & ancient ruin foes (Deepwood Mire-Wolf quadruped, Barrow Ruin Archer),
a Bioluminescent Grotto monster (Under-Spring Spore-Brute), and a mini-boss (Catchment Moss Golem).
"""

import math
from cast_kit import (
    CastBuilder,
    add_humanoid_base,
    add_sculpted_face,
    default_humanoid_spec,
)


def build_enemy_marcher_levy():
    """Marcher Coalition Levy Spearman — checkpoint soldier in iron kettle helm, plum brigandine, buckler & halberd."""
    sp = default_humanoid_spec(height=1.86, shoulder_w=0.275, hip_x=0.155, torso_w=0.45, torso_d=0.28, arm_spread=0.12, bulky=1.06)
    b = CastBuilder("tervain_enemy_marcher_levy", seed=621)
    add_humanoid_base(
        b, sp,
        skin="skin_weathered", pants="wool_navy", boots="leather_dark", boot_cuff="iron_forged",
        tunic="hegemony_plum", skirt_mat="hegemony_plum", belt="leather_dark", buckle="iron_forged",
        sleeve="iron_dark", forearm_mat="leather_brown", hand_mat="iron_dark", collar_mat="iron_forged",
        robe_length=0.22,
    )
    add_sculpted_face(b, sp, skin="skin_weathered", brow_mat="hair_brown", eye_mat="eye_dark")

    # Conical iron kettle helm with broad brim & iron noseguard
    cz, r = sp["head_c_z"], sp["head_r"]
    b.tag = "Head"
    b.cylinder(r * 1.62, r * 1.38, 0.048, segs=10, center=(0.0, 0.0, cz + r * 0.56), mat="iron_forged", bevel=0.01)
    b.cylinder(r * 1.15, r * 0.52, 0.22, segs=10, center=(0.0, 0.0, cz + r * 0.96), mat="steel_blade", bevel=0.02)
    b.box((0.036, 0.045, 0.14), (0.0, -r * 0.98, cz + r * 0.18), mat="iron_forged", bevel=0.005)

    # Riveted brigandine chest bands & iron shoulder guards
    b.tag = "Chest"
    for z in (1.16, 1.28, 1.40):
        b.box((0.46, 0.30, 0.065), (0.0, 0.0, z), mat="iron_dark", bevel=0.014)
    for sign, side in ((-1, ".L"), (1, ".R")):
        b.tag = "UpperArm" + side
        b.rock_blob(0.14, (1.1, 1.0, 0.78), (sign * 0.29, 0.0, 1.44), mat="iron_forged", subdiv=1, jitter=0.04, flatten_bottom=False)

    # Left arm: iron-rimmed round buckler with plum boss
    hx, hy, hz = sp["hand"]
    b.tag = "Hand.L"
    b.cylinder(0.27, 0.27, 0.055, segs=10, center=(-hx - 0.05, hy - 0.08, hz + 0.06),
               rot=(math.pi * 0.5, 0.0, -0.42), mat="iron_forged", bevel=0.012)
    b.cylinder(0.20, 0.20, 0.066, segs=10, center=(-hx - 0.05, hy - 0.08, hz + 0.06),
               rot=(math.pi * 0.5, 0.0, -0.42), mat="hegemony_plum")
    b.rock_blob(0.06, (1.0, 0.7, 1.0), (-hx - 0.08, hy - 0.11, hz + 0.06), mat="brass_burnished", subdiv=1, jitter=0.02, flatten_bottom=False)

    # Right arm: long Marcher iron halberd / pole-spear
    b.tag = "Hand.R"
    b.tapered_limb((hx, hy + 0.06, 0.10), (hx, hy - 0.20, 2.02), 0.026, 0.024, segs=6, mat="oak_dark")
    # Spear spike + curved axe blade + rear hook
    b.tapered_limb((hx, hy - 0.20, 2.00), (hx, hy - 0.25, 2.42), 0.046, 0.005, segs=4, mat="steel_bright")
    b.box((0.036, 0.24, 0.30), (hx, hy - 0.30, 1.98), rot=(0.12, 0, 0), mat="steel_bright", bevel=0.008, taper_top=0.78)
    b.box((0.032, 0.12, 0.08), (hx, hy - 0.10, 2.00), mat="iron_forged", bevel=0.006)
    b.box((0.08, 0.03, 0.26), (hx, hy - 0.17, 1.72), mat="hegemony_plum", bevel=0.005)

    return b, sp, "melee"


def build_enemy_road_brigand():
    """Alder Basin Highwayman — masked woodland ambusher with spiked leather guard, jagged cleaver & dirk."""
    sp = default_humanoid_spec(height=1.80, shoulder_w=0.255, hip_x=0.145, torso_w=0.41, torso_d=0.25, arm_spread=0.115, bulky=0.98)
    b = CastBuilder("tervain_enemy_road_brigand", seed=622)
    add_humanoid_base(
        b, sp,
        skin="skin_tan", pants="oak_dark", boots="leather_dark", boot_cuff="leather_brown",
        tunic="leather_brown", skirt_mat="wool_ash", belt="leather_dark", buckle="iron_forged",
        sleeve="wool_ash", forearm_mat="leather_dark", hand_mat="skin_tan", collar_mat="wool_ash",
    )
    add_sculpted_face(b, sp, skin="skin_tan", brow_mat="hair_black", eye_mat="eye_dark")

    # Bold crimson lower-face highwayman bandana mask & jagged leather cap
    cz, r = sp["head_c_z"], sp["head_r"]
    b.tag = "Head"
    b.rock_blob(r * 1.06, (1.04, 0.98, 0.62), (0.0, -r * 0.24, cz - r * 0.36), mat="cloth_crimson", subdiv=1, jitter=0.04, flatten_bottom=False)
    b.rock_blob(r * 1.12, (1.05, 1.08, 0.82), (0.0, 0.03, cz + r * 0.44), mat="leather_dark", subdiv=2, jitter=0.06, flatten_bottom=False)

    # Asymmetric spiked leather shoulder guard & ragged ambush cloak
    b.tag = "UpperArm.L"
    b.rock_blob(0.16, (1.15, 1.05, 0.85), (-0.28, 0.0, 1.42), mat="leather_dark", subdiv=1, jitter=0.06, flatten_bottom=False)
    for sx, sz in ((-0.36, 1.48), (-0.30, 1.54)):
        b.cylinder(0.025, 0.004, 0.10, segs=5, center=(sx, -0.02, sz), rot=(0, -0.5, 0), mat="steel_blade")
    b.tag = "Chest"
    b.box((0.40, 0.07, 0.72), (0.0, 0.165, 1.04), rot=(0.10, 0, 0), mat="wool_forest", bevel=0.02, taper_top=0.78)
    b.tapered_limb((-0.20, -0.14, 1.38), (0.18, -0.14, 0.98), 0.032, 0.032, segs=5, mat="leather_dark")

    # Right hand: heavy notched brigand cleaver; Left hand: wicked curved dirk
    hx, hy, hz = sp["hand"]
    b.tag = "Hand.R"
    b.tapered_limb((hx, hy + 0.02, hz - 0.08), (hx, hy - 0.05, hz + 0.12), 0.024, 0.024, segs=6, mat="oak_dark")
    b.box((0.042, 0.16, 0.54), (hx, hy - 0.12, hz + 0.36), rot=(0.24, 0, 0), mat="iron_forged", bevel=0.008, taper_top=1.22)
    b.box((0.048, 0.045, 0.50), (hx, hy - 0.19, hz + 0.36), rot=(0.24, 0, 0), mat="steel_bright", bevel=0.004)
    b.tag = "Hand.L"
    b.tapered_limb((-hx, hy + 0.02, hz - 0.06), (-hx, hy - 0.04, hz + 0.08), 0.020, 0.020, segs=5, mat="oak_dark")
    b.tapered_limb((-hx, hy - 0.04, hz + 0.08), (-hx, hy - 0.24, hz + 0.34), 0.036, 0.005, segs=4, mat="steel_bright")

    return b, sp, "melee"


def build_enemy_ash_zealot():
    """Ash Witness Absolutist Flame-Bearer — hooded soot-vestment zealot with brass mask & ember censer-flail."""
    sp = default_humanoid_spec(height=1.84, shoulder_w=0.26, hip_x=0.145, torso_w=0.42, torso_d=0.26, arm_spread=0.115, bulky=1.0)
    b = CastBuilder("tervain_enemy_ash_zealot", seed=623)
    add_humanoid_base(
        b, sp,
        skin="skin_pale_ash", pants="wool_ash", boots="charred_wood", boot_cuff="iron_dark",
        tunic="wool_ash", skirt_mat="wool_ash", belt="iron_dark", buckle="glow_ember",
        sleeve="wool_ash", forearm_mat="charred_wood", hand_mat="skin_pale_ash", collar_mat="cloth_crimson",
        robe_length=0.62,
    )

    # Sharp pointed inquisitor ash-cowl + riveted brass half-mask & glowing ember eyes
    cz, r = sp["head_c_z"], sp["head_r"]
    b.tag = "Head"
    b.rock_blob(r * 0.98, (0.94, 0.94, 1.08), (0.0, 0.0, cz), mat="charred_wood", subdiv=2, jitter=0.02, flatten_bottom=False)
    b.cylinder(r * 1.24, r * 0.22, 0.38, segs=7, center=(0.0, 0.04, cz + 0.16), rot=(-0.18, 0, 0), mat="wool_ash", bevel=0.02)
    b.cylinder(r * 0.72, 0.03, 0.32, segs=6, center=(0.0, 0.20, cz + 0.24), rot=(-1.05, 0, 0), mat="wool_ash")
    # Brass facial mask plate + fierce ember eyes
    b.box((r * 1.38, r * 0.42, r * 1.12), (0.0, -r * 0.84, cz - 0.02), mat="brass_burnished", bevel=0.018, taper_top=1.12)
    for sx in (-1, 1):
        b.box((0.045, 0.032, 0.026), (sx * 0.058, -r * 1.02, cz + 0.04), mat="eye_amber_glow", bevel=0.003)

    # Tattered crimson-ash ceremonial tabs
    b.tag = "Chest"
    b.box((0.18, 0.045, 0.56), (0.0, -0.145, 1.14), mat="cloth_crimson", bevel=0.01)
    b.box((0.06, 0.052, 0.48), (0.0, -0.150, 1.16), mat="brass_burnished", bevel=0.006)

    # Right hand: tall iron ember-brazier pole-censer glowing clearly above shoulder
    hx, hy, hz = sp["hand"]
    b.tag = "Hand.R"
    b.tapered_limb((hx, hy + 0.02, 0.12), (hx, hy - 0.14, 1.66), 0.026, 0.028, segs=6, mat="iron_dark")
    # Iron brazier cage packed with glowing coals
    b.rock_blob(0.135, (1.0, 1.0, 1.15), (hx, hy - 0.15, 1.78), mat="glow_ember", subdiv=1, jitter=0.14, flatten_bottom=False)
    for i in range(4):
        a = i * math.pi * 0.5
        b.box((0.030, 0.030, 0.30), (hx + math.cos(a) * 0.13, hy - 0.15 + math.sin(a) * 0.13, 1.78),
              mat="iron_dark", bevel=0.005)
    b.cylinder(0.15, 0.03, 0.12, segs=6, center=(hx, hy - 0.15, 1.96), mat="iron_dark")

    return b, sp, "heavy"


def build_enemy_mire_stalker():
    """Deepwood Thorn-Wolf / Mire Hound — 15-bone articulated quadruped beast with jagged mane & amber eyes."""
    b = CastBuilder("tervain_enemy_mire_stalker", seed=624)

    # Quadruped facing -Y: hind Pelvis at y=+0.44, Spine y=+0.12, Chest y=-0.28, Neck y=-0.58, Head y=-0.88
    # Pelvis & muscular haunches
    b.tag = "Pelvis"
    b.rock_blob(0.32, (0.82, 1.16, 0.86), (0.0, 0.44, 0.68), mat="wolf_pelt", subdiv=2, jitter=0.08, flatten_bottom=False)
    b.rock_blob(0.24, (0.76, 1.05, 0.65), (0.0, 0.40, 0.54), mat="wolf_belly", subdiv=1, jitter=0.06, flatten_bottom=False)

    # Lean waist spine & dorsal briar-fur ridge
    b.tag = "Spine"
    b.rock_blob(0.28, (0.76, 1.24, 0.82), (0.0, 0.10, 0.68), mat="wolf_pelt", subdiv=2, jitter=0.08, flatten_bottom=False)
    for ty in (0.28, 0.08, -0.10):
        b.cylinder(0.055, 0.008, 0.24, segs=5, center=(0.0, ty, 0.94), rot=(-0.48, 0, 0), mat="wolf_mane")

    # Deep barrel chest & sleek swept predator ruff mane
    b.tag = "Chest"
    b.rock_blob(0.35, (0.86, 1.15, 0.90), (0.0, -0.28, 0.72), mat="wolf_pelt", subdiv=2, jitter=0.08, flatten_bottom=False)
    b.rock_blob(0.28, (0.90, 1.02, 0.86), (0.0, -0.36, 0.82), mat="wolf_mane", subdiv=2, jitter=0.12, flatten_bottom=False)
    for i in range(4):
        b.cylinder(0.058, 0.009, 0.25, segs=5, center=(0.0, -0.22 - i * 0.10, 0.99), rot=(-0.55, 0, 0), mat="wolf_mane")

    # Neck & fierce angular snarling wolf head
    b.tag = "Neck"
    b.tapered_limb((0.0, -0.44, 0.76), (0.0, -0.68, 0.86), 0.18, 0.15, segs=7, mat="wolf_mane")
    b.tag = "Head"
    b.rock_blob(0.24, (0.86, 1.15, 0.86), (0.0, -0.78, 0.86), mat="wolf_pelt", subdiv=2, jitter=0.06, flatten_bottom=False)
    # Angular wedge muzzle, dark nose tip, lower jaw & sharp ivory fangs
    b.box((0.18, 0.34, 0.15), (0.0, -1.04, 0.83), rot=(0.08, 0, 0), mat="wolf_pelt", bevel=0.025, taper_top=0.72)
    b.box((0.14, 0.28, 0.08), (0.0, -1.01, 0.72), rot=(-0.18, 0, 0), mat="wolf_belly", bevel=0.018)
    b.rock_blob(0.048, (1.0, 0.9, 0.8), (0.0, -1.20, 0.85), mat="eye_dark", subdiv=1, jitter=0.03, flatten_bottom=False)
    for sx in (-1, 1):
        # Sharp swept-back wolf ears
        b.cylinder(0.068, 0.010, 0.22, segs=5, center=(sx * 0.14, -0.70, 1.05), rot=(-0.22, sx * 0.28, 0), mat="wolf_mane")
        # Glowing fierce amber predator eyes
        b.box((0.048, 0.045, 0.032), (sx * 0.14, -0.92, 0.92), rot=(0, 0, sx * 0.28), mat="eye_amber_glow", bevel=0.004)
        # Ivory canine fangs
        b.cylinder(0.018, 0.003, 0.09, segs=4, center=(sx * 0.055, -1.11, 0.75), rot=(0.12, 0, 0), mat="ivory_tusk")

    # Bushy barbed wolf tail sweeping proudly behind
    b.tag = "Tail1"
    b.tapered_limb((0.0, 0.72, 0.72), (0.0, 1.06, 0.76), 0.082, 0.072, segs=6, mat="wolf_mane")
    b.tag = "Tail2"
    b.tapered_limb((0.0, 1.04, 0.76), (0.0, 1.38, 0.66), 0.076, 0.022, segs=6, mat="wolf_pelt")

    # Four muscular articulated quadruped legs with clawed paws
    for sign, side in ((-1, ".L"), (1, ".R")):
        fx = sign * 0.22
        b.tag = "FrontUpper" + side
        b.tapered_limb((fx, -0.34, 0.62), (fx * 1.04, -0.36, 0.34), 0.098, 0.068, segs=6, mat="wolf_pelt")
        b.tag = "FrontLower" + side
        b.tapered_limb((fx * 1.04, -0.36, 0.35), (fx * 1.04, -0.38, 0.08), 0.066, 0.050, segs=6, mat="wolf_mane")
        b.box((0.11, 0.16, 0.075), (fx * 1.04, -0.42, 0.045), mat="wolf_mane", bevel=0.018)

        bx = sign * 0.21
        b.tag = "BackUpper" + side
        b.tapered_limb((bx, 0.46, 0.62), (bx * 1.04, 0.56, 0.34), 0.105, 0.070, segs=6, mat="wolf_pelt")
        b.tag = "BackLower" + side
        b.tapered_limb((bx * 1.04, 0.56, 0.35), (bx * 1.04, 0.48, 0.08), 0.066, 0.048, segs=6, mat="wolf_mane")
        b.box((0.11, 0.16, 0.075), (bx * 1.04, 0.44, 0.045), mat="wolf_mane", bevel=0.018)

    qspec = [
        ("Pelvis", None, (0.0, 0.44, 0.68), (0.0, 0.26, 0.68)),
        ("Spine", "Pelvis", (0.0, 0.26, 0.68), (0.0, -0.08, 0.70)),
        ("Chest", "Spine", (0.0, -0.08, 0.70), (0.0, -0.44, 0.74)),
        ("Neck", "Chest", (0.0, -0.44, 0.74), (0.0, -0.68, 0.85)),
        ("Head", "Neck", (0.0, -0.68, 0.85), (0.0, -1.10, 0.84)),
        ("Tail1", "Pelvis", (0.0, 0.70, 0.72), (0.0, 1.04, 0.62)),
        ("Tail2", "Tail1", (0.0, 1.04, 0.62), (0.0, 1.38, 0.46)),
        ("FrontUpper.L", "Chest", (-0.22, -0.34, 0.62), (-0.23, -0.36, 0.34)),
        ("FrontLower.L", "FrontUpper.L", (-0.23, -0.36, 0.34), (-0.23, -0.40, 0.04)),
        ("FrontUpper.R", "Chest", ( 0.22, -0.34, 0.62), ( 0.23, -0.36, 0.34)),
        ("FrontLower.R", "FrontUpper.R", ( 0.23, -0.36, 0.34), ( 0.23, -0.40, 0.04)),
        ("BackUpper.L", "Pelvis", (-0.21, 0.46, 0.62), (-0.22, 0.56, 0.34)),
        ("BackLower.L", "BackUpper.L", (-0.22, 0.56, 0.34), (-0.22, 0.46, 0.04)),
        ("BackUpper.R", "Pelvis", ( 0.21, 0.46, 0.62), ( 0.22, 0.56, 0.34)),
        ("BackLower.R", "BackUpper.R", ( 0.22, 0.56, 0.34), ( 0.22, 0.46, 0.04)),
    ]
    return b, qspec, "quadruped"


def build_enemy_spore_brute():
    """Under-Spring Myconid Spore-Brute — hulking 2.28 m bioluminescent grotto foe with glowing mushroom cap & root club."""
    sp = default_humanoid_spec(height=2.22, shoulder_w=0.38, hip_x=0.20, torso_w=0.64, torso_d=0.42, arm_spread=0.16, arm_fwd=-0.08, head_r=0.21, bulky=1.35)
    b = CastBuilder("tervain_enemy_spore_brute", seed=625)
    add_humanoid_base(
        b, sp,
        skin="spore_bark", pants="spore_bark", boots="golem_slate", boot_cuff="golem_moss",
        tunic="spore_bark", skirt_mat="golem_moss", belt="oak_dark", buckle="spore_gill_cyan",
        sleeve="spore_bark", forearm_mat="golem_moss", hand_mat="spore_bark", collar_mat="golem_moss",
    )

    # Bioluminescent mushroom-cap head with glowing radial gill collar & amber spore eyes!
    cz, r = sp["head_c_z"], sp["head_r"]
    b.tag = "Head"
    b.rock_blob(r * 0.95, (0.98, 0.96, 1.0), (0.0, -0.02, cz - 0.04), mat="spore_bark", subdiv=2, jitter=0.08, flatten_bottom=False)
    for sx in (-1, 1):
        b.rock_blob(0.046, (1.1, 0.6, 0.8), (sx * 0.085, -r * 0.94, cz - 0.02), mat="eye_amber_glow", subdiv=1, jitter=0.02, flatten_bottom=False)
    # Huge faceted cyan bioluminescent umbrella mushroom cap crowning its head!
    b.cylinder(0.62, 0.14, 0.26, segs=12, center=(0.0, 0.02, cz + 0.28), rot=(0.08, 0, 0), mat="spore_cap_cyan", bevel=0.04)
    b.cylinder(0.56, 0.24, 0.09, segs=12, center=(0.0, 0.02, cz + 0.14), rot=(0.08, 0, 0), mat="spore_gill_cyan")
    for a_i in range(6):
        ang = math.tau * a_i / 6.0 + 0.2
        b.rock_blob(0.068, (1.0, 1.0, 0.45), (math.cos(ang) * 0.34, math.sin(ang) * 0.34, cz + 0.34),
                    mat="spore_gill_cyan", subdiv=1, jitter=0.08, flatten_bottom=False)

    # Asymmetric glowing violet & cyan shelf-mushroom pauldrons and mossy hump!
    b.tag = "Chest"
    b.foliage_puff(0.32, (1.2, 0.9, 0.72), (0.0, 0.24, 1.66), mat="golem_moss", subdiv=2, jitter=0.14)
    b.tag = "UpperArm.L"
    b.cylinder(0.28, 0.08, 0.16, segs=10, center=(-0.44, 0.0, 1.82), rot=(0, -0.25, 0), mat="spore_cap_violet", bevel=0.03)
    b.cylinder(0.24, 0.12, 0.06, segs=10, center=(-0.44, 0.0, 1.73), rot=(0, -0.25, 0), mat="spore_gill_violet")
    b.tag = "UpperArm.R"
    b.cylinder(0.24, 0.07, 0.14, segs=10, center=(0.44, 0.0, 1.80), rot=(0, 0.22, 0), mat="spore_cap_cyan", bevel=0.03)
    b.cylinder(0.20, 0.10, 0.05, segs=10, center=(0.44, 0.0, 1.72), rot=(0, 0.22, 0), mat="spore_gill_cyan")

    # Right hand: massive gnarled mossy root-club studded with glowing cyan spore crystals!
    hx, hy, hz = sp["hand"]
    b.tag = "Hand.R"
    b.tapered_limb((hx, hy + 0.04, hz - 0.18), (hx + 0.04, hy - 0.26, hz + 0.88), 0.048, 0.14, segs=7, mat="bark_fir")
    for dx, dy, dz, sr in ((0.08, -0.28, 0.72, 0.09), (-0.06, -0.20, 0.84, 0.08), (0.04, -0.34, 0.56, 0.075)):
        b.rock_blob(sr, (0.85, 0.85, 1.35), (hx + dx, hy + dy, hz + dz), mat="spore_gill_cyan", subdiv=1, jitter=0.12, flatten_bottom=False)

    return b, sp, "heavy"


def build_enemy_barrow_archer():
    """Barrow Ruin Marksman — slender 2.02 m ancient hooded construct with rib-cuirass, cyan skull visor & runed warbow."""
    sp = default_humanoid_spec(height=2.02, shoulder_w=0.27, hip_x=0.15, torso_w=0.42, torso_d=0.25, arm_spread=0.12, bulky=0.96)
    b = CastBuilder("tervain_enemy_barrow_archer", seed=626)
    add_humanoid_base(
        b, sp,
        skin="iron_dark", pants="iron_dark", boots="iron_forged", boot_cuff="bronze_aged",
        tunic="iron_dark", skirt_mat="hegemony_plum", belt="bronze_aged", buckle="glow_rune",
        sleeve="iron_dark", forearm_mat="iron_forged", hand_mat="iron_forged", collar_mat="hegemony_plum",
        robe_length=0.42,
    )

    # Ribbed ancient iron cuirass & tattered Hegemony-plum hooded mantle
    b.tag = "Chest"
    for z in (1.28, 1.40, 1.52):
        b.box((0.40, 0.28, 0.048), (0.0, -0.01, z), mat="steel_blade", bevel=0.012)
    b.box((0.42, 0.07, 0.94), (0.0, 0.16, 1.12), rot=(0.08, 0, 0), mat="hegemony_plum", bevel=0.02, taper_top=0.80)
    # Quiver of glowing cyan-tipped arrows on back
    b.tapered_limb((-0.14, 0.20, 1.14), (0.14, 0.18, 1.58), 0.068, 0.082, segs=6, mat="iron_forged")
    for dx in (-0.03, 0.0, 0.03):
        b.tapered_limb((0.14 + dx, 0.18, 1.56), (0.20 + dx, 0.18, 1.74), 0.010, 0.010, segs=4, mat="oak_dark")
        b.rock_blob(0.024, (1, 1, 1.5), (0.20 + dx, 0.18, 1.75), mat="eye_cyan_glow", subdiv=1, jitter=0.02, flatten_bottom=False)

    # Hooded barrow skull-helm with glowing cyan rune-slit eyes
    cz, r = sp["head_c_z"], sp["head_r"]
    b.tag = "Head"
    b.cylinder(r * 0.92, r * 0.80, 0.32, segs=6, center=(0.0, 0.0, cz), mat="iron_forged", bevel=0.02)
    b.rock_blob(r * 1.18, (1.06, 1.12, 1.15), (0.0, 0.06, cz + 0.04), mat="hegemony_plum", subdiv=2, jitter=0.04, flatten_bottom=False)
    b.cylinder(r * 0.78, 0.03, 0.34, segs=6, center=(0.0, 0.24, cz + 0.14), rot=(-1.12, 0, 0), mat="hegemony_plum")
    b.box((0.20, 0.045, 0.045), (0.0, -r * 0.90, cz + 0.04), mat="eye_cyan_glow", bevel=0.004)

    # Left hand: angular runed iron warbow with glowing cyan string; Right hand: runed arrow
    hx, hy, hz = sp["hand"]
    b.tag = "Hand.L"
    bow_pts = [
        (-hx - 0.03, hy + 0.18, hz + 0.82),
        (-hx - 0.03, hy - 0.14, hz + 0.50),
        (-hx - 0.03, hy - 0.12, hz + 0.02),
        (-hx - 0.03, hy - 0.14, hz - 0.46),
        (-hx - 0.03, hy + 0.18, hz - 0.78),
    ]
    b.curved_tube(bow_pts, [0.016, 0.028, 0.035, 0.028, 0.016], segs=5, mat="steel_blade")
    b.tapered_limb((-hx - 0.03, hy + 0.18, hz + 0.82), (-hx - 0.03, hy + 0.18, hz - 0.78), 0.008, 0.008, segs=4, mat="eye_cyan_glow")
    b.tag = "Hand.R"
    b.tapered_limb((hx, hy + 0.18, hz - 0.04), (hx, hy - 0.52, hz + 0.12), 0.012, 0.012, segs=5, mat="iron_forged")
    b.tapered_limb((hx, hy - 0.52, hz + 0.12), (hx, hy - 0.64, hz + 0.15), 0.028, 0.004, segs=4, mat="eye_cyan_glow")

    return b, sp, "bow"


def build_enemy_moss_golem():
    """Ancient Catchment Stone Guardian (Mini-Boss) — 2.48 m monolith golem with cyan Accord runes & mossy crown."""
    sp = default_humanoid_spec(height=2.42, shoulder_w=0.48, hip_x=0.24, torso_w=0.82, torso_d=0.54, arm_spread=0.22, arm_fwd=-0.08, head_r=0.24, bulky=1.62)
    b = CastBuilder("tervain_enemy_moss_golem", seed=627)

    # Massive sculpted faceted stone pillar legs & feet
    for sign, side in ((-1, ".L"), (1, ".R")):
        x = sign * sp["hip_x"]
        b.tag = "Thigh" + side
        b.rock_blob(0.24, (0.95, 0.95, 1.45), (x, 0.0, 0.92), mat="golem_granite", subdiv=2, jitter=0.14, flatten_bottom=False)
        b.tag = "Shin" + side
        b.rock_blob(0.25, (1.02, 1.02, 1.45), (x, 0.0, 0.44), mat="golem_slate", subdiv=2, jitter=0.14, flatten_bottom=False)
        b.tag = "Foot" + side
        b.box((0.34, 0.46, 0.20), (x, -0.06, 0.10), mat="golem_granite", bevel=0.04)

    # Interlocking stone pelvis & monumental rune-carved boulder torso
    b.tag = "Pelvis"
    b.rock_blob(0.38, (1.15, 0.95, 0.85), (0.0, 0.0, 1.18), mat="golem_slate", subdiv=2, jitter=0.14, flatten_bottom=False)

    b.tag = "Chest"
    b.rock_blob(0.58, (1.26, 0.96, 1.12), (0.0, 0.0, 1.72), mat="golem_granite", subdiv=2, jitter=0.15, flatten_bottom=False)
    # Recessed dark-slate sigil plaque inlaid with a crisp diamond Accord rune core
    b.box((0.46, 0.10, 0.56), (0.0, -0.46, 1.72), mat="golem_slate", bevel=0.03)
    b.box((0.26, 0.10, 0.26), (0.0, -0.50, 1.74), rot=(0.0, math.pi * 0.25, 0.0), mat="glow_rune", bevel=0.012)
    b.box((0.06, 0.11, 0.46), (0.0, -0.505, 1.74), mat="glow_rune", bevel=0.008)
    # Lush cavern moss & tiny glowing cyan mushrooms sprouting on upper back!
    b.foliage_puff(0.42, (1.35, 0.95, 0.55), (0.0, 0.28, 2.20), mat="golem_moss", subdiv=2, jitter=0.15)
    for mx, my, mz, mr in ((-0.22, 0.34, 2.40, 0.14), (0.18, 0.28, 2.44, 0.12)):
        b.cylinder(0.03, 0.02, 0.18, segs=5, center=(mx, my, mz), mat="wool_cream")
        b.cylinder(mr, 0.03, 0.09, segs=7, center=(mx, my, mz + 0.10), mat="spore_gill_cyan")

    # Proud monolith stone head rising clearly above its boulder shoulders with glowing cyan eyes
    cz = sp["head_c_z"] + 0.22
    b.tag = "Head"
    b.box((0.42, 0.38, 0.46), (0.0, -0.08, cz), mat="golem_slate", bevel=0.06, taper_top=0.84)
    b.foliage_puff(0.24, (1.1, 1.0, 0.42), (0.0, 0.02, cz + 0.25), mat="golem_moss", subdiv=1, jitter=0.14)
    for sx in (-1, 1):
        b.box((0.095, 0.06, 0.055), (sx * 0.10, -0.26, cz + 0.03), mat="eye_cyan_glow", bevel=0.008)

    # Colossal stone shoulder monoliths, rune-joint forearms & crushing boulder fists!
    ex, ey, ez = sp["elbow"]
    hx, hy, hz = sp["hand"]
    for sign, side in ((-1, ".L"), (1, ".R")):
        b.tag = "UpperArm" + side
        b.rock_blob(0.32, (1.15, 1.0, 1.05), (sign * 0.62, 0.0, 1.98), mat="golem_granite", subdiv=2, jitter=0.16, flatten_bottom=False)
        b.foliage_puff(0.22, (1.1, 0.9, 0.45), (sign * 0.66, 0.04, 2.26), mat="golem_moss", subdiv=1, jitter=0.14)
        b.tapered_limb((sign * 0.56, 0.0, 1.86), (sign * ex, ey, ez), 0.19, 0.16, segs=6, mat="golem_slate")
        b.tag = "Forearm" + side
        b.rock_blob(0.24, (0.95, 0.98, 1.48), (sign * (ex + hx) * 0.5, (ey + hy) * 0.5, (ez + hz) * 0.52),
                    mat="golem_granite", subdiv=2, jitter=0.14, flatten_bottom=False)
        # Glowing cyan rune band wrapping forearm
        b.cylinder(0.20, 0.20, 0.075, segs=6, center=(sign * (ex + hx) * 0.5, (ey + hy) * 0.5, (ez + hz) * 0.56), mat="glow_rune")
        b.tag = "Hand" + side
        b.box((0.32, 0.34, 0.34), (sign * hx, hy - 0.04, hz), mat="golem_slate", bevel=0.055)

    return b, sp, "heavy"


ENEMY_BUILDERS = [
    ("enemies", "tervain_enemy_marcher_levy", "Humanoid Enemy (Spearman)",
     "Marcher Coalition levy soldier in conical kettle helm and plum brigandine with buckler and iron halberd",
     build_enemy_marcher_levy),
    ("enemies", "tervain_enemy_road_brigand", "Humanoid Enemy (Skirmisher)",
     "Alder Basin masked highwayman in patched cloak and spiked leather guard dual-wielding cleaver and dirk",
     build_enemy_road_brigand),
    ("enemies", "tervain_enemy_ash_zealot", "Humanoid Enemy (Zealot)",
     "Ash Witness Absolutist flame-bearer in soot cowl and brass half-mask wielding a blazing iron ember censer-mace",
     build_enemy_ash_zealot),
    ("enemies", "tervain_enemy_mire_stalker", "Quadruped Beast (15-bone rig)",
     "Deepwood Thorn-Wolf predator with jagged slate mane, glowing amber eyes, ivory fangs, and full quadruped animation rig",
     build_enemy_mire_stalker),
    ("enemies", "tervain_enemy_spore_brute", "Grotto Monster (Heavy)",
     "Hulking 2.22 m Under-Spring Myconid Spore-Brute with glowing cyan radial-gill mushroom crown, violet pauldrons, and crystal club",
     build_enemy_spore_brute),
    ("enemies", "tervain_enemy_barrow_archer", "Ruin Enemy (Ranged)",
     "Slender 2.02 m Barrow Ruin marksman in iron rib-cuirass and hooded cyan skull visor drawing a runed iron warbow",
     build_enemy_barrow_archer),
    ("enemies", "tervain_enemy_moss_golem", "Mini-Boss (Colossal)",
     "2.42 m Ancient Catchment Stone Guardian of interlocking granite boulders inlaid with glowing cyan Accord runes and mossy crown",
     build_enemy_moss_golem),
]
