"""12 BitCraft-style Bioluminescent Under-Spring Grotto models + 1 assembled Hero Diorama for Tervain 0.3.

Inspired by atmospheric subterranean bioluminescent scenes (giant glowing-gill mushrooms,
lantern-prowed wooden skiff, twin luminous spring spirits, friendly glowing axolotl leviathan,
and mirror cavern pools) translated into BitCraft's crisp faceted stylized low-poly 3D aesthetic,
hex-grid metrics (SmallHexTile R=3.3333m / LargeHexTile R=10.0m), and baked vertex-color pipeline.
"""

import math
import bmesh
from mathutils import Euler, Matrix, Vector
from kit import (
    LARGE_HEX_OUTER_RADIUS,
    ModelBuilder,
    SMALL_HEX_OUTER_RADIUS,
)


def _xform_pt(pt, offset=(0.0, 0.0, 0.0), yaw=0.0, scale=1.0):
    v = Vector(pt) * scale
    c, s = math.cos(yaw), math.sin(yaw)
    return (
        offset[0] + v.x * c - v.y * s,
        offset[1] + v.x * s + v.y * c,
        offset[2] + v.z,
    )


def _add_lantern_skiff(mb, offset=(0.0, 0.0, 0.0), yaw=0.0, scale=1.0, include_paddle=True):
    """Add a curved low-poly BitCraft cavern skiff with crooked shepherd's-hook blossom lantern."""
    m_all = Matrix.Translation(offset) @ Euler((0.0, 0.0, yaw), "XYZ").to_matrix().to_4x4() @ Matrix.Scale(scale, 4)

    def pt(x, y, z):
        p = m_all @ Vector((x, y, z))
        return (p.x, p.y, p.z)

    # Lofted 7-station hollow wooden hull (bow at -X, stern at +X)
    stations = [
        (-1.72, 0.06, 0.42, 0.56),
        (-1.35, 0.36, 0.14, 0.46),
        (-0.68, 0.58, 0.03, 0.41),
        ( 0.00, 0.64, 0.00, 0.39),
        ( 0.68, 0.57, 0.03, 0.41),
        ( 1.32, 0.36, 0.14, 0.46),
        ( 1.66, 0.08, 0.38, 0.53),
    ]
    bm_hull = bmesh.new()
    outer_rows = []
    inner_rows = []
    thick = 0.065
    for sx, hw, zb, zt in stations:
        # 5-point U-section (port gunwale -> port chine -> keel -> stbd chine -> stbd gunwale)
        out_pts = [
            (sx, -hw, zt),
            (sx, -hw * 0.72, zb + 0.10),
            (sx,  0.0, zb),
            (sx,  hw * 0.72, zb + 0.10),
            (sx,  hw, zt),
        ]
        ihw = max(0.02, hw - thick)
        in_pts = [
            (sx, -ihw, zt),
            (sx, -ihw * 0.68, zb + 0.14),
            (sx,  0.0, zb + 0.07),
            (sx,  ihw * 0.68, zb + 0.14),
            (sx,  ihw, zt),
        ]
        outer_rows.append([bm_hull.verts.new(p) for p in out_pts])
        inner_rows.append([bm_hull.verts.new(p) for p in in_pts])

    for i in range(len(stations) - 1):
        for j in range(4):
            bm_hull.faces.new((outer_rows[i][j], outer_rows[i][j + 1], outer_rows[i + 1][j + 1], outer_rows[i + 1][j]))
            bm_hull.faces.new((inner_rows[i][j + 1], inner_rows[i][j], inner_rows[i + 1][j], inner_rows[i + 1][j + 1]))
        # Gunwale top rim planks (port & starboard)
        bm_hull.faces.new((outer_rows[i][0], outer_rows[i + 1][0], inner_rows[i + 1][0], inner_rows[i][0]))
        bm_hull.faces.new((inner_rows[i][4], inner_rows[i + 1][4], outer_rows[i + 1][4], outer_rows[i][4]))

    # Close bow & stern tip caps
    for end_idx, flip in ((0, False), (-1, True)):
        for j in range(4):
            quad = (outer_rows[end_idx][j + 1], outer_rows[end_idx][j], inner_rows[end_idx][j], inner_rows[end_idx][j + 1])
            bm_hull.faces.new(tuple(reversed(quad)) if flip else quad)

    bmesh.ops.transform(bm_hull, matrix=m_all, verts=bm_hull.verts)
    mb._add(bm_hull, "skiff_timber")

    # Sculpted dark-oak keel strip, gunwale trims, interior ribs, and floor slats
    keel_pts = [pt(sx, 0.0, zb - 0.02) for sx, _, zb, _ in stations]
    mb.curved_tube(keel_pts, 0.055 * scale, segs=6, mat="oak_dark")
    for side in (-1, 1):
        gun_pts = [pt(sx, side * hw, zt + 0.015) for sx, hw, _, zt in stations]
        mb.curved_tube(gun_pts, 0.042 * scale, segs=6, mat="oak_dark")

    # Interior floor planks & 2 wooden thwarts (benches)
    for fx in (-0.75, -0.35, 0.05, 0.45, 0.85):
        mb.box((0.36 * scale, 0.68 * scale, 0.045 * scale), center=pt(fx, 0.0, 0.11),
               rot=(0, 0, yaw), mat="plank_light", bevel=0.008 * scale)
    for bx, bw in ((-0.52, 1.02), (0.58, 0.98)):
        mb.box((0.28 * scale, bw * scale, 0.06 * scale), center=pt(bx, 0.0, 0.30),
               rot=(0, 0, yaw), mat="plank_light", bevel=0.012 * scale)

    # Crooked carved driftwood shepherd's-hook lantern post rising at the bow (-X)
    post_pts = [
        pt(-1.38, 0.0, 0.28),
        pt(-1.46, 0.02, 0.68),
        pt(-1.40, -0.02, 1.08),
        pt(-1.54, 0.0, 1.44),
        pt(-1.76, 0.0, 1.56),
        pt(-1.94, 0.0, 1.44),
    ]
    post_rads = [0.068 * scale, 0.058 * scale, 0.052 * scale, 0.046 * scale, 0.038 * scale, 0.028 * scale]
    mb.curved_tube(post_pts, post_rads, segs=7, mat="oak_dark")
    # Decorative side-twig curl & rope lashings on the lantern post
    twig_pts = [pt(-1.43, 0.0, 1.06), pt(-1.26, 0.08, 1.22), pt(-1.18, 0.10, 1.32)]
    mb.curved_tube(twig_pts, [0.032 * scale, 0.022 * scale, 0.012 * scale], segs=5, mat="oak_dark")
    mb.cylinder(0.068 * scale, 0.068 * scale, 0.08 * scale, segs=7, center=pt(-1.44, 0.0, 0.62),
                rot=(0, 0, yaw), mat="rope_hemp")

    # Hanging teardrop blossom lantern suspended from the crooked bow hook
    mb.blossom_lantern(pt(-1.94, 0.0, 1.15), scale=1.08 * scale, glow_mat="lantern_blossom", cage_mat="oak_dark")

    # Optional resting wooden steering oar + traveler's satchel
    if include_paddle:
        p_shaft = [pt(-0.82, 0.44, 0.43), pt(0.20, 0.49, 0.42), pt(1.22, 0.40, 0.43)]
        mb.curved_tube(p_shaft, 0.028 * scale, segs=6, mat="plank_light")
        mb.box((0.52 * scale, 0.16 * scale, 0.032 * scale), center=pt(1.38, 0.37, 0.43),
               rot=(0.12, 0.0, yaw - 0.08), mat="oak_warm", bevel=0.008 * scale)
        # Coiled mooring rope at stern
        mb.cylinder(0.16 * scale, 0.15 * scale, 0.08 * scale, segs=10, center=pt(1.06, -0.14, 0.16),
                    rot=(0, 0, yaw), mat="rope_hemp", bevel=0.02 * scale)
        mb.box((0.26 * scale, 0.18 * scale, 0.16 * scale), center=pt(0.02, -0.22, 0.21),
               rot=(0, 0, yaw + 0.35), mat="leather_brown", bevel=0.025 * scale)


