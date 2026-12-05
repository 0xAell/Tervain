"""Shared BitCraft-style character sculpting, rigging, NLA animation, and GLB+FBX export toolkit for Tervain 0.3.

Extends `kit.py` without modifying it (zero merge conflicts with other v0.3 asset branches) and
matches `v0.3/tools/build_actors.py` bone names, coordinate conventions (-Y forward in Blender ->
+Z forward in glTF/Unity), and NLA animation clip names (`Idle`, `Walk`, `Run`, `Cut`, `Slip`,
`Work`, `Point`, `Brace`, `Fall`).
"""

import math
import os
import bpy
import bmesh
from mathutils import Euler, Matrix, Vector

from kit import (
    ModelBuilder,
    PALETTE,
    SMALL_HEX_OUTER_RADIUS,
    clear_scene,
)

FPS = 30

# Cohesive Tervain x BitCraft extended character/NPC/enemy palette (linear RGB, rough, metal, emit)
CAST_PALETTE = {
    # Diverse natural skin tones
    "skin_tan":        ((0.64, 0.45, 0.33), 0.74, 0.0, 0.0),
    "skin_fair":       ((0.84, 0.68, 0.56), 0.74, 0.0, 0.0),
    "skin_deep":       ((0.40, 0.25, 0.17), 0.72, 0.0, 0.0),
    "skin_weathered":  ((0.68, 0.52, 0.42), 0.78, 0.0, 0.0),
    "skin_pale_ash":   ((0.62, 0.60, 0.58), 0.80, 0.0, 0.0),
    # Hair & beards
    "hair_brown":      ((0.24, 0.14, 0.08), 0.88, 0.0, 0.0),
    "hair_auburn":     ((0.52, 0.20, 0.10), 0.84, 0.0, 0.0),
    "hair_blonde":     ((0.76, 0.60, 0.28), 0.84, 0.0, 0.0),
    "hair_silver":     ((0.68, 0.70, 0.72), 0.86, 0.0, 0.0),
    "hair_black":      ((0.10, 0.10, 0.12), 0.86, 0.0, 0.0),
    "hair_grey":       ((0.46, 0.47, 0.46), 0.90, 0.0, 0.0),
    # Faction textiles & trims (Hearth League, Templars, Marcher Houses, Rimeward, Saltward, Ash)
    "wool_slate":      ((0.24, 0.33, 0.39), 0.90, 0.0, 0.0),
    "wool_russet":     ((0.48, 0.19, 0.16), 0.88, 0.0, 0.0),
    "wool_forest":     ((0.18, 0.35, 0.21), 0.88, 0.0, 0.0),
    "wool_navy":       ((0.14, 0.19, 0.31), 0.86, 0.0, 0.0),
    "wool_ash":        ((0.20, 0.20, 0.22), 0.92, 0.0, 0.0),
    "wool_cream":      ((0.82, 0.78, 0.69), 0.88, 0.0, 0.0),
    "tunic_terracotta":((0.60, 0.30, 0.18), 0.86, 0.0, 0.0),
    "cloth_teal_rich": ((0.14, 0.36, 0.38), 0.85, 0.0, 0.0),
    "cloth_crimson":   ((0.54, 0.13, 0.15), 0.86, 0.0, 0.0),
    "fur_rime":        ((0.76, 0.74, 0.68), 0.94, 0.0, 0.0),
    "leather_dark":    ((0.20, 0.13, 0.09), 0.78, 0.0, 0.0),
    "leather_tan":     ((0.54, 0.36, 0.20), 0.78, 0.0, 0.0),
    "mantle_moss":     ((0.25, 0.40, 0.32), 0.90, 0.0, 0.0),
    # Metals & gear
    "steel_bright":    ((0.74, 0.78, 0.82), 0.26, 0.90, 0.0),
    "iron_dark":       ((0.24, 0.27, 0.31), 0.46, 0.76, 0.0),
    "brass_burnished": ((0.74, 0.56, 0.26), 0.36, 0.84, 0.0),
    "copper_guild":    ((0.68, 0.36, 0.22), 0.38, 0.82, 0.0),
    # Creatures, grotto foes & eyes
    "eye_dark":        ((0.08, 0.07, 0.07), 0.28, 0.0, 0.0),
    "eye_amber_glow":  ((1.00, 0.68, 0.18), 0.18, 0.0, 3.8),
    "eye_cyan_glow":   ((0.35, 0.92, 1.00), 0.18, 0.0, 3.8),
    "wolf_pelt":       ((0.24, 0.26, 0.29), 0.90, 0.0, 0.0),
    "wolf_mane":       ((0.14, 0.15, 0.18), 0.92, 0.0, 0.0),
    "wolf_belly":      ((0.46, 0.45, 0.42), 0.90, 0.0, 0.0),
    "spore_bark":      ((0.16, 0.23, 0.27), 0.88, 0.0, 0.0),
    "spore_cap_cyan":  ((0.20, 0.62, 0.84), 0.58, 0.0, 0.40),
    "spore_gill_cyan": ((0.52, 0.95, 1.00), 0.24, 0.0, 3.6),
    "spore_cap_violet":((0.46, 0.25, 0.74), 0.62, 0.0, 0.36),
    "spore_gill_violet":((0.80, 0.48, 1.00), 0.26, 0.0, 3.2),
    "golem_granite":   ((0.30, 0.36, 0.42), 0.86, 0.0, 0.0),
    "golem_slate":     ((0.18, 0.24, 0.31), 0.88, 0.0, 0.0),
    "golem_moss":      ((0.22, 0.48, 0.36), 0.86, 0.0, 0.0),
}
PALETTE.update(CAST_PALETTE)


