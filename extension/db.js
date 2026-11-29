const DATABASE_NAME = 'ig-comment-exporter-v1';
let databasePromise;

function requestResult(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function openDatabase() {
  if (!databasePromise) {
    databasePromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DATABASE_NAME, 3);
      request.onupgradeneeded = () => {
        const database = request.result;
        if (!database.objectStoreNames.contains('posts')) database.createObjectStore('posts', { keyPath: 'post' });
        if (!database.objectStoreNames.contains('draws')) {
          const draws = database.createObjectStore('draws', { keyPath: 'id' });
          draws.createIndex('byPost', 'post');
        }
        if (database.objectStoreNames.contains('sessions')) return;
        database.createObjectStore('sessions', { keyPath: 'post' });
        const comments = database.createObjectStore('comments', { keyPath: ['post', 'id'] });
        comments.createIndex('byPost', 'post');
      };
      request.onsuccess = () => {
        const database = request.result;
        database.onversionchange = () => database.close();
        resolve(database);
      };
      request.onerror = () => { databasePromise = undefined; reject(request.error); };
    });
  }
  return databasePromise;
}

async function transaction(stores, mode, operation) {
  const database = await openDatabase();
  const tx = database.transaction(stores, mode);
  const finished = new Promise((resolve, reject) => {
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error || new Error('Database transaction failed.'));
    tx.onabort = () => reject(tx.error || new Error('Database transaction aborted.'));
  });
  try {
    const result = await operation(tx);
    await finished;
    return result;
  } catch (error) {
    try { tx.abort(); } catch { /* The transaction may already have finished. */ }
    await finished.catch(() => {});
    throw error;
  }
}

export async function getSession(post) {
  return transaction(['sessions'], 'readonly', tx => requestResult(tx.objectStore('sessions').get(post)));
}

export async function listSessions() {
  const sessions = await transaction(['sessions'], 'readonly', tx => requestResult(tx.objectStore('sessions').getAll()));
  return sessions.sort((first, second) => (second.updatedAt || '').localeCompare(first.updatedAt || ''));
}

export async function beginSession(post, postUrl, tabId, settings) {
  return transaction(['sessions'], 'readwrite', async tx => {
    const store = tx.objectStore('sessions');
    const previous = await requestResult(store.get(post));
    const freshLease = previous?.status === 'collecting' && Date.now() - Date.parse(previous.updatedAt) < 45000;
    if (freshLease && previous.tabId !== tabId) {
      throw new Error('این پست در تب دیگری در حال بررسی است. ابتدا همان بررسی را متوقف کنید.');
    }
    const now = new Date().toISOString();
    const session = {
      ...previous,
      post, postUrl, tabId, settings,
      runId: crypto.randomUUID(),
      revision: previous?.revision || 0,
      count: previous?.count || 0,
      users: Object.assign(Object.create(null), previous?.users || {}),
      createdAt: previous?.createdAt || now,
      updatedAt: now,
      status: 'collecting',
      note: 'در حال خواندن کامنت‌های صفحه',
      progress: previous?.status !== 'finished' && previous?.settings?.mode === settings.mode
        && previous?.settings?.includeReplies === settings.includeReplies ? (previous.progress || {}) : {}
    };
    store.put(session);
    return session;
  });
}

