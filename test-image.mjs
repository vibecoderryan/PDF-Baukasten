/* Image conversion integration with a Node canvas adapter (optional). */
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
const require=createRequire(import.meta.url);
const canvasLib=require(process.env.CANVAS_MODULE||'@napi-rs/canvas');
globalThis.window=globalThis;
await import('./pdf-lib.js');
globalThis.Image=class{
 set src(value){this.url=value}
 async decode(){const raw=Buffer.from(await (await fetch(this.url)).arrayBuffer());this.image=await canvasLib.loadImage(raw);this.naturalWidth=this.image.width;this.naturalHeight=this.image.height}
};
globalThis.document={createElement(tag){assert.equal(tag,'canvas');const c=canvasLib.createCanvas(1,1);return {
 get width(){return c.width},set width(value){c.width=value},
 get height(){return c.height},set height(value){c.height=value},
 getContext(){const ctx=c.getContext('2d');return {set fillStyle(v){ctx.fillStyle=v},fillRect:(...args)=>ctx.fillRect(...args),drawImage:(img,...args)=>ctx.drawImage(img.image,...args)}},
 toBlob(cb){cb(new Blob([c.toBuffer('image/png')],{type:'image/png'}))}
}}};
const {inspect,build}=await import('./pdf-engine.js');
const canvas=canvasLib.createCanvas(800,400),ctx=canvas.getContext('2d');ctx.fillStyle='#336699';ctx.fillRect(0,0,800,400);
const file=new File([canvas.toBuffer('image/png')],'test.png',{type:'image/png'});
const source=await inspect(file,'images');
const pdf=await build([source],[{kind:'source',source:0,index:0,rotation:0}]);
const result=await PDFLib.PDFDocument.load(pdf);
assert.equal(result.getPageCount(),1);
assert.ok(result.getPage(0).getWidth()>result.getPage(0).getHeight());
await fs.mkdir(path.dirname(process.env.TEST_IMAGE_OUTPUT||'/tmp/pdf-baukasten-test/output.pdf'),{recursive:true});
await fs.writeFile(process.env.TEST_IMAGE_OUTPUT||'/tmp/pdf-baukasten-test/image-output.pdf',pdf);
const custom=await build([source],[{kind:'source',source:0,index:0,rotation:0}],{imageLayout:{format:'A5',orientation:'portrait',margin:20}});
const portrait=await PDFLib.PDFDocument.load(custom);assert.equal(portrait.getPageCount(),1);assert.ok(Math.abs(portrait.getPage(0).getWidth()-419.53)<1);assert.ok(portrait.getPage(0).getWidth()<portrait.getPage(0).getHeight());
await fs.writeFile('/tmp/pdf-baukasten-test/image-a5-portrait.pdf',custom);
await assert.rejects(build([source],[{kind:'source',source:0,index:0,rotation:0}],{imageLayout:{format:'A5',orientation:'portrait',margin:101}}),/Seitenrand/);
console.log('Image import, landscape, A5 portrait and custom margins passed with canvas adapter.');