def _add_spring_spirit(mb, offset=(0.0, 0.0, 0.0), yaw=0.0, pose="seated", scale=1.0):
    """Add an adorable glowing alabaster-white BitCraft spring spirit companion (seated or standing)."""
    m_all = Matrix.Translation(offset) @ Euler((0.0, 0.0, yaw), "XYZ").to_matrix().to_4x4() @ Matrix.Scale(scale, 4)

    def pt(x, y, z):
        p = m_all @ Vector((x, y, z))
        return (p.x, p.y, p.z)

    # Plump pear-shaped luminous spirit torso
    bm_body = bmesh.new()
    bmesh.ops.create_icosphere(bm_body, subdivisions=2, radius=0.22)
    for v in bm_body.verts:
        taper = 0.82 if v.co.z > 0 else 1.08
        v.co.x *= 0.94 * taper
        v.co.y *= 1.04 * taper
        v.co.z *= 1.18 if pose == "standing" else 1.02
    body_z = 0.30 if pose == "standing" else 0.21
    bmesh.ops.transform(bm_body, matrix=m_all @ Matrix.Translation((0.0, 0.0, body_z)), verts=bm_body.verts)
    mb._add(bm_body, "spirit_ivory")

    # Rounded head tilted gently forward-curious
    head_z = 0.56 if pose == "standing" else 0.44
    head_y = -0.03 if pose == "seated" else 0.0
    bm_head = bmesh.new()
    bmesh.ops.create_icosphere(bm_head, subdivisions=2, radius=0.19)
    for v in bm_head.verts:
        v.co.x *= 1.08
        v.co.y *= 0.98
        v.co.z *= 0.92
    bmesh.ops.transform(bm_head, matrix=m_all @ Matrix.Translation((0.0, head_y, head_z)), verts=bm_head.verts)
    mb._add(bm_head, "spirit_ivory")

    # Two pointed stylized cat/kodama ears
    for side in (-1, 1):
        ear_pts = [
            pt(side * 0.11, head_y, head_z + 0.11),
            pt(side * 0.16, head_y - 0.01, head_z + 0.24),
            pt(side * 0.18, head_y - 0.02, head_z + 0.31),
        ]
        mb.curved_tube(ear_pts, [0.065 * scale, 0.042 * scale, 0.012 * scale], segs=6, mat="spirit_ivory")

    # Tiny expressive dark eyes + gentle rose-blush cheek/chest glow
    for side in (-1, 1):
        mb.rock_blob(0.026 * scale, scale=(1.0, 0.8, 1.15), center=pt(side * 0.072, head_y - 0.165, head_z + 0.01),
                     mat="axolotl_pupil", subdiv=1, jitter=0.04, flatten_bottom=False)
        mb.rock_blob(0.032 * scale, scale=(1.15, 0.5, 0.7), center=pt(side * 0.115, head_y - 0.14, head_z - 0.035),
                     mat="spirit_blush", subdiv=1, jitter=0.04, flatten_bottom=False)

    # Arms, feet & wispy tail according to pose
    if pose == "seated":
        # Curled paws reaching curiously toward the lantern
        for side in (-1, 1):
            arm_pts = [
                pt(side * 0.16, -0.02, 0.30),
                pt(side * 0.18, -0.14, 0.26),
                pt(side * 0.13, -0.22, 0.25),
            ]
            mb.curved_tube(arm_pts, [0.052 * scale, 0.045 * scale, 0.038 * scale], segs=6, mat="spirit_ivory")
            # Tucked little seated feet
            mb.rock_blob(0.068 * scale, scale=(0.85, 1.25, 0.65), center=pt(side * 0.11, -0.15, 0.06),
                         mat="spirit_ivory", subdiv=1, jitter=0.05, flatten_bottom=True)
        # Curled little tail behind
        tail_pts = [pt(0.0, 0.18, 0.12), pt(0.08, 0.28, 0.18), pt(0.14, 0.26, 0.28)]
        mb.curved_tube(tail_pts, [0.05 * scale, 0.038 * scale, 0.018 * scale], segs=6, mat="spirit_ivory")
    else:
        # Standing alert with happy outstretched waving arms
        for side in (-1, 1):
            arm_pts = [
                pt(side * 0.16, 0.0, 0.39),
                pt(side * 0.27, -0.06, 0.44),
                pt(side * 0.34, -0.10, 0.52),
            ]
            mb.curved_tube(arm_pts, [0.052 * scale, 0.044 * scale, 0.036 * scale], segs=6, mat="spirit_ivory")
            # Sturdy stubby legs
            mb.cylinder(0.055 * scale, 0.062 * scale, 0.14 * scale, segs=6, center=pt(side * 0.09, 0.0, 0.07),
                        rot=(0, 0, yaw), mat="spirit_ivory")
        tail_pts = [pt(0.0, 0.18, 0.18), pt(-0.04, 0.32, 0.26), pt(-0.02, 0.38, 0.40)]
        mb.curved_tube(tail_pts, [0.052 * scale, 0.038 * scale, 0.016 * scale], segs=6, mat="spirit_ivory")


def _add_wellspring_axolotl(mb, offset=(0.0, 0.0, 0.0), yaw=0.0, scale=1.0, surfacing=False):
    """Add the friendly bioluminescent cyan & amethyst Wellspring Axolotl guardian."""
    m_all = Matrix.Translation(offset) @ Euler((0.0, 0.0, yaw), "XYZ").to_matrix().to_4x4() @ Matrix.Scale(scale, 4)

    def pt(x, y, z):
        p = m_all @ Vector((x, y, z))
        return (p.x, p.y, p.z)

    # Head faces +X; body curves gracefully toward -X with subtle S-swim wave
    # Broad, friendly, dome-snouted axolotl head (iconic rounded silhouette from the Three.js post!)
    bm_head = bmesh.new()
    bmesh.ops.create_icosphere(bm_head, subdivisions=2, radius=0.66)
    for v in bm_head.verts:
        # Slightly wider cheeks, tapering smoothly toward a rounded snout (+X), flattened chin
        if v.co.x > 0:
            taper_y = max(0.58, 1.0 - (v.co.x / 0.72) * 0.32)
            v.co.y *= 1.08 * taper_y
            v.co.x *= 1.24
            v.co.z *= 0.86 if v.co.z > 0 else 0.62
        else:
            v.co.y *= 1.12
            v.co.x *= 1.02
            v.co.z *= 0.90 if v.co.z > 0 else 0.68
    head_z = 0.24 if surfacing else 0.56
    bmesh.ops.transform(bm_head, matrix=m_all @ Matrix.Translation((0.72, 0.0, head_z)), verts=bm_head.verts)
    mb._add(bm_head, "axolotl_skin")

    # Luminous pale-cyan belly/chin under-shell & dappled glowing spots along forehead
    bm_chin = bmesh.new()
    bmesh.ops.create_icosphere(bm_chin, subdivisions=2, radius=0.52)
    for v in bm_chin.verts:
        v.co.x *= 1.25
        v.co.y *= 0.96
        v.co.z *= 0.42
    bmesh.ops.transform(bm_chin, matrix=m_all @ Matrix.Translation((0.76, 0.0, head_z - 0.22)), verts=bm_chin.verts)
    mb._add(bm_chin, "axolotl_belly")

    for sx, sy, sz, sr in (
        (0.86, 0.16, head_z + 0.46, 0.095),
        (0.62, -0.22, head_z + 0.48, 0.11),
        (0.45, 0.14, head_z + 0.50, 0.085),
        (1.06, -0.10, head_z + 0.34, 0.075),
    ):
        mb.rock_blob(sr * scale, scale=(1.1, 1.0, 0.35), center=pt(sx, sy, sz),
                     mat="axolotl_belly", subdiv=1, jitter=0.08, flatten_bottom=False)

    # Large luminous warm golden-amber lantern eyes (dark slate socket ring + glowing amber iris!)
    for side in (-1, 1):
        eye_center = pt(0.97, side * 0.45, head_z + 0.13)
        # Dark blue-slate eyelid ring framing the amber glow snugly against the cheek
        mb.rock_blob(0.175 * scale, scale=(1.02, 0.52, 1.02), center=eye_center,
                     rot=(0, 0, yaw + side * 0.32), mat="grotto_slate", subdiv=2, jitter=0.02, flatten_bottom=False)
        # Bright glowing amber-gold circular eye protruding cleanly from the socket
        mb.rock_blob(0.135 * scale, scale=(0.94, 0.54, 0.94),
                     center=pt(1.00, side * 0.49, head_z + 0.13),
                     rot=(0, 0, yaw + side * 0.32), mat="axolotl_eye", subdiv=2, jitter=0.02, flatten_bottom=False)

    # Six branching luminous amethyst-magenta external gill fronds fanning behind cheeks!
    for side in (-1, 1):
        gill_specs = [
            # (z_lift, x_back, spread, length_scale)
            ( 0.46, -0.22, 0.88, 1.05),  # upper tall frond
            ( 0.14, -0.34, 1.08, 1.15),  # middle widest frond
            (-0.14, -0.28, 0.92, 0.92),  # lower cheek frond
        ]
        for z_l, x_b, spr, ls in gill_specs:
            base_p = (0.14, side * 0.56, head_z + z_l * 0.35)
            mid_p = (0.14 + x_b * 0.65 * ls, side * (0.56 + spr * 0.52 * ls), head_z + z_l * 0.82 * ls)
            tip_p = (0.14 + x_b * 1.28 * ls, side * (0.56 + spr * 0.92 * ls), head_z + z_l * 1.18 * ls)
            mb.curved_tube(
                [pt(*base_p), pt(*mid_p), pt(*tip_p)],
                [0.088 * scale, 0.068 * scale, 0.036 * scale],
                segs=6, mat="axolotl_gill",
            )
            # Feathery secondary gill branchlets springing off each frond stalk
            for frac, b_dz, b_dx in ((0.45, 0.18, -0.14), (0.75, 0.16, -0.18), (0.62, -0.14, -0.12)):
                bp = Vector(base_p).lerp(Vector(tip_p), frac)
                ep = bp + Vector((b_dx * ls, side * 0.16 * ls, b_dz * ls))
                mb.curved_tube(
                    [pt(bp.x, bp.y, bp.z), pt(ep.x, ep.y, ep.z)],
                    [0.044 * scale, 0.018 * scale],
                    segs=5, mat="axolotl_gill",
                )

    # Undulating tapered body & sinuous swimming tail extending behind head (-X)
    if surfacing:
        # Gracefully arched back dipping into the water surface behind its shoulders
        spine = [
            ( 0.36,  0.00, head_z - 0.04, 0.56),
            (-0.15,  0.06, head_z - 0.08, 0.54),
            (-0.72,  0.16, head_z - 0.22, 0.46),
            (-1.32,  0.14, head_z - 0.38, 0.34),
            (-1.88, -0.04, head_z - 0.42, 0.22),
            (-2.38, -0.22, head_z - 0.36, 0.11),
        ]
    else:
        spine = [
            ( 0.36,  0.00, head_z - 0.02, 0.56),
            (-0.15,  0.08, head_z - 0.03, 0.53),
            (-0.72,  0.20, head_z - 0.06, 0.45),
            (-1.32,  0.14, head_z - 0.09, 0.34),
            (-1.90, -0.08, head_z - 0.10, 0.22),
            (-2.48, -0.26, head_z - 0.08, 0.10),
        ]

    mb.curved_tube(
        [pt(x, y, z) for x, y, z, _ in spine],
        [r * scale for _, _, _, r in spine],
        segs=10, mat="axolotl_skin",
    )

    # Luminous striped amethyst dorsal crest & ribbon tail fin running down the spine
    for i in range(len(spine) - 1):
        x0, y0, z0, r0 = spine[i]
        x1, y1, z1, r1 = spine[i + 1]
        xm, ym, zm = (x0 + x1) * 0.5, (y0 + y1) * 0.5, (z0 + z1) * 0.5 + (r0 + r1) * 0.5
        fin_h = 0.24 + 0.05 * (i % 2)
        fin_len = math.hypot(x1 - x0, y1 - y0) * 0.92
        fin_yaw = math.atan2(y1 - y0, x1 - x0) + yaw
        fmat = "axolotl_gill" if i % 2 == 0 else "axolotl_belly"
        mb.box((fin_len * scale, 0.07 * scale, fin_h * scale), center=pt(xm, ym, zm + fin_h * 0.25),
               rot=(0, 0, fin_yaw), mat=fmat, bevel=0.015 * scale, taper_top=0.45)

    # Tail paddle ribbon at the tip
    tx, ty, tz, _ = spine[-1]
    mb.box((0.58 * scale, 0.08 * scale, 0.42 * scale), center=pt(tx - 0.22, ty - 0.06, tz + 0.04),
           rot=(0, 0, yaw + 0.32), mat="axolotl_gill", bevel=0.02 * scale, taper_top=0.65)

    # Four chunky stylized paddling limbs (only rendered in full standalone mode or submerged slightly when surfacing)
    if not surfacing:
        for lx, ly_off, leg_yaw in ((-0.08, 0.48, 0.25), (-0.08, -0.48, -0.25), (-1.12, 0.42, -0.20), (-1.12, -0.42, 0.20)):
            side = 1 if ly_off > 0 else -1
            lpts = [
                pt(lx, ly_off * 0.72, head_z - 0.20),
                pt(lx - 0.10, ly_off * 1.18, head_z - 0.36),
                pt(lx - 0.06, ly_off * 1.38, 0.09),
            ]
            mb.curved_tube(lpts, [0.14 * scale, 0.11 * scale, 0.09 * scale], segs=6, mat="axolotl_skin")
            # Cute 3-toed webbed paw
            mb.box((0.20 * scale, 0.22 * scale, 0.06 * scale), center=pt(lx - 0.02, ly_off * 1.44, 0.04),
                   rot=(0, 0, yaw + leg_yaw), mat="axolotl_belly", bevel=0.015 * scale)


