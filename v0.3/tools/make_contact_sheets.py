"""Compose clean labeled WebP contact sheets from Blender EEVEE raw previews."""

import json
import os
from PIL import Image, ImageDraw, ImageFont

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
MODELS_DIR = os.path.abspath(os.path.join(SCRIPT_DIR, "..", "assets", "models"))
RAW_DIR = os.path.join(MODELS_DIR, "_raw_previews")
OUT_DIR = os.path.join(MODELS_DIR, "previews")

FONT_SERIF = "/System/Library/Fonts/Supplemental/Georgia Bold.ttf"
FONT_SANS = "/System/Library/Fonts/Avenir Next.ttc"


def load_font(path, size, index=0):
    try:
        return ImageFont.truetype(path, size, index=index)
    except Exception:
        return ImageFont.load_default()


def build_sheet(title, subtitle, items, cols, out_path, theme="day"):
    cell_w, cell_h = 480, 360
    caption_h = 62
    gap = 18
    pad_x, pad_top, pad_bot = 32, 92, 28
    rows = (len(items) + cols - 1) // cols

    w = pad_x * 2 + cols * cell_w + (cols - 1) * gap
    h = pad_top + pad_bot + rows * (cell_h + caption_h) + (rows - 1) * gap

    if theme == "grotto":
        bg_col = (9, 14, 24)
        card_bg = (14, 22, 36)
        border_col = (54, 88, 114)
        title_col = (224, 246, 255)
        sub_col = (158, 192, 214)
        name_col = (132, 232, 248)
        meta_col = (176, 192, 210)
    else:
        bg_col = (16, 22, 22)
        card_bg = (22, 30, 30)
        border_col = (66, 80, 76)
        title_col = (246, 240, 226)
        sub_col = (190, 196, 186)
        name_col = (232, 200, 126)
        meta_col = (182, 188, 180)

    canvas = Image.new("RGB", (w, h), bg_col)
    draw = ImageDraw.Draw(canvas)

    f_title = load_font(FONT_SERIF, 32)
    f_sub = load_font(FONT_SANS, 18, index=5)
    f_name = load_font(FONT_SANS, 18, index=2)
    f_meta = load_font(FONT_SANS, 14, index=7)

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

        label = rec["id"].replace("tervain_", "").replace("_", " ").title()
        b = rec["bounds_m"]
        meta = f"{rec['footprint']}  ·  {rec['triangles']:,} tris  ·  {b['width_x']:.1f}×{b['depth_y']:.1f}×{b['height_z']:.1f} m"
        draw.text((x0 + 12, y0 + cell_h + 10), label, font=f_name, fill=name_col)
        draw.text((x0 + 12, y0 + cell_h + 35), meta, font=f_meta, fill=meta_col)

    os.makedirs(OUT_DIR, exist_ok=True)
    canvas.save(out_path, "WEBP", quality=88, method=6)
    print(f"Wrote {out_path} ({w}x{h}, {os.path.getsize(out_path)//1024} KB)")


def build_hero_card(title, subtitle, rec, out_path):
    raw_p = os.path.join(RAW_DIR, f"{rec['id']}.png")
    img = Image.open(raw_p).convert("RGB")
    img_w, img_h = img.size
    pad_x, pad_top, pad_bot = 32, 92, 64
    w = img_w + pad_x * 2
    h = img_h + pad_top + pad_bot

    canvas = Image.new("RGB", (w, h), (9, 14, 24))
    draw = ImageDraw.Draw(canvas)
    f_title = load_font(FONT_SERIF, 34)
    f_sub = load_font(FONT_SANS, 19, index=5)
    f_meta = load_font(FONT_SANS, 16, index=7)

    draw.text((pad_x, 18), title, font=f_title, fill=(224, 246, 255))
    draw.text((pad_x, 58), subtitle, font=f_sub, fill=(158, 192, 214))
    canvas.paste(img, (pad_x, pad_top))
    draw.rectangle((pad_x, pad_top, pad_x + img_w - 1, pad_top + img_h - 1), outline=(54, 88, 114), width=2)

    b = rec["bounds_m"]
    footer = (
        f"Asset: {rec['id']}  ·  {rec['footprint']}  ·  {rec['triangles']:,} tris  ·  "
        f"{b['width_x']:.1f}×{b['depth_y']:.1f}×{b['height_z']:.1f} m  ·  Exports: .glb + .fbx"
    )
    draw.text((pad_x, pad_top + img_h + 20), footer, font=f_meta, fill=(132, 232, 248))

    os.makedirs(OUT_DIR, exist_ok=True)
    canvas.save(out_path, "WEBP", quality=90, method=6)
    print(f"Wrote {out_path} ({w}x{h}, {os.path.getsize(out_path)//1024} KB)")


def main():
    manifest = json.load(open(os.path.join(MODELS_DIR, "manifest.json"), encoding="utf-8"))
    models = manifest["models"]
    by_cat = {}
    for m in models:
        by_cat.setdefault(m["category"], []).append(m)

    build_sheet(
        "Tervain 0.3 — Buildings & Landmarks (BitCraft Hex Scale)",
        "6 original single-player RPG buildings · SmallHexTile R=3.33m · Baked vertex colors + PBR · .glb & .fbx",
        by_cat["buildings"],
        cols=3,
        out_path=os.path.join(OUT_DIR, "01-buildings.webp"),
    )
    build_sheet(
        "Tervain 0.3 — Craft Stations, Quest Props & Ruins",
        "5 interactive camp/craft/quest stations + 5 exploration props & ruins · .glb & .fbx",
        by_cat["stations"] + by_cat["props"],
        cols=5,
        out_path=os.path.join(OUT_DIR, "02-stations-and-props.webp"),
    )
    build_sheet(
        "Tervain 0.3 — Stylized Flora, Hex Calibration & Characters",
        "5 stylized BitCraft-style flora & terrain features + 3 single-player RPG hero & foe figures · .glb & .fbx",
        by_cat["nature"] + by_cat["characters"],
        cols=4,
        out_path=os.path.join(OUT_DIR, "03-nature-and-characters.webp"),
    )
    grotto_items = [m for m in by_cat.get("grotto", []) if m["id"] != "tervain_grotto_diorama"]
    if grotto_items:
        build_sheet(
            "Tervain 0.3 — Bioluminescent Under-Spring Grotto Pack (BitCraft Stylized)",
            "12 nocturnal single-player cavern models · Glowing radial gills, lantern skiff, spring spirits & wellspring axolotl · .glb & .fbx",
            grotto_items,
            cols=4,
            out_path=os.path.join(OUT_DIR, "04-bioluminescent-grotto.webp"),
            theme="grotto",
        )
    diorama = [m for m in by_cat.get("grotto", []) if m["id"] == "tervain_grotto_diorama"]
    if diorama:
        build_hero_card(
            "Tervain 0.3 — Bioluminescent Under-Spring Grotto Diorama (BitCraft Art Style)",
            "Assembled 1× LargeHexTile (R=10.0m) cavern showcase · Baked vertex colors + emissive bloom + mirror water reflections",
            diorama[0],
            out_path=os.path.join(OUT_DIR, "05-grotto-hero-diorama.webp"),
        )


if __name__ == "__main__":
    main()