class CastBuilder(ModelBuilder):
    """Explicit bone-tagged BitCraft character/creature builder producing clean skinned meshes."""

    def __init__(self, name, seed=1):
        super().__init__(name, seed)
        self.tag = "Pelvis"
        self.labels = []

    def _add(self, bm, mat_key, smooth=False, shade_boost=1.0):
        super()._add(bm, mat_key, smooth=smooth, shade_boost=shade_boost)
        self.labels.append(self.tag)
        return bm

    def curved_tube(self, points, radii, segs=7, mat="oak_warm", cap_ends=True, smooth=False):
        """Sweep a crisp faceted polygonal tube along 3D points (for bows, staffs, tails, scarves)."""
        pts = [Vector(p) for p in points]
        if len(pts) < 2:
            return None
        bm = bmesh.new()
        rings = []
        t_prev = (pts[1] - pts[0]).normalized()
        up_ref = Vector((0.0, 0.0, 1.0)) if abs(t_prev.z) < 0.92 else Vector((1.0, 0.0, 0.0))
        u_vec = t_prev.cross(up_ref).normalized()
        v_vec = t_prev.cross(u_vec).normalized()
        for i, p in enumerate(pts):
            if i == 0:
                t = (pts[1] - pts[0]).normalized()
            elif i == len(pts) - 1:
                t = (pts[-1] - pts[-2]).normalized()
            else:
                t = (pts[i + 1] - pts[i - 1]).normalized()
            if i > 0:
                q = t_prev.rotation_difference(t)
                u_vec = (q @ u_vec).normalized()
                v_vec = t.cross(u_vec).normalized()
                t_prev = t
            r = radii[i] if isinstance(radii, (list, tuple)) else radii
            ring = []
            for s in range(segs):
                a = 2.0 * math.pi * s / segs
                ring.append(bm.verts.new(p + (u_vec * math.cos(a) + v_vec * math.sin(a)) * r))
            rings.append(ring)
        for i in range(len(rings) - 1):
            for s in range(segs):
                sn = (s + 1) % segs
                bm.faces.new((rings[i][s], rings[i][sn], rings[i + 1][sn], rings[i + 1][s]))
        if cap_ends:
            bm.faces.new(list(reversed(rings[0])))
            bm.faces.new(rings[-1])
        return self._add(bm, mat, smooth=smooth)

    def build_skinned_object(self, ground_offset=0.0):
        """Build multi-material vertex-colored mesh and assign exact 1.0 bone vertex groups."""
        weights = [(label, len(bm.verts)) for (bm, _, _, _), label in zip(self.parts, self.labels, strict=True)]
        # Capture min_z before build_object shifts vertices so armature shifts by the exact same dz!
        min_z = min((v.co.z for bm, _, _, _ in self.parts for v in bm.verts), default=0.0)
        dz = (ground_offset - min_z) if ground_offset is not None else 0.0

        obj = super().build_object(ground_offset=ground_offset)
        start = 0
        for joint, count in weights:
            vg = obj.vertex_groups.get(joint) or obj.vertex_groups.new(name=joint)
            vg.add(list(range(start, start + count)), 1.0, "REPLACE")
            start += count
        assert start == len(obj.data.vertices), f"Vertex group mismatch on {self.name}: {start} != {len(obj.data.vertices)}"
        return obj, dz


# ---------------------------------------------------------------------------
# Reusable BitCraft Stylized Humanoid Anatomy Helpers
# ---------------------------------------------------------------------------

def default_humanoid_spec(
    height=1.80,
    shoulder_w=0.255,
    hip_x=0.145,
    torso_w=0.42,
    torso_d=0.26,
    arm_spread=0.11,
    arm_fwd=-0.05,
    head_r=0.155,
    bulky=1.0,
):
    """Compute cleanly proportioned joint coordinates for a stylized BitCraft humanoid (facing -Y)."""
    s = height / 1.80
    ankle_z = 0.125 * s
    knee_z = 0.48 * s
    hip_z = 0.85 * s
    waist_z = 0.99 * s
    shoulder_z = 1.39 * s
    neck_z = 1.47 * s
    head_c_z = 1.63 * s

    elbow_x = shoulder_w + arm_spread * 0.62
    elbow_z = shoulder_z - 0.30 * s
    elbow_y = arm_fwd * 0.45

    hand_x = shoulder_w + arm_spread * 1.05
    hand_z = shoulder_z - 0.56 * s
    hand_y = arm_fwd

    return {
        "scale": s,
        "height": height,
        "bulky": bulky,
        "hip_x": hip_x,
        "ankle_z": ankle_z,
        "knee_z": knee_z,
        "hip_z": hip_z,
        "waist_z": waist_z,
        "torso_w": torso_w,
        "torso_d": torso_d,
        "shoulder_x": shoulder_w,
        "shoulder_z": shoulder_z,
        "elbow": (elbow_x, elbow_y, elbow_z),
        "hand": (hand_x, hand_y, hand_z),
        "neck_z": neck_z,
        "head_c_z": head_c_z,
        "head_r": head_r,
    }