# ---------------------------------------------------------------------------
# 12 Standalone Bioluminescent Grotto Models
# ---------------------------------------------------------------------------

def build_giant_cyan_mushroom():
    mb = ModelBuilder("tervain_giant_cyan_mushroom", seed=301)
    # Mossy subterranean slate root mound (-0.35 m anti-float skirt)
    mb.rock_blob(1.15, scale=(1.15, 1.05, 0.52), center=(0.0, 0.0, -0.05), mat="grotto_slate", subdiv=2, jitter=0.18)
    mb.rock_blob(0.72, scale=(1.1, 0.9, 0.48), center=(0.82, -0.42, -0.02), mat="grotto_slate_hi", subdiv=2, jitter=0.18)
    mb.rock_blob(0.66, scale=(1.0, 1.0, 0.45), center=(-0.74, 0.38, -0.04), mat="grotto_slate", subdiv=2, jitter=0.18)
    for mx, my, mz, mr in ((0.18, -0.48, 0.24, 0.44), (-0.44, 0.22, 0.22, 0.42), (0.68, 0.24, 0.16, 0.36)):
        mb.foliage_puff(mr, scale=(1.2, 1.0, 0.45), center=(mx, my, mz), mat="grotto_moss_dark", subdiv=2, jitter=0.14)

    # Towering leaning hero cyan umbrella mushroom with 24 sculpted glowing radial gills
    mb.glow_mushroom(
        base=(0.24, 0.12, 0.08), height=6.15, lean=(-1.12, 0.22),
        stem_r0=0.28, stem_r1=0.13, cap_r=2.12, cap_h=0.72,
        cap_mat="shroom_cap_cyan", gill_mat="shroom_gill_cyan", stem_mat="shroom_stem_cool",
        radial_segs=16, gill_count=24, spots=True, cap_tilt_scale=0.68,
    )
    # Secondary leaning mid-tier cyan mushroom
    mb.glow_mushroom(
        base=(0.68, -0.26, 0.05), height=3.45, lean=(0.72, -0.48),
        stem_r0=0.18, stem_r1=0.09, cap_r=1.12, cap_h=0.42,
        cap_mat="shroom_cap_cyan", gill_mat="shroom_gill_cyan", stem_mat="shroom_stem_cool",
        radial_segs=12, gill_count=16, spots=True, cap_tilt_scale=0.62,
    )
    # Small glowing companion sprout
    mb.glow_mushroom(
        base=(-0.48, -0.34, 0.06), height=1.55, lean=(-0.38, -0.42),
        stem_r0=0.11, stem_r1=0.055, cap_r=0.56, cap_h=0.25,
        cap_mat="shroom_cap_cyan", gill_mat="shroom_gill_cyan", stem_mat="shroom_stem_cool",
        radial_segs=10, gill_count=12, spots=True, cap_tilt_scale=0.55,
    )
    # Cavern ferns & rising luminous spore motes
    mb.cavern_fern((-0.82, -0.48, 0.08), scale=0.95, fronds=6, rot_z=0.4, mat="grotto_moss_teal")
    mb.cavern_fern((0.92, 0.42, 0.06), scale=0.82, fronds=5, rot_z=1.7, mat="grotto_moss_teal")
    for sx, sy, sz, sr, sm in (
        (-0.85, -0.35, 3.6, 0.065, "spore_gold"),
        (-1.25, 0.25, 4.4, 0.055, "shroom_gill_cyan"),
        (0.55, -0.75, 2.2, 0.055, "spore_rose"),
        (-0.35, 0.55, 2.8, 0.06, "shroom_gill_cyan"),
        (1.15, -0.45, 3.1, 0.05, "spore_gold"),
    ):
        mb.rock_blob(sr, scale=(1, 1, 1), center=(sx, sy, sz), mat=sm, subdiv=1, jitter=0.1, flatten_bottom=False)
    return mb.build_object()


def build_amethyst_spireshroom():
    mb = ModelBuilder("tervain_amethyst_spireshroom", seed=302)
    mb.rock_blob(0.92, scale=(1.15, 1.0, 0.48), center=(0.0, 0.0, -0.05), mat="grotto_slate", subdiv=2, jitter=0.18)
    mb.foliage_puff(0.45, scale=(1.2, 1.0, 0.42), center=(-0.38, -0.32, 0.18), mat="grotto_moss_dark", subdiv=2, jitter=0.14)
    mb.foliage_puff(0.38, scale=(1.1, 1.1, 0.42), center=(0.46, 0.28, 0.16), mat="grotto_moss_teal", subdiv=2, jitter=0.14)

    # Tall slender twilight-violet bell spire mushroom
    mb.glow_mushroom(
        base=(0.0, 0.0, 0.06), height=4.75, lean=(0.42, -0.18),
        stem_r0=0.16, stem_r1=0.08, cap_r=1.02, cap_h=0.54,
        cap_mat="shroom_cap_violet", gill_mat="shroom_gill_violet", stem_mat="shroom_stem_cool",
        radial_segs=14, gill_count=16, bell_style=True, spots=True, cap_tilt_scale=0.52,
    )
    # Mid flanking violet spire
    mb.glow_mushroom(
        base=(-0.44, 0.22, 0.04), height=3.15, lean=(-0.54, 0.26),
        stem_r0=0.13, stem_r1=0.065, cap_r=0.76, cap_h=0.40,
        cap_mat="shroom_cap_violet", gill_mat="shroom_gill_violet", stem_mat="shroom_stem_cool",
        radial_segs=12, gill_count=14, bell_style=True, spots=True, cap_tilt_scale=0.55,
    )
    # Small violet bud
    mb.glow_mushroom(
        base=(0.42, 0.24, 0.04), height=1.55, lean=(0.34, 0.32),
        stem_r0=0.09, stem_r1=0.048, cap_r=0.44, cap_h=0.26,
        cap_mat="shroom_cap_violet", gill_mat="shroom_gill_violet", stem_mat="shroom_stem_cool",
        radial_segs=10, gill_count=10, bell_style=True, spots=True, cap_tilt_scale=0.50,
    )
    mb.cavern_fern((0.55, -0.45, 0.06), scale=0.82, fronds=6, rot_z=0.9, mat="grotto_moss_teal")
    for sx, sy, sz, sr in ((0.42, -0.42, 2.9, 0.055), (-0.62, 0.35, 2.2, 0.05), (0.15, 0.45, 3.8, 0.055)):
        mb.rock_blob(sr, scale=(1, 1, 1), center=(sx, sy, sz), mat="spore_rose", subdiv=1, jitter=0.1, flatten_bottom=False)
    return mb.build_object()


