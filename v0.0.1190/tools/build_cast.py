"""Reproducible Blender 5.3 generator for Tervain 0.3 rigged & animated Characters, NPCs & Enemies.

Usage (from repository root):
  blender --background --python v0.3/tools/build_cast.py -- --all
  blender --background --python v0.3/tools/build_cast.py -- --only tervain_npc_mara_venn
  blender --background --python v0.3/tools/build_cast.py -- --all --no-previews

Outputs:
  v0.3/assets/models/glb/cast/<category>/<name>.glb   Rigged + NLA-animated glTF 2.0 (Tervain 0.3 / Three.js)
  v0.3/assets/models/fbx/cast/<category>/<name>.fbx   Rigged + animated Unity 2022.3 BitCraft fork FBX
  v0.3/assets/models/cast-manifest.json               Hashes, tri/vert/bone counts, clips, bounds
  v0.3/assets/models/_raw_cast_previews/<name>.png    Temporary EEVEE studio renders (compiled into WebP sheets)
"""

import hashlib
import json
import os
import sys

import bpy

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
REPO_ROOT = os.path.abspath(os.path.join(SCRIPT_DIR, "..", ".."))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

from kit import clear_scene, mesh_stats
from cast_kit import (
    FPS,
    bake_nla_clips,
    build_humanoid_armature,
    build_quadruped_armature,
    export_rigged_actor,
    render_actor_preview,
)
from cast_heroes import HERO_BUILDERS
from cast_npcs import NPC_BUILDERS
from cast_enemies import ENEMY_BUILDERS

ALL_CAST = HERO_BUILDERS + NPC_BUILDERS + ENEMY_BUILDERS
OUT_ROOT = os.path.join(REPO_ROOT, "v0.3", "assets", "models")


def sha256_file(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def parse_args():
    argv = sys.argv
    extra = argv[argv.index("--") + 1:] if "--" in argv else []
    only = set()
    render = True
    i = 0
    while i < len(extra):
        arg = extra[i]
        if arg == "--only" and i + 1 < len(extra):
            only.update(extra[i + 1].split(","))
            i += 2
        elif arg == "--no-previews":
            render = False
            i += 1
        else:
            i += 1
    return only, render


def main():
    only, do_render = parse_args()
    preview_tmp = os.path.join(OUT_ROOT, "_raw_cast_previews")
    records = []

    for category, name, role_label, description, builder_fn in ALL_CAST:
        if only and name not in only:
            continue
        clear_scene()
        bpy.context.scene.render.fps = FPS

        builder, rig_spec, style = builder_fn()
        obj, dz = builder.build_skinned_object(ground_offset=0.0)
        rig_kind = "quadruped" if style == "quadruped" else "humanoid"
        if rig_kind == "quadruped":
            rig = build_quadruped_armature(obj, rig_spec, dz=dz)
        else:
            rig = build_humanoid_armature(obj, rig_spec, dz=dz)

        clip_names = bake_nla_clips(rig, category, rig_kind=rig_kind, combat_style=style)
        stats = mesh_stats(obj)
        bone_count = len(rig.data.bones)

        glb_rel = f"glb/cast/{category}/{name}.glb"
        fbx_rel = f"fbx/cast/{category}/{name}.fbx"
        glb_abs = os.path.join(OUT_ROOT, glb_rel)
        fbx_abs = os.path.join(OUT_ROOT, fbx_rel)

        export_rigged_actor(rig, obj, glb_abs, fbx_abs)

        if do_render:
            # Preview cleanly in the Idle pose only (avoid stacking all NLA strips visually at frame 0)
            for t in rig.animation_data.nla_tracks:
                t.mute = (t.name != "Idle")
            bpy.context.scene.frame_set(0)
            bpy.context.view_layer.update()
            yaw = 50.0 if rig_kind == "quadruped" else (28.0 if name in ("tervain_hero_forager", "tervain_enemy_spore_brute") else 24.0)
            pitch = 14.0 if rig_kind == "quadruped" else (9.0 if name == "tervain_enemy_spore_brute" else 12.0)
            theme = "enemy" if category == "enemies" else "studio"
            render_actor_preview(
                obj,
                os.path.join(preview_tmp, f"{name}.png"),
                res=(640, 480),
                yaw_deg=yaw,
                pitch_deg=pitch,
                theme=theme,
            )

        rec = {
            "id": name,
            "category": category,
            "role": role_label,
            "rig_type": rig_kind,
            "bones": bone_count,
            "clips": clip_names,
            "description": description,
            "triangles": stats["triangles"],
            "vertices": stats["vertices"],
            "materials": stats["materials"],
            "bounds_m": stats["bounds_m"],
            "glb": {
                "path": glb_rel,
                "bytes": os.path.getsize(glb_abs),
                "sha256": sha256_file(glb_abs),
            },
            "fbx": {
                "path": fbx_rel,
                "bytes": os.path.getsize(fbx_abs),
                "sha256": sha256_file(fbx_abs),
            },
        }
        records.append(rec)
        print(
            f"[OK] {category:7s}/{name:30s} bones={bone_count:2d} clips={len(clip_names)} "
            f"tris={rec['triangles']:5d} glb={rec['glb']['bytes']//1024:3d}KB fbx={rec['fbx']['bytes']//1024:3d}KB "
            f"h={stats['bounds_m']['height_z']:.2f}m",
            flush=True,
        )

    manifest_path = os.path.join(OUT_ROOT, "cast-manifest.json")
    if only and os.path.exists(manifest_path):
        with open(manifest_path, "r", encoding="utf-8") as f:
            manifest = json.load(f)
        by_id = {r["id"]: r for r in records}
        manifest["actors"] = [by_id.get(a["id"], a) for a in manifest["actors"]]
        manifest["count"] = len(manifest["actors"])
        with open(manifest_path, "w", encoding="utf-8") as f:
            json.dump(manifest, f, indent=2)
            f.write("\n")
        print(f"Updated {manifest_path} ({len(records)} actors refreshed)", flush=True)
    elif not only:
        manifest = {
            "schema": "tervain-v0.3-cast-models-v1",
            "generator": "v0.3/tools/build_cast.py",
            "license": "LicenseRef-Tervain-Original",
            "provenance": "100% original rigged & animated procedural Blender geometry authored for Tervain 0.3; zero external or BitCraft proprietary assets copied.",
            "rig_conventions": {
                "humanoid_bones": 15,
                "quadruped_bones": 15,
                "fps": FPS,
                "forward_axis": "+Z in glTF/Unity (-Y in Blender)",
                "compatible_with": [
                    "Tervain 0.3 runtime (v0.3/tools/prepare.mjs + v0.3/models.json)",
                    "Unity 2022.3 URP BitCraft fork (BitCraft/VertexColorStylized + URP Lit)",
                ],
            },
            "count": len(records),
            "actors": records,
        }
        with open(manifest_path, "w", encoding="utf-8") as f:
            json.dump(manifest, f, indent=2)
            f.write("\n")
        print(f"Wrote {manifest_path} ({len(records)} actors)", flush=True)


if __name__ == "__main__":
    main()
