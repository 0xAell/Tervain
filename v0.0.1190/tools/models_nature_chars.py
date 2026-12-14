"""Categories 4 & 5: Five stylized BitCraft flora/terrain models + three single-player RPG characters/foes."""

import math
from kit import ModelBuilder, SMALL_HEX_OUTER_RADIUS


# ---------------------------------------------------------------------------
# Category 4: Stylized BitCraft-Style Flora & Terrain Features (5)
# ---------------------------------------------------------------------------

def build_silver_fir():
    """Tall Deepwood stylized conifer with flared roots & six sculpted hexagonal whorls (1-hex)."""
    b = ModelBuilder("tervain_silver_fir", seed=401)

    # Flared trunk & mossy root buttresses (-0.20 m skirt)
    b.cylinder(0.42, 0.08, 6.20, segs=7, center=(0, 0, 2.95), mat="bark_fir")
    for i in range(5):
        a = (2.0 * math.pi * i) / 5.0 + 0.2
        b.tapered_limb((math.cos(a) * 0.72, math.sin(a) * 0.72, -0.15),
                       (math.cos(a) * 0.22, math.sin(a) * 0.22, 0.75), 0.14, 0.16, segs=5, mat="bark_fir")

    # Six tiered asymmetric scalloped needle whorls
    tiers = [
        (1.95, 1.45, 2.05, 0.34, "foliage_fir"),
        (2.90, 1.38, 1.78, 0.28, "foliage_fir"),
        (3.82, 1.28, 1.50, 0.24, "foliage_fir_hi"),
        (4.68, 1.18, 1.22, 0.20, "foliage_fir"),
        (5.48, 1.08, 0.92, 0.16, "foliage_fir_hi"),
        (6.22, 1.15, 0.58, 0.10, "foliage_fir_hi"),
    ]
    for i, (tz, th, tr, droop, mat) in enumerate(tiers):
        b.conifer_whorl(tr, th, lobes=7 if i < 4 else 5,
                        center=(math.cos(i) * 0.05, math.sin(i) * 0.05, tz),
                        rot_z=i * 0.55, mat=mat, droop=droop)
    return b.build_object()


def build_coastal_birch():
    """Deepwood silver-birch with banded pale bark, twin limbs, and fluffy BitCraft foliage puffs (1-hex)."""
    b = ModelBuilder("tervain_coastal_birch", seed=402)

    # Slightly sinuous pale birch trunk
    p0 = (0.0, 0.0, -0.15)
    p1 = (0.08, -0.04, 1.45)
    p2 = (-0.06, 0.06, 2.95)
    b.tapered_limb(p0, p1, 0.26, 0.21, segs=7, mat="bark_birch")
    b.tapered_limb(p1, p2, 0.21, 0.16, segs=7, mat="bark_birch")
    # Iconic dark horizontal birch bark bands
    for bz in (0.45, 1.12, 1.88, 2.48):
        bx = 0.04 if bz < 1.5 else -0.02
        b.cylinder(0.22, 0.22, 0.07, segs=7, center=(bx, 0.0, bz), mat="bark_band")

    # Graceful forked upper limbs
    limbs = [
        (p2, (-0.95, -0.45, 4.35), 0.14, 0.07),
        (p2, (0.88, 0.42, 4.45), 0.14, 0.07),
        (p2, (0.05, -0.58, 4.72), 0.12, 0.06),
        ((-0.48, -0.22, 3.65), (-0.75, 0.58, 4.30), 0.09, 0.05),
    ]
    for a, c, r0, r1 in limbs:
        b.tapered_limb(a, c, r0, r1, segs=6, mat="bark_birch")

    # Eight overlapping billowing golden-green BitCraft canopy puffs
    puffs = [
        ((-0.95, -0.48, 4.65), 1.02, (1.12, 0.96, 0.82), "foliage_birch"),
        ((0.92, 0.45, 4.78), 1.05, (1.08, 1.02, 0.84), "foliage_birch"),
        ((0.08, -0.55, 5.15), 1.10, (1.05, 0.98, 0.88), "foliage_oak"),
        ((-0.72, 0.62, 4.55), 0.88, (1.02, 1.05, 0.78), "foliage_birch"),
        ((0.55, -0.82, 4.35), 0.82, (1.0, 0.95, 0.76), "foliage_oak"),
        ((-0.18, 0.28, 5.65), 0.98, (1.08, 1.04, 0.86), "foliage_birch"),
        ((0.68, 0.95, 4.25), 0.74, (1.0, 1.0, 0.74), "foliage_birch"),
    ]
    for pos, rad, sc, mat in puffs:
        b.foliage_puff(rad, scale=sc, center=pos, mat=mat, subdiv=2, jitter=0.13)
    return b.build_object()


