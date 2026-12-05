"""Categories 2 & 3: Five single-player interactive stations + five exploration props & ruins."""

import math
from kit import ModelBuilder


# ---------------------------------------------------------------------------
# Category 2: Single-Player Camp, Craft & Quest Interactive Stations (5)
# ---------------------------------------------------------------------------

def build_campfire_hearth():
    """Player rest & cooking campfire with river-stone ring, stew cauldron tripod, and log seat (1-hex)."""
    b = ModelBuilder("tervain_campfire_hearth", seed=201)

    # Subtle ash bed pad
    b.cylinder(0.86, 0.80, 0.08, segs=10, center=(0, 0, 0.04), mat="soil_earth")

    # Ring of 11 varied faceted river stones
    for i in range(11):
        a = (2.0 * math.pi * i) / 11.0
        r = 0.78 + (i % 2) * 0.05
        b.rock_blob(0.22 + (i % 3) * 0.03, scale=(1.15, 0.92, 0.72),
                    center=(math.cos(a) * r, math.sin(a) * r, 0.14),
                    rot=(0, 0, a), mat="stone_mid" if i % 2 == 0 else "stone_dark", subdiv=1, jitter=0.18)

    # Stacked charred firewood logs + glowing ember core & flame spires
    for i in range(5):
        a = (2.0 * math.pi * i) / 5.0 + 0.25
        b.cylinder(0.08, 0.07, 0.85, segs=6, center=(math.cos(a) * 0.14, math.sin(a) * 0.14, 0.16),
                   rot=(0.35, math.pi * 0.44, a), mat="charred_wood")
    b.rock_blob(0.30, scale=(1.0, 1.0, 0.55), center=(0, 0, 0.16), mat="glow_ember", subdiv=1, jitter=0.18)
    for dx, dy, h, r in ((0.0, 0.0, 0.44, 0.14), (0.12, -0.08, 0.30, 0.09), (-0.11, 0.09, 0.32, 0.09)):
        b.cylinder(r, 0.01, h, segs=5, center=(dx, dy, 0.22 + h * 0.5), mat="glow_amber")

    # Lashed birch cooking tripod + suspended iron stew cauldron
    apex = (0.0, 0.0, 1.66)
    for i in range(3):
        a = (2.0 * math.pi * i) / 3.0 + 0.4
        foot = (math.cos(a) * 0.96, math.sin(a) * 0.96, 0.0)
        b.tapered_limb(foot, apex, 0.05, 0.038, segs=5, mat="oak_warm")
    b.cylinder(0.08, 0.08, 0.12, segs=6, center=(0, 0, 1.54), mat="rope_hemp")
    b.tapered_limb((0, 0, 1.54), (0, 0, 1.02), 0.022, 0.022, segs=5, mat="iron_forged")
    # Cauldron pot & rim
    b.rock_blob(0.30, scale=(1.0, 1.0, 0.86), center=(0, 0, 0.78), mat="iron_forged", subdiv=2, jitter=0.02, flatten_bottom=False)
    b.cylinder(0.28, 0.31, 0.08, segs=10, center=(0, 0, 0.98), mat="iron_forged", bevel=0.01)
    b.cylinder(0.24, 0.24, 0.04, segs=10, center=(0, 0, 0.99), mat="cloth_ochre")

    # Hewn log seat + rolled canvas bedroll beside the hearth
    b.cylinder(0.22, 0.21, 1.48, segs=7, center=(0.0, -1.48, 0.20), rot=(0, math.pi * 0.5, 0.10), mat="oak_warm")
    b.cylinder(0.16, 0.16, 0.82, segs=8, center=(-1.18, -0.95, 0.16), rot=(0, math.pi * 0.5, -0.58), mat="cloak_teal")
    for off in (-0.22, 0.22):
        b.cylinder(0.17, 0.17, 0.04, segs=8, center=(-1.18 + off * 0.82, -0.95 + off * 0.56, 0.16),
                   rot=(0, math.pi * 0.5, -0.58), mat="leather_brown")
    return b.build_object()


