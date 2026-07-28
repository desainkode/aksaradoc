"""Compare the actual PDF text with the original sequence, not just DOM text."""
import re
from pathlib import Path
from pypdf import PdfReader

for channel in ("chrome", "msedge"):
    for mode in ("standard", "quirks"):
        pdf = Path("releases/fidelity") / channel / f"tall-{mode}.pdf"
        pages = [p.extract_text() for p in PdfReader(pdf).pages]
        assert len(pages) > 1 and all("Heading" in t for t in pages), pdf
        text = "".join(pages)
        found = re.findall(r"w\d{4}", text)
        assert found == [f"w{i:04d}" for i in range(900)], (pdf, len(found))
        for key in ("Short", "{{name}}", "Tail", "Done"):
            assert text.count(key) == 1, (pdf, key)
        print(pdf, len(pages), "pages", len(found), "markers")
