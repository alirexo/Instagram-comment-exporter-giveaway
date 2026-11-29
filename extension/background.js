import {readPostPreview} from './post-preview.js';
import {safeAvatar} from './raffle.js';
import { beginSession, getSession, saveBatch, setSessionStatus, deleteSession, resetWorkspace, savePostPreview, removePost } from './db.js';

const controls = new Map();
const initialized = (async () => {
  const current = await chrome.storage.session.get('workspaceEpoch');
  if (!current.workspaceEpoch) {
    await resetWorkspace();
    await chrome.storage.session.set({ workspaceEpoch: crypto.randomUUID() });
  }
})();
// Browser startup also initializes the session before a restored panel can read it.
chrome.runtime.onStartup.addListener(() => { initialized.catch(console.error); });


function instagramOrigin(rawUrl) {
  try {
    const url = new URL(rawUrl);
    return url.protocol === 'https:' && ['www.instagram.com', 'instagram.com'].includes(url.hostname);
  } catch { return false; }
}

async function collectorMessage(tabId, message) {
  const response = await chrome.tabs.sendMessage(tabId, message);
  if (!response?.ok) throw new Error(response?.error || 'پاسخی از جمع‌آوری‌کننده دریافت نشد.');
  return response;
}

function missingCollector(error) {
  return /Receiving end does not exist|Could not establish connection|No tab with id|message port closed|tab was closed/i.test(String(error));
}

function getPostCode(rawUrl) {
  try {
    const url = new URL(rawUrl);
    if (!['www.instagram.com', 'instagram.com'].includes(url.hostname) || url.protocol !== 'https:') return null;
    return url.pathname.match(/^\/(?:p|reel|reels)\/([A-Za-z0-9_-]{1,20})\/?$/)?.[1] || null;
  } catch { return null; }
}

chrome.action.onClicked.addListener(tab => {
  chrome.tabs.create({ url: chrome.runtime.getURL(`panel.html?tab=${tab.id}`) });
});

function serializeControl(tabId, operation) {
  const previous = controls.get(tabId) || Promise.resolve();
  const next = previous.catch(() => {}).then(operation);
  controls.set(tabId, next);
  next.finally(() => {
    if (controls.get(tabId) === next) controls.delete(tabId);
  }).catch(() => {});
  return next;
}

async function waitForPost(tabId,post) {
  const deadline=Date.now()+30000;
  while(Date.now()<deadline){
    const tab=await chrome.tabs.get(tabId);
    if(tab.status==='complete'){
      if(getPostCode(tab.url)!==post)throw new Error('صفحه به پست انتخاب‌شده نرسید. ورود حساب یا تغییر مسیر اینستاگرام را بررسی کنید.');
      return tab;
    }
    await new Promise(resolve=>setTimeout(resolve,300));
  }
  throw new Error('بارگذاری پست بیش از حد طول کشید. اتصال و ورود حساب را بررسی و دوباره شروع کنید.');
}
async function openPost(url,active=false) {
  const post=getPostCode(url);if(!post)throw new Error('لینک پست معتبر نیست.');
  const parsed=new URL(url),clean=`https://www.instagram.com${parsed.pathname.replace(/\/?$/,'/')}`;
  const tabs=await chrome.tabs.query({url:['https://www.instagram.com/*','https://instagram.com/*']});
  let tab=tabs.find(item=>getPostCode(item.url)===post);
  if(!tab)tab=await chrome.tabs.create({url:clean,active});
  else if(active)await chrome.tabs.update(tab.id,{active:true});
  return {tabId:tab.id,post};
}
async function startPost(message){
  const post=getPostCode(message.url);if(!post)throw new Error('لینک پست معتبر نیست.');
  return serializeControl(`post:${post}`,async()=>{
    const opened=await openPost(message.url,false);
    return serializeControl(opened.tabId,()=>start({...message,post,tabId:opened.tabId}));
  });
}

async function start(message) {
  const tab = await waitForPost(message.tabId,message.post);
  const post = getPostCode(tab.url);
  if (!post || post !== message.post) throw new Error('پست انتخاب‌شده را در تب اینستاگرام باز کنید و روی آیکون افزونه بزنید.');
  await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['api.js', 'collector.js'] });
  // Flush an earlier run before replacing its token. Batch writes do not use the control queue.
  await collectorMessage(tab.id, { type: 'IGCE_PREPARE' });
  const settings = {
    intervalMs: Math.max(1000, Math.min(10000, Number(message.settings?.intervalMs) || 2000)),
    includeReplies: message.settings?.includeReplies !== false,
    mode: message.settings?.mode === 'dom' ? 'dom' : 'api'
  };
  const session = await beginSession(post, `https://www.instagram.com/p/${post}/`, tab.id, settings);
  try {
    await collectorMessage(tab.id, { type: 'IGCE_START', session });
  } catch (error) {
    await setSessionStatus(post, session.runId, 'error', 'اتصال به صفحه برقرار نشد. صفحه را رفرش و دوباره شروع کنید.');
    throw error;
  }
  return { post, tabId:tab.id, runId: session.runId };
}

async function pause(message) {
  const session = await getSession(message.post);
  if (!session) return;
  if (!Number.isInteger(session.tabId)) return;
  try {
    await collectorMessage(session.tabId, { type: 'IGCE_PAUSE', runId: session.runId });
  } catch (error) {
    if (!missingCollector(error)) throw error;
    // Closing or navigating the tab can remove the collector. Committed records remain intact.
  }
  await setSessionStatus(session.post, session.runId, 'paused', 'بررسی متوقف شد؛ داده‌های ذخیره‌شده قابل خروجی‌گرفتن هستند.');
}

