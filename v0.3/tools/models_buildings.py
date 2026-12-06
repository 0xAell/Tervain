"""Category 1: Six single-player RPG buildings & landmarks for Tervain 0.3 (BitCraft hex-aligned)."""

import math
from kit import ModelBuilder, SMALL_HEX_OUTER_RADIUS


def build_cottage_rillford():
    """Rillford timber-framed village cottage on a stepped masonry foundation skirt (7-hex)."""
    b = ModelBuilder("tervain_cottage_rillford", seed=101)

    # Stepped masonry plinth with -0.35 m anti-float skirt for terraced hex ground
    b.box((6.2, 5.2, 0.95), center=(0, 0, 0.125), mat="stone_dark", bevel=0.05, taper_top=0.97)
    b.box((5.9, 4.9, 0.28), center=(0, 0, 0.68), mat="stone_light", bevel=0.04)

    # Main plastered walls
    b.box((5.4, 4.5, 2.55), center=(0, 0, 2.05), mat="plaster_cream", bevel=0.03)

    # Exposed corner timber posts, horizontal sill/plate beams, and diagonal half-timber braces
    for sx in (-2.72, 2.72):
        for sy in (-2.26, 2.26):
            b.box((0.26, 0.26, 2.65), center=(sx, sy, 2.08), mat="oak_dark", bevel=0.025)
    for sy in (-2.28, 2.28):
        b.box((5.62, 0.22, 0.22), center=(0, sy, 0.90), mat="oak_dark", bevel=0.02)
        b.box((5.62, 0.22, 0.24), center=(0, sy, 3.28), mat="oak_dark", bevel=0.02)
        for mx in (-1.05, 1.05):
            b.box((0.18, 0.20, 2.45), center=(mx, sy, 2.08), mat="oak_warm", bevel=0.015)
        # Diagonal timber knee braces
        b.tapered_limb((-2.65, sy, 1.05), (-1.15, sy, 3.20), 0.08, 0.08, segs=4, mat="oak_warm")
        b.tapered_limb((2.65, sy, 1.05), (1.15, sy, 3.20), 0.08, 0.08, segs=4, mat="oak_warm")
    for sx in (-2.74, 2.74):
        b.box((0.22, 4.68, 0.22), center=(sx, 0, 0.90), mat="oak_dark", bevel=0.02)
        b.box((0.22, 4.68, 0.24), center=(sx, 0, 3.28), mat="oak_dark", bevel=0.02)

    # Steep gabled cedar-shingle roof with chunky overhanging eaves
    b.gable_roof(5.4, 4.5, ridge_h=2.35, eave_drop=0.28, overhang_x=0.55, overhang_y=0.55,
                 thickness=0.18, center=(0, 0, 3.30), mat="roof_cedar", ridge_mat="oak_dark")

    # Recessed front oak doorway, stone steps, timber porch hood, and warm glowing lantern
    b.box((1.55, 1.05, 0.72), center=(0, -2.75, 0.02), mat="stone_mid", bevel=0.04)
    b.box((1.35, 0.60, 0.34), center=(0, -3.28, -0.16), mat="stone_light", bevel=0.03)
    b.box((1.12, 0.18, 2.02), center=(0, -2.26, 1.82), mat="oak_warm", bevel=0.02)
    b.box((1.28, 0.26, 0.16), center=(0, -2.30, 2.86), mat="oak_dark", bevel=0.02)
    # Porch canopy posts + slanted timber roof
    for sx in (-0.72, 0.72):
        b.box((0.14, 0.14, 2.15), center=(sx, -3.10, 1.48), mat="oak_dark", bevel=0.015)
    b.box((1.88, 1.15, 0.14), center=(0, -2.74, 2.72), rot=(0.30, 0, 0), mat="roof_cedar", bevel=0.02)
    b.lantern((0.72, -3.12, 2.28), scale=0.85)

    # Mullioned shuttered warm-lit windows on front and side walls
    for wx in (-1.82, 1.82):
        b.box((0.78, 0.16, 0.88), center=(wx, -2.27, 2.08), mat="window_warm", bevel=0.01)
        b.box((0.92, 0.22, 0.11), center=(wx, -2.32, 1.62), mat="oak_dark", bevel=0.015)
        b.box((0.92, 0.22, 0.11), center=(wx, -2.32, 2.54), mat="oak_dark", bevel=0.015)
        b.box((0.08, 0.20, 0.88), center=(wx, -2.30, 2.08), mat="oak_dark", bevel=0.005)
        b.box((0.78, 0.20, 0.08), center=(wx, -2.30, 2.08), mat="oak_dark", bevel=0.005)
        for sh in (-0.50, 0.50):
            b.box((0.24, 0.08, 0.86), center=(wx + sh, -2.31, 2.08), mat="roof_slate", bevel=0.01)

    for wy in (-0.95, 0.95):
        b.box((0.16, 0.80, 0.86), center=(-2.73, wy, 2.08), mat="window_warm", bevel=0.01)
        b.box((0.22, 0.96, 0.12), center=(-2.76, wy, 1.63), mat="oak_dark", bevel=0.015)

    # Grounded hearth and corbelled stone courses put the vertical flue beyond the cedar eave.
    # The eave's fascia ends before x=3.35. The flue's wallward face starts at x=3.39.
    b.box((1.13, 1.32, 1.98), center=(3.11, 0.35, 0.64), mat="stone_mid", bevel=0.04)
    b.box((0.98, 1.17, 0.37), center=(3.18, 0.35, 1.80), mat="stone_mid", bevel=0.025)
    b.box((0.78, 1.00, 0.33), center=(3.28, 0.35, 2.13), mat="stone_light", bevel=0.025)
    b.box((0.58, 0.86, 0.26), center=(3.38, 0.35, 2.41), mat="stone_mid", bevel=0.02)
    b.box((0.28, 0.72, 3.31), center=(3.53, 0.35, 4.16), mat="stone_light", bevel=0.02)
    b.box((0.36, 0.93, 0.20), center=(3.53, 0.35, 5.89), mat="stone_dark", bevel=0.02)
    for dy in (-0.22, 0.22):
        b.cylinder(0.135, 0.11, 0.42, segs=7, center=(3.53, 0.35 + dy, 6.20), mat="clay_terracotta", bevel=0.015)

    # Stacked firewood lean-to on west wall + supply barrel
    for row in range(3):
        for col in range(4 - row % 2):
            ly = -0.55 + col * 0.24 + (row % 2) * 0.11
            b.cylinder(0.11, 0.11, 0.66, segs=6, center=(-3.12, ly, 0.65 + row * 0.20),
                       rot=(0, math.pi * 0.5, 0), mat="bark_fir")
    b.barrel((-3.25, -1.70, 0.36))
    return b.build_object()


