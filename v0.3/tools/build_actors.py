"""Build the three playable Rillford rigs. Run blender -b -P v0.3/tools/build_actors.py."""

from pathlib import Path
import math
import sys

import bpy
from mathutils import Euler, Vector

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from kit import ModelBuilder, PALETTE, clear_scene
from models_nature_chars import build_wanderer_hero, build_barrow_sentinel

OUT = HERE.parent / "public" / "models"
FPS = 30
PALETTE.update(
    {
        "slate_wool": ((0.24, 0.33, 0.37), 0.93, 0.0, 0.0),
        "lantern_brass": ((0.72, 0.54, 0.30), 0.59, 0.30, 0.0),
        "grey_whiskers": ((0.54, 0.57, 0.53), 0.95, 0.0, 0.0),
        "mantle_moss": ((0.26, 0.41, 0.35), 0.92, 0.0, 0.0),
        "visor_glass": ((0.28, 0.48, 0.50), 0.45, 0.15, 0.10),
    }
)


class ActorBuilder(ModelBuilder):
    """Keep each authored island on its limb, including the gear carried by a hand."""

    tag = None

    def __init__(self, name, seed):
        super().__init__(name, seed)
        self.labels = []

    def _add(self, bm, mat_key, smooth=False, shade_boost=1.0):
        super()._add(bm, mat_key, smooth, shade_boost)
        self.labels.append(self.tag)

    def build_object(self, ground_offset=0):
        guard = self.name == "tervain_barrow_sentinel"
        if self.name == "tervain_wanderer_hero":
            self.tag = "Hand.R"
            self.tapered_limb(
                (0.65, -0.05, 0.68), (0.65, -0.12, 0.87), 0.023, 0.024, mat="leather_brown"
            )
            self.box((0.18, 0.052, 0.043), (0.65, -0.12, 0.86), mat="bronze_aged", bevel=0.008)
            self.tapered_limb(
                (0.65, -0.12, 0.87), (0.65, -0.37, 1.38), 0.045, 0.004, segs=4, mat="steel_blade"
            )
            self.tag = "Head"
            for x in (-0.056, 0.056):
                self.box((0.034, 0.019, 0.018), (x, -0.179, 1.68), mat="oak_dark", bevel=0.004)
        if self.name == "tervain_wanderer_hero":
            self.traveler_equipment()
        if guard:
            self.sentinel_equipment()
        weights = []
        for (bm, mat, _, _), label in zip(self.parts, self.labels, strict=True):
            if label is None:
                co = [v.co for v in bm.verts]
                x, y, z = [(min(p[i] for p in co) + max(p[i] for p in co)) / 2 for i in range(3)]
                side = ".R" if x > 0 else ".L"
                if guard and abs(x) > 0.29 and y < -0.20:
                    label = "Hand" + side
                elif not guard and x < -0.20 and y > 0.065 and z < 1.11:
                    label = "Pelvis"
                elif abs(x) > (0.32 if guard else 0.275) and z > (0.58 if guard else 0.66):
                    label = (
                        "UpperArm"
                        if z > (1.33 if guard else 1.13)
                        else "Forearm" if z > (0.98 if guard else 0.83) else "Hand"
                    ) + side
                elif z > (1.82 if guard else 1.55):
                    label = "Head"
                elif abs(x) > 0.07 and z < (0.89 if guard else 0.77):
                    label = (
                        "Foot" if z < 0.16 else "Shin" if z < (0.60 if guard else 0.51) else "Thigh"
                    ) + side
                elif z < 1.12:
                    label = "Pelvis"
                else:
                    label = "Chest"
            weights.append((label, len(bm.verts)))
        obj = super().build_object(ground_offset)
        start = 0
        for joint, count in weights:
            group = obj.vertex_groups.get(joint) or obj.vertex_groups.new(name=joint)
            group.add(list(range(start, start + count)), 1.0, "REPLACE")
            start += count
        assert start == len(obj.data.vertices)
        return obj

    def traveler_equipment(self):
        self.tag = "Chest"
        self.box(
            (0.185, 0.052, 0.40),
            (-0.125, -0.146, 1.237),
            rot=(0.035, -0.18, -0.12),
            mat="mantle_moss",
            bevel=0.027,
            taper_top=1.24,
        )
        self.tapered_limb(
            (0.204, -0.141, 1.43), (-0.165, -0.173, 1.005), 0.030, 0.032, 5, "oak_warm"
        )
        self.box(
            (0.073, 0.029, 0.046),
            (0.025, -0.178, 1.23),
            rot=(0, -0.63, 0),
            mat="lantern_brass",
            bevel=0.007,
        )
        self.tag = "Pelvis"
        self.box(
            (0.133, 0.096, 0.142),
            (0.191, -0.104, 0.939),
            rot=(0, -0.09, -0.13),
            mat="leather_brown",
            bevel=0.022,
        )
        self.box((0.130, 0.048, 0.050), (0.188, -0.16, 0.982), mat="oak_warm", bevel=0.009)
        self.tag = "Head"
        self.rock_blob(
            0.038, (0.74, 1, 0.88), (0, -0.18, 1.641), mat="skin_warm", subdiv=1, jitter=0.01
        )
        self.box((0.049, 0.012, 0.010), (0, -0.17, 1.602), mat="oak_warm", bevel=0.002)
        for sign, side in [(-1, ".L"), (1, ".R")]:
            self.box(
                (0.046, 0.014, 0.012),
                (sign * 0.056, -0.177, 1.703),
                rot=(0, sign * 0.14, 0),
                mat="oak_dark",
                bevel=0.004,
            )
            self.tag = "Forearm" + side
            self.tapered_limb(
                (sign * 0.518, -0.026, 1.01),
                (sign * 0.571, -0.033, 0.91),
                0.074,
                0.067,
                7,
                "slate_wool",
            )
            self.tapered_limb(
                (sign * 0.560, -0.033, 0.932),
                (sign * 0.570, -0.035, 0.910),
                0.071,
                0.071,
                7,
                "cloth_canvas",
            )
            self.tag = "Shin" + side
            self.box(
                (0.131, 0.047, 0.13), (sign * 0.16, -0.072, 0.435), mat="leather_brown", bevel=0.024
            )
            self.tag = "Head"

    def sentinel_equipment(self):
        # The built kit's rune is silvered glass in daylight.
        self.parts = [
            (mesh, "visor_glass" if mat == "glow_rune" else mat, smooth, shade)
            for mesh, mat, smooth, shade in self.parts
        ]
        self.tag = "Head"
        self.box((0.278, 0.048, 0.030), (0, -0.148, 1.994), mat="iron_forged", bevel=0.006)
        for x in (-0.078, 0, 0.078):
            self.box((0.017, 0.021, 0.093), (x, -0.153, 1.88), mat="iron_forged", bevel=0.003)
        self.tag = "Chest"
        for i in range(3):
            self.box(
                (0.46 - i * 0.034, 0.060, 0.055),
                (0, -0.181, 1.36 - i * 0.068),
                rot=(-0.13, 0, 0),
                mat="iron_forged",
                bevel=0.013,
            )
        self.tag = "Pelvis"
        self.box((0.11, 0.038, 0.077), (0, -0.205, 1.10), mat="lantern_brass", bevel=0.011)
        self.box(
            (0.12, 0.027, 0.33),
            (-0.052, -0.173, 0.86),
            rot=(0, -0.20, 0),
            mat="hegemony_plum",
            bevel=0.009,
        )
        for sign, side in [(-1, ".L"), (1, ".R")]:
            self.tag = "Thigh" + side
            self.box(
                (0.155, 0.06, 0.21),
                (sign * 0.17, -0.088, 0.80),
                rot=(0, sign * 0.07, 0),
                mat="iron_forged",
                bevel=0.023,
            )
            self.tag = "Hand" + side
            self.rock_blob(
                0.085,
                (0.85, 0.85, 1.06),
                (sign * 0.485, -0.214, 0.99),
                mat="leather_brown",
                subdiv=1,
                jitter=0.018,
            )
        self.tag = "Hand.L"
        self.tapered_limb(
            (-0.495, -0.171, 0.92), (-0.57, -0.228, 1.14), 0.036, 0.034, 6, "oak_dark"
        )
        for z in (0.79, 1.29):
            self.box(
                (0.35, 0.038, 0.034),
                (-0.58, -0.318, z),
                rot=(0, 0, -0.42),
                mat="bronze_aged",
                bevel=0.008,
            )


