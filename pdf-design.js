/* Non-destructive visible PDF overlays; coordinates are relative to the displayed CropBox. */
const {StandardFonts,degrees,rgb}=window.PDFLib;
const kinds=new Set(['add-text','numbers','header','watermark','signature']);
const fonts={regular:StandardFonts.Helvetica,bold:StandardFonts.HelveticaBold,italic:StandardFonts.HelveticaOblique};
const alignments=new Set(['left','center','right']);
const between=(v,a,b)=>typeof v==='number'&&Number.isFinite(v)&&v>=a&&v<=b;
function requireValue(test,message){if(!test)throw Error(message)}
function textValue(v,max,allowEmpty=false){requireValue(typeof v==='string'&&v.length<=max&&(allowEmpty||v.trim())&&!/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(v),'Ungültiger oder zu langer Text.');return v}
function oneLine(v,max,allowEmpty=false){const s=textValue(v,max,allowEmpty);requireValue(!/[\r\n]/.test(s),'Für dieses Feld ist nur eine Textzeile möglich.');return s}
export function normalizeOverlay(value){
 const v=value||{};requireValue(kinds.has(v.kind),'Unbekannte Gestaltung.');
 requireValue(typeof v.id==='string'&&v.id.length>0&&v.id.length<=80,'Ungültige Gestaltungs-ID.');
 if(v.kind==='signature'){
  requireValue(typeof v.data==='string'&&v.data.length<2_000_000&&/^iVBORw0KGgo[A-Za-z0-9+/=]+$/.test(v.data)&&between(v.x,0,100)&&between(v.y,0,100)&&between(v.width,5,85),'Unterschrift oder Position ungültig.');
  return {kind:v.kind,id:v.id,data:v.data,x:v.x,y:v.y,width:v.width};
 }
 requireValue(Object.hasOwn(fonts,v.font)&&between(v.size,6,100)&&/^#[0-9a-f]{6}$/i.test(v.color),'Schrift oder Farbe ungültig.');
 const base={kind:v.kind,id:v.id,font:v.font,size:v.size,color:v.color.toLowerCase()};
 if(v.kind==='add-text'){
  requireValue(between(v.x,0,100)&&between(v.y,0,100)&&alignments.has(v.align),'Textposition ungültig.');
  return {...base,text:textValue(v.text,1000),x:v.x,y:v.y,align:v.align};
 }
 if(v.kind==='numbers'){
  requireValue(Number.isInteger(v.start)&&between(v.start,1,999999)&&['number','page','total'].includes(v.format)&&['top','bottom'].includes(v.position)&&alignments.has(v.align)&&between(v.margin,2,40),'Seitennummerierung ungültig.');
  return {...base,start:v.start,format:v.format,position:v.position,align:v.align,margin:v.margin};
 }
 if(v.kind==='header'){
  const header=oneLine(v.header,160,true),footer=oneLine(v.footer,160,true);requireValue(header.trim()||footer.trim(),'Bitte Kopf- oder Fußzeilentext eingeben.');
  requireValue(alignments.has(v.align)&&between(v.margin,2,40),'Kopf- oder Fußzeilenposition ungültig.');
  return {...base,header,footer,align:v.align,margin:v.margin};
 }
 requireValue(between(v.angle,-75,75)&&between(v.opacity,0.05,0.85),'Wasserzeichen-Einstellungen ungültig.');
 return {...base,text:oneLine(v.text,120),angle:v.angle,opacity:v.opacity};
}
export function normalizeOverlays(values){
 if(values===undefined)return undefined;
 requireValue(Array.isArray(values)&&values.length<=50,'Maximal 50 Gestaltungselemente pro Seite.');
 return values.map(normalizeOverlay);
}
export function applyOverlay(pages,targets,raw){
 const spec=normalizeOverlay(raw),set=new Set(targets);
 requireValue(set.size>0,'Bitte mindestens eine Seite auswählen.');
 const replacements=new Map(),output=pages.map(p=>{
  if(!set.has(p))return p;
  const previous=p.overlays||[],overlays=['add-text','signature'].includes(spec.kind)?[...previous,spec]:[...previous.filter(x=>x.kind!==spec.kind),spec];
  normalizeOverlays(overlays);const next={...p,overlays};replacements.set(p,next);return next;
 });
 return {pages:output,replacements};
}
export function removeOverlays(pages,targets,predicate){
 const set=new Set(targets),replacements=new Map(),output=pages.map(p=>{
  if(!set.has(p)||!p.overlays?.length)return p;const overlays=p.overlays.filter(x=>!predicate(x));if(overlays.length===p.overlays.length)return p;
  const next={...p,overlays};replacements.set(p,next);return next;
 });return {pages:output,replacements};
}
export function visualGeometry(page){
 const {x,y,width,height}=page.getCropBox(),angle=((page.getRotation().angle%360)+360)%360;
 requireValue([0,90,180,270].includes(angle)&&width>0&&height>0,'Nicht unterstütztes Seitenformat.');
 return {x,y,width:angle%180?height:width,height:angle%180?width:height,baseWidth:width,baseHeight:height,angle};
}
export function visualPoint(g,vx,vy){
 if(g.angle===90)return {x:g.x+g.baseWidth-vy,y:g.y+vx};
 if(g.angle===180)return {x:g.x+g.baseWidth-vx,y:g.y+g.baseHeight-vy};
 if(g.angle===270)return {x:g.x+vy,y:g.y+g.baseHeight-vx};
 return {x:g.x+vx,y:g.y+vy};
}
const mm=v=>v*72/25.4;
function color(hex){return rgb(parseInt(hex.slice(1,3),16)/255,parseInt(hex.slice(3,5),16)/255,parseInt(hex.slice(5,7),16)/255)}
function measure(font,t,s){try{return font.widthOfTextAtSize(t,s)}catch(e){if(/WinAnsi/.test(e.message))throw Error('Dieses Schriftzeichen wird von den PDF-Standardschriften nicht unterstützt.');throw e}}
function wrap(font,text,size,maxWidth){
 requireValue(maxWidth>0,'An der gewählten Stelle ist nicht genug Platz für Text.');
 const result=[];
 for(const raw of text.split(/\r?\n/)){
  let line='';
  for(const word of raw.split(/\s+/)){
   const trial=line?line+' '+word:word;
   if(measure(font,trial,size)>maxWidth){
    if(!line||measure(font,word,size)>maxWidth)throw Error('Der Text passt nicht an diese Position. Bitte Schrift verkleinern oder Position ändern.');
    result.push(line);line=word;
   }else line=trial;
  }result.push(line);
 }
 return result;
}
function alignedX(anchor,width,align){return align==='right'?anchor-width:align==='center'?anchor-width/2:anchor}
function drawVisual(page,g,text,font,size,paint,vx,vy,rotation=0,opacity=1){
 const point=visualPoint(g,vx,vy);
 page.drawText(text,{...point,font,size,color:paint,rotate:degrees((g.angle+rotation)%360),opacity});
}
function anchoredLine(page,g,text,font,s,paint,anchor,y,align){
 const w=measure(font,text,s),x=alignedX(anchor,w,align);
 requireValue(x>=-0.01&&x+w<=g.width+0.01&&y>=s*.18&&y+s<=g.height+0.01,'Text passt nicht auf diese Seite. Bitte Rand oder Schriftgröße anpassen.');
 drawVisual(page,g,text,font,s,paint,x,y);
}
function edge(page,g,text,font,s,paint,position,align,margin){
 const m=mm(margin),anchor=align==='left'?m:align==='right'?g.width-m:g.width/2,y=position==='top'?g.height-m-s:m;
 requireValue(measure(font,text,s)<=g.width-2*m,'Kopf-/Fußzeile oder Seitenzahl ist zu breit. Bitte Schrift verkleinern.');
 anchoredLine(page,g,text,font,s,paint,anchor,y,align);
}
export function pageNumberText(spec,index,total){
 const n=spec.start+index,last=spec.start+total-1;
 return spec.format==='total'?'Seite '+n+' von '+last:spec.format==='page'?'Seite '+n:String(n);
}
export async function renderOverlays(doc,page,raw,{index,total,fontCache}){
 if(!raw?.length)return;
 const list=normalizeOverlays(raw),g=visualGeometry(page);
 for(const spec of list){
  if(spec.kind==='signature'){
   const key='signature:'+spec.data;if(!fontCache.has(key))fontCache.set(key,await doc.embedPng(Uint8Array.from(atob(spec.data),c=>c.charCodeAt(0))));
   const img=fontCache.get(key),w=g.width*spec.width/100,h=w*img.height/img.width,vx=g.width*spec.x/100,vy=g.height-g.height*spec.y/100-h;
   requireValue(vx+w<=g.width+0.01&&vy>=0&&img.width*img.height<=2_000_000,'Unterschrift passt nicht auf diese Seite. Bitte Position oder Breite anpassen.');
   page.drawImage(img,{...visualPoint(g,vx,vy),width:w,height:h,rotate:degrees(g.angle)});continue;
  }
  if(!fontCache.has(spec.font))fontCache.set(spec.font,await doc.embedFont(fonts[spec.font]));
  const font=fontCache.get(spec.font),paint=color(spec.color),s=spec.size;
  if(spec.kind==='numbers'){
   edge(page,g,pageNumberText(spec,index,total),font,s,paint,spec.position,spec.align,spec.margin);
  }else if(spec.kind==='header'){
   if(spec.header.trim())edge(page,g,spec.header,font,s,paint,'top',spec.align,spec.margin);
   if(spec.footer.trim())edge(page,g,spec.footer,font,s,paint,'bottom',spec.align,spec.margin);
  }else if(spec.kind==='add-text'){
   const anchor=g.width*spec.x/100,maxWidth=spec.align==='left'?g.width-anchor:spec.align==='right'?anchor:2*Math.min(anchor,g.width-anchor);
   const lines=wrap(font,spec.text,s,maxWidth),step=s*1.25,firstY=g.height-g.height*spec.y/100-s;
   for(let i=0;i<lines.length;i++)anchoredLine(page,g,lines[i],font,s,paint,anchor,firstY-i*step,spec.align);
  }else{
   const radians=spec.angle*Math.PI/180,c=Math.cos(radians),sin=Math.sin(radians),initialWidth=measure(font,spec.text,s),initialHeight=s*1.2;
   const boxW=Math.abs(c)*initialWidth+Math.abs(sin)*initialHeight,boxH=Math.abs(sin)*initialWidth+Math.abs(c)*initialHeight;
   const factor=Math.min(1,g.width*.90/boxW,g.height*.90/boxH),size=s*factor,w=measure(font,spec.text,size);
   requireValue(size>=3,'Das Wasserzeichen passt nicht auf diese Seite.');
   const x=g.width/2-c*w/2+sin*size*.35,y=g.height/2-sin*w/2-c*size*.35;
   drawVisual(page,g,spec.text,font,size,paint,x,y,spec.angle,spec.opacity);
  }
 }
}
