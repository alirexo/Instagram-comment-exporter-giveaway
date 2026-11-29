// All selection is local. A user can win once per draw; weights never exceed the configured cap.
export function parsePost(value) {
  let url;
  try { url = new URL(String(value).trim().replace(/^www\./, 'https://www.')); } catch { throw new Error('لینک کامل پست یا ریل اینستاگرام را وارد کنید.'); }
  const match = url.pathname.match(/^\/(p|reel|reels)\/([A-Za-z0-9_-]{1,20})\/?$/);
  if (url.protocol !== 'https:' || !['instagram.com','www.instagram.com'].includes(url.hostname) || url.username || url.password || url.port || !match) throw new Error('فقط لینک معتبر پست یا Reel اینستاگرام پذیرفته می‌شود.');
  return { post:match[2], url:`https://www.instagram.com/${match[1]}/${match[2]}/` };
}
export function safeAvatar(value) {
  try { const u = new URL(value); return u.protocol === 'https:' && !u.username && !u.password && (/(^|\.)cdninstagram\.com$/.test(u.hostname) || /(^|\.)fbcdn\.net$/.test(u.hostname)) ? u.href : ''; } catch { return ''; }
}
export function analyzeComments(comments) {
  const users = new Map(), ids = new Set();
  for (const row of comments) {
    if (ids.has(row.id)) continue;
    ids.add(row.id);
    const username = String(row.username).toLowerCase();
    if (!users.has(username)) users.set(username,{username,comments:0,mentions:0,hashtags:0,avatar:'',first:'',last:''});
    const user = users.get(username); user.comments++;
    const text = row.text || '';
    // One identical @account or #tag counts once within each comment; repeated use in other comments counts again.
    user.mentions += new Set(Array.from(text.matchAll(/(?:^|[^\p{L}\p{N}_.@])@([A-Za-z0-9._]{1,30})(?![A-Za-z0-9._])/gu), m=>m[1].toLowerCase())).size;
    user.hashtags += new Set(Array.from(text.matchAll(/(?:^|[^\p{L}\p{N}_#])#([\p{L}\p{N}_\u200c]+)(?![\p{L}\p{N}_\u200c])/gu), m=>m[1].toLowerCase())).size;
    user.avatar = safeAvatar(row.avatar) || user.avatar;
    if (row.time && Number.isFinite(Date.parse(row.time))) { const t=new Date(row.time).toISOString(); if(!user.first||t<user.first)user.first=t;if(!user.last||t>user.last)user.last=t; }
  }
  return [...users.values()].sort((a,b)=>b.comments-a.comments||a.username.localeCompare(b.username));
}
export function normalizeRules(input={}) {
  const positive=(v,label,max)=>{const n=Number(v);if(!Number.isSafeInteger(n)||n<1||n>max)throw new Error(`${label} باید عدد صحیح بین ۱ و ${max} باشد.`);return n;};
  const conditions={};
  for(const key of ['comments','mentions','hashtags']) if(input[key] !== null && input[key] !== undefined && input[key] !== '') conditions[key]=positive(input[key],'حداقل شرط',10000000); else conditions[key]=null;
  return {...conditions,weighted:input.weighted===true,cap:input.weighted===true?positive(input.cap,'سقف شانس',1000000):1,winners:positive(input.winners,'تعداد برندگان',1000),excludePrevious:input.excludePrevious===true};
}
export function eligibleUsers(users,rules,excluded=new Set()) {
  return users.filter(u=>!excluded.has(u.username)&&['comments','mentions','hashtags'].every(k=>rules[k]===null||u[k]>=rules[k])).map(u=>({...u,weight:rules.weighted?Math.min(u.comments,rules.cap):1}));
}
export function assessCoverage(snapshot,expected=null) {
  const s=snapshot.session||{}, cp=s.progress?.apiCheckpoint, warnings=[];
  if(!snapshot.comments.length)return {error:'coverageEmpty',warnings};
  if(expected!==null&&(!Number.isSafeInteger(expected)||expected<1))return {error:'coverageInvalidExpected',warnings};
  if(s.status==='collecting')return {error:'coverageActive',warnings};
  const directDone=s.status==='finished'&&s.settings?.mode==='api'&&cp&&!cp.topQueue?.length&&(!s.settings?.includeReplies||!cp.replyQueue?.length);
  const importedDone=s.status==='imported'&&s.importedCoverage==='pagination-ended';
  if(!directDone&&!importedDone)warnings.push('coverageUnknown');
  if((s.progress?.skipped||0)>0)warnings.push('coverageSkipped');
  const target=Math.max(expected||0,Number(cp?.expectedTotal)||0);
  if(snapshot.comments.length<target)warnings.push('coverageShort');
  return {error:'',warnings,target,count:snapshot.comments.length,needsConfirmation:warnings.length>0};
}
export function coverageCheck(snapshot,confirmation,expected=null) {
  const assessment=assessCoverage(snapshot,expected);
  return assessment.error||(assessment.needsConfirmation&&!confirmation?'coverageConfirmRequired':'');
}
export function randomInteger(max,random=crypto) {
  if(!Number.isSafeInteger(max)||max<1)throw new Error('مجموع شانس معتبر نیست.');
  const range=0x20000000000000,limit=range-(range%max),words=new Uint32Array(2);let value;
  do { random.getRandomValues(words);value=(words[0]&0x1fffff)*0x100000000+words[1]; } while(value>=limit);
  return value%max;
}
export function chooseWinners(pool,count,random=crypto) {
  if(!Number.isSafeInteger(count)||count<1||count>pool.length)throw new Error('تعداد برندگان از تعداد حساب‌های واجد شرایط بیشتر است.');
  const tree=new Float64Array(pool.length+1),weights=pool.map(u=>u.weight);
  let total=0;
  const add=(i,value)=>{for(let j=i+1;j<tree.length;j+=j&-j)tree[j]+=value;};
  weights.forEach((w,i)=>{if(!Number.isSafeInteger(w)||w<1)throw new Error('شانس نامعتبر است.');total+=w;add(i,w);});
  if(!Number.isSafeInteger(total))throw new Error('مجموع شانس بیش از ظرفیت است.');
  const result=[];
  for(let round=0;round<count;round++) {
    let target=randomInteger(total,random),index=0,step=2**Math.floor(Math.log2(pool.length));
    for(;step>=1;step=Math.floor(step/2)){const next=index+step;if(next<tree.length&&tree[next]<=target){target-=tree[next];index=next;}}
    result.push({...pool[index],rank:round+1});total-=weights[index];add(index,-weights[index]);weights[index]=0;
  }
  return result;
}
export async function datasetDigest(comments) {
  const canonical=[...comments].sort((a,b)=>a.id.localeCompare(b.id)).map(r=>[r.id,r.username,r.text,r.time||'']);
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(canonical)));
  return Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('');
}
