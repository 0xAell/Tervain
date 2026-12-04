"""Shared geometry, stylized BitCraft-compatible material, vertex-color, and export toolkit for Tervain 0.3.

Exact BitCraft world coordinate reference (clockworklabs/BitCraftPublic
BitCraftServer/packages/game/src/game/coordinates/consts.rs):
  - TERRAIN_OUTER_RADIUS = 10.0 m  (LargeHexTile outer radius)
  - TERRAIN_INNER_RADIUS = 8.660254 m
  - OUTER_RADIUS         = 10.0 / 3.0 = 3.333333 m (SmallHexTile outer radius)
  - INNER_RADIUS         = 2.886751 m (SmallHexTile apothem; flat-to-flat = 5.7735 m)
  - ELEVATION_STEP       = 1.0 m

Every mesh authored with this toolkit:
  - Uses 100% original procedural geometry for Tervain (zero BitCraft asset reuse).
  - Bakes smooth height-gradient + directional-warmth + crevice-darkened vertex colors
    into the `Color` byte-color attribute so it renders natively under Unity's
    `BitCraft/VertexColorStylized` shader as well as standard URP Lit / glTF PBR.
  - Carries clean Principled BSDF material slots and Smart/Box UV0 coordinates.
  - Grounds its pivot at (0, 0, 0) with optional -0.35 m anti-float stone foundation
    skirts so buildings seat cleanly on terraced hex elevation steps.
"""

import math
import os
import random
import bpy
import bmesh
from mathutils import Euler, Matrix, Vector

# BitCraft hex coordinate constants (meters)
RADIUS_RATIO = 0.8660254
LARGE_HEX_OUTER_RADIUS = 10.0
LARGE_HEX_INNER_RADIUS = LARGE_HEX_OUTER_RADIUS * RADIUS_RATIO
SMALL_HEX_OUTER_RADIUS = LARGE_HEX_OUTER_RADIUS / 3.0
SMALL_HEX_INNER_RADIUS = SMALL_HEX_OUTER_RADIUS * RADIUS_RATIO
ELEVATION_STEP = 1.0

