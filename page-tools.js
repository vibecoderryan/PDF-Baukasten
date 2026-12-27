/* Pure helpers for page management, split plans and a local uncompressed ZIP. */
export function moveSelected(pages,selection,direction){
 const out=pages.slice(),selected=new Set(selection);
 if(direction<0){for(let i=1;i<out.length;i++){if(selected.has(out[i])&&!selected.has(out[i-1]))[out[i-1],out[i]]=[out[i],out[i-1]];}}
 else if(direction>0){for(let i=out.length-2;i>=0;i--){if(selected.has(out[i])&&!selected.has(out[i+1]))[out[i],out[i+1]]=[out[i+1],out[i]];}}
 return out;
}
export function moveBlock(pages,selection,target){
 const selected=new Set(selection);
 if(selected.has(target)||!pages.includes(target))return pages.slice();
 const from=pages.findIndex(p=>selected.has(p)),to=pages.indexOf(target);
 const items=pages.filter(p=>selected.has(p)),rest=pages.filter(p=>!selected.has(p));
 const i=rest.indexOf(target)+(from<to?1:0);
 rest.splice(i,0,...items);return rest;
}
export function duplicateSelected(pages,selection,limit=200){
 const selected=new Set(selection),copies=[],out=[];
 if(pages.length+pages.filter(p=>selected.has(p)).length>limit)throw Error('Maximal 200 Seiten.');
 for(const p of pages){out.push(p);if(selected.has(p)){const copy={...p,...(p.uid?{uid:crypto.randomUUID()}: {})};copies.push(copy);out.push(copy);}}
 return {pages:out,copies};
}
export function splitPlan(pages,mode,raw,range){
 if(!pages.length)throw Error('Keine Seiten vorhanden.');
 if(mode==='individual')return pages.map(p=>[p]);
 if(mode==='chunks'){
  const n=Number(raw);if(!Number.isInteger(n)||n<1||n>pages.length)throw Error('Bitte eine Seitengröße zwischen 1 und '+pages.length+' angeben.');
  const result=[];for(let i=0;i<pages.length;i+=n)result.push(pages.slice(i,i+n));return result;
 }
 if(mode==='groups'){
  if(!raw.trim())throw Error('Bitte Bereiche angeben, z. B. 1–3; 4–6.');
  const parts=raw.split(';');if(parts.some(x=>!x.trim()))throw Error('Leere Gruppe. Trenne Gruppen durch Semikolon.');
  if(parts.length>200)throw Error('Maximal 200 Gruppen.');
  const result=parts.map(x=>range(x,pages));if(result.reduce((n,p)=>n+p.length,0)>200)throw Error('Maximal 200 Seiten in allen Dateien zusammen.');return result;
 }
 throw Error('Unbekannter Aufteilungsmodus.');
}
const crcTable=Uint32Array.from({length:256},(_,i)=>{let c=i;for(let j=0;j<8;j++)c=c&1?0xedb88320^(c>>>1):c>>>1;return c>>>0});
export function crc32(bytes){let crc=0xffffffff;for(const b of bytes)crc=crcTable[(crc^b)&255]^(crc>>>8);return (crc^0xffffffff)>>>0}
export function createZip(entries,limit=96*1024*1024){
 if(!entries.length||entries.length>200)throw Error('1 bis 200 Dateien erforderlich.');
 let offset=0,centralSize=0;const local=[],central=[],names=new Set();
 for(const entry of entries){
  if(typeof entry.name!=='string'||!entry.name||/[\\/]/.test(entry.name)||names.has(entry.name))throw Error('Ungültiger oder doppelter Dateiname.');
  names.add(entry.name);const name=new TextEncoder().encode(entry.name),data=entry.bytes;if(name.length>65535||!(data instanceof Uint8Array))throw Error('Ungültiger ZIP-Eintrag.');
  const checksum=crc32(data),head=new Uint8Array(30+name.length),h=new DataView(head.buffer);
  h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint16(6,0x800,true);h.setUint16(12,33,true);h.setUint32(14,checksum,true);h.setUint32(18,data.length,true);h.setUint32(22,data.length,true);h.setUint16(26,name.length,true);head.set(name,30);
  const c=new Uint8Array(46+name.length),v=new DataView(c.buffer);v.setUint32(0,0x02014b50,true);v.setUint16(4,20,true);v.setUint16(6,20,true);v.setUint16(8,0x800,true);v.setUint16(14,33,true);v.setUint32(16,checksum,true);v.setUint32(20,data.length,true);v.setUint32(24,data.length,true);v.setUint16(28,name.length,true);v.setUint32(42,offset,true);c.set(name,46);
  offset+=head.length+data.length;centralSize+=c.length;if(offset+centralSize+22>limit)throw Error('Das ZIP wäre zu groß. Bitte weniger Seiten auswählen.');local.push(head,data);central.push(c);
 }
 const end=new Uint8Array(22),e=new DataView(end.buffer);e.setUint32(0,0x06054b50,true);e.setUint16(8,entries.length,true);e.setUint16(10,entries.length,true);e.setUint32(12,centralSize,true);e.setUint32(16,offset,true);
 return new Blob([...local,...central,end],{type:'application/zip'});
}
