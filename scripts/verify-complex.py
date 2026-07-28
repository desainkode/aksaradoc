"""Check Chrome's printed text and each engine's own screenshot baseline."""
from pathlib import Path
import re
from pypdf import PdfReader
from PIL import Image, ImageChops

root = Path("releases/fidelity")
for case, prefix, count in [("spans", "row", 84), ("mixed", "word", 620)]:
    pages = [p.extract_text() for p in PdfReader(root / "chrome" / (case + ".pdf")).pages]
    assert all("Heading" in page for page in pages)
    text = "".join(pages)
    assert text.count("Region") == 1
    assert re.findall(prefix + r"\d{3}", text) == [f"{prefix}{i:03d}" for i in range(count)]
    if case == "mixed":
        assert text.count("ListItem") == text.count("NestedValue") == 1
    else:
        assert text.count("Totals") == 1
    print(case, len(pages), "pages", count, "markers")
for engine in ("firefox", "webkit"):
    folder = root / engine
    baseline = Image.open(folder / "original.png").convert("RGB")
    for variant in ("round", "native"):
        actual = Image.open(folder / (variant + ".png")).convert("RGB")
        assert actual.size == baseline.size
        diff = ImageChops.difference(actual, baseline)
        pixels = diff.get_flattened_data() if hasattr(diff,"get_flattened_data") else diff.getdata()
        ratio = sum(1 for pixel in pixels if max(pixel)>12)/(actual.width*actual.height)
        print(engine, variant, f"{100*ratio:.5f}%")
        assert ratio <= 0.001