def build_amber_honeycaps():
    mb = ModelBuilder("tervain_amber_honeycaps", seed=303)
    mb.rock_blob(1.05, scale=(1.2, 1.0, 0.46), center=(0.0, 0.0, -0.05), mat="grotto_slate", subdiv=2, jitter=0.18)
    mb.rock_blob(0.68, scale=(1.0, 1.0, 0.42), center=(-0.78, -0.25, -0.04), mat="grotto_slate_hi", subdiv=2, jitter=0.18)
    mb.foliage_puff(0.46, scale=(1.3, 1.0, 0.42), center=(0.45, -0.35, 0.16), mat="grotto_moss_dark", subdiv=2, jitter=0.14)

    # Four-tier warm ochre/honey-amber umbrella grove
    specs = [
        ((-0.12, 0.10, 0.05), 3.45, (-0.32, 0.18), 0.17, 0.085, 1.24, 0.44, 18),
        (( 0.62, -0.22, 0.04), 2.35, ( 0.48, -0.26), 0.13, 0.068, 0.88, 0.34, 14),
        ((-0.78, -0.28, 0.03), 1.55, (-0.36, -0.24), 0.10, 0.052, 0.58, 0.24, 12),
        (( 0.18, 0.56, 0.03), 0.98, ( 0.18, 0.22), 0.075, 0.040, 0.38, 0.18, 10),
    ]
    for base, h, lean, r0, r1, cr, ch, gc in specs:
        mb.glow_mushroom(
            base=base, height=h, lean=lean, stem_r0=r0, stem_r1=r1, cap_r=cr, cap_h=ch,
            cap_mat="shroom_cap_amber", gill_mat="shroom_gill_amber", stem_mat="shroom_stem_warm",
            radial_segs=14 if cr > 0.8 else 10, gill_count=gc, spots=True, cap_tilt_scale=0.48,
        )
    mb.cavern_fern((-0.52, 0.62, 0.05), scale=0.80, fronds=6, rot_z=0.3, mat="grotto_moss_teal")
    for sx, sy, sz in ((-0.45, -0.45, 2.2), (0.65, 0.35, 1.8), (0.10, -0.52, 2.9)):
        mb.rock_blob(0.055, scale=(1, 1, 1), center=(sx, sy, sz), mat="spore_gold", subdiv=1, jitter=0.1, flatten_bottom=False)
    return mb.build_object()


def build_grotto_lantern_skiff():
    mb = ModelBuilder("tervain_grotto_lantern_skiff", seed=304)
    _add_lantern_skiff(mb, offset=(0.0, 0.0, 0.0), yaw=0.0, scale=1.0, include_paddle=True)
    return mb.build_object(ground_offset=0.0)


def build_wellspring_axolotl():
    mb = ModelBuilder("tervain_wellspring_axolotl", seed=305)
    _add_wellspring_axolotl(mb, offset=(0.0, 0.0, 0.0), yaw=0.0, scale=1.0, surfacing=False)
    return mb.build_object(ground_offset=0.0)


def build_spring_spirit_pair():
    mb = ModelBuilder("tervain_spring_spirit_pair", seed=306)
    # Mossy wet river-slate base stones framing the twin spring spirits
    mb.rock_blob(0.42, scale=(1.15, 1.0, 0.36), center=(-0.44, 0.0, 0.04), mat="grotto_slate", subdiv=2, jitter=0.15)
    mb.foliage_puff(0.24, scale=(1.2, 1.0, 0.38), center=(-0.62, 0.20, 0.14), mat="grotto_moss_teal", subdiv=1, jitter=0.12)
    mb.rock_blob(0.36, scale=(1.05, 1.0, 0.32), center=(0.46, 0.04, 0.02), mat="grotto_slate_hi", subdiv=2, jitter=0.15)
    # Seated curious spirit + standing waving spirit
    _add_spring_spirit(mb, offset=(-0.42, -0.02, 0.16), yaw=0.35, pose="seated", scale=1.0)
    _add_spring_spirit(mb, offset=(0.44, 0.02, 0.12), yaw=-0.28, pose="standing", scale=1.02)
    # Floating golden & rose-pink trust sparkles dancing above them
    for sx, sy, sz, sm in (
        (-0.08, -0.08, 0.92, "spore_gold"),
        (0.16, 0.05, 1.06, "spore_rose"),
        (0.54, -0.10, 0.98, "spore_gold"),
        (-0.48, 0.12, 0.84, "shroom_gill_cyan"),
    ):
        mb.rock_blob(0.045, scale=(1, 1, 1), center=(sx, sy, sz), mat=sm, subdiv=1, jitter=0.1, flatten_bottom=False)
    return mb.build_object(ground_offset=0.0)


def build_grotto_arch_cliff():
    mb = ModelBuilder("tervain_grotto_arch_cliff", seed=307)
    # Twin stepped faceted blue-slate cavern cliff abutments (-0.35 m foundation skirt)
    for side in (-1, 1):
        mb.rock_blob(1.55, scale=(1.0, 1.15, 1.45), center=(side * 2.35, 0.0, 0.95), mat="grotto_slate", subdiv=2, jitter=0.20)
        mb.rock_blob(1.25, scale=(1.05, 1.0, 1.35), center=(side * 2.15, 0.15, 2.65), mat="grotto_slate_hi", subdiv=2, jitter=0.20)
        mb.rock_blob(1.10, scale=(1.1, 0.95, 0.95), center=(side * 1.55, -0.05, 4.10), mat="grotto_slate", subdiv=2, jitter=0.18)
        # Cascading teal moss banks & shoreline cavern ferns
        mb.foliage_puff(0.85, scale=(1.2, 1.0, 0.55), center=(side * 2.65, -0.75, 0.65), mat="grotto_moss_dark", subdiv=2, jitter=0.15)
        mb.foliage_puff(0.68, scale=(1.1, 1.0, 0.55), center=(side * 2.35, -0.55, 2.35), mat="grotto_moss_teal", subdiv=2, jitter=0.15)
        mb.cavern_fern((side * 2.55, -1.15, 0.15), scale=1.05, fronds=6, rot_z=side * 0.6, mat="grotto_moss_teal")

    # Overarching faceted cavern stone crown bridging the grotto entrance
    for i, (ax, ay, az, r, sc) in enumerate([
        (-0.85, 0.05, 4.82, 0.98, (1.15, 1.0, 0.72)),
        ( 0.00, 0.12, 5.05, 1.06, (1.25, 1.05, 0.70)),
        ( 0.85, 0.05, 4.82, 0.98, (1.15, 1.0, 0.72)),
    ]):
        mb.rock_blob(r, scale=sc, center=(ax, ay, az),
                     mat="grotto_slate_hi" if i == 1 else "grotto_slate", subdiv=2, jitter=0.18, flatten_bottom=False)
    mb.foliage_puff(0.95, scale=(1.55, 0.95, 0.42), center=(0.0, -0.15, 5.52), mat="grotto_moss_dark", subdiv=2, jitter=0.16)

    # Weeping dark vine tendrils dangling from the arch soffit with luminous cyan dew beads
    for idx, (vx, vy, top_z, drop) in enumerate([
        (-1.25, -0.35, 4.25, 1.55),
        (-0.75, -0.45, 4.58, 1.95),
        (-0.20, -0.42, 4.72, 1.35),
        ( 0.38, -0.48, 4.68, 2.05),
        ( 0.92, -0.38, 4.48, 1.65),
        ( 1.38, -0.25, 4.15, 1.40),
        (-0.52,  0.35, 4.62, 1.75),
        ( 0.64,  0.32, 4.55, 1.80),
    ]):
        sway = 0.16 if idx % 2 == 0 else -0.14
        vpts = [
            (vx, vy, top_z),
            (vx + sway * 0.4, vy - 0.05, top_z - drop * 0.35),
            (vx - sway * 0.3, vy + 0.04, top_z - drop * 0.72),
            (vx + sway * 0.2, vy, top_z - drop),
        ]
        mb.curved_tube(vpts, [0.055, 0.042, 0.030, 0.016], segs=5, mat="grotto_vine")
        # Glowing cyan/gold spore dewdrop clinging near tendril tip
        mb.rock_blob(0.058, scale=(0.9, 0.9, 1.25), center=(vpts[-1][0], vpts[-1][1], vpts[-1][2] - 0.04),
                     mat="shroom_gill_cyan" if idx % 3 != 0 else "spore_gold", subdiv=1, jitter=0.06, flatten_bottom=False)

    # Clinging glowing cyan & violet shelf mushrooms along rock crevices
    mb.glow_mushroom(
        base=(-1.95, -0.78, 1.85), height=0.82, lean=(0.35, -0.35),
        stem_r0=0.07, stem_r1=0.04, cap_r=0.46, cap_h=0.20,
        cap_mat="shroom_cap_cyan", gill_mat="shroom_gill_cyan", radial_segs=10, gill_count=10,
    )
    mb.glow_mushroom(
        base=(1.92, -0.72, 2.35), height=0.78, lean=(-0.32, -0.34),
        stem_r0=0.065, stem_r1=0.038, cap_r=0.42, cap_h=0.22,
        cap_mat="shroom_cap_violet", gill_mat="shroom_gill_violet", radial_segs=10, gill_count=10, bell_style=True,
    )
    return mb.build_object()


