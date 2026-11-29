(() => {
  if (globalThis.__IG_COMMENT_EXPORTER_V1__) return;

  const COMMENT_SELECTOR = 'a[href*="/c/"], a[href*="comment_id="]';
  const IDLE_ROUNDS = 20;
  const reservedNames = new Set(['p', 'reel', 'reels', 'explore', 'accounts', 'direct', 'stories', 'about', 'legal']);
  let session;
  let active = false;
  let observer;
  let controller;
  let loopPromise = Promise.resolve();
  let flushChain = Promise.resolve();
  let scanTimer;
  let lastAnchor;
  let phase = 'comments';
  let idle = 0;
  let skipped = 0;
  let lastMoreClick = 0;
  let tick = 0;
  let apiCheckpoint;
  const known = new Map();
  const pending = new Map();
  const scanRoots = new Set();
  let skippedAnchors = new WeakSet();
  let replyAttempts = new WeakMap();

  function postCode() {
    return location.pathname.match(/^\/(?:p|reel|reels)\/([A-Za-z0-9_-]+)\/?$/)?.[1] || null;
  }

  async function send(message) {
    const response = await chrome.runtime.sendMessage(message);
    if (!response?.ok) throw new Error(response?.error || 'ارتباط با بخش ذخیره‌سازی قطع شد. پنل را دوباره باز کنید.');
    return response.data;
  }

  function profileName(anchor) {
    try {
      const url = new URL(anchor.getAttribute('href'), location.origin);
      if (!['www.instagram.com', 'instagram.com'].includes(url.hostname)) return null;
      const name = url.pathname.match(/^\/([A-Za-z0-9._]{1,30})\/?$/)?.[1];
      if (!name || reservedNames.has(name.toLowerCase()) || !anchor.textContent.trim()) return null;
      return name.toLowerCase();
    } catch { return null; }
  }

  function identify(anchor) {
    try {
      const url = new URL(anchor.getAttribute('href'), location.origin);
      if (!['www.instagram.com', 'instagram.com'].includes(url.hostname)) return null;
      const match = url.pathname.match(/^\/(?:p|reel|reels)\/([A-Za-z0-9_-]+)\/(?:c\/(\d+)\/?)?$/);
      if (!match || match[1] !== session.post) return null;
      const id = match[2] || url.searchParams.get('reply_comment_id') || url.searchParams.get('comment_id');
      return /^\d{1,30}$/.test(id || '') ? id : null;
    } catch { return null; }
  }

  function readComment(anchor) {
    const id = identify(anchor);
    if (!id) return null;
    let header = anchor.parentElement;
    let username;
    for (let depth = 0; header && depth < 6; depth += 1, header = header.parentElement) {
      if (header.querySelectorAll('time').length > 1 || header.querySelectorAll(COMMENT_SELECTOR).length > 1) return null;
      username = Array.from(header.querySelectorAll('a[href]')).map(profileName).find(Boolean);
      if (username) break;
    }
    if (!header || !username || !header.parentElement) return null;
    const timeValue = anchor.querySelector('time')?.getAttribute('datetime') || header.querySelector('time')?.getAttribute('datetime');
    const time = timeValue && Number.isFinite(Date.parse(timeValue)) ? new Date(timeValue).toISOString() : '';
    const card = header.parentElement;
    const copy = card.cloneNode(true);
    const headerIndex = Array.from(card.children).indexOf(header);
    if (headerIndex >= 0) copy.children[headerIndex]?.remove();
    copy.querySelectorAll('button, [role="button"], time, script, style').forEach(element => element.remove());
    copy.querySelectorAll('br').forEach(element => element.replaceWith('\n'));
    const text = copy.textContent.replace(/\u00a0/g, ' ').trim();
    const avatar = header.querySelector('img')?.src || card.parentElement?.querySelector('img[alt*="profile"], img[alt*="نمایه"]')?.src || '';
    return { id, username, text, time, avatar, url: `https://www.instagram.com/p/${session.post}/c/${id}/` };
  }

  function scan(root) {
    if (!session || postCode() !== session.post || !root?.querySelectorAll) return;
    const anchors = [];
    if (root.matches?.(COMMENT_SELECTOR)) anchors.push(root);
    anchors.push(...root.querySelectorAll(COMMENT_SELECTOR));
    for (const anchor of anchors) {
      const row = readComment(anchor);
      if (!row) {
        if (identify(anchor) && !skippedAnchors.has(anchor)) {
          skippedAnchors.add(anchor);
          skipped += 1;
        }
        continue;
      }
      const signature = JSON.stringify([row.username, row.text, row.time]);
      if (!known.has(row.id)) lastAnchor = anchor;
      if (known.get(row.id) === signature) continue;
      known.set(row.id, signature);
      pending.set(row.id, row);
    }
  }

  function queueMutations(mutations) {
    if (!active || postCode() !== session.post) return;
    for (const mutation of mutations) {
      for (const node of mutation.addedNodes) {
        if (node.nodeType === Node.ELEMENT_NODE) scanRoots.add(node);
      }
      const changedText = mutation.type === 'characterData' || Array.from(mutation.addedNodes).some(node => node.nodeType === Node.TEXT_NODE);
      if (changedText) {
        const parent = mutation.type === 'characterData' ? mutation.target.parentElement : mutation.target;
        if (parent) scanRoots.add(parent.closest('li') || parent.parentElement?.parentElement || parent);
      }
    }
    if (!scanTimer) scanTimer = setTimeout(() => {
      scanTimer = undefined;
      drainScans();
      flush().catch(error => finish('error', error.message));
    }, 250);
  }

  function drainScans() {
    if (observer) queueMutations(observer.takeRecords());
    for (const root of scanRoots) {
      if (root.isConnected) scan(root);
    }
    scanRoots.clear();
  }

  function progress() {
    return { phase, idleRounds: idle, seenInThisPage: known.size, skipped,
      mode: session?.settings.mode, apiCheckpoint, lastScanAt: new Date().toISOString() };
  }

  function flush() {
    const current = session;
    if (!current) return Promise.resolve();
    const task = async () => {
      drainScans();
      if (!pending.size) {
        await send({ type: 'IGCE_BATCH', post: current.post, runId: current.runId, rows: [], progress: progress() });
        return;
      }
      while (pending.size) {
        const batch = Array.from(pending.values()).slice(0, 200);
        await send({ type: 'IGCE_BATCH', post: current.post, runId: current.runId, rows: batch, progress: progress() });
        for (const row of batch) {
          if (pending.get(row.id) === row) pending.delete(row.id);
        }
      }
    };
    flushChain = flushChain.catch(() => {}).then(task);
    return flushChain;
  }

  function delay(milliseconds, signal) {
    return new Promise(resolve => {
      if (signal.aborted) { resolve(); return; }
      const timer = setTimeout(done, milliseconds);
      function done() {
        clearTimeout(timer);
        signal.removeEventListener('abort', done);
        resolve();
      }
      signal.addEventListener('abort', done, { once: true });
    });
  }

  function cleanUp() {
    drainScans();
    active = false;
    controller?.abort();
    if (observer) {
      observer.disconnect();
      observer = undefined;
    }
    clearTimeout(scanTimer);
    scanTimer = undefined;
  }

  async function report(status, note) {
    if (!session) return;
    await send({ type: 'IGCE_STATUS', post: session.post, runId: session.runId, status, note });
  }

  async function finish(status, note) {
    cleanUp();
    try { await flush(); } catch (error) { status = 'error'; note = error.message; }
    await report(status, note).catch(() => {});
  }

  async function pause() {
    const wasActive = active;
    cleanUp();
    await loopPromise.catch(() => {});
    await flush();
    if (wasActive) await report('paused', 'بررسی متوقف شد؛ داده‌های ثبت‌شده حفظ شدند.');
  }

  function rendered(element) {
    if (!element.getClientRects().length) return false;
    const style = getComputedStyle(element);
    return style.visibility !== 'hidden' && style.display !== 'none';
  }

  function scrollRoot() {
    let element = lastAnchor?.isConnected ? lastAnchor.parentElement : null;
    while (element) {
      const overflow = getComputedStyle(element).overflowY;
      if (/(auto|scroll)/.test(overflow) && element.clientHeight > 100 && element.scrollHeight > element.clientHeight + 20) return element;
      element = element.parentElement;
    }
    return document.scrollingElement;
  }

  function blockingMessage() {
    if (/\/challenge\/|\/checkpoint\//.test(location.pathname)) return 'اینستاگرام تأیید حساب می‌خواهد. بررسی متوقف شد؛ مرحلهٔ تأیید را خودتان انجام دهید.';
    if (/\/accounts\/login/.test(location.pathname)) return 'برای ادامه، ورود به اینستاگرام لازم است.';
    const candidates = document.querySelectorAll('[role="dialog"], [role="alert"], form');
    for (const element of candidates) {
      if (!rendered(element)) continue;
      const text = element.innerText || '';
      if (/try again later|please wait a few minutes|we restrict certain activity|unusual activity|بعداً دوباره|فعالیت مشکوک/i.test(text)) return 'اینستاگرام درخواست محدودکردن فعالیت یا بررسی حساب داده است. داده‌های فعلی ذخیره شدند.';
      if (element.querySelector('input[type="password"]')) return 'پنجرهٔ ورود به حساب باز شده است. پس از ورود، دوباره «شروع / ادامه» را بزنید.';
    }
    return null;
  }

  function buttons(root) {
    return Array.from(root.querySelectorAll('button, [role="button"]')).filter(rendered);
  }

  async function openReply(root, signal) {
    const candidates = buttons(root).filter(button => {
      const label = `${button.innerText || ''} ${button.getAttribute('aria-label') || ''}`.trim();
      return /(?:view|see|load|more).{0,35}repl(?:y|ies)|(?:نمایش|مشاهده).{0,35}پاسخ|پاسخ.{0,15}بیشتر/i.test(label)
        && !/hide|پنهان|مخفی/i.test(label);
    });
    const target = candidates.find(button => {
      const attempt = replyAttempts.get(button);
      return !attempt || (attempt.failures < 3 && Date.now() - attempt.when > 1200);
    });
    if (!target) return false;
    const before = known.size;
    const previous = replyAttempts.get(target) || { failures: 0 };
    target.scrollIntoView({ block: 'center', behavior: 'instant' });
    target.click();
    await delay(Math.max(1500, session.settings.intervalMs), signal);
    drainScans();
    replyAttempts.set(target, { when: Date.now(), failures: known.size > before ? 0 : previous.failures + 1 });
    return true;
  }

  function clickMoreComments(root) {
    if (Date.now() - lastMoreClick < 15000) return;
    const target = buttons(root).find(button => /^(?:load|view|see) more comments|(?:مشاهده|نمایش|بارگذاری).{0,20}کامنت.{0,10}بیشتر|(?:مشاهده|نمایش).{0,15}نظرات بیشتر/i.test(`${button.innerText || ''} ${button.getAttribute('aria-label') || ''}`.trim()));
    if (target) { lastMoreClick = Date.now(); target.click(); }
  }

  async function run(signal) {
    let previousCount = known.size;
    try {
      while (active && !signal.aborted) {
        if (postCode() !== session.post) {
          await finish('paused', 'صفحهٔ پست تغییر کرد. داده‌های قبلی حفظ شدند.');
          return;
        }
        const block = blockingMessage();
        if (block) { await finish('blocked', block); return; }
        drainScans();
        tick += 1;
        if (tick % 30 === 0) scan(document);
        await flush();
        idle = known.size > previousCount ? 0 : idle + 1;
        previousCount = known.size;
        if (!known.size && idle >= 6) {
          await finish('stalled', 'شناسهٔ قابل‌اعتماد کامنتی خوانده نشد. بخش کامنت‌ها را باز کنید و دوباره شروع کنید.');
          return;
        }
        const root = scrollRoot();
        if (phase === 'replies') {
          const opened = await openReply(root, signal);
          if (!opened) {
            await finish('stalled', 'بارگذاری تازه‌ای مشاهده نشد و پاسخ قابل‌بازکردن دیگری پیدا نشد. کامل‌بودن خروجی را با صفحه مقایسه کنید.');
            return;
          }
          continue;
        }
        if (idle >= IDLE_ROUNDS) {
          if (session.settings.includeReplies) {
            phase = 'replies';
            idle = 0;
            await report('collecting', 'بررسی پاسخ‌های کامنت‌ها');
            continue;
          }
          await finish('stalled', 'کامنت تازه‌ای بارگذاری نشد. خروجی فعلی آماده است؛ با «شروع / ادامه» می‌توانید دوباره تلاش کنید.');
          return;
        }
        if (idle >= 8) clickMoreComments(root);
        root.scrollTop = root.scrollHeight;
        await delay(session.settings.intervalMs, signal);
      }
    } catch (error) {
      if (active) await finish('error', error.message || 'جمع‌آوری متوقف شد. پنل را بررسی کنید.');
    }
  }

  async function apiRequest(path, params, signal) {
    const url = new URL(path, location.origin);
    for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
    const requestController=new AbortController();
    const abort=()=>requestController.abort(signal.reason);
    signal.addEventListener('abort',abort,{once:true});if(signal.aborted)abort();
    let timedOut=false;
    const timer=setTimeout(()=>{timedOut=true;requestController.abort();},30000);
    let response;
    try {
      response = await fetch(url.href, {
        credentials:'include',method:'GET',signal:requestController.signal,
        headers:{'X-IG-App-ID':'936619743392459','X-Requested-With':'XMLHttpRequest'}
      });
      // Read the body inside the deadline too; receiving headers alone is not completion.
      const body=await response.text();
      response={ok:response.ok,status:response.status,url:response.url,text:async()=>body};
    } catch(error){
      if(timedOut)throw new Error('پاسخ اینستاگرام بیش از ۳۰ ثانیه طول کشید. اتصال را بررسی کنید و دوباره شروع کنید.');
      throw error;
    } finally {clearTimeout(timer);signal.removeEventListener('abort',abort);}
    if (response.status === 429) {
      const error = new Error('اینستاگرام پاسخ ۴۲۹ داده است. دریافت متوقف شد؛ بعداً با «شروع / ادامه» از نقطهٔ ذخیره‌شده ادامه دهید.');
      error.blocked = true;
      throw error;
    }
    if ([401,403].includes(response.status) || response.url.includes('/accounts/login')) {
      const error = new Error('اینستاگرام دسترسی به دریافت مستقیم را نپذیرفت یا ورود لازم است. ابتدا وضعیت حساب را در خود سایت بررسی کنید.');
      error.blocked = true;
      throw error;
    }
    if (!response.ok) throw new Error(`دریافت مستقیم پاسخ HTTP ${response.status} داد. داده‌های قبلی حفظ شدند. روش «خواندن صفحه» هم در پنل قابل انتخاب است.`);
    let data;
    try { data = globalThis.__IGCE_API__.parseJson(await response.text()); }
    catch { throw new Error('پاسخ دریافت مستقیم JSON قابل‌خواندن نبود. روش «خواندن صفحه» را می‌توانید از پنل انتخاب کنید.'); }
    if (data.status === 'fail' || data.message === 'login_required' || data.challenge) {
      const error = new Error('اینستاگرام دریافت مستقیم را متوقف کرده یا تأیید حساب می‌خواهد. وضعیت حساب را در سایت بررسی کنید.');
      error.blocked = true;
      throw error;
    }
    return data;
  }

  function rememberApiRow(row) {
    if (!row) { skipped += 1; return; }
    const signature = JSON.stringify([row.username, row.text, row.time, row.parentId]);
    if (known.get(row.id) === signature) return;
    known.set(row.id, signature);
    pending.set(row.id, row);
  }

  function jobKey(job) {
    return `${job.id || ''}|${job.param}|${job.cursor}`;
  }

  function appendJobs(queue, visited, jobs) {
    const keys = new Set([...visited, ...queue.map(jobKey)]);
    for (const job of jobs) {
      const key = jobKey(job);
      if (!keys.has(key)) { queue.push(job); keys.add(key); }
    }
  }

  async function runApi(signal) {
    const helpers = globalThis.__IGCE_API__;
    let emptyPages = 0;
    try {
      if (!apiCheckpoint) apiCheckpoint = {
        mediaId: helpers.mediaId(session.post), topQueue: [{ param: '', cursor: '' }],
        visitedTop: [], replyQueue: [], visitedReplies: [], pages: 0
      };
      while (active && !signal.aborted) {
        if (postCode() !== session.post) { await finish('paused', 'صفحهٔ پست تغییر کرد؛ نقطهٔ ادامه ذخیره شد.'); return; }
        const block = blockingMessage();
        if (block) { await finish('blocked', block); return; }
        const next = structuredClone(apiCheckpoint);
        const parentJob = next.topQueue[0];
        const replyJob = !parentJob && session.settings.includeReplies ? next.replyQueue[0] : null;
        if (!parentJob && !replyJob) {
          await finish('finished', 'صفحه‌بندیِ داده‌های دریافتی تمام شد. برای ارزیابی پوشش، تعداد ذخیره‌شده را با شمارندهٔ پست مقایسه کنید.');
          return;
        }
        const before = known.size;
        if (parentJob) {
          phase = 'api-comments';
          const params = { can_support_threading: 'true', permalink_enabled: 'false', count: '50' };
          if (parentJob.param) params[parentJob.param] = parentJob.cursor;
          const data = await apiRequest(`/api/v1/media/${next.mediaId}/comments/`, params, signal);
          if (!Array.isArray(data.comments)) throw new Error('ساختار پاسخ کامنت‌ها با این نسخه سازگار نیست. دریافت مستقیم متوقف شد.');
          const replyJobs = [];
          for (const node of data.comments) {
            const record = helpers.row(node, session.post);
            rememberApiRow(record);
            if (!record || !session.settings.includeReplies) continue;
            const preview = Array.isArray(node.preview_child_comments) ? node.preview_child_comments : [];
            const previewIds = new Set();
            for (const child of preview) {
              const childRow = helpers.row(child, session.post, record.id);
              if (childRow) previewIds.add(childRow.id);
              rememberApiRow(childRow);
            }
            if (Number(node.child_comment_count || 0) > previewIds.size || node.has_more_tail_child_comments === true) {
              replyJobs.push({ id: record.id, param: 'max_id', cursor: '' });
            }
          }
          next.topQueue.shift();
          next.visitedTop.push(jobKey(parentJob));
          appendJobs(next.topQueue, next.visitedTop, helpers.topCursors(data));
          appendJobs(next.replyQueue, next.visitedReplies, replyJobs);
          if (Number.isFinite(Number(data.comment_count))) next.expectedTotal = Number(data.comment_count);
        } else {
          phase = 'api-replies';
          const params = { [replyJob.param || 'max_id']: replyJob.cursor };
          const data = await apiRequest(`/api/v1/media/${next.mediaId}/comments/${replyJob.id}/child_comments/`, params, signal);
          if (!Array.isArray(data.child_comments)) throw new Error('ساختار پاسخ‌های کامنت با این نسخه سازگار نیست.');
          for (const node of data.child_comments) rememberApiRow(helpers.row(node, session.post, replyJob.id));
          next.replyQueue.shift();
          next.visitedReplies.push(jobKey(replyJob));
          appendJobs(next.replyQueue, next.visitedReplies, helpers.replyCursors(data).map(job => ({ ...job, id: replyJob.id })));
        }
        next.pages += 1;
        emptyPages = known.size > before ? 0 : emptyPages + 1;
        // Save all records before advancing the checkpoint. Interrupted pages are safe to replay.
        await flush();
        apiCheckpoint = next;
        await flush();
        if (emptyPages >= 4) { await finish('stalled', 'چند صفحهٔ متوالی دادهٔ جدید نداشتند. برای جلوگیری از تکرار، دریافت متوقف شد؛ خروجی فعلی قابل دریافت است.'); return; }
        await delay(session.settings.intervalMs, signal);
      }
    } catch (error) {
      if (active && error.name !== 'AbortError') await finish(error.blocked ? 'blocked' : 'error', error.message);
    }
  }

  function start(newSession) {
    if (active) throw new Error('یک بررسی دیگر فعال است.');
    session = newSession;
    if (postCode() !== session.post) throw new Error('پست فعلی با فرمان جمع‌آوری تطابق ندارد.');
    known.clear();
    pending.clear();
    scanRoots.clear();
    skippedAnchors = new WeakSet();
    replyAttempts = new WeakMap();
    lastAnchor = undefined;
    phase = 'comments';
    idle = 0;
    skipped = 0;
    tick = 0;
    apiCheckpoint = session.progress?.apiCheckpoint ? structuredClone(session.progress.apiCheckpoint) : undefined;
    active = true;
    controller = new AbortController();
    if (session.settings.mode === 'api') {
      loopPromise = runApi(controller.signal);
    } else {
      scan(document);
      observer = new MutationObserver(queueMutations);
      observer.observe(document.body, { childList: true, subtree: true, characterData: true });
      loopPromise = run(controller.signal);
    }
  }

  chrome.runtime.onMessage.addListener((message, sender, respond) => {
    if (!['IGCE_START', 'IGCE_PREPARE', 'IGCE_PAUSE', 'IGCE_FLUSH'].includes(message?.type)) return false;
    const operation = async () => {
      if (message.type === 'IGCE_PREPARE') { await pause(); return; }
      if (message.type === 'IGCE_START') { start(message.session); return; }
      if (message.runId !== session?.runId) return;
      if (message.type === 'IGCE_PAUSE') await pause();
      if (message.type === 'IGCE_FLUSH') await flush();
    };
    operation().then(() => respond({ ok: true })).catch(error => respond({ ok: false, error: error.message }));
    return true;
  });

  globalThis.__IG_COMMENT_EXPORTER_V1__ = { version: 1 };
})();