# Cohesive Tervain x BitCraft stylized palette (linear RGB, roughness, metallic, emission_strength)
PALETTE = {
    # Timber & carpentry
    "oak_warm":      ((0.46, 0.29, 0.16), 0.82, 0.0, 0.0),
    "oak_dark":      ((0.26, 0.16, 0.09), 0.85, 0.0, 0.0),
    "plank_light":   ((0.62, 0.44, 0.26), 0.80, 0.0, 0.0),
    "bark_fir":      ((0.30, 0.20, 0.13), 0.90, 0.0, 0.0),
    "bark_birch":    ((0.80, 0.77, 0.70), 0.84, 0.0, 0.0),
    "bark_band":     ((0.24, 0.22, 0.20), 0.88, 0.0, 0.0),
    "charred_wood":  ((0.12, 0.10, 0.09), 0.94, 0.0, 0.0),
    # Masonry & geology
    "stone_light":   ((0.58, 0.59, 0.56), 0.86, 0.0, 0.0),
    "stone_mid":     ((0.42, 0.45, 0.46), 0.88, 0.0, 0.0),
    "stone_dark":    ((0.27, 0.30, 0.32), 0.90, 0.0, 0.0),
    "schist_blue":   ((0.33, 0.39, 0.44), 0.84, 0.0, 0.0),
    "plaster_cream": ((0.79, 0.74, 0.63), 0.86, 0.0, 0.0),
    "plaster_warm":  ((0.72, 0.64, 0.52), 0.88, 0.0, 0.0),
    "soil_earth":    ((0.28, 0.21, 0.14), 0.94, 0.0, 0.0),
    "clay_terracotta": ((0.59, 0.31, 0.22), 0.82, 0.0, 0.0),
    # Roofing & cloth (Tervain canon: Hegemony plum & gold)
    "roof_cedar":    ((0.44, 0.24, 0.17), 0.84, 0.0, 0.0),
    "roof_slate":    ((0.24, 0.32, 0.39), 0.80, 0.0, 0.0),
    "roof_moss":     ((0.32, 0.40, 0.26), 0.86, 0.0, 0.0),
    "cloth_canvas":  ((0.78, 0.72, 0.58), 0.90, 0.0, 0.0),
    "cloth_ochre":   ((0.68, 0.50, 0.23), 0.88, 0.0, 0.0),
    "hegemony_plum": ((0.35, 0.13, 0.26), 0.84, 0.0, 0.0),
    "cloak_teal":    ((0.18, 0.31, 0.31), 0.86, 0.0, 0.0),
    "leather_brown": ((0.36, 0.21, 0.12), 0.76, 0.0, 0.0),
    "rope_hemp":     ((0.64, 0.55, 0.38), 0.92, 0.0, 0.0),
    # Metals
    "iron_forged":   ((0.36, 0.39, 0.43), 0.44, 0.78, 0.0),
    "steel_blade":   ((0.68, 0.72, 0.76), 0.28, 0.90, 0.0),
    "bronze_aged":   ((0.58, 0.44, 0.23), 0.40, 0.82, 0.0),
    "gold_crest":    ((0.83, 0.65, 0.26), 0.34, 0.88, 0.0),
    # Foliage & nature
    "foliage_fir":   ((0.20, 0.39, 0.22), 0.84, 0.0, 0.0),
    "foliage_fir_hi":((0.30, 0.50, 0.27), 0.82, 0.0, 0.0),
    "foliage_oak":   ((0.28, 0.47, 0.22), 0.84, 0.0, 0.0),
    "foliage_birch": ((0.58, 0.62, 0.24), 0.82, 0.0, 0.0),
    "foliage_moss":  ((0.34, 0.48, 0.24), 0.88, 0.0, 0.0),
    "foliage_fern":  ((0.25, 0.48, 0.26), 0.82, 0.0, 0.0),
    "boar_hide":     ((0.31, 0.23, 0.18), 0.88, 0.0, 0.0),
    "boar_bristle":  ((0.18, 0.13, 0.11), 0.90, 0.0, 0.0),
    "ivory_tusk":    ((0.85, 0.80, 0.68), 0.52, 0.0, 0.0),
    "skin_warm":     ((0.76, 0.59, 0.47), 0.74, 0.0, 0.0),
    # Water, glass & stylized emissive accents
    "water_teal":    ((0.18, 0.58, 0.66), 0.18, 0.05, 0.15),
    "glass_potion":  ((0.30, 0.72, 0.74), 0.16, 0.05, 0.35),
    "glow_amber":    ((0.98, 0.64, 0.20), 0.35, 0.0, 2.2),
    "glow_ember":    ((0.96, 0.38, 0.12), 0.45, 0.0, 2.6),
    "glow_rune":     ((0.28, 0.82, 0.90), 0.28, 0.0, 2.4),
    "window_warm":   ((0.95, 0.74, 0.36), 0.30, 0.0, 1.3),
    "quartz_vein":   ((0.76, 0.84, 0.86), 0.32, 0.10, 0.25),
}


def srgb_to_linear(c):
    if c <= 0.04045:
        return c / 12.92
    return ((c + 0.055) / 1.055) ** 2.4


def linear_to_srgb(c):
    c = max(0.0, min(1.0, c))
    if c <= 0.0031308:
        return 12.92 * c
    return 1.055 * (c ** (1.0 / 2.4)) - 0.055


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def get_or_create_material(mat_key):
    name = f"M_Tervain_{mat_key}"
    existing = bpy.data.materials.get(name)
    if existing is not None:
        return existing
    rgb, rough, metal, emit = PALETTE[mat_key]
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    vcol = nt.nodes.new("ShaderNodeVertexColor")
    vcol.layer_name = "Color"

    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metal
    nt.links.new(vcol.outputs["Color"], bsdf.inputs["Base Color"])

    if emit > 0.0:
        lin = (srgb_to_linear(rgb[0]), srgb_to_linear(rgb[1]), srgb_to_linear(rgb[2]), 1.0)
        bsdf.inputs["Emission Color"].default_value = lin
        bsdf.inputs["Emission Strength"].default_value = emit

    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