def build_grotto_fern_cluster():
    mb = ModelBuilder("tervain_grotto_fern_cluster", seed=308)
    # Tiered wet blue-slate shoreline stones
    mb.rock_blob(0.95, scale=(1.25, 1.05, 0.52), center=(0.0, 0.0, 0.08), mat="grotto_slate", subdiv=2, jitter=0.18)
    mb.rock_blob(0.68, scale=(1.1, 0.95, 0.48), center=(0.82, 0.25, 0.04), mat="grotto_slate_hi", subdiv=2, jitter=0.18)
    mb.rock_blob(0.62, scale=(1.05, 1.1, 0.45), center=(-0.78, -0.22, 0.02), mat="grotto_slate", subdiv=2, jitter=0.18)
    # Thick stylized teal moss pillows
    for mx, my, mz, mr, mat in (
        (-0.22, 0.14, 0.42, 0.46, "grotto_moss_dark"),
        ( 0.48, -0.18, 0.34, 0.40, "grotto_moss_teal"),
        (-0.68, -0.25, 0.28, 0.36, "grotto_moss_teal"),
        ( 0.78, 0.32, 0.30, 0.34, "grotto_moss_dark"),
    ):
        mb.foliage_puff(mr, scale=(1.25, 1.05, 0.46), center=(mx, my, mz), mat=mat, subdiv=2, jitter=0.14)

    # 5 arched radiating BitCraft cavern ferns
    mb.cavern_fern((0.0, 0.05, 0.44), scale=1.18, fronds=8, rot_z=0.2, mat="grotto_moss_teal")
    mb.cavern_fern((-0.72, -0.28, 0.26), scale=0.92, fronds=6, rot_z=1.1, mat="grotto_moss_dark")
    mb.cavern_fern((0.82, 0.24, 0.28), scale=0.88, fronds=6, rot_z=2.3, mat="grotto_moss_teal")
    mb.cavern_fern((0.32, -0.68, 0.14), scale=0.78, fronds=5, rot_z=0.7, mat="grotto_moss_teal")
    mb.cavern_fern((-0.38, 0.68, 0.16), scale=0.76, fronds=5, rot_z=1.9, mat="grotto_moss_dark")

    # Baby glowing cyan & honey-amber mushrooms peeking through the ferns
    mb.glow_mushroom(
        base=(-0.38, -0.52, 0.15), height=0.82, lean=(-0.18, -0.20),
        stem_r0=0.055, stem_r1=0.032, cap_r=0.34, cap_h=0.17,
        cap_mat="shroom_cap_cyan", gill_mat="shroom_gill_cyan", radial_segs=10, gill_count=10,
    )
    mb.glow_mushroom(
        base=(0.56, -0.46, 0.16), height=0.68, lean=(0.18, -0.16),
        stem_r0=0.05, stem_r1=0.028, cap_r=0.30, cap_h=0.15,
        cap_mat="shroom_cap_amber", gill_mat="shroom_gill_amber", stem_mat="shroom_stem_warm",
        radial_segs=10, gill_count=8,
    )
    return mb.build_object(ground_offset=-0.22)


def build_spore_lantern_shrine():
    mb = ModelBuilder("tervain_spore_lantern_shrine", seed=309)
    # Stepped hexagonal slate shrine plinth (-0.35 m anti-float skirt)
    mb.hex_prism(2.15, 0.62, center=(0, 0, -0.04), mat="grotto_slate", bevel=0.05, taper_top=0.96)
    mb.hex_prism(1.55, 0.26, center=(0, 0, 0.40), mat="grotto_slate_hi", bevel=0.04, taper_top=0.95)
    # Recessed hexagonal glowing springwater offering basin
    mb.hex_prism(0.96, 0.24, center=(0, -0.26, 0.62), mat="grotto_slate", bevel=0.03)
    mb.hex_prism(0.78, 0.16, center=(0, -0.26, 0.68), mat="water_grotto", bevel=0.0)
    mb.ripple_ring((0.0, -0.26, 0.77), 0.34, thickness=0.035, segs=18, mat="ripple_cyan")
    mb.ripple_ring((0.0, -0.26, 0.77), 0.56, thickness=0.028, segs=18, mat="ripple_violet", broken=True)

    # Curved mossy carved monolith arch behind the basin suspending a glowing blossom lantern
    arch_pts = [
        (-0.88, 0.56, 0.45),
        (-0.96, 0.58, 1.45),
        (-0.78, 0.48, 2.38),
        (-0.22, 0.26, 2.96),
        ( 0.38, 0.08, 3.02),
        ( 0.72, -0.10, 2.74),
    ]
    arch_rads = [0.34, 0.30, 0.26, 0.22, 0.18, 0.12]
    mb.curved_tube(arch_pts, arch_rads, segs=7, mat="grotto_slate_hi")
    # Secondary balancing right stone pillar
    mb.box((0.52, 0.46, 1.65), center=(0.88, 0.52, 1.25), rot=(0.06, -0.10, 0.18), mat="grotto_slate", bevel=0.05, taper_top=0.78)
    # Glowing carved spring-accord rune inlaid on the main stone arch
    mb.box((0.12, 0.06, 0.56), center=(-0.92, 0.31, 1.48), mat="glow_rune", bevel=0.01)
    mb.box((0.30, 0.06, 0.10), center=(-0.92, 0.31, 1.62), mat="glow_rune", bevel=0.01)

    # Suspended warm blossom lantern glowing directly above the basin
    mb.blossom_lantern((0.62, -0.14, 2.34), scale=1.22, glow_mat="lantern_blossom", cage_mat="oak_dark")

    # Moss cushions & glowing companion mushrooms hugging the shrine steps
    mb.foliage_puff(0.46, scale=(1.2, 1.0, 0.45), center=(-1.12, 0.58, 0.62), mat="grotto_moss_teal", subdiv=2, jitter=0.14)
    mb.foliage_puff(0.42, scale=(1.1, 1.0, 0.42), center=(1.08, 0.52, 0.58), mat="grotto_moss_dark", subdiv=2, jitter=0.14)
    mb.glow_mushroom(
        base=(-1.35, -0.18, 0.24), height=1.35, lean=(-0.32, -0.20),
        stem_r0=0.08, stem_r1=0.045, cap_r=0.48, cap_h=0.22,
        cap_mat="shroom_cap_cyan", gill_mat="shroom_gill_cyan", radial_segs=10, gill_count=12,
    )
    mb.glow_mushroom(
        base=(1.28, -0.12, 0.24), height=1.18, lean=(0.28, -0.22),
        stem_r0=0.075, stem_r1=0.04, cap_r=0.42, cap_h=0.24,
        cap_mat="shroom_cap_violet", gill_mat="shroom_gill_violet", radial_segs=10, gill_count=10, bell_style=True,
    )
    for sx, sy, sz, sm in ((0.18, -0.22, 1.42, "spore_gold"), (-0.28, -0.12, 1.85, "spore_rose"), (0.42, 0.10, 1.68, "spore_gold")):
        mb.rock_blob(0.055, scale=(1, 1, 1), center=(sx, sy, sz), mat=sm, subdiv=1, jitter=0.08, flatten_bottom=False)
    return mb.build_object()


