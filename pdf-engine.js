/* Browser-local PDF operations. No server API. */
import {rasterPdf,normalizeRedactions} from './pdf-processing.js';
import {renderOverlays} from './pdf-design.js';
import {formMetadata,flattenForm,stripPageAnnotations} from './pdf-forms.js';
import {numberMap,makeContentsPage,insertContentsLinks} from './pdf-contents.js';
const { PDFDocument, PDFName, StandardFonts, degrees, rgb }=window.PDFLib;
export const LIMITS={files:32,bytes:45*1024*1024,pages:200,output:96*1024*1024};
const formats={A4:[595.28,841.89],A5:[419.53,595.28],'A4 quer':[841.89,595.28]};
export const DEFAULT_IMAGE_LAYOUT={format:'A4',orientation:'auto',margin:6.35};
const isPDF=b=>new TextDecoder().decode(b.slice(0,5))==='%PDF-';
const isImage=b=>(b[0]===255&&b[1]===216&&b[2]===255)||(b[0]===137&&b[1]===80&&b[2]===78&&b[3]===71)||(String.fromCharCode(...b.slice(0,4))==='RIFF'&&String.fromCharCode(...b.slice(8,12))==='WEBP');
export async function inspect(file,mode){
 const bytes=new Uint8Array(await file.arrayBuffer());let doc,image=null,form={fields:[],message:''};
 if(isPDF(bytes)){
  if(mode==='images')throw Error('Dieses Werkzeug akzeptiert nur Bilder.');
  try{doc=await PDFDocument.load(bytes,{updateMetadata:false});form=formMetadata(doc);}catch(e){throw Error(/encrypt/i.test(e.message)?'Passwortgeschützte PDFs werden nicht unterstützt.':'Die PDF-Datei konnte nicht gelesen werden.')}
 }else if(isImage(bytes)){
  if(mode!=='images'&&mode!=='merge')throw Error('Bitte eine PDF-Datei auswählen.');
  image=await imageData(file);doc=await imageDocument(image,DEFAULT_IMAGE_LAYOUT);
 }else throw Error('Nur gültige PDF-, JPEG-, PNG- und WEBP-Dateien sind erlaubt.');
 const count=doc.getPageCount();if(count<1||count>LIMITS.pages)throw Error('Eine Quelle muss 1 bis 200 Seiten enthalten.');
 // Page-level interactive annotations and actions are not supported in this version.
 stripPageAnnotations(doc);
 return {doc,count,name:file.name,size:file.size,image,file,formFields:form.fields,formMessage:form.message,formValues:[]};
}
async function imageData(file){
 const url=URL.createObjectURL(file);let image=new Image();
 try{
  image.src=url;await image.decode();
  const w=image.naturalWidth,h=image.naturalHeight;if(!w||!h||w*h>24_000_000)throw Error('Das Bild darf maximal 24 Megapixel groß sein.');
  const scale=Math.min(1,2480/Math.min(w,h),3508/Math.max(w,h)),canvas=document.createElement('canvas');
  canvas.width=Math.max(1,Math.round(w*scale));canvas.height=Math.max(1,Math.round(h*scale));
  const ctx=canvas.getContext('2d',{alpha:false});ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,0,0,canvas.width,canvas.height);
  const blob=await new Promise(r=>canvas.toBlob(r,'image/png'));if(!blob)throw Error('Bild konnte nicht konvertiert werden.');
  const bytes=new Uint8Array(await blob.arrayBuffer());canvas.width=canvas.height=1;
  return {bytes,width:w,height:h};
 }finally{URL.revokeObjectURL(url)}
}
function imagePageSize(image,layout=DEFAULT_IMAGE_LAYOUT){
 const format=layout.format==='A5'?'A5':'A4',orientation=layout.orientation;
 if(!['auto','portrait','landscape'].includes(orientation))throw Error('Ungültige Bildausrichtung.');
 const margin=Number(layout.margin)*72/25.4;if(!Number.isFinite(margin)||margin<0||margin>100)throw Error('Ungültiger Seitenrand.');
 const landscape=orientation==='landscape'||(orientation==='auto'&&image.width>image.height);
 const [pw,ph]=landscape?[...formats[format]].reverse():formats[format];
 if(pw<=2*margin||ph<=2*margin)throw Error('Seitenrand ist zu groß.');
 return {pw,ph,margin};
}
export async function imageDocument(image,layout=DEFAULT_IMAGE_LAYOUT){
 const {pw,ph,margin}=imagePageSize(image,layout),doc=await PDFDocument.create(),embedded=await doc.embedPng(image.bytes);
 const page=doc.addPage([pw,ph]),fit=Math.min((pw-2*margin)/embedded.width,(ph-2*margin)/embedded.height),dw=embedded.width*fit,dh=embedded.height*fit;
 page.drawImage(embedded,{x:(pw-dw)/2,y:(ph-dh)/2,width:dw,height:dh});await doc.flush();return doc;
}
// Validate every targeted page's actual displayed geometry without copying the original content.
export async function validateDesign(sources,pages,indices,{imageLayout=DEFAULT_IMAGE_LAYOUT}={}){
 const doc=await PDFDocument.create(),fontCache=new Map();
 for(const index of indices){
  const spec=pages[index];if(!spec?.overlays?.length)continue;let w,h,rotation=spec.rotation;
  if(spec.kind==='template'){[w,h]=formats[spec.format]||formats.A4;}else if(spec.kind==='toc'){[w,h]=formats.A4;}
  else{const source=sources[spec.source];if(!source)throw Error('Quelldatei fehlt.');if(source.image){const size=imagePageSize(source.image,imageLayout);w=size.pw;h=size.ph;}else{const src=source.doc.getPage(spec.index),box=src.getCropBox();w=box.width;h=box.height;rotation+=src.getRotation().angle;}}
  const dummy=doc.addPage([w,h]);dummy.setRotation(degrees(rotation%360));
  try{await renderOverlays(doc,dummy,spec.overlays,{index,total:pages.length,fontCache})}
  catch(e){throw Error('Seite '+(index+1)+': '+e.message)}
 }
}
function wrap(text,font,size,width){
 let lines=[];for(const paragraph of text.split(/\r?\n/)){let line='';for(const word of paragraph.split(/\s+/)){const trial=line?line+' '+word:word;if(font.widthOfTextAtSize(trial,size)>width){if(!line||font.widthOfTextAtSize(word,size)>width)throw Error('Ein Wort ist zu lang für die Seite.');lines.push(line);line=word}else line=trial;}lines.push(line);}
 return lines;
}
async function template(doc,spec){
 const [w,h]=formats[spec.format]||formats.A4;const page=doc.addPage([w,h]);const bold=await doc.embedFont(StandardFonts.HelveticaBold),font=await doc.embedFont(StandardFonts.Helvetica);let y=h-48;
 try{
  if(spec.title.trim()){for(const line of wrap(spec.title,bold,20,w-72)){if(y<45)throw Error('Titel passt nicht auf die Seite.');page.drawText(line,{x:36,y,size:20,font:bold});y-=26;}y-=10;page.drawLine({start:{x:36,y},end:{x:w-36,y},color:rgb(.25,.36,.52),thickness:1});y-=28;}
  for(const para of spec.text.split(/\r?\n/)){for(const line of wrap(para,font,11,w-72)){if(y<40)throw Error('Text passt nicht auf eine Seite. Bitte auf mehrere Seiten verteilen.');page.drawText(line,{x:36,y,size:11,font});y-=16;}y-=4;}
 }catch(e){if(/WinAnsi/.test(e.message))throw Error('Ein Zeichen wird in Version 1.7.0 nicht unterstützt.');throw e}
 return page;
}
export async function build(sources,pages,{imageLayout=DEFAULT_IMAGE_LAYOUT,pageOffset=0,pageTotal=pages.length,referencePages=null}={}){
 if(!pages.length||pages.length>LIMITS.pages)throw Error('Bitte 1 bis 200 Seiten auswählen.');
 const out=await PDFDocument.create(),imageDocs=new Map(),formDocs=new Map(),fontCache=new Map(),numbers=numberMap(referencePages||pages,referencePages?0:pageOffset),links=[],destinations=new Map();
 for(const [index,spec] of pages.entries()){
  let page;
  if(spec.kind==='template')page=await template(out,spec);
  else if(spec.kind==='toc'){const result=await makeContentsPage(out,spec,numbers);page=result.page;links.push(...result.links);}
  else {const source=sources[spec.source];if(!source)throw Error('Quelldatei fehlt.');let src=source.doc;if(source.formFields?.some(f=>f.kind!=='unsupported')){if(!formDocs.has(spec.source))formDocs.set(spec.source,await flattenForm(source));src=formDocs.get(spec.source);}if(source.image&&JSON.stringify(imageLayout)!==JSON.stringify(DEFAULT_IMAGE_LAYOUT)){if(!imageDocs.has(spec.source))imageDocs.set(spec.source,await imageDocument(source.image,imageLayout));src=imageDocs.get(spec.source);}[page]=await out.copyPages(src,[spec.index]);out.addPage(page);}
  if(spec.uid&&!destinations.has(spec.uid))destinations.set(spec.uid,page);
  page.setRotation(degrees((page.getRotation().angle+spec.rotation)%360));
  try{await renderOverlays(out,page,spec.overlays,{index:pageOffset+index,total:pageTotal,fontCache})}catch(e){throw Error('Seite '+(pageOffset+index+1)+': '+e.message)}
 }
 insertContentsLinks(out,links,destinations);
 out.setTitle('PDF-Baukasten');out.setCreator('PDF-Baukasten 1.7.0');let bytes=await out.save({useObjectStreams:true});
 const masks=pages.map(p=>normalizeRedactions(p.redactions));if(masks.some(r=>r.length))bytes=await rasterPdf(bytes,masks,{dpi:200,secure:true});
 if(bytes.length>LIMITS.output)throw Error('Das Ergebnis ist zu groß. Bitte aufteilen.');
 return bytes;
}
export function range(value,pages){
 if(!value.trim())return pages.slice();const output=[];
 for(const raw of value.split(',')){
  const m=raw.trim().match(/^(\d+)(?:\s*[-–]\s*(\d+))?$/);if(!m)throw Error('Ungültiger Seitenbereich. Beispiel: 1–3, 5');
  const a=Number(m[1]),b=m[2]?Number(m[2]):a;if(a<1||b<a||b>pages.length)throw Error('Seitenbereich liegt außerhalb des Dokuments.');
  for(let i=a;i<=b;i++){output.push(pages[i-1]);if(output.length>LIMITS.pages)throw Error('Maximal 200 Exportseiten.');}
 }return output;
}
let pdfjs, PackedBinaryDataFactory;
export async function render(bytes,canvas){
 if(!pdfjs){pdfjs=await import('./pdf.min.mjs');pdfjs.GlobalWorkerOptions.workerSrc=new URL('./pdf.worker.min.mjs',import.meta.url).href;}
 if(!PackedBinaryDataFactory)({PackedBinaryDataFactory}=await import('./pdf-resources.js'));
 const folder=new URL('./',import.meta.url).href;
 const loading=pdfjs.getDocument({data:bytes.slice(),cMapUrl:folder,cMapPacked:true,standardFontDataUrl:folder,wasmUrl:folder,iccUrl:folder,BinaryDataFactory:PackedBinaryDataFactory,useWorkerFetch:false,isEvalSupported:false,enableXfa:false});
 try{const doc=await loading.promise;const page=await doc.getPage(1);const original=page.getViewport({scale:1});const scale=Math.min(1.7,1000/Math.max(original.width,original.height));const view=page.getViewport({scale});canvas.width=Math.ceil(view.width);canvas.height=Math.ceil(view.height);await page.render({canvas,viewport:view}).promise;}finally{await loading.destroy();}
}
