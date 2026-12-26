import {LIMITS,inspect,build,range,render} from './pdf-engine.js';
const $=id=>document.getElementById(id);
const groups=[
 {title:'Seitenverwaltung',items:[
 ['merge','Zusammenfügen','▤','Mehrere PDFs und Bilder zu einem Dokument kombinieren.'],
 ['split','Aufteilen','✂','Bestimmte Seiten eines PDFs als neue Datei speichern.'],
 ['sort','Sortieren','↕','Seiten in die gewünschte Reihenfolge bringen.'],
 ['rotate','Drehen','↻','Einzelne PDF-Seiten in 90°-Schritten drehen.'],
 ['remove','Seiten löschen','−','Nicht benötigte Seiten entfernen.'],
 ['duplicate','Duplizieren','⧉','Einzelne Seiten vervielfältigen.']]},
 {title:'Konvertierung',items:[['images','Bilder zu PDF','▧','JPG-, PNG- und WEBP-Bilder auf PDF-Seiten platzieren.']]},
 {title:'Eigene Seiten',items:[['text','Text- und Leerseiten','T','Neue Text- und Leerseiten im Format A4 oder A5 erstellen.']]},
 {title:'In späteren Updates',planned:true,items:[['word','Word zu PDF','W'],['excel','Excel zu PDF','X'],['compress','Komprimieren','↘'],['add-text','Text hinzufügen','T'],['numbers','Seitenzahlen','#'],['header','Kopf- und Fußzeilen','≡'],['watermark','Wasserzeichen','◈'],['signature','Unterschriften','✎'],['forms','Formulare','☑'],['search','Durchsuchen','⌕'],['contents','Inhaltsverzeichnis','☷'],['redact','Schwärzen','■'],['documents','Dokumente & Ordner','▱'],['projects','Projekte speichern','□']]}
];
const available=groups.filter(g=>!g.planned).flatMap(g=>g.items);
let sources=[],pages=[],selected=-1,busy=false,tool=null,previewToken=0;
function element(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e}
for(const group of groups){const section=element('section','group');section.append(element('h2','',group.title));const tiles=element('div','tiles');
 for(const [id,title,icon] of group.items){const tile=element(group.planned?'div':'button','tile'+(group.planned?' planned':''));const mark=element('span','tile-icon',icon);mark.setAttribute('aria-hidden','true');const label=element('span','tile-title',title);if(group.planned)label.append(element('small','','Geplant'));else{tile.type='button';tile.dataset.tool=id;tile.addEventListener('click',()=>navigate(id));}tile.append(mark,label);tiles.append(tile);}section.append(tiles);$('tools').append(section);
}
function say(msg,error=false){$('status').textContent=msg;$('status').classList.toggle('error',error)}
function locked(v){busy=v;controls()}
function controls(){
 for(const id of ['drop','clear','template','blank','back','format','title','body','name','range'])$(id).disabled=busy;
 for(const id of ['preview','left','right','rotate','dup','remove'])$(id).disabled=busy||selected<0;
 $('left').disabled=busy||selected<=0;$('right').disabled=busy||selected<0||selected>=pages.length-1;$('dup').disabled=busy||selected<0||pages.length>=LIMITS.pages;$('export').disabled=busy||pages.length===0;
 for(const b of document.querySelectorAll('#sources button,#pages button'))b.disabled=busy;
}
function clearPreview(){previewToken++;$('preview-wrap').hidden=true;$('thumb').width=1;$('thumb').height=1}
const size=()=>sources.reduce((sum,s)=>sum+s.size,0);
function reset(){sources=[];pages=[];selected=-1;$('title').value='';$('body').value='';$('range').value='';$('name').value='Dokument';say('');draw()}
function draw(){
 clearPreview();$('count').textContent=pages.length+' Seite(n)';$('size').textContent=(size()/1024/1024).toFixed(1)+' MB';$('empty').hidden=pages.length>0;
 $('sources').replaceChildren();sources.forEach((s,i)=>{const li=element('li','',s.name+' · '+s.count+' Seite(n)');const button=element('button','','Erneut hinzufügen');button.onclick=()=>{if(busy)return;if(pages.length+s.count>LIMITS.pages)return say('Maximal 200 Seiten.',true);for(let n=0;n<s.count;n++)pages.push({kind:'source',source:i,index:n,rotation:0});selected=pages.length-1;draw()};li.append(document.createElement('br'),button);$('sources').append(li)});
 $('pages').replaceChildren();pages.forEach((p,i)=>{const b=element('button','page'+(selected===i?' active':''));b.type='button';b.draggable=true;b.setAttribute('aria-label','Seite '+(i+1));b.setAttribute('aria-pressed',String(selected===i));const icon=element('span','icon',p.kind==='template'?'▤':'▧');icon.style.transform='rotate('+p.rotation+'deg)';const label=element('span','label',p.kind==='template'?(p.title||'Leerseite'):sources[p.source].name);b.append(element('span','num','Seite '+(i+1)),icon,label,element('small','',p.kind==='template'?p.format:'Originalseite '+(p.index+1)));b.onclick=()=>{if(!busy){selected=i;draw()}};b.ondragstart=e=>{if(busy)e.preventDefault();else e.dataTransfer.setData('text/plain',String(i))};b.ondragover=e=>e.preventDefault();b.ondrop=e=>{e.preventDefault();const n=Number(e.dataTransfer.getData('text/plain'));if(!busy&&Number.isInteger(n)&&n>=0&&n<pages.length&&e.dataTransfer.getData('text/plain')!==''){const [p]=pages.splice(n,1);pages.splice(i,0,p);selected=i;draw()}};$('pages').append(b);});
 $('detail').hidden=selected<0;$('selected').textContent=selected<0?'Seite':'Seite '+(selected+1);controls();
}
function navigate(id){if(!busy)location.hash=id?'#/'+id:'#/'}
function show(id){
 if(id===tool)return;
 if(tool&&(pages.length||sources.length)&&!confirm('Aktuelles Dokument verwerfen? Noch nicht exportierte Änderungen gehen verloren.')){location.replace('#/'+tool);return}
 reset();const data=available.find(x=>x[0]===id);tool=data?id:null;$('home').hidden=!!tool;$('work').hidden=!tool;
 if(tool){$('tool-title').textContent=data[1];$('tool-description').textContent=data[3];
 const imageOnly=tool==='images', mixed=tool==='merge';$('files').accept=imageOnly?'.jpg,.jpeg,.png,.webp':mixed?'.pdf,.jpg,.jpeg,.png,.webp':'.pdf';
 $('file-types').textContent=imageOnly?'JPG, PNG, WEBP':mixed?'PDF, JPG, PNG, WEBP':'PDF';
 $('templates').open=tool==='text';$('export-hint').textContent=tool==='split'?'Gib einen Seitenbereich an. Die ausgewählten Seiten werden in einer neuen PDF gespeichert.':'Ohne Angabe werden alle Seiten exportiert.';}
 window.scrollTo(0,0);
}
function onHash(){const id=location.hash.replace(/^#\/?/,'');show(id||null)}
// Only hashchange handles the discard confirmation.
function go(id){if(!busy)location.hash=id?'#/'+id:'#/'}
$('back').onclick=()=>go(null);
document.querySelector('.brand').onclick=e=>{e.preventDefault();go(null)};
window.addEventListener('hashchange',()=>{if(busy){location.replace(tool?'#/'+tool:'#/');return}onHash()});
window.addEventListener('beforeunload',e=>{if(pages.length||sources.length){e.preventDefault();e.returnValue=''}});
async function ingest(files){if(busy||!tool)return;locked(true);let errors=[];for(const f of files){try{if(sources.length>=LIMITS.files||size()+f.size>LIMITS.bytes)throw Error('Datei-/Speicherlimit erreicht.');say('Prüfe '+f.name+' …');const s=await inspect(f,tool);if(pages.length+s.count>LIMITS.pages)throw Error('Maximal 200 Seiten.');const source=sources.length;sources.push(s);for(let i=0;i<s.count;i++)pages.push({kind:'source',source,index:i,rotation:0});if(selected<0)selected=0}catch(e){errors.push(f.name+': '+e.message)}}
 $('files').value='';locked(false);draw();say(errors.length?errors.join('\n'):'Dateien hinzugefügt.',!!errors.length);
}
$('drop').onclick=()=>$('files').click();$('files').onchange=e=>ingest(e.target.files);$('drop').ondragover=e=>{e.preventDefault();$('drop').classList.add('hover')};$('drop').ondragleave=()=>$('drop').classList.remove('hover');$('drop').ondrop=e=>{e.preventDefault();$('drop').classList.remove('hover');ingest(e.dataTransfer.files)};
function addPage(blank){if(busy||pages.length>=LIMITS.pages)return say('Maximal 200 Seiten.',true);pages.push({kind:'template',format:$('format').value,title:blank?'':$('title').value,text:blank?'':$('body').value,rotation:0});selected=pages.length-1;draw()}
$('template').onclick=()=>addPage(false);$('blank').onclick=()=>addPage(true);
$('clear').onclick=()=>{if((sources.length||pages.length)&&confirm('Aktuelles Dokument leeren?')){reset();say('Dokument geleert.')}};
function shift(offset){const n=selected+offset;if(n<0||n>=pages.length)return;[pages[n],pages[selected]]=[pages[selected],pages[n]];selected=n;draw()}
$('left').onclick=()=>shift(-1);$('right').onclick=()=>shift(1);$('rotate').onclick=()=>{pages[selected].rotation=(pages[selected].rotation+90)%360;draw()};$('dup').onclick=()=>{pages.splice(selected+1,0,{...pages[selected]});selected++;draw()};$('remove').onclick=()=>{pages.splice(selected,1);selected=Math.min(selected,pages.length-1);draw()};
$('preview').onclick=async()=>{if(busy||selected<0)return;locked(true);say('Vorschau wird erstellt …');const token=++previewToken;try{const bytes=await build(sources,[pages[selected]]);if(token!==previewToken)return;await render(bytes,$('thumb'));if(token===previewToken){$('preview-wrap').hidden=false;say('Vorschau bereit.')}}catch(e){say('Vorschau: '+e.message,true)}finally{locked(false)}};
$('export').onclick=async()=>{if(busy||!pages.length)return;locked(true);say('PDF wird erstellt …');try{if(tool==='split'&&!$('range').value.trim())throw Error('Bitte einen Seitenbereich angeben.');const items=range($('range').value,pages);const bytes=await build(sources,items);const url=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'}));const a=document.createElement('a');a.href=url;a.download=($('name').value.trim().replace(/[\\/:*?"<>|\x00-\x1f]/g,'_').replace(/\.pdf$/i,'')||'Dokument')+'.pdf';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);say(items.length+' Seite(n) exportiert.')}catch(e){say(e.message,true)}finally{locked(false)}};
draw();onHash();
