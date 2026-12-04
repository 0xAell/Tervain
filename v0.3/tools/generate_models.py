"""Reproducible Blender 5.3 generator for Tervain 0.3 BitCraft-style single-player 3D assets.

Usage (from repository root):
  blender --background --python v0.3/tools/generate_models.py -- --all
  blender --background --python v0.3/tools/generate_models.py -- --only tervain_cottage_rillford
  blender --background --python v0.3/tools/generate_models.py -- --all --no-previews

Outputs:
  v0.3/assets/models/glb/<category>/<name>.glb      Universal glTF 2.0 (Y-up, meters, vertex colors + PBR)
  v0.3/assets/models/fbx/<category>/<name>.fbx      Unity 2022.3 BitCraft fork native FBX (Y-up, meters, sRGB vcols)
  v0.3/assets/models/manifest.json                  Hashes, byte sizes, tri/vert counts, bounds, hex footprint specs
  v0.3/assets/models/previews/<name>.png            Optional EEVEE beauty renders (combined into contact sheets)
"""

import hashlib
import json
import os
import sys

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
REPO_ROOT = os.path.abspath(os.path.join(SCRIPT_DIR, "..", ".."))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

from kit import (
    ELEVATION_STEP,
    LARGE_HEX_OUTER_RADIUS,
    SMALL_HEX_INNER_RADIUS,
    SMALL_HEX_OUTER_RADIUS,
    clear_scene,
    export_model,
    mesh_stats,
    render_preview,
)
from models_buildings import BUILDING_BUILDERS
from models_stations_props import STATION_PROP_BUILDERS
from models_nature_chars import NATURE_CHAR_BUILDERS

ALL_MODELS = BUILDING_BUILDERS + STATION_PROP_BUILDERS + NATURE_CHAR_BUILDERS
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
    preview_tmp = os.path.join(OUT_ROOT, "_raw_previews")
    records = []

    for category, name, footprint, description, builder_fn in ALL_MODELS:
        if only and name not in only:
            continue
        clear_scene()
        obj = builder_fn()
        stats = mesh_stats(obj)

        glb_rel = f"glb/{category}/{name}.glb"
        fbx_rel = f"fbx/{category}/{name}.fbx"
        glb_abs = os.path.join(OUT_ROOT, glb_rel)
        fbx_abs = os.path.join(OUT_ROOT, fbx_rel)

        export_model(obj, glb_abs, fbx_abs)

        if do_render:
            yaw = 32.0 if category == "characters" else 38.0
            pitch = 16.0 if category == "characters" else 24.0
            render_preview(obj, os.path.join(preview_tmp, f"{name}.png"), res=(640, 480), yaw_deg=yaw, pitch_deg=pitch)

        rec = {
            "id": name,
            "category": category,
            "footprint": footprint,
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
            f"[OK] {category}/{name:30s} tris={rec['triangles']:5d} "
            f"glb={rec['glb']['bytes']//1024:3d}KB fbx={rec['fbx']['bytes']//1024:3d}KB "
            f"size=({stats['bounds_m']['width_x']}x{stats['bounds_m']['depth_y']}x{stats['bounds_m']['height_z']}m)",
            flush=True,
        )

    if not only:
        manifest = {
            "schema": "tervain-v0.3-bitcraft-models-v1",
            "generator": "v0.3/tools/generate_models.py",
            "license": "LicenseRef-Tervain-Original",
            "provenance": "100% original procedural Blender geometry authored for Tervain 0.3; zero BitCraft proprietary assets copied.",
            "bitcraft_metrics": {
                "source": "clockworklabs/BitCraftPublic BitCraftServer/packages/game/src/game/coordinates/consts.rs",
                "large_hex_outer_radius_m": LARGE_HEX_OUTER_RADIUS,
                "small_hex_outer_radius_m": round(SMALL_HEX_OUTER_RADIUS, 6),
                "small_hex_inner_radius_m": round(SMALL_HEX_INNER_RADIUS, 6),
                "elevation_step_m": ELEVATION_STEP,
                "unity_shader_compatibility": [
                    "BitCraft/VertexColorStylized (baked sRGB vertex colors in Color channel)",
                    "Universal Render Pipeline/Lit (Principled PBR materials + UV0)",
                ],
            },
            "count": len(records),
            "models": records,
        }
        manifest_path = os.path.join(OUT_ROOT, "manifest.json")
        with open(manifest_path, "w", encoding="utf-8") as f:
            json.dump(manifest, f, indent=2)
            f.write("\n")
        print(f"Wrote {manifest_path} ({len(records)} models)", flush=True)


if __name__ == "__main__":
    main()