def build_watermill():
    """Rillford communal watermill with overshot spoked waterwheel and sluice launder (7-hex)."""
    b = ModelBuilder("tervain_watermill", seed=102)

    # Heavy masonry canal foundation & mill base (-0.35 m skirt)
    b.box((5.6, 5.4, 1.95), center=(-0.4, 0, 0.625), mat="stone_dark", bevel=0.06, taper_top=0.96)
    b.box((5.3, 5.1, 0.26), center=(-0.4, 0, 1.70), mat="stone_light", bevel=0.04)

    # Second-story timber-and-plaster millhouse
    b.box((4.9, 4.7, 2.55), center=(-0.4, 0, 3.05), mat="plaster_warm", bevel=0.03)
    for sx in (-2.86, 2.06):
        for sy in (-2.36, 2.36):
            b.box((0.26, 0.26, 2.65), center=(sx, sy, 3.05), mat="oak_dark", bevel=0.025)
    for sy in (-2.38, 2.38):
        b.box((5.12, 0.22, 0.24), center=(-0.4, sy, 1.88), mat="oak_dark", bevel=0.02)
        b.box((5.12, 0.22, 0.24), center=(-0.4, sy, 4.28), mat="oak_dark", bevel=0.02)

    # Slate gable roof + attic grain-hoist beam protruding over front porch
    b.gable_roof(4.9, 4.7, ridge_h=2.25, eave_drop=0.25, overhang_x=0.52, overhang_y=0.58,
                 thickness=0.18, center=(-0.4, 0, 4.30), mat="roof_slate", ridge_mat="oak_dark")
    b.box((0.22, 1.55, 0.22), center=(-0.4, -3.10, 5.75), mat="oak_dark", bevel=0.02)
    b.cylinder(0.14, 0.14, 0.16, segs=8, center=(-0.4, -3.70, 5.50), rot=(0, math.pi * 0.5, 0), mat="iron_forged")
    b.tapered_limb((-0.4, -3.70, 5.42), (-0.4, -3.70, 3.40), 0.03, 0.03, segs=5, mat="rope_hemp")

    # Mill doorway, warm windows, loading deck & stacked flour sacks
    b.box((2.8, 1.35, 1.35), center=(-0.4, -3.20, 0.32), mat="stone_mid", bevel=0.05)
    b.box((1.35, 0.20, 2.15), center=(-0.4, -2.36, 2.90), mat="oak_warm", bevel=0.02)
    b.box((0.85, 0.16, 0.90), center=(-0.4, -2.37, 4.85), mat="oak_dark", bevel=0.015)
    for wx in (-1.85, 1.05):
        b.box((0.72, 0.16, 0.84), center=(wx, -2.37, 3.15), mat="window_warm", bevel=0.01)
    # Flour sacks on porch
    for sx, sy, sz in ((-1.35, -3.35, 1.24), (-0.98, -3.45, 1.22), (-1.18, -3.38, 1.62)):
        b.rock_blob(0.32, scale=(0.95, 0.80, 1.15), center=(sx, sy, sz), mat="cloth_canvas", subdiv=1, jitter=0.12)

    # Massive spoked wooden overshot waterwheel on the east canal face (x = +2.85)
    wx, wy, wz = 2.95, 0.0, 2.15
    wheel_r = 1.95
    # Axle & iron hub
    b.cylinder(0.24, 0.24, 1.55, segs=8, center=(wx - 0.35, wy, wz), rot=(0, math.pi * 0.5, 0), mat="oak_dark")
    b.cylinder(0.34, 0.34, 0.56, segs=8, center=(wx, wy, wz), rot=(0, math.pi * 0.5, 0), mat="iron_forged")
    # 12 spokes + 12 rim segments + 12 angled mill paddles
    n_spokes = 12
    for i in range(n_spokes):
        a = (2.0 * math.pi * i) / n_spokes
        a2 = (2.0 * math.pi * (i + 1)) / n_spokes
        py, pz = wy + math.cos(a) * wheel_r, wz + math.sin(a) * wheel_r
        py2, pz2 = wy + math.cos(a2) * wheel_r, wz + math.sin(a2) * wheel_r
        # Twin wheel spokes
        for dx in (-0.34, 0.34):
            b.tapered_limb((wx + dx, wy, wz), (wx + dx, py * 0.96, wz + math.sin(a) * wheel_r * 0.96),
                           0.075, 0.065, segs=5, mat="oak_warm")
            b.tapered_limb((wx + dx, py, pz), (wx + dx, py2, pz2), 0.11, 0.11, segs=5, mat="oak_dark")
        # Angled wooden bucket paddle
        mid_a = a + math.pi / n_spokes
        pm_y = wy + math.cos(mid_a) * (wheel_r + 0.08)
        pm_z = wz + math.sin(mid_a) * (wheel_r + 0.08)
        b.box((0.76, 0.34, 0.08), center=(wx, pm_y, pm_z), rot=(mid_a + 0.35, 0, 0), mat="plank_light", bevel=0.01)

    # Overhead timber sluice launder chute delivering teal canal water onto the wheel
    b.box((0.95, 3.8, 0.14), center=(2.95, 1.85, 4.35), mat="oak_warm", bevel=0.015)
    for dx in (-0.44, 0.44):
        b.box((0.12, 3.8, 0.42), center=(2.95 + dx, 1.85, 4.56), mat="oak_dark", bevel=0.015)
    b.box((0.74, 3.7, 0.16), center=(2.95, 1.85, 4.52), mat="water_teal", bevel=0.01)
    # Trestle posts supporting the chute
    for py in (2.25, 3.45):
        for dx in (-0.40, 0.40):
            b.box((0.18, 0.18, 4.80), center=(2.95 + dx, py, 2.00), mat="oak_dark", bevel=0.015)
    # Wheel splash pool ribbon
    b.box((1.55, 5.2, 0.18), center=(2.95, 0.0, 0.04), mat="water_teal", bevel=0.02)
    return b.build_object()