def build_weeping_tendril_pillar():
    mb = ModelBuilder("tervain_weeping_tendril_pillar", seed=310)
    # Multi-tier sculpted subterranean stalagmite/stalactite stone column
    col_pts = [
        (0.0, 0.0, -0.35),
        (0.08, -0.05, 1.15),
        (-0.08, 0.08, 2.65),
        (0.06, -0.04, 4.25),
        (-0.04, 0.04, 5.75),
    ]
    col_rads = [1.18, 0.86, 0.72, 0.84, 1.24]
    mb.curved_tube(col_pts, col_rads, segs=7, mat="grotto_slate")
    # Faceted rock buttress ribs & crown overhang ledges
    for i in range(4):
        a = i * math.pi * 0.5 + 0.35
        mb.rock_blob(0.68, scale=(0.95, 0.95, 1.45), center=(math.cos(a) * 0.82, math.sin(a) * 0.82, 0.55),
                     mat="grotto_slate_hi" if i % 2 == 0 else "grotto_slate", subdiv=2, jitter=0.18)
        mb.rock_blob(0.76, scale=(1.1, 1.0, 0.65), center=(math.cos(a + 0.4) * 0.95, math.sin(a + 0.4) * 0.95, 5.45),
                     mat="grotto_slate_hi", subdiv=2, jitter=0.18, flatten_bottom=False)

    # Terraced moss collars & spiraling luminous bracket mushrooms
    mb.foliage_puff(0.75, scale=(1.2, 1.1, 0.45), center=(0.45, -0.55, 1.45), mat="grotto_moss_teal", subdiv=2, jitter=0.15)
    mb.foliage_puff(0.72, scale=(1.15, 1.1, 0.45), center=(-0.48, 0.45, 3.35), mat="grotto_moss_dark", subdiv=2, jitter=0.15)

    for idx, (ang, z_h, cm, gm) in enumerate([
        (-0.7, 1.55, "shroom_cap_cyan", "shroom_gill_cyan"),
        ( 0.8, 2.35, "shroom_cap_violet", "shroom_gill_violet"),
        ( 2.3, 3.15, "shroom_cap_cyan", "shroom_gill_cyan"),
        (-1.8, 3.95, "shroom_cap_amber", "shroom_gill_amber"),
    ]):
        bx, by = math.cos(ang) * 0.68, math.sin(ang) * 0.68
        mb.glow_mushroom(
            base=(bx, by, z_h), height=0.72, lean=(math.cos(ang) * 0.48, math.sin(ang) * 0.48),
            stem_r0=0.075, stem_r1=0.042, cap_r=0.48, cap_h=0.22,
            cap_mat=cm, gill_mat=gm, stem_mat="shroom_stem_cool", radial_segs=10, gill_count=10,
        )

    # 8 sweeping hanging cavern vine tendrils tipped with glowing spore beads
    for i in range(8):
        a = 2.0 * math.pi * i / 8.0 + 0.2
        r = 1.28 + (i % 2) * 0.24
        drop = 2.35 + (i % 3) * 0.75
        vx, vy = math.cos(a) * r, math.sin(a) * r
        vpts = [
            (vx * 0.88, vy * 0.88, 5.45),
            (vx * 1.04, vy * 1.04, 5.45 - drop * 0.35),
            (vx * 0.96, vy * 0.96, 5.45 - drop * 0.72),
            (vx * 1.02, vy * 1.02, 5.45 - drop),
        ]
        mb.curved_tube(vpts, [0.052, 0.040, 0.028, 0.015], segs=5, mat="grotto_vine")
        mb.rock_blob(0.06, scale=(0.9, 0.9, 1.25), center=(vpts[-1][0], vpts[-1][1], vpts[-1][2] - 0.05),
                     mat="shroom_gill_cyan" if i % 2 == 0 else "spore_gold", subdiv=1, jitter=0.06, flatten_bottom=False)
    return mb.build_object()


def build_grotto_dock_pier():
    mb = ModelBuilder("tervain_grotto_dock_pier", seed=311)
    # Mossy shoreline stone abutment at rear (+Y) & wet-oak pilings
    mb.rock_blob(1.15, scale=(1.35, 0.85, 0.58), center=(0.0, 1.55, 0.12), mat="grotto_slate", subdiv=2, jitter=0.18)
    mb.foliage_puff(0.55, scale=(1.3, 0.9, 0.42), center=(-0.75, 1.42, 0.46), mat="grotto_moss_teal", subdiv=2, jitter=0.14)
    mb.foliage_puff(0.48, scale=(1.2, 0.9, 0.42), center=(0.78, 1.38, 0.42), mat="grotto_moss_dark", subdiv=2, jitter=0.14)

    for px in (-0.82, 0.82):
        for py, ph in ((-1.48, 1.15), (-0.42, 0.98), (0.64, 0.98)):
            mb.cylinder(0.11, 0.095, ph + 0.35, segs=7, center=(px, py, ph * 0.5 - 0.18), mat="oak_dark", bevel=0.015)
            # Moss collar near waterline
            mb.foliage_puff(0.17, scale=(1.1, 1.1, 0.55), center=(px, py, 0.08), mat="grotto_moss_dark", subdiv=1, jitter=0.12)

    # Longitudinal stringers + hand-laid BitCraft chamfered deck planks
    for sx in (-0.64, 0.0, 0.64):
        mb.box((0.12, 3.25, 0.12), center=(sx, -0.05, 0.64), mat="oak_dark", bevel=0.012)
    for i in range(11):
        py = -1.55 + i * 0.30
        wob_z = 0.012 * math.sin(i * 1.9)
        wob_w = 1.96 + 0.06 * math.cos(i * 2.3)
        mb.box((wob_w, 0.255, 0.068), center=(0.0, py, 0.73 + wob_z),
               rot=(0.0, 0.0, 0.015 * math.sin(i * 2.1)),
               mat="skiff_timber" if i % 3 != 0 else "plank_light", bevel=0.014)

    # Crooked driftwood pier lantern post at front-left corner suspending a warm blossom lantern
    post_pts = [
        (-0.82, -1.48, 0.68),
        (-0.86, -1.52, 1.38),
        (-0.78, -1.48, 2.02),
        (-0.96, -1.62, 2.48),
        (-1.26, -1.82, 2.58),
        (-1.42, -1.92, 2.42),
    ]
    mb.curved_tube(post_pts, [0.095, 0.082, 0.072, 0.062, 0.050, 0.036], segs=7, mat="oak_dark")
    mb.blossom_lantern((-1.42, -1.92, 2.08), scale=1.22, glow_mat="lantern_blossom", cage_mat="oak_dark")

    # Mooring bollard + coiled rope on front-right corner
    mb.cylinder(0.11, 0.12, 0.42, segs=8, center=(0.82, -1.48, 0.94), mat="oak_dark", bevel=0.02)
    mb.cylinder(0.14, 0.14, 0.10, segs=8, center=(0.82, -1.48, 0.88), mat="rope_hemp")
    mb.cylinder(0.22, 0.20, 0.10, segs=10, center=(0.48, -1.24, 0.80), mat="rope_hemp", bevel=0.02)

    # Woven mushroom-foraging basket filled with glowing cyan & amber mini-caps
    mb.cylinder(0.22, 0.28, 0.34, segs=10, center=(0.52, 0.38, 0.94), mat="cloth_ochre", bevel=0.02)
    for mx, my, mz, cm, gm in (
        (0.46, 0.34, 1.12, "shroom_cap_cyan", "shroom_gill_cyan"),
        (0.58, 0.42, 1.14, "shroom_cap_amber", "shroom_gill_amber"),
        (0.50, 0.45, 1.11, "shroom_cap_violet", "shroom_gill_violet"),
    ):
        mb.rock_blob(0.11, scale=(1.1, 1.0, 0.55), center=(mx, my, mz), mat=cm, subdiv=1, jitter=0.08)
        mb.rock_blob(0.08, scale=(1.0, 1.0, 0.32), center=(mx, my, mz - 0.03), mat=gm, subdiv=1, jitter=0.05)

    # Tiny glowing sprout beside rear rocks
    mb.glow_mushroom(
        base=(-1.08, 1.12, 0.28), height=1.08, lean=(-0.22, -0.18),
        stem_r0=0.065, stem_r1=0.036, cap_r=0.40, cap_h=0.18,
        cap_mat="shroom_cap_cyan", gill_mat="shroom_gill_cyan", radial_segs=10, gill_count=10,
    )
    return mb.build_object()


def build_hex_grotto_pool():
    mb = ModelBuilder("tervain_hex_grotto_pool", seed=312)
    # Exact BitCraft SmallHexTile (R = 3.333333 m) stepped slate rim & subterranean pool basin
    R = SMALL_HEX_OUTER_RADIUS
    mb.hex_prism(R, 0.65, center=(0, 0, -0.26), mat="grotto_slate", bevel=0.05, taper_top=0.98)
    # Mirror-dark subterranean spring pool filling the center
    mb.hex_prism(R * 0.86, 0.14, center=(0, 0, 0.04), mat="water_grotto", bevel=0.0)

    # Concentric luminous cyan & violet ripple rings floating just above the mirror water
    mb.ripple_ring((-0.25, -0.18, 0.12), 0.72, thickness=0.055, segs=24, mat="ripple_cyan", broken=False)
    mb.ripple_ring((-0.25, -0.18, 0.12), 1.24, thickness=0.045, segs=28, mat="ripple_violet", broken=True)
    mb.ripple_ring((-0.25, -0.18, 0.12), 1.72, thickness=0.036, segs=30, mat="ripple_cyan", broken=True)

    # Sculpted rocky shoreline rim boulders around 4 edges of the hex so water stays open at front
    for ang, r_s, sc, mat in (
        ( 0.52, 0.74, (1.2, 0.95, 0.56), "grotto_slate_hi"),
        ( 1.28, 0.82, (1.3, 1.05, 0.68), "grotto_slate"),
        ( 2.08, 0.76, (1.2, 1.00, 0.58), "grotto_slate_hi"),
        ( 2.84, 0.68, (1.1, 0.95, 0.52), "grotto_slate"),
        (-0.32, 0.60, (1.1, 0.90, 0.45), "grotto_slate"),
    ):
        px, py = math.cos(ang) * (R * 0.76), math.sin(ang) * (R * 0.76)
        mb.rock_blob(r_s, scale=sc, center=(px, py, 0.24), mat=mat, subdiv=2, jitter=0.18)
        mb.foliage_puff(r_s * 0.55, scale=(1.2, 1.0, 0.45), center=(px * 0.94, py * 0.94, 0.52),
                        mat="grotto_moss_teal" if ang > 1.0 else "grotto_moss_dark", subdiv=2, jitter=0.14)

    # Shoreline ferns + glowing miniature cyan & amber mushrooms along the back bank
    mb.cavern_fern((1.35, 1.55, 0.44), scale=0.92, fronds=6, rot_z=0.5, mat="grotto_moss_teal")
    mb.cavern_fern((-1.55, 1.25, 0.38), scale=0.88, fronds=6, rot_z=1.8, mat="grotto_moss_teal")
    mb.glow_mushroom(
        base=(0.82, 1.72, 0.35), height=1.65, lean=(-0.38, -0.35),
        stem_r0=0.09, stem_r1=0.048, cap_r=0.58, cap_h=0.25,
        cap_mat="shroom_cap_cyan", gill_mat="shroom_gill_cyan", radial_segs=12, gill_count=14,
    )
    mb.glow_mushroom(
        base=(-1.28, 1.52, 0.32), height=1.18, lean=(0.24, -0.26),
        stem_r0=0.07, stem_r1=0.038, cap_r=0.44, cap_h=0.19,
        cap_mat="shroom_cap_amber", gill_mat="shroom_gill_amber", stem_mat="shroom_stem_warm",
        radial_segs=10, gill_count=10,
    )
    return mb.build_object()