def build_field_anvil_forge():
    """Solo blacksmithing hearth forge, bellows, horned iron anvil, and quench barrel (1-hex)."""
    b = ModelBuilder("tervain_field_anvil_forge", seed=202)

    # Mortared stone forge base + stepped hood + chimney (-0.25 m footing)
    b.box((1.55, 1.18, 1.15), center=(-0.48, 0.25, 0.325), mat="stone_dark", bevel=0.04, taper_top=0.95)
    b.box((1.36, 1.02, 0.16), center=(-0.48, 0.25, 0.96), mat="stone_light", bevel=0.025)
    # Glowing coal bed recessed on forge deck
    b.rock_blob(0.42, scale=(1.15, 0.80, 0.36), center=(-0.48, 0.16, 1.04), mat="glow_ember", subdiv=1, jitter=0.18)
    b.rock_blob(0.22, scale=(1.0, 0.8, 0.45), center=(-0.48, 0.16, 1.14), mat="glow_amber", subdiv=1, jitter=0.15)
    # Back stone wall, side cheeks, and tapered hood chimney
    b.box((1.42, 0.28, 1.20), center=(-0.48, 0.66, 1.56), mat="stone_mid", bevel=0.03)
    for dx in (-0.60, 0.60):
        b.box((0.22, 0.72, 0.82), center=(-0.48 + dx, 0.36, 1.40), mat="stone_mid", bevel=0.025)
    b.box((1.34, 0.94, 0.78), center=(-0.48, 0.38, 2.22), mat="stone_dark", bevel=0.04, taper_top=0.52)
    b.box((0.68, 0.56, 0.52), center=(-0.48, 0.44, 2.82), mat="stone_light", bevel=0.03)

    # Oak-and-leather forge bellows mounted on the left side
    b.box((0.64, 0.44, 0.08), center=(-1.50, 0.24, 0.92), rot=(0, 0.18, 0), mat="oak_warm", bevel=0.015)
    b.box((0.62, 0.42, 0.20), center=(-1.50, 0.24, 1.04), rot=(0, 0.24, 0), mat="leather_brown", bevel=0.02)
    b.box((0.64, 0.44, 0.08), center=(-1.50, 0.24, 1.18), rot=(0, 0.30, 0), mat="oak_warm", bevel=0.015)

    # Banded oak anvil stump + sculpted horned iron anvil + forging hammer
    ax, ay = 0.76, -0.25
    b.cylinder(0.36, 0.33, 0.78, segs=9, center=(ax, ay, 0.34), mat="bark_fir", bevel=0.02)
    b.cylinder(0.36, 0.36, 0.06, segs=9, center=(ax, ay, 0.56), mat="iron_forged")
    # Anvil foot, waist, working face, tapered bick horn, and heel
    b.box((0.56, 0.32, 0.12), center=(ax, ay, 0.79), mat="iron_forged", bevel=0.015)
    b.box((0.36, 0.22, 0.18), center=(ax, ay, 0.93), mat="iron_forged", bevel=0.015)
    b.box((0.68, 0.28, 0.16), center=(ax, ay, 1.08), mat="steel_blade", bevel=0.018)
    b.cylinder(0.11, 0.02, 0.38, segs=7, center=(ax + 0.50, ay, 1.09), rot=(0, math.pi * 0.5, 0), mat="steel_blade")
    # Blacksmith hammer resting on the anvil
    b.tapered_limb((ax - 0.16, ay - 0.10, 1.19), (ax + 0.18, ay + 0.12, 1.21), 0.022, 0.024, segs=5, mat="oak_warm")
    b.box((0.10, 0.18, 0.09), center=(ax + 0.14, ay + 0.10, 1.21), rot=(0, 0, -0.5), mat="iron_forged", bevel=0.01)

    # Iron-banded water quench barrel
    b.barrel((0.92, 0.58, 0.36), radius=0.28, height=0.72)
    b.cylinder(0.24, 0.24, 0.05, segs=10, center=(0.92, 0.58, 0.71), mat="water_teal")
    return b.build_object()


