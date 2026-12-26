import {LIMITS,inspect,build,range,render} from './pdf-engine.js';
import {id,list,write,folderOptions,storageMessage} from './library-store.js';
import {snapshotProject,restoreProject} from './project-state.js';
import {ask,createLibraryUI} from './library-ui.js';
import {moveSelected,moveBlock,duplicateSelected,splitPlan,createZip} from './page-tools.js';
const $=id=>document.getElementById(id);
const groups=[
 {title:'Seitenverwaltung',items:[
 ['merge','Zusammenfügen','▤','Mehrere PDFs und Bilder zu einem Dokument kombinieren.'],
 ['split','Aufteilen','✂','PDF in einzelne Seiten oder Seitenbereiche aufteilen.'],
 ['sort','Sortieren','↕','Seiten in die gewünschte Reihenfolge bringen.'],
 ['rotate','Drehen','↻','Eine oder mehrere PDF-Seiten in 90°-Schritten drehen.'],
 ['remove','Seiten löschen','−','Nicht benötigte Seiten entfernen.'],
 ['duplicate','Duplizieren','⧉','Eine oder mehrere Seiten vervielfältigen.']]},
 {title:'Konvertierung',items:[['images','Bilder zu PDF','▧','Bilder auf PDF-Seiten mit wählbarem Format, Rand und Ausrichtung platzieren.']]},
 {title:'Eigene Seiten',items:[['text','Text- und Leerseiten','T','Neue Text- und Leerseiten im Format A4 oder A5 erstellen.']]},
 {title:'In späteren Updates',planned:true,items:[['word','Word zu PDF','W'],['excel','Excel zu PDF','X'],['compress','Komprimieren','↘'],['add-text','Text hinzufügen','T'],['numbers','Seitenzahlen','#'],['header','Kopf- und Fußzeilen','≡'],['watermark','Wasserzeichen','◈'],['signature','Unterschriften','✎'],['forms','Formulare','☑'],['search','Durchsuchen','⌕'],['contents','Inhaltsverzeichnis','☷'],['redact','Schwärzen','■']]}
];
const available=groups.filter(g=>!g.planned).flatMap(g=>g.items);
let sources=[],pages=[],selection=new Set(),focus=null,multi=false,busy=false,tool=null,previewToken=0,undoStack=[],redoStack=[],currentView=null,activeProject=null,pendingWorkspace=null;
function element(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e}
for(const group of groups){const section=element('section','group');section.append(element('h2','',group.title));const tiles=element('div','tiles');
 for(const [id,title,icon] of group.items){const tile=element(group.planned?'div':'button','tile'+(group.planned?' planned':''));const mark=element('span','tile-icon',icon);mark.setAttribute('aria-hidden','true');const label=element('span','tile-title',title);if(group.planned)label.append(element('small','','Geplant'));else{tile.type='button';tile.dataset.tool=id;tile.addEventListener('click',()=>navigate(id));}tile.append(mark,label);tiles.append(tile);}section.append(tiles);$('tools').append(section);
}
function say(msg,error=false){$('status').textContent=msg;$('status').classList.toggle('error',error)}
const size=()=>sources.reduce((sum,s)=>sum+s.size,0);
const selectedPages=()=>pages.filter(p=>selection.has(p));
function imageLayout(){return {format:$('image-format').value,orientation:$('image-orientation').value,margin:Number($('image-margin').value)}}
function snap(){return {sources:sources.slice(),pages:pages.slice(),selection:[...selection],focus}}
function remember(){undoStack.push(snap());if(undoStack.length>12)undoStack.shift();redoStack=[]}
function restore(s){sources=s.sources;pages=s.pages;selection=new Set(s.selection);focus=s.focus;draw()}
function history(from,to){if(busy||!from.length)return;to.push(snap());restore(from.pop());say('')}
function locked(v){busy=v;controls()}
function controls(){
 const selected=selectedPages(),has=selected.length>0;
 for(const id of ['drop','clear','template','blank','back','format','title','body','name','range','split-mode','chunks','image-format','image-orientation','image-margin','multi'])$(id).disabled=busy;
 for(const id of ['preview','left','right','rotate','rotate-left','dup','remove','reverse','use-selected'])$(id).disabled=busy||!has;
 $('preview').disabled=busy||!focus||!pages.includes(focus);
 $('left').disabled=busy||!pages.some((p,i)=>selection.has(p)&&i>0&&!selection.has(pages[i-1]));
 $('right').disabled=busy||!pages.some((p,i)=>selection.has(p)&&i<pages.length-1&&!selection.has(pages[i+1]));
 $('dup').disabled=busy||!has||pages.length+selected.length>LIMITS.pages;
 $('reverse').disabled=busy||pages.length<2;
 $('export').disabled=busy||pages.length===0;$('save-document').disabled=busy||pages.length===0;$('save-project').disabled=busy||(!pages.length&&!sources.length);$('save-project-copy').disabled=$('save-project').disabled;$('all').disabled=busy||!pages.length||selected.length===pages.length;$('none').disabled=busy||!has;
 $('undo').disabled=busy||!undoStack.length;$('redo').disabled=busy||!redoStack.length;
 for(const b of document.querySelectorAll('#sources button,#pages button'))b.disabled=busy;
}
function clearPreview(){previewToken++;$('preview-wrap').hidden=true;$('thumb').width=1;$('thumb').height=1}
function setOne(p){selection=new Set(p?[p]:[]);focus=p||null}
function splitUI(){
 const active=tool==='split',mode=active?$('split-mode').value:'range';
 $('split-options').hidden=!active;$('chunk-label').hidden=mode!=='chunks';$('range-wrap').hidden=mode==='individual'||mode==='chunks';
 $('range-label').textContent=mode==='groups'?'Bereiche je Datei (mit Semikolon trennen)':active?'Seitenbereich':'Seitenbereich (optional)';
 $('range').placeholder=mode==='groups'?'z. B. 1–3; 4–6':'z. B. 1–3, 5';
 $('export-hint').textContent=mode==='groups'?'Jeder Bereich wird eine eigene PDF im ZIP.':mode==='individual'?'Das ZIP enthält für jede Seite eine eigene PDF.':mode==='chunks'?'Die Seiten werden in Gruppen von gleicher Größe aufgeteilt; die letzte Gruppe darf kürzer sein.':active?'Gib einen Bereich ein, um eine einzelne PDF zu erhalten.':'Ohne Angabe werden alle Seiten exportiert.';
 $('export').textContent=mode==='range'?'PDF herunterladen':'ZIP herunterladen';
 $('use-selected').hidden=mode==='groups';
}
function reset(){
 sources=[];pages=[];selection=new Set();focus=null;multi=false;undoStack=[];redoStack=[];activeProject=null;
 $('title').value='';$('body').value='';$('range').value='';$('name').value='Dokument';$('split-mode').value='range';$('chunks').value=2;
 $('image-format').value='A4';$('image-orientation').value='auto';$('image-margin').value='6.35';say('');draw();
}
function draw(){
 clearPreview();selection=new Set(selectedPages());if(!pages.includes(focus))focus=selectedPages()[0]||null;
 $('project-label').textContent=activeProject?activeProject.name:'Ungespeichertes Projekt';$('project-note').textContent=activeProject?'Änderungen werden erst beim erneuten Speichern übernommen.':'Bearbeitungsstand lokal speichern';$('save-project-copy').hidden=!activeProject;
 $('count').textContent=pages.length+' Seite(n)';$('size').textContent=(size()/1024/1024).toFixed(1)+' MB';$('empty').hidden=pages.length>0;
 $('page-toolbar').hidden=!pages.length&&!undoStack.length&&!redoStack.length;
 $('selection-count').textContent=selection.size+' ausgewählt';$('multi').setAttribute('aria-pressed',String(multi));
 $('image-layout').hidden=!(tool==='images'||sources.some(s=>s.image));
 $('sources').replaceChildren();sources.forEach((s,i)=>{const li=element('li','',s.name+' · '+s.count+' Seite(n)');const button=element('button','','Erneut hinzufügen');button.onclick=()=>{if(busy)return;if(pages.length+s.count>LIMITS.pages)return say('Maximal 200 Seiten.',true);remember();for(let n=0;n<s.count;n++)pages.push({kind:'source',source:i,index:n,rotation:0});setOne(pages.at(-1));draw()};const save=element('button','','Original speichern');save.onclick=()=>saveSource(s);li.append(document.createElement('br'),button,save);$('sources').append(li)});
 $('pages').replaceChildren();pages.forEach((p,i)=>{
 const b=element('button','page'+(selection.has(p)?' active':'')+(focus===p?' focused':'')+(multi?' multi':''));b.type='button';b.draggable=true;b.setAttribute('aria-label','Seite '+(i+1));b.setAttribute('aria-pressed',String(selection.has(p)));
 const icon=element('span','icon',p.kind==='template'?'▤':'▧');icon.style.transform='rotate('+p.rotation+'deg)';const label=element('span','label',p.kind==='template'?(p.title||'Leerseite'):sources[p.source].name);
 b.append(element('span','num','Seite '+(i+1)),icon,label,element('small','',p.kind==='template'?p.format:'Originalseite '+(p.index+1)));
 b.onclick=e=>{if(busy)return;if(multi||e.ctrlKey||e.metaKey||e.shiftKey){if(e.shiftKey&&focus&&pages.includes(focus)){const a=pages.indexOf(focus);for(let n=Math.min(a,i);n<=Math.max(a,i);n++)selection.add(pages[n]);focus=p;}else if(selection.has(p)){selection.delete(p);if(focus===p)focus=selectedPages()[0]||null;}else{selection.add(p);focus=p;}multi=true;}else setOne(p);draw()};
 b.ondragstart=e=>{if(busy){e.preventDefault();return}if(!selection.has(p)){setOne(p)}e.dataTransfer.setData('text/plain',String(i));};
 b.ondragend=()=>{if(!busy)draw()};b.ondragover=e=>e.preventDefault();b.ondrop=e=>{e.preventDefault();const raw=e.dataTransfer.getData('text/plain'),n=Number(raw);if(busy||!raw||!Number.isInteger(n)||n<0||n>=pages.length)return;if(!selection.has(pages[n]))setOne(pages[n]);if(selection.has(p))return;remember();pages=moveBlock(pages,selectedPages(),p);draw()};
 $('pages').append(b);
 });
 $('detail').hidden=pages.length===0;$('selected').textContent=selection.size>1?selection.size+' Seiten ausgewählt':focus?'Seite '+(pages.indexOf(focus)+1):'Keine Seite ausgewählt';
 splitUI();controls();
}
function navigate(id){if(!busy)location.hash=id&&id!=='home'?'#/'+id:'#/'}
function show(id){
 const data=available.find(x=>x[0]===id),view=data?id:['documents','projects'].includes(id)?id:'home';
 if(view===currentView&&!pendingWorkspace)return;
 if(tool&&(pages.length||sources.length)&&!confirm('Arbeitsbereich verlassen? Nicht gespeicherte Änderungen gehen verloren.')){location.replace('#/'+tool);pendingWorkspace=null;return}
 currentView=view;tool=data?view:null;reset();$('home').hidden=view!=='home';$('work').hidden=!tool;$('library-view').hidden=!['documents','projects'].includes(view);
 for(const a of document.querySelectorAll('.main-nav a')){if(a.dataset.view===(tool?'home':view))a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')}
 if(tool){
 $('tool-title').textContent=data[1];$('tool-description').textContent=data[3];
 const imageOnly=tool==='images', mixed=tool==='merge';$('files').accept=imageOnly?'.jpg,.jpeg,.png,.webp':mixed?'.pdf,.jpg,.jpeg,.png,.webp':'.pdf';
 $('file-types').textContent=imageOnly?'JPG, PNG, WEBP':mixed?'PDF, JPG, PNG, WEBP':'PDF';$('templates').open=tool==='text';$('image-layout').open=imageOnly;
 if(pendingWorkspace&&pendingWorkspace.tool===tool){const w=pendingWorkspace;pendingWorkspace=null;sources=w.sources;pages=w.pages;selection=w.selection;focus=w.focus;multi=w.multi;activeProject=w.project||null;
 for(const [key,value] of Object.entries(w.settings||{})){const field=$(key);if(!field)continue;if(field.tagName==='SELECT'&&!Array.from(field.options).some(o=>o.value===value))continue;field.value=value}
 draw();say(activeProject?'Gespeichertes Projekt geöffnet.':'Dokument geöffnet.');}
 }else if(view==='documents'||view==='projects')libraryUI.show(view);
 window.scrollTo(0,0);
}
function onHash(){const id=location.hash.replace(/^#\/?/,'');show(id||null)}
$('back').onclick=()=>navigate(null);document.querySelector('.brand').onclick=e=>{e.preventDefault();navigate(null)};
for(const a of document.querySelectorAll('.main-nav a'))a.onclick=e=>{e.preventDefault();navigate(a.dataset.view)};
window.addEventListener('hashchange',()=>{if(busy){location.replace(currentView&&currentView!=='home'?'#/'+currentView:'#/');return}onHash()});
window.addEventListener('beforeunload',e=>{if(pages.length||sources.length){e.preventDefault();e.returnValue=''}});
function projectMeta(record){return {id:record.id,rev:record.rev,name:record.name,parentId:record.parentId}}
const projectSettingKeys=['name','range','split-mode','chunks','image-format','image-orientation','image-margin','format','title','body'];
async function saveProject(asNew=false){
 if(busy||(!sources.length&&!pages.length))return;
 locked(true);try{
 const items=await list(),existing=asNew?null:activeProject;
 const a=await ask({title:existing?'Projekt aktualisieren':'Projekt speichern',name:existing?.name||(($('name').value.trim()||'Dokument').slice(0,120)),folders:folderOptions(items),folderId:existing?.parentId??null});
 if(!a)return;
 const data=snapshotProject(tool,sources,pages,selection,focus,multi,Object.fromEntries(projectSettingKeys.map(k=>[k,$(k).value])));
 const [record]=await write(existing?{type:'saveProject',id:existing.id,rev:existing.rev,name:a.name,parentId:a.parentId,data}:{type:'add',records:[{kind:'project',id:id(),name:a.name,parentId:a.parentId,data}]});
 activeProject=projectMeta(record);draw();say('Projekt „'+record.name+'“ lokal gespeichert.');
 }catch(e){say(storageMessage(e),true)}finally{locked(false)}
}
$('save-project').onclick=()=>saveProject(false);$('save-project-copy').onclick=()=>saveProject(true);
async function saveSource(source){
 if(busy)return;locked(true);try{
 const items=await list(),a=await ask({title:'Originaldatei speichern',name:source.name,folders:folderOptions(items)});if(!a)return;
 const [record]=await write({type:'add',records:[{kind:'document',id:id(),name:a.name,parentId:a.parentId,blob:source.file,fileKind:source.image?'image':'pdf',mime:source.file.type||''}]});
 say('Original „'+record.name+'“ in Dokumenten gespeichert.');
 }catch(e){say(storageMessage(e),true)}finally{locked(false)}
}
const libraryUI=createLibraryUI({
 download,
 onNewProject:()=>navigate('home'),
 onOpenDocument:async(item,which)=>{
  if(item.blob.size>LIMITS.bytes)throw Error('Diese Datei ist größer als das Verarbeitungslimit von 45 MB. Sie kann weiterhin heruntergeladen werden.');
  locked(true);try{
   const f=new File([item.blob],item.name,{type:item.mime||item.blob.type}),source=await inspect(f,which);
   const p=Array.from({length:source.count},(_,i)=>({kind:'source',source:0,index:i,rotation:0}));
   pendingWorkspace={tool:which,sources:[source],pages:p,selection:new Set(p.slice(0,1)),focus:p[0],multi:false,settings:{name:item.name.replace(/\.[^.]+$/,'').slice(0,80)}};
  }finally{locked(false)}navigate(which);
 },
 onOpenProject:async(item)=>{
  locked(true);let workspace;try{workspace=await restoreProject(item.data);workspace.project=projectMeta(item)}finally{locked(false)}
  pendingWorkspace=workspace;navigate(workspace.tool);
 }
});
async function ingest(files){
 if(busy||!tool)return;locked(true);let errors=[],saved=false;
 for(const f of files){try{if(sources.length>=LIMITS.files||size()+f.size>LIMITS.bytes)throw Error('Datei-/Speicherlimit erreicht.');say('Prüfe '+f.name+' …');const s=await inspect(f,tool);if(pages.length+s.count>LIMITS.pages)throw Error('Maximal 200 Seiten.');if(!saved){remember();saved=true}const source=sources.length;sources.push(s);for(let i=0;i<s.count;i++)pages.push({kind:'source',source,index:i,rotation:0});if(!focus)setOne(pages[0]);}catch(e){errors.push(f.name+': '+e.message)}}
 $('files').value='';locked(false);draw();say(errors.length?errors.join('\n'):'Dateien hinzugefügt.',!!errors.length);
}
$('drop').onclick=()=>$('files').click();$('files').onchange=e=>ingest(e.target.files);$('drop').ondragover=e=>{e.preventDefault();$('drop').classList.add('hover')};$('drop').ondragleave=()=>$('drop').classList.remove('hover');$('drop').ondrop=e=>{e.preventDefault();$('drop').classList.remove('hover');ingest(e.dataTransfer.files)};
function addPage(blank){if(busy||pages.length>=LIMITS.pages)return say('Maximal 200 Seiten.',true);remember();const p={kind:'template',format:$('format').value,title:blank?'':$('title').value,text:blank?'':$('body').value,rotation:0};pages.push(p);setOne(p);draw()}
$('template').onclick=()=>addPage(false);$('blank').onclick=()=>addPage(true);
$('clear').onclick=()=>{if((sources.length||pages.length)&&confirm('Aktuelles Dokument leeren?')){reset();say('Dokument geleert.')}};
$('multi').onclick=()=>{multi=!multi;if(!multi)setOne(focus||selectedPages()[0]||null);draw()};
$('all').onclick=()=>{multi=true;selection=new Set(pages);focus=focus||pages[0];draw()};
$('none').onclick=()=>{selection.clear();focus=null;draw()};
$('undo').onclick=()=>history(undoStack,redoStack);$('redo').onclick=()=>history(redoStack,undoStack);
function shift(direction){if(!selection.size)return;const next=moveSelected(pages,selectedPages(),direction);if(next.every((p,i)=>p===pages[i]))return;remember();pages=next;draw()}
$('left').onclick=()=>shift(-1);$('right').onclick=()=>shift(1);
function rotate(delta){if(!selection.size)return;remember();const replacements=new Map();pages=pages.map(p=>{if(!selection.has(p))return p;const copy={...p,rotation:(p.rotation+delta+360)%360};replacements.set(p,copy);return copy});focus=replacements.get(focus)||focus;selection=new Set(replacements.values());draw()}
$('rotate').onclick=()=>rotate(90);$('rotate-left').onclick=()=>rotate(-90);
$('reverse').onclick=()=>{if(pages.length<2)return;remember();pages=pages.slice().reverse();draw()};
$('dup').onclick=()=>{try{const result=duplicateSelected(pages,selectedPages());if(!result.copies.length)return;remember();pages=result.pages;selection=new Set(result.copies);focus=result.copies.at(-1);draw()}catch(e){say(e.message,true)}};
$('remove').onclick=()=>{if(!selection.size)return;const i=Math.max(0,pages.indexOf(focus));remember();pages=pages.filter(p=>!selection.has(p));setOne(pages[Math.min(i,pages.length-1)]||null);draw()};
for(const id of ['image-format','image-orientation','image-margin'])$(id).onchange=()=>{clearPreview();say('Bildeinstellungen aktualisiert.')};
$('split-mode').onchange=()=>{splitUI();say('')};
$('use-selected').onclick=()=>{$('range').value=pages.flatMap((p,i)=>selection.has(p)?[i+1]:[]).join(', ');say('Auswahl in Seitenbereich übernommen.')};
$('preview').onclick=async()=>{if(busy||!focus)return;locked(true);say('Vorschau wird erstellt …');const token=++previewToken;try{const bytes=await build(sources,[focus],{imageLayout:imageLayout()});if(token!==previewToken)return;await render(bytes,$('thumb'));if(token===previewToken){$('preview-wrap').hidden=false;say('Vorschau bereit.')}}catch(e){say('Vorschau: '+e.message,true)}finally{locked(false)}};
function filename(){return $('name').value.trim().replace(/[\\/:*?"<>|\x00-\x1f]/g,'_').replace(/\.(pdf|zip)$/i,'')||'Dokument'}
function download(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000)}
async function prepareExport(){
 const mode=tool==='split'?$('split-mode').value:'range',name=filename(),opts={imageLayout:imageLayout()};
 if(mode==='range'){
 if(tool==='split'&&!$('range').value.trim())throw Error('Bitte einen Seitenbereich angeben.');const items=range($('range').value,pages);const bytes=await build(sources,items,opts);
 return {entries:[{name:name+'.pdf',bytes}],isZip:false,name,number:items.length};
 }
 const groups=splitPlan(pages,mode,mode==='chunks'?$('chunks').value:$('range').value,range),entries=[];let total=0;
 for(let i=0;i<groups.length;i++){
 say('Erstelle PDF '+(i+1)+' von '+groups.length+' …');const bytes=await build(sources,groups[i],opts);total+=bytes.length;if(total>LIMITS.output)throw Error('Das Ergebnis wäre zu groß. Bitte weniger Seiten auswählen.');entries.push({name:name+'_'+String(i+1).padStart(3,'0')+'.pdf',bytes});
 }
 return {entries,isZip:true,name,number:entries.length};
}
$('export').onclick=async()=>{
 if(busy||!pages.length)return;locked(true);say('PDF wird erstellt …');try{
 const output=await prepareExport();
 if(output.isZip){download(createZip(output.entries,LIMITS.output),output.name+'.zip');say(output.number+' PDF-Datei(en) im ZIP exportiert.')}
 else{const [entry]=output.entries;download(new Blob([entry.bytes],{type:'application/pdf'}),entry.name);say(output.number+' Seite(n) exportiert.')}
 }catch(e){say(e.message,true)}finally{locked(false)}
};
$('save-document').onclick=async()=>{
 if(busy||!pages.length)return;locked(true);
 try{
 const items=await list(),a=await ask({title:'PDF in Dokumenten speichern',help:'Bearbeitete Dateien werden als neue PDFs gespeichert. Bei Aufteilung werden die einzelnen PDFs abgelegt.',folders:folderOptions(items)});if(!a)return;
 say('PDF wird erstellt …');const result=await prepareExport();
 const records=result.entries.map(e=>({kind:'document',id:id(),parentId:a.parentId,name:e.name,blob:new Blob([e.bytes],{type:'application/pdf'}),fileKind:'pdf',mime:'application/pdf'}));
 await write({type:'add',records});say(records.length+' PDF-Datei(en) in Dokumenten gespeichert.');
 }catch(e){say(storageMessage(e),true)}finally{locked(false)}
};
draw();onHash();
