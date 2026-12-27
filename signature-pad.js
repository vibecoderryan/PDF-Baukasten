/* Mouse, pen and touch drawing. Export only the transparent, used area. */
export function createSignaturePad(canvas,onChange=()=>{}){
 const ctx=canvas.getContext('2d',{alpha:true,willReadFrequently:true});let active=null,strokeColor='#17202c',previous=null;
 function point(e){const r=canvas.getBoundingClientRect();return {x:Math.max(0,Math.min(canvas.width,(e.clientX-r.left)*canvas.width/r.width)),y:Math.max(0,Math.min(canvas.height,(e.clientY-r.top)*canvas.height/r.height))}}
 function dot(p){ctx.fillStyle=strokeColor;ctx.beginPath();ctx.arc(p.x,p.y,2.2,0,Math.PI*2);ctx.fill()}
 canvas.addEventListener('pointerdown',e=>{if(active!==null||e.button!==0)return;e.preventDefault();active=e.pointerId;canvas.setPointerCapture?.(active);previous=point(e);dot(previous);onChange()});
 canvas.addEventListener('pointermove',e=>{if(active!==e.pointerId||!previous)return;e.preventDefault();const p=point(e);ctx.strokeStyle=strokeColor;ctx.lineWidth=4.4;ctx.lineCap='round';ctx.lineJoin='round';ctx.beginPath();ctx.moveTo(previous.x,previous.y);ctx.lineTo(p.x,p.y);ctx.stroke();previous=p;onChange()});
 const end=e=>{if(active===e.pointerId){active=null;previous=null}};canvas.addEventListener('pointerup',end);canvas.addEventListener('pointercancel',end);canvas.addEventListener('lostpointercapture',end);
 function clear(){ctx.clearRect(0,0,canvas.width,canvas.height);active=null;previous=null;onChange()}
 async function loadFile(file){
  if(!file||file.size>5*1024*1024)throw Error('Bitte ein Bild mit maximal 5 MB wählen.');
  const bytes=new Uint8Array(await file.slice(0,12).arrayBuffer());const png=bytes[0]===137&&bytes[1]===80&&bytes[2]===78&&bytes[3]===71,jpg=bytes[0]===255&&bytes[1]===216&&bytes[2]===255,webp=String.fromCharCode(...bytes.slice(0,4))==='RIFF'&&String.fromCharCode(...bytes.slice(8,12))==='WEBP';
  if(!png&&!jpg&&!webp)throw Error('Nur PNG, JPG und WEBP sind möglich.');
  const url=URL.createObjectURL(file);
  try{const img=new Image();img.src=url;await img.decode();const w=img.naturalWidth,h=img.naturalHeight;if(!w||!h||w*h>12_000_000)throw Error('Signaturbild ist zu groß.');clear();const fit=Math.min(canvas.width/w,canvas.height/h);ctx.drawImage(img,(canvas.width-w*fit)/2,(canvas.height-h*fit)/2,w*fit,h*fit);onChange()}finally{URL.revokeObjectURL(url)}
 }
 function data(){
  const {width:w,height:h}=canvas,{data}=ctx.getImageData(0,0,w,h);let x0=w,y0=h,x1=-1,y1=-1;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(data[(y*w+x)*4+3]>4){x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x);y1=Math.max(y1,y)}
  if(x1<0)throw Error('Bitte zuerst eine Unterschrift zeichnen oder ein Bild hinzufügen.');
  const margin=3;x0=Math.max(0,x0-margin);y0=Math.max(0,y0-margin);x1=Math.min(w-1,x1+margin);y1=Math.min(h-1,y1+margin);
  const c=document.createElement('canvas');c.width=x1-x0+1;c.height=y1-y0+1;c.getContext('2d').drawImage(canvas,x0,y0,c.width,c.height,0,0,c.width,c.height);
  return c.toDataURL('image/png').split(',')[1];
 }
 return {clear,loadFile,data,setColor(value){strokeColor=value}};
}
