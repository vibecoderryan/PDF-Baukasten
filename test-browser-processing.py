from playwright.sync_api import sync_playwright,expect
from pathlib import Path
import fitz, os, subprocess, time
# Requires Python playwright, PyMuPDF, python-docx, openpyxl, reportlab, Pillow and numpy.
# Set TEST_CHROME to a Chromium executable or use Playwright's installed browser.
import tempfile
root=Path(__file__).parent.resolve()
test=Path(os.environ.get('TEST_DIR') or tempfile.mkdtemp(prefix='pdf-baukasten-processing-'));test.mkdir(parents=True,exist_ok=True);src=root
from docx import Document
from openpyxl import Workbook
from reportlab.pdfgen import canvas
from PIL import Image
import numpy as np
pdf=canvas.Canvas(str(test/'input.pdf'))
for label in ('ALPHA','BETA','GAMMA'):pdf.drawString(100,700,label);pdf.showPage()
pdf.save()
d=Document();d.add_heading('Testbericht',1);d.add_paragraph('Grüße aus Deutschland.');t=d.add_table(rows=1,cols=2);t.rows[0].cells[0].text='Artikel';t.rows[0].cells[1].text='Menge';d.save(test/'input.docx')
w=Workbook();sh=w.active;sh.title='Übersicht';sh.append(['Artikel','Menge']);sh.append(['Buch',3]);sh.append(['Summe','=SUM(B2:B2)']);w.create_sheet('Zweite').append(['Fertig']);w.save(test/'input.xlsx')
arr=np.random.default_rng(42).integers(0,255,(1800,1200,3),dtype=np.uint8);Image.fromarray(arr).save(test/'scan.png')
c=canvas.Canvas(str(test/'scan.pdf'));c.drawImage(str(test/'scan.png'),0,0,width=595,height=841);c.showPage();c.save()
from threading import Thread
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
import tomllib
policy=tomllib.loads((src/'netlify.toml').read_text())['headers'][0]['values']
class Handler(SimpleHTTPRequestHandler):
 def end_headers(self):
  for key,val in policy.items():self.send_header(key,val)
  super().end_headers()
 def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',18876),partial(Handler,directory=str(src)));Thread(target=server.serve_forever,daemon=True).start()