def add_humanoid_base(
    b,
    sp,
    skin="skin_warm",
    pants="wool_slate",
    boots="leather_brown",
    boot_cuff="oak_warm",
    tunic="wool_forest",
    skirt_mat=None,
    belt="oak_dark",
    buckle="brass_burnished",
    sleeve="wool_forest",
    forearm_mat=None,
    hand_mat=None,
    collar_mat=None,
    robe_length=0.0,
):
    """Sculpt a clean, crisp BitCraft humanoid body with exact bone tags."""
    s = sp["scale"]
    bk = sp["bulky"]
    hx = sp["hip_x"]
    az, kz, hz = sp["ankle_z"], sp["knee_z"], sp["hip_z"]
    wz, sz, nz = sp["waist_z"], sp["shoulder_z"], sp["neck_z"]
    tw, td = sp["torso_w"], sp["torso_d"]
    sh_x = sp["shoulder_x"]
    ex, ey, ez = sp["elbow"]
    hnd_x, hnd_y, hnd_z = sp["hand"]

    fa_mat = forearm_mat or sleeve
    hd_mat = hand_mat or skin
    sk_mat = skirt_mat or tunic

    # Legs & cuffed boots
    for sign, side in ((-1, ".L"), (1, ".R")):
        x = sign * hx
        b.tag = "Thigh" + side
        b.tapered_limb((x, 0.0, hz + 0.03), (x, -0.005, kz - 0.02), 0.105 * bk, 0.084 * bk, segs=8, mat=pants)
        b.tag = "Shin" + side
        b.tapered_limb((x, -0.005, kz + 0.02), (x, 0.0, az), 0.088 * bk, 0.072 * bk, segs=8, mat=boots)
        b.cylinder(0.095 * bk, 0.102 * bk, 0.075 * s, segs=8, center=(x, -0.004, kz - 0.02), mat=boot_cuff, bevel=0.01)
        b.tag = "Foot" + side
        b.box((0.155 * bk, 0.255 * s, 0.125 * s), center=(x, -0.042 * s, az * 0.52), mat=boots, bevel=0.026)

    # Pelvis, tunic skirt / robe hem & waist belt
    b.tag = "Pelvis"
    if robe_length > 0.0:
        skirt_h = (0.34 + robe_length * 0.42) * s
        skirt_z = wz - skirt_h * 0.5 + 0.03
        b.cylinder(tw * 0.66, tw * 0.49, skirt_h, segs=9, center=(0, 0.005, skirt_z), mat=sk_mat, bevel=0.025)
    else:
        b.cylinder(tw * 0.59, tw * 0.48, 0.29 * s, segs=9, center=(0, 0.0, hz + 0.03), mat=sk_mat, bevel=0.02)
    b.cylinder(tw * 0.51, tw * 0.52, 0.068 * s, segs=9, center=(0, 0.0, wz - 0.01), mat=belt, bevel=0.01)
    b.box((0.092 * bk, 0.048, 0.078 * s), center=(0, -td * 0.56, wz - 0.01), mat=buckle, bevel=0.01)

    # Sculpted tapered chest torso & neck collar
    b.tag = "Chest"
    torso_h = (sz - wz) + 0.10 * s
    torso_cz = (wz + sz) * 0.5 + 0.01 * s
    b.box((tw, td, torso_h), center=(0, 0.006, torso_cz), mat=tunic, bevel=0.055 * bk, taper_top=1.10)
    b.cylinder(0.115 * bk, 0.095 * bk, 0.11 * s, segs=8, center=(0, 0.0, nz - 0.02), mat=skin)
    if collar_mat:
        b.cylinder(tw * 0.44, tw * 0.34, 0.10 * s, segs=8, center=(0, 0.008, sz + 0.03), mat=collar_mat, bevel=0.02)

    # Articulated arms & hands (cleanly separated from torso)
    for sign, side in ((-1, ".L"), (1, ".R")):
        b.tag = "UpperArm" + side
        b.tapered_limb((sign * sh_x, 0.0, sz), (sign * ex, ey, ez), 0.088 * bk, 0.072 * bk, segs=8, mat=sleeve)
        b.tag = "Forearm" + side
        b.tapered_limb((sign * ex, ey, ez + 0.015), (sign * hnd_x, hnd_y, hnd_z + 0.02), 0.072 * bk, 0.056 * bk, segs=8, mat=fa_mat)
        b.tag = "Hand" + side
        b.rock_blob(0.058 * bk, scale=(0.88, 1.02, 1.15), center=(sign * hnd_x, hnd_y, hnd_z), mat=hd_mat, subdiv=1, jitter=0.02, flatten_bottom=False)


