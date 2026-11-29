# آپلود مرحله‌به‌مرحلهٔ ReXo 1.0.0 در GitHub

## ۱. کدام ZIP برای کدام کار است؟

| فایل یا پوشه در بستهٔ تحویلی | کاربرد | محل استفاده |
| --- | --- | --- |
| github-ready.zip | کد کامل مخزن و مستندات | Extract کن؛ محتویات آن را در ریشهٔ مخزن آپلود کن |
| repository/ | همان محتویات استخراج‌شدهٔ ZIP قبلی | جایگزین github-ready.zip است؛ هر دو را با هم آپلود نکن |
| rexo-instagram-comment-exporter-v1.0.0.zip | فقط فایل‌های لازم افزونه | بدون Extract به بخش Release assets پیوست کن |
| ig-comment-exporter/ | نسخهٔ بازشدهٔ افزونه | برای تست و نصب خودت با Load unpacked؛ نیازی به آپلود جداگانه در ریشه نیست |
| INSTALL-FA.md | راهنمای نصب در بستهٔ کامل | برای خودت و کاربران بستهٔ کامل |

**فایل ZIP کامل ig-comment-exporter.zip را به‌عنوان کدِ مخزن آپلود نکن.** اول Extract کن. ساده‌ترین راه این است که github-ready.zip را جدا Extract کنی و فقط محتویات داخلش را انتخاب کنی. ریشهٔ مخزن نباید یک پوشهٔ اضافی به اسم repository داشته باشد.

## ۲. چون License را None انتخاب کرده‌ای

اشکالی ندارد؛ فقط فایل خودکار مجوز ساخته نشده است. فایل **LICENSE** آماده را با همان نام، در ریشهٔ مخزن کنار README.md آپلود کن. مجوز این بسته اختصاصی و رایگان برای استفاده است، نه MIT. خلاصه و محدودیت‌های آن در [LICENSE-GUIDE-FA.md](LICENSE-GUIDE-FA.md) آمده است. فونت، مجوز جداگانه دارد.

## ۳. آپلود از سایت GitHub

1. وارد مخزن خودت شو؛ نام پیشنهادی Instagram-comment-exporter-giveaway است.
2. اگر مخزن خالی است، لینک **uploading an existing file** را انتخاب کن. اگر فایل دارد، **Add file → Upload files** را بزن.
3. داخل پوشهٔ استخراج‌شدهٔ github-ready برو. فایل‌ها و پوشه‌های **داخل آن** را انتخاب و به صفحه بکش؛ خود پوشهٔ والد را نکش.
4. پوشه‌ها را با محتویاتشان Drag & Drop کن تا مسیرها حفظ شوند. مثلاً manifest.json باید در extension/manifest.json و تصویر README در docs/assets/overview-en.png باشد.
5. قبل از ثبت، بررسی کن README.md و LICENSE در ریشه هستند و پوشه‌های extension، docs، scripts، tests و .github جداگانه دیده می‌شوند.
6. پیام ثبت را **Initial release v1.0.0** بنویس. تغییرات را روی شاخهٔ اصلیِ مجاز ثبت کن؛ اگر GitHub مسیر Pull request پیشنهاد می‌کند، تغییرات را از همان مسیر ثبت و ادغام کن.
7. اگر README یا LICENSE قدیمی داری، محتوای آن‌ها را با همین نسخه هماهنگ کن تا مجوز یا نصب متناقض نباشد.
8. پس از ثبت، صفحهٔ اصلی را باز کن. README انگلیسی باید با تصویر محیط نمایش داده شود؛ لینک فارسی باید README.fa.md را باز کند.

حجم کل فایل‌های این مخزن برای آپلود عادی مناسب است. GitHub در رابط وب تا ۱۰۰ فایل در هر بار و ۲۵ MiB برای هر فایل می‌پذیرد؛ اگر فایل‌های بیشتری اضافه کردی، در چند نوبت یا با GitHub Desktop آپلود کن. در صورت دیده‌نشدن فایل‌های نقطه‌دار، با GitHub Desktop/Git ساختار کامل را منتقل کن یا آن‌ها را با همان مسیر ایجاد کن. **.github یک پوشه و .gitignore یک فایل است.**

## ۴. جای دقیق فایل‌ها در مخزن

