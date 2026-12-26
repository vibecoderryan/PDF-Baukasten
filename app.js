import {LIMITS,inspect,build,range,render,validateDesign} from './pdf-engine.js';
import {id,list,write,folderOptions,storageMessage} from './library-store.js';
import {snapshotProject,restoreProject} from './project-state.js';
import {ask,createLibraryUI} from './library-ui.js';
import {applyOverlay,removeOverlays} from './pdf-design.js';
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
 {title:'Gestaltung',items:[['add-text','Text hinzufügen','T','Text an frei wählbaren Positionen auf vorhandenen Seiten platzieren.'],['numbers','Seitenzahlen','#','PDF-Seiten nach gewähltem Format und Position automatisch nummerieren.'],['header','Kopf- und Fußzeilen','≡','Wiederkehrende Texte am oberen und unteren Seitenrand einfügen.'],['watermark','Wasserzeichen','◈','Ein transparentes Text-Wasserzeichen auf Seiten platzieren.']]},
 {title:'In späteren Updates',planned:true,items:[['word','Word zu PDF','W'],['excel','Excel zu PDF','X'],['compress','Komprimieren','↘'],['signature','Unterschriften','✎'],['forms','Formulare','☑'],['search','Durchsuchen','⌕'],['contents','Inhaltsverzeichnis','☷'],['redact','Schwärzen','■']]}
];
const available=groups.filter(g=>!g.planned).flatMap(g=>g.items);
const designTools=new Set(['add-text','numbers','header','watermark']);
const designDefaults={'design-text':'','design-x':'10','design-y':'10','design-font':'regular','design-size':'12','design-color':'#202020','design-align':'left','design-scope':'selected','design-range':'','number-format':'number','number-start':'1','number-position':'bottom','number-margin':'10','header-text':'','footer-text':'','header-margin':'10','watermark-text':'','watermark-angle':'35','watermark-opacity':'20'};
let sources=[],pages=[],selection=new Set(),focus=null,multi=false,busy=false,tool=null,previewToken=0,undoStack=[],redoStack=[],currentView=null,activeProject=null,pendingWorkspace=null,switchTarget=null;
function element(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e}
for(const group of groups){const section=element('section','group');section.append(element('h2','',group.title));const tiles=element('div','tiles');
 for(const [id,title,icon] of group.items){const tile=element(group.planned?'div':'button','tile'+(group.planned?' planned':''));const mark=element('span','tile-icon',icon);mark.setAttribute('aria-hidden','true');const label=element('span','tile-title',title);if(group.planned)label.append(element('small','','Geplant'));else{tile.type='button';tile.dataset.tool=id;tile.addEventListener('click',()=>navigate(id));}tile.append(mark,label);tiles.append(tile);}section.append(tiles);$('tools').append(section);
}
for(const [id,title] of available){const option=element('option','',title);option.value=id;$('tool-switch').append(option)}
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
 $('tool-switch').disabled=busy;$('export').disabled=busy||pages.length===0;$('save-document').disabled=busy||pages.length===0;$('save-project').disabled=busy||(!pages.length&&!sources.length);$('save-project-copy').disabled=$('save-project').disabled;$('all').disabled=busy||!pages.length||selected.length===pages.length;$('none').disabled=busy||!has;
 $('undo').disabled=busy||!undoStack.length;$('redo').disabled=busy||!redoStack.length;
 for(const b of document.querySelectorAll('#sources button,#pages button,#overlay-list button'))b.disabled=busy;
 for(const field of $('design-panel').querySelectorAll('input,textarea,select,button'))field.disabled=busy;
 $('design-apply').disabled=busy||!pages.length;$('design-remove-kind').disabled=busy||!pages.length;
}
function clearPreview(){previewToken++;$('preview-wrap').hidden=true;$('thumb').width=1;$('thumb').height=1;$('position-marker').hidden=true}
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
 $('image-format').value='A4';$('image-orientation').value='auto';$('image-margin').value='6.35';for(const [key,value] of Object.entries(designDefaults))$(key).value=value;designPreset();say('');draw();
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
 b.append(element('span','num','Seite '+(i+1)),icon,label,element('small','',p.kind==='template'?p.format:'Originalseite '+(p.index+1)));if(p.overlays?.length)b.append(element('small','design-mark',p.overlays.length+' Gestaltung(en)'));
 b.onclick=e=>{if(busy)return;if(multi||e.ctrlKey||e.metaKey||e.shiftKey){if(e.shiftKey&&focus&&pages.includes(focus)){const a=pages.indexOf(focus);for(let n=Math.min(a,i);n<=Math.max(a,i);n++)selection.add(pages[n]);focus=p;}else if(selection.has(p)){selection.delete(p);if(focus===p)focus=selectedPages()[0]||null;}else{selection.add(p);focus=p;}multi=true;}else setOne(p);draw()};
 b.ondragstart=e=>{if(busy){e.preventDefault();return}if(!selection.has(p)){setOne(p)}e.dataTransfer.setData('text/plain',String(i));};
 b.ondragend=()=>{if(!busy)draw()};b.ondragover=e=>e.preventDefault();b.ondrop=e=>{e.preventDefault();const raw=e.dataTransfer.getData('text/plain'),n=Number(raw);if(busy||!raw||!Number.isInteger(n)||n<0||n>=pages.length)return;if(!selection.has(pages[n]))setOne(pages[n]);if(selection.has(p))return;remember();pages=moveBlock(pages,selectedPages(),p);draw()};
 $('pages').append(b);
 });
 $('detail').hidden=pages.length===0;$('selected').textContent=selection.size>1?selection.size+' Seiten ausgewählt':focus?'Seite '+(pages.indexOf(focus)+1):'Keine Seite ausgewählt';
 splitUI();drawDesignUI();controls();
}
function navigate(id){if(!busy)location.hash=id&&id!=='home'?'#/'+id:'#/'}
function show(id){
 const data=available.find(x=>x[0]===id),view=data?id:['documents','projects'].includes(id)?id:'home';
 if(view===currentView&&!pendingWorkspace)return;
 const retain=!!(tool&&data&&switchTarget===view);switchTarget=null;
 if(!retain&&tool&&(pages.length||sources.length)&&!confirm('Arbeitsbereich verlassen? Nicht gespeicherte Änderungen gehen verloren.')){location.replace('#/'+tool);pendingWorkspace=null;return}
 currentView=view;tool=data?view:null;if(!retain)reset();else designPreset();$('home').hidden=view!=='home';$('work').hidden=!tool;$('library-view').hidden=!['documents','projects'].includes(view);
 for(const a of document.querySelectorAll('.main-nav a')){if(a.dataset.view===(tool?'home':view))a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')}
 if(tool){
 $('tool-title').textContent=data[1];$('tool-description').textContent=data[3];$('tool-switch').value=tool;
 const imageOnly=tool==='images', mixed=tool==='merge';$('files').accept=imageOnly?'.jpg,.jpeg,.png,.webp':mixed?'.pdf,.jpg,.jpeg,.png,.webp':'.pdf';
 $('file-types').textContent=imageOnly?'JPG, PNG, WEBP':mixed?'PDF, JPG, PNG, WEBP':'PDF';$('templates').open=tool==='text';$('image-layout').open=imageOnly;
 if(pendingWorkspace&&pendingWorkspace.tool===tool){const w=pendingWorkspace;pendingWorkspace=null;sources=w.sources;pages=w.pages;selection=w.selection;focus=w.focus;multi=w.multi;activeProject=w.project||null;
 for(const [key,value] of Object.entries(w.settings||{})){const field=$(key);if(!field)continue;if(field.tagName==='SELECT'&&!Array.from(field.options).some(o=>o.value===value))continue;field.value=value}
 draw();say(activeProject?'Gespeichertes Projekt geöffnet.':'Dokument geöffnet.');}else if(retain){draw();say('Werkzeug gewechselt. Dokument bleibt erhalten.');}
 }else if(view==='documents'||view==='projects')libraryUI.show(view);
 window.scrollTo(0,0);
}
function onHash(){const id=location.hash.replace(/^#\/?/,'');show(id||null)}
$('tool-switch').onchange=()=>{const next=$('tool-switch').value;if(next&&next!==tool){switchTarget=next;navigate(next)}};
$('back').onclick=()=>navigate(null);document.querySelector('.brand').onclick=e=>{e.preventDefault();navigate(null)};
for(const a of document.querySelectorAll('.main-nav a'))a.onclick=e=>{e.preventDefault();navigate(a.dataset.view)};
window.addEventListener('hashchange',()=>{if(busy){location.replace(currentView&&currentView!=='home'?'#/'+currentView:'#/');return}onHash()});
window.addEventListener('beforeunload',e=>{if(pages.length||sources.length){e.preventDefault();e.returnValue=''}});
function projectMeta(record){return {id:record.id,rev:record.rev,name:record.name,parentId:record.parentId}}
const projectSettingKeys=['name','range','split-mode','chunks','image-format','image-orientation','image-margin','format','title','body',...Object.keys(designDefaults)];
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
$('preview').onclick=async()=>{if(busy||!focus)return;locked(true);say('Vorschau wird erstellt …');const token=++previewToken;try{const bytes=await build(sources,[focus],{imageLayout:imageLayout(),pageOffset:pages.indexOf(focus),pageTotal:pages.length});if(token!==previewToken)return;await render(bytes,$('thumb'));if(token===previewToken){$('preview-wrap').hidden=false;positionMarker();say('Vorschau bereit.')}}catch(e){say('Vorschau: '+e.message,true)}finally{locked(false)}};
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
function designPreset(){
 if(!designTools.has(tool))return;
 $('design-size').value=tool==='watermark'?'42':'12';$('design-align').value=tool==='numbers'?'center':'left';$('design-scope').value=tool==='add-text'?'selected':'all';
}
function designTargets(){
 const scope=$('design-scope').value;
 if(scope==='all')return pages.slice();
 if(scope==='range'){if(!$('design-range').value.trim())throw Error('Bitte einen Seitenbereich angeben.');return [...new Set(range($('design-range').value,pages))]}
 return selectedPages();
}
function designSpec(){
 const common={id:id(),kind:tool,font:$('design-font').value,size:Number($('design-size').value),color:$('design-color').value,align:$('design-align').value};
 if(tool==='add-text')return {...common,text:$('design-text').value,x:Number($('design-x').value),y:Number($('design-y').value)};
 if(tool==='numbers')return {...common,start:Number($('number-start').value),format:$('number-format').value,position:$('number-position').value,margin:Number($('number-margin').value)};
 if(tool==='header')return {...common,header:$('header-text').value,footer:$('footer-text').value,margin:Number($('header-margin').value)};
 return {...common,text:$('watermark-text').value,angle:Number($('watermark-angle').value),opacity:Number($('watermark-opacity').value)/100};
}
const overlayName=o=>o.kind==='add-text'?'Text: '+o.text.replace(/\s+/g,' ').slice(0,55):o.kind==='numbers'?'Seitenzahlen':o.kind==='header'?'Kopf-/Fußzeilen':'Wasserzeichen: '+o.text.slice(0,55);
function drawDesignUI(){
 const active=designTools.has(tool);$('design-panel').hidden=!active;$('design-text-fields').hidden=tool!=='add-text';$('design-numbers-fields').hidden=tool!=='numbers';$('design-header-fields').hidden=tool!=='header';$('design-watermark-fields').hidden=tool!=='watermark';
 $('design-align-label').hidden=tool==='watermark';$('design-range-label').hidden=$('design-scope').value!=='range';
 $('overlay-panel').hidden=!focus?.overlays?.length;$('overlay-list').replaceChildren();
 for(const o of focus?.overlays||[]){const row=element('div','overlay-row'),label=element('span','',overlayName(o)),remove=element('button','danger','Entfernen');remove.type='button';remove.onclick=()=>deleteDesign([focus],x=>x.id===o.id);row.append(label,remove);$('overlay-list').append(row)}
 document.querySelector('.canvas-stage').classList.toggle('picking',tool==='add-text');
}
function positionMarker(){
 const marker=$('position-marker'),x=Number($('design-x').value),y=Number($('design-y').value);
 marker.hidden=tool!=='add-text'||$('preview-wrap').hidden||!Number.isFinite(x)||!Number.isFinite(y)||x<0||x>100||y<0||y>100;
 if(!marker.hidden){marker.style.left=x+'%';marker.style.top=y+'%'}
}
$('design-scope').onchange=()=>{$('design-range-label').hidden=$('design-scope').value!=='range'};
$('design-x').oninput=positionMarker;$('design-y').oninput=positionMarker;
$('thumb').onclick=e=>{if(tool!=='add-text'||busy||$('preview-wrap').hidden)return;const rect=$('thumb').getBoundingClientRect();$('design-x').value=Math.max(0,Math.min(100,Math.round((e.clientX-rect.left)/rect.width*100)));$('design-y').value=Math.max(0,Math.min(100,Math.round((e.clientY-rect.top)/rect.height*100)));positionMarker();say('Textposition gewählt. Mit Übernehmen einfügen.')};
function updateReplacements(result){selection=new Set([...selection].map(p=>result.replacements.get(p)||p));focus=result.replacements.get(focus)||focus;pages=result.pages}
function deleteDesign(targets,predicate){
 if(busy)return;try{const result=removeOverlays(pages,targets,predicate);if(!result.replacements.size){say('Keine passende Gestaltung vorhanden.');return}remember();updateReplacements(result);draw();say('Gestaltung entfernt.')}catch(e){say(e.message,true)}
}
$('design-remove-kind').onclick=()=>{try{deleteDesign(designTargets(),x=>x.kind===tool)}catch(e){say(e.message,true)}};
$('design-apply').onclick=async()=>{
 if(busy||!designTools.has(tool))return;locked(true);let applied=false;
 try{
 const targets=designTargets(),result=applyOverlay(pages,targets,designSpec()),indices=pages.flatMap((p,i)=>result.replacements.has(p)?[i]:[]);
 say('Gestaltung wird geprüft …');await validateDesign(sources,result.pages,indices,{imageLayout:imageLayout()});
 const target=targets.includes(focus)?focus:targets[0],newFocus=result.replacements.get(target),index=result.pages.indexOf(newFocus);
 const bytes=await build(sources,[newFocus],{imageLayout:imageLayout(),pageOffset:index,pageTotal:pages.length});
 remember();updateReplacements(result);selection=new Set(targets.map(p=>result.replacements.get(p)));focus=newFocus;multi=selection.size>1;draw();applied=true;
 const token=++previewToken;await render(bytes,$('thumb'));if(token===previewToken){$('preview-wrap').hidden=false;positionMarker()}
 say(indices.length+' Seite(n) gestaltet.');
 }catch(e){say((applied?'Gestaltung übernommen. Vorschau: ':'')+e.message,true)}finally{locked(false)}
};
draw();onHash();