def add_sculpted_face(b, sp, skin="skin_warm", brow_mat="hair_brown", eye_mat="eye_dark", beard_mat=None, smile_mat="oak_warm"):
    """Sculpt an expressive stylized BitCraft head with nose, eyes, brows, and optional beard."""
    b.tag = "Head"
    r = sp["head_r"]
    cz = sp["head_c_z"]
    b.rock_blob(r, scale=(0.94, 0.94, 1.10), center=(0.0, -0.005, cz), mat=skin, subdiv=2, jitter=0.018, flatten_bottom=False)
    # Sculpted nose bridge
    b.rock_blob(r * 0.25, scale=(0.78, 1.05, 0.92), center=(0.0, -r * 0.95, cz - r * 0.04), mat=skin, subdiv=1, jitter=0.01, flatten_bottom=False)
    # Eyes & brows
    for sx in (-1, 1):
        b.box((r * 0.24, r * 0.14, r * 0.13), center=(sx * r * 0.37, -r * 0.90, cz + r * 0.16), mat=eye_mat, bevel=0.004)
        b.box((r * 0.31, r * 0.15, r * 0.10), center=(sx * r * 0.37, -r * 0.89, cz + r * 0.33),
              rot=(0.0, sx * 0.10, 0.0), mat=brow_mat, bevel=0.004)
    if beard_mat:
        # Chunky faceted BitCraft full beard & mustache
        b.rock_blob(r * 0.84, scale=(0.96, 0.72, 0.88), center=(0.0, -r * 0.45, cz - r * 0.56), mat=beard_mat, subdiv=2, jitter=0.06, flatten_bottom=False)
        b.box((r * 0.72, r * 0.24, r * 0.18), center=(0.0, -r * 0.88, cz - r * 0.24), mat=beard_mat, bevel=0.012)
    else:
        b.box((r * 0.32, r * 0.08, r * 0.065), center=(0.0, -r * 0.91, cz - r * 0.34), mat=smile_mat, bevel=0.002)


# ---------------------------------------------------------------------------
# Armature Construction & NLA Animation Baking
# ---------------------------------------------------------------------------

def build_humanoid_armature(obj, sp, dz=0.0):
    """Attach a Tervain 0.3 compatible 15-bone humanoid rig matching `build_actors.py`."""
    hx = sp["hip_x"]
    az = sp["ankle_z"] + dz
    kz = sp["knee_z"] + dz
    hz = sp["hip_z"] + dz
    wz = sp["waist_z"] + dz
    sz = sp["shoulder_z"] + dz
    nz = sp["neck_z"] + dz
    sh_x = sp["shoulder_x"]
    ex, ey, ez = sp["elbow"][0], sp["elbow"][1], sp["elbow"][2] + dz
    hnd_x, hnd_y, hnd_z = sp["hand"][0], sp["hand"][1], sp["hand"][2] + dz

    bones = [
        ("Pelvis", None, (0, 0, hz), (0, 0, wz)),
        ("Chest", "Pelvis", (0, 0, wz), (0, 0, nz)),
        ("Head", "Chest", (0, 0, nz), (0, 0, nz + sp["head_r"] * 1.6)),
    ]
    for sign, side in ((-1, ".L"), (1, ".R")):
        knee = (sign * hx, -0.005, kz)
        ankle = (sign * hx, 0.0, az)
        e = (sign * ex, ey, ez)
        h = (sign * hnd_x, hnd_y, hnd_z)
        bones.extend([
            ("Thigh" + side, "Pelvis", (sign * hx, 0.0, hz), knee),
            ("Shin" + side, "Thigh" + side, knee, ankle),
            ("Foot" + side, "Shin" + side, ankle, (sign * hx, -0.14 * sp["scale"], az * 0.45)),
            ("UpperArm" + side, "Chest", (sign * sh_x, 0.0, sz), e),
            ("Forearm" + side, "UpperArm" + side, e, h),
            ("Hand" + side, "Forearm" + side, h, (h[0], h[1] - 0.02, h[2] - 0.08 * sp["scale"])),
        ])

    rig = bpy.data.objects.new(f"{obj.name}_Rig", bpy.data.armatures.new(f"{obj.name}_Bones"))
    bpy.context.collection.objects.link(rig)
    bpy.context.view_layer.objects.active = rig
    rig.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT")
    for bname, parent, head, tail in bones:
        eb = rig.data.edit_bones.new(bname)
        eb.head = head
        eb.tail = tail
        if parent:
            eb.parent = rig.data.edit_bones[parent]
    bpy.ops.object.mode_set(mode="OBJECT")
    obj.parent = rig
    mod = obj.modifiers.new("Armature", "ARMATURE")
    mod.object = rig
    return rig