def build_ancient_oak():
    """Broad Alder Basin landmark oak with gnarled roots, mossy boulder, and sculpted cloud canopy (3-hex)."""
    b = ModelBuilder("tervain_ancient_oak", seed=403)

    # Gnarled flared oak trunk + 6 gripping root buttresses + nestled mossy boulder
    b.cylinder(0.76, 0.52, 2.75, segs=8, center=(0, 0, 1.25), mat="bark_fir")
    for i in range(6):
        a = (2.0 * math.pi * i) / 6.0
        b.tapered_limb((math.cos(a) * 1.38, math.sin(a) * 1.38, -0.18),
                       (math.cos(a) * 0.44, math.sin(a) * 0.44, 0.95), 0.22, 0.28, segs=5, mat="bark_fir")
    b.rock_blob(0.68, scale=(1.2, 0.95, 0.68), center=(1.05, -0.68, 0.26), mat="stone_mid", subdiv=1)
    b.foliage_puff(0.45, scale=(1.2, 0.9, 0.45), center=(1.02, -0.65, 0.64), mat="foliage_moss", subdiv=1)

    # Five spreading heavy primary boughs
    boughs = [
        ((0.0, 0.0, 2.45), (-1.95, -0.85, 4.35), 0.34, 0.16),
        ((0.0, 0.0, 2.45), (1.92, -0.78, 4.28), 0.34, 0.16),
        ((0.0, 0.0, 2.50), (-1.28, 1.65, 4.55), 0.32, 0.15),
        ((0.0, 0.0, 2.50), (1.42, 1.55, 4.48), 0.32, 0.15),
        ((0.0, 0.0, 2.55), (0.08, -0.18, 5.25), 0.30, 0.16),
    ]
    for p0, p1, r0, r1 in boughs:
        b.tapered_limb(p0, p1, r0, r1, segs=6, mat="bark_fir")

    # Eleven sculpted billowing multi-tone foliage clouds
    clouds = [
        ((-2.05, -0.92, 4.75), 1.48, (1.15, 1.02, 0.80), "foliage_oak"),
        ((2.05, -0.85, 4.68), 1.46, (1.15, 1.02, 0.80), "foliage_oak"),
        ((-1.38, 1.72, 4.95), 1.45, (1.08, 1.12, 0.82), "foliage_fir_hi"),
        ((1.50, 1.65, 4.88), 1.42, (1.10, 1.08, 0.82), "foliage_oak"),
        ((0.05, -1.55, 4.72), 1.32, (1.18, 0.96, 0.78), "foliage_fir_hi"),
        ((0.0, 0.15, 5.85), 1.68, (1.16, 1.14, 0.86), "foliage_oak"),
        ((-1.15, -0.12, 5.62), 1.32, (1.08, 1.05, 0.84), "foliage_fir_hi"),
        ((1.22, 0.25, 5.58), 1.30, (1.08, 1.05, 0.84), "foliage_birch"),
        ((-0.18, 1.38, 5.65), 1.24, (1.10, 1.02, 0.82), "foliage_oak"),
        ((0.12, -0.15, 6.72), 1.18, (1.10, 1.06, 0.82), "foliage_birch"),
    ]
    for pos, rad, sc, mat in clouds:
        b.foliage_puff(rad, scale=sc, center=pos, mat=mat, subdiv=2, jitter=0.14)
    return b.build_object()


