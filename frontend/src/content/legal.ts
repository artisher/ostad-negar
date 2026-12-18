/**
 * Text of the terms of use and privacy pages, in both languages.
 *
 * In `body`, a string is a paragraph and an array of strings is a bulleted
 * list. {email} and {phone} are replaced with the contact details in
 * src/lib/site.ts. When you change anything here, also change
 * SITE.legalUpdated so the date at the top of the page is right.
 */

export type LegalSection = { title: string; body: (string | string[])[] };
export type LegalDocument = { title: string; description: string; intro: string; sections: LegalSection[] };

type Locale = "fa" | "en";

export const TERMS: Record<Locale, LegalDocument> = {
    fa: {
        title: "قوانین و شرایط استفاده",
        description: "شرایط استفاده از استادنگار، اشتراک، پرداخت و بازگشت وجه.",
        intro: "استادنگار یک سرویس آنلاین برای مدرس‌هاست تا دانشجوها، کلاس‌ها، برنامهٔ هفتگی، گزارش جلسه‌ها، تکالیف و یادداشت‌هایشان را یک‌جا مدیریت کنند. با ساختن حساب و استفاده از استادنگار، این قوانین را می‌پذیری. سعی کرده‌ایم آن‌ها را ساده و کوتاه بنویسیم.",
        sections: [
            {
                title: "حساب کاربری",
                body: [
                    [
                        "با شمارهٔ موبایل خودت ثبت‌نام کن و نام و اطلاعات درست وارد کن.",
                        "هر حساب برای یک نفر است.",
                        "نگه‌داشتن رمز عبور با خودت است؛ آن را به کسی نده. ما هیچ‌وقت رمز عبورت را از تو نمی‌پرسیم.",
                        "اگر فکر می‌کنی کس دیگری وارد حسابت شده، رمز عبورت را از «تنظیمات» عوض کن (با این کار از همهٔ دستگاه‌های دیگر خارج می‌شوی) و به ما خبر بده.",
                        "اگر رمز عبورت را فراموش کردی، از «بازیابی رمز عبور» در صفحهٔ ورود با کدی که پیامک می‌شود رمز تازه بگذار. اگر به شماره‌ات دسترسی نداری، با پشتیبانی تماس بگیر؛ بعد از اینکه مطمئن شدیم حساب مال خودت است، یک رمز موقت برایت می‌سازیم که اولین بار ورود باید آن را عوض کنی.",
                    ],
                ],
            },
            {
                title: "دورهٔ رایگان و اشتراک",
                body: [
                    [
                        "هر حساب تازه چند روز اشتراک هدیه می‌گیرد (در حال حاضر ۷ روز).",
                        "بعد از آن، برای ادامهٔ کار باید اشتراک ۱، ۳ یا ۶ ماهه بخری. قیمت‌ها در صفحهٔ اصلی سایت و صفحهٔ «اشتراک من» نوشته شده است.",
                        "اشتراک خودکار تمدید نمی‌شود و بدون اینکه خودت پرداخت کنی، هیچ مبلغی از حسابت کم نمی‌شود.",
                        "اگر پیش از تمام شدن اشتراک دوباره خرید کنی، روزهای جدید به روزهای باقی‌مانده اضافه می‌شود و چیزی از دست نمی‌دهی.",
                        "وقتی اشتراک یا روزهای هدیه تمام شود، اطلاعاتت پاک نمی‌شود، ولی تا تمدید نکنی نمی‌توانی آن‌ها را ببینی یا تغییر بدهی. در این مدت می‌توانی از همهٔ اطلاعاتت نسخهٔ پشتیبان بگیری و بعد از تمدید، همه‌چیز دوباره در دسترست است.",
                    ],
                ],
            },
            {
                title: "پرداخت",
                body: [
                    [
                        "پرداخت‌ها از طریق درگاه امن زرین‌پال و شبکهٔ شاپرک انجام می‌شود.",
                        "اطلاعات کارت بانکی (شمارهٔ کامل کارت، رمز دوم و CVV2) را فقط در صفحهٔ درگاه وارد می‌کنی و این اطلاعات هرگز به استادنگار نمی‌رسد.",
                        "مبلغ‌ها به تومان و شامل همهٔ هزینه‌ها هستند.",
                        "بعد از پرداخت موفق، اشتراک فوراً فعال می‌شود و کد پیگیری پرداخت در صفحهٔ «اشتراک من» نمایش داده می‌شود.",
                    ],
                ],
            },
            {
                title: "بازگشت وجه",
                body: [
                    [
                        "اگر مبلغی از حسابت کم شد ولی اشتراکت فعال نشد، آن مبلغ طبق قوانین شاپرک معمولاً تا ۷۲ ساعت خودکار به حسابت برمی‌گردد. اگر برنگشت، با کد پیگیری با ما تماس بگیر تا پیگیری کنیم.",
                        "اگر به اشتباه دو بار پرداخت کرده باشی، یا به خاطر مشکل فنی از طرف ما نتوانسته باشی از سرویس استفاده کنی، به انتخاب خودت مبلغ را برمی‌گردانیم یا روزهای جبرانی به اشتراکت اضافه می‌کنیم.",
                        "برای هر درخواست دیگری دربارهٔ بازگشت وجه، به ما پیام بده تا بررسی کنیم.",
                    ],
                ],
            },
            {
                title: "استفادهٔ درست",
                body: [
                    [
                        "از استادنگار برای کار غیرقانونی، آزار دیگران یا نگه‌داشتن محتوای غیرمجاز استفاده نکن.",
                        "هر تلاشی برای نفوذ، ایجاد اختلال یا دسترسی به حساب دیگران ممنوع است.",
                        "اطلاعات دانشجوهایت را با اطلاع خودشان وارد کن و مسئول درستی آن‌ها خودت هستی.",
                    ],
                ],
            },
            {
                title: "اطلاعات تو",
                body: [
                    "اطلاعاتی که در استادنگار وارد می‌کنی مال خودت است. هر وقت بخواهی می‌توانی از بخش «تنظیمات» یک فایل پشتیبان کامل بگیری یا اطلاعاتت را پاک کنی. اینکه چه اطلاعاتی نگه می‌داریم و چطور از آن محافظت می‌کنیم، در صفحهٔ «حریم خصوصی» آمده است.",
                ],
            },
            {
                title: "مسدود شدن حساب",
                body: [
                    "اگر این قوانین رعایت نشود، ممکن است حساب کاربری مسدود شود. با مسدود شدن، امکان ورود به حساب گرفته می‌شود ولی اطلاعات پاک نمی‌شود. برای پیگیری می‌توانی از راه‌های صفحهٔ «تماس با ما» با ما در ارتباط باشی.",
                ],
            },
            {
                title: "در دسترس بودن سرویس",
                body: [
                    "تلاش می‌کنیم استادنگار همیشه در دسترس و بدون خطا باشد، ولی ممکن است گاهی برای به‌روزرسانی یا به خاطر مشکلات فنی و قطعی اینترنت، مدتی در دسترس نباشد. پیشنهاد می‌کنیم هر چند وقت یک بار از اطلاعاتت پشتیبان بگیری.",
                ],
            },
            {
                title: "تغییر این قوانین",
                body: [
                    "ممکن است این قوانین را به‌روز کنیم. تاریخ آخرین تغییر بالای همین صفحه نوشته شده است و تغییرهای مهم را داخل برنامه هم اطلاع می‌دهیم. این قوانین بر پایهٔ قوانین جمهوری اسلامی ایران تنظیم شده است.",
                ],
            },
            {
                title: "ارتباط با ما",
                body: ["اگر دربارهٔ این قوانین سؤالی داری، به نشانی {email} ایمیل بزن یا با شمارهٔ {phone} تماس بگیر."],
            },
        ],
    },
    en: {
        title: "Terms of Use",
        description: "Terms for using OstadNegar, subscriptions, payments and refunds.",
        intro: "OstadNegar is an online service that helps teachers manage their students, classes, weekly schedule, lesson reports, homework and notes in one place. By creating an account and using OstadNegar, you agree to these terms. We have tried to keep them short and simple.",
        sections: [
            {
                title: "Your account",
                body: [
                    [
                        "Sign up with your own mobile number and enter your real name and details.",
                        "Each account is for one person.",
                        "Keeping your password safe is up to you; don't share it. We will never ask you for your password.",
                        "If you think someone else has signed in to your account, change your password in Settings (this signs out every other device) and let us know.",
                        "If you forget your password, use \"Reset password\" on the login page to set a new one with a code sent by SMS. If you can't use your number, contact support; once we are sure the account is yours, we make you a temporary password that you must change the first time you sign in.",
                    ],
                ],
            },
            {
                title: "Free trial and subscription",
                body: [
                    [
                        "Every new account gets a few free days as a gift (currently 7 days).",
                        "After that, a 1, 3 or 6 month subscription is needed to keep working. Prices are shown on the home page and on the My Subscription page.",
                        "Subscriptions never renew automatically, and no money is taken unless you pay yourself.",
                        "If you buy again before your subscription ends, the new days are added to the days you have left, so nothing is lost.",
                        "When a subscription ends, or your free days run out, your data is not deleted, but you can't see or change it until you renew. Meanwhile you can download a backup of all your data, and once you renew everything is available again.",
                    ],
                ],
            },
            {
                title: "Payments",
                body: [
                    [
                        "Payments are made through Zarinpal's secure gateway and the Shaparak network.",
                        "You enter your card details (full card number, PIN and CVV2) only on the gateway's page; they never reach OstadNegar.",
                        "Prices are in Toman and include everything.",
                        "After a successful payment your subscription starts at once, and the payment's reference number is shown on the My Subscription page.",
                    ],
                ],
            },
            {
                title: "Refunds",
                body: [
                    [
                        "If money left your account but your subscription did not start, under Shaparak rules it is usually returned automatically within 72 hours. If it isn't, contact us with the reference number and we will follow it up.",
                        "If you paid twice by mistake, or could not use the service because of a technical problem on our side, we will refund you or add extra days to your subscription, whichever you prefer.",
                        "For any other refund request, send us a message and we will look into it.",
                    ],
                ],
            },
            {
                title: "Fair use",
                body: [
                    [
                        "Don't use OstadNegar for anything illegal, to harass others or to store unlawful content.",
                        "Any attempt to break in, disrupt the service or access other people's accounts is forbidden.",
                        "Add your students' details with their knowledge; you are responsible for them being correct.",
                    ],
                ],
            },
            {
                title: "Your data",
                body: [
                    "What you put into OstadNegar belongs to you. You can download a full backup or delete your data in Settings at any time. What we keep and how we protect it is explained on the Privacy page.",
                ],
            },
            {
                title: "Blocked accounts",
                body: [
                    "If these terms are broken, an account may be blocked. A blocked account cannot sign in, but its data is not deleted. You can contact us about it through the Contact page.",
                ],
            },
            {
                title: "Availability",
                body: [
                    "We work to keep OstadNegar available and free of errors, but it may sometimes be unavailable for updates, technical problems or internet outages. We suggest downloading a backup of your data from time to time.",
                ],
            },
            {
                title: "Changes to these terms",
                body: [
                    "We may update these terms. The date of the last change is shown at the top of this page, and important changes are also announced inside the app. These terms are governed by the laws of the Islamic Republic of Iran.",
                ],
            },
            {
                title: "Contact",
                body: ["If you have a question about these terms, email {email} or call {phone}."],
            },
        ],
    },
};

