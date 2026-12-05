
(()=>{'use strict';
const open=document.getElementById('coso-local-open'),dialog=document.getElementById('coso-reader');
const auditToggle=document.getElementById('lr-audit-toggle'),auditDetail=document.getElementById('lr-audit-detail'),jump=document.getElementById('lr-jump');
auditToggle.addEventListener('click',()=>{auditDetail.hidden=!auditDetail.hidden;auditToggle.setAttribute('aria-expanded',String(!auditDetail.hidden))});
jump.addEventListener('change',()=>{if(!blocks.length)return;const n=Number(jump.value);if(Number.isInteger(n)&&n>=1&&n<=blocks.length){select(n-1)}else{jump.value=selected>=0?String(selected+1):''}});
const file=document.getElementById('lr-file'),search=document.getElementById('lr-search'),results=document.getElementById('lr-results'),text=document.getElementById('lr-text'),meta=document.getElementById('lr-meta'),empty=document.getElementById('lr-empty'),prev=document.getElementById('lr-prev'),next=document.getElementById('lr-next'),status=document.getElementById('lr-status');
let blocks=[],selected=-1,filtered=[];const imageFiles=new Map(),notesMap=new Map();let currentUrl=null;const images=document.getElementById('lr-images'),imageStatus=document.getElementById('lr-image-status'),imagePanel=document.getElementById('lr-source-panel'),imagePreview=document.getElementById('lr-image-preview'),imageLabel=document.getElementById('lr-image-label'),notes=document.getElementById('lr-notes'),exportNotes=document.getElementById('lr-export-notes');
function showImage(id){if(currentUrl){URL.revokeObjectURL(currentUrl);currentUrl=null;}const num=Number(id.slice(4)),f=imageFiles.get(num);imagePanel.hidden=!f;if(f){currentUrl=URL.createObjectURL(f);imagePreview.src=currentUrl;imageLabel.textContent=id+' · '+f.name;}else{imagePreview.removeAttribute('src');imageLabel.textContent='';}}
function downloadJson(name,data){const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
images.addEventListener('change',()=>{imageFiles.clear();let duplicates=0,invalid=0;for(const f of images.files||[]){const m=/^image(\d+)\.(png|jpe?g|webp)$/i.exec(f.name);if(!m||Number(m[1])<1||Number(m[1])>221||!f.type.startsWith('image/')){invalid++;continue;}const n=Number(m[1]);if(imageFiles.has(n)){duplicates++;continue;}imageFiles.set(n,f);}imageStatus.textContent=`${imageFiles.size} imágenes identificadas · ${duplicates} nombres duplicados · ${invalid} archivos ignorados`;if(selected>=0)showImage(blocks[selected].id);refreshQa();});
document.getElementById('lr-clear-images').addEventListener('click',()=>{images.value='';imageFiles.clear();imageStatus.textContent='No se han cargado imágenes.';if(selected>=0)showImage(blocks[selected].id);refreshQa();});
notes.addEventListener('input',()=>{if(selected>=0)notesMap.set(blocks[selected].id,notes.value);});
exportNotes.addEventListener('click',()=>{if(selected>=0)notesMap.set(blocks[selected].id,notes.value);downloadJson('COSO2013-observaciones-locales.json',{schema:'coso-COSO2013-observaciones-v1',verification_status:'REVIEW_REQUIRED',source_signature:corpusSignature(blocks),note:'Observaciones de usuario no constituyen certificación ni alteran el corpus.',observations:[...notesMap].filter(([,v])=>v.trim()).map(([id,observation])=>({id,observation,verification_status:'REVIEW_REQUIRED'}))});});const filter=document.getElementById('lr-filter'),exportIndex=document.getElementById('lr-index-export');
const importNotes=document.getElementById('lr-import-notes'),importStatus=document.getElementById('lr-import-status'),exportLedger=document.getElementById('lr-export-ledger');
importNotes.addEventListener('change',async()=>{
 const f=importNotes.files?.[0];if(!f)return;
 if(!blocks.length){importStatus.textContent='Carga primero el corpus textual.';return}
 if(f.size>2*1024*1024){importStatus.textContent='Archivo de observaciones demasiado grande (máximo 2 MB).';return}
 let data;try{data=JSON.parse(await f.text())}catch{importStatus.textContent='JSON inválido; no se importó nada.';return}
 if(!['coso-COSO2013-observaciones-v1','coso-COSO2013-expediente-local-v1'].includes(data?.schema)||!Array.isArray(data.observations)){
  importStatus.textContent='Esquema no compatible; no se importó nada.';return
 }
 if(data.source_signature && data.source_signature!==corpusSignature(blocks)){
  importStatus.textContent='Importación cancelada: el expediente corresponde a otra versión del corpus.';return
 }
 if(Array.isArray(data.units) && (data.units.length!==blocks.length || data.units.some((u,i)=>u.id!==blocks[i].id || u.characters!==blocks[i].body.length))){
  importStatus.textContent='Importación cancelada: la estructura del corpus no coincide con el expediente.';return
 }
 const validIds=new Set(blocks.map(b=>b.id)),staged=new Map();let rejected=0;
 for(const entry of data.observations){
  if(!entry||typeof entry.id!=='string'||!validIds.has(entry.id)||typeof entry.observation!=='string'||entry.observation.length>20000||staged.has(entry.id)){rejected++;continue}
  staged.set(entry.id,entry.observation)
 }
 if(rejected){importStatus.textContent=`Importación cancelada: ${rejected} registros inválidos o duplicados. No se cambió el expediente.`;return}
 if(selected>=0)notesMap.set(blocks[selected].id,notes.value);
 const conflicts=[...staged].filter(([id,value])=>notesMap.has(id)&&notesMap.get(id)?.trim()&&notesMap.get(id)!==value);
 if(conflicts.length){importStatus.textContent=`Importación cancelada: ${conflicts.length} observaciones entrarían en conflicto. Exporta tu expediente actual antes de combinar versiones.`;return}
 for(const [id,value] of staged)notesMap.set(id,value);
 if(selected>=0)notes.value=notesMap.get(blocks[selected].id)||'';
 importStatus.textContent=`Importadas ${staged.size} observaciones. Estado editorial sin certificar; exporta para conservarlas.`;
});
exportLedger.addEventListener('click',()=>{
 if(!blocks.length)return;
 if(selected>=0)notesMap.set(blocks[selected].id,notes.value);
 downloadJson('COSO2013-expediente-local-v1.json',{
  schema:'coso-COSO2013-expediente-local-v1',source_signature:corpusSignature(blocks),source_file:file.files?.[0]?.name||'COSO_2013_texto_completo.txt (integrado)',
  verification_status:'REVIEW_REQUIRED',
  warning:'Expediente de trabajo, sin certificación visual. No sustituye el documento original.',
  units:blocks.map((b,i)=>({id:b.id,physical_unit:i+1,printed_page:null,
   title_candidate:b.title,characters:b.body.length,contains_unreadable_marker:b.hasUnreadable,
   source_image_name:`image${i+1}.png`,source_image_loaded:imageFiles.has(i+1),
   verification_status:'REVIEW_REQUIRED'})),
  observations:[...notesMap].filter(([,v])=>v.trim()).map(([id,observation])=>({id,observation,verification_status:'REVIEW_REQUIRED'}))
 })
});
const qaSummary=document.getElementById('lr-qa-summary'),qaExport=document.getElementById('lr-qa-export');
function qaData(){
 const expected=Array.from({length:221},(_,i)=>'IMG_'+String(i+1).padStart(4,'0'));
 const actual=blocks.map(b=>b.id),actualSet=new Set(actual);
 const missing=expected.filter(id=>!actualSet.has(id));
 const unexpected=actual.filter(id=>!expected.includes(id));
 const outOfOrder=actual.filter((id,i)=>id!==expected[i]);
 const unloaded=blocks.filter(b=>!imageFiles.has(Number(b.id.slice(4)))).map(b=>b.id);
 return {schema:'coso-COSO2013-diagnostico-cobertura-v1',source_signature:blocks.length?corpusSignature(blocks):null,
  status:'REVIEW_REQUIRED',note:'Control estructural automático. No certifica transcripción, páginas impresas, gráficos ni derechos de publicación.',
  expected_units:221,loaded_units:blocks.length,missing_ids:missing,unexpected_ids:unexpected,out_of_order_ids:outOfOrder,
  unreadable_marker_ids:blocks.filter(b=>b.hasUnreadable).map(b=>b.id),loaded_images:imageFiles.size,
  units_without_loaded_image:unloaded,observations_with_text:[...notesMap].filter(([,v])=>v.trim()).length,
  structural_match:blocks.length===221&&!missing.length&&!unexpected.length&&!outOfOrder.length};
}
function refreshQa(){if(!blocks.length){qaSummary.textContent='Diagnóstico pendiente: carga el corpus para comprobar su estructura.';return}
 const q=qaData();qaSummary.textContent=`Cobertura estructural: ${q.loaded_units}/221 unidades · ${q.missing_ids.length} faltantes · ${q.out_of_order_ids.length} fuera de orden · ${q.unreadable_marker_ids.length} con [ilegible] · ${q.loaded_images} imágenes cargadas. Cotejo editorial NO certificado.`;}
qaExport.addEventListener('click',()=>{if(blocks.length){if(selected>=0)notesMap.set(blocks[selected].id,notes.value);downloadJson('COSO2013-diagnostico-cobertura.json',qaData())}});
const fold=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('es');
// Non-cryptographic local consistency fingerprint; not a substitute for SHA-256.
function corpusSignature(items){let h=2166136261;for(const b of items){const v=b.id+'\n'+b.body+'\u0000';for(let i=0;i<v.length;i++){h=Math.imul(h^v.charCodeAt(i),16777619)>>>0}}return h.toString(16).padStart(8,'0')}
const parser=/^=== (IMG_\d{4}) ===[ \t]*$/gm;
function parse(s){parser.lastIndex=0;let m,marks=[];while((m=parser.exec(s))!==null)marks.push({id:m[1],start:m.index,end:parser.lastIndex});return marks.map((p,i)=>({id:p.id,body:s.slice(p.end,i+1<marks.length?marks[i+1].start:s.length).trim(),status:'REVIEW_REQUIRED',title:(s.slice(p.end,i+1<marks.length?marks[i+1].start:s.length).trim().split('\n').map(x=>x.trim()).find(Boolean)||'Sin encabezado').slice(0,120),hasUnreadable:/\[ilegible\]/i.test(s.slice(p.end,i+1<marks.length?marks[i+1].start:s.length))}));}
function addHighlight(value,q){
 text.replaceChildren();
 if(value.includes('|')){
  const rows=value.split('\n');
  for(const line of rows){
   const row=document.createElement('div');
   if(line.includes('|')){
    row.className='coso-pipe-row';
    const columns=line.split('|');
    for(const column of columns){const cell=document.createElement('span');cell.className='coso-pipe-cell';cell.textContent=column.trim()||' ';row.append(cell)}
   }else{row.className='coso-plain-row';row.textContent=line||' '}
   text.append(row);
  }
  if(q){const needle=fold(q);for(const node of text.querySelectorAll('.coso-pipe-cell,.coso-plain-row')){const v=node.textContent,p=fold(v).indexOf(needle);if(p>=0){node.replaceChildren(document.createTextNode(v.slice(0,p)),Object.assign(document.createElement('mark'),{textContent:v.slice(p,p+q.length)}),document.createTextNode(v.slice(p+q.length)))}}}
  return;
 }
 if(!q){text.textContent=value;return}const norm=fold(value),needle=fold(q);let offset=0,hit=norm.indexOf(needle);if(hit<0){text.textContent=value;return}while(hit>=0){text.append(document.createTextNode(value.slice(offset,hit)));let mark=document.createElement('mark');mark.textContent=value.slice(hit,hit+needle.length);text.append(mark);offset=hit+needle.length;hit=norm.indexOf(needle,offset)}text.append(document.createTextNode(value.slice(offset)));}
let readingPage=0,indexPage=0,readingChunks=[],visibleIndexSections=[];
const pagePrev=document.getElementById('lr-page-prev'),pageNext=document.getElementById('lr-page-next'),pageCount=document.getElementById('lr-page-count');
const indexPrev=document.getElementById('lr-index-prev'),indexNext=document.getElementById('lr-index-next'),indexCount=document.getElementById('lr-index-count');
function paginateText(value){
 const width=Math.max(200,text.clientWidth-30),height=Math.max(120,text.clientHeight-28);
 const style=getComputedStyle(text);
 const probe=document.createElement('div');
 probe.style.cssText=`position:absolute;visibility:hidden;pointer-events:none;width:${width}px;white-space:pre-wrap;overflow-wrap:break-word;font:${style.font};line-height:${style.lineHeight};letter-spacing:${style.letterSpacing}`;
 document.body.append(probe);
 const fits=(chunk)=>{probe.textContent=chunk;return probe.getBoundingClientRect().height<=height-8};
 const pages=[];let offset=0;
 while(offset<value.length){
  let lo=1,hi=value.length-offset,best=1;
  while(lo<=hi){const mid=(lo+hi)>>1;if(fits(value.slice(offset,offset+mid))){best=mid;lo=mid+1}else hi=mid-1}
  let cut=best;
  if(offset+cut<value.length){
   const segment=value.slice(offset,offset+cut),lastNewline=segment.lastIndexOf('\n'),lastSpace=segment.lastIndexOf(' ');
   const preferred=Math.max(lastNewline,lastSpace);
   if(preferred>cut*.65)cut=preferred+1;
  }
  pages.push(value.slice(offset,offset+cut));offset+=cut;
 }
 probe.remove();return pages.length?pages:[''];
}
const cosoTocEntries=[
 ['Preliminares','Prólogo','i',5,'bi-file-text'],
 ['Preliminares','Prólogo a la Traducción','ii',8,'bi-translate'],
 ['Marco','1. Definición de Control Interno','1',9,'bi-shield-check'],
 ['Marco','2. Objetivos, Componentes y Principios','6',14,'bi-diagram-3'],
 ['Marco','3. Efectividad del Control Interno','20',28,'bi-check2-circle'],
 ['Marco','4. Consideraciones Adicionales','25',33,'bi-lightbulb'],
 ['Marco','5. Entorno de Control','35',43,'bi-person-badge'],
 ['Marco','6. Evaluación de Riesgos','67',73,'bi-exclamation-diamond'],
 ['Marco','7. Actividades de Control','101',106,'bi-sliders'],
 ['Marco','8. Información y Comunicación','121',126,'bi-chat-square-text'],
 ['Marco','9. Actividades de Supervisión','139',144,'bi-activity'],
 ['Marco','10. Limitaciones de Control Interno','153',158,'bi-lock'],
 ['Apéndices','A. Glosario','161',164,'bi-alphabet'],
 ['Apéndices','B. Funciones y Responsabilidades','165',168,'bi-people'],
 ['Apéndices','C. Consideraciones para las Organizaciones de Menor Tamaño','179',189,'bi-building'],
 ['Apéndices','D. Metodología utilizada para Revisar el Marco','185',195,'bi-clipboard-data'],
 ['Apéndices','E. Cartas de Comentarios Públicos','187',197,'bi-envelope'],
 ['Apéndices','F. Resumen de Cambios efectuados en Control Interno — Marco Integrado de COSO (1992)','195',205,'bi-journal-text'],
 ['Apéndices','G. Comparación con Gestión de Riesgos Corporativos — Marco Integrado de COSO','205',214,'bi-intersect']
];
function renderDocumentToc(){
 const perPage=3, start=readingPage*perPage, entries=cosoTocEntries.slice(start,start+perPage);
 const wrapper=document.createElement('div');wrapper.className='coso-toc-document';
 let lastGroup='';
 for(const [group,title,page,unit,icon] of entries){
  if(group!==lastGroup){const heading=document.createElement('div');heading.className='coso-toc-group';heading.textContent=group;wrapper.append(heading);lastGroup=group}
  const btn=document.createElement('button');btn.type='button';btn.className='coso-toc-entry';btn.setAttribute('aria-label',`Abrir ${title}, página editorial ${page}`);
  const pict=document.createElement('span');pict.className='coso-toc-icon';const ico=document.createElement('i');ico.className='bi '+icon;ico.setAttribute('aria-hidden','true');pict.append(ico);
  const name=document.createElement('span');name.className='coso-toc-name';name.textContent=title;
  const pg=document.createElement('span');pg.className='coso-toc-page';pg.textContent='Pág. '+page;
  btn.append(pict,name,pg);btn.addEventListener('click',()=>{const idx=blocks.findIndex(b=>b.id==='IMG_'+String(unit).padStart(4,'0'));if(idx>=0)select(idx)});
  wrapper.append(btn);
 }
 text.replaceChildren(wrapper);
 pageCount.textContent=`Índice ${readingPage+1} / ${Math.ceil(cosoTocEntries.length/perPage)}`;
 pagePrev.disabled=readingPage===0;
 pageNext.disabled=readingPage>=Math.ceil(cosoTocEntries.length/perPage)-1;
}
function renderReadingPage(){
 if(selected<0)return;
 if(blocks[selected].id==='IMG_0003'){showLibraryIndex();return;/* legacy source index intentionally not presented as another screen */
  readingChunks=Array.from({length:Math.ceil(cosoTocEntries.length/3)},()=> '');
  readingPage=Math.max(0,Math.min(readingPage,readingChunks.length-1));
  renderDocumentToc();return;
 }
 readingChunks=paginateText(blocks[selected].body);
 readingPage=Math.max(0,Math.min(readingPage,readingChunks.length-1));
 addHighlight(readingChunks[readingPage],search.value.trim());
 pageCount.textContent=`Página ${readingPage+1} / ${readingChunks.length}`;
 pagePrev.disabled=readingPage===0&&selected===0;
 pageNext.disabled=readingPage===readingChunks.length-1&&selected===blocks.length-1;
}
pagePrev.addEventListener('click',()=>{if(readingPage>0){readingPage--;renderReadingPage()}else if(selected>0){const target=selected-1===2?1:selected-1;select(target);if(target!==selected){readingPage=999999;renderReadingPage()}}});
pageNext.addEventListener('click',()=>{if(readingPage<readingChunks.length-1){readingPage++;renderReadingPage()}else if(selected<blocks.length-1)select(selected+1===2?3:selected+1)});
function renderIndexPage(){
 const perPage=search.value.trim() && window.innerWidth<=700 ? 4 : 6,total=Math.max(1,Math.ceil(visibleIndexSections.length/perPage));
 indexPage=Math.max(0,Math.min(indexPage,total-1));
 for(const [i,el] of visibleIndexSections.entries())el.hidden=!(i>=indexPage*perPage&&i<(indexPage+1)*perPage);
 indexCount.textContent=`${indexPage+1} / ${total}`;
 indexPrev.disabled=indexPage===0;indexNext.disabled=indexPage===total-1;
}
indexPrev.addEventListener('click',()=>{indexPage--;renderIndexPage()});
indexNext.addEventListener('click',()=>{indexPage++;renderIndexPage()});
window.addEventListener('resize',()=>{if(selected>=0){const oldCount=readingChunks.length,ratio=oldCount>1?readingPage/(oldCount-1):0;readingChunks=paginateText(blocks[selected].body);readingPage=Math.round(ratio*Math.max(0,readingChunks.length-1));renderReadingPage()}});
function select(i){if(i<0||i>=blocks.length)return;if(blocks[i]?.id==='IMG_0003'){renderResults();showLibraryIndex();return;}showLibraryReading();updateReadingBanner(i);if(selected>=0)notesMap.set(blocks[selected].id,notes.value);selected=i;const b=blocks[i];meta.textContent=`${editorialSections[sectionFor(i)][1]} · Lectura ${i+1} de ${blocks.length}`;jump.value=String(i+1);auditDetail.textContent=`${b.status} · ${b.body.length.toLocaleString('es-CO')} caracteres · ${b.hasUnreadable?'Contiene [ilegible]':'Sin marcador [ilegible]'} · Página impresa no certificada`;readingPage=0;renderReadingPage();const needle=fold(search.value.trim());if(needle){const at=readingChunks.findIndex(c=>fold(c).includes(needle));if(at>=0){readingPage=at;renderReadingPage()}}notes.value=notesMap.get(b.id)||'';showImage(b.id);prev.disabled=i===0;next.disabled=i===blocks.length-1;for(const el of results.querySelectorAll('button'))el.setAttribute('aria-current',String(Number(el.dataset.idx)===i));}
window.cosoOpenDocumentUnit=(unit)=>{if(Number(unit)===3){location.hash='biblioteca';renderResults();showLibraryIndex();return;}const target=blocks.findIndex(b=>Number(b.id.slice(4))===unit);if(target<0)return;location.hash='biblioteca';requestAnimationFrame(()=>select(target))};
const editorialSections=[[1, "Portada y créditos"], [4, "Consejo Asesor"], [5, "Prólogo"], [8, "Prólogo a la Traducción"], [9, "1. Definición de Control Interno"], [14, "2. Objetivos, Componentes y Principios"], [28, "3. Efectividad del Control Interno"], [33, "4. Consideraciones Adicionales"], [43, "5. Entorno de Control"], [73, "6. Evaluación de Riesgos"], [106, "7. Actividades de Control"], [126, "8. Información y Comunicación"], [144, "9. Actividades de Supervisión"], [158, "10. Limitaciones de Control Interno"], [164, "A. Glosario"], [168, "B. Funciones y Responsabilidades"], [189, "C. Consideraciones para las Organizaciones de Menor Tamaño"], [195, "D. Metodología utilizada para Revisar el Marco"], [197, "E. Cartas de Comentarios Públicos"], [205, "F. Resumen de Cambios efectuados en Control Interno — Marco Integrado de COSO (1992)"], [214, "G. Comparación con Gestión de Riesgos Corporativos — Marco Integrado de COSO"]];
function sectionFor(i){let n=0;for(let k=0;k<editorialSections.length;k++){if(i>=editorialSections[k][0]-1)n=k;else break}return n}
function sectionRange(k){return [editorialSections[k][0]-1,k+1<editorialSections.length?editorialSections[k+1][0]-1:blocks.length]}
const sectionIllustrations=[
 ['bi-book','Presentación'],['bi-list-columns-reverse','Navegación'],['bi-people','Participantes'],['bi-chat-quote','Contexto'],['bi-translate','Edición en español'],
 ['bi-shield-check','Fundamentos'],['bi-diagram-3','Modelo COSO'],['bi-check2-circle','Evaluación'],['bi-lightbulb','Consideraciones'],
 ['bi-person-badge','Componente 01'],['bi-exclamation-diamond','Componente 02'],['bi-sliders','Componente 03'],
 ['bi-chat-square-text','Componente 04'],['bi-activity','Componente 05'],['bi-lock','Alcance'],['bi-alphabet','Conceptos'],
 ['bi-person-lines-fill','Responsabilidades'],['bi-building','Organizaciones'],['bi-clipboard-data','Metodología'],
 ['bi-envelope-paper','Comentarios'],['bi-clock-history','Evolución'],['bi-intersect','Comparación']
];
function sectionVisual(k){const item=sectionIllustrations[k]||['bi-book','Lectura'];return {icon:item[0],subtitle:item[1]}}
function updateReadingBanner(i){const k=sectionFor(i),visual=sectionVisual(k),banner=document.getElementById('lr-reading-banner');if(!banner)return;banner.querySelector('i').className='bi '+visual.icon;banner.querySelector('strong').textContent=editorialSections[k][1];banner.querySelector('.lr-reading-mark').textContent='Lectura '+(i+1)+' / '+blocks.length;}
function renderResults(){
 results.replaceChildren();const q=fold(search.value.trim());let hitSections=0,hitUnits=0;
 results.classList.toggle('lr-search-results',!!q);
 if(q){
  for(let k=0;k<editorialSections.length;k++){
   const [a,z]=sectionRange(k),heading=editorialSections[k][1];let matchesInSection=0;
   for(let i=a;i<z;i++){
    const b=blocks[i];if(!b)continue;
    if(filter.value==='unreadable'&&!b.hasUnreadable)continue;
    if(filter.value==='readable'&&b.hasUnreadable)continue;
    const p=fold(b.body).indexOf(q),headingMatch=fold(heading).includes(q);
    if(p<0&&!headingMatch)continue;
    matchesInSection++;hitUnits++;
    const item=document.createElement('button');item.type='button';item.className='lr-found-item';
    const tag=document.createElement('span');tag.className='lr-found-tag';tag.textContent='Lectura '+(i+1)+' de '+blocks.length;
    const title=document.createElement('strong');title.className='lr-found-title';title.textContent=heading;
    const excerpt=document.createElement('span');excerpt.className='lr-found-excerpt';
    const raw=b.body.replace(/\s+/g,' ').trim();
    if(p>=0){const begin=Math.max(0,p-65),finish=Math.min(b.body.length,p+135);excerpt.textContent=(begin?'…':'')+b.body.slice(begin,finish).replace(/\s+/g,' ').trim()+(finish<b.body.length?'…':'');}
    else excerpt.textContent=raw.slice(0,190)+(raw.length>190?'…':'');
    const arrow=document.createElement('span');arrow.className='lr-found-arrow';arrow.textContent='Abrir lectura ›';
    item.append(tag,title,excerpt,arrow);item.addEventListener('click',()=>select(i));results.append(item);
   }
   if(matchesInSection)hitSections++;
  }
  status.textContent=hitUnits+' coincidencias en '+hitSections+' apartados · Selecciona una lectura';
  visibleIndexSections=[...results.querySelectorAll('.lr-found-item')];indexPage=0;renderIndexPage();
  if(!hitUnits){const p=document.createElement('p');p.className='lr-no-results';p.textContent='No se encontraron coincidencias. Prueba con otra palabra o expresión.';results.append(p)}
  return;
 }
 for(let k=0;k<editorialSections.length;k++){
  const [a,z]=sectionRange(k),heading=editorialSections[k][1];const hits=[];
  for(let i=a;i<z;i++){
   const b=blocks[i];if(!b)continue;
   if(filter.value==='unreadable'&&!b.hasUnreadable)continue;
   if(filter.value==='readable'&&b.hasUnreadable)continue;
   hits.push({i,b});
  }
  if(!hits.length)continue;
  hitSections++;hitUnits+=hits.length;
  const group=document.createElement('details');group.className='lr-chapter';
  const summary=document.createElement('summary');const visual=sectionVisual(k);summary.innerHTML='<span class="lr-section-icon" aria-hidden="true"><i class="bi '+visual.icon+'"></i></span><span class="lr-section-copy"><strong></strong><small>'+visual.subtitle+'</small></span>';summary.querySelector('strong').textContent=heading;summary.addEventListener('click',e=>{e.preventDefault();select(hits[0]?.i??a);indexPage=Math.floor(visibleIndexSections.indexOf(group)/6);renderIndexPage()});group.append(summary);
  const body=document.createElement('div');body.className='lr-chapter-items';
  const landing=document.createElement('button');landing.type='button';landing.textContent='Leer apartado';landing.className='lr-chapter-open';landing.addEventListener('click',()=>select(a));body.append(landing);
  if(z-a>1){const more=document.createElement('button');more.type='button';more.className='lr-chapter-open';more.textContent='Continuar leyendo · '+(z-a)+' páginas de transcripción';more.addEventListener('click',()=>select(Math.min(z-1,Math.max(a,selected>=a&&selected<z?selected+1:a))));body.append(more)}
  group.append(body);results.append(group);
 }
 status.textContent=editorialSections.length+' apartados · Consulta documental';
 visibleIndexSections=[...results.querySelectorAll('.lr-chapter')];indexPage=0;renderIndexPage();
}
document.getElementById('lr-start').addEventListener('click',()=>file.click());
const lrTools=document.querySelector('#coso-reader .lr-tools');
document.addEventListener('pointerdown',e=>{if(lrTools.open&&!lrTools.contains(e.target))lrTools.open=false});
lrTools.addEventListener('click',e=>{if(e.target.closest('button:not(:disabled)'))lrTools.open=false});
open.addEventListener('click',()=>{showLibraryIndex();location.hash='biblioteca'});document.getElementById('lr-close').addEventListener('click',()=>{location.hash='inicio'});
function showLibraryIndex(){
 selected=-1;
 const root=document.getElementById('coso-reader');root.classList.add('lr-index-mode');
 document.getElementById('lr-back-index').hidden=true;
}
function showLibraryReading(){
 const root=document.getElementById('coso-reader');root.classList.remove('lr-index-mode');
 document.getElementById('lr-back-index').hidden=false;
}
document.getElementById('lr-back-index').addEventListener('click',()=>{renderResults();showLibraryIndex()});
function loadCorpus(raw){const candidate=parse(raw);const ids=candidate.map(x=>x.id);if(!candidate.length||candidate.length>1000||new Set(ids).size!==ids.length||candidate.some(x=>!x.body)){status.textContent='Formato inválido o identificadores duplicados.';return}blocks=candidate;selected=-1;notesMap.clear();notes.value='';exportNotes.disabled=false;exportLedger.disabled=false;importNotes.value='';importStatus.textContent='Sin expediente importado.';empty.hidden=true;search.disabled=false;exportIndex.disabled=false;prev.disabled=false;next.disabled=false;renderResults();showLibraryIndex();qaExport.disabled=false;refreshQa()}
document.addEventListener('DOMContentLoaded',()=>{
 const embedded=document.getElementById('coso-corpus-integrado');
 if(!embedded){status.textContent='No se encontró el corpus integrado.';return}
 try{loadCorpus(JSON.parse(embedded.textContent))}
 catch(e){status.textContent='Error al leer el corpus integrado.';console.error(e)}
 if(location.hash==='#biblioteca')requestAnimationFrame(()=>window.dispatchEvent(new Event('hashchange')));
},{once:true});
file.addEventListener('change',async()=>{const f=file.files?.[0];if(f)loadCorpus(await f.text())});
filter.addEventListener('change',()=>{renderResults();showLibraryIndex()});exportIndex.addEventListener('click',()=>{if(!blocks.length)return;const data={schema:'coso-COSO2013-local-index-v1',verification_status:'REVIEW_REQUIRED',source_file:file.files?.[0]?.name||'COSO_2013_texto_completo.txt (integrado)',warning:'Títulos inferidos de la primera línea; no son capítulos verificados. No equivale a páginas impresas.',units:blocks.map((b,i)=>({id:b.id,physical_unit:i+1,title_candidate:b.title,characters:b.body.length,contains_unreadable_marker:b.hasUnreadable,verification_status:b.status,printed_page:null,chapter_id:null}))};const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='COSO2013-indice-provisional-local.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)});search.addEventListener('input',()=>{renderResults();showLibraryIndex()});prev.addEventListener('click',()=>select(selected-1===2?1:selected-1));next.addEventListener('click',()=>select(selected+1===2?3:selected+1));
})();