def build_spring_shrine():
    """Hexagonal Templar waterkeeping spring shrine pavilion (3-hex)."""
    b = ModelBuilder("tervain_spring_shrine", seed=103)

    # Two-tiered true hexagonal stone plinth with -0.35 m terrain skirt
    b.hex_prism(2.85, 0.85, center=(0, 0, 0.075), mat="stone_dark", bevel=0.05, taper_top=0.96)
    b.hex_prism(2.38, 0.34, center=(0, 0, 0.66), mat="stone_light", bevel=0.04)

    # Approach stone stair on front (-Y)
    b.box((1.55, 0.72, 0.48), center=(0, -2.55, 0.14), mat="stone_mid", bevel=0.03)
    b.box((1.35, 0.45, 0.24), center=(0, -2.95, 0.02), mat="stone_light", bevel=0.02)

    # Six fluted/chamfered stone columns at hex vertices
    col_r = 2.02
    for i in range(6):
        ang = (2.0 * math.pi * i) / 6.0 + math.pi / 6.0
        cx, cy = math.cos(ang) * col_r, math.sin(ang) * col_r
        b.hex_prism(0.24, 0.26, center=(cx, cy, 0.96), mat="stone_dark", bevel=0.025)
        b.cylinder(0.18, 0.15, 2.55, segs=8, center=(cx, cy, 2.34), mat="stone_light", bevel=0.02)
        b.hex_prism(0.26, 0.22, center=(cx, cy, 3.68), mat="stone_mid", bevel=0.025)

    # Hexagonal ring architrave beam
    for i in range(6):
        a1 = (2.0 * math.pi * i) / 6.0 + math.pi / 6.0
        a2 = (2.0 * math.pi * (i + 1)) / 6.0 + math.pi / 6.0
        b.tapered_limb((math.cos(a1) * col_r, math.sin(a1) * col_r, 3.84),
                       (math.cos(a2) * col_r, math.sin(a2) * col_r, 3.84),
                       0.15, 0.15, segs=4, mat="oak_dark")

    # Central carved spring catchment basin with luminous turquoise water & stepped stone spout
    b.hex_prism(1.02, 0.56, center=(0, 0, 1.10), mat="stone_mid", bevel=0.04)
    b.hex_prism(0.84, 0.18, center=(0, 0, 1.34), mat="water_teal", bevel=0.01)
    b.cylinder(0.26, 0.16, 0.85, segs=6, center=(0, 0, 1.72), mat="stone_light", bevel=0.03)
    b.cylinder(0.19, 0.19, 0.14, segs=6, center=(0, 0, 1.92), mat="glow_rune")

    # Two-tier stylized hexagonal pagoda-inspired slate roof + bronze vessel finial
    b.cylinder(2.95, 1.38, 1.02, segs=6, center=(0, 0, 4.40), rot=(0, 0, math.pi / 6.0),
               mat="roof_slate", bevel=0.04)
    b.cylinder(1.52, 0.22, 0.92, segs=6, center=(0, 0, 5.30), rot=(0, 0, math.pi / 6.0),
               mat="roof_moss", bevel=0.03)
    b.cylinder(0.22, 0.14, 0.34, segs=8, center=(0, 0, 5.88), mat="bronze_aged", bevel=0.02)
    b.cylinder(0.16, 0.02, 0.42, segs=8, center=(0, 0, 6.24), mat="gold_crest")
    return b.build_object()