def build_apothecary_bench():
    """Herbalism & Templar remedies workbench with alembic flasks, mortar, herbs & ledger (1-hex)."""
    b = ModelBuilder("tervain_apothecary_bench", seed=203)

    # Pegged dark-oak workbench frame, lower shelf, and heavy tabletop
    for sx in (-1.05, 1.05):
        for sy in (-0.48, 0.48):
            b.box((0.12, 0.12, 0.88), center=(sx, sy, 0.44), mat="oak_dark", bevel=0.012)
    b.box((2.05, 0.86, 0.07), center=(0, 0, 0.24), mat="oak_warm", bevel=0.01)
    b.box((2.38, 1.12, 0.10), center=(0, 0, 0.90), mat="plank_light", bevel=0.018)

    # Upper hutch shelf rack
    for sx in (-1.05, 1.05):
        b.box((0.10, 0.10, 1.08), center=(sx, 0.45, 1.44), mat="oak_dark", bevel=0.01)
    b.box((2.24, 0.30, 0.07), center=(0, 0.42, 1.46), mat="oak_warm", bevel=0.01)
    b.box((2.28, 0.34, 0.08), center=(0, 0.42, 1.96), mat="oak_dark", bevel=0.01)

    # Carved stone mortar & pestle on left side
    b.cylinder(0.14, 0.19, 0.18, segs=8, center=(-0.72, -0.10, 1.04), mat="stone_light", bevel=0.015)
    b.tapered_limb((-0.72, -0.10, 1.06), (-0.56, -0.20, 1.28), 0.032, 0.042, segs=6, mat="stone_mid")

    # Three glowing apothecary flasks & alembic condenser
    for fx, fy, fz, rad, mat in (
        (-0.22, 0.02, 1.12, 0.14, "glass_potion"),
        (0.08, 0.12, 1.08, 0.11, "glow_amber"),
        (0.32, 0.04, 1.10, 0.12, "glow_rune"),
    ):
        b.rock_blob(rad, scale=(1.0, 1.0, 0.95), center=(fx, fy, fz), mat=mat, subdiv=2, jitter=0.02, flatten_bottom=True)
        b.cylinder(rad * 0.36, rad * 0.42, 0.14, segs=8, center=(fx, fy, fz + rad + 0.05), mat=mat)
        b.cylinder(rad * 0.32, rad * 0.30, 0.05, segs=8, center=(fx, fy, fz + rad + 0.13), mat="oak_warm")

    # Open leather-bound herbal journal + clay reagent jars on hutch
    b.box((0.46, 0.34, 0.04), center=(0.76, -0.14, 0.97), rot=(0, 0, -0.16), mat="leather_brown", bevel=0.008)
    b.box((0.42, 0.30, 0.045), center=(0.76, -0.14, 0.99), rot=(0, 0, -0.16), mat="cloth_canvas", bevel=0.005)
    for jx in (-0.82, -0.52, 0.42, 0.74):
        b.cylinder(0.09, 0.08, 0.22, segs=7, center=(jx, 0.42, 1.60), mat="clay_terracotta", bevel=0.01)

    # Hanging dried herb bundles beneath upper crossbar
    for hx in (-0.28, 0.0, 0.28):
        b.foliage_puff(0.14, scale=(0.65, 0.65, 1.45), center=(hx, 0.38, 1.74),
                       mat="foliage_birch" if hx == 0.0 else "foliage_moss", subdiv=1)

    # Under-bench supply basket/crate
    b.crate((0.64, 0.56, 0.48), center=(-0.48, 0.0, 0.50), rot=(0, 0, 0.12))
    return b.build_object()