def build_quadruped_armature(obj, qspec, dz=0.0):
    """Attach a 15-bone articulated quadruped beast rig (for Deepwood Thorn-Wolf / Mire Stalker)."""
    bones = []
    for bname, parent, head, tail in qspec:
        bones.append((bname, parent, (head[0], head[1], head[2] + dz), (tail[0], tail[1], tail[2] + dz)))

    rig = bpy.data.objects.new(f"{obj.name}_Rig", bpy.data.armatures.new(f"{obj.name}_Bones"))
    bpy.context.collection.objects.link(rig)
    bpy.context.view_layer.objects.active = rig
    rig.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT")
    for bname, parent, head, tail in bones:
        eb = rig.data.edit_bones.new(bname)
        eb.head = head
        eb.tail = tail
        if parent:
            eb.parent = rig.data.edit_bones[parent]
    bpy.ops.object.mode_set(mode="OBJECT")
    obj.parent = rig
    mod = obj.modifiers.new("Armature", "ARMATURE")
    mod.object = rig
    return rig


def _humanoid_pose(clip, u, style="melee"):
    """Compute procedural humanoid keyframe pose matching Tervain 0.3's clip timings."""
    a = math.tau * u
    k = math.sin(a)
    body = 0.0
    motion = {}
    heavy = (style == "heavy")
    ranged = (style == "bow")
    stride_scale = 0.78 if heavy else 1.0

    for sign, side in ((-1, ".L"), (1, ".R")):
        motion["UpperArm" + side] = (-0.06, sign * 0.04, 0.0)
        motion["Forearm" + side] = (-0.14, 0.0, 0.0)
        if clip in ("Walk", "Run"):
            stride = k * sign
            run = (clip == "Run")
            amp = (0.64 if run else 0.46) * stride_scale
            motion["Thigh" + side] = (-stride * amp, 0.0, 0.0)
            motion["Shin" + side] = (max(0.0, -stride) * (0.86 if run else 0.56) * stride_scale, 0.0, 0.0)
            motion["Foot" + side] = (stride * 0.14, 0.0, 0.0)
            motion["UpperArm" + side] = (stride * (0.52 if run else 0.34), sign * 0.05, 0.0)
            motion["Forearm" + side] = (-0.42 if run else -0.24, 0.0, 0.0)

    if clip in ("Walk", "Run"):
        motion["Chest"] = (0.11 if clip == "Run" else 0.04, 0.0, -0.06 * k)
        body = abs(k) * (0.042 if clip == "Run" else 0.028) * stride_scale
    elif clip == "Idle":
        motion["Chest"] = (0.024 * k, 0.0, 0.012 * k)
        motion["Head"] = (0.012 * math.cos(a), 0.016 * k, -0.045 * k)
        body = 0.006 * k
    elif clip == "Cut":
        swing = math.sin(math.pi * u) ** 2
        wind = math.sin(math.pi * min(1.0, u / 0.38)) if u < 0.38 else 0.0
        if ranged:
            # Bow draw & release
            draw = math.sin(math.pi * min(1.0, u / 0.65)) if u < 0.65 else max(0.0, 1.0 - (u - 0.65) / 0.35)
            motion["Chest"] = (0.05 * draw, 0.0, -0.35 * draw)
            motion["Head"] = (0.0, 0.0, 0.32 * draw)
            motion["UpperArm.L"] = (-1.15 * draw, 0.12, -0.28 * draw)
            motion["Forearm.L"] = (-0.18 * draw, 0.0, 0.0)
            motion["UpperArm.R"] = (-1.02 * draw, -0.22 * draw, 0.42 * draw)
            motion["Forearm.R"] = (-0.95 * draw, 0.0, -0.35 * draw)
        elif heavy:
            # Two-handed overhead slam / heavy sweep
            motion["Chest"] = (-0.20 * wind + 0.28 * swing, 0.0, 0.28 * wind - 0.36 * swing)
            motion["UpperArm.R"] = (-1.55 * wind + 0.55 * swing, -0.22 * wind, 0.32 * wind - 0.55 * swing)
            motion["Forearm.R"] = (-0.55 * wind - 0.25 * swing, 0.0, 0.0)
            motion["UpperArm.L"] = (-0.85 * wind + 0.25 * swing, 0.15, 0.0)
            body = -0.06 * swing
        else:
            motion["Chest"] = (0.10 * swing, 0.0, 0.46 * wind - 0.48 * swing)
            motion["UpperArm.R"] = (-0.12 - 1.04 * swing, 0.20 - 0.72 * wind, 0.58 * wind - 0.92 * swing)
            motion["Forearm.R"] = (-0.24 - 0.78 * wind, 0.0, -0.36 * swing)
    elif clip == "Brace":
        motion["UpperArm.L"] = (-0.24 - 0.52 * u, -0.08, 0.0)
        motion["Forearm.L"] = (-0.22 - 0.66 * u, 0.0, 0.0)
        motion["UpperArm.R"] = (-0.20 - 0.50 * u, -0.10, -0.34 * u)
        motion["Chest"] = (0.09 * u, 0.0, 0.22 * u)
    elif clip == "Work":
        for sign, side in ((-1, ".L"), (1, ".R")):
            motion["UpperArm" + side] = (-0.48 - 0.22 * math.cos(a + sign * 0.6), sign * 0.18, 0.0)
            motion["Forearm" + side] = (-0.70 - 0.20 * math.sin(a + sign * 0.6), 0.0, 0.0)
        motion["Chest"] = (0.14 + 0.05 * k, 0.0, 0.0)
    elif clip == "Point":
        swing = math.sin(math.pi * u) ** 2
        motion["UpperArm.R"] = (-0.12 - 1.08 * swing, 0.04, 0.14 * swing)
        motion["Forearm.R"] = (-0.20 - 0.22 * swing, 0.0, 0.0)
        motion["Head"] = (0.04 * swing, 0.0, -0.22 * swing)
    elif clip == "Slip":
        bend = math.sin(math.pi * u)
        motion["Chest"] = (0.30 * bend, -0.34 * bend, 0.0)
        body = -0.18 * bend
        for side in (".L", ".R"):
            motion["Thigh" + side] = (-0.56 * bend, 0.0, 0.0)
            motion["Shin" + side] = (1.00 * bend, 0.0, 0.0)
    elif clip == "Fall":
        ease = u * u * (3.0 - 2.0 * u)
        motion["Pelvis"] = (0.34 * ease, 1.48 * ease, 0.12 * ease)
        body = -0.78 * ease
        motion["UpperArm.R"] = (-0.42 * ease, -0.24 * ease, 0.0)
        motion["UpperArm.L"] = (-0.30 * ease, 0.28 * ease, 0.0)
    return motion, body


