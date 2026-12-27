/* Standard AcroForm fields. Filled values are flattened into a new PDF; originals stay intact. */
const {PDFDocument,PDFName,PDFTextField,PDFCheckBox,PDFRadioGroup,PDFDropdown,PDFOptionList}=window.PDFLib;
const MAX_FIELDS=300;
export function formMetadata(doc){
 try{
  const acro=doc.catalog.getAcroForm();if(!acro)return {fields:[],message:''};
  if(acro.dict.has(PDFName.of('XFA')))return {fields:[],message:'Dynamische XFA-Formulare werden nicht unterstützt.'};
  const form=doc.getForm(),fields=form.getFields(),result=[];
  if(fields.length>MAX_FIELDS)return {fields:[],message:'Dieses Formular enthält mehr als 300 Felder.'};
  for(const field of fields){
   const common={name:field.getName(),readonly:field.isReadOnly()};
   try{
    if(field instanceof PDFTextField)result.push({...common,kind:'text',value:field.getText()||'',multiline:field.isMultiline(),maxLength:Math.min(field.getMaxLength()??3000,3000)});
    else if(field instanceof PDFCheckBox)result.push({...common,kind:'check',value:field.isChecked()});
    else if(field instanceof PDFRadioGroup)result.push({...common,kind:'radio',value:field.getSelected()||'',options:field.getOptions()});
    else if(field instanceof PDFDropdown||field instanceof PDFOptionList)result.push({...common,kind:'choice',value:field.getSelected(),options:field.getOptions(),multiple:field.isMultiselect(),editable:field instanceof PDFDropdown&&field.isEditable()});
    else result.push({...common,kind:'unsupported',readonly:true,value:''});
   }catch{result.push({...common,kind:'unsupported',readonly:true,value:''})}
  }
  return {fields:result,message:result.length?'':'Diese PDF enthält keine ausfüllbaren AcroForm-Felder.'};
 }catch{return {fields:[],message:'Die Formularstruktur konnte nicht gelesen werden.'}}
}
export function normalizeFormValues(fields,values){
 if(values===undefined)return [];
 if(!Array.isArray(values)||values.length>MAX_FIELDS)throw Error('Ungültige Formularwerte.');
 const map=new Map(fields.map(f=>[f.name,f])),seen=new Set(),out=[];
 for(const entry of values){
  const f=map.get(entry?.name);if(!f||f.readonly||f.kind==='unsupported'||seen.has(f.name))throw Error('Formularfeld ist nicht bearbeitbar.');
  seen.add(f.name);let v=entry.value;
  if(f.kind==='text'){
   if(typeof v!=='string'||v.length>f.maxLength)throw Error('Text für „'+f.name+'“ ist zu lang oder ungültig.');
  }else if(f.kind==='check'){
   if(typeof v!=='boolean')throw Error('Ungültiger Kontrollkästchenwert.');
  }else if(f.kind==='radio'){
   if(typeof v!=='string'||(v!==''&&!f.options.includes(v)))throw Error('Ungültige Auswahl bei „'+f.name+'“.');
  }else if(f.kind==='choice'){
   if(!Array.isArray(v)||(!f.multiple&&v.length>1)||v.some(x=>typeof x!=='string'||x.length>3000||(!f.editable&&!f.options.includes(x))))throw Error('Ungültige Auswahl bei „'+f.name+'“.');
   v=[...new Set(v)];
  }
  out.push({name:f.name,value:v});
 }
 return out;
}
export function stripPageAnnotations(doc){
 for(const page of doc.getPages()){page.node.delete(PDFName.of('Annots'));page.node.delete(PDFName.of('AA'));}
}
export async function flattenForm(source,values=source.formValues||[]){
 const desired=normalizeFormValues(source.formFields||[],values);
 if(!source.formFields?.length)return source.doc;
 try{
  const doc=await PDFDocument.load(await source.file.arrayBuffer(),{updateMetadata:false}),form=doc.getForm();
  const map=new Map(form.getFields().map(f=>[f.getName(),f]));
  for(const {name,value} of desired){
   const f=map.get(name);
   if(f instanceof PDFTextField)f.setText(value);
   else if(f instanceof PDFCheckBox)value?f.check():f.uncheck();
   else if(f instanceof PDFRadioGroup)value?f.select(value):f.clear();
   else if(f instanceof PDFDropdown||f instanceof PDFOptionList){f.clear();if(value.length)f.select(value);}
   else throw Error('Nicht unterstütztes Feld: '+name);
  }
  form.flatten({updateFieldAppearances:true});stripPageAnnotations(doc);return doc;
 }catch(e){if(/WinAnsi/.test(e.message))throw Error('Ein Formularzeichen wird von den PDF-Standardschriften nicht unterstützt.');throw Error('Formular konnte nicht zuverlässig eingebettet werden: '+e.message)}
}