def build_schist_outcrop():
    """Stepped coastal schist & quarry rock formation with faceted bedding ledges & quartz veins (1-hex)."""
    b = ModelBuilder("tervain_schist_outcrop", seed=404)

    # Sculpted faceted stepped schist boulders & slanted rocky ledges (-0.25 m skirt)
    rocks = [
        (1.25, (1.18, 0.92, 1.38), (0.36, -0.10, 0.82), (0.08, -0.24, 0.18), "schist_blue", 2),
        (1.08, (1.28, 0.96, 0.96), (-0.68, 0.28, 0.52), (0.12, -0.28, -0.22), "stone_mid", 2),
        (0.88, (1.20, 0.88, 0.72), (-1.28, -0.45, 0.34), (-0.06, -0.22, 0.34), "stone_dark", 1),
        (0.92, (1.15, 1.02, 0.76), (0.42, 0.98, 0.38), (0.05, -0.20, -0.42), "schist_blue", 1),
        (0.76, (1.18, 0.90, 0.62), (1.38, -0.35, 0.28), (-0.10, -0.18, 0.45), "stone_light", 1),
        (0.68, (1.25, 0.95, 0.48), (-0.42, -1.02, 0.22), (0.10, -0.16, -0.12), "stone_mid", 1),
    ]
    for rad, sc, pos, rot, mat, sub in rocks:
        b.rock_blob(rad, scale=sc, center=pos, rot=rot, mat=mat, subdiv=sub, jitter=0.22)

    # Embedded gleaming quartz/ore mineral crystal cluster jutting from the cliff face
    veins = [
        ((0.46, -0.98, 0.98), (0.58, -0.22, 0.15), 0.15, 0.62),
        ((0.76, -0.88, 0.86), (0.64, 0.08, -0.22), 0.12, 0.48),
        ((0.24, -1.04, 0.82), (0.48, -0.38, 0.25), 0.10, 0.38),
        ((-0.72, -0.64, 0.72), (0.42, 0.34, 0.12), 0.12, 0.46),
    ]
    for pos, rot, r, h in veins:
        b.cylinder(r, 0.02, h, segs=5, center=pos, rot=rot, mat="quartz_vein")

    # Moss cushions nestled along the stepped rock shoulders
    for mx, my, mz, mr in ((-0.65, 0.30, 1.24, 0.46), (0.40, 0.95, 0.92, 0.40), (-1.22, -0.42, 0.84, 0.36)):
        b.foliage_puff(mr, scale=(1.25, 0.95, 0.36), center=(mx, my, mz), mat="foliage_moss", subdiv=1)
    return b.build_object()