# ---------------------------------------------------------------------------
# Hero Showcase Diorama (1x LargeHexTile, R = 10.0m)
# ---------------------------------------------------------------------------

def build_grotto_diorama():
    """Full BitCraft-style re-imagining of the viral bioluminescent grotto scene on 1x LargeHexTile (R=10m)."""
    mb = ModelBuilder("tervain_grotto_diorama", seed=399)
    R = LARGE_HEX_OUTER_RADIUS  # 10.0 m

    # 1) Grounded hexagonal subterranean basin & mirror-dark reflective spring pool
    mb.hex_prism(R, 0.80, center=(0.0, 0.5, -0.46), mat="grotto_slate", bevel=0.08, taper_top=0.99)
    # Mirror-like dark reflective cavern water covering the foreground & center pool (z = 0.0)
    mb.hex_prism(R * 0.94, 0.12, center=(0.0, 0.4, -0.06), mat="water_grotto", bevel=0.0)

    # 2) Dramatic semi-circular faceted BitCraft cavern cliff amphitheater framing left, back & right
    cliff_specs = [
        # Left cavern wall & overhang (deep midnight-indigo so glowing mushrooms & spirits POP!)
        (-7.8, -1.6, 2.2, 2.3, (1.0, 1.3, 1.7), "grotto_cliff_deep"),
        (-7.4,  1.2, 3.6, 2.5, (1.1, 1.2, 1.9), "grotto_slate"),
        (-6.6,  3.8, 4.4, 2.6, (1.1, 1.1, 2.1), "grotto_cliff_deep"),
        (-7.8,  0.4, 7.6, 2.4, (1.2, 1.5, 1.2), "grotto_cliff_deep"),
        # Back-left and deep cavern backdrop ribs
        (-4.5,  6.2, 4.8, 2.6, (1.2, 1.1, 2.2), "grotto_cliff_deep"),
        (-1.4,  7.2, 5.0, 2.8, (1.3, 1.0, 2.4), "grotto_cliff_deep"),
        ( 1.8,  7.2, 4.8, 2.7, (1.3, 1.0, 2.3), "grotto_cliff_deep"),
        ( 4.8,  6.0, 4.6, 2.5, (1.2, 1.1, 2.2), "grotto_cliff_deep"),
        # Right cavern wall & overhang (pulled outward cleanly so purple spire mushroom never clips!)
        ( 7.0,  3.6, 3.8, 2.5, (1.1, 1.2, 2.0), "grotto_cliff_deep"),
        ( 7.6,  0.8, 3.0, 2.4, (1.0, 1.3, 1.8), "grotto_slate"),
        ( 7.8, -1.8, 2.0, 2.1, (1.0, 1.2, 1.5), "grotto_cliff_deep"),
        ( 8.0,  1.0, 7.6, 2.3, (1.2, 1.4, 1.2), "grotto_cliff_deep"),
    ]
    for cx, cy, cz, r, sc, mat in cliff_specs:
        mb.rock_blob(r, scale=sc, center=(cx, cy, cz), mat=mat, subdiv=2, jitter=0.20)

    # Hanging dark ceiling tendrils framing the upper silhouette of the grotto
    for idx, (vx, vy, top_z, drop) in enumerate([
        (-5.2, 2.2, 9.2, 2.9),
        (-3.6, 3.4, 9.5, 3.4),
        (-2.2, 4.2, 9.4, 2.6),
        (-0.8, 4.6, 9.6, 3.1),
        ( 0.6, 4.4, 9.4, 2.5),
        ( 3.6, 3.2, 9.5, 3.2),
        ( 5.0, 2.2, 9.2, 2.8),
    ]):
        sw = 0.25 if idx % 2 == 0 else -0.22
        vpts = [
            (vx, vy, top_z),
            (vx + sw * 0.5, vy - 0.1, top_z - drop * 0.35),
            (vx - sw * 0.3, vy + 0.1, top_z - drop * 0.72),
            (vx + sw * 0.2, vy, top_z - drop),
        ]
        mb.curved_tube(vpts, [0.11, 0.085, 0.055, 0.025], segs=5, mat="grotto_vine")
        if idx % 2 == 0:
            mb.rock_blob(0.075, scale=(0.9, 0.9, 1.3), center=(vpts[-1][0], vpts[-1][1], vpts[-1][2] - 0.06),
                         mat="shroom_gill_cyan", subdiv=1, jitter=0.06, flatten_bottom=False)

    # 3) Lush mossy shoreline banks & stylized BitCraft cavern ferns flanking the pool
    shore_banks = [
        # Left mossy peninsula behind the axolotl
        (-4.6, 0.2, 0.18, 1.45, (1.3, 1.1, 0.42), "grotto_slate"),
        (-3.4, 1.6, 0.22, 1.35, (1.2, 1.0, 0.45), "grotto_slate_hi"),
        (-5.2, -1.2, 0.14, 1.15, (1.1, 1.0, 0.38), "grotto_slate"),
        # Right mossy bank supporting the giant leaning cyan umbrella mushroom
        ( 4.4, 0.8, 0.22, 1.65, (1.3, 1.1, 0.46), "grotto_slate"),
        ( 5.2, -0.9, 0.16, 1.25, (1.2, 1.0, 0.40), "grotto_slate_hi"),
        ( 2.8, 2.8, 0.24, 1.40, (1.2, 1.1, 0.44), "grotto_slate"),
        # Mid-back misty fungal island
        (-0.8, 3.8, 0.20, 1.65, (1.4, 1.0, 0.40), "grotto_slate"),
    ]
    for sx, sy, sz, sr, sc, mat in shore_banks:
        mb.rock_blob(sr, scale=sc, center=(sx, sy, sz), mat=mat, subdiv=2, jitter=0.18)
        mb.foliage_puff(sr * 0.62, scale=(1.2, 1.0, 0.42), center=(sx * 0.95, sy - 0.2, sz + sr * sc[2] * 0.72),
                        mat="grotto_moss_teal" if sx < 0 else "grotto_moss_dark", subdiv=2, jitter=0.15)

    for fx, fy, fz, fsc, rot_z, fmat in (
        (-4.8, -0.6, 0.52, 1.35, 0.3, "grotto_moss_teal"),
        (-5.4,  1.2, 0.95, 1.45, 1.2, "grotto_moss_dark"),
        (-2.9,  1.2, 0.55, 1.15, 2.0, "grotto_moss_teal"),
        ( 4.8, -0.4, 0.54, 1.35, 0.8, "grotto_moss_teal"),
        ( 5.5,  1.5, 0.98, 1.50, 2.4, "grotto_moss_dark"),
        ( 3.2,  2.2, 0.62, 1.20, 1.6, "grotto_moss_teal"),
        (-0.6,  3.2, 0.52, 1.10, 0.5, "grotto_moss_dark"),
    ):
        mb.cavern_fern((fx, fy, fz), scale=fsc, fronds=7, rot_z=rot_z, mat=fmat)

    # 4) Towering Bioluminescent Giant Mushrooms — faithful composition to the Three.js reference!
    # HERO UPPER-RIGHT: Massive leaning cyan umbrella mushroom tilted cleanly so all 24 radial glowing gills shine toward camera!
    mb.glow_mushroom(
        base=(4.25, 1.35, 0.35), height=6.45, lean=(-2.25, 0.52),
        stem_r0=0.32, stem_r1=0.15, cap_r=2.32, cap_h=0.74,
        cap_mat="shroom_cap_cyan", gill_mat="shroom_gill_cyan", stem_mat="shroom_stem_cool",
        radial_segs=16, gill_count=24, spots=True, cap_tilt_scale=0.66,
    )
    # Mid-right lower cyan companion curving beside the hero stalk
    mb.glow_mushroom(
        base=(4.45, 0.45, 0.30), height=3.45, lean=(-0.95, 0.20),
        stem_r0=0.17, stem_r1=0.09, cap_r=1.12, cap_h=0.40,
        cap_mat="shroom_cap_cyan", gill_mat="shroom_gill_cyan", stem_mat="shroom_stem_cool",
        radial_segs=12, gill_count=16, spots=True, cap_tilt_scale=0.52,
    )
    # Tall slender twilight AMETHYST bell mushroom standing cleanly right of hero cyan
    mb.glow_mushroom(
        base=(5.05, 1.75, 0.38), height=4.75, lean=(-0.45, 0.25),
        stem_r0=0.16, stem_r1=0.082, cap_r=1.02, cap_h=0.52,
        cap_mat="shroom_cap_violet", gill_mat="shroom_gill_violet", stem_mat="shroom_stem_cool",
        radial_segs=14, gill_count=16, bell_style=True, spots=True, cap_tilt_scale=0.45,
    )
    # Left-side tall slender cyan mushrooms standing clearly side by side
    mb.glow_mushroom(
        base=(-4.65, 2.25, 0.40), height=5.05, lean=(0.35, 0.22),
        stem_r0=0.17, stem_r1=0.085, cap_r=1.06, cap_h=0.42,
        cap_mat="shroom_cap_cyan", gill_mat="shroom_gill_cyan", stem_mat="shroom_stem_cool",
        radial_segs=12, gill_count=14, spots=True, cap_tilt_scale=0.52,
    )
    mb.glow_mushroom(
        base=(-5.35, 2.75, 0.42), height=6.15, lean=(0.55, 0.28),
        stem_r0=0.14, stem_r1=0.072, cap_r=0.84, cap_h=0.34,
        cap_mat="shroom_cap_cyan", gill_mat="shroom_gill_cyan", stem_mat="shroom_stem_cool",
        radial_segs=10, gill_count=12, spots=True, cap_tilt_scale=0.48,
    )
    # Left-midground WARM AMBER HONEYCAPS (triadic warm anchor balancing the cyan & violet!)
    mb.glow_mushroom(
        base=(-3.75, 0.95, 0.32), height=3.45, lean=(0.32, -0.35),
        stem_r0=0.16, stem_r1=0.085, cap_r=1.28, cap_h=0.42,
        cap_mat="shroom_cap_amber", gill_mat="shroom_gill_amber", stem_mat="shroom_stem_warm",
        radial_segs=14, gill_count=16, spots=True, cap_tilt_scale=0.52,
    )
    mb.glow_mushroom(
        base=(-2.65, 1.75, 0.28), height=2.25, lean=(0.28, -0.22),
        stem_r0=0.12, stem_r1=0.06, cap_r=0.82, cap_h=0.30,
        cap_mat="shroom_cap_amber", gill_mat="shroom_gill_amber", stem_mat="shroom_stem_warm",
        radial_segs=12, gill_count=12, spots=True, cap_tilt_scale=0.48,
    )
    # Distant midground background mushrooms for deep layered cavern atmosphere
    for bx, by, bh, cr, cm, gm, sm in (
        (-0.85, 3.85, 3.15, 0.88, "shroom_cap_amber",  "shroom_gill_amber",  "shroom_stem_warm"),
        ( 0.55, 4.15, 2.75, 0.78, "shroom_cap_cyan",   "shroom_gill_cyan",   "shroom_stem_cool"),
        ( 1.95, 3.55, 2.45, 0.72, "shroom_cap_violet", "shroom_gill_violet", "shroom_stem_cool"),
        (-1.85, 3.35, 2.15, 0.66, "shroom_cap_cyan",   "shroom_gill_cyan",   "shroom_stem_cool"),
    ):
        mb.glow_mushroom(
            base=(bx, by, 0.25), height=bh, lean=(0.0, -0.18),
            stem_r0=0.10, stem_r1=0.055, cap_r=cr, cap_h=cr * 0.36,
            cap_mat=cm, gill_mat=gm, stem_mat=sm, radial_segs=10, gill_count=10, spots=False,
        )

    # 5) HERO FOREGROUND RIGHT: Curved Lantern Skiff carrying Twin Spring-Spirits!
    # Bow faces left (-X) toward the surfacing axolotl; gentle floating waterline at z = -0.05
    _add_lantern_skiff(mb, offset=(2.25, -2.15, -0.04), yaw=0.08, scale=1.02, include_paddle=False)
    # Seated curious spirit near the glowing bow blossom lantern, facing the axolotl
    _add_spring_spirit(mb, offset=(1.68, -2.18, 0.28), yaw=1.35, pose="seated", scale=0.88)
    # Standing excited spirit near the stern waving toward the sparkles
    _add_spring_spirit(mb, offset=(3.12, -2.06, 0.26), yaw=0.82, pose="standing", scale=0.92)

    # 6) HERO FOREGROUND LEFT: Friendly Glowing Wellspring Axolotl surfacing beside the skiff!
    _add_wellspring_axolotl(mb, offset=(-1.95, -2.15, 0.04), yaw=-0.12, scale=1.08, surfacing=True)
    # Concentric luminous cyan & lavender surface ripple rings around the surfacing axolotl & skiff
    mb.ripple_ring((-1.32, -2.18, 0.025), 1.32, thickness=0.055, segs=30, mat="ripple_cyan", broken=False)
    mb.ripple_ring((-1.32, -2.18, 0.025), 1.98, thickness=0.040, segs=32, mat="ripple_violet", broken=True)
    mb.ripple_ring((-1.32, -2.18, 0.025), 2.62, thickness=0.032, segs=36, mat="ripple_cyan", broken=True)
    mb.ripple_ring(( 2.25, -2.15, 0.025), 1.95, thickness=0.030, segs=32, mat="ripple_cyan", broken=True)

    # 7) Delicate swirling fountain of 36 golden & rose-pink bioluminescent spore sparkles above the boat!
    for i in range(36):
        t = i / 35.0
        ang = t * 4.8 + 0.6
        rad = 0.25 + 1.45 * (t ** 0.72)
        sx = 1.65 + math.cos(ang) * rad * 0.95 + mb.rng.uniform(-0.28, 0.28)
        sy = -1.95 + math.sin(ang) * rad * 0.55 + mb.rng.uniform(-0.22, 0.22)
        sz = 1.25 + t * 2.75 + mb.rng.uniform(-0.18, 0.18)
        sr = mb.rng.uniform(0.032, 0.068)
        sm = "spore_gold" if (i % 3 != 1) else ("spore_rose" if i % 6 == 1 else "shroom_gill_cyan")
        mb.rock_blob(sr, scale=(1.0, 1.0, 1.0), center=(sx, sy, sz), mat=sm, subdiv=1, jitter=0.14, flatten_bottom=False)

    return mb.build_object()


