"""Generate synthetic smoke-test fixtures (Pillow + reportlab)."""
import os
from pathlib import Path
from reportlab.pdfgen import canvas
from PIL import Image
folder=Path(os.environ.get("TEST_DIR","/tmp/pdf-baukasten-test"))
folder.mkdir(parents=True,exist_ok=True)
pdf=canvas.Canvas(str(folder/"input.pdf"))
for label in ("ALPHA","BETA","GAMMA"):
    pdf.drawString(100,700,label)
    pdf.showPage()
pdf.save()
Image.new("RGB",(800,400),"#336699").save(folder/"image.png")