def ferryman():
    b = ActorBuilder("Torren", 581)
    for sign, side in [(-1, ".L"), (1, ".R")]:
        x = sign * 0.145
        b.tag = "Thigh" + side
        b.tapered_limb((x, 0, 0.86), (x, 0, 0.45), 0.105, 0.083, mat="roof_slate")
        b.tag = "Shin" + side
        b.tapered_limb((x, 0, 0.49), (x, 0, 0.13), 0.087, 0.070, mat="leather_brown")
        b.cylinder(0.093, 0.097, 0.07, 8, (x, 0, 0.44), mat="oak_warm")
        b.tag = "Foot" + side
        b.box((0.167, 0.27, 0.14), (x, -0.045, 0.071), mat="leather_brown", bevel=0.028)
    b.tag = "Pelvis"
    b.cylinder(0.265, 0.215, 0.28, 9, (0, 0, 0.86), mat="cloth_ochre")
    b.cylinder(0.22, 0.225, 0.058, 9, (0, 0, 0.98), mat="oak_dark")
    b.box((0.082, 0.036, 0.058), (0.04, -0.206, 0.975), mat="bronze_aged", bevel=0.009)
    # A coil of hemp rope tied at the boatman's belt.
    for loop in range(3):
        for i in range(12):

            def knot(n):
                a = math.tau * n / 12
                return (
                    -0.19 + 0.088 * math.cos(a),
                    -0.175 - loop * 0.018,
                    0.89 + 0.115 * math.sin(a),
                )

            b.tapered_limb(knot(i), knot(i + 1), 0.013, 0.013, 5, "rope_hemp")
    b.tag = "Chest"
    b.box((0.445, 0.30, 0.40), (0, 0.012, 1.19), mat="cloth_ochre", bevel=0.064, taper_top=1.08)
    b.box((0.21, 0.035, 0.31), (0.01, -0.152, 1.18), mat="cloth_canvas", bevel=0.018)
    b.tapered_limb((-0.17, -0.15, 1.36), (0.145, -0.161, 1.03), 0.03, 0.029, 5, "leather_brown")
    b.cylinder(0.162, 0.119, 0.085, 8, (0, 0, 1.40), mat="roof_slate")
    for sign, side in [(-1, ".L"), (1, ".R")]:
        b.tag = "UpperArm" + side
        b.tapered_limb(
            (sign * 0.24, 0, 1.36), (sign * 0.30, -0.008, 1.08), 0.093, 0.075, mat="cloth_ochre"
        )
        b.tag = "Forearm" + side
        b.tapered_limb(
            (sign * 0.30, -0.008, 1.10), (sign * 0.31, -0.057, 0.88), 0.072, 0.054, mat="skin_warm"
        )
        b.cylinder(0.078, 0.084, 0.067, 8, (sign * 0.30, -0.01, 1.09), mat="cloth_canvas")
        b.tag = "Hand" + side
        b.rock_blob(
            0.061,
            (0.85, 1.06, 1.15),
            (sign * 0.31, -0.055, 0.86),
            mat="skin_warm",
            subdiv=1,
            jitter=0.015,
        )
    b.tag = "Chest"
    for sign in (-1, 1):
        b.tapered_limb(
            (sign * 0.105, -0.15, 1.38),
            (sign * 0.056, -0.179, 1.235),
            0.028,
            0.008,
            5,
            "slate_wool",
        )
    for z in (1.11, 1.20):
        b.box((0.057, 0.023, 0.018), (0.09, -0.164, z), mat="lantern_brass", bevel=0.004)
    b.tag = "Pelvis"
    b.box((0.117, 0.071, 0.133), (0.18, -0.122, 0.91), mat="leather_brown", bevel=0.018)
    b.tag = "Head"
    b.rock_blob(
        0.172, (0.91, 0.90, 1.14), (0, -0.008, 1.575), mat="skin_warm", subdiv=2, jitter=0.017
    )
    b.rock_blob(
        0.142, (1, 0.67, 0.69), (0, -0.088, 1.50), mat="grey_whiskers", subdiv=1, jitter=0.025
    )
    b.rock_blob(0.047, (0.83, 1, 0.94), (0, -0.151, 1.574), mat="skin_warm", subdiv=1, jitter=0.01)
    for x in [-0.061, 0.061]:
        b.box((0.044, 0.023, 0.020), (x, -0.143, 1.61), mat="oak_dark", bevel=0.005)
        b.box((0.057, 0.025, 0.017), (x, -0.141, 1.636), mat="grey_whiskers", bevel=0.004)
    b.cylinder(0.195, 0.173, 0.072, 10, (0, -0.004, 1.70), mat="roof_slate")
    b.rock_blob(
        0.165, (1.05, 0.98, 0.55), (0.02, 0.014, 1.735), mat="roof_slate", subdiv=2, jitter=0.018
    )
    b.box((0.235, 0.142, 0.027), (0, -0.143, 1.69), rot=(0.10, 0, 0), mat="oak_dark", bevel=0.014)
    return b.build_object()


