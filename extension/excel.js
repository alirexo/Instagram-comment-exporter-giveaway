import {excelTranslate} from './excel-locale.js';
import { analyzeComments } from './raffle.js';
const encoder = new TextEncoder();
const XML_HEADER = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const SHEET_NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';

function escapeXml(value) {
  return String(value ?? '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '')
    .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;').replaceAll("'", '&apos;');
}

function columnName(index) {
  let name = '';
  for (let number = index + 1; number > 0; number = Math.floor((number - 1) / 26)) {
    name = String.fromCharCode(65 + (number - 1) % 26) + name;
  }
  return name;
}

function cell(value, column, row, heading) {
  const address = `${columnName(column)}${row}`;
  if (typeof value === 'number' && Number.isFinite(value)) {
    return `<c r="${address}" s="${heading ? 1 : 0}"><v>${value}</v></c>`;
  }
  // Inline strings preserve long numeric IDs and treat text beginning with =, + or @ as text.
  return `<c r="${address}" t="inlineStr" s="${heading ? 1 : 0}"><is><t xml:space="preserve">${escapeXml(String(value ?? '').slice(0,32767))}</t></is></c>`;
}

function worksheet(rows, widths, rtl = true) {
  if (rows.length > 1048576) throw new Error('تعداد ردیف‌ها از ظرفیت یک برگهٔ Excel بیشتر است.');
  const last = `${columnName(widths.length - 1)}${Math.max(1, rows.length)}`;
  const columns = widths.map((width, index) => `<col min="${index + 1}" max="${index + 1}" width="${width}" customWidth="1"/>`).join('');
  const data = rows.map((values, index) => `<row r="${index + 1}"${index === 0 ? ' ht="28" customHeight="1"' : ''}>${values.map((value, col) => cell(value, col, index + 1, index === 0)).join('')}</row>`).join('');
  return XML_HEADER + `<worksheet xmlns="${SHEET_NS}"><dimension ref="A1:${last}"/><sheetViews><sheetView workbookViewId="0" rightToLeft="${rtl ? 1 : 0}"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="22"/><cols>${columns}</cols><sheetData>${data}</sheetData><autoFilter ref="A1:${last}"/></worksheet>`;
}

const crcTable = new Uint32Array(256);
for (let index = 0; index < 256; index += 1) {
  let crc = index;
  for (let bit = 0; bit < 8; bit += 1) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
  crcTable[index] = crc >>> 0;
}

function crc32(bytes) {
  let crc = 0xffffffff;
  for (const value of bytes) crc = (crc >>> 8) ^ crcTable[(crc ^ value) & 255];
  return (crc ^ 0xffffffff) >>> 0;
}

function zipStored(files) {
  const localParts = [];
  const directoryParts = [];
  let offset = 0;
  let directorySize = 0;
  for (const [filename, text] of files) {
    const name = encoder.encode(filename);
    const bytes = encoder.encode(text);
    const checksum = crc32(bytes);
    if (bytes.length > 0xffffffff || offset + bytes.length > 0xffffffff) throw new Error('حجم فایل برای این خروجی بیش از حد بزرگ است.');
    const local = new Uint8Array(30);
    const header = new DataView(local.buffer);
    header.setUint32(0, 0x04034b50, true);
    header.setUint16(4, 20, true);
    header.setUint16(6, 0x0800, true);
    header.setUint16(12, (46 << 9) | (1 << 5) | 1, true);
    header.setUint32(14, checksum, true);
    header.setUint32(18, bytes.length, true);
    header.setUint32(22, bytes.length, true);
    header.setUint16(26, name.length, true);
    localParts.push(local, name, bytes);
    const directory = new Uint8Array(46);
    const entry = new DataView(directory.buffer);
    entry.setUint32(0, 0x02014b50, true);
    entry.setUint16(4, 20, true);
    entry.setUint16(6, 20, true);
    entry.setUint16(8, 0x0800, true);
    entry.setUint16(14, (46 << 9) | (1 << 5) | 1, true);
    entry.setUint32(16, checksum, true);
    entry.setUint32(20, bytes.length, true);
    entry.setUint32(24, bytes.length, true);
    entry.setUint16(28, name.length, true);
    entry.setUint32(42, offset, true);
    directoryParts.push(directory, name);
    directorySize += directory.length + name.length;
    offset += local.length + name.length + bytes.length;
  }
  const end = new Uint8Array(22);
  const trailer = new DataView(end.buffer);
  trailer.setUint32(0, 0x06054b50, true);
  trailer.setUint16(8, files.length, true);
  trailer.setUint16(10, files.length, true);
  trailer.setUint32(12, directorySize, true);
  trailer.setUint32(16, offset, true);
  return new Blob([...localParts, ...directoryParts, end], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}

const tehranFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Tehran', year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23'
});
export function tehranTime(value) {
  if (!value || !Number.isFinite(Date.parse(value))) return '';
  const values = Object.fromEntries(tehranFormatter.formatToParts(new Date(value)).map(part => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day} ${values.hour}:${values.minute}:${values.second}`;
}

export function summarizeUsers(comments) {
  const users = new Map();
  for (const comment of comments) {
    if (!users.has(comment.username)) users.set(comment.username, { username: comment.username, count: 0, first: '', last: '', seconds: new Map(), minutes: new Map(), texts: new Map() });
    const user = users.get(comment.username);
    user.count += 1;
    if (comment.time && Number.isFinite(Date.parse(comment.time))) {
      const normalized = new Date(comment.time).toISOString();
      if (!user.first || normalized < user.first) user.first = normalized;
      if (!user.last || normalized > user.last) user.last = normalized;
      const second = normalized.slice(0,19);
      const minute = normalized.slice(0,16);
      user.seconds.set(second, (user.seconds.get(second) || 0) + 1);
      user.minutes.set(minute, (user.minutes.get(minute) || 0) + 1);
    }
    const text = comment.text?.trim() || '';
    if (text) user.texts.set(text, (user.texts.get(text) || 0) + 1);
  }
  return Array.from(users.values()).map(user => {
    const peakSecond = Array.from(user.seconds.values()).reduce((maximum, count) => Math.max(maximum, count), 0);
    const peakMinute = Array.from(user.minutes.values()).reduce((maximum, count) => Math.max(maximum, count), 0);
    const repeatedText = Array.from(user.texts.values()).reduce((maximum, count) => Math.max(maximum, count), 0);
    const suspicious = user.count >= 20 && repeatedText >= 10 && (peakSecond >= 5 || peakMinute >= 100);
    return { username: user.username, count: user.count, first: user.first, last: user.last, peakSecond, peakMinute, repeatedText,
      assessment: suspicious ? 'مشکوک به ارسال خودکار؛ نیازمند بررسی انسانی' : 'برچسب خودکار تعیین نشده' };
  }).sort((first, second) => second.count - first.count || first.username.localeCompare(second.username));
}

export function buildWorkbook(snapshot, language = 'fa') {
  const english = language === 'en';
  const comments = [...snapshot.comments].sort((first, second) => (first.time || '').localeCompare(second.time || '') || first.id.localeCompare(second.id));
  const session = snapshot.session || {};
  const userRows = summarizeUsers(comments);
  const commentRows = [['شناسه کامنت', 'نام کاربری', 'متن کامنت', 'زمان UTC', 'زمان ایران', 'لینک کامنت', 'شناسه والد پاسخ', 'روش دریافت', 'زمان دریافت UTC', 'عکس پروفایل']];
  for (const row of comments) commentRows.push([row.id, row.username, row.text, row.time, tehranTime(row.time), row.url || `https://www.instagram.com/p/${session.post}/c/${row.id}/`, row.parentId || '', row.source || 'page', row.capturedAt || '', row.avatar || '']);
  const metricsByUser = new Map(analyzeComments(comments).map(u=>[u.username,u]));
  const countsRows = [['رتبه', 'نام کاربری', 'تعداد کامنت', 'قدیمی‌ترین به وقت ایران', 'جدیدترین به وقت ایران', 'بیشترین در یک ثانیه', 'بیشترین در یک دقیقه', 'بیشترین تکرار متن یکسان', 'ارزیابی الگو', 'مجموع منشن', 'مجموع هشتگ']];
  userRows.forEach((user, index) => countsRows.push([index + 1, user.username, user.count, tehranTime(user.first), tehranTime(user.last), user.peakSecond, user.peakMinute, user.repeatedText, user.assessment, metricsByUser.get(user.username)?.mentions || 0, metricsByUser.get(user.username)?.hashtags || 0]));
  const infoRows = [
    ['عنوان', 'مقدار'], ['پست', session.post || ''], ['لینک پست', session.postUrl || ''],
    ['تعداد کامنت ذخیره‌شده در خروجی', comments.length], ['تعداد کاربران', userRows.length],
    ['زمان خروجی UTC', snapshot.exportedAt || new Date().toISOString()], ['وضعیت جمع‌آوری', session.status || ''],
    ['آخرین پیام', session.note || ''], ['مرحله بررسی', session.progress?.phase || ''],
    ['روش انتخاب‌شده', session.settings?.mode === 'api' ? 'دریافت مستقیم' : session.settings?.mode === 'dom' ? 'خواندن صفحه' : 'واردشده از فایل'],
    ['تعداد صفحات مستقیم دریافت‌شده', session.progress?.apiCheckpoint?.pages || 0],
    ['تعداد اعلامی سرور در صورت وجود', session.progress?.apiCheckpoint?.expectedTotal ?? 'اعلام نشده'],
    ['خواندن ناموفق بعضی شناسه‌ها در اجرای آخر', session.progress?.skipped || 0],
    ['وضعیت کامل‌بودن', 'این فایل شامل کامنت‌های واقعاً بارگذاری‌شده و ذخیره‌شده است. توقف بارگذاری اثبات کامل‌بودن همه کامنت‌های پست نیست.'],
    ['پاسخ‌ها', session.settings?.includeReplies ? 'بررسی خودکار پاسخ‌های قابل بازکردن فعال بوده است.' : 'بازکردن خودکار پاسخ‌ها غیرفعال بوده است.'],
    ['معیار برچسب مشکوک', 'حداقل ۲۰ کامنت، حداقل ۱۰ تکرار متن یکسان و حداقل ۵ کامنت در یک ثانیه یا ۱۰۰ کامنت در یک دقیقه. این معیار اکتشافی است و ابزار یا تخلف را اثبات نمی‌کند.'],
    ['دقت زمان', 'زمان ثبت نمایش‌داده‌شده در صفحه استفاده شده است. تجمیع یا گردکردن زمان سرور بر تحلیل سرعت اثر می‌گذارد.'],
    ['حفاظت از متن', 'مقادیر متنی به‌صورت متن Excel ذخیره شده‌اند. متن طولانی‌تر از ۳۲۷۶۷ کاراکتر به ظرفیت سلول محدود می‌شود.'],
    ['ذخیره قبل از خروجی', snapshot.flushWarning || 'درخواست ثبت داده‌های در انتظار ارسال شد.']
  ];
  const winnersRows = [['عنوان قرعه‌کشی','زمان UTC','رتبه','نام کاربری','کامنت','منشن','هشتگ','شانس','حداقل کامنت','حداقل منشن','حداقل هشتگ','کامنت بیشتر = شانس بیشتر','سقف شانس','تعداد واجد شرایط','مجموع شانس','تعداد کامنت مبنا','SHA-256 مجموعه','عکس پروفایل','نوع نتیجه','وضعیت پوشش','حذف برندگان قبلی']];
  for (const draw of snapshot.draws || []) for (const w of draw.winners) winnersRows.push([draw.title,draw.createdAt,w.rank,w.username,w.comments,w.mentions,w.hashtags,w.weight,draw.rules.comments??'',draw.rules.mentions??'',draw.rules.hashtags??'',draw.rules.weighted?'بله':'خیر',draw.rules.cap,draw.eligibleCount,draw.totalWeight,draw.datasetCount,draw.datasetHash,w.avatar||'',draw.imported?'واردشده از فایل':'ایجادشده در این نشست',draw.coverage||'',draw.rules.excludePrevious?'بله':'خیر']);
  if(english) {
    commentRows[0]=commentRows[0].map(excelTranslate);
    countsRows[0]=countsRows[0].map(excelTranslate);
    for(let i=1;i<countsRows.length;i++)countsRows[i][8]=excelTranslate(countsRows[i][8]);
    for(const r of infoRows){const key=r[0];r[0]=excelTranslate(key);if(key==='آخرین پیام')r[1]=session.status||'';else r[1]=excelTranslate(r[1]);}
    winnersRows[0]=winnersRows[0].map(excelTranslate);
    for(let i=1;i<winnersRows.length;i++)for(const col of [11,18,20])winnersRows[i][col]=excelTranslate(winnersRows[i][col]);
  }
  const names = english ? ['Comments','Participants','Review info'] : ['کامنت‌ها', 'تعداد کاربران', 'اطلاعات بررسی'];
  if(winnersRows.length>1)names.push(english?'Winners':'برندگان');
  const workbook = XML_HEADER + `<workbook xmlns="${SHEET_NS}" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><bookViews><workbookView/></bookViews><sheets>${names.map((name,index) => `<sheet name="${escapeXml(name)}" sheetId="${index+1}" r:id="rId${index+1}"/>`).join('')}</sheets></workbook>`;
  const relationships = XML_HEADER + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + names.map((name,index) => `<Relationship Id="rId${index+1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${index+1}.xml"/>`).join('') + `<Relationship Id="rId${names.length+1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`;
  const types = XML_HEADER + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' + names.map((name,index) => `<Override PartName="/xl/worksheets/sheet${index+1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('') + '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>';
  const styles = XML_HEADER + `<styleSheet xmlns="${SHEET_NS}"><fonts count="2"><font><sz val="11"/><name val="Tahoma"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Tahoma"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF172C2A"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
  return zipStored([
    ['[Content_Types].xml', types],
    ['_rels/.rels', XML_HEADER + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
    ['xl/workbook.xml', workbook], ['xl/_rels/workbook.xml.rels', relationships], ['xl/styles.xml', styles],
    ['xl/worksheets/sheet1.xml', worksheet(commentRows, [24,24,85,26,26,65,24,20,26,70], !english)],
    ['xl/worksheets/sheet2.xml', worksheet(countsRows, [9,26,18,27,27,23,23,28,65,20,20], !english)],
    ['xl/worksheets/sheet3.xml', worksheet(infoRows, [38,115], !english)],
    ...(winnersRows.length>1 ? [['xl/worksheets/sheet4.xml',worksheet(winnersRows,[30,26,10,25,15,15,15,15,18,18,18,22,16,22,22,22,70,70,24,65,22], !english)]] : [])
  ]);
}