def _quadruped_pose(clip, u):
    """Compute procedural quadruped beast animation poses (Idle, Walk, Run, Brace, Cut, Fall)."""
    a = math.tau * u
    k = math.sin(a)
    kc = math.cos(a)
    body = 0.0
    motion = {}

    if clip == "Idle":
        motion["Spine"] = (0.03 * k, 0.0, 0.02 * kc)
        motion["Neck"] = (-0.04 * k, 0.0, 0.06 * kc)
        motion["Head"] = (0.04 * k, 0.0, 0.08 * kc)
        motion["Tail1"] = (0.08, 0.0, 0.24 * k)
        motion["Tail2"] = (0.06, 0.0, 0.30 * kc)
        body = 0.008 * k
    elif clip == "Walk":
        motion["FrontUpper.L"] = ( 0.42 * k, 0.0, 0.0)
        motion["FrontLower.L"] = (-0.32 * max(0.0, k), 0.0, 0.0)
        motion["FrontUpper.R"] = (-0.42 * k, 0.0, 0.0)
        motion["FrontLower.R"] = (-0.32 * max(0.0, -k), 0.0, 0.0)
        motion["BackUpper.L"]  = (-0.38 * k, 0.0, 0.0)
        motion["BackLower.L"]  = ( 0.28 * max(0.0, -k), 0.0, 0.0)
        motion["BackUpper.R"]  = ( 0.38 * k, 0.0, 0.0)
        motion["BackLower.R"]  = ( 0.28 * max(0.0, k), 0.0, 0.0)
        motion["Spine"] = (0.05 * kc, 0.0, 0.05 * k)
        motion["Tail1"] = (0.0, 0.0, -0.18 * k)
        body = abs(k) * 0.025
    elif clip == "Run":
        # Bounding predator gallop
        motion["FrontUpper.L"] = ( 0.72 * k, 0.0, 0.0)
        motion["FrontUpper.R"] = ( 0.72 * math.sin(a + 0.35), 0.0, 0.0)
        motion["BackUpper.L"]  = (-0.70 * k, 0.0, 0.0)
        motion["BackUpper.R"]  = (-0.70 * math.sin(a + 0.35), 0.0, 0.0)
        motion["Spine"] = (0.22 * kc, 0.0, 0.0)
        motion["Chest"] = (-0.16 * kc, 0.0, 0.0)
        motion["Neck"]  = (-0.14 * kc, 0.0, 0.0)
        motion["Tail1"] = (-0.18 * kc, 0.0, 0.0)
        body = 0.07 * max(0.0, kc)
    elif clip == "Brace":
        # Low snarling crouch preparing to pounce
        motion["Pelvis"] = (0.14 * u, 0.0, 0.0)
        motion["Neck"] = (-0.22 * u, 0.0, 0.0)
        motion["Head"] = (0.26 * u, 0.0, 0.0)
        motion["FrontUpper.L"] = (0.35 * u, 0.0, 0.0)
        motion["FrontUpper.R"] = (0.35 * u, 0.0, 0.0)
        motion["BackUpper.L"] = (-0.38 * u, 0.0, 0.0)
        motion["BackUpper.R"] = (-0.38 * u, 0.0, 0.0)
        body = -0.12 * u
    elif clip == "Cut":
        # Lunge & bite strike
        lunge = math.sin(math.pi * u) ** 2
        motion["Spine"] = (-0.20 * lunge, 0.0, 0.0)
        motion["Neck"] = (0.38 * lunge, 0.0, 0.0)
        motion["Head"] = (-0.30 * lunge, 0.0, 0.14 * math.sin(math.tau * u))
        motion["FrontUpper.L"] = (-0.65 * lunge, 0.0, 0.0)
        motion["FrontUpper.R"] = (-0.42 * lunge, 0.0, 0.0)
        body = 0.10 * lunge
    elif clip == "Fall":
        ease = u * u * (3.0 - 2.0 * u)
        motion["Pelvis"] = (0.12 * ease, 1.48 * ease, 0.08 * ease)
        motion["Neck"] = (0.25 * ease, 0.0, 0.0)
        body = -0.34 * ease
    return motion, body


