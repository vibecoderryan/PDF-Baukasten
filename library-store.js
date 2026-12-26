/* IndexedDB storage adapter. All mutations are validated in the same transaction. */
const DB_NAME='pdf-baukasten-library',STORE='items',VERSION=1;
export const ROOT=null;
export const id=()=>crypto.randomUUID?crypto.randomUUID():Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
export function cleanName(value){const s=String(value??'').trim();if(!s||s.length>120||/[\x00-\x1f\x7f/\\]/.test(s))throw Error('Bitte einen gültigen Namen (max. 120 Zeichen, ohne Schrägstriche) eingeben.');return s}
export function folderTrail(items,folderId){
 const byId=new Map(items.filter(i=>i.kind==='folder').map(i=>[i.id,i])),trail=[],seen=new Set();let cur=folderId;
 while(cur!==null){if(seen.has(cur)||!byId.has(cur))throw Error('Ordnerstruktur ist ungültig.');seen.add(cur);const f=byId.get(cur);trail.unshift(f);cur=f.parentId;}
 return trail;
}
function existsFolder(items,folderId){if(folderId!==null&&!items.some(i=>i.id===folderId&&i.kind==='folder'))throw Error('Der Zielordner wurde nicht gefunden.')}
export function folderOptions(items,exclude=null){
 const folders=items.filter(i=>i.kind==='folder'),options=[{id:null,label:'Hauptverzeichnis'}];
 for(const f of folders){let t;try{t=folderTrail(items,f.id)}catch{continue}if(t.some(x=>x.id===exclude))continue;options.push({id:f.id,label:t.map(x=>x.name).join(' / ')})}
 return [options[0],...options.slice(1).sort((a,b)=>a.label.localeCompare(b.label,'de'))];
}
function uniqueName(items,record){
 const peers=items.filter(i=>i.parentId===record.parentId&&i.kind===record.kind&&i.id!==record.id);
 const used=new Set(peers.map(i=>i.name.toLocaleLowerCase('de')));
 if(!used.has(record.name.toLocaleLowerCase('de')))return record.name;
 if(record.kind==='folder')throw Error('In diesem Ordner gibt es bereits einen Ordner mit diesem Namen.');
 const m=record.kind==='document'?record.name.match(/^(.*?)(\.[a-z0-9]{1,10})$/i):null,base=m?m[1]:record.name,ext=m?m[2]:'';
 let n=2,out;do{const suffix=' ('+n+++')';out=base.slice(0,120-ext.length-suffix.length)+suffix+ext}while(used.has(out.toLocaleLowerCase('de')));return out;
}
export function mutate(items,action,now=Date.now()){
 const all=items.slice(),puts=[],deletes=[];
 const get=key=>{const r=all.find(i=>i.id===key);if(!r)throw Error('Der Eintrag wurde nicht gefunden.');return r};
 const commit=r=>{const i=all.findIndex(x=>x.id===r.id);if(i<0)all.push(r);else all[i]=r;puts.push(r);return r};
 const parent=action.parentId===undefined?null:action.parentId;
 if(action.type==='add'){
  if(!Array.isArray(action.records)||!action.records.length)throw Error('Keine Einträge ausgewählt.');
  for(const entry of action.records){
   if(!['folder','document','project'].includes(entry.kind)||!entry.id||all.some(x=>x.id===entry.id))throw Error('Ungültiger Eintrag.');
   const folder=entry.parentId??null;existsFolder(all,folder);
   if(entry.kind==='document'&&(!(entry.blob instanceof Blob)||entry.blob.size===0))throw Error('Dokument enthält keine Daten.');
   if(entry.kind==='project'&&!entry.data)throw Error('Projekt enthält keine Daten.');
   const r={...entry,name:cleanName(entry.name),parentId:folder,createdAt:now,updatedAt:now,rev:1};
   r.name=uniqueName(all,r);commit(r);
  }
 }else if(action.type==='rename'||action.type==='move'||action.type==='saveProject'){
  const old=get(action.id);if(action.rev!==undefined&&old.rev!==action.rev)throw Error('Der Eintrag wurde zwischenzeitlich geändert. Bitte neu öffnen oder als Kopie speichern.');
  const r={...old,updatedAt:now,rev:old.rev+1};
  if(action.type==='rename')r.name=cleanName(action.name);
  if(action.type==='move'||action.type==='saveProject'){
   existsFolder(all,parent);if(old.kind==='folder'&&folderTrail(all,parent).some(f=>f.id===old.id))throw Error('Ein Ordner kann nicht in sich selbst verschoben werden.');
   r.parentId=parent;
  }
  if(action.type==='saveProject'){if(old.kind!=='project'||!action.data)throw Error('Ungültiges Projekt.');r.data=action.data;r.name=cleanName(action.name);}
  r.name=uniqueName(all,r);commit(r);
 }else if(action.type==='delete'){
  const old=get(action.id);if(action.rev!==undefined&&old.rev!==action.rev)throw Error('Der Eintrag wurde geändert. Bitte die Liste neu laden.');
  if(old.kind==='folder'&&all.some(i=>i.parentId===old.id))throw Error('Der Ordner ist nicht leer. Verschiebe oder lösche zuerst seine Inhalte.');
  deletes.push(old.id);
 }else throw Error('Unbekannte Aktion.');
 return {puts,deletes,items:all.filter(i=>!deletes.includes(i.id))};
}
let connection=null;
function open(){
 if(connection)return connection;
 connection=new Promise((resolve,reject)=>{
  if(!globalThis.indexedDB){reject(Error('Lokaler Browserspeicher ist nicht verfügbar.'));return;}
  const req=indexedDB.open(DB_NAME,VERSION);
  req.onupgradeneeded=()=>{const db=req.result;if(!db.objectStoreNames.contains(STORE))db.createObjectStore(STORE,{keyPath:'id'});};
  req.onsuccess=()=>{const db=req.result;db.onversionchange=()=>{db.close();connection=null};resolve(db)};
  req.onerror=()=>reject(req.error||Error('Lokaler Speicher konnte nicht geöffnet werden.'));
  req.onblocked=()=>reject(Error('Bitte andere geöffnete PDF-Baukasten-Tabs schließen und neu versuchen.'));
 });
 connection.catch(()=>{connection=null});return connection;
}
export async function list(){
 const db=await open();return new Promise((resolve,reject)=>{
  const t=db.transaction(STORE,'readonly'),request=t.objectStore(STORE).getAll();let result;
  request.onsuccess=()=>{result=request.result};t.oncomplete=()=>resolve(result||[]);t.onerror=t.onabort=()=>reject(t.error||Error('Daten konnten nicht gelesen werden.'));
 });
}
export async function write(action){
 const db=await open();return new Promise((resolve,reject)=>{
  const tx=db.transaction(STORE,'readwrite'),store=tx.objectStore(STORE),req=store.getAll();let result,problem;
  req.onsuccess=()=>{try{result=mutate(req.result,action);for(const r of result.puts)store.put(r);for(const key of result.deletes)store.delete(key);}catch(e){problem=e;tx.abort();}};
  tx.oncomplete=()=>resolve(result?.puts||[]);
  tx.onabort=tx.onerror=()=>reject(problem||tx.error||Error('Änderung konnte nicht gespeichert werden.'));
 });
}
export function usage(items){return items.reduce((sum,i)=>sum+(i.kind==='document'?i.blob?.size||0:i.kind==='project'?(i.data?.sources||[]).reduce((n,s)=>n+(s.blob?.size||0),0):0),0)}
export function storageMessage(error){if(error?.name==='QuotaExceededError')return 'Der Browserspeicher ist voll. Exportiere wichtige Dokumente und lösche nicht benötigte Einträge.';return error?.message||'Lokaler Speicher konnte nicht verwendet werden.'}