export async function saveBatch(post, runId, tabId, rows, progress) {
  return transaction(['sessions', 'comments'], 'readwrite', async tx => {
    const sessions = tx.objectStore('sessions');
    const comments = tx.objectStore('comments');
    const session = await requestResult(sessions.get(post));
    if (!session || session.runId !== runId || session.tabId !== tabId) {
      throw new Error('این اجرای جمع‌آوری دیگر فعال نیست.');
    }
    session.users = Object.assign(Object.create(null), session.users || {});
    const uniqueRows = new Map(rows.map(row => [row.id, row]));
    for (const row of uniqueRows.values()) {
      if (!/^\d{1,30}$/.test(row.id) || !/^[a-zA-Z0-9._]{1,30}$/.test(row.username)) continue;
      const existing = await requestResult(comments.get([post, row.id]));
      if (!existing || JSON.stringify([existing.username,existing.text,existing.time]) !== JSON.stringify([row.username,row.text,row.time || existing.time])) session.revision = (session.revision || 0) + 1;
      if (!existing) {
        session.count += 1;
        session.users[row.username] = (session.users[row.username] || 0) + 1;
      } else if (existing.username !== row.username) {
        session.users[existing.username] -= 1;
        if (!session.users[existing.username]) delete session.users[existing.username];
        session.users[row.username] = (session.users[row.username] || 0) + 1;
      }
      comments.put({ ...existing, ...row, post, time: row.time || existing?.time || '',
        avatar: row.avatar || existing?.avatar || '', capturedAt: existing?.capturedAt || new Date().toISOString() });
    }
    session.updatedAt = new Date().toISOString();
    session.progress = progress || session.progress;
    sessions.put(session);
    return session.count;
  });
}

export async function setSessionStatus(post, runId, status, note) {
  return transaction(['sessions'], 'readwrite', async tx => {
    const store = tx.objectStore('sessions');
    const session = await requestResult(store.get(post));
    if (!session || session.runId !== runId) return;
    session.status = status;
    session.note = note;
    session.updatedAt = new Date().toISOString();
    store.put(session);
  });
}

export async function readSnapshot(post) {
  return transaction(['sessions', 'comments', 'draws', 'posts'], 'readonly', async tx => {
    const session = await requestResult(tx.objectStore('sessions').get(post));
    const comments = await requestResult(tx.objectStore('comments').index('byPost').getAll(post));
    const draws = await requestResult(tx.objectStore('draws').index('byPost').getAll(post));
    const preview = await requestResult(tx.objectStore('posts').get(post)) || session?.preview;
    return { session: session ? {...session, preview} : undefined, comments, draws, exportedAt: new Date().toISOString() };
  });
}

export async function deleteSession(post, expectedRunId) {
  return transaction(['sessions', 'comments', 'draws'], 'readwrite', async tx => {
    const sessions = tx.objectStore('sessions');
    const current = await requestResult(sessions.get(post));
    if (current && current.runId !== expectedRunId) throw new Error('وضعیت بررسی تغییر کرده است. دوباره تلاش کنید.');
    const comments = tx.objectStore('comments');
    await new Promise((resolve, reject) => {
      const cursor = comments.index('byPost').openCursor(IDBKeyRange.only(post));
      cursor.onerror = () => reject(cursor.error);
      cursor.onsuccess = () => {
        if (!cursor.result) { resolve(); return; }
        cursor.result.delete();
        cursor.result.continue();
      };
    });
    const draws = tx.objectStore('draws');
    for (const draw of await requestResult(draws.index('byPost').getAll(post))) draws.delete(draw.id);
    sessions.delete(post);
  });
}