| فایل/پوشهٔ داخل github-ready | مسیر در GitHub | توضیح |
| --- | --- | --- |
| README.md | /README.md | معرفی پیش‌فرض انگلیسی |
| README.fa.md | /README.fa.md | معرفی فارسی |
| LICENSE | /LICENSE | متن انگلیسی مجوز اختصاصی |
| THIRD-PARTY-NOTICES.md | /THIRD-PARTY-NOTICES.md | مجوز اجزای جانبی |
| CONTRIBUTING.md | /CONTRIBUTING.md | روش گزارش مشکل و شرایط مشارکت |
| package.json | /package.json | مشخصات نسخه و دستورهای توسعه؛ فایل تنظیمات کروم نیست |
| .gitignore | /.gitignore | جلوگیری از ثبت خروجی‌ها و داده‌های شخصی |
| extension/ | /extension/ | کل این پوشه را با تمام فایل‌ها و زیرپوشه‌ها منتقل کن |
| docs/ | /docs/ | تصاویر README، راهنماها و صفحات ثابت |
| scripts/ | /scripts/ | اسکریپت‌های بسته‌بندی و نگه‌داری |
| tests/ | /tests/ | آزمون‌های منطق برنامه |
| .github/ | /.github/ | قالب گزارش و Pull request و بررسی خودکار |

فهرست تک‌تک فایل‌ها در [FILE-MAP-FA.md](FILE-MAP-FA.md) آماده است. مسیر هر فایل در آن جدول، همان مسیر نهایی داخل مخزن است. پوشهٔ dist خروجی ساخت است و لازم نیست وارد کد مخزن شود؛ ZIP نهایی در Release پیوست می‌شود.

## ۵. انتشار نسخهٔ قابل دانلود

1. از صفحهٔ مخزن به **Releases → Create a new release / Draft a new release** برو.
2. تگ **v1.0.0** را بساز و شاخهٔ main را انتخاب کن.
3. عنوان را **ReXo v1.0.0 — Instagram Comment Exporter & Giveaway** قرار بده.
4. محتوای docs/RELEASE-NOTES-EN.md را در توضیحات قرار بده. دریافت زنده روی حساب واقعی در این بسته آزمایش نشده؛ وضعیت آزمایشی را صادقانه ذکر کن و در صورت مناسب‌بودن Pre-release را فعال کن.
5. فایل **rexo-instagram-comment-exporter-v1.0.0.zip** را در قسمت **Attach binaries / assets** پیوست کن. برای این مرحله ZIP را Extract نکن.
6. Publish release را بزن. لینک دانلود بالای README به تگ v1.0.0 اشاره می‌کند.

Source code ZIP خودکار GitHub، کل پروژه و پوشهٔ extension را دارد. فایل ZIP آمادهٔ Release فقط افزونه است؛ کاربران ساده‌تر نصبش می‌کنند.

## ۶. کاربران چگونه نصب کنند؟

1. ZIP آمادهٔ Release را دانلود و Extract کنند.
2. chrome://extensions را باز کنند و Developer mode را روشن کنند.
3. Load unpacked را بزنند و پوشه‌ای را انتخاب کنند که manifest.json مستقیم داخل آن است.
4. اگر به‌جای Release کل Source code را گرفته‌اند، باید پوشهٔ extension داخل پروژه را انتخاب کنند.
5. برای دریافت زنده در همان پروفایل کروم وارد اینستاگرام باشند. برای تحلیل و قرعه‌کشی فایل قبلی، ورود لازم نیست.

## ۷. بنر تبلیغاتی کجا آپلود شود؟

بنر واقعی را در **هاست سایت aliatabak.ir** در مسیر متناظر با `/ads/rexo-giveaway.png` قرار بده تا آدرس زیر مستقیماً تصویر را برگرداند:

https://aliatabak.ir/ads/rexo-giveaway.png

این فایل را به GitHub یا پوشهٔ افزونه اضافه‌کردن، جای آپلود در آن آدرس را نمی‌گیرد. در هاست‌هایی که ریشهٔ سایت public_html است، مسیر معمول public_html/ads/rexo-giveaway.png خواهد بود؛ اگر ریشهٔ سایتت متفاوت است، همان مسیر متناظر را استفاده کن. تصویر افقی حدود ۱۲۰۰ × ۲۴۰ پیکسل مناسب است. نبود تصویر باعث نمایش تبلیغ یا کادر خالی نمی‌شود؛ دکمهٔ بستن پس از سه ثانیه فعال می‌شود.

## ۸. About و README دوزبانه

Description پیشنهادی:

Free-to-use Instagram comment exporter and giveaway picker for Chrome. Excel/JSON exports, eligibility filters, capped chances, Persian & English.

Topics پیشنهادی: instagram، instagram-comments، comment-exporter، giveaway-picker، chrome-extension، manifest-v3، persian، javascript، excel.

README.md و README.fa.md باید کنار هم در ریشه باشند. تصاویر واقعی رابط در docs/assets قرار دارند و لینک‌های نسبی آماده‌اند. اگر نام مخزن را عوض کردی، لینک‌های کامل GitHub در دو README را نیز هماهنگ کن. در README درخواست Star اختیاری است و نام/نشان تأیید یا آمار دانلود ساختگی وجود ندارد.

## منابع

- https://docs.github.com/en/repositories/working-with-files/managing-files/adding-a-file-to-a-repository
- https://docs.github.com/en/repositories/releasing-projects-on-github/managing-releases-in-a-repository
- https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/licensing-a-repository