time.sleep(.6)
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(executable_path=os.environ.get('TEST_CHROME') or None,args=['--no-sandbox','--disable-dev-shm-usage'])
  for viewport in [{'width':430,'height':932},{'width':1280,'height':900}]:
   page=browser.new_page(viewport=viewport,accept_downloads=True)
   errors=[];external=[];page.on('pageerror',lambda e: errors.append(str(e)));page.on('request',lambda r:external.append(r.url) if not r.url.startswith(('http://127.0.0.1:18876','blob:','data:')) else None)
   page.on('dialog',lambda d:d.accept())
   page.goto('http://127.0.0.1:18876');page.locator('[data-tool=search]').click()
   page.locator('#files').set_input_files(test/'input.pdf')
   expect(page.locator("#pages .page")).to_have_count(3,timeout=30000)
   page.locator('#search-query').fill('BETA');page.locator('#search-run').click()
   page.get_by_text('1 Seite(n) mit Treffern',exact=False).wait_for(timeout=30000)
   page.locator('#search-results button').click()
   page.locator("#preview-wrap").wait_for(timeout=30000)
   assert page.locator('#selected').text_content()=='Seite 2'
   page.locator('#tool-switch').select_option('redact')
   for k,v in [('x','10'),('y','11'),('w','25'),('h','12')]:page.locator('#redact-'+k).fill(v)
   page.locator('#redact-apply').click();page.locator('#redact-count').get_by_text('1 markierte Bereiche',exact=False).wait_for()
   # Project round-trip retains redaction
   page.locator("#preview-wrap").wait_for(timeout=30000);page.locator('#save-project').click();page.locator('#entry-name').fill('Schwärzungstest');page.locator('#entry-submit').click()
   expect(page.locator("#project-label")).to_have_text("Schwärzungstest",timeout=30000)
   page.locator('.main-nav [data-view=projects]').click();page.get_by_text('Schwärzungstest',exact=True).wait_for();page.reload();page.get_by_text('Schwärzungstest',exact=True).click()
   expect(page.locator("#pages .page")).to_have_count(3,timeout=30000)
   assert '1 Schwärzung(en)' in page.locator('#pages .page').nth(1).text_content()
   page.locator('#range').fill('2')
   with page.expect_download(timeout=60000) as dl:page.locator('#export').click()
   out=test/f'redacted-{viewport["width"]}.pdf';dl.value.save_as(out)
   d=fitz.open(out);assert len(d)==1 and not d[0].get_text().strip() and len(d[0].get_images())==1
   pix=d[0].get_pixmap();assert max(pix.pixel(115,135))<10
   assert not d.embfile_count() and not d[0].get_links()
   assert b'BETA' not in out.read_bytes()
   # redaction remains after tool switch and rotation
   page.locator('#tool-switch').select_option('rotate');page.locator('#pages .page').nth(1).click();page.locator('#rotate').click()
   with page.expect_download(timeout=60000) as dl:page.locator('#export').click()
   rotated=test/f'rotated-{viewport["width"]}.pdf';dl.value.save_as(rotated)
   d=fitz.open(rotated);assert not d[0].get_text().strip() and len(d[0].get_images())==1
   page.locator('#back').click();page.locator('[data-tool=compress]').click();page.locator('#files').set_input_files(test/'input.pdf');expect(page.locator("#pages .page")).to_have_count(3,timeout=30000)
   with page.expect_download(timeout=60000) as dl:page.locator('#export').click()
   compressed=test/f'compressed-{viewport["width"]}.pdf';dl.value.save_as(compressed)
   d=fitz.open(compressed);assert len(d)==3 and 'ALPHA' in d[0].get_text()
   page.locator('#compress-mode').select_option('image')
   with page.expect_download(timeout=60000) as dl:page.locator('#export').click()
   dl.value.save_as(test/f'compressed-image-{viewport["width"]}.pdf')
   assert (test/f'compressed-image-{viewport["width"]}.pdf').stat().st_size<=compressed.stat().st_size+10 # timestamp serialization varies by a byte
   page.locator('#clear').click();page.locator('#files').set_input_files(test/'scan.pdf');expect(page.locator("#pages .page")).to_have_count(1,timeout=30000)
   page.locator('#compress-mode').select_option('image');page.locator('#compress-dpi').select_option('96')
   with page.expect_download(timeout=60000) as dl:page.locator('#export').click()
   compact=test/f'scan-compact-{viewport["width"]}.pdf';dl.value.save_as(compact)
   assert compact.stat().st_size<(test/'scan.pdf').stat().st_size/3
   assert len(fitz.open(compact))==1 and len(fitz.open(compact)[0].get_images())==1
   # office conversion uses actual UI and exact extracted text
   for mode,ext,expected in [('word','docx',['Testbericht','Grüße aus Deutschland.','Artikel']),('excel','xlsx',['Übersicht','Buch','Zweite','nicht berechnet'])]:
    page.locator('#back').click();page.locator('[data-tool='+mode+']').click();page.locator('#files').set_input_files(test/('input.'+ext))
    page.locator("#pages .page").first.wait_for(timeout=30000)
    with page.expect_download(timeout=60000) as dl:page.locator('#export').click()
    path=test/f'{mode}-{viewport["width"]}.pdf';dl.value.save_as(path)
    d=fitz.open(path);t=''.join(p.get_text() for p in d)
    assert all(x in t for x in expected),(mode,t)
   assert page.evaluate('document.documentElement.scrollWidth<=innerWidth') 
   assert not errors,errors;assert not external,external
   print('Passed browser',viewport,flush=True)
   page.close()
  browser.close()
finally:server.shutdown();server.server_close()