def build_sluice_gate():
    """Bellwether Vale interactive water-allocation sluice weir & winch wheel (1-hex)."""
    b = ModelBuilder("tervain_sluice_gate", seed=204)

    # Twin battered stone canal abutment piers (-0.35 m submerged footing)
    for sx in (-1.35, 1.35):
        b.box((0.92, 1.55, 2.25), center=(sx, 0, 0.775), mat="stone_dark", bevel=0.05, taper_top=0.90)
        b.box((0.86, 1.46, 0.20), center=(sx, 0, 1.96), mat="stone_light", bevel=0.03)

    # Submerged stone sill + flowing turquoise channel water
    b.box((1.95, 1.60, 0.48), center=(0, 0, -0.14), mat="stone_mid", bevel=0.03)
    b.box((1.90, 2.25, 0.16), center=(0, 0, 0.20), mat="water_teal", bevel=0.02)

    # Vertical iron-strapped oak sluice gate leaf (partially raised to show water passing)
    b.box((1.88, 0.18, 1.35), center=(0, 0, 1.02), mat="oak_warm", bevel=0.02)
    for dz in (0.55, 1.02, 1.48):
        b.box((1.94, 0.22, 0.08), center=(0, 0, dz), mat="iron_forged", bevel=0.008)
    for dx in (-0.52, 0.52):
        b.box((0.09, 0.09, 1.25), center=(dx, 0, 2.18), mat="iron_forged", bevel=0.01)

    # Overhead oak gantry frame + toothed wooden winch cog & handwheel
    for sx in (-1.32, 1.32):
        b.box((0.22, 0.22, 1.05), center=(sx, 0, 2.52), mat="oak_dark", bevel=0.02)
    b.box((3.10, 0.28, 0.24), center=(0, 0, 2.98), mat="oak_dark", bevel=0.025)
    b.cylinder(0.11, 0.11, 2.75, segs=8, center=(0, 0, 2.66), rot=(0, math.pi * 0.5, 0), mat="oak_warm")
    # Handwheel on right pier
    hx, hy, hz = 1.62, 0.0, 2.66
    for i in range(6):
        a = (2.0 * math.pi * i) / 6.0
        a2 = (2.0 * math.pi * (i + 1)) / 6.0
        b.tapered_limb((hx, hy, hz), (hx, math.cos(a) * 0.48, hz + math.sin(a) * 0.48), 0.035, 0.035, segs=4, mat="plank_light")
        b.tapered_limb((hx, math.cos(a) * 0.48, hz + math.sin(a) * 0.48),
                       (hx, math.cos(a2) * 0.48, hz + math.sin(a2) * 0.48), 0.048, 0.048, segs=4, mat="iron_forged")
    return b.build_object()


def build_quarry_crane():
    """Rillford quarry A-frame timber jib hoist lifting a hewn granite block (1-hex)."""
    b = ModelBuilder("tervain_quarry_crane", seed=205)

    # Weighted stone crib base with oak tie beams (-0.30 m skirt)
    b.box((1.95, 1.95, 0.95), center=(-0.75, 0, 0.175), mat="stone_dark", bevel=0.05, taper_top=0.95)
    for dz in (0.12, 0.62):
        b.box((2.12, 2.12, 0.14), center=(-0.75, 0, dz), mat="oak_dark", bevel=0.02)

    # Tall mast + twin A-frame struts
    mast_base = (-0.75, 0.0, 0.65)
    mast_top = (-0.75, 0.0, 4.15)
    b.tapered_limb(mast_base, mast_top, 0.16, 0.13, segs=6, mat="oak_dark")
    for sy in (-0.82, 0.82):
        b.tapered_limb((-1.48, sy, 0.65), (-0.75, 0.0, 3.85), 0.10, 0.09, segs=5, mat="oak_warm")
    # Iron pivot bands
    for z in (1.45, 3.95):
        b.cylinder(0.18, 0.18, 0.14, segs=8, center=(-0.75, 0.0, z), mat="iron_forged")

    # Angled jib boom + diagonal tie brace + pulley sheave
    boom_tip = (1.58, 0.0, 4.55)
    b.tapered_limb((-0.68, 0.0, 2.10), boom_tip, 0.12, 0.09, segs=6, mat="oak_warm")
    b.tapered_limb(mast_top, boom_tip, 0.045, 0.045, segs=5, mat="rope_hemp")
    b.cylinder(0.20, 0.20, 0.12, segs=10, center=(1.55, 0.0, 4.38), rot=(math.pi * 0.5, 0, 0), mat="iron_forged")

    # Hoist cable, iron stone-tongs, and suspended hewn granite quarry block
    b.tapered_limb((1.55, 0.0, 4.22), (1.55, 0.0, 2.18), 0.032, 0.032, segs=5, mat="rope_hemp")
    b.tapered_limb((1.55, 0.0, 2.18), (1.55, -0.52, 1.62), 0.035, 0.035, segs=4, mat="iron_forged")
    b.tapered_limb((1.55, 0.0, 2.18), (1.55, 0.52, 1.62), 0.035, 0.035, segs=4, mat="iron_forged")
    b.box((1.05, 0.96, 0.86), center=(1.55, 0.0, 1.32), rot=(0.04, -0.05, 0.12), mat="stone_light", bevel=0.06)

    # Extra stacked quarry blocks waiting at base
    b.box((0.95, 0.72, 0.58), center=(0.48, -0.95, 0.26), rot=(0, 0, 0.22), mat="stone_mid", bevel=0.05)
    return b.build_object()