class ModelBuilder:
    """Declarative bmesh builder producing crisp stylized BitCraft-grade models."""

    def __init__(self, name, seed=1):
        self.name = name
        self.rng = random.Random(seed)
        self.parts = []  # list of (bmesh, mat_key, smooth_flag, shade_boost)

    def _add(self, bm, mat_key, smooth=False, shade_boost=1.0):
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        self.parts.append((bm, mat_key, smooth, shade_boost))
        return bm

    def box(self, size, center=(0, 0, 0), rot=(0, 0, 0), mat="oak_warm", bevel=0.025,
            segments=1, taper_top=1.0, smooth=False, shade_boost=1.0):
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1.0)
        sx, sy, sz = size
        for v in bm.verts:
            t = taper_top if v.co.z > 0 else 1.0
            v.co.x *= sx * t
            v.co.y *= sy * t
            v.co.z *= sz
        if bevel > 0.0:
            max_b = min(sx, sy, sz) * 0.24
            b = min(bevel, max_b)
            if b > 1e-4:
                bmesh.ops.bevel(bm, geom=list(bm.edges), offset=b, segments=segments,
                                affect="EDGES", clamp_overlap=True)
        self._xform(bm, center, rot)
        return self._add(bm, mat, smooth=smooth, shade_boost=shade_boost)

    def cylinder(self, radius_bottom, radius_top, height, segs=8, center=(0, 0, 0),
                 rot=(0, 0, 0), mat="oak_warm", bevel=0.0, smooth=False, cap_ends=True,
                 shade_boost=1.0):
        bm = bmesh.new()
        bmesh.ops.create_cone(
            bm, cap_ends=cap_ends, cap_tris=False, segments=segs,
            radius1=radius_bottom, radius2=radius_top, depth=height,
        )
        if bevel > 0.0 and cap_ends:
            ring_edges = [e for e in bm.edges if abs(e.verts[0].co.z - e.verts[1].co.z) < 1e-4]
            if ring_edges:
                bmesh.ops.bevel(bm, geom=ring_edges, offset=min(bevel, height * 0.2),
                                segments=1, affect="EDGES", clamp_overlap=True)
        self._xform(bm, center, rot)
        return self._add(bm, mat, smooth=smooth, shade_boost=shade_boost)

    def hex_prism(self, outer_radius, height, center=(0, 0, 0), rot=(0, 0, 0),
                  mat="stone_mid", bevel=0.04, taper_top=1.0, flat_top=False, shade_boost=1.0):
        """BitCraft-aligned hexagon prism (pointy-top by default, matching BitCraft hex axes)."""
        rz = rot[2] + (math.pi / 6.0 if flat_top else 0.0)
        return self.cylinder(
            outer_radius, outer_radius * taper_top, height, segs=6,
            center=center, rot=(rot[0], rot[1], rz), mat=mat, bevel=bevel, shade_boost=shade_boost,
        )

    def gable_roof(self, width_x, depth_y, ridge_h, eave_drop=0.22, overhang_x=0.35,
                   overhang_y=0.35, thickness=0.16, center=(0, 0, 0), rot=(0, 0, 0),
                   mat="roof_cedar", ridge_mat="oak_dark"):
        """Chunky stylized BitCraft pitched gable roof (ridge runs along Y) with overhanging eaves."""
        half_x = width_x * 0.5 + overhang_x
        half_y = depth_y * 0.5 + overhang_y
        slope_len = math.hypot(half_x, ridge_h + eave_drop)
        pitch = math.atan2(ridge_h + eave_drop, half_x)

        # Left & right roof planes
        for side in (-1, 1):
            bm = bmesh.new()
            bmesh.ops.create_cube(bm, size=1.0)
            for v in bm.verts:
                v.co.x *= slope_len + 0.08
                v.co.y *= half_y * 2.0
                v.co.z *= thickness
            bmesh.ops.bevel(bm, geom=list(bm.edges), offset=0.025, segments=1,
                            affect="EDGES", clamp_overlap=True)
            # Tilt and position relative to ridge center
            m_rot = Euler((0.0, side * pitch, 0.0), "XYZ").to_matrix().to_4x4()
            mid_x = side * (half_x * 0.5)
            mid_z = (ridge_h - eave_drop) * 0.5 + thickness * 0.35
            bmesh.ops.transform(bm, matrix=Matrix.Translation((mid_x, 0.0, mid_z)) @ m_rot, verts=bm.verts)
            self._xform(bm, center, rot)
            self._add(bm, mat)

        # Gable triangular end infill (slightly recessed behind overhang)
        bm_g = bmesh.new()
        in_x = width_x * 0.5 - 0.02
        in_y = depth_y * 0.5 - 0.02
        v0 = bm_g.verts.new((-in_x, -in_y, 0.0))
        v1 = bm_g.verts.new((in_x, -in_y, 0.0))
        v2 = bm_g.verts.new((0.0, -in_y, ridge_h))
        v3 = bm_g.verts.new((-in_x, in_y, 0.0))
        v4 = bm_g.verts.new((in_x, in_y, 0.0))
        v5 = bm_g.verts.new((0.0, in_y, ridge_h))
        bm_g.faces.new((v0, v1, v2))
        bm_g.faces.new((v4, v3, v5))
        bm_g.faces.new((v0, v3, v4, v1))
        bm_g.faces.new((v1, v4, v5, v2))
        bm_g.faces.new((v2, v5, v3, v0))
        self._xform(bm_g, center, rot)
        self._add(bm_g, "plaster_cream")

        # Bold wooden ridge beam cap
        self.box((0.24, half_y * 2.0 + 0.12, 0.24),
                 center=(center[0], center[1], center[2] + ridge_h + 0.09),
                 rot=rot, mat=ridge_mat, bevel=0.03)

    def rock_blob(self, radius, scale=(1.0, 1.0, 1.0), center=(0, 0, 0), rot=(0, 0, 0),
                  mat="stone_mid", subdiv=2, jitter=0.22, flatten_bottom=True, shade_boost=1.0):
        """Faceted BitCraft stylized boulder / stone with crisp flat planes."""
        bm = bmesh.new()
        bmesh.ops.create_icosphere(bm, subdivisions=subdiv, radius=radius)
        for v in bm.verts:
            # Deterministic faceted displacement
            n = (
                math.sin(v.co.x * 3.1 + self.rng.uniform(-0.2, 0.2))
                + math.cos(v.co.y * 2.7)
                + math.sin(v.co.z * 3.5)
            ) * 0.33
            f = 1.0 + n * jitter + self.rng.uniform(-jitter * 0.45, jitter * 0.45)
            v.co.x *= scale[0] * f
            v.co.y *= scale[1] * f
            v.co.z *= scale[2] * f
            if flatten_bottom and v.co.z < -radius * scale[2] * 0.45:
                v.co.z = -radius * scale[2] * 0.45
        self._xform(bm, center, rot)
        return self._add(bm, mat, smooth=False, shade_boost=shade_boost)

    def foliage_puff(self, radius, scale=(1.0, 1.0, 0.82), center=(0, 0, 0), rot=(0, 0, 0),
                     mat="foliage_oak", subdiv=2, jitter=0.14, shade_boost=1.0):
        """Signature BitCraft billowing low-poly faceted foliage cluster."""
        bm = bmesh.new()
        bmesh.ops.create_icosphere(bm, subdivisions=subdiv, radius=radius)
        for v in bm.verts:
            f = 1.0 + self.rng.uniform(-jitter, jitter)
            # Slightly fuller upper crown, slightly tucked lower skirt
            z_bias = 1.08 if v.co.z > 0 else 0.82
            v.co.x *= scale[0] * f
            v.co.y *= scale[1] * f
            v.co.z *= scale[2] * f * z_bias
        self._xform(bm, center, rot)
        return self._add(bm, mat, smooth=False, shade_boost=shade_boost)

    def conifer_whorl(self, radius, height, lobes=7, center=(0, 0, 0), rot_z=0.0,
                      mat="foliage_fir", droop=0.22, shade_boost=1.0):
        """Layered polygonal pine/fir branch whorl with scalloped drooping tips."""
        bm = bmesh.new()
        n = lobes * 2
        top_v = bm.verts.new((0.0, 0.0, height))
        bot_v = bm.verts.new((0.0, 0.0, -droop * 0.35))
        ring_mid = []
        ring_out = []
        for i in range(n):
            ang = rot_z + (2.0 * math.pi * i) / n
            is_tip = (i % 2 == 0)
            r = radius * (1.06 if is_tip else 0.72) * self.rng.uniform(0.94, 1.06)
            z_out = -droop if is_tip else -droop * 0.35
            z_mid = height * (0.42 if is_tip else 0.48)
            r_mid = r * 0.58
            ring_mid.append(bm.verts.new((math.cos(ang) * r_mid, math.sin(ang) * r_mid, z_mid)))
            ring_out.append(bm.verts.new((math.cos(ang) * r, math.sin(ang) * r, z_out)))
        for i in range(n):
            j = (i + 1) % n
            bm.faces.new((top_v, ring_mid[i], ring_mid[j]))
            bm.faces.new((ring_mid[i], ring_out[i], ring_out[j], ring_mid[j]))
            bm.faces.new((bot_v, ring_out[j], ring_out[i]))
        self._xform(bm, center, (0.0, 0.0, 0.0))
        return self._add(bm, mat, smooth=False, shade_boost=shade_boost)

    def tapered_limb(self, p0, p1, r0, r1, segs=7, mat="bark_fir", shade_boost=1.0):
        """Connect two 3D points with a cleanly oriented tapered branch/beam/rope."""
        v0 = Vector(p0)
        v1 = Vector(p1)
        vec = v1 - v0
        length = vec.length
        if length < 1e-4:
            return None
        mid = (v0 + v1) * 0.5
        quat = Vector((0, 0, 1)).rotation_difference(vec.normalized())
        bm = bmesh.new()
        bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segs,
                              radius1=r0, radius2=r1, depth=length)
        bmesh.ops.transform(bm, matrix=Matrix.Translation(mid) @ quat.to_matrix().to_4x4(), verts=bm.verts)
        return self._add(bm, mat, shade_boost=shade_boost)

    def lantern(self, center, scale=1.0):
        """Warm hanging iron-and-amber trail/doorway lantern."""
        x, y, z = center
        s = scale
        self.cylinder(0.11 * s, 0.16 * s, 0.07 * s, segs=6, center=(x, y, z + 0.16 * s), mat="iron_forged")
        self.cylinder(0.13 * s, 0.04 * s, 0.10 * s, segs=6, center=(x, y, z + 0.24 * s), mat="iron_forged")
        self.cylinder(0.095 * s, 0.11 * s, 0.20 * s, segs=6, center=(x, y, z + 0.03 * s), mat="glow_amber")
        self.cylinder(0.11 * s, 0.09 * s, 0.06 * s, segs=6, center=(x, y, z - 0.09 * s), mat="iron_forged")
        for i in range(4):
            a = i * math.pi * 0.5 + math.pi * 0.25
            self.box((0.024 * s, 0.024 * s, 0.24 * s),
                     center=(x + math.cos(a) * 0.105 * s, y + math.sin(a) * 0.105 * s, z + 0.03 * s),
                     mat="iron_forged", bevel=0.0)

    def barrel(self, center, radius=0.28, height=0.72, rot=(0, 0, 0)):
        """Bulged oak supply barrel with iron hoops."""
        bm = bmesh.new()
        segs = 10
        rings = [
            (-height * 0.5, radius * 0.84),
            (-height * 0.24, radius * 0.98),
            (height * 0.24, radius * 0.98),
            (height * 0.5, radius * 0.84),
        ]
        ring_verts = []
        for rz, rr in rings:
            ring_verts.append([
                bm.verts.new((math.cos(2 * math.pi * i / segs) * rr,
                              math.sin(2 * math.pi * i / segs) * rr, rz))
                for i in range(segs)
            ])
        for r_i in range(len(rings) - 1):
            for i in range(segs):
                j = (i + 1) % segs
                bm.faces.new((ring_verts[r_i][i], ring_verts[r_i][j],
                              ring_verts[r_i + 1][j], ring_verts[r_i + 1][i]))
        bm.faces.new(list(reversed(ring_verts[0])))
        bm.faces.new(ring_verts[-1])
        self._xform(bm, center, rot)
        self._add(bm, "oak_warm")
        for hz in (-height * 0.30, height * 0.30):
            # Iron barrel band
            m = Matrix.Translation(center) @ Euler(rot, "XYZ").to_matrix().to_4x4()
            p = m @ Vector((0, 0, hz))
            self.cylinder(radius * 0.99, radius * 0.99, 0.055, segs=segs,
                          center=(p.x, p.y, p.z), rot=rot, mat="iron_forged")

    def crate(self, size, center=(0, 0, 0), rot=(0, 0, 0)):
        """Braced wooden cargo crate."""
        sx, sy, sz = size
        self.box((sx * 0.92, sy * 0.92, sz * 0.92), center=center, rot=rot, mat="plank_light", bevel=0.015)
        m = Matrix.Translation(center) @ Euler(rot, "XYZ").to_matrix().to_4x4()
        t = 0.06
        for dx in (-sx * 0.46, sx * 0.46):
            for dy in (-sy * 0.46, sy * 0.46):
                p = m @ Vector((dx, dy, 0))
                self.box((t, t, sz), center=(p.x, p.y, p.z), rot=rot, mat="oak_dark", bevel=0.008)
        for dz in (-sz * 0.46, sz * 0.46):
            p1 = m @ Vector((0, -sy * 0.46, dz))
            p2 = m @ Vector((0, sy * 0.46, dz))
            self.box((sx, t, t), center=(p1.x, p1.y, p1.z), rot=rot, mat="oak_dark", bevel=0.008)
            self.box((sx, t, t), center=(p2.x, p2.y, p2.z), rot=rot, mat="oak_dark", bevel=0.008)
            p3 = m @ Vector((-sx * 0.46, 0, dz))
            p4 = m @ Vector((sx * 0.46, 0, dz))
            self.box((t, sy, t), center=(p3.x, p3.y, p3.z), rot=rot, mat="oak_dark", bevel=0.008)
            self.box((t, sy, t), center=(p4.x, p4.y, p4.z), rot=rot, mat="oak_dark", bevel=0.008)

    def _xform(self, bm, center, rot):
        m = Matrix.Translation(center) @ Euler(rot, "XYZ").to_matrix().to_4x4()
        bmesh.ops.transform(bm, matrix=m, verts=bm.verts)

    def build_object(self, ground_offset=None):
        """Merge all authored bmesh parts into one clean multi-material mesh with baked BitCraft vertex colors."""
        mat_order = []
        mat_index = {}
        for _, mat_key, _, _ in self.parts:
            if mat_key not in mat_index:
                mat_index[mat_key] = len(mat_order)
                mat_order.append(mat_key)

        merged = bmesh.new()
        meta = []  # per-face (mat_key, smooth, shade_boost)

        for part_bm, mat_key, smooth, shade_boost in self.parts:
            vmap = {}
            for v in part_bm.verts:
                vmap[v] = merged.verts.new(v.co)
            for f in part_bm.faces:
                try:
                    nf = merged.faces.new([vmap[v] for v in f.verts])
                    nf.material_index = mat_index[mat_key]
                    nf.smooth = smooth
                    meta.append((nf, mat_key, shade_boost))
                except ValueError:
                    pass
            part_bm.free()

        merged.verts.ensure_lookup_table()
        merged.faces.ensure_lookup_table()

        if ground_offset is not None and len(merged.verts) > 0:
            min_z = min(v.co.z for v in merged.verts)
            dz = ground_offset - min_z
            for v in merged.verts:
                v.co.z += dz

        # Compute bounding height for vertical stylized gradient
        zs = [v.co.z for v in merged.verts]
        z_min, z_max = (min(zs), max(zs)) if zs else (0.0, 1.0)
        z_span = max(z_max - z_min, 0.25)

        mesh = bpy.data.meshes.new(self.name)
        merged.to_mesh(mesh)
        merged.free()

        for mat_key in mat_order:
            mesh.materials.append(get_or_create_material(mat_key))

        # Bake BitCraft-style vertex colors (albedo * vertical sun gradient * directional face warmth)
        # Stored in linear color space inside Blender's BYTE_COLOR attribute (exported as sRGB to FBX/glTF).
        col_attr = mesh.color_attributes.new(name="Color", type="BYTE_COLOR", domain="CORNER")
        mesh.color_attributes.active_color = col_attr
        mesh.color_attributes.render_color_index = 0

        sun_dir = Vector((0.45, -0.35, 0.82)).normalized()
        verts = mesh.vertices
        for poly in mesh.polygons:
            mat_key = mat_order[poly.material_index]
            rgb, _, _, emit = PALETTE[mat_key]
            normal = poly.normal
            # Soft wrapped top-sun bias mimicking BitCraft's painterly vertex gradient
            sun_dot = normal.dot(sun_dir)
            dir_factor = 0.88 + 0.16 * max(-1.0, min(1.0, sun_dot))
            if emit > 0.5:
                dir_factor = 1.05
            for li in poly.loop_indices:
                v = verts[mesh.loops[li].vertex_index]
                h_norm = max(0.0, min(1.0, (v.co.z - z_min) / z_span))
                # Grounded AO darkening near bottom, warm lift toward crown/eaves
                grad = 0.82 + 0.24 * (h_norm ** 0.75)
                if emit > 0.5:
                    grad = 1.0
                # Slight warm highlight shift on upper faces, cool teal shadow shift underneath
                r_s = max(0.0, min(1.0, rgb[0] * grad * dir_factor * (1.0 + 0.03 * max(0.0, sun_dot))))
                g_s = max(0.0, min(1.0, rgb[1] * grad * dir_factor))
                b_s = max(0.0, min(1.0, rgb[2] * grad * dir_factor * (1.0 + 0.04 * max(0.0, -sun_dot))))
                col_attr.data[li].color = (
                    srgb_to_linear(r_s),
                    srgb_to_linear(g_s),
                    srgb_to_linear(b_s),
                    1.0,
                )

        # Clean triplanar box UV0 so textured URP shaders also sample cleanly without stretching
        uv_layer = mesh.uv_layers.new(name="UVMap")
        uv_scale = 0.35
        for poly in mesh.polygons:
            nx, ny, nz = abs(poly.normal.x), abs(poly.normal.y), abs(poly.normal.z)
            for li in poly.loop_indices:
                co = verts[mesh.loops[li].vertex_index].co
                if nz >= nx and nz >= ny:
                    uv_layer.data[li].uv = (co.x * uv_scale, co.y * uv_scale)
                elif nx >= ny:
                    uv_layer.data[li].uv = (co.y * uv_scale, co.z * uv_scale)
                else:
                    uv_layer.data[li].uv = (co.x * uv_scale, co.z * uv_scale)

        mesh.update()

        obj = bpy.data.objects.new(self.name, mesh)
        bpy.context.scene.collection.objects.link(obj)
        bpy.context.view_layer.objects.active = obj
        obj.select_set(True)
        return obj


