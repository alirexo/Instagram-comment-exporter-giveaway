(() => {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

  function mediaId(shortcode) {
    if (!/^[A-Za-z0-9_-]{1,20}$/.test(shortcode)) throw new Error('شناسهٔ پست معتبر نیست.');
    let value = 0n;
    for (const character of shortcode) value = value * 64n + BigInt(alphabet.indexOf(character));
    return value.toString();
  }

  function parseJson(text) {
    // Instagram IDs exceed Number.MAX_SAFE_INTEGER. Preserve them before JSON.parse rounds them.
    const safe = text.replace(/"(pk|id|comment_id|media_id|parent_comment_id|next_min_id|next_max_id|next_max_child_cursor|next_min_child_cursor)"\s*:\s*(\d{15,})(?=\s*[,}\]])/g, '"$1":"$2"');
    return JSON.parse(safe);
  }

  function row(node, post, parentId = '') {
    const id = String(node.pk ?? node.id ?? '');
    const username = String(node.user?.username ?? node.owner?.username ?? '').toLowerCase();
    if (!/^\d{1,30}$/.test(id) || !/^[A-Za-z0-9._]{1,30}$/.test(username)) return null;
    const seconds = Number(node.created_at_utc ?? node.created_at);
    const date = new Date(seconds * 1000);
    const time = seconds > 0 && Number.isFinite(date.getTime()) ? date.toISOString() : '';
    return { id, username, text: typeof node.text === 'string' ? node.text : '', time, parentId,
      avatar: node.user?.profile_pic_url || node.owner?.profile_pic_url || '', source: 'api', url: `https://www.instagram.com/p/${post}/c/${id}/` };
  }

  function cursor(value) {
    if (value === undefined || value === null) return '';
    const text = String(value);
    if (text.length > 10000) throw new Error('نشانگر صفحه‌بندی بیش از حد طولانی است.');
    return text;
  }

  function topCursors(data) {
    const result = [];
    const maximum = cursor(data.next_max_id);
    const minimum = cursor(data.next_min_id);
    if (maximum && data.has_more_comments !== false) result.push({ param: 'max_id', cursor: maximum });
    if (minimum && data.has_more_headload_comments !== false) result.push({ param: 'min_id', cursor: minimum });
    if (!result.length && (data.has_more_comments === true || data.has_more_headload_comments === true)) {
      throw new Error('اینستاگرام ادامهٔ کامنت‌ها را اعلام کرد، اما نشانگر صفحهٔ بعد را نداد. خروجی فعلی ناقص است.');
    }
    return result;
  }

  function replyCursors(data) {
    const result = [];
    const maximum = cursor(data.next_max_child_cursor ?? data.next_max_id);
    const minimum = cursor(data.next_min_child_cursor ?? data.next_min_id);
    if (maximum && data.has_more_tail_child_comments !== false) result.push({ param: 'max_id', cursor: maximum });
    if (minimum && data.has_more_head_child_comments !== false) result.push({ param: 'min_id', cursor: minimum });
    if (!result.length && (data.has_more_tail_child_comments === true || data.has_more_head_child_comments === true)) {
      throw new Error('ادامهٔ پاسخ‌ها اعلام شده، اما نشانگر صفحه‌بندی پاسخ‌ها در دسترس نیست.');
    }
    return result;
  }

  globalThis.__IGCE_API__ = Object.freeze({ mediaId, parseJson, row, topCursors, replyCursors });
})();
