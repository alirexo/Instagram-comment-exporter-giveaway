# Privacy Policy — ReXo Comment Exporter & Giveaway

Effective date: 30 November 2026. Applies to extension version 1.0.0. Developer: AliAtabak (ReXo). Public developer profile: https://github.com/alirexo.

## Purpose and user control

This extension helps a user collect accessible comments from a user-selected Instagram post, analyze participant eligibility, export comment datasets, and run a local comment-based giveaway. Post preview information is read when the user chooses Add post or refreshes that post. Comment collection starts only after the user chooses Start/Continue. File processing starts only after the user selects a file to import. Merely installing the extension or pasting a URL does not start live collection.

## Information handled

The extension handles selected post/comment URLs and shortcodes; selected post titles, captions and thumbnail URLs; comment identifiers, text, timestamps and parent-reply identifiers; usernames and available profile-image URLs; imported comment exports; participant totals, mention/hashtag metrics, draw rules, winner records and a dataset hash. Free-text comments may contain personal information entered by their authors. This data is used only for the disclosed comment/giveaway functions and user-requested exports.

The extension does not read Instagram direct messages or general browsing history. It does not ask users to enter passwords, security codes, or cookie values into the extension. For live requests, the browser uses the Instagram session already signed in on instagram.com in the same browser profile. The extension does not request the cookies permission or read/store cookie values. Signing in to Chrome itself is not the same as signing in to Instagram.

## Local processing and network requests

Comment datasets and giveaway calculations are processed on the user's device. There is no developer-operated backend for receiving comment datasets, analytics, or draw results. This build has no analytics SDK, personalized-advertising system, ad-tracking pixels, or data-sale feature.

When live collection is requested, the browser contacts Instagram over HTTPS to request accessible post/comment data through the selected tab's session. Available avatars may load from Instagram/Meta image CDNs. These services receive ordinary network-request information, such as the IP address and request details; the browser may send the relevant service's existing cookies according to browser/site behavior. Their own privacy policies apply. The extension does not send a user's collected dataset or giveaway results to the developer.

The panel contains a fixed developer attribution naming AliAtabak and linking to GitHub, LinkedIn and aliatabak.ir. It is not opened automatically. Following that link navigates to a third-party website under that website's privacy policy. No comment dataset or draw results are attached to the link. The extension does not inject developer advertising into Instagram.

## Optional hosted banner

When the panel opens, it tries to load one static promotional image from https://aliatabak.ir/ads/rexo-giveaway.png. No post IDs, usernames, comments, draw results, tracking identifiers, or referrer are appended or sent by the extension with this request. The image host receives ordinary network-request information such as IP address and browser headers; browser cookie policies apply. This image request is separate from opening the developer's website links. There is no remote ad script or executable content.

The banner appears only if the browser loads a valid image within ten seconds; otherwise its slot remains hidden. The close control activates three seconds after the image appears. Closing it hides the banner and saves only the image URL as a temporary dismissal preference in chrome.storage.session, so it stays hidden for that browser/extension session. No banner-click tracking or click destination is implemented.

## Storage, retention and deletion

The working dataset and draw history are stored locally in the extension's IndexedDB database. A marker and temporary preferences in chrome.storage.session identify the current browser/extension session. The UI language alone is stored in chrome.storage.local so the language choice can persist across browser restarts. Post previews are kept in the temporary workspace and included in full JSON backups. When a new session initializes after a browser restart or extension reload, disable/re-enable, or update, the extension clears the previous working database before serving the panel. A service-worker restart within the same browser session retains the workspace.

This is session cleanup, not a promise that data was kept only in RAM or that storage bytes are forensically erased. Users can delete the selected post's comments and draw history with the panel's delete control. Uninstalling removes the extension's local storage through the browser's normal extension removal process.

Excel and JSON files are created only when users request downloads. Downloaded files remain on the user's filesystem until the user deletes them; session cleanup does not remove them. Importing a file copies its comment data, and any supported JSON draw history, into the local workspace. Users are responsible for any later sharing of their exported files. Avatar URLs stored in backups can expire.

## Sharing, sale and limited use

The developer does not sell comment datasets or transfer them to data brokers, advertising platforms, or lenders. Data is not used for personalized advertisements, creditworthiness, or purposes unrelated to the extension's disclosed comment/giveaway functions.

## Security and responsible use

