import {excelEnglish} from './excel-locale.js';
import {parsePost,safeAvatar,normalizeRules} from './raffle.js';
const MAX_FILE=100*1024*1024,MAX_XML=180*1024*1024,MAX_ROWS=300000;
function text(v,max=100000){return typeof v==='string'?v.slice(0,max):'';}
function date(v){return typeof v==='string'&&Number.isFinite(Date.parse(v))?new Date(v).toISOString():'';}
function validId(v){return typeof v==='string'&&/^\d{1,30}$/.test(v);}
export function validateSnapshot(raw) {
  if(!raw||!Array.isArray(raw.comments)||raw.comments.length>MAX_ROWS)throw new Error('فایل باید حداکثر ۳۰۰ هزار ردیف کامنت داشته باشد.');
  const post=String(raw.session?.post||'');
  const link=parsePost(`https://www.instagram.com/p/${post}/`);
  const ids=new Map();
  for(const r of raw.comments) {
    if(!r || !validId(r.id) || !/^[A-Za-z0-9._]{1,30}$/.test(r.username||'') || typeof r.text!=='string')throw new Error('یک ردیف شناسه، نام کاربری یا متن معتبر ندارد. شناسه‌های بلند باید متن باشند.');
    const row={id:r.id,username:r.username.toLowerCase(),text:text(r.text),time:date(r.time),avatar:safeAvatar(r.avatar),parentId:validId(r.parentId)?r.parentId:'',source:['api','page','import'].includes(r.source)?r.source:'import',url:`${link.url}c/${r.id}/`,capturedAt:date(r.capturedAt)};
    if(ids.has(row.id) && JSON.stringify(ids.get(row.id))!==JSON.stringify(row))throw new Error('شناسهٔ تکراری با اطلاعات متفاوت در فایل وجود دارد.');
    ids.set(row.id,row);
  }
  if(!ids.size)throw new Error('هیچ کامنتی در فایل وجود ندارد.');
  const previous=raw.session||{};
  const importedCoverage=(previous.status==='finished'&&previous.settings?.mode==='api'&&previous.progress?.apiCheckpoint&&!previous.progress.apiCheckpoint.topQueue?.length&&(!previous.settings.includeReplies||!previous.progress.apiCheckpoint.replyQueue?.length)&&!(previous.progress?.skipped>0))||previous.importedCoverage==='pagination-ended'?'pagination-ended':'unverified';
  const draws=[];
  for(const d of (Array.isArray(raw.draws)?raw.draws:[]).slice(0,100)) {
    let rules;try{rules=normalizeRules(d.rules)}catch{throw new Error('تنظیمات یک قرعه‌کشی ذخیره‌شده معتبر نیست.');}
    if(!Array.isArray(d.winners)||d.winners.length>1000)throw new Error('لیست برندگان معتبر نیست.');
    const winners=d.winners.map((w,i)=>{
      if(!/^[a-zA-Z0-9._]{1,30}$/.test(w.username||''))throw new Error('نام برنده معتبر نیست.');
      const metrics={};for(const k of ['comments','mentions','hashtags','weight']){if(!Number.isSafeInteger(w[k])||w[k]<0||w[k]>1e9)throw new Error('آمار برنده معتبر نیست.');metrics[k]=w[k];}
      return {...metrics,username:w.username.toLowerCase(),rank:i+1,avatar:safeAvatar(w.avatar)};
    });
    if(new Set(winners.map(w=>w.username)).size!==winners.length)throw new Error('برندگان تکراری در یک قرعه‌کشی وجود دارند.');
    draws.push({id:crypto.randomUUID(),post,createdAt:date(d.createdAt)||new Date().toISOString(),title:text(d.title,100),rules,winners,eligibleCount:Number(d.eligibleCount)||0,totalWeight:Number(d.totalWeight)||0,datasetHash:text(d.datasetHash,64),datasetCount:Number(d.datasetCount)||0,coverage:text(d.coverage,500),coverageOverride:d.coverageOverride===true,coverageWarnings:Array.isArray(d.coverageWarnings)?d.coverageWarnings.filter(v=>typeof v==='string').slice(0,10):[],expectedCount:Number.isSafeInteger(d.expectedCount)&&d.expectedCount>0?d.expectedCount:null,imported:true});
  }
  const expected=Number(previous.progress?.apiCheckpoint?.expectedTotal);
  const preview=previous.preview && previous.preview.post===post ? {post,url:link.url,title:text(previous.preview.title,240),caption:text(previous.preview.caption,2000),thumbnail:safeAvatar(previous.preview.thumbnail),owner:text(previous.preview.owner,30),metadataStatus:'imported'} : undefined;
  return {session:{post,preview,postUrl:link.url,status:'imported',settings:{mode:'import',includeReplies:previous.settings?.includeReplies===true},importedCoverage,progress:{skipped:Number(previous.progress?.skipped)||0,apiCheckpoint:Number.isFinite(expected)&&expected>0?{expectedTotal:expected}:undefined},createdAt:date(previous.createdAt)||new Date().toISOString()},comments:[...ids.values()],draws};
}
function xml(str){if(/<!DOCTYPE|<!ENTITY/i.test(str))throw new Error('XML نامعتبر است.');const doc=new DOMParser().parseFromString(str,'application/xml');if(doc.querySelector('parsererror'))throw new Error('ساختار Excel قابل خواندن نیست.');return doc;}
function children(node,name){return Array.from(node.getElementsByTagNameNS('*',name));}
async function unzip(buffer) {
  const bytes=new Uint8Array(buffer),view=new DataView(buffer);let end=-1;
  for(let i=bytes.length-22;i>=Math.max(0,bytes.length-65557);i--)if(view.getUint32(i,true)===0x06054b50){end=i;break;}
  if(end<0)throw new Error('فایل XLSX معتبر نیست.');
  if(view.getUint16(end+4,true)||view.getUint16(end+6,true))throw new Error('ZIP چندبخشی پشتیبانی نمی‌شود.');
  const count=view.getUint16(end+10,true);let pos=view.getUint32(end+16,true),total=0;const result=new Map();
  if(count>2000)throw new Error('تعداد فایل‌های داخلی Excel بیش از حد است.');
  for(let i=0;i<count;i++) {
    if(pos+46>bytes.length||view.getUint32(pos,true)!==0x02014b50)throw new Error('فهرست ZIP نامعتبر است.');
    const flags=view.getUint16(pos+8,true),method=view.getUint16(pos+10,true),size=view.getUint32(pos+20,true),plain=view.getUint32(pos+24,true),nameLen=view.getUint16(pos+28,true),extra=view.getUint16(pos+30,true),comment=view.getUint16(pos+32,true),offset=view.getUint32(pos+42,true);
    if(pos+46+nameLen+extra+comment>bytes.length)throw new Error('ورودی ZIP ناقص است.');
    const name=new TextDecoder().decode(bytes.subarray(pos+46,pos+46+nameLen));pos+=46+nameLen+extra+comment;
    if(!/^xl\/(worksheets\/[^/]+\.xml|sharedStrings\.xml|workbook\.xml|_rels\/workbook\.xml\.rels)$/.test(name))continue;
    total+=plain;if(plain>MAX_XML||total>MAX_XML||flags&1||![0,8].includes(method))throw new Error('فایل فشرده بیش از حد بزرگ یا رمزدار است.');
    if(offset+30>bytes.length||view.getUint32(offset,true)!==0x04034b50)throw new Error('بخش ZIP خراب است.');
    const start=offset+30+view.getUint16(offset+26,true)+view.getUint16(offset+28,true);if(start+size>bytes.length)throw new Error('فایل Excel ناقص است.');
    let data=bytes.subarray(start,start+size);
    if(method===8){const reader=new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(),parts=[];let length=0;try{while(true){const {value,done}=await reader.read();if(done)break;length+=value.length;if(length>plain||length>MAX_XML){await reader.cancel();throw new Error('حجم بازشدهٔ Excel معتبر نیست.');}parts.push(value);}}finally{reader.releaseLock();}data=new Uint8Array(length);let at=0;for(const part of parts){data.set(part,at);at+=part.length;}}
    if(data.length!==plain)throw new Error('حجم داخلی Excel تطابق ندارد.');
    result.set(name,new TextDecoder().decode(data));
  }
  return result;
}
function sheetRows(str,shared) {
  return children(xml(str),'row').map(row=>{
    const cells=[];
    for(const cell of children(row,'c')){
      const ref=cell.getAttribute('r')||'';const col=ref.match(/^[A-Z]+/)?.[0];if(!col)continue;let index=0;for(const char of col)index=index*26+char.charCodeAt(0)-64;index--;if(index>100)continue;
      const type=cell.getAttribute('t'),v=children(cell,'v')[0]?.textContent||'';
      if(children(cell,'f').length)throw new Error('فایل حاوی فرمول است؛ از خروجی اصلی افزونه استفاده کنید.');
      cells[index]=type==='s'?(shared[Number(v)]??''):type==='inlineStr'?children(cell,'t').map(t=>t.textContent).join(''):v;
    }
    return cells;
  });
}
export async function readImport(file) {
  if(file.size>MAX_FILE)throw new Error('حداکثر حجم فایل ورودی ۱۰۰ مگابایت است.');
  if(/\.json$/i.test(file.name)) {let raw;try{raw=JSON.parse(await file.text());}catch{throw new Error('فایل JSON قابل خواندن نیست.');}return validateSnapshot(raw);}
  if(!/\.xlsx$/i.test(file.name))throw new Error('فقط پشتیبان JSON یا Excel XLSX خروجی افزونه را انتخاب کنید.');
  const entries=await unzip(await file.arrayBuffer()),shared=entries.has('xl/sharedStrings.xml')?children(xml(entries.get('xl/sharedStrings.xml')),'si').map(n=>children(n,'t').map(t=>t.textContent).join('')):[];
  if(!entries.get('xl/workbook.xml')||!entries.get('xl/_rels/workbook.xml.rels'))throw new Error('ساختار کتاب Excel ناقص است.');
  const relations=new Map(children(xml(entries.get('xl/_rels/workbook.xml.rels')),'Relationship').map(n=>[n.getAttribute('Id'),n.getAttribute('Target')]));
  const sheets=new Map();
  for(const s of children(xml(entries.get('xl/workbook.xml')),'sheet')) {const id=s.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','id'),target=relations.get(id);if(!target)continue;const normalized=target.startsWith('/')?target.slice(1):'xl/'+target.replace(/^\.\//,'');if(!/^xl\/worksheets\/[^/]+\.xml$/.test(normalized)||!entries.has(normalized))continue;sheets.set(s.getAttribute('name'),normalized);}
  const commentsSheet=sheets.get('کامنت‌ها')||sheets.get('Comments');
  const infoSheet=sheets.get('اطلاعات بررسی')||sheets.get('Review info');
  if(!commentsSheet)throw new Error('برگهٔ «کامنت‌ها» وجود ندارد. فایل آمار یا برندگان به‌تنهایی کافی نیست.');
  const rows=sheetRows(entries.get(commentsSheet),shared),rawHeaders=rows.shift()||[];
  const reverse=new Map(Object.entries(excelEnglish).map(([fa,en])=>[en,fa]));
  const headers=rawHeaders.map(h=>reverse.get(h)||h);
  for(const name of ['شناسه کامنت','نام کاربری','متن کامنت'])if(!headers.includes(name))throw new Error('ستون‌های فایل با خروجی افزونه سازگار نیست.');
  if(rows.length>MAX_ROWS)throw new Error('حداکثر ۳۰۰ هزار ردیف پشتیبانی می‌شود.');
  const at=(r,name)=>r[headers.indexOf(name)]||'';
  const comments=rows.filter(r=>r.some(Boolean)).map(r=>({id:at(r,'شناسه کامنت'),username:at(r,'نام کاربری'),text:at(r,'متن کامنت'),time:at(r,'زمان UTC'),parentId:at(r,'شناسه والد پاسخ'),source:at(r,'روش دریافت'),capturedAt:at(r,'زمان دریافت UTC'),avatar:at(r,'عکس پروفایل')}));
  let post='';if(infoSheet){const info=sheetRows(entries.get(infoSheet),shared);post=info.find(r=>r[0]==='پست'||r[0]==='Post')?.[1]||'';}
  if(!post){const link=rows.map(r=>at(r,'لینک کامنت')).find(Boolean);if(link)post=new URL(link).pathname.split('/')[2];}
  return validateSnapshot({session:{post,status:'imported'},comments});
}
export function backupBlob(snapshot) {
  return new Blob([JSON.stringify({format:'comment-studio',version:2,...snapshot})],{type:'application/json;charset=utf-8'});
}