def build_hegemony_watchtower():
    """Marcher/Hegemony road checkpoint watchtower with plum-and-gold standard (3-hex)."""
    b = ModelBuilder("tervain_hegemony_watchtower", seed=104)

    # Battered masonry foundation skirt (-0.35 m) and stone shaft
    b.box((3.9, 3.9, 1.45), center=(0, 0, 0.375), mat="stone_dark", bevel=0.06, taper_top=0.88)
    b.box((3.25, 3.25, 4.25), center=(0, 0, 3.15), mat="stone_mid", bevel=0.05, taper_top=0.90)
    # Corner stone quoins
    for z in (1.55, 2.55, 3.55, 4.55):
        for sx in (-1.48, 1.48):
            for sy in (-1.48, 1.48):
                b.box((0.42, 0.42, 0.44), center=(sx, sy, z), mat="stone_light", bevel=0.03)

    # Arched oak checkpoint door on -Y face
    b.box((1.15, 0.22, 1.95), center=(0, -1.62, 1.72), mat="oak_dark", bevel=0.02)
    b.box((1.35, 0.48, 0.65), center=(0, -2.02, 0.30), mat="stone_light", bevel=0.03)

    # Cantilevered timber watch deck supported by diagonal oak corbels
    for side in (-1, 1):
        for offset in (-0.95, 0.95):
            b.tapered_limb((offset, side * 1.42, 4.65), (offset, side * 2.02, 5.38), 0.11, 0.10, segs=4, mat="oak_dark")
            b.tapered_limb((side * 1.42, offset, 4.65), (side * 2.02, offset, 5.38), 0.11, 0.10, segs=4, mat="oak_dark")
    b.box((4.45, 4.45, 0.34), center=(0, 0, 5.48), mat="oak_warm", bevel=0.03)

    # Timber parapet breastwork with crenellated openings + four roof posts
    for side in (-2.08, 2.08):
        b.box((4.35, 0.22, 0.96), center=(0, side, 6.10), mat="oak_warm", bevel=0.02)
        b.box((0.22, 4.35, 0.96), center=(side, 0, 6.10), mat="oak_warm", bevel=0.02)
    for sx in (-2.02, 2.02):
        for sy in (-2.02, 2.02):
            b.box((0.24, 0.24, 2.25), center=(sx, sy, 6.72), mat="oak_dark", bevel=0.02)

    # Steep pyramidal slate cap roof + iron weather finial
    b.cylinder(3.45, 0.18, 2.15, segs=4, center=(0, 0, 8.88), rot=(0, 0, math.pi * 0.25),
               mat="roof_slate", bevel=0.04)
    b.cylinder(0.06, 0.03, 0.72, segs=6, center=(0, 0, 10.22), mat="iron_forged")

    # Hanging Hegemony Plum & Gold Standard on front (-Y) parapet
    b.box((1.35, 0.10, 0.10), center=(0, -2.26, 6.45), mat="gold_crest", bevel=0.01)
    b.box((1.12, 0.07, 1.85), center=(0, -2.26, 5.48), mat="hegemony_plum", bevel=0.01)
    b.box((0.24, 0.09, 1.85), center=(0, -2.27, 5.48), mat="gold_crest", bevel=0.005)
    # Diamond sword-and-wings gold crest emblem
    b.box((0.52, 0.10, 0.52), center=(0, -2.29, 5.65), rot=(0, math.pi * 0.25, 0), mat="gold_crest", bevel=0.01)

    # Warm brazier fire pot on corner parapet
    b.cylinder(0.24, 0.34, 0.34, segs=6, center=(2.26, -2.26, 6.72), mat="iron_forged")
    b.rock_blob(0.20, scale=(1.0, 1.0, 0.75), center=(2.26, -2.26, 6.95), mat="glow_ember", subdiv=1)
    return b.build_object()


