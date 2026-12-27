/* PDF.js rendering and text analysis. Redacted exports never contain original PDF objects. */
let lib, factory;
async function open(bytes){
 if(!lib){lib=await import('./pdf.min.mjs');lib.GlobalWorkerOptions.workerSrc=new URL('./pdf.worker.min.mjs',import.meta.url).href;}
 if(!factory)({PackedBinaryDataFactory:factory}=await import('./pdf-resources.js'));
 const folder=new URL('./',import.meta.url).href;
 const loading=lib.getDocument({data:bytes.slice(),cMapUrl:folder,cMapPacked:true,standardFontDataUrl:folder,wasmUrl:folder,iccUrl:folder,BinaryDataFactory:factory,useWorkerFetch:false,isEvalSupported:false,enableXfa:false});
 try{return {doc:await loading.promise,loading}}catch(e){await loading.destroy();throw e}
}
export function normalizeRedactions(rects){
 if(rects===undefined)return [];
 if(!Array.isArray(rects)||rects.length>100)throw Error('Ungültige Schwärzungen.');
 return rects.map(r=>{
 const {x,y,w,h}=r||{};if(![x,y,w,h].every(Number.isFinite)||x<0||y<0||w<=0||h<=0||x+w>100.000001||y+h>100.000001)throw Error('Schwärzung liegt außerhalb der Seite.');
 return {x,y,w,h};
 });
}
export async function searchPdf(bytes,query,onProgress=()=>{}){
 const q=query.trim().normalize('NFC').toLocaleLowerCase('de');
 if(!q||q.length>200)throw Error('Suchbegriff muss 1 bis 200 Zeichen enthalten.');
 const {doc,loading}=await open(bytes),results=[];let textPages=0;
 try{for(let i=1;i<=doc.numPages;i++){
 onProgress(i,doc.numPages);const page=await doc.getPage(i),items=(await page.getTextContent()).items;
 const original=items.map(x=>typeof x.str==='string'?x.str+(x.hasEOL?'\n':' '):'').join('').normalize('NFC').replace(/\s+/g,' ').trim();
 if(original)textPages++;const hay=original.toLocaleLowerCase('de'),matches=[];let pos=0;
 while((pos=hay.indexOf(q,pos))!==-1){if(matches.length<10)matches.push(original.slice(Math.max(0,pos-45),pos+q.length+45));pos+=q.length;}
 if(matches.length)results.push({page:i,snippets:matches});page.cleanup();
 }return {results,textPages,total:doc.numPages};}finally{await loading.destroy()}
}
function blob(canvas,mime,quality){return new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('Seite konnte nicht als Bild gespeichert werden.')),mime,quality))}
export async function rasterPdf(bytes,rects,{dpi=150,quality=.8,secure=false,progress=()=>{}}={}){
 if(![96,120,150,180,200,240,300].includes(dpi)||quality<.4||quality>.95)throw Error('Ungültige Bildqualität.');
 const {doc,loading}=await open(bytes),out=await window.PDFLib.PDFDocument.create(),canvas=document.createElement('canvas');
 try{for(let i=1;i<=doc.numPages;i++){
 progress(i,doc.numPages);const page=await doc.getPage(i),orig=page.getViewport({scale:1});
 if(!Number.isFinite(orig.width)||!Number.isFinite(orig.height)||orig.width<=0||orig.height<=0)throw Error('Ungültiges Seitenformat.');
 const scale=Math.min(dpi/72,Math.sqrt(12_000_000/(orig.width*orig.height)),6000/Math.max(orig.width,orig.height));
 const view=page.getViewport({scale});canvas.width=Math.ceil(view.width);canvas.height=Math.ceil(view.height);
 const ctx=canvas.getContext('2d',{alpha:false});ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
 await page.render({canvas,viewport:view,background:'#fff'}).promise;
 // Pixel geometry rounds outward, adding one pixel to avoid leaks on the edges.
 ctx.fillStyle='#000';for(const r of normalizeRedactions(rects[i-1])){const x=Math.floor(r.x*view.width/100)-1,y=Math.floor(r.y*view.height/100)-1;ctx.fillRect(x,y,Math.ceil((r.x+r.w)*view.width/100)-x+1,Math.ceil((r.y+r.h)*view.height/100)-y+1);}
 const usePng=secure,raw=await (await blob(canvas,usePng?'image/png':'image/jpeg',quality)).arrayBuffer();
 const image=usePng?await out.embedPng(raw):await out.embedJpg(raw);
 const p=out.addPage([orig.width,orig.height]);p.drawImage(image,{x:0,y:0,width:orig.width,height:orig.height});await out.flush();
 canvas.width=canvas.height=1;page.cleanup();
 }out.setTitle(secure?'Geschwärztes PDF':'Komprimiertes PDF');out.setCreator('PDF-Baukasten');
 return await out.save({useObjectStreams:true});}finally{canvas.width=canvas.height=1;await loading.destroy()}
}
