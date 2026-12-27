import {ROOT,id,cleanName,folderTrail,folderOptions,list,write,usage,storageMessage} from './library-store.js';
import {LIMITS,inspect} from './pdf-engine.js';
const $=i=>document.getElementById(i);
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e};
const mb=n=>(n/1024/1024).toFixed(1)+' MB';
const date=n=>new Date(n).toLocaleDateString('de-DE',{day:'2-digit',month:'2-digit',year:'numeric'});
let dialogActive=false;
export function ask({title,help='',name,folders,folderId=null,tools,tool,submit='Speichern'}){
 if(dialogActive)return Promise.reject(Error('Es ist bereits ein Eingabefenster geöffnet.'));
 const dialog=$('entry-dialog'),form=$('entry-form'),nameField=$('entry-name'),folderField=$('entry-folder'),toolField=$('entry-tool');
 $('entry-title').textContent=title;$('entry-help').textContent=help;$('entry-help').hidden=!help;$('entry-submit').textContent=submit;
 $('entry-name-label').hidden=name===undefined;nameField.required=name!==undefined;nameField.value=name??'';
 $('entry-folder-label').hidden=!folders;folderField.replaceChildren();
 for(const x of folders||[]){const o=el('option','',x.label);o.value=x.id??'';folderField.append(o)}
 folderField.value=folderId??'';if(folderField.selectedIndex<0)folderField.value='';
 $('entry-tool-label').hidden=!tools;toolField.replaceChildren();
 for(const x of tools||[]){const o=el('option','',x.label);o.value=x.id;toolField.append(o)}if(tool)toolField.value=tool;
 dialogActive=true;return new Promise((resolve,reject)=>{
  let result=null;form.onsubmit=e=>{e.preventDefault();try{result={name:name===undefined?undefined:cleanName(nameField.value),parentId:folderField.value||null,tool:toolField.value||null};dialog.close();}catch(err){nameField.setCustomValidity(err.message);nameField.reportValidity()}};
  nameField.oninput=()=>nameField.setCustomValidity('');nameField.setCustomValidity('');
  $('entry-cancel').onclick=()=>dialog.close();
  dialog.onclose=()=>{dialogActive=false;form.onsubmit=null;resolve(result)};
  try{dialog.showModal();if(name!==undefined){nameField.focus();nameField.select()}}catch(e){dialogActive=false;reject(e)}
 });
}
const pdfTools=[{id:'merge',label:'Zusammenfügen / Seiten bearbeiten'},{id:'split',label:'Aufteilen'},{id:'sort',label:'Sortieren'},{id:'rotate',label:'Drehen'},{id:'remove',label:'Seiten löschen'},{id:'duplicate',label:'Duplizieren'},{id:'text',label:'Text- und Leerseiten'},{id:'add-text',label:'Text hinzufügen'},{id:'numbers',label:'Seitenzahlen'},{id:'header',label:'Kopf- und Fußzeilen'},{id:'watermark',label:'Wasserzeichen'},{id:'forms',label:'Formulare ausfüllen'},{id:'signature',label:'Unterschrift einfügen'},{id:'contents',label:'Inhaltsverzeichnis'}];
const imageTools=[{id:'images',label:'Bilder zu PDF'},{id:'merge',label:'Zusammenfügen'}];
export function createLibraryUI({onOpenDocument,onOpenProject,onNewProject,download}){
 let items=[],folder=ROOT,mode='documents',busy=false,request=0;
 const setStatus=(s,error=false)=>{$('library-status').textContent=s;$('library-status').classList.toggle('error',error)};
 const btn=(label,action,cls='')=>{const b=el('button',cls,label);b.disabled=busy;b.onclick=action;return b};
 function render(){
  const target=mode==='documents'?'document':'project';$('library-title').textContent=mode==='documents'?'Dokumente':'Projekte';
  $('library-description').textContent=mode==='documents'?'Dateien organisieren und mit einem PDF-Werkzeug öffnen.':'Gespeicherte Bearbeitungen fortsetzen.';
  $('add-document').hidden=mode!=='documents';$('new-project').hidden=mode!=='projects';
  for(const k of ['new-folder','add-document','new-project','library-search'])$(k).disabled=busy;
  if(folder!==null&&!items.some(i=>i.kind==='folder'&&i.id===folder))folder=ROOT;
  const path=folderTrail(items,folder),crumb=$('breadcrumbs');crumb.replaceChildren(btn('Übersicht',()=>setFolder(ROOT)));
  for(const f of path){crumb.append(el('span','','/'),btn(f.name,()=>setFolder(f.id)))}
  const query=$('library-search').value.trim().toLocaleLowerCase('de');
  const current=items.filter(i=>i.parentId===folder&&(i.kind==='folder'||i.kind===target)&&(!query||i.name.toLocaleLowerCase('de').includes(query))).sort((a,b)=>(a.kind==='folder'?0:1)-(b.kind==='folder'?0:1)||a.name.localeCompare(b.name,'de'));
  $('library-list').replaceChildren();$('library-empty').hidden=current.length>0;
  $('library-empty').querySelector('strong').textContent=query?'Keine passenden Einträge.':'Dieser Ordner ist leer.';
  for(const item of current){
   const row=el('div','library-row'),main=btn('',()=>openItem(item),'library-item');
   const icon=el('span','library-icon',item.kind==='folder'?'▱':item.kind==='document'?(item.fileKind==='image'?'▧':'PDF'):'▤');icon.setAttribute('aria-hidden','true');
   const text=el('span','library-text');text.append(el('span','library-name',item.name));
   const meta=item.kind==='folder'?items.filter(x=>x.parentId===item.id).length+' Einträge':item.kind==='document'?mb(item.blob.size)+' · '+date(item.updatedAt):(item.data?.pages?.length||0)+' Seite(n) · '+date(item.updatedAt);
   text.append(el('span','library-meta',meta));main.append(icon,text);
   const actions=el('div','item-actions');if(item.kind==='document')actions.append(btn('Herunterladen',()=>download(item.blob,item.name)));
   actions.append(btn('Umbenennen',()=>rename(item)),btn('Verschieben',()=>move(item)),btn('Löschen',()=>remove(item),'danger'));row.append(main,actions);$('library-list').append(row);
  }
  $('storage-usage').textContent=items.length?mb(usage(items))+' Dokument- und Projektdateien im Browser gespeichert.':'';
 }
 function setFolder(value){if(busy)return;folder=value;$('library-search').value='';setStatus('');render()}
 async function load(){const token=++request;try{const data=await list();if(token===request){items=data;render()}}catch(e){if(token===request){setStatus(storageMessage(e),true);render()}}}
 async function run(fn){if(busy)return;busy=true;render();try{await fn();await load()}catch(e){setStatus(storageMessage(e),true)}finally{busy=false;render()}}
 async function openItem(item){
  if(item.kind==='folder'){setFolder(item.id);return}
  if(item.kind==='project'){await run(()=>onOpenProject(item));return}
  try{const a=await ask({title:'Dokument öffnen',tools:item.fileKind==='image'?imageTools:pdfTools,submit:'Öffnen'});if(a)await run(()=>onOpenDocument(item,a.tool))}catch(e){setStatus(storageMessage(e),true)}
 }
 async function rename(item){try{const a=await ask({title:'Umbenennen',name:item.name});if(a)await run(async()=>{await write({type:'rename',id:item.id,rev:item.rev,name:a.name});setStatus('Name geändert.')})}catch(e){setStatus(storageMessage(e),true)}}
 async function move(item){try{const a=await ask({title:'Verschieben',folders:folderOptions(items,item.kind==='folder'?item.id:null),folderId:item.parentId,submit:'Verschieben'});if(a)await run(async()=>{await write({type:'move',id:item.id,rev:item.rev,parentId:a.parentId});setStatus('Eintrag verschoben.')})}catch(e){setStatus(storageMessage(e),true)}}
 async function remove(item){if(!confirm('„'+item.name+'“ dauerhaft löschen?'))return;await run(async()=>{await write({type:'delete',id:item.id,rev:item.rev});setStatus('Eintrag gelöscht.')})}
 $('new-folder').onclick=async()=>{try{const a=await ask({title:'Neuer Ordner',name:'',submit:'Erstellen'});if(a)await run(async()=>{await write({type:'add',records:[{kind:'folder',id:id(),name:a.name,parentId:folder}]});setStatus('Ordner erstellt.')})}catch(e){setStatus(storageMessage(e),true)}};
 $('add-document').onclick=()=>$('library-files').click();
 $('new-project').onclick=()=>onNewProject();
 $('library-search').oninput=render;
 $('library-files').onchange=()=>{
  const files=Array.from($('library-files').files),targetFolder=folder;$('library-files').value='';
  if(!files.length)return;
  run(async()=>{const records=[],errors=[];
   if(files.length>LIMITS.files)throw Error('Bitte maximal 32 Dateien auf einmal auswählen.');
   for(const f of files){try{if(f.size>LIMITS.bytes)throw Error('Maximal 45 MB für eine Quelldatei.');const s=await inspect(f,'merge');records.push({kind:'document',id:id(),name:f.name,parentId:targetFolder,blob:f,fileKind:s.image?'image':'pdf',mime:f.type||''});}catch(e){errors.push(f.name+': '+e.message)}}
   if(records.length)await write({type:'add',records});setStatus((records.length?records.length+' Datei(en) gespeichert.':'')+(errors.length?'\n'+errors.join('\n'):''),!!errors.length);
  });
 };
 return {show(view){mode=view;folder=ROOT;$('library-search').value='';setStatus('');render();return load()},folder:()=>folder,refresh:load};
}
