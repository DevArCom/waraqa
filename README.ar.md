<div align="center">

[English](README.md) · **العربية**

<br />

<img src="app-icon.svg" alt="شعار ورقة" width="112" />

<h1>ورقة · Waraqa</h1>

<p dir="rtl"><b>قارئ PDF خفيف وسريع يعمل محلياً (Local-First)، كنسخة ويب وتطبيق سطح مكتب عبر Tauri v2، للعربية والإنجليزية.</b></p>

[![Download Waraqa for Windows, macOS and Linux](https://img.shields.io/badge/Download-Windows_%7C_macOS_%7C_Linux-F4C430?style=for-the-badge&logo=github&logoColor=white&labelColor=2D5B8C)](https://github.com/DevArCom/waraqa/releases/latest)

![Status: early development](https://img.shields.io/badge/status-early_development-F4C430?style=flat-square&labelColor=2D5B8C)
![Web and Desktop](https://img.shields.io/badge/Web_%2B_Desktop-2D5B8C?style=flat-square)
![Tauri v2](https://img.shields.io/badge/Tauri_v2-2D5B8C?style=flat-square&logo=tauri&logoColor=white)
![Local-first](https://img.shields.io/badge/Local--first-2D5B8C?style=flat-square)

</div>

<p align="center">
  <img src="docs/assets/screenshot-ar-dark.png" alt="ورقة في الوضع الداكن بواجهتها العربية: دليل عربي مفتوح بجانب فهرسه، والبحث عن «القراءة» يبرز نتائجه" width="860" />
</p>

<div dir="rtl">

## لماذا ورقة؟

افتح ملف PDF عربياً مصدَّراً من Chrome أو Google Docs في كثير من القرّاء وابحث عن كلمة: لن تجد شيئاً. انسخ جملة فتُلصق مقلوبة أو بحروف مفكّكة. صُمّمت ورقة لحل هذه المشكلة تحديداً، ولتكون مكاناً هادئاً وخاصاً للقراءة بالعربية والإنجليزية.

- **بحث ونسخ عربي يعملان فعلاً.** كثيراً ما يخزّن Chrome وGoogle Docs النص العربي حرفاً حرفاً، بترتيب ظهور الحروف على الصفحة (من اليسار إلى اليمين). تعيد ورقة بناء كل سطر من مواضع حروفه وترجعه إلى ترتيب القراءة، عبر تطبيق خاص بها لخوارزمية Unicode ثنائية الاتجاه. تبقى الأرقام والتواريخ والنسب المئوية سليمة، وتتجه الأقواس الاتجاه الصحيح، ويُلصق النص المنسوخ (حتى عبر عدة صفحات) بحروف عادية لا بأشكال العرض المنفصلة. وتعمل بالطريقة نفسها مع الملفات التي تخزّن النص بترتيب القراءة، مثل ملفات Word.<br /><sub>الكود: [`bidi.ts`](src/core/text/bidi.ts) · [`lines.ts`](src/core/text/lines.ts) · [`text-layer-copy.ts`](src/core/pdf/text-layer-copy.ts)</sub>

- **بحث عربي ذكي.** يتجاهل البحث التشكيل والتطويل، ويوحّد أ وإ وآ وٱ مع ا، فكلمة «القراءة» تجد «القِرَاءَة». ويتجاهل أيضاً حالة الأحرف اللاتينية والمسافات الزائدة، ويجد الأرقام كيفما ظهرت بجوار النص العربي (`35%` أو `%35`)، وينتقل بين النتائج بترتيب القراءة: من اليمين إلى اليسار في الأسطر العربية.<br /><sub>الكود: [`normalize.ts`](src/core/text/normalize.ts) · [`page-search.ts`](src/core/search/page-search.ts)</sub>

- **دعم حقيقي لـ RTL وLTR.** تتبدّل الواجهة كلها بين العربية (من اليمين إلى اليسار) والإنجليزية (من اليسار إلى اليمين) بنقرة واحدة ودون إعادة تحميل، ويُطبَّق اختيارك قبل ظهور الصفحة فلا تومض الواجهة بالاتجاه الخطأ. أما صفحات PDF فلا تُعكس أبداً: يبقى المستند العربي من اليمين إلى اليسار حتى في الواجهة الإنجليزية. العربية هي اللغة الافتراضية.

- **وضع ليلي مصمَّم للقراءة.** اختر شكل الصفحات في الوضع الداكن:
  - **وضع القراءة الداكن:** تأخذ الصفحة ورق التطبيق الداكن وحبره الفاتح، ويحتفظ كل لون بدرجته (الأزرق يبقى أزرق). يتم ذلك بمرشّح ألوان واحد يعمل على معالج الرسوميات، فلا تُعاد رسم الصفحات عند تبديل الوضع.
  - **الورقة البيضاء:** تبقى الصفحة بألوانها الأصلية، وهو الأنسب للصور والرسوم البيانية والمستندات الممسوحة ضوئياً.

  وإلى أن تختار بنفسك، تتبع ورقة الوضع الفاتح أو الداكن في نظامك.

- **ملفات محمية بكلمة مرور، واستهلاك خفيف للذاكرة.** تُفتح الملفات المحمية بعد إدخال كلمة المرور داخل تبويب الملف نفسه، مع زر لإظهارها أو إخفائها ورسالة واضحة عند الخطأ. ولا تُرسم الصفحات والصور المصغّرة إلا عند اقترابها من الشاشة، وتُحرِّر الصفحات التي ابتعدت ذاكرتها، فتبقى المستندات الطويلة خفيفة. وعند التكبير تبقى الصورة السابقة حتى تجهز الصورة الحادة، فلا تظهر الصفحة فارغة أبداً.

- **يعمل بدون إنترنت.** الخطوط (Readex Pro وNoto Naskh Arabic وLiterata) مضمّنة في التطبيق، وكذلك الملفات التي يحمّلها pdf.js أثناء العمل: خرائط المحارف والخطوط القياسية ومفكّكات الصور وملفات تعريف الألوان. لا CDN ولا أدوات تتبّع ولا رفع للملفات: تُقرأ ملفاتك على جهازك. ونسخة سطح المكتب لا تحتاج إلى اتصال بالإنترنت إطلاقاً.

وأيضاً: فتح عدة ملفات في تبويبات، والسحب والإفلات، وصور مصغّرة للصفحات، وجدول محتويات المستند، والتكبير، والانتقال إلى صفحة محددة.

## التنزيل

ملفات التثبيت الجاهزة لآخر إصدار موجودة في **[صفحة الإصدارات](https://github.com/DevArCom/waraqa/releases/latest)**، دون حاجة لبناء المشروع من المصدر:

| النظام | الملف |
|---|---|
| Windows | `Waraqa_<version>_x64-setup.exe`، برنامج تثبيت بالعربية أو الإنجليزية |
| macOS بمعالج Apple Silicon | `Waraqa_<version>_aarch64.dmg` |
| macOS بمعالج Intel | `Waraqa_<version>_x64.dmg` |
| Linux | `Waraqa_<version>_amd64.AppImage`: اجعله قابلاً للتشغيل ثم شغّله |

ملفات التثبيت غير موقّعة رقمياً بعد، لذلك قد يظهر تحذير من Windows SmartScreen أو macOS Gatekeeper عند فتح ورقة أول مرة.

## التشغيل السريع

لتشغيل ورقة من المصدر أو بنائها بنفسك:

**المتطلبات:** [Node.js](https://nodejs.org/) بالإصدار 20.19 أو أحدث، أو 22.12 أو أحدث. وتحتاج نسخة سطح المكتب أيضاً إلى [Rust](https://www.rust-lang.org/tools/install) بالإصدار 1.92 أو أحدث، وإلى [متطلبات Tauri](https://v2.tauri.app/start/prerequisites/) الخاصة بنظام تشغيلك.

### نسخة الويب

</div>

```bash
git clone https://github.com/DevArCom/waraqa.git
cd waraqa
npm install
npm run dev
```

<div dir="rtl">

ثم افتح <http://localhost:5173>.

</div>

```bash
npm run build         # production build in dist/
npm run preview:web   # serve that build locally
```

<div dir="rtl">

### نسخة سطح المكتب (Tauri v2)

</div>

```bash
npm run dev:desktop     # desktop window with hot reload
npm run build:desktop   # installers for your operating system
npm run tauri -- info   # check your Tauri setup
```

<div dir="rtl">

تُحفظ ملفات التثبيت في `src-tauri/target/release/bundle/`: ملف NSIS على Windows، و`.app` و`.dmg` على macOS، و`.deb` و`.rpm` وAppImage على Linux. ويبني كل تشغيل للنظام الذي يعمل عليه فقط.

## خارطة الطريق

ميزات مخطط لها، وغير متاحة بعد:

- [ ] التظليل والملاحظات
- [ ] التوقيع اليدوي
- [ ] دمج ملفات PDF وتقسيمها
- [ ] التعرّف الضوئي على النصوص (OCR) للملفات الممسوحة ضوئياً

## التقنيات المستخدمة

</div>

![React 19](https://img.shields.io/badge/React_19-2D5B8C?style=flat-square&logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-2D5B8C?style=flat-square&logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-2D5B8C?style=flat-square&logo=vite&logoColor=white)
![Tailwind CSS v4](https://img.shields.io/badge/Tailwind_CSS_v4-2D5B8C?style=flat-square&logo=tailwindcss&logoColor=white)
![pdf.js](https://img.shields.io/badge/pdf.js-2D5B8C?style=flat-square)
![Tauri v2](https://img.shields.io/badge/Tauri_v2-2D5B8C?style=flat-square&logo=tauri&logoColor=white)
![Rust](https://img.shields.io/badge/Rust-2D5B8C?style=flat-square&logo=rust&logoColor=white)

<div dir="rtl">

| المسار | المحتوى |
| --- | --- |
| [`src/core/text/`](src/core/text) | النص العربي: الترتيب ثنائي الاتجاه، وإعادة بناء الأسطر، وتوحيد النص للبحث |
| [`src/core/search/`](src/core/search) | البحث داخل صفحات PDF |
| [`src/core/pdf/`](src/core/pdf) | محرك pdf.js، والنسخ بترتيب القراءة |
| [`src/theme/`](src/theme) | الوضعان الفاتح والداكن، ومرشّح ألوان وضع القراءة الداكن |
| [`src/i18n/`](src/i18n) | نصوص الواجهة بالعربية والإنجليزية، واتجاهها |
| [`src/desktop/`](src/desktop) · [`src-tauri/`](src-tauri) | كود سطح المكتب وغلاف Tauri v2 (بلغة Rust) |

## المساهمة

ورقة في مرحلة التطوير المبكر، والبلاغات (Issues) وطلبات الدمج (Pull Requests) مرحّب بها. قبل فتح طلب دمج، شغّل `npm run lint` و`npm run build`.

إذا كانت ورقة مفيدة لك، فإن إضافة نجمة إلى المستودع تساعد الآخرين في العثور عليها.

</div>

<div align="center">
<br />
<sub>تطبيق من <a href="https://github.com/DevArCom">DevArCom</a> · <a href="https://dev-ar.com">dev-ar.com</a></sub>
</div>