def build_waystation_pavilion():
    """Roadside timber trader waystation (Joss Merrin's post) with counter & crates (3-hex)."""
    b = ModelBuilder("tervain_waystation_pavilion", seed=105)

    # Flagstone base pad with -0.35 m skirt
    b.box((5.2, 4.0, 0.58), center=(0, 0, -0.06), mat="stone_mid", bevel=0.05)
    b.box((4.9, 3.7, 0.14), center=(0, 0, 0.26), mat="stone_light", bevel=0.03)

    # Four heavy pegged oak posts + diagonal knee braces
    for sx in (-2.15, 2.15):
        for sy in (-1.55, 1.55):
            b.box((0.24, 0.24, 2.65), center=(sx, sy, 1.62), mat="oak_dark", bevel=0.02)
            bx = sx - (0.55 if sx > 0 else -0.55)
            b.tapered_limb((sx, sy, 2.20), (bx, sy, 2.86), 0.08, 0.08, segs=4, mat="oak_warm")

    # Timber roof plates & gabled plank shelter roof
    for sy in (-1.55, 1.55):
        b.box((4.65, 0.22, 0.22), center=(0, sy, 2.92), mat="oak_dark", bevel=0.02)
    b.gable_roof(4.35, 3.30, ridge_h=1.42, eave_drop=0.22, overhang_x=0.52, overhang_y=0.52,
                 thickness=0.14, center=(0, 0, 2.98), mat="plank_light", ridge_mat="oak_dark")

    # Side canvas windbreak awning (ochre + cream)
    b.box((0.08, 3.0, 1.95), center=(2.18, 0, 1.48), mat="cloth_canvas", bevel=0.01)
    b.box((1.35, 3.1, 0.09), center=(2.82, 0, 2.48), rot=(0, 0.36, 0), mat="cloth_ochre", bevel=0.01)

    # Merchant counter bar + iron strongbox + ledger + hanging oil lantern
    b.box((2.65, 0.72, 0.96), center=(-0.45, -0.95, 0.78), mat="oak_warm", bevel=0.025)
    b.box((2.82, 0.88, 0.12), center=(-0.45, -0.95, 1.30), mat="plank_light", bevel=0.02)
    b.box((0.52, 0.36, 0.30), center=(-1.15, -0.92, 1.50), mat="iron_forged", bevel=0.02)
    b.box((0.36, 0.28, 0.06), center=(-0.22, -0.92, 1.39), rot=(0, 0, 0.22), mat="cloth_canvas", bevel=0.005)
    b.lantern((1.35, -1.55, 2.38), scale=0.95)

    # Supply crates and oak barrels tucked beneath the eaves
    b.crate((0.76, 0.76, 0.76), center=(-1.55, 0.85, 0.71), rot=(0, 0, 0.18))
    b.crate((0.62, 0.62, 0.62), center=(-1.45, 0.82, 1.40), rot=(0, 0, -0.25))
    b.barrel((1.32, 0.82, 0.68))
    b.barrel((1.48, 0.15, 0.68), radius=0.25, height=0.68)
    return b.build_object()


