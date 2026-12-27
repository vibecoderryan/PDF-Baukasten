/* Dynamic table of contents with real internal PDF destinations. */
const {StandardFonts,rgb}=window.PDFLib;
export const TOC_PER_PAGE=18;
export function normalizeContents(page){
 if(!page||page.kind!=='toc'||typeof page.uid!=='string'||!page.uid||page.uid.length>80||typeof page.title!=='string'||!page.title.trim()||page.title.length>100||!Array.isArray(page.entries)||page.entries.length<1||page.entries.length>TOC_PER_PAGE)throw Error('Ungültiges Inhaltsverzeichnis.');
 const entries=page.entries.map(e=>{
  if(!e||typeof e.target!=='string'||!e.target||e.target.length>80||typeof e.title!=='string'||!e.title.trim()||e.title.length>160||/[\x00-\x1f]/.test(e.title))throw Error('Ungültiger Eintrag im Inhaltsverzeichnis.');
  return {target:e.target,title:e.title};
 });
 return {title:page.title,entries};
}
export function contentsPages(pages,title,entries,makeId){
 if(typeof title!=='string'||!title.trim()||title.length>100)throw Error('Bitte einen Titel mit maximal 100 Zeichen eingeben.');
 const originals=pages.filter(p=>p.kind!=='toc'),valid=new Set(originals.map(p=>p.uid));
 if(!entries.length||entries.length>200||entries.some(e=>!valid.has(e.target)))throw Error('Bitte gültige Zielseiten für das Inhaltsverzeichnis auswählen.');
 const result=[];
 for(let i=0;i<entries.length;i+=TOC_PER_PAGE){
  const page={kind:'toc',uid:makeId(),title,entries:entries.slice(i,i+TOC_PER_PAGE).map(e=>({...e})),rotation:0};normalizeContents(page);result.push(page);
 }
 if(result.length+originals.length>200)throw Error('Mit dem Inhaltsverzeichnis wären es mehr als 200 Seiten.');
 return [...result,...originals];
}
export function numberMap(pages,offset=0){
 const map=new Map();pages.forEach((p,i)=>{if(p.uid&&!map.has(p.uid))map.set(p.uid,offset+i+1)});return map;
}
function lineWrap(text,font,size,width){
 const lines=[];let line='';
 for(const word of text.split(/\s+/)){
  for(const char of (line?' '+word:word)){
   if(font.widthOfTextAtSize(line+char,size)>width){lines.push(line.trimEnd());line=char.trimStart()}else line+=char;
  }
 }if(line)lines.push(line);return lines;
}
export async function makeContentsPage(doc,spec,numbers){
 const {title,entries}=normalizeContents(spec),page=doc.addPage([595.28,841.89]),font=await doc.embedFont(StandardFonts.Helvetica),bold=await doc.embedFont(StandardFonts.HelveticaBold);
 const ink=rgb(.10,.14,.20),muted=rgb(.34,.40,.48);let titleSize=24;
 while(bold.widthOfTextAtSize(title,titleSize)>500&&titleSize>12)titleSize--;
 if(bold.widthOfTextAtSize(title,titleSize)>500)throw Error('Titel des Inhaltsverzeichnisses ist zu lang.');
 page.drawText(title,{x:46,y:779,size:titleSize,font:bold,color:ink});
 page.drawLine({start:{x:46,y:757},end:{x:549,y:757},thickness:1,color:rgb(.64,.69,.76)});
 const links=[];
 for(const [i,e] of entries.entries()){
  const y=731-i*36,num=numbers.get(e.target),label=num===undefined?'–':String(num);
  let size=12,lines=lineWrap(e.title,font,size,440);while(lines.length>2&&size>8){size--;lines=lineWrap(e.title,font,size,440)}
  if(lines.length>2)throw Error('Ein Eintrag im Inhaltsverzeichnis ist zu lang.');
  lines.forEach((line,j)=>page.drawText(line,{x:46,y:y-j*size*1.12,size,font,color:ink}));
  page.drawText(label,{x:549-bold.widthOfTextAtSize(label,12),y,size:12,font:bold,color:muted});
  page.drawLine({start:{x:46,y:y-21},end:{x:549,y:y-21},thickness:.35,color:rgb(.86,.88,.91)});
  if(num!==undefined)links.push({page,target:e.target,rect:[46,y-20,549,y+15]});
 }
 return {page,links};
}
export function insertContentsLinks(doc,pending,destinations){
 for(const l of pending){const dest=destinations.get(l.target);if(!dest)continue;
  const annotation=doc.context.obj({Type:'Annot',Subtype:'Link',Rect:l.rect,Border:[0,0,0],Dest:[dest.ref,'Fit']});
  l.page.node.addAnnot(doc.context.register(annotation));
 }
}