# ---------------------------------------------------------------------------
# Category 3: Exploration Props, Ruins & Navigation (5)
# ---------------------------------------------------------------------------

def build_shattered_skiff():
    """The Grey Strand arrival boat wreck: lofted curved wooden hull, broken ribs, snapped mast & sail (3-hex)."""
    import bmesh
    from mathutils import Euler, Matrix

    b = ModelBuilder("tervain_shattered_skiff", seed=301)

    # Lofted hollow clinker wooden hull tilted 15 deg on the beach
    heel = (0.26, -0.05, 0.08)
    m_heel = Matrix.Translation((0.0, 0.0, 0.56)) @ Euler(heel, "XYZ").to_matrix().to_4x4()

    # Cross-section stations: (x_pos, half_beam_top, half_beam_bot, keel_z, gunwale_z)
    stations = [
        (-2.25, 0.58, 0.36, -0.26, 0.34),
        (-1.45, 0.86, 0.54, -0.34, 0.32),
        (-0.45, 0.96, 0.62, -0.36, 0.30),
        (0.55,  0.88, 0.54, -0.34, 0.32),
        (1.48,  0.54, 0.28, -0.24, 0.40),
        (2.35,  0.07, 0.04, -0.04, 0.54),
    ]
    # Build solid outer shell and slightly recessed dark inner hull
    bm = bmesh.new()
    rings = []
    for sx, bt, bb, kz, gz in stations:
        # 6-point U-section from port gunwale -> port bilge -> keel -> stbd bilge -> stbd gunwale
        pts = [
            (sx, -bt, gz),
            (sx, -bb, kz + 0.10),
            (sx, 0.0, kz),
            (sx, bb, kz + 0.10),
            (sx, bt, gz),
            (sx, bt * 0.82, gz - 0.06),
            (sx, bb * 0.78, kz + 0.20),
            (sx, 0.0, kz + 0.14),
            (sx, -bb * 0.78, kz + 0.20),
            (sx, -bt * 0.82, gz - 0.06),
        ]
        rings.append([bm.verts.new(p) for p in pts])
    for i in range(len(rings) - 1):
        r0, r1 = rings[i], rings[i + 1]
        n = len(r0)
        for j in range(n):
            jn = (j + 1) % n
            bm.faces.new((r0[j], r1[j], r1[jn], r0[jn]))
    # Cap transom & prow
    bm.faces.new(list(reversed(rings[0][:5])) + rings[0][5:])
    bm.faces.new(rings[-1][:5] + list(reversed(rings[-1][5:])))
    bmesh.ops.transform(bm, matrix=m_heel, verts=bm.verts)
    b._add(bm, "oak_warm")

    # Bench thwarts & exposed curved hull ribs inside the open hull
    for tx, tw in ((-1.65, 1.38), (-0.52, 1.68), (0.58, 1.44)):
        p = m_heel @ Matrix.Translation((tx, 0.0, 0.14)).to_translation()
        b.box((0.36, tw, 0.08), center=(p.x, p.y, p.z), rot=heel, mat="plank_light", bevel=0.015)
    for rx in (-0.95, 0.05, 1.05):
        for side in (-1, 1):
            p0 = m_heel @ Matrix.Translation((rx, side * 0.56, -0.14)).to_translation()
            p1 = m_heel @ Matrix.Translation((rx, side * 0.92, 0.48)).to_translation()
            b.tapered_limb(p0, p1, 0.055, 0.032, segs=4, mat="oak_dark")

    # Snapped tilted pine mast + yardarm + draped multi-panel billowing cream canvas sail
    b.tapered_limb((-0.15, 0.0, 0.42), (0.28, -0.45, 2.38), 0.085, 0.055, segs=7, mat="oak_dark")
    b.tapered_limb((-0.68, -0.78, 1.88), (1.18, -0.15, 2.15), 0.048, 0.038, segs=6, mat="oak_warm")
    # Curved 3-panel draped sail spilling over the gunwale onto the sand
    b.box((1.58, 0.07, 0.68), center=(0.28, -0.48, 1.66), rot=(0.24, 0.14, 0.30), mat="cloth_canvas", bevel=0.02)
    b.box((1.52, 0.07, 0.66), center=(0.44, -0.72, 1.12), rot=(0.62, 0.12, 0.28), mat="cloth_canvas", bevel=0.02)
    b.box((1.28, 0.72, 0.09), center=(0.68, -1.26, 0.12), rot=(0.08, -0.06, 0.28), mat="cloth_canvas", bevel=0.025)

    # Splintered wooden oar, coiled hemp rope, washed-up barrel, and coastal rock
    b.tapered_limb((-2.05, -0.92, 0.10), (-0.42, -1.36, 0.18), 0.032, 0.026, segs=5, mat="plank_light")
    b.box((0.52, 0.18, 0.04), center=(-2.22, -0.86, 0.09), rot=(0.08, 0, -0.24), mat="plank_light", bevel=0.008)
    b.barrel((-2.30, 0.72, 0.28), radius=0.26, height=0.68, rot=(math.pi * 0.48, 0.14, 0.42))
    b.rock_blob(0.42, scale=(1.3, 1.0, 0.55), center=(2.05, -0.68, 0.16), mat="schist_blue", subdiv=1)
    return b.build_object()