def armature(model, role):
    guard = role == "sentinel"
    ferrier = role == "ferryman"
    leg = 0.17 if guard else 0.145 if ferrier else 0.16
    hip = 1.0 if guard else 0.83
    shoulder = 0.415 if guard else 0.24 if ferrier else 0.29
    high = 1.66 if guard else 1.36 if ferrier else 1.41
    elbow = (
        (0.445, -0.028, 1.25) if guard else (0.30, -0.008, 1.09) if ferrier else (0.48, -0.02, 1.08)
    )
    hand = (
        (0.49, -0.205, 0.97) if guard else (0.31, -0.055, 0.86) if ferrier else (0.65, -0.05, 0.77)
    )
    neck = 1.78 if guard else 1.43 if ferrier else 1.53
    bones = [
        ("Pelvis", None, (0, 0, hip), (0, 0, hip + 0.13)),
        ("Chest", "Pelvis", (0, 0, hip + 0.13), (0, 0, neck)),
        ("Head", "Chest", (0, 0, neck), (0, 0, neck + 0.24)),
    ]
    for sign, side in [(-1, ".L"), (1, ".R")]:
        knee = (sign * leg, -0.007, 0.57 if guard else 0.47)
        ankle = (sign * leg, 0, 0.13)
        e = (elbow[0] * sign, *elbow[1:])
        h = (hand[0] * sign, *hand[1:])
        bones.extend(
            [
                ("Thigh" + side, "Pelvis", (sign * leg, 0, hip), knee),
                ("Shin" + side, "Thigh" + side, knee, ankle),
                ("Foot" + side, "Shin" + side, ankle, (sign * leg, -0.14, 0.06)),
                ("UpperArm" + side, "Chest", (sign * shoulder, 0, high), e),
                ("Forearm" + side, "UpperArm" + side, e, h),
                ("Hand" + side, "Forearm" + side, h, (h[0], h[1] - 0.015, h[2] - 0.07)),
            ]
        )
    rig = bpy.data.objects.new(role.title() + "Rig", bpy.data.armatures.new(role.title() + "Bones"))
    bpy.context.collection.objects.link(rig)
    bpy.context.view_layer.objects.active = rig
    rig.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT")
    for name, parent, head, tail in bones:
        bone = rig.data.edit_bones.new(name)
        bone.head = head
        bone.tail = tail
        if parent:
            bone.parent = rig.data.edit_bones[parent]
    bpy.ops.object.mode_set(mode="OBJECT")
    model.parent = rig
    skin = model.modifiers.new("Body and equipment", "ARMATURE")
    skin.object = rig
    return rig