def build_hex_plinth_garden():
    """Exact BitCraft SmallHexTile (OUTER_RADIUS = 3.333 m) terraced herb & rain-barrel hex tile (1-hex)."""
    b = ModelBuilder("tervain_hex_plinth_garden", seed=405)

    # Exact BitCraft SmallHexTile outer radius = 3.3333 m (inset slightly to 3.12 m so adjacent hexes kiss cleanly)
    tile_r = SMALL_HEX_OUTER_RADIUS * 0.94
    # Dry-stone hexagonal terrace skirt (-0.35 m to +0.28 m)
    b.hex_prism(tile_r, 0.63, center=(0, 0, -0.035), mat="stone_dark", bevel=0.05, taper_top=0.98)
    b.hex_prism(tile_r * 0.92, 0.12, center=(0, 0, 0.26), mat="soil_earth", bevel=0.02)

    # Six beveled perimeter stone curb blocks around the hex edge (leaving front -Y entrance gap)
    curb_r = tile_r * 0.84
    for i in range(6):
        if i == 4:  # Open walkway side
            continue
        ang = (2.0 * math.pi * i) / 6.0 + math.pi / 6.0
        nx, ny = math.cos(ang), math.sin(ang)
        b.box((1.35, 0.34, 0.36), center=(nx * curb_r, ny * curb_r, 0.44),
              rot=(0, 0, ang + math.pi * 0.5), mat="stone_light" if i % 2 == 0 else "stone_mid", bevel=0.03)

    # Stepping flagstones across the garden
    for fx, fy in ((0.0, -1.85), (0.18, -1.05), (-0.15, -0.25), (0.22, 0.58)):
        b.hex_prism(0.36, 0.08, center=(fx, fy, 0.33), mat="stone_light", bevel=0.015)

    # Wooden rain barrel + carved stone watering trough
    b.barrel((-1.32, 0.82, 0.68), radius=0.34, height=0.80)
    b.cylinder(0.29, 0.29, 0.06, segs=10, center=(-1.32, 0.82, 1.07), mat="water_teal")
    b.box((1.18, 0.56, 0.46), center=(1.05, 0.72, 0.54), rot=(0, 0, -0.35), mat="stone_mid", bevel=0.03)
    b.box((0.96, 0.36, 0.10), center=(1.05, 0.72, 0.74), rot=(0, 0, -0.35), mat="water_teal", bevel=0.01)

    # Glowing sanctuary shelf-mushrooms & stylized fern frond rosettes
    for mx, my, mh, mr in ((-1.15, -0.58, 0.34, 0.22), (-1.42, -0.35, 0.24, 0.16), (-0.98, -0.82, 0.20, 0.14)):
        b.cylinder(mr * 0.26, mr * 0.20, mh, segs=6, center=(mx, my, 0.30 + mh * 0.5), mat="cloth_canvas")
        b.cylinder(mr, mr * 0.35, mh * 0.38, segs=7, center=(mx, my, 0.30 + mh), mat="glow_rune", bevel=0.015)

    for fx, fy in ((1.15, -0.72), (-0.42, 1.42), (0.62, 1.48)):
        for j in range(6):
            a = (2.0 * math.pi * j) / 6.0
            b.box((0.55, 0.14, 0.04), center=(fx + math.cos(a) * 0.24, fy + math.sin(a) * 0.24, 0.48),
                  rot=(0, -0.42, a), mat="foliage_fern", bevel=0.008)
    return b.build_object()


# ---------------------------------------------------------------------------
# Category 5: Single-Player RPG Characters & Foes (Stylized Silhouettes) (3)
# ---------------------------------------------------------------------------

