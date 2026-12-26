/* Versioned project snapshots. Save original source bytes, not modified PDFs. */
import {LIMITS,inspect} from './pdf-engine.js';
const tools=new Set(['merge','split','sort','rotate','remove','duplicate','images','text']);
const rotations=new Set([0,90,180,270]);
const formats=new Set(['A4','A5','A4 quer']);
const settingsKeys=['name','range','split-mode','chunks','image-format','image-orientation','image-margin','format','title','body'];
export function snapshotProject(tool,sources,pages,selection,focus,multi,settings){
 if(!tools.has(tool)||sources.length>LIMITS.files||pages.length>LIMITS.pages||(!sources.length&&!pages.length))throw Error('Kein speicherbares Projekt.');
 const originalSources=sources.map(s=>{
  if(!(s.file instanceof Blob))throw Error('Originaldatei fehlt.');
  return {name:s.name,blob:s.file,type:s.file.type||'',lastModified:s.file.lastModified||0,count:s.count};
 });
 return {version:1,tool,sources:originalSources,pages:pages.map(p=>({...p})),selection:pages.flatMap((p,i)=>selection.has(p)?[i]:[]),focus:pages.indexOf(focus),multi:!!multi,settings:Object.fromEntries(settingsKeys.map(k=>[k,String(settings[k]??'')]))};
}
export async function restoreProject(data){
 if(!data||data.version!==1||!tools.has(data.tool)||!Array.isArray(data.sources)||!Array.isArray(data.pages)||data.sources.length>LIMITS.files||data.pages.length>LIMITS.pages||(!data.sources.length&&!data.pages.length))throw Error('Dieses Projektformat ist ungültig oder wird nicht unterstützt.');
 const sources=[];let total=0;
 for(const s of data.sources){
  if(typeof s.name!=='string'||!(s.blob instanceof Blob)||s.blob.size===0||(total+=s.blob.size)>LIMITS.bytes)throw Error('Projektquelldateien sind ungültig oder zu groß.');
  const f=new File([s.blob],s.name,{type:s.type||s.blob.type,lastModified:s.lastModified||0}),source=await inspect(f,'merge');
  if(source.count!==s.count)throw Error('Eine Projektquelle passt nicht zu den gespeicherten Seiten.');
  sources.push(source);
 }
 const pages=data.pages.map(p=>{
  if(!p||!rotations.has(p.rotation))throw Error('Ungültige Seite im Projekt.');
  if(p.kind==='source'){
   if(!Number.isInteger(p.source)||!sources[p.source]||!Number.isInteger(p.index)||p.index<0||p.index>=sources[p.source].count)throw Error('Ungültiger Seitenverweis im Projekt.');
   return {kind:'source',source:p.source,index:p.index,rotation:p.rotation};
  }
  if(p.kind==='template'&&formats.has(p.format)&&typeof p.title==='string'&&typeof p.text==='string'&&p.title.length<=120&&p.text.length<=3000)return {kind:'template',format:p.format,title:p.title,text:p.text,rotation:p.rotation};
  throw Error('Unbekannter Seitentyp im Projekt.');
 });
 const selection=new Set((Array.isArray(data.selection)?data.selection:[]).filter(i=>Number.isInteger(i)&&i>=0&&i<pages.length).map(i=>pages[i]));
 const focus=selection.has(pages[data.focus])?pages[data.focus]:[...selection][0]||null;
 const settings={};for(const k of settingsKeys)if(typeof data.settings?.[k]==='string')settings[k]=data.settings[k];
 return {tool:data.tool,sources,pages,selection,focus,multi:!!data.multi,settings};
}