def pose(role, clip, u):
    a = math.tau * u
    k = math.sin(a)
    body = 0
    motion = {}
    hinge = 0.30 if role == "traveler" else 0.04
    for sign, side in [(-1, ".L"), (1, ".R")]:
        motion["UpperArm" + side] = (-0.09, sign * hinge, 0)
        motion["Forearm" + side] = (-0.18, 0, 0)
        if clip in ["Walk", "Run"]:
            stride = k * sign
            run = clip == "Run"
            amp = 0.66 if run else 0.48
            motion["Thigh" + side] = (-stride * amp, 0, 0)
            motion["Shin" + side] = (max(0, -stride) * (0.91 if run else 0.59), 0, 0)
            motion["Foot" + side] = (stride * 0.14, 0, 0)
            motion["UpperArm" + side] = (stride * (0.56 if run else 0.35), sign * hinge, 0)
            motion["Forearm" + side] = (-0.48 if run else -0.27, 0, 0)
    if clip in ["Walk", "Run"]:
        motion["Chest"] = (0.10 if clip == "Run" else 0.035, 0, -0.065 * k)
        body = abs(k) * 0.035
    elif clip == "Idle":
        motion["Chest"] = (0.022 * k, 0, 0.010 * k)
        motion["Head"] = (0, 0.015 * k, -0.04 * k)
        body = 0.005 * k
    elif clip in ["Cut", "Brace", "Work", "Point"]:
        swing = math.sin(math.pi * u) ** 2
        if clip == "Cut":
            wind = math.sin(math.pi * min(1, u / 0.38)) if u < 0.38 else 0
            motion["Chest"] = (0.10 * swing, 0, 0.48 * wind - 0.50 * swing)
            motion["UpperArm.R"] = (
                -0.12 - 1.03 * swing,
                0.24 - 0.76 * wind,
                0.62 * wind - 0.95 * swing,
            )
            motion["Forearm.R"] = (-0.25 - 0.81 * wind, 0, -0.39 * swing)
        elif clip == "Brace":
            motion["UpperArm.L"] = (-0.22 - 0.49 * u, -0.09, 0)
            motion["Forearm.L"] = (-0.20 - 0.67 * u, 0, 0)
            motion["UpperArm.R"] = (-0.20 - 0.53 * u, -0.11, -0.37 * u)
            motion["Chest"] = (0.08 * u, 0, 0.22 * u)
        elif clip == "Work":
            for sign, side in [(-1, ".L"), (1, ".R")]:
                motion["UpperArm" + side] = (
                    -0.50 - 0.24 * math.cos(a + sign * 0.6),
                    sign * 0.22,
                    0,
                )
                motion["Forearm" + side] = (-0.75 - 0.22 * math.sin(a + sign * 0.6), 0, 0)
            motion["Chest"] = (0.13 + 0.06 * k, 0, 0)
        else:
            motion["UpperArm.R"] = (-0.10 - 1.12 * swing, 0.03, 0.13 * swing)
            motion["Forearm.R"] = (-0.21 - 0.23 * swing, 0, 0)
            motion["Head"] = (0, 0, -0.23 * swing)
    elif clip == "Slip":
        bend = math.sin(math.pi * u)
        motion["Chest"] = (0.30 * bend, -0.36 * bend, 0)
        body = -0.18 * bend
        for side in [".L", ".R"]:
            motion["Thigh" + side] = (-0.57 * bend, 0, 0)
            motion["Shin" + side] = (1.02 * bend, 0, 0)
    elif clip == "Fall":
        ease = u * u * (3 - 2 * u)
        motion["Pelvis"] = (0.34 * ease, 1.49 * ease, 0.12 * ease)
        body = -0.80 * ease
        motion["UpperArm.R"] = (-0.40 * ease, -0.25 * ease, 0)
    return motion, body