def build_wanderer_hero(builder=ModelBuilder):
    """Stylized BitCraft-proportioned Tervain Wanderer protagonist in A-pose (1.82 m)."""
    b = builder("tervain_wanderer_hero", seed=501)

    # Sturdy cuffed leather travel boots & greaves
    for sx in (-0.16, 0.16):
        b.box((0.15, 0.26, 0.11), center=(sx, -0.04, 0.055), mat="leather_brown", bevel=0.025)
        b.cylinder(0.085, 0.095, 0.42, segs=8, center=(sx, 0.0, 0.30), mat="leather_brown", bevel=0.015)
        b.cylinder(0.105, 0.105, 0.07, segs=8, center=(sx, 0.0, 0.49), mat="oak_warm", bevel=0.01)
        b.cylinder(0.095, 0.11, 0.38, segs=8, center=(sx, 0.0, 0.68), mat="oak_dark")

    # Belted ranger tunic skirt + chest torso + brass belt buckle
    b.cylinder(0.24, 0.19, 0.36, segs=8, center=(0, 0, 0.88), mat="cloak_teal", bevel=0.02)
    b.box((0.44, 0.27, 0.54), center=(0, 0, 1.24), mat="leather_brown", bevel=0.05, taper_top=1.10)
    b.box((0.46, 0.29, 0.09), center=(0, 0, 0.99), mat="oak_dark", bevel=0.015)
    b.box((0.11, 0.05, 0.10), center=(0, -0.16, 0.99), mat="gold_crest", bevel=0.01)

    # Draped hooded travel cloak mantle + shoulder pauldrons
    b.cylinder(0.32, 0.24, 0.24, segs=8, center=(0, 0.02, 1.44), mat="cloak_teal", bevel=0.03)
    b.box((0.46, 0.09, 0.92), center=(0, 0.19, 0.98), rot=(0.08, 0, 0), mat="cloak_teal", bevel=0.025, taper_top=0.82)
    for sx in (-0.30, 0.30):
        b.rock_blob(0.13, scale=(1.1, 1.0, 0.85), center=(sx, 0.0, 1.44), mat="leather_brown", subdiv=1, jitter=0.04)

    # A-pose arms with cuffed gauntlets
    for sx in (-1, 1):
        b.tapered_limb((sx * 0.29, 0.0, 1.40), (sx * 0.48, -0.02, 1.08), 0.078, 0.064, segs=7, mat="oak_warm")
        b.tapered_limb((sx * 0.48, -0.02, 1.08), (sx * 0.62, -0.04, 0.82), 0.066, 0.052, segs=7, mat="leather_brown")
        b.rock_blob(0.058, scale=(0.9, 1.0, 1.15), center=(sx * 0.65, -0.05, 0.77), mat="skin_warm", subdiv=1, jitter=0.03)

    # Stylized sculpted face clearly framed inside an open-front Ranger hood cowl
    b.rock_blob(0.145, scale=(0.94, 0.98, 1.12), center=(0, -0.045, 1.66), mat="skin_warm", subdiv=2, jitter=0.02, flatten_bottom=False)
    # Hood crown, back cowl, and cheek flaps framing the face openly
    b.rock_blob(0.165, scale=(1.04, 1.02, 1.08), center=(0, 0.07, 1.70), mat="cloak_teal", subdiv=2, jitter=0.04, flatten_bottom=False)
    b.box((0.34, 0.22, 0.08), center=(0, -0.02, 1.80), rot=(0.18, 0, 0), mat="cloak_teal", bevel=0.025)
    for sx in (-0.155, 0.155):
        b.box((0.06, 0.22, 0.28), center=(sx, -0.01, 1.64), mat="cloak_teal", bevel=0.02)
    b.cylinder(0.11, 0.02, 0.28, segs=6, center=(0, 0.22, 1.73), rot=(-1.15, 0, 0), mat="cloak_teal")

    # Travel backpack with rolled ochre bedroll + steel sword in left hip scabbard
    b.box((0.32, 0.18, 0.40), center=(0, 0.26, 1.24), mat="leather_brown", bevel=0.03)
    b.cylinder(0.085, 0.085, 0.36, segs=8, center=(0, 0.28, 1.49), rot=(0, math.pi * 0.5, 0), mat="cloth_ochre")
    b.tapered_limb((-0.26, -0.04, 0.96), (-0.36, 0.32, 0.30), 0.042, 0.026, segs=5, mat="oak_dark")
    b.tapered_limb((-0.25, -0.08, 1.00), (-0.21, -0.22, 1.24), 0.024, 0.022, segs=5, mat="leather_brown")
    b.box((0.18, 0.04, 0.04), center=(-0.24, -0.10, 1.02), rot=(0, 0.35, 0.30), mat="gold_crest", bevel=0.005)
    return b.build_object(ground_offset=0.0)