def build_road_fingerpost():
    """Bellwether Vale timber trail junction signpost with stone cairn & guide lantern (1-hex)."""
    b = ModelBuilder("tervain_road_fingerpost", seed=302)

    # Anchoring mossy cairn stones around post base
    for i in range(7):
        a = (2.0 * math.pi * i) / 7.0
        r = 0.34 + (i % 2) * 0.09
        b.rock_blob(0.22 + (i % 3) * 0.04, scale=(1.1, 0.9, 0.75),
                    center=(math.cos(a) * r, math.sin(a) * r, 0.14),
                    rot=(0, 0, a), mat="stone_mid" if i % 2 else "stone_dark", subdiv=1)

    # Chamfered weathered oak signpost shaft + pitched cap
    b.box((0.20, 0.20, 3.05), center=(0, 0, 1.48), mat="oak_dark", bevel=0.025, taper_top=0.86)
    b.cylinder(0.18, 0.03, 0.22, segs=4, center=(0, 0, 3.10), rot=(0, 0, math.pi * 0.25), mat="oak_warm")

    # Three angled directional sign blades (Rillford / Spring Shrine / Quarry)
    blades = [
        (2.58, 0.25, 0.92, "plank_light"),
        (2.26, -1.05, 0.84, "oak_warm"),
        (1.94, 2.35, 0.88, "plank_light"),
    ]
    for bz, ang, length, mat in blades:
        dx, dy = math.cos(ang) * (length * 0.48), math.sin(ang) * (length * 0.48)
        b.box((length, 0.07, 0.22), center=(dx, dy, bz), rot=(0, 0, ang), mat=mat, bevel=0.012)
        # Pointed arrow tip
        tx, ty = math.cos(ang) * (length * 0.98), math.sin(ang) * (length * 0.98)
        b.cylinder(0.13, 0.01, 0.22, segs=4, center=(tx, ty, bz),
                   rot=(0, math.pi * 0.5, ang), mat=mat)

    # Wrought-iron lantern bracket + warm glowing amber guide lantern
    b.box((0.52, 0.05, 0.05), center=(0.30, 0.0, 2.86), mat="iron_forged", bevel=0.005)
    b.tapered_limb((0.08, 0.0, 2.52), (0.44, 0.0, 2.84), 0.024, 0.024, segs=4, mat="iron_forged")
    b.lantern((0.52, 0.0, 2.54), scale=0.92)
    return b.build_object()