def clips(rig, role):
    durations = {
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
    names = {
        "traveler": ["Idle", "Walk", "Run", "Cut", "Slip", "Work"],
        "sentinel": ["Idle", "Walk", "Brace", "Cut", "Fall"],
        "ferryman": ["Idle", "Point"],
    }[role]
    animator = rig.animation_data_create()
    for clip in names:
        frames = durations[clip]
        action = bpy.data.actions.new(clip)
        animator.action = action
        for frame in sorted({round(frames * i / 12) for i in range(13)}):
            motion, body = pose(role, clip, frame / frames)
            for pb in rig.pose.bones:
                rest = pb.bone.matrix_local.to_quaternion()
                angles = Euler(motion.get(pb.name, (0, 0, 0))).to_quaternion()
                pb.rotation_mode = "QUATERNION"
                pb.rotation_quaternion = rest.inverted() @ angles @ rest
                pb.keyframe_insert("rotation_quaternion", frame=frame, group=pb.name)
                if pb.name == "Pelvis":
                    pb.location = rest.inverted() @ Vector((0, 0, body))
                    pb.keyframe_insert("location", frame=frame, group=pb.name)
        animator.action = None
        track = animator.nla_tracks.new()
        track.name = clip
        track.strips.new(clip, 0, action)
        track.mute = True
    for t in animator.nla_tracks:
        t.mute = False
    bpy.context.scene.frame_set(0)


def build(role, make):
    clear_scene()
    bpy.context.scene.render.fps = FPS
    obj = make()
    rig = armature(obj, role)
    clips(rig, role)
    bpy.ops.object.select_all(action="DESELECT")
    rig.select_set(True)
    obj.select_set(True)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.export_scene.gltf(
        filepath=str(OUT / (role + ".glb")),
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_vertex_color="ACTIVE",
        export_animation_mode="NLA_TRACKS",
        export_animations=True,
        export_optimize_animation_size=True,
        export_skins=True,
        export_anim_slide_to_zero=True,
        export_frame_range=False,
    )
    print("Wrote", role)


if __name__ == "__main__":
    OUT.mkdir(exist_ok=True, parents=True)
    build("traveler", lambda: build_wanderer_hero(ActorBuilder))
    build("ferryman", ferryman)
    build("sentinel", lambda: build_barrow_sentinel(ActorBuilder))