def build_bell_belfry():
    """Rillford's Dry Bell village belfry with flared cast-bronze bell & ringing wheel (1-hex)."""
    b = ModelBuilder("tervain_bell_belfry", seed=106)

    # Terraced dry-stone plinth with -0.35 m skirt + front stone step
    b.box((3.2, 3.2, 0.95), center=(0, 0, 0.125), mat="stone_dark", bevel=0.05, taper_top=0.94)
    b.box((2.7, 2.7, 0.24), center=(0, 0, 0.70), mat="stone_light", bevel=0.04)
    b.box((1.35, 0.55, 0.32), center=(0, -1.78, 0.08), mat="stone_mid", bevel=0.03)

    # Four tall braced oak corner posts + cross-ties
    for sx in (-1.02, 1.02):
        for sy in (-1.02, 1.02):
            b.box((0.24, 0.24, 4.10), center=(sx, sy, 2.82), mat="oak_dark", bevel=0.025)
    for z in (2.35, 4.65):
        for sy in (-1.02, 1.02):
            b.box((2.28, 0.18, 0.20), center=(0, sy, z), mat="oak_warm", bevel=0.015)
        for sx in (-1.02, 1.02):
            b.box((0.18, 2.28, 0.20), center=(sx, 0, z), mat="oak_warm", bevel=0.015)
    # Cross X-bracing on lower bay
    for sy in (-1.02, 1.02):
        b.tapered_limb((-0.95, sy, 0.90), (0.95, sy, 2.30), 0.075, 0.075, segs=4, mat="oak_warm")
        b.tapered_limb((0.95, sy, 0.90), (-0.95, sy, 2.30), 0.075, 0.075, segs=4, mat="oak_warm")

    # Pyramidal cedar-shingled bell-cap roof + bronze weathervane spire
    b.cylinder(2.45, 0.16, 1.75, segs=4, center=(0, 0, 5.65), rot=(0, 0, math.pi * 0.25),
               mat="roof_cedar", bevel=0.04)
    b.cylinder(0.06, 0.02, 0.65, segs=6, center=(0, 0, 6.80), mat="bronze_aged")

    # Heavy oak headstock yoke + sculpted flared cast-bronze village bell + clapper
    b.box((2.10, 0.24, 0.26), center=(0, 0, 4.22), mat="oak_dark", bevel=0.02)
    b.cylinder(0.28, 0.20, 0.28, segs=12, center=(0, 0, 3.92), mat="bronze_aged", bevel=0.02)
    b.cylinder(0.46, 0.28, 0.56, segs=12, center=(0, 0, 3.52), mat="bronze_aged", bevel=0.02)
    b.cylinder(0.62, 0.46, 0.28, segs=12, center=(0, 0, 3.12), mat="gold_crest", bevel=0.02)
    b.cylinder(0.11, 0.06, 0.28, segs=8, center=(0, 0, 2.92), mat="iron_forged")

    # Spoked wooden bell-ringing wheel + hanging hemp pull rope
    wx, wy, wz = 0.72, 0.0, 4.22
    for i in range(8):
        a = (2.0 * math.pi * i) / 8.0
        a2 = (2.0 * math.pi * (i + 1)) / 8.0
        b.tapered_limb((wx, wy, wz), (wx, math.cos(a) * 0.65, wz + math.sin(a) * 0.65),
                       0.04, 0.04, segs=4, mat="plank_light")
        b.tapered_limb((wx, math.cos(a) * 0.65, wz + math.sin(a) * 0.65),
                       (wx, math.cos(a2) * 0.65, wz + math.sin(a2) * 0.65),
                       0.055, 0.055, segs=4, mat="oak_warm")
    b.tapered_limb((wx, -0.62, 4.10), (wx, -0.62, 1.15), 0.032, 0.032, segs=5, mat="rope_hemp")
    return b.build_object()


BUILDING_BUILDERS = [
    ("buildings", "tervain_cottage_rillford", "7-hex", "Rillford timber-framed cottage with masonry foundation skirt, hearth chimney, and porch lantern.", build_cottage_rillford),
    ("buildings", "tervain_watermill", "7-hex", "Rillford communal watermill with 12-spoked overshot waterwheel, sluice launder, and attic hoist.", build_watermill),
    ("buildings", "tervain_spring_shrine", "3-hex", "Hexagonal Templar spring sanctuary with glowing catchment basin and tiered slate pagoda roof.", build_spring_shrine),
    ("buildings", "tervain_hegemony_watchtower", "3-hex", "Marcher/Hegemony checkpoint watchtower with cantilevered timber hoarding, brazier, and plum-and-gold standard.", build_hegemony_watchtower),
    ("buildings", "tervain_waystation_pavilion", "3-hex", "Roadside timber trader waystation with counter, strongbox, canvas awning, lantern, and supply cargo.", build_waystation_pavilion),
    ("buildings", "tervain_bell_belfry", "1-hex", "Rillford Dry Bell belfry with braced oak frame, shingled spire, cast-bronze bell, and ringing wheel.", build_bell_belfry),
]
