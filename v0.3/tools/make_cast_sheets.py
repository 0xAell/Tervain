"""Compose labeled WebP studio contact sheets for Tervain 0.3 Characters, NPCs & Enemies."""

import json
import os
from PIL import Image, ImageDraw, ImageFont

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
MODELS_DIR = os.path.abspath(os.path.join(SCRIPT_DIR, "..", "assets", "models"))
RAW_DIR = os.path.join(MODELS_DIR, "_raw_cast_previews")
OUT_DIR = os.path.join(MODELS_DIR, "previews")

FONT_SERIF = "/System/Library/Fonts/Supplemental/Georgia Bold.ttf"
FONT_SANS = "/System/Library/Fonts/Avenir Next.ttc"


def load_font(path, size, index=0):
    try:
        return ImageFont.truetype(path, size, index=index)
    except Exception:
        return ImageFont.load_default()


def build_sheet(title, subtitle, items, cols, out_path, theme="studio"):
    cell_w, cell_h = 480, 360
    caption_h = 74
    gap = 18
    pad_x, pad_top, pad_bot = 32, 92, 28
    rows = (len(items) + cols - 1) // cols

    w = pad_x * 2 + cols * cell_w + (cols - 1) * gap
    h = pad_top + pad_bot + rows * (cell_h + caption_h) + (rows - 1) * gap

    if theme == "enemy":
        bg_col = (14, 15, 22)
        card_bg = (20, 22, 32)
        border_col = (74, 70, 88)
        title_col = (248, 236, 228)
        sub_col = (196, 186, 198)
        name_col = (246, 166, 118)
        meta_col = (182, 184, 198)
    else:
        bg_col = (16, 22, 24)
        card_bg = (22, 30, 32)
        border_col = (66, 82, 82)
        title_col = (246, 240, 226)
        sub_col = (190, 198, 192)
        name_col = (232, 204, 128)
        meta_col = (182, 190, 186)

    canvas = Image.new("RGB", (w, h), bg_col)
    draw = ImageDraw.Draw(canvas)

    f_title = load_font(FONT_SERIF, 32)
    f_sub = load_font(FONT_SANS, 18, index=5)
    f_name = load_font(FONT_SANS, 18, index=2)
    f_meta = load_font(FONT_SANS, 13, index=7)

    draw.text((pad_x, 20), title, font=f_title, fill=title_col)
    draw.text((pad_x, 58), subtitle, font=f_sub, fill=sub_col)

    for idx, rec in enumerate(items):
        r, c = divmod(idx, cols)
        x0 = pad_x + c * (cell_w + gap)
        y0 = pad_top + r * (cell_h + caption_h + gap)
        raw_p = os.path.join(RAW_DIR, f"{rec['id']}.png")
        img = Image.open(raw_p).convert("RGB").resize((cell_w, cell_h), Image.Resampling.LANCZOS)
        canvas.paste(img, (x0, y0))
        draw.rectangle((x0, y0, x0 + cell_w - 1, y0 + cell_h + caption_h - 1), outline=border_col, width=1)
        draw.rectangle((x0 + 1, y0 + cell_h, x0 + cell_w - 2, y0 + cell_h + caption_h - 2), fill=card_bg)

        short_name = (
            rec["id"]
            .replace("tervain_hero_", "")
            .replace("tervain_npc_", "")
            .replace("tervain_enemy_", "")
            .replace("_", " ")
            .title()
        )
        b = rec["bounds_m"]
        meta1 = f"{rec['role']}  ·  {rec['triangles']:,} tris  ·  H={b['height_z']:.2f} m"
        meta2 = f"{rec['bones']} bones  ·  Clips: {', '.join(rec['clips'])}"
        draw.text((x0 + 12, y0 + cell_h + 8), short_name, font=f_name, fill=name_col)
        draw.text((x0 + 12, y0 + cell_h + 32), meta1, font=f_meta, fill=meta_col)
        draw.text((x0 + 12, y0 + cell_h + 50), meta2, font=f_meta, fill=(142, 168, 174))

    os.makedirs(OUT_DIR, exist_ok=True)
    canvas.save(out_path, "WEBP", quality=88, method=6)
    print(f"Wrote {out_path} ({w}x{h}, {os.path.getsize(out_path)//1024} KB)")


def main():
    manifest = json.load(open(os.path.join(MODELS_DIR, "cast-manifest.json"), encoding="utf-8"))
    by_cat = {}
    for a in manifest["actors"]:
        by_cat.setdefault(a["category"], []).append(a)

    build_sheet(
        "Tervain 0.3 — Playable Hero Archetypes (Rigged & Animated)",
        "4 BitCraft-style player characters · 15-bone humanoid rig · 6 NLA clips (Idle, Walk, Run, Cut, Slip, Work) · .glb & .fbx",
        by_cat["heroes"],
        cols=4,
        out_path=os.path.join(OUT_DIR, "cast-01-heroes.webp"),
        theme="studio",
    )
    build_sheet(
        "Tervain 0.3 — Canon Bellwether & Faction NPCs (Rigged & Animated)",
        "7 named Tervain residents (Mara Venn, Sister Edda, Darin Kest, Ila Rusk, Joss Merrin, Oren Halvek, Sel Anrit) · 4 NLA clips · .glb & .fbx",
        by_cat["npcs"],
        cols=4,
        out_path=os.path.join(OUT_DIR, "cast-02-npcs.webp"),
        theme="studio",
    )
    build_sheet(
        "Tervain 0.3 — Hostile Enemies, Beasts & Grotto Monsters (Rigged & Animated)",
        "7 human adversaries, quadruped Thorn-Wolf, Myconid Spore-Brute, Barrow Archer & Moss Golem mini-boss · 6 combat clips · .glb & .fbx",
        by_cat["enemies"],
        cols=4,
        out_path=os.path.join(OUT_DIR, "cast-03-enemies.webp"),
        theme="enemy",
    )


if __name__ == "__main__":
    main()
