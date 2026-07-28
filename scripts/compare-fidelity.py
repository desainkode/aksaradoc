"""Run after test:visual. Requires Pillow, pypdf and Poppler pdftoppm."""
import subprocess
from pathlib import Path
from PIL import Image, ImageChops
from pypdf import PdfReader
import os
folder = Path(os.environ.get("FIDELITY_DIR","releases/fidelity"))
texts = []
failures = []
for name in ["original", "round", "native"]:
    path = folder / (name + ".pdf")
    pages = PdfReader(path).pages
    assert len(pages) == 1
    text = " ".join(pages[0].extract_text().split())
    assert "{{name}}" in text and "Alpha" in text
    texts.append(text)
    subprocess.run(["pdftoppm","-r","96","-png","-singlefile",str(path),str(folder/(name+"-pdf"))],check=True)
    for suffix in [".png","-pdf.png"]:
        a=Image.open(folder/("original"+suffix)).convert("RGB")
        b=Image.open(folder/(name+suffix)).convert("RGB")
        assert a.size==b.size
        diff=ImageChops.difference(a,b)
        ratio=sum(1 for px in (diff.get_flattened_data() if hasattr(diff, 'get_flattened_data') else diff.getdata()) if max(px)>12)/(a.width*a.height)
        print(name+suffix, round(100*ratio,5),"% changed")
        if ratio>0.001:
            failures.append(name+suffix)
print(texts)
assert len(set(texts))==1 and not failures, failures