CLIP_DURATIONS = {
    "Idle": 54,
    "Walk": 24,
    "Run": 18,
    "Cut": 14,
    "Slip": 9,
    "Work": 24,
    "Brace": 17,
    "Fall": 24,
    "Point": 40,
}

ROLE_CLIPS = {
    "heroes":  ["Idle", "Walk", "Run", "Cut", "Slip", "Work"],
    "npcs":    ["Idle", "Walk", "Point", "Work"],
    "enemies": ["Idle", "Walk", "Run", "Brace", "Cut", "Fall"],
}


def bake_nla_clips(rig, category, rig_kind="humanoid", combat_style="melee"):
    """Bake NLA tracks directly onto the armature so glTF and FBX export clean named animations."""
    clip_names = ROLE_CLIPS[category]
    # Push Idle last onto the NLA stack so frame 0 defaults visually to Idle when all tracks are unmuted
    bake_order = [c for c in clip_names if c != "Idle"] + ["Idle"]
    animator = rig.animation_data_create()
    for clip in bake_order:
        frames = CLIP_DURATIONS[clip]
        action = bpy.data.actions.new(clip)
        animator.action = action
        for frame in sorted({round(frames * i / 12) for i in range(13)}):
            u = frame / frames
            if rig_kind == "quadruped":
                motion, body = _quadruped_pose(clip, u)
            else:
                motion, body = _humanoid_pose(clip, u, style=combat_style)
            for pb in rig.pose.bones:
                rest = pb.bone.matrix_local.to_quaternion()
                angles = Euler(motion.get(pb.name, (0.0, 0.0, 0.0))).to_quaternion()
                pb.rotation_mode = "QUATERNION"
                pb.rotation_quaternion = rest.inverted() @ angles @ rest
                pb.keyframe_insert("rotation_quaternion", frame=frame, group=pb.name)
                if pb.name == "Pelvis":
                    pb.location = rest.inverted() @ Vector((0.0, 0.0, body))
                    pb.keyframe_insert("location", frame=frame, group=pb.name)
        animator.action = None
        track = animator.nla_tracks.new()
        track.name = clip
        strip = track.strips.new(clip, 0, action)
        strip.blend_type = "REPLACE"
        track.mute = True
    for t in animator.nla_tracks:
        t.mute = False
    bpy.context.scene.frame_set(0)
    return clip_names


def export_rigged_actor(rig, obj, glb_path, fbx_path):
    """Export rigged + NLA-animated actor to both glTF 2.0 (.glb) and Unity-native FBX (.fbx)."""
    os.makedirs(os.path.dirname(glb_path), exist_ok=True)
    os.makedirs(os.path.dirname(fbx_path), exist_ok=True)

    bpy.ops.object.select_all(action="DESELECT")
    rig.select_set(True)
    obj.select_set(True)
    bpy.context.view_layer.objects.active = rig

    # 1) Universal glTF 2.0 binary (.glb) — Y-up, vertex colors, skinning & named NLA clips
    bpy.ops.export_scene.gltf(
        filepath=glb_path,
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_materials="EXPORT",
        export_vertex_color="ACTIVE",
        export_normals=True,
        export_texcoords=True,
        export_animation_mode="NLA_TRACKS",
        export_animations=True,
        export_optimize_animation_size=True,
        export_skins=True,
        export_anim_slide_to_zero=True,
        export_frame_range=False,
    )

    # 2) Unity 2022.3 BitCraft fork native FBX (.fbx) — Y-up, sRGB vertex colors, skeleton + clips
    bpy.ops.export_scene.fbx(
        filepath=fbx_path,
        use_selection=True,
        object_types={"ARMATURE", "MESH"},
        apply_scale_options="FBX_SCALE_ALL",
        axis_forward="-Z",
        axis_up="Y",
        colors_type="SRGB",
        prioritize_active_color=True,
        mesh_smooth_type="FACE",
        use_mesh_modifiers=False,
        add_leaf_bones=False,
        bake_anim=True,
        bake_anim_use_all_bones=True,
        bake_anim_use_nla_strips=True,
        bake_anim_use_all_actions=False,
        bake_anim_force_startend_keying=True,
    )


