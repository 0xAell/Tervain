"""Compare a locally generated Bell Keeper GLB to its source face track."""
import json
from pathlib import Path
from struct import unpack_from
import sys
from face_keys import read_keys


def require(ok, message):
    if not ok:
        raise ValueError(message)


def check(keys, output):
    poses = read_keys(keys)
    with Path(output).open("rb") as file:
        raw = file.read(8 * 1024 * 1024 + 1)
    require(len(raw) <= 8 * 1024 * 1024, "Expected a small Bell Keeper GLB")
    magic, version, total, size, kind = unpack_from("<4sIII4s", raw)
    require((magic, version, total, kind) == (b"glTF", 2, len(raw), b"JSON"), "Invalid header")
    scene = json.loads(raw[20:20+size])
    length, kind = unpack_from("<I4s", raw, 20+size)
    offset = 28 + size
    require(kind == b"BIN\x00" and length == len(raw)-offset, "Missing embedded weights")

    def scalars(index, expected):
        field = scene["accessors"][index]
        view = scene["bufferViews"][field["bufferView"]]
        require(field["type"] == "SCALAR" and field["componentType"] == 5126, "Expected float samples")
        require(view["buffer"] == 0 and view.get("byteStride", 4) == 4, "Expected tightly packed samples")
        require(field["count"] == expected, "Unexpected frame count")
        start = view.get("byteOffset", 0) + field.get("byteOffset", 0)
        require(0 <= start <= length-expected*4, "Samples outside embedded buffer")
        return unpack_from(f"<{expected}f", raw, offset+start)

    clip, = scene["animations"]
    channel, = clip["channels"]
    target = channel["target"]
    mesh = scene["meshes"][scene["nodes"][target["node"]]["mesh"]]
    names = mesh["extras"]["targetNames"]
    require(len(names) == 6 and set(names) == set(poses[0]), "Unexpected shape keys")
    sample = clip["samplers"][channel["sampler"]]
    require(target["path"] == "weights" and sample["interpolation"] == "LINEAR", "Wrong channel")
    times = scalars(sample["input"], len(poses))
    weights = scalars(sample["output"], len(poses)*6)
    error = 0
    for i, (time, pose) in enumerate(zip(times, poses)):
        require(abs(time - i/24) < 2e-6, f"Sample {i} starts at {time} instead of {i/24}")
        for j, name in enumerate(names):
            delta = abs(weights[i*6+j] - pose[name])
            require(delta < 2e-6, f"Frame {i+1} drifted on {name}")
            error = max(error, delta)
    print(f"{len(poses)} frames, {len(weights)} weights, max error {error:.3g}")


if __name__ == "__main__":
    if len(sys.argv) != 3:
        raise SystemExit("Usage: check-bake.py track.json keeper.glb")
    check(*sys.argv[1:])