def build_witness_stone():
    """Accord of the Wells ancient standing boundary monolith with glowing rune band (1-hex)."""
    b = ModelBuilder("tervain_witness_stone", seed=303)

    # Stepped hexagonal mossy base plinth (-0.25 m skirt)
    b.hex_prism(1.08, 0.52, center=(0, 0, 0.01), mat="stone_dark", bevel=0.04, taper_top=0.94)
    b.hex_prism(0.76, 0.24, center=(0, 0, 0.36), mat="stone_mid", bevel=0.03)

    # Faceted tapered standing monolith shaft (lower, glowing Accord rune collar, upper crown)
    b.hex_prism(0.48, 1.15, center=(0, 0, 1.02), mat="stone_light", bevel=0.04, taper_top=0.88)
    # Recessed glowing cyan rune band + bronze survey rings
    b.hex_prism(0.41, 0.28, center=(0, 0, 1.72), mat="glow_rune", bevel=0.015)
    for rz in (1.56, 1.88):
        b.hex_prism(0.45, 0.06, center=(0, 0, rz), mat="bronze_aged", bevel=0.01)
    b.hex_prism(0.42, 0.88, center=(0, 0, 2.34), mat="stone_light", bevel=0.04, taper_top=0.72)
    # Weather-chipped pyramid crown
    b.cylinder(0.32, 0.06, 0.38, segs=6, center=(0.02, -0.01, 2.94), rot=(0.06, -0.04, 0),
               mat="stone_mid", bevel=0.02)

    # Moss cushions and small votive offering stones at base
    b.foliage_puff(0.28, scale=(1.2, 0.8, 0.45), center=(-0.48, 0.38, 0.34), mat="foliage_moss", subdiv=1)
    b.foliage_puff(0.22, scale=(1.0, 0.9, 0.45), center=(0.46, -0.35, 0.30), mat="foliage_moss", subdiv=1)
    for vx, vy, r in ((0.62, -0.56, 0.14), (0.78, -0.44, 0.10), (-0.64, -0.48, 0.12)):
        b.rock_blob(r, scale=(1.1, 0.9, 0.65), center=(vx, vy, 0.26), mat="stone_light", subdiv=1)
    return b.build_object()


def build_ruined_archway():
    """Overgrown Templar roadside stone archway with broken voussoirs & fallen rubble (3-hex)."""
    b = ModelBuilder("tervain_ruined_archway", seed=304)

    # Twin stepped pier bases (-0.35 m skirt) + masonry piers
    for sx, h_top in ((-1.78, 2.85), (1.78, 2.15)):
        b.box((1.36, 1.36, 0.80), center=(sx, 0, 0.05), mat="stone_dark", bevel=0.05, taper_top=0.95)
        b.box((1.02, 1.02, h_top), center=(sx, 0, 0.45 + h_top * 0.5), mat="stone_mid", bevel=0.05, taper_top=0.93)
        # Molded stone capital blocks
        if h_top > 2.5:
            b.box((1.22, 1.22, 0.24), center=(sx, 0, 0.45 + h_top + 0.08), mat="stone_light", bevel=0.03)

    # Individual beveled arch voussoir blocks rising cleanly along the semicircle and breaking past the keystone
    arch_r = 1.78
    arch_z = 3.18
    for deg in (166, 146, 126, 106, 86, 66):
        rad = math.radians(deg)
        vx = math.cos(rad) * arch_r
        vz = arch_z + math.sin(rad) * arch_r * 0.90
        # Local Z points radially outward along (cos(rad), 0, sin(rad)) -> rot_y = pi/2 - rad
        tilt = math.pi * 0.5 - rad
        b.box((0.58, 0.96, 0.64), center=(vx, 0, vz), rot=(0, tilt, 0),
              mat="stone_light" if deg in (126, 86) else "stone_mid", bevel=0.04)

    # Fallen fractured arch blocks resting beside the broken right pier
    b.box((0.68, 0.88, 0.56), center=(1.92, -1.15, 0.24), rot=(0.14, 0.22, 0.48), mat="stone_light", bevel=0.04)
    b.box((0.58, 0.72, 0.48), center=(0.98, -0.82, 0.20), rot=(-0.12, -0.18, -0.35), mat="stone_mid", bevel=0.04)
    b.rock_blob(0.36, scale=(1.2, 0.9, 0.65), center=(2.48, -0.45, 0.22), mat="stone_dark", subdiv=1)

    # Clinging stylized moss caps on upper stonework
    for mx, my, mz, mr in ((-1.75, 0.15, 3.65, 0.44), (-0.92, 0.08, 4.55, 0.36), (1.76, -0.10, 2.66, 0.46)):
        b.foliage_puff(mr, scale=(1.2, 1.0, 0.48), center=(mx, my, mz), mat="foliage_moss", subdiv=1)
    return b.build_object()


