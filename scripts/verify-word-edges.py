"""Measure alpha changes in Word's rendered preview, excluding the original layer."""
from pathlib import Path
from io import BytesIO
from zipfile import ZipFile
from xml.etree import ElementTree as ET
from PIL import Image
import numpy as np
import sys

root = Path(__file__).resolve().parent.parent / "releases/fidelity/chrome"


def alpha(name):
    with ZipFile(root / (name + ".docx")) as doc:
        body = ET.fromstring(doc.read("word/document.xml"))
        rels = ET.fromstring(doc.read("word/_rels/document.xml.rels"))
        assert body.find(".//{*}backgroundRemoval") is not None
        rid = body.find(".//{*}blip").get("{http://schemas.openxmlformats.org/officeDocument/2006/relationships}embed")
        target = next(r.get("Target") for r in rels if r.get("Id") == rid)
        with Image.open(BytesIO(doc.read("word/" + target))) as image:
            return image.convert("RGBA").getchannel("A")



fixtures = ("brush", "curves", "fine")
if "--prepare" in sys.argv:
    # Keep identical marks but restore the native 1x layer as a control.
    for base in fixtures:
        with ZipFile(root / (base + ".docx")) as doc, ZipFile(root / (base + "-manual.docx")) as manual, ZipFile(root / (base + "-1x.docx"), "w") as control:
            for path in doc.namelist():
                source = manual if path == "word/media/image2.png" else doc
                control.writestr(path, source.read(path))
    sys.exit(0)

if len(sys.argv) > 1:
    root = Path(sys.argv[1])

for base in fixtures:
    reference = np.asarray(alpha(base), dtype=float)
    h, w = reference.shape
    errors = []
    for case in (base + "-manual", base + "-1x", base):
        for name in (case, case + "-open"):
            assert np.array_equal(alpha(name), reference), name
        updated = np.asarray(alpha(case + "-recomputed"), dtype=float)
        scale = 3 if case == base else 1
        assert updated.shape == (h * scale, w * scale), (case, updated.shape)
        coverage = updated.reshape(h, scale, w, scale).mean(axis=(1, 3))
        error = np.abs(reference - coverage).sum() / 255
        overlap = np.minimum(reference, coverage).sum() / np.maximum(reference, coverage).sum()
        errors.append(error)
        print(f"{case}: open unchanged, alpha error {error:.2f}, soft IoU {overlap:.2%}")
    assert errors[2] < min(errors[:2]), base
    print(f"Reduction vs 1x guides: {1 - errors[2]/errors[1]:.1%}")
