"""Read bounded, data-only time samples for the demonstration rig."""
import json
from pathlib import Path


def read_keys(filename):
    path = Path(filename)
    if not path.is_file() or path.stat().st_size > 65536:
        raise ValueError("Choose a face track of up to 64 KiB")
    with path.open("rb") as stream:
        raw = stream.read(65537)
    if len(raw) > 65536:
        raise ValueError("Face track too long")
    document = json.loads(raw.decode("utf-8"))
    if not isinstance(document, dict) or set(document) != {"format", "fps", "frames"}:
        raise ValueError("Choose a face track")
    if document["format"] != "tervain.face/1" or document["fps"] != 24:
        raise ValueError("Expected 24 fps expression data")
    frames = document["frames"]
    if not isinstance(frames, list) or not 25 <= len(frames) <= 433:
        raise ValueError("Expected one to eighteen seconds")
    result = []
    for i, row in enumerate(frames, 1):
        if not isinstance(row, list) or len(row) != 3 or any(type(v) is not int for v in row):
            raise ValueError(f"Invalid channels on frame {i}")
        if any(v < low or v > 10000 for v, low in zip(row, [-10000, 0, 0])):
            raise ValueError(f"Out of range on frame {i}")
        brow, eyes, jaw = (n / 10000 for n in row)
        result.append({
            "browInnerUp": max(0, brow),
            "browDown_L": max(0, -brow),
            "browDown_R": max(0, -brow),
            "eyeBlink_L": 1 - eyes,
            "eyeBlink_R": 1 - eyes,
            "jawOpen": jaw,
        })
    return result