GROTTO_BUILDERS = [
    ("grotto", "tervain_giant_cyan_mushroom", "1x SmallHexTile",
     "Towering curved BitCraft-style bioluminescent cyan umbrella mushroom with 24 sculpted glowing radial underside gills",
     build_giant_cyan_mushroom),
    ("grotto", "tervain_amethyst_spireshroom", "1x SmallHexTile",
     "Cluster of slender twilight-violet bell mushrooms with luminous lavender radial gills and mossy stone base",
     build_amethyst_spireshroom),
    ("grotto", "tervain_amber_honeycaps", "1x SmallHexTile",
     "Four-tier warm ochre and honey-gold glowing umbrella mushroom grove balancing subterranean cool cyan palettes",
     build_amber_honeycaps),
    ("grotto", "tervain_grotto_lantern_skiff", "1x SmallHexTile",
     "Curved low-poly wooden subterranean exploration skiff with crooked bow lantern post and glowing teardrop blossom lantern",
     build_grotto_lantern_skiff),
    ("grotto", "tervain_wellspring_axolotl", "1x SmallHexTile",
     "Friendly glowing cerulean-and-amethyst subterranean axolotl guardian with amber lantern eyes and 6 branching gill fronds",
     build_wellspring_axolotl),
    ("grotto", "tervain_spring_spirit_pair", "sub-hex companion",
     "Twin luminous alabaster-white BitCraft spring spirit companions (seated curious and standing waving) on wet slate",
     build_spring_spirit_pair),
    ("grotto", "tervain_grotto_arch_cliff", "2x SmallHexTile",
     "Monumental faceted blue-slate cavern cliff archway draped in teal moss, hanging vine tendrils, and glowing shelf-fungi",
     build_grotto_arch_cliff),
    ("grotto", "tervain_grotto_fern_cluster", "1x SmallHexTile",
     "Layered wet slate shoreline boulders with teal cavern moss pillows, arched stylized ferns, and baby glowing mushrooms",
     build_grotto_fern_cluster),
    ("grotto", "tervain_spore_lantern_shrine", "1x SmallHexTile",
     "Under-Spring single-player rest wayshrine with hexagonal ripple pool basin, rune-carved stone arch, and hanging blossom lantern",
     build_spore_lantern_shrine),
    ("grotto", "tervain_weeping_tendril_pillar", "1x SmallHexTile",
     "Sculpted subterranean rock column with spiraling glowing shelf mushrooms and weeping dewdrop vine tendrils",
     build_weeping_tendril_pillar),
    ("grotto", "tervain_grotto_dock_pier", "1x SmallHexTile",
     "Cozy subterranean skiff landing pier on mossy oak pilings with crooked bow-style lantern post and mushroom basket",
     build_grotto_dock_pier),
    ("grotto", "tervain_hex_grotto_pool", "1x SmallHexTile (R=3.33m exact)",
     "BitCraft SmallHexTile bioluminescent cavern pool calibration tile with mirror-dark water and glowing concentric ripple rings",
     build_hex_grotto_pool),
    ("grotto", "tervain_grotto_diorama", "1x LargeHexTile (R=10.0m)",
     "Assembled BitCraft-style Bioluminescent Under-Spring Grotto showcase diorama (giant cyan/violet/amber mushrooms, lantern skiff, twin spirits, surfacing axolotl, and mirror pool)",
     build_grotto_diorama),
]
