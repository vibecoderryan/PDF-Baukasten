/* Local, bounded OOXML content conversion. Original Office file stays untouched.
   Not a Microsoft Office print renderer. No macros, external links or formula evaluation. */
import {crc32} from './page-tools.js';
const MAX=24*1024*1024;
function readZip(bytes){
 const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),u16=n=>v.getUint16(n,true),u32=n=>v.getUint32(n,true);let end=-1;
 for(let i=bytes.length-22;i>=Math.max(0,bytes.length-65557);i--)if(u32(i)===0x06054b50&&i+22+u16(i+20)===bytes.length){end=i;break;}
 if(end<0||u16(end+4)||u16(end+6))throw Error('Office-Datei ist kein unterstütztes ZIP.');
 const count=u16(end+10),map=new Map();let off=u32(end+16),total=0;
 if(count>2000)throw Error('Office-Datei enthält zu viele Bestandteile.');
 for(let i=0;i<count;i++){
 if(off+46>bytes.length||u32(off)!==0x02014b50)throw Error('Ungültiges Office-Archiv.');const flags=u16(off+8),method=u16(off+10),sum=u32(off+16),compressed=u32(off+20),size=u32(off+24),nl=u16(off+28),xl=u16(off+30),cl=u16(off+32),local=u32(off+42);
 const path=new TextDecoder().decode(bytes.slice(off+46,off+46+nl));off+=46+nl+xl+cl;
 if(flags&1||size>MAX||(total+=size)>80*1024*1024||map.has(path))throw Error('Office-Datei ist geschützt, ungültig oder zu groß.');
 map.set(path,{size,compressed,method,local,sum});
 }
 return async path=>{const e=map.get(path);if(!e)return null;const p=e.local;if(p+30>bytes.length||u32(p)!==0x04034b50)throw Error('Ungültiger ZIP-Eintrag.');
 const start=p+30+u16(p+26)+u16(p+28);if(start+e.compressed>bytes.length)throw Error('Ungültiger ZIP-Bereich.');
 const raw=bytes.slice(start,start+e.compressed);let result;
 if(e.method===0)result=raw;
 else if(e.method===8){if(typeof DecompressionStream==='undefined')throw Error('Dieser Browser unterstützt keine Office-Entpackung.');const reader=new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();let parts=[],n=0;try{for(;;){const {done,value}=await reader.read();if(done)break;n+=value.length;if(n>e.size||n>MAX)throw Error('Office-Daten zu groß.');parts.push(value)}}finally{await reader.cancel().catch(()=>{});}result=new Uint8Array(n);let off=0;for(const b of parts){result.set(b,off);off+=b.length}}
 else throw Error('Nicht unterstützte Office-Komprimierung.');
 if(result.length!==e.size||crc32(result)!==e.sum)throw Error('Office-Datei ist beschädigt.');return result;
 };
}
function xml(bytes){if(!bytes)throw Error('Office-Dokumentbestandteil fehlt.');const str=new TextDecoder().decode(bytes);if(/<!DOCTYPE|<!ENTITY/i.test(str))throw Error('XML mit externen Entitäten wird nicht unterstützt.');const d=new DOMParser().parseFromString(str,'application/xml');if(d.querySelector('parsererror'))throw Error('Office-XML ist beschädigt.');return d;}
const all=(n,k)=>Array.from(n.getElementsByTagNameNS('*',k)),child=(n,k)=>Array.from(n.children).filter(x=>x.localName===k),wordText=n=>all(n,'t').map(t=>t.textContent).join('');
async function wordPart(read){const body=all(xml(await read('word/document.xml')),'body')[0];if(!body)throw Error('DOCX-Text fehlt.');let lines=[];
 for(const node of body.children){if(node.localName==='p'){const text=wordText(node);const style=all(node,'pStyle')[0]?.getAttributeNS('http://schemas.openxmlformats.org/wordprocessingml/2006/main','val')||'';lines.push({text,bold:/heading|überschrift|title/i.test(style)});}
 else if(node.localName==='tbl'){const rows=child(node,'tr').map(row=>child(row,'tc').map(c=>all(c,'p').map(wordText).join('\n')));if(rows.length)lines.push({table:rows});}
 }return lines;
}
async function sheetParts(read){
 const book=xml(await read('xl/workbook.xml')),rels=xml(await read('xl/_rels/workbook.xml.rels')),strings=await read('xl/sharedStrings.xml'),shared=strings?all(xml(strings),'si').map(wordText):[];
 const relMap=new Map(all(rels,'Relationship').filter(r=>r.getAttribute('TargetMode')!=='External').map(r=>[r.getAttribute('Id'),r.getAttribute('Target')]));
 const sheets=[];for(const s of all(book,'sheet')){
 const rid=Array.from(s.attributes).find(a=>a.localName==='id')?.value,target=relMap.get(rid);if(!target||target.includes('..')||!/^\/?(?:xl\/)?worksheets\/[^/]+\.xml$/i.test(target))continue;
 const doc=xml(await read(target.startsWith('/')?target.slice(1):target.startsWith('xl/')?target:'xl/'+target)),rows=[],columns=new Set();
 for(const r of all(doc,'row')){if(rows.length>=5000)throw Error('Maximal 5000 Tabellenzeilen pro Blatt.');const values=new Map();for(const cell of child(r,'c')){const addr=cell.getAttribute('r')||'',t=cell.getAttribute('t'),raw=all(cell,'v')[0]?.textContent??'',formula=all(cell,'f')[0]?.textContent;let value=t==='s'?(shared[Number(raw)]??''):t==='inlineStr'?wordText(cell):t==='b'?(raw==='1'?'WAHR':'FALSCH'):raw;if(formula&&!raw)value='='+formula+' [nicht berechnet]';if(value!==''){const col=addr.match(/^[A-Z]{1,3}/)?.[0];if(!col)throw Error('Ungültiger XLSX-Zellbezug.');columns.add(col);values.set(col,value);}}
 if(values.size)rows.push({number:r.getAttribute('r')||String(rows.length+1),values});}
 const index=k=>Array.from(k).reduce((n,c)=>n*26+c.charCodeAt(0)-64,0),ordered=[...columns].sort((a,b)=>index(a)-index(b)),parts=[];if(ordered.length>200)throw Error('Maximal 200 belegte Spalten pro Tabellenblatt.');for(let i=0;i<Math.max(1,ordered.length);i+=8){const cols=ordered.slice(i,i+8);parts.push({text:(s.getAttribute('name')||'Tabellenblatt')+(ordered.length>8?' · Spalten '+cols[0]+'–'+cols.at(-1):''),bold:true});if(cols.length)parts.push({table:[['Zeile',...cols],...rows.map(r=>[r.number,...cols.map(c=>r.values.get(c)||'')])],header:true});else parts.push({text:'Leeres Tabellenblatt.'});}sheets.push(parts);
 }if(!sheets.length)throw Error('Keine unterstützten Tabellenblätter gefunden.');return sheets;
}
export async function convertOffice(file,mode){
 const word=mode==='word';if(!file.name.toLowerCase().endsWith(word?'.docx':'.xlsx'))throw Error(word?'Bitte eine DOCX-Datei auswählen.':'Bitte eine XLSX-Datei auswählen.');
 if(file.size>20*1024*1024)throw Error('Office-Eingaben maximal 20 MB.');
 const read=readZip(new Uint8Array(await file.arrayBuffer())),sections=word?[await wordPart(read)]:await sheetParts(read),{PDFDocument,StandardFonts,rgb}=window.PDFLib,doc=await PDFDocument.create(),font=await doc.embedFont(StandardFonts.Helvetica),bold=await doc.embedFont(StandardFonts.HelveticaBold);
 let page,y,w=word?595.28:841.89,h=word?841.89:595.28;
 function newPage(){if(doc.getPageCount()>=200)throw Error('Maximal 200 PDF-Seiten.');page=doc.addPage([w,h]);y=h-45;}
 function line(text,strong){const f=strong?bold:font,size=strong?14:10;
 // Built-in font is deliberately fail-closed rather than silently dropping unsupported text.
 for(const para of String(text).replace(/\r/g,'').split('\n')){let part='';
 for(const char of para){const trial=part+char;if(f.widthOfTextAtSize(trial,size)>w-72&&part){paint(part);part=char;}else part=trial;}paint(part);}
 function paint(value){if(y<40)newPage();if(value)page.drawText(value,{x:36,y,size,font:f,color:rgb(.1,.1,.1)});y-=size+5;}}
 function table(rows,header){
 if(!rows.length)return;const cols=Math.max(...rows.map(r=>r.length));if(cols>40)throw Error('Word-Tabelle hat zu viele Spalten.');const cw=(w-72)/cols,fs=cols>10?8:9;if(cw<16)throw Error('Tabelle ist für das Papierformat zu breit.');
 const wrap=(value,f)=>{const out=[];for(const para of String(value??'').replace(/\r/g,'').split('\n')){let part='';for(const ch of para){const trial=part+ch;if(f.widthOfTextAtSize(trial,fs)>cw-10&&part){out.push(part);part=ch;}else part=trial;}out.push(part);}return out;};
 const paint=(cells,offset,count,isHead)=>{const rh=count*(fs+3)+8;if(y-rh<38)newPage();for(let i=0;i<cols;i++){const x=36+i*cw;page.drawRectangle({x,y:y-rh,width:cw,height:rh,borderWidth:.5,borderColor:rgb(.65,.67,.7),color:isHead?rgb(.92,.93,.95):rgb(1,1,1)});for(let n=0;n<count;n++){const val=cells[i]?.[offset+n];if(val)page.drawText(val,{x:x+5,y:y-5-fs-n*(fs+3),size:fs,font:isHead?bold:font,color:rgb(.12,.12,.12)});}}y-=rh;};
 const max=Math.floor((h-95)/(fs+3));rows.forEach((row,i)=>{const isHead=header&&i===0,cells=row.map(v=>wrap(v,isHead?bold:font)),n=Math.max(1,...cells.map(c=>c.length));for(let start=0;start<n;start+=max)paint(cells,start,Math.min(max,n-start),isHead);});y-=8;
 }
 try{for(const section of sections){newPage();for(const r of section){if(r.table)table(r.table,r.header);else line(r.text,r.bold);}}}catch(e){if(/WinAnsi/.test(e.message))throw Error('Diese Office-Datei enthält Zeichen außerhalb des unterstützten lateinischen Zeichensatzes. Für originalgetreue Konvertierung nutze Office/LibreOffice.');throw e;}
 doc.setTitle(file.name.replace(/\.[^.]+$/,''));doc.setCreator('PDF-Baukasten Office-Inhaltskonvertierung');const bytes=await doc.save({useObjectStreams:true});
 return new File([bytes],file.name.replace(/\.[^.]+$/,'.pdf'),{type:'application/pdf'});
}