def render_actor_preview(obj, out_png, res=(640, 480), yaw_deg=26.0, pitch_deg=14.0, theme="studio"):
    """Render a clean BitCraft-style studio portrait preview of a character, NPC, or enemy."""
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

    is_enemy = (theme == "enemy")
    world = bpy.data.worlds.new("ActorWorld")
    scene.world = world
    world.use_nodes = True
    wnt = world.node_tree
    wnt.nodes.clear()
    bg = wnt.nodes.new("ShaderNodeBackground")
    if is_enemy:
        bg.inputs["Color"].default_value = (0.055, 0.068, 0.095, 1.0)
        bg.inputs["Strength"].default_value = 0.78
    else:
        bg.inputs["Color"].default_value = (0.11, 0.15, 0.17, 1.0)
        bg.inputs["Strength"].default_value = 0.90
    wout = wnt.nodes.new("ShaderNodeOutputWorld")
    wnt.links.new(bg.outputs["Background"], wout.inputs["Surface"])

    # Compute exact bounding box in world space
    corners = [obj.matrix_world @ Vector(c) for c in obj.bound_box]
    xs = [c.x for c in corners]
    ys = [c.y for c in corners]
    zs = [c.z for c in corners]
    center = Vector(((min(xs) + max(xs)) * 0.5, (min(ys) + max(ys)) * 0.5, (min(zs) + max(zs)) * 0.50))
    span_xy = math.hypot(max(xs) - min(xs), max(ys) - min(ys))
    span_z = max(zs) - min(zs)
    radius = max(span_xy * 0.46, span_z * 0.58, 0.72)

    # Compact hex plinth turntable pad
    pad_bm = bmesh.new()
    pad_r = max(radius * 1.12, SMALL_HEX_OUTER_RADIUS * 0.34)
    bmesh.ops.create_cone(pad_bm, cap_ends=True, cap_tris=False, segments=6,
                          radius1=pad_r, radius2=pad_r * 0.96, depth=0.10)
    bmesh.ops.transform(pad_bm, matrix=Matrix.Translation((center.x, center.y, -0.05)), verts=pad_bm.verts)
    pad_mesh = bpy.data.meshes.new("ActorPad")
    pad_bm.to_mesh(pad_mesh)
    pad_bm.free()
    pad_mat = bpy.data.materials.new("ActorPadMat")
    pad_mat.use_nodes = True
    pbsdf = pad_mat.node_tree.nodes.get("Principled BSDF")
    pbsdf.inputs["Base Color"].default_value = (0.09, 0.11, 0.14, 1.0) if is_enemy else (0.14, 0.19, 0.18, 1.0)
    pbsdf.inputs["Roughness"].default_value = 0.88
    pad_mesh.materials.append(pad_mat)
    pad_obj = bpy.data.objects.new("ActorPad", pad_mesh)
    scene.collection.objects.link(pad_obj)

    def add_sun(name, energy, color, rot_deg):
        ldata = bpy.data.lights.new(name=name, type="SUN")
        ldata.energy = energy
        ldata.color = color
        lobj = bpy.data.objects.new(name=name, object_data=ldata)
        lobj.rotation_euler = tuple(math.radians(a) for a in rot_deg)
        scene.collection.objects.link(lobj)

    if is_enemy:
        add_sun("KeySun", 2.9, (0.90, 0.94, 1.00), (44, 12, 26))
        add_sun("FillSun", 1.1, (0.60, 0.78, 1.00), (118, -18, -135))
        add_sun("RimSun", 1.3, (1.00, 0.72, 0.44), (58, 0, -148))
    else:
        add_sun("KeySun", 3.3, (1.00, 0.94, 0.84), (44, 12, 26))
        add_sun("FillSun", 1.2, (0.70, 0.84, 1.00), (120, -18, -135))
        add_sun("RimSun", 1.1, (1.00, 0.86, 0.68), (58, 0, -148))

    cam_data = bpy.data.cameras.new("ActorCam")
    cam_data.lens = 54.0
    cam_obj = bpy.data.objects.new("ActorCam", cam_data)
    scene.collection.objects.link(cam_obj)
    scene.camera = cam_obj

    dist = radius * 3.55
    yaw = math.radians(yaw_deg)
    pitch = math.radians(pitch_deg)
    cam_pos = center + Vector((
        dist * math.cos(pitch) * math.sin(yaw),
        -dist * math.cos(pitch) * math.cos(yaw),
        dist * math.sin(pitch) + radius * 0.04,
    ))
    cam_obj.location = cam_pos
    cam_obj.rotation_euler = (center - cam_pos).normalized().to_track_quat("-Z", "Y").to_euler()

    os.makedirs(os.path.dirname(out_png), exist_ok=True)
    scene.render.filepath = out_png
    bpy.ops.render.render(write_still=True)