def build_timber_footbridge():
    """Hex-span arched oak & stone-abutment river footbridge (3-hex)."""
    b = ModelBuilder("tervain_timber_footbridge", seed=305)

    span = 5.6
    half = span * 0.5
    arch_h = 0.68

    # Twin dry-stone riverside bank abutments with -0.35 m submerged footing
    for sx in (-half - 0.18, half + 0.18):
        b.box((1.05, 2.55, 0.95), center=(sx, 0, 0.08), mat="stone_dark", bevel=0.05, taper_top=0.94)
        b.box((0.92, 2.42, 0.18), center=(sx, 0, 0.60), mat="stone_light", bevel=0.03)

    # Twin arched heavy oak stringer beams built from 8 segmented timbers
    segs = 8
    for sy in (-0.94, 0.94):
        for i in range(segs):
            u0 = -1.0 + 2.0 * i / segs
            u1 = -1.0 + 2.0 * (i + 1) / segs
            x0, x1 = u0 * half, u1 * half
            z0 = 0.52 + arch_h * (1.0 - u0 * u0)
            z1 = 0.52 + arch_h * (1.0 - u1 * u1)
            b.tapered_limb((x0, sy, z0), (x1, sy, z1), 0.13, 0.13, segs=4, mat="oak_dark")

    # 15 individually chamfered wooden deck planks hugging the arch curve
    n_planks = 15
    for i in range(n_planks):
        u = -0.96 + 1.92 * i / (n_planks - 1)
        px = u * half
        pz = 0.64 + arch_h * (1.0 - u * u)
        slope = math.atan2(-2.0 * arch_h * u, half)
        b.box((0.32, 2.18, 0.09), center=(px, 0, pz), rot=(0, -slope, 0),
              mat="plank_light" if i % 2 == 0 else "oak_warm", bevel=0.012)

    # 8 pegged oak handrail posts + curved double-rail handrails
    post_us = (-0.90, -0.32, 0.32, 0.90)
    for sy in (-1.04, 1.04):
        pts_top = []
        pts_mid = []
        for u in post_us:
            px = u * half
            base_z = 0.58 + arch_h * (1.0 - u * u)
            b.box((0.14, 0.14, 1.12), center=(px, sy, base_z + 0.54), mat="oak_dark", bevel=0.015)
            pts_top.append((px, sy, base_z + 1.04))
            pts_mid.append((px, sy, base_z + 0.62))
        for i in range(len(pts_top) - 1):
            b.tapered_limb(pts_top[i], pts_top[i + 1], 0.065, 0.065, segs=4, mat="oak_warm")
            b.tapered_limb(pts_mid[i], pts_mid[i + 1], 0.045, 0.045, segs=4, mat="oak_warm")
    return b.build_object()


STATION_PROP_BUILDERS = [
    ("stations", "tervain_campfire_hearth", "1-hex", "Player survival & rest campfire with faceted stone ring, ember core, stew cauldron tripod, and log seat.", build_campfire_hearth),
    ("stations", "tervain_field_anvil_forge", "1-hex", "Solo blacksmithing forge with stone hood, glowing coals, oak bellows, horned anvil on banded stump, and quench barrel.", build_field_anvil_forge),
    ("stations", "tervain_apothecary_bench", "1-hex", "Templar herbalism & remedies workbench with stone mortar, glowing potion flasks, dried herbs, and open ledger.", build_apothecary_bench),
    ("stations", "tervain_sluice_gate", "1-hex", "Bellwether Vale interactive water-allocation sluice gate with stone abutments, oak weir leaf, and winch wheel.", build_sluice_gate),
    ("stations", "tervain_quarry_crane", "1-hex", "Rillford quarry A-frame timber jib hoist suspending a hewn granite block on iron stone-tongs.", build_quarry_crane),
    ("props", "tervain_shattered_skiff", "3-hex", "The Grey Strand opening shipwreck: heeled broken hull, exposed ribs, snapped mast with draped sail, oar, and cask.", build_shattered_skiff),
    ("props", "tervain_road_fingerpost", "1-hex", "Trail junction timber fingerpost anchored in a stone cairn with three directional sign blades and hanging guide lantern.", build_road_fingerpost),
    ("props", "tervain_witness_stone", "1-hex", "Accord of the Wells ancient hexagonal standing monolith with glowing turquoise rune collar and offering stones.", build_witness_stone),
    ("props", "tervain_ruined_archway", "3-hex", "Overgrown Templar roadside broken stone archway with beveled voussoirs, fallen blocks, and mossy caps.", build_ruined_archway),
    ("props", "tervain_timber_footbridge", "3-hex", "Hex-span arched oak river footbridge with chamfered deck planks, pegged handrails, and dry-stone bank abutments.", build_timber_footbridge),
]