async function handle(message, sender) {
  if (!message?.type?.startsWith('IGCE_')) return;
  await initialized;
  const fromPanel = sender.id === chrome.runtime.id && sender.url?.startsWith(chrome.runtime.getURL(''));
  if (message.type === 'IGCE_BATCH' || message.type === 'IGCE_STATUS') {
    if (!sender.tab || !instagramOrigin(sender.url)) throw new Error('صفحهٔ ارسال‌کننده معتبر نیست.');
    const session = await getSession(message.post);
    if (session?.tabId !== sender.tab.id || session?.runId !== message.runId) throw new Error('اجرای منقضی‌شده');
    if (message.type === 'IGCE_BATCH') {
      if (!Array.isArray(message.rows) || message.rows.length > 200) throw new Error('دستهٔ داده معتبر نیست.');
      return saveBatch(message.post, message.runId, sender.tab.id, message.rows, message.progress);
    }
    if (!['collecting', 'paused', 'stalled', 'blocked', 'error', 'finished'].includes(message.status)) throw new Error('وضعیت معتبر نیست.');
    return setSessionStatus(message.post, message.runId, message.status, String(message.note || '').slice(0,600));
  }
  if (!fromPanel) throw new Error('این فرمان فقط از پنل افزونه قابل اجراست.');
  if (message.type === 'IGCE_READY') return { temporary: true };
  if (message.type === 'IGCE_START_POST') return startPost(message);
  if (message.type === 'IGCE_OPEN_POST') {
    const post = getPostCode(message.url);
    if (!post) throw new Error('لینک پست معتبر نیست.');
    const url = new URL(message.url);
    const clean = `https://www.instagram.com${url.pathname.endsWith('/') ? url.pathname : url.pathname+'/'}`;
    const tabs = await chrome.tabs.query({url:['https://www.instagram.com/*','https://instagram.com/*']});
    let tab = tabs.find(item=>getPostCode(item.url)===post);
    if (tab) { await chrome.tabs.update(tab.id,{active:true}); }
    else tab = await chrome.tabs.create({url:clean,active:true});
    return {tabId:tab.id,post};
  }
  if (message.type === 'IGCE_PREVIEW_POST') {
    const post=getPostCode(message.url);
    if(!post) throw new Error('لینک پست معتبر نیست.');
    return serializeControl(`post:${post}`,async()=>{
      const tabs=await chrome.tabs.query({url:['https://www.instagram.com/*','https://instagram.com/*']});
      let tab=tabs.find(item=>getPostCode(item.url)===post);
      if(!tab)tab=await chrome.tabs.create({url:message.url,active:false});
      for(let i=0;i<30;i++) { const state=await chrome.tabs.get(tab.id);if(state.status==='complete')break;await new Promise(r=>setTimeout(r,400)); }
      let preview={post,url:message.url,title:'',caption:'',thumbnail:'',owner:'',metadataStatus:'unavailable'};
      try { const result=await chrome.scripting.executeScript({target:{tabId:tab.id},func:readPostPreview,args:[post]});const value=result?.[0]?.result;if(value?.post===post)preview={...preview,...value,url:message.url}; }
      catch { /* Keep the added post available for manual selection even if a preview is unavailable. */ }
      preview.thumbnail=safeAvatar(preview.thumbnail);preview.tabId=tab.id;
      return savePostPreview(preview);
    });
  }
  if (message.type === 'IGCE_START_REQUEST') return serializeControl(`post:${message.post}`, () => serializeControl(message.tabId, () => start(message)));
  if (message.type === 'IGCE_REMOVE_POST') {
    if(!/^[A-Za-z0-9_-]{1,20}$/.test(message.post||''))throw new Error('لینک پست معتبر نیست.');
    return serializeControl(`post:${message.post}`,async()=>{
      const current=await getSession(message.post);
      const operation=async()=>{
        if(current)await pause({post:message.post});
        await removePost(message.post,current?.runId);
      };
      if(Number.isInteger(current?.tabId))await serializeControl(current.tabId,operation);else await operation();
      const preferences=await chrome.storage.session.get('selectedPost');
      if(preferences.selectedPost===message.post)await chrome.storage.session.remove('selectedPost');
      return {post:message.post,removed:true};
    });
  }
  if (message.type === 'IGCE_PAUSE_REQUEST') {
    const session = await getSession(message.post);
    return serializeControl(session?.tabId ?? message.post, () => pause(message));
  }
  if (message.type === 'IGCE_FLUSH_REQUEST') {
    const session = await getSession(message.post);
    if (session && Number.isInteger(session.tabId)) {
      try {
        await collectorMessage(session.tabId, { type: 'IGCE_FLUSH', runId: session.runId });
      } catch (error) {
        if (!missingCollector(error)) throw error;
        return { flushed: false };
      }
    }
    return { flushed: true };
  }
  if (message.type === 'IGCE_DELETE_REQUEST') {
    const session = await getSession(message.post);
    if (!session) return;
    return serializeControl(session.tabId, async () => {
      await pause(message);
      await deleteSession(message.post, message.runId);
    });
  }
  throw new Error('فرمان ناشناخته');
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message?.type?.startsWith('IGCE_')) return false;
  handle(message, sender).then(data => sendResponse({ ok: true, data })).catch(error => sendResponse({ ok: false, error: error.message }));
  return true;
});
