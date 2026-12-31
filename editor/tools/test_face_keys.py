"""Run with python3 editor/tools/test_face_keys.py."""
import json
from pathlib import Path
import tempfile
import unittest
from face_keys import read_keys


class Handoff(unittest.TestCase):
    def load(self, samples, **updates):
        doc = {"format": "tervain.face/1", "frames": samples, "fps": 24, **updates}
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory, "actor.json")
            path.write_text(json.dumps(doc), encoding="utf-8")
            return read_keys(path)

    def test_directions(self):
        frames = self.load([[-6000, 7500, 2000], [9000, 10000, 0]] * 25)
        self.assertEqual(frames[0], {
            "browInnerUp": 0, "browDown_L": .6, "browDown_R": .6,
            "eyeBlink_L": .25, "eyeBlink_R": .25, "jawOpen": .2
        })
        self.assertEqual(frames[1]["browInnerUp"], .9)
        self.assertEqual(frames[1]["browDown_R"], 0)

    def test_rejects_unknown_fields_and_invalid_samples(self):
        for bad in [[0, 0], [10001, 0, 1], [0, -5, 1], [0, 1, 1.2], [1, 0, True], None]:
            self.assertRaises(ValueError, self.load, [bad] * 25)
        valid = [[0, 1, 0]] * 25
        self.assertRaises(ValueError, self.load, valid[:-1])
        self.assertRaises(ValueError, self.load, valid * 20)
        self.assertRaises(ValueError, self.load, valid, command="ignored")
        self.assertRaises(ValueError, self.load, valid, fps=25)
        self.assertRaises(ValueError, self.load, valid, format="tidebound.take/1")


if __name__ == "__main__":
    unittest.main()