def export_model(obj, glb_path, fbx_path):
    """Export both glTF 2.0 (.glb) and Unity-native FBX (.fbx) with vertex colors and Y-up."""
    os.makedirs(os.path.dirname(glb_path), exist_ok=True)
    os.makedirs(os.path.dirname(fbx_path), exist_ok=True)

    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj

    # 1) Universal glTF 2.0 binary (.glb) — Y-up, meters, PBR materials + vertex colors
    bpy.ops.export_scene.gltf(
        filepath=glb_path,
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_apply=True,
        export_materials="EXPORT",
        export_vertex_color="ACTIVE",
        export_normals=True,
        export_texcoords=True,
    )

    # 2) Unity 2022.3 BitCraft fork native FBX (.fbx) — Y-up, meters, sRGB vertex colors
    bpy.ops.export_scene.fbx(
        filepath=fbx_path,
        use_selection=True,
        apply_scale_options="FBX_SCALE_ALL",
        bake_space_transform=True,
        axis_forward="-Z",
        axis_up="Y",
        colors_type="SRGB",
        prioritize_active_color=True,
        mesh_smooth_type="FACE",
        use_mesh_modifiers=True,
        add_leaf_bones=False,
    )


def render_preview(obj, out_png, res=(640, 480), yaw_deg=38.0, pitch_deg=24.0):
    """Render a sunlit stylized BitCraft-toned studio preview with Blender EEVEE."""
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE"
    scene.render.resolution_x = res[0]
    scene.render.resolution_y = res[1]
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = False
    scene.render.image_settings.file_format = "PNG"
    scene.view_settings.view_transform = "AgX"
    try:
        scene.view_settings.look = "AgX - Medium High Contrast"
    except Exception:
        pass

    # Warm storybook sky-to-mist backdrop matching BitCraft daytime look
    world = bpy.data.worlds.new("PreviewWorld")
    scene.world = world
    world.use_nodes = True
    wnt = world.node_tree
    wnt.nodes.clear()
    bg = wnt.nodes.new("ShaderNodeBackground")
    bg.inputs["Color"].default_value = (0.12, 0.17, 0.18, 1.0)
    bg.inputs["Strength"].default_value = 0.85
    wout = wnt.nodes.new("ShaderNodeOutputWorld")
    wnt.links.new(bg.outputs["Background"], wout.inputs["Surface"])

    # Compute object bounding box
    corners = [obj.matrix_world @ Vector(c) for c in obj.bound_box]
    xs = [c.x for c in corners]
    ys = [c.y for c in corners]
    zs = [c.z for c in corners]
    center = Vector(((min(xs) + max(xs)) * 0.5, (min(ys) + max(ys)) * 0.5, max(0.0, (min(zs) + max(zs)) * 0.48)))
    span_xy = math.hypot(max(xs) - min(xs), max(ys) - min(ys))
    span_z = max(zs) - min(zs)
    radius = max(span_xy * 0.55, span_z * 0.62, 0.8)

    # Hexagonal ground plinth turntable pad so BitCraft scale reads immediately
    pad_bm = bmesh.new()
    pad_r = max(radius * 1.45, SMALL_HEX_OUTER_RADIUS * 0.65)
    bmesh.ops.create_cone(pad_bm, cap_ends=True, cap_tris=False, segments=6,
                          radius1=pad_r, radius2=pad_r * 0.98, depth=0.14)
    bmesh.ops.transform(pad_bm, matrix=Matrix.Translation((center.x, center.y, -0.07)), verts=pad_bm.verts)
    pad_mesh = bpy.data.meshes.new("TurntablePad")
    pad_bm.to_mesh(pad_mesh)
    pad_bm.free()
    pad_mat = bpy.data.materials.new("TurntableMat")
    pad_mat.use_nodes = True
    pbsdf = pad_mat.node_tree.nodes.get("Principled BSDF")
    pbsdf.inputs["Base Color"].default_value = (0.14, 0.21, 0.18, 1.0)
    pbsdf.inputs["Roughness"].default_value = 0.92
    pad_mesh.materials.append(pad_mat)
    pad_obj = bpy.data.objects.new("TurntablePad", pad_mesh)
    scene.collection.objects.link(pad_obj)

    # Three-point sunlit stylized rig (warm golden sun + cool sky fill + subtle rim)
    def add_sun(name, energy, color, rot_deg):
        ldata = bpy.data.lights.new(name=name, type="SUN")
        ldata.energy = energy
        ldata.color = color
        lobj = bpy.data.objects.new(name=name, object_data=ldata)
        lobj.rotation_euler = tuple(math.radians(a) for a in rot_deg)
        scene.collection.objects.link(lobj)

    add_sun("KeySun", 3.4, (1.0, 0.93, 0.80), (48, 12, 32))
    add_sun("SkyFill", 1.0, (0.66, 0.82, 1.0), (125, -20, -140))
    add_sun("RimSun", 1.1, (0.98, 0.86, 0.66), (62, 0, -148))

    # Camera framed cleanly around bounding sphere
    cam_data = bpy.data.cameras.new("PreviewCam")
    cam_data.lens = 48.0
    cam_obj = bpy.data.objects.new("PreviewCam", cam_data)
    scene.collection.objects.link(cam_obj)
    scene.camera = cam_obj

    dist = radius * 3.15
    yaw = math.radians(yaw_deg)
    pitch = math.radians(pitch_deg)
    cam_pos = center + Vector((
        dist * math.cos(pitch) * math.sin(yaw),
        -dist * math.cos(pitch) * math.cos(yaw),
        dist * math.sin(pitch) + radius * 0.08,
    ))
    cam_obj.location = cam_pos
    direction = (center - cam_pos).normalized()
    cam_obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()

    os.makedirs(os.path.dirname(out_png), exist_ok=True)
    scene.render.filepath = out_png
    bpy.ops.render.render(write_still=True)


def mesh_stats(obj):
    me = obj.data
    me.calc_loop_triangles()
    tris = len(me.loop_triangles)
    verts = len(me.vertices)
    corners = [obj.matrix_world @ Vector(c) for c in obj.bound_box]
    xs = [c.x for c in corners]
    ys = [c.y for c in corners]
    zs = [c.z for c in corners]
    return {
        "triangles": tris,
        "vertices": verts,
        "materials": len(me.materials),
        "bounds_m": {
            "width_x": round(max(xs) - min(xs), 3),
            "depth_y": round(max(ys) - min(ys), 3),
            "height_z": round(max(zs) - min(zs), 3),
            "min_z": round(min(zs), 3),
            "max_z": round(max(zs), 3),
        },
    }