export const PRIVACY: Record<Locale, LegalDocument> = {
    fa: {
        title: "حریم خصوصی",
        description: "چه اطلاعاتی را نگه می‌داریم، چه کسی آن را می‌بیند و چطور از آن محافظت می‌کنیم.",
        intro: "حریم خصوصی تو و دانشجوهایت برای ما مهم است. اینجا به زبان ساده توضیح داده‌ایم چه اطلاعاتی نگه می‌داریم، با آن چه می‌کنیم و چه اختیاری روی آن داری.",
        sections: [
            {
                title: "چه اطلاعاتی نگه می‌داریم",
                body: [
                    [
                        "اطلاعات حساب: نام، شمارهٔ موبایل، رمز عبور و اگر خودت بگذاری، عکس پروفایل (فقط خودت آن را می‌بینی و هر وقت بخواهی پاکش می‌کنی). رمز عبور به صورت رمزنگاری‌شده (هش) ذخیره می‌شود و هیچ‌کس، حتی ما، نمی‌تواند آن را ببیند.",
                        "اطلاعاتی که خودت وارد می‌کنی: دانشجوها و راه‌های تماس با آن‌ها، کلاس‌ها، برنامهٔ هفتگی، گزارش جلسه‌ها، تکالیف و یادداشت‌ها.",
                        "اطلاعات پرداخت: نوع اشتراک، مبلغ، تاریخ، کد پیگیری و شمارهٔ کارت به شکل نیمه‌پنهان (مثل ۶۰۳۷۹۹******۱۲۳۴) که زرین‌پال بعد از پرداخت به ما می‌دهد.",
                        "اطلاعات فنی: نشانی IP و زمان درخواست‌ها، که برای امنیت (مثلاً جلوگیری از حدس زدن رمز عبور) و پیدا کردن خطاها برای مدت کوتاهی ثبت می‌شود.",
                    ],
                ],
            },
            {
                title: "کوکی‌ها",
                body: [
                    "استادنگار فقط یک کوکی دارد: کوکی ورود، تا وقتی وارد حسابت شده‌ای وارد بمانی. هیچ کوکی تبلیغاتی، ابزار ردیابی یا سرویس تحلیل رفتار کاربران (مثل گوگل آنالیتیکس) استفاده نمی‌کنیم.",
                ],
            },
            {
                title: "چه کسی اطلاعاتت را می‌بیند",
                body: [
                    [
                        "خودت، بعد از ورود به حسابت.",
                        "پشتیبانی استادنگار فقط برای رفع مشکل یا پاسخ به درخواست خودت ممکن است اطلاعات حسابت را ببیند. این دسترسی فقط خواندنی است و هر بار دیدن یا دانلود اطلاعات، با نام کسی که آن را دیده و زمانش ثبت می‌شود.",
                        "زرین‌پال فقط اطلاعات لازم برای پرداخت را می‌گیرد: مبلغ و شمارهٔ موبایلت (برای راحت‌تر شدن پرداخت).",
                        "اطلاعاتت را به هیچ شخص یا شرکت دیگری نمی‌فروشیم و نمی‌دهیم، مگر به دستور مرجع قضایی.",
                    ],
                ],
            },
            {
                title: "اطلاعات دانشجوهایت",
                body: [
                    "اطلاعاتی که دربارهٔ دانشجوهایت وارد می‌کنی فقط به خودت نشان داده می‌شود. استادنگار هیچ پیامک، ایمیل یا پیامی برای دانشجوهایت نمی‌فرستد. لطفاً این اطلاعات را با اطلاع خود دانشجوها وارد کن.",
                ],
            },
            {
                title: "چطور از اطلاعاتت محافظت می‌کنیم",
                body: [
                    [
                        "اطلاعات روی سرور داخل ایران نگه‌داری می‌شود و هر شب از آن نسخهٔ پشتیبان گرفته می‌شود.",
                        "ارتباط تو با سایت رمزنگاری‌شده (HTTPS) است.",
                        "هر حساب فقط به اطلاعات خودش دسترسی دارد.",
                        "برای جلوگیری از حدس زدن رمز عبور، تعداد تلاش‌های ورود محدود است.",
                        "با عوض کردن رمز عبور، از همهٔ دستگاه‌های دیگر خارج می‌شوی.",
                    ],
                ],
            },
            {
                title: "اختیار اطلاعاتت با خودت است",
                body: [
                    [
                        "هر وقت بخواهی از «تنظیمات» یک فایل پشتیبان از همهٔ اطلاعاتت بگیری.",
                        "از همان‌جا می‌توانی همهٔ اطلاعات آموزشی‌ات (دانشجوها، کلاس‌ها، جلسه‌ها و یادداشت‌ها) را پاک کنی.",
                        "برای پاک شدن کامل حساب، از جمله نام و شمارهٔ موبایل، به ما پیام بده. سوابق پرداخت ممکن است طبق قانون تا مدتی نگه داشته شود.",
                    ],
                ],
            },
            {
                title: "تغییر این صفحه",
                body: [
                    "اگر روش نگه‌داری اطلاعات عوض شود، این صفحه را به‌روز می‌کنیم. تاریخ آخرین تغییر بالای همین صفحه نوشته شده است.",
                ],
            },
            {
                title: "ارتباط با ما",
                body: ["برای هر سؤال یا درخواستی دربارهٔ اطلاعاتت، به نشانی {email} ایمیل بزن یا با شمارهٔ {phone} تماس بگیر."],
            },
        ],
    },
    en: {
        title: "Privacy Policy",
        description: "What we keep, who can see it and how we protect it.",
        intro: "Your privacy and your students' privacy matter to us. Here is, in plain words, what we keep, what we do with it and the control you have over it.",
        sections: [
            {
                title: "What we keep",
                body: [
                    [
                        "Account details: your name, mobile number, password and, if you add one, a profile photo (only you see it, and you can remove it at any time). The password is stored scrambled (hashed), so no one, including us, can read it.",
                        "What you enter yourself: your students and their contact details, classes, weekly schedule, lesson reports, homework and notes.",
                        "Payment details: the plan, amount, date, reference number and a partly hidden card number (such as 603799******1234) that Zarinpal gives us after a payment.",
                        "Technical details: IP addresses and request times, kept for a short while for security (such as stopping password guessing) and for finding errors.",
                    ],
                ],
            },
            {
                title: "Cookies",
                body: [
                    "OstadNegar uses a single cookie: the sign-in cookie that keeps you signed in. We use no advertising cookies, trackers or analytics services (such as Google Analytics).",
                ],
            },
            {
                title: "Who can see your data",
                body: [
                    [
                        "You, once signed in.",
                        "OstadNegar support may look at your account, only to fix a problem or answer a request of yours. This access is read-only, and every view or download is recorded with the name of the person and the time.",
                        "Zarinpal receives only what a payment needs: the amount and your mobile number (to make paying easier).",
                        "We never sell or give your data to any other person or company, except when required by a court order.",
                    ],
                ],
            },
            {
                title: "Your students' details",
                body: [
                    "What you enter about your students is shown only to you. OstadNegar never sends texts, emails or messages to your students. Please add their details with their knowledge.",
                ],
            },
            {
                title: "How we protect your data",
                body: [
                    [
                        "Data is stored on a server in Iran and backed up every night.",
                        "Your connection to the site is encrypted (HTTPS).",
                        "Each account can only reach its own data.",
                        "Sign-in attempts are limited to stop password guessing.",
                        "Changing your password signs out every other device.",
                    ],
                ],
            },
            {
                title: "You stay in control",
                body: [
                    [
                        "Download a backup of all your data from Settings whenever you like.",
                        "From the same place you can delete all your teaching data (students, classes, lessons and notes).",
                        "To delete your account completely, including your name and mobile number, send us a message. Payment records may have to be kept for a while by law.",
                    ],
                ],
            },
            {
                title: "Changes to this page",
                body: [
                    "If the way we keep data changes, we will update this page. The date of the last change is shown at the top.",
                ],
            },
            {
                title: "Contact",
                body: ["For any question or request about your data, email {email} or call {phone}."],
            },
        ],
    },
};