Requests initiated by the extension to external services use HTTPS. Executable code and fonts are packaged with the extension; remote Instagram responses are processed as data. The extension cannot guarantee protection from malware on the user's device, another person using the browser profile, or users sharing their own downloaded files.

Users should process only data they are permitted to access and use. Instagram access restrictions, hidden/deleted comments, endpoint changes and account checks may limit collection. The extension does not bypass private-account restrictions, login, challenges or rate limits. User confirmation of dataset coverage is not a guarantee of complete access to all Instagram data. Giveaway organizers remain responsible for eligibility rules, necessary notices/consents, platform terms and applicable laws.

## Support, updates and hosted pages

Developer links: https://github.com/alirexo, https://www.linkedin.com/in/ali-atabak-513886238/, and https://aliatabak.ir. Report issues through the GitHub repository. Do not send passwords, cookies, security codes or participant datasets in a public support request. If support requires a data example, supply a minimal anonymized example; the developer should obtain explicit consent before reviewing specific user data.

Material changes to data handling will be reflected in this policy and corresponding product disclosures. This static privacy page and any public project website are served by the hosting provider selected by the publisher (for example GitHub Pages); that provider may process ordinary website request logs. Hosting the policy does not create a dataset-upload channel in the extension.

# خلاصهٔ فارسی

این افزونه فقط برای دریافت کامنت‌های پست انتخابی، تحلیل، خروجی و قرعه‌کشی کامنتی است. پیش‌نمایش با افزودن یا به‌روزرسانی کارت پست خوانده می‌شود؛ دریافت کامنت با انتخاب «شروع / ادامه» و ورود فایل با انتخاب خود کاربر انجام می‌شود. برای دریافت زنده در همان پروفایل مرورگر وارد instagram.com شوید؛ افزونه رمز، کد ورود یا مقدار کوکی‌ها را نمی‌خواهد و نمی‌خواند.

عنوان، کپشن و تصویر پیش‌نمایش پست انتخابی، نام کاربری، متن و شناسهٔ کامنت، زمان، پاسخ‌ها، لینک و عکسِ موجود و اطلاعات قرعه‌کشی در مرورگر پردازش می‌شوند. مجموعهٔ کامنت‌ها برای سازنده ارسال نمی‌شود. اینستاگرام و میزبان عکس‌ها اطلاعات معمول درخواست شبکه را دریافت می‌کنند. لینک معرفی سازنده فقط با کلیک کاربر باز می‌شود و دادهٔ کامنت/قرعه‌کشی به آن الصاق نمی‌شود. رهگیری تبلیغاتی، فروش داده و تحلیل‌گر استفاده وجود ندارد.

دادهٔ کاری در IndexedDB محلی است و با آغاز نشست جدید مرورگر/افزونه پاک می‌شود؛ این به‌معنای نگهداری صرفاً در RAM یا حذف امن دیسک نیست. فایل‌های Excel/JSON دانلودشده خودکار حذف نمی‌شوند. فقط انتخاب زبان رابط به‌صورت تنظیم محلی برای دفعات بعد نگه‌داری می‌شود. برای حفظ داده‌ها و برندگان پیش از بستن مرورگر پشتیبان JSON بگیرید. برای حذف فوری دادهٔ پست از دکمهٔ پاک‌کردن استفاده کنید.

این ابزار مستقل است و وابستگی یا تأیید Instagram/Meta ندارد. مسئولیت استفادهٔ مجاز از داده‌ها و قواعد مسابقه بر عهدهٔ برگزارکننده است. سیاست با تغییر رفتار افزونه به‌روز می‌شود. پروفایل عمومی سازنده: https://github.com/alirexo.

هنگام بازشدن پنل، افزونه یک تصویر ثابت تبلیغاتی از https://aliatabak.ir/ads/rexo-giveaway.png درخواست می‌کند. هیچ دادهٔ پست، نام کاربری، کامنت، نتیجه، شناسهٔ رهگیری یا ارجاع‌دهنده‌ای همراه درخواست از طرف افزونه ارسال نمی‌شود. میزبان تصویر اطلاعات معمول درخواست مانند IP و هدرهای مرورگر را دریافت می‌کند و قواعد کوکی مرورگر اعمال می‌شوند. تصویر فقط در صورت دریافت موفق در ده ثانیه نمایش داده می‌شود؛ پس از سه ثانیه قابل‌بستن است و وضعیت بستن فقط تا پایان نشست مرورگر/افزونه باقی می‌ماند. کد تبلیغاتی از سرور اجرا نمی‌شود.