// Only the background worker calls this before servicing any message in a new browser session.
export async function resetWorkspace() {
  return transaction(['sessions','comments','draws','posts'],'readwrite',tx=>{
    for(const name of ['sessions','comments','draws','posts'])tx.objectStore(name).clear();
  });
}
export async function storeDraw(draw,expectedRevision,expectedRunId) {
  return transaction(['sessions','draws'],'readwrite',async tx=>{
    const session=await requestResult(tx.objectStore('sessions').get(draw.post));
    if(!session || session.status==='collecting' || session.runId!==expectedRunId || (session.revision||0)!==expectedRevision)throw new Error('داده‌ها هنگام قرعه‌کشی تغییر کردند؛ دوباره پیش‌نمایش را بررسی کنید.');
    if (draw.rules.excludePrevious) {
      const history = await requestResult(tx.objectStore('draws').index('byPost').getAll(draw.post));
      const excluded = new Set(history.flatMap(item=>item.winners.map(w=>w.username)));
      if (draw.winners.some(w=>excluded.has(w.username))) throw new Error('برندگان قبلی هنگام قرعه‌کشی تغییر کردند؛ دوباره بررسی کنید.');
    }
    session.drawRevision = (session.drawRevision || 0) + 1;
    session.updatedAt = new Date().toISOString();
    tx.objectStore('sessions').put(session);
    tx.objectStore('draws').add(draw);
  });
}
export async function importSnapshot(snapshot) {
  return transaction(['sessions','comments','draws'],'readwrite',async tx=>{
    const {session,comments,draws=[]}=snapshot;
    const sessions=tx.objectStore('sessions');
    if(await requestResult(sessions.get(session.post)))throw new Error('این پست داده دارد. ابتدا خروجی بگیرید و دادهٔ پست را پاک کنید، سپس فایل را وارد کنید.');
    const users=Object.create(null);
    for(const row of comments){users[row.username]=(users[row.username]||0)+1;tx.objectStore('comments').put({...row,post:session.post});}
    const stored={...session,runId:crypto.randomUUID(),tabId:null,status:'imported',importedAt:new Date().toISOString(),coverageReview:null,count:comments.length,revision:comments.length,drawRevision:draws.length,users,updatedAt:new Date().toISOString(),note:'فایل وارد شد و برای بررسی آماده است.'};
    sessions.put(stored);
    for(const draw of draws)tx.objectStore('draws').add({...draw,id:crypto.randomUUID(),post:session.post,imported:true});
    return stored.post;
  });
}

export async function listPosts() {
  const posts = await transaction(['posts'], 'readonly', tx=>requestResult(tx.objectStore('posts').getAll()));
  return posts.sort((a,b)=>(a.addedAt||'').localeCompare(b.addedAt||''));
}
export async function savePostPreview(post) {
  return transaction(['posts'],'readwrite',async tx=>{
    const store=tx.objectStore('posts');
    const previous=await requestResult(store.get(post.post));
    const record={...previous,...post,addedAt:previous?.addedAt||new Date().toISOString(),updatedAt:new Date().toISOString()};
    store.put(record);return record;
  });
}

export async function removePost(post, expectedRunId) {
  return transaction(['sessions','comments','draws','posts'],'readwrite',async tx=>{
    const sessions=tx.objectStore('sessions');
    const current=await requestResult(sessions.get(post));
    if(current?.runId!==expectedRunId)throw new Error('وضعیت بررسی تغییر کرده است. دوباره تلاش کنید.');
    for(const name of ['comments','draws']) {
      await new Promise((resolve,reject)=>{
        const cursor=tx.objectStore(name).index('byPost').openCursor(IDBKeyRange.only(post));
        cursor.onerror=()=>reject(cursor.error);
        cursor.onsuccess=()=>{if(!cursor.result){resolve();return;}cursor.result.delete();cursor.result.continue();};
      });
    }
    sessions.delete(post);
    tx.objectStore('posts').delete(post);
  });
}

export async function saveCoverageReview(post,runId,revision,expected=null){
  if(expected!==null&&(!Number.isSafeInteger(expected)||expected<1))throw new Error('تعداد کامنت اینستاگرام باید عدد صحیح مثبت باشد یا خالی بماند.');
  return transaction(['sessions'],'readwrite',async tx=>{
    const store=tx.objectStore('sessions'),session=await requestResult(store.get(post));
    if(!session||session.runId!==runId||(session.revision||0)!==revision||session.status==='collecting')throw new Error('داده‌ها هنگام قرعه‌کشی تغییر کردند؛ دوباره پیش‌نمایش را بررسی کنید.');
    session.coverageReview={runId,revision,expected,reviewedAt:new Date().toISOString()};store.put(session);return session.coverageReview;
  });
}