def build_thornback_boar():
    """Tervain's signature hostile wildlife: chunky bristling Thornback boar with ivory tusks (1-hex)."""
    b = ModelBuilder("tervain_thornback_boar", seed=502)

    # Powerful barrel chest + sloped muscular hindquarters (facing -Y)
    b.rock_blob(0.46, scale=(0.86, 1.18, 0.96), center=(0, -0.16, 0.62), mat="boar_hide", subdiv=2, jitter=0.08, flatten_bottom=False)
    b.rock_blob(0.39, scale=(0.82, 1.08, 0.88), center=(0, 0.36, 0.56), mat="boar_hide", subdiv=2, jitter=0.08, flatten_bottom=False)
    # Bristling hunched shoulder mane
    b.rock_blob(0.34, scale=(0.74, 0.95, 0.85), center=(0, -0.26, 0.86), mat="boar_bristle", subdiv=1, jitter=0.14)

    # Faceted head, wedge snout, tufted ears, and curved ivory tusks
    b.rock_blob(0.28, scale=(0.88, 1.12, 0.86), center=(0, -0.68, 0.60), mat="boar_hide", subdiv=1, jitter=0.08, flatten_bottom=False)
    b.cylinder(0.16, 0.11, 0.34, segs=6, center=(0, -0.96, 0.52), rot=(math.pi * 0.56, 0, 0), mat="boar_bristle", bevel=0.015)
    for sx in (-1, 1):
        # Tufted ears
        b.box((0.06, 0.14, 0.18), center=(sx * 0.22, -0.58, 0.82), rot=(-0.25, sx * 0.35, 0), mat="boar_bristle", bevel=0.01)
        # Dramatic curved ivory tusks
        b.tapered_limb((sx * 0.12, -0.88, 0.48), (sx * 0.24, -1.04, 0.62), 0.042, 0.022, segs=5, mat="ivory_tusk")
        b.tapered_limb((sx * 0.24, -1.04, 0.62), (sx * 0.22, -1.02, 0.78), 0.022, 0.005, segs=5, mat="ivory_tusk")
        # Glowing fierce amber eyes
        b.rock_blob(0.032, center=(sx * 0.18, -0.78, 0.68), mat="glow_amber", subdiv=1, jitter=0.0)

    # Four stout legs with dark cloven hooves
    legs = [
        (-0.24, -0.34, 0.50), (0.24, -0.34, 0.50),
        (-0.22, 0.44, 0.46), (0.22, 0.44, 0.46),
    ]
    for lx, ly, lz in legs:
        b.tapered_limb((lx, ly, lz), (lx * 1.05, ly, 0.08), 0.105, 0.062, segs=6, mat="boar_hide")
        b.cylinder(0.068, 0.060, 0.10, segs=6, center=(lx * 1.05, ly, 0.05), mat="charred_wood")

    # Seven jagged Thornback dorsal spine-thorns cresting the ridge!
    for i in range(7):
        ty = -0.46 + i * 0.16
        tz = 0.96 - abs(i - 2) * 0.05
        h = 0.36 - abs(i - 2) * 0.04
        b.cylinder(0.065, 0.008, h, segs=5, center=(0, ty, tz + h * 0.35),
                   rot=(-0.38 - i * 0.06, 0, 0), mat="ivory_tusk" if i % 2 == 0 else "boar_bristle")
    # Tufted tail
    b.tapered_limb((0, 0.74, 0.58), (0, 0.94, 0.42), 0.035, 0.018, segs=5, mat="boar_bristle")
    return b.build_object(ground_offset=0.0)


