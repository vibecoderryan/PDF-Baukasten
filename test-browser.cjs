/* Run with Playwright installed; supply TEST_BASE and TEST_CHROME if needed. */
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const dir=process.env.TEST_DIR||'/tmp/pdf-baukasten-test';
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.TEST_CHROME||undefined,headless:true,args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},acceptDownloads:true});
  const errors=[],external=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',req=>{if(!req.url().startsWith(process.env.TEST_BASE||'http://127.0.0.1:8765')&&!req.url().startsWith('blob:')&&!req.url().startsWith('data:'))external.push(req.url())});
  page.on('dialog',d=>d.accept());
  await page.goto(process.env.TEST_BASE||'http://127.0.0.1:8765');
  await page.locator('[data-tool=merge]').waitFor();await page.screenshot({path:path.join(dir,'home.png'),fullPage:true});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await page.locator('[data-tool=merge]').click();
  await page.locator('#files').setInputFiles(path.join(dir,'input.pdf'));
  await page.waitForFunction(()=>document.querySelectorAll('#pages .page').length===3);
  assert.equal(await page.locator('#count').textContent(),'3 Seite(n)');
  await page.locator('#pages .page').nth(1).click();
  await page.locator('#left').click();await page.locator('#rotate').click();await page.locator('#dup').click();
  assert.equal(await page.locator('#pages .page').count(),4);
  await page.locator('#rotate').click();
  await page.locator('#preview').click();
  await page.waitForFunction(()=>!document.getElementById('preview-wrap').hidden,{},{timeout:20000});
  assert.equal(await page.locator('#thumb').evaluate(c=>c.width>1&&c.height>1),true);
  await page.screenshot({path:path.join(dir,'work.png'),fullPage:true});
  await page.locator('#templates summary').click();await page.locator('#format').selectOption('A5');await page.locator('#title').fill('Meine Testseite');await page.locator('#body').fill('Grüße aus Deutschland.');await page.locator('#template').click();
  await page.locator('#range').fill('1–3,5');await page.locator('#name').fill('Test');
  const dep=page.waitForEvent('download');await page.locator('#export').click();await (await dep).saveAs(path.join(dir,'output.pdf'));
  await page.locator('#range').fill('999');await page.locator('#export').click();await page.waitForFunction(()=>document.getElementById('status').classList.contains('error'));
  await page.locator('#back').click();await page.locator('[data-tool=images]').click();
  await page.locator('#files').setInputFiles(path.join(dir,'image.png'));await page.waitForFunction(()=>document.querySelectorAll('#pages .page').length===1);
  const dep2=page.waitForEvent('download');await page.locator('#export').click();await (await dep2).saveAs(path.join(dir,'image-output.pdf'));
  await page.locator('#back').click();await page.locator('[data-tool=split]').click();
  await page.locator('#files').setInputFiles(path.join(dir,'input.pdf'));await page.waitForFunction(()=>document.querySelectorAll('#pages .page').length===3);
  await page.locator('#range').fill('2');const dep3=page.waitForEvent('download');await page.locator('#export').click();await (await dep3).saveAs(path.join(dir,'split-output.pdf'));
  await page.locator('#split-mode').selectOption('individual');
  const dep4=page.waitForEvent('download');await page.locator('#export').click();await (await dep4).saveAs(path.join(dir,'split-all.zip'));
  await page.locator('#all').click();await page.locator('#rotate-left').click();await page.locator('#undo').click();
  assert.equal(await page.locator('#pages .page.active').count(),3);
  await page.locator('#none').click();assert.equal(await page.locator('#pages .page.active').count(),0);
  await page.locator('#save-project').click();await page.locator('#entry-name').fill('Browser Testprojekt');await page.locator('#entry-submit').click();
  await page.waitForFunction(()=>document.getElementById('project-label').textContent==='Browser Testprojekt');
  await page.locator('.main-nav [data-view=projects]').click();await page.locator('#library-view').waitFor();
  await page.getByText('Browser Testprojekt',{exact:true}).waitFor();await page.reload();
  await page.getByText('Browser Testprojekt',{exact:true}).click();
  await page.waitForFunction(()=>document.querySelectorAll('#pages .page').length===3);
  assert.equal(await page.locator('#project-label').textContent(),'Browser Testprojekt');
  await page.locator('.main-nav [data-view=documents]').click();await page.locator('#new-folder').click();await page.locator('#entry-name').fill('Browser Testordner');await page.locator('#entry-submit').click();
  await page.getByText('Browser Testordner',{exact:true}).click();
  await page.locator('#library-files').setInputFiles(path.join(dir,'input.pdf'));
  await page.getByText('input.pdf',{exact:true}).waitFor();await page.reload();
  await page.getByText('Browser Testordner',{exact:true}).click();
  await page.getByText('input.pdf',{exact:true}).click();await page.locator('#entry-submit').click();
  await page.waitForFunction(()=>document.querySelectorAll('#pages .page').length===3);
  await page.locator('#tool-switch').selectOption('numbers');
  await page.locator('#design-panel').waitFor();
  await page.locator('#number-format').selectOption('total');await page.locator('#design-apply').click();
  await page.waitForFunction(()=>document.getElementById('status').textContent.includes('3 Seite(n) gestaltet.'));
  assert.equal(await page.locator('#pages .design-mark').count(),3);
  await page.locator('#tool-switch').selectOption('watermark');
  await page.locator('#watermark-text').fill('ENTWURF');await page.locator('#design-apply').click();
  await page.waitForFunction(()=>document.getElementById('status').textContent.includes('3 Seite(n) gestaltet.'));
  assert.equal(await page.locator('#pages .design-mark').first().textContent(),'2 Gestaltung(en)');
  await page.locator('#tool-switch').selectOption('signature');await page.locator('#signature-pad').waitFor();
  await page.locator('#signature-pad').scrollIntoViewIfNeeded();const pad=await page.locator('#signature-pad').boundingBox();
  await page.mouse.move(pad.x+20,pad.y+20);await page.mouse.down();await page.mouse.move(pad.x+100,pad.y+40,{steps:10});await page.mouse.move(pad.x+140,pad.y+15,{steps:10});await page.mouse.up();
  await page.locator('#design-apply').click();await page.waitForFunction(()=>document.getElementById('status').textContent.includes('Seite(n) gestaltet.'));
  await page.locator('#tool-switch').selectOption('contents');await page.locator('#toc-auto').click();await page.locator('#toc-apply').click();
  await page.waitForFunction(()=>document.querySelectorAll('#pages .page').length===4);
  assert.match(await page.locator('#pages .page').first().textContent(),/Inhaltsverzeichnis/);




  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
  console.log('Browser smoke test passed, no external requests or JS errors.');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