def build_barrow_sentinel(builder=ModelBuilder):
    """Tervain's Barrow Knight / Ruin Guardian enemy with greathelm, kite shield & runed broadsword (2.12 m)."""
    b = builder("tervain_barrow_sentinel", seed=503)

    # Heavy plated iron boots & articulated greaves
    for sx in (-0.20, 0.20):
        b.box((0.18, 0.30, 0.13), center=(sx, -0.04, 0.065), mat="iron_forged", bevel=0.025)
        b.cylinder(0.10, 0.115, 0.48, segs=7, center=(sx, 0.0, 0.34), mat="iron_forged", bevel=0.015)
        b.rock_blob(0.11, scale=(1.0, 1.1, 1.0), center=(sx, -0.03, 0.58), mat="steel_blade", subdiv=1, jitter=0.04)
        b.cylinder(0.11, 0.13, 0.44, segs=7, center=(sx, 0.0, 0.80), mat="iron_forged")

    # Tattered Hegemony-plum surcoat tabard, sculpted tapered cuirass & armored gorget
    b.box((0.40, 0.32, 0.62), center=(0, 0, 0.94), mat="hegemony_plum", bevel=0.025, taper_top=0.84)
    b.box((0.56, 0.34, 0.56), center=(0, 0, 1.40), mat="iron_forged", bevel=0.07, taper_top=1.18)
    b.box((0.44, 0.38, 0.34), center=(0, -0.03, 1.48), mat="steel_blade", bevel=0.05, taper_top=1.12)
    b.cylinder(0.22, 0.18, 0.14, segs=8, center=(0, 0, 1.72), mat="bronze_aged", bevel=0.02)
    b.box((0.54, 0.38, 0.10), center=(0, 0, 1.10), mat="bronze_aged", bevel=0.015)

    # Fluted layered shoulder pauldrons + gauntleted arms
    for sx in (-1, 1):
        b.rock_blob(0.20, scale=(1.15, 1.05, 0.85), center=(sx * 0.42, 0.0, 1.68), mat="steel_blade", subdiv=1, jitter=0.06)
        b.box((0.16, 0.16, 0.34), center=(sx * 0.44, -0.02, 1.40), rot=(0, sx * 0.12, 0), mat="iron_forged", bevel=0.02)
        b.box((0.15, 0.15, 0.34), center=(sx * 0.48, -0.16, 1.08), rot=(0.45, sx * 0.08, 0), mat="steel_blade", bevel=0.02)

    # Crested faceted iron greathelm with luminous cyan visor slit
    b.cylinder(0.17, 0.15, 0.34, segs=6, center=(0, 0, 1.94), mat="steel_blade", bevel=0.02)
    b.box((0.24, 0.05, 0.055), center=(0, -0.145, 1.95), mat="glow_rune", bevel=0.005)
    # Notched helm crest ridge
    b.box((0.06, 0.34, 0.16), center=(0, 0.02, 2.12), mat="bronze_aged", bevel=0.012)

    # Braced kiteshield on left arm with burnished gold chevron
    sh_c = (-0.58, -0.26, 1.04)
    sh_r = (0.08, 0.0, -0.42)
    b.box((0.58, 0.08, 0.88), center=sh_c, rot=sh_r, mat="iron_forged", bevel=0.025, taper_top=1.22)
    b.box((0.46, 0.10, 0.72), center=sh_c, rot=sh_r, mat="hegemony_plum", bevel=0.015, taper_top=1.20)
    b.box((0.12, 0.12, 0.66), center=sh_c, rot=sh_r, mat="gold_crest", bevel=0.01)

    # Runed broadsword gripped cleanly in the right gauntlet
    sw_x, sw_y = 0.49, -0.24
    b.cylinder(0.032, 0.032, 0.34, segs=6, center=(sw_x, sw_y, 1.02), mat="leather_brown")
    b.cylinder(0.052, 0.042, 0.08, segs=6, center=(sw_x, sw_y, 0.84), mat="gold_crest")
    b.box((0.36, 0.06, 0.07), center=(sw_x, sw_y, 1.18), mat="bronze_aged", bevel=0.012)
    b.box((0.14, 0.045, 1.14), center=(sw_x, sw_y, 1.76), mat="steel_blade", bevel=0.01, taper_top=0.42)
    b.box((0.045, 0.055, 0.76), center=(sw_x, sw_y, 1.68), mat="glow_rune", bevel=0.004)
    return b.build_object(ground_offset=0.0)


NATURE_CHAR_BUILDERS = [
    ("nature", "tervain_silver_fir", "1-hex", "Tall Deepwood conifer with flared roots and six tiered scalloped needle whorls.", build_silver_fir),
    ("nature", "tervain_coastal_birch", "1-hex", "Silver-birch with banded pale bark, forked limbs, and billowing golden-green BitCraft canopy puffs.", build_coastal_birch),
    ("nature", "tervain_ancient_oak", "3-hex", "Broad Alder Basin landmark oak with gnarled roots, mossy boulder, and multi-tone cloud canopy.", build_ancient_oak),
    ("nature", "tervain_schist_outcrop", "1-hex", "Stepped coastal schist outcrop with slanted bedding planes, embedded mineral quartz veins, and moss caps.", build_schist_outcrop),
    ("nature", "tervain_hex_plinth_garden", "1-hex", "Exact BitCraft SmallHexTile (R=3.333 m) terraced herb & rain-barrel garden calibration hex with glowing mushrooms.", build_hex_plinth_garden),
    ("characters", "tervain_wanderer_hero", "character", "Stylized 1.82 m BitCraft-proportioned Tervain Wanderer hero in A-pose with hooded cloak, pack, and scabbard.", build_wanderer_hero),
    ("characters", "tervain_thornback_boar", "creature", "Chunky stylized Thornback wild boar foe with curved ivory tusks and seven jagged dorsal spine-thorns.", build_thornback_boar),
    ("characters", "tervain_barrow_sentinel", "creature", "Imposing 2.12 m Barrow Knight sentinel with greathelm, glowing cyan visor, kite shield, and runed broadsword.", build_barrow_sentinel),
]
