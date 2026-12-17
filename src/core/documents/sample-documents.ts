import { A4, type OutlineItem, type PageBlock, type PdfDocument } from './types'

/*
 * Sample documents for previewing the shell without real PDFs.
 * One Arabic guide with a nested outline, one English brief, and a short
 * Arabic memo with no outline (to show the empty outline state).
 */

const title = (text: string): PageBlock => ({ kind: 'title', text })
const lead = (text: string): PageBlock => ({ kind: 'lead', text })
const h = (text: string): PageBlock => ({ kind: 'heading', text })
const sh = (text: string): PageBlock => ({ kind: 'subheading', text })
const p = (text: string): PageBlock => ({ kind: 'paragraph', text })

const readingGuide: PdfDocument = {
  id: 'sample-reading-guide',
  name: 'دليل-القراءة-المريحة.pdf',
  sizeBytes: 2_480_000,
  pageSize: A4,
  dir: 'rtl',
  awaitingRenderer: false,
  source: { kind: 'sample' },
  outline: [
    { id: 'intro', title: 'مقدمة', page: 1 },
    {
      id: 'light',
      title: 'الضوء والتباين',
      page: 2,
      children: [
        { id: 'light-day', title: 'الوضع النهاري', page: 3 },
        { id: 'light-night', title: 'الوضع الليلي', page: 4 },
      ],
    },
    { id: 'measure', title: 'طول السطر وإيقاع القراءة', page: 5 },
    {
      id: 'margins',
      title: 'الهوامش والمسافات',
      page: 6,
      children: [{ id: 'leading', title: 'المسافة بين الأسطر', page: 7 }],
    },
    { id: 'outro', title: 'خاتمة: القراءة دون تعب', page: 8 },
  ],
  pages: [
    {
      blocks: [
        title('دليل القراءة المريحة على الشاشة'),
        lead('إعدادات صغيرة تجعل الجلسات الطويلة أخفّ على العين.'),
        h('مقدمة'),
        p('القراءة الطويلة على الشاشة لا تتعبك بسبب الشاشة وحدها، بل بسبب تفاصيل صغيرة تتراكم: إضاءة أقوى من اللازم، وأسطر أطول مما تحتمله العين، وهوامش ضيقة لا تترك للنص مساحة يتنفس فيها.'),
        p('هذا الدليل يجمع هذه التفاصيل في مكان واحد، ويقترح لكل منها إعداداً بسيطاً يمكنك تجربته اليوم.'),
      ],
    },
    {
      blocks: [
        h('الضوء والتباين'),
        p('التباين الجيد لا يعني الأسود الحالك على الأبيض الناصع. العين ترتاح أكثر حين يكون النص داكناً بدرجة هادئة، والخلفية فاتحة دون أن تلمع. الفرق بسيط في القياس، لكنه واضح بعد ساعة من القراءة.'),
        p('اضبط سطوع الشاشة على مستوى الإضاءة في الغرفة لا أعلى منه. الشاشة التي تضيء أكثر من محيطها تُجهد العين حتى مع أفضل الألوان.'),
      ],
    },
    {
      blocks: [
        sh('الوضع النهاري'),
        p('في الوضع النهاري، اجعل لون الصفحة أفتح ما في الواجهة، وما حولها أهدأ قليلاً. بهذا تتجه العين إلى الصفحة تلقائياً، وتبقى الأدوات في الخلفية حتى تحتاج إليها.'),
        p('الظلال الخفيفة تحت الصفحة تكفي لتمييزها عن الخلفية، ولا حاجة إلى إطارات سميكة أو ألوان صارخة.'),
      ],
    },
    {
      blocks: [
        sh('الوضع الليلي'),
        p('في الوضع الليلي، تجنّب الأسود الخالص؛ فالنص الفاتح عليه يبدو كأنه يتوهّج، وتتعب العين من حدّة الحواف. الرمادي المائل إلى الزرقة أخفّ على النظر، ويحافظ على وضوح الحروف.'),
        p('خفّف بياض الصفحة نفسها في الليل أيضاً، حتى لا تصبح الصفحة المضاءة مصباحاً في غرفة مظلمة.'),
      ],
    },
    {
      blocks: [
        h('طول السطر وإيقاع القراءة'),
        p('السطر المريح يتسع لما بين ستين وثمانين حرفاً تقريباً. إن طال أكثر، فقدت العين بداية السطر التالي، وإن قصر كثيراً، تقطّع الإيقاع وكثرت حركة العين بين الأسطر.'),
        p('التكبير يغيّر طول السطر بالنسبة إلى عينك، فاختر مستوى التكبير الذي يجعل السطر يُقرأ دون تحريك الرأس.'),
      ],
    },
    {
      blocks: [
        h('الهوامش والمسافات'),
        p('الهوامش ليست مساحة ضائعة. هي ما يفصل النص عن حافة الشاشة، ويمنح الصفحة شكلها المألوف، ويترك مكاناً للملاحظات والتظليل.'),
        p('التظليل والملاحظات يساعدانك على العودة إلى ما يهمك دون إعادة قراءة كل شيء. ظلّل الجملة لا الفقرة، واكتب الملاحظة بكلماتك أنت.'),
      ],
    },
    {
      blocks: [
        sh('المسافة بين الأسطر'),
        p('المسافة بين الأسطر في النص العربي تحتاج أن تكون أوسع قليلاً منها في النص اللاتيني، لأن الحروف العربية تمتد فوق السطر وتحته، والتشكيل يحتاج مكاناً لا يصطدم فيه بما فوقه.'),
        p('إن بدت الصفحة مزدحمة، فغالباً ما يكون الحل في المسافة بين الأسطر لا في حجم الخط.'),
      ],
    },
    {
      blocks: [
        h('خاتمة: القراءة دون تعب'),
        p('خذ استراحة قصيرة كل عشرين دقيقة: انظر إلى شيء بعيد لعشرين ثانية، ثم عد إلى الصفحة. عادة صغيرة كهذه تطيل جلسة القراءة أكثر من أي إعداد في التطبيق.'),
        p('في النهاية، أفضل إعداد هو الذي تنساه أثناء القراءة. إن لاحظت الواجهة أكثر من النص، فهناك ما يحتاج إلى تعديل.'),
      ],
    },
  ],
}

const productBrief: PdfDocument = {
  id: 'sample-product-brief',
  name: 'Waraqa-product-brief.pdf',
  sizeBytes: 864_000,
  pageSize: A4,
  dir: 'ltr',
  awaitingRenderer: false,
  source: { kind: 'sample' },
  outline: [
    { id: 'overview', title: 'Overview', page: 1 },
    { id: 'goals', title: 'Goals', page: 2 },
    {
      id: 'platforms',
      title: 'Platforms',
      page: 3,
      children: [
        { id: 'web', title: 'Web', page: 3 },
        { id: 'desktop', title: 'Desktop with Tauri', page: 4 },
      ],
    },
    { id: 'files', title: 'File access', page: 5 },
    { id: 'roadmap', title: 'Roadmap', page: 6 },
  ],
  pages: [
    {
      blocks: [
        title('Waraqa product brief'),
        lead('A calm PDF reader for Arabic and English, built once for the web and the desktop.'),
        h('Overview'),
        p('Waraqa is a lightweight PDF reader designed for long reading sessions. The interface stays quiet so the page can do the talking: one toolbar, one sidebar, and a wide workspace where the document sits at the center.'),
        p('The app speaks Arabic and English from the first screen. Switching languages flips the whole layout instantly, from the toolbar to the sidebar, without reloading the document.'),
      ],
    },
    {
      blocks: [
        h('Goals'),
        p('Open a document in under a second and keep scrolling smooth on long files, even on modest laptops.'),
        p('Make reading at night as comfortable as reading during the day, with a dark mode that softens the page instead of inverting it.'),
        p('Keep highlights, notes and search one click away, without covering the text.'),
      ],
    },
    {
      blocks: [
        h('Platforms'),
        sh('Web'),
        p('The web build runs in any modern browser. Files are opened through the browser file picker or by dropping them onto the window, and never leave the device.'),
      ],
    },
    {
      blocks: [
        sh('Desktop with Tauri'),
        p('The desktop build wraps the same interface in Tauri. It opens files from the system dialog, remembers recent documents by their path, and starts as a small native app.'),
        p('Both builds share every component. Only the file adapter changes between them.'),
      ],
    },
    {
      blocks: [
        h('File access'),
        p('The interface never reads files directly. It asks a FileAdapter for files, and the adapter decides how: the browser File API on the web, the Tauri file system on the desktop.'),
        p('This keeps the reader testable with sample data, and makes adding a third platform a matter of writing one more adapter.'),
      ],
    },
    {
      blocks: [
        h('Roadmap'),
        p('First, render real pages with a PDF engine and load the table of contents from the file.'),
        p('Next, save highlights and notes alongside each document, and search the text of every page.'),
        p('Then, package the desktop app for Windows, macOS and Linux.'),
      ],
    },
  ],
}

const meetingNotes: PdfDocument = {
  id: 'sample-meeting-notes',
  name: 'محضر-اجتماع-التصميم.pdf',
  sizeBytes: 121_000,
  pageSize: A4,
  dir: 'rtl',
  awaitingRenderer: false,
  source: { kind: 'sample' },
  outline: [],
  pages: [
    {
      blocks: [
        title('محضر اجتماع فريق التصميم'),
        lead('14 ديسمبر 2026'),
        p('حضر الاجتماع فريق التصميم وفريق التطوير لمراجعة الواجهة الأولى لتطبيق ورقة، والاتفاق على أولويات الأسبوعين القادمين.'),
        p('اتفق الحضور على أن تبقى شاشة البداية بسيطة: زر واحد لفتح الملف، ومساحة واسعة لسحب الملفات وإفلاتها.'),
      ],
    },
    {
      blocks: [
        p('نوقش لون التمييز الأساسي، واستقر الرأي على الأزرق اللازوردي لأنه هادئ في الوضعين النهاري والليلي، ويُقرأ بوضوح على الخلفيات الفاتحة والداكنة.'),
        p('طُلب أن تظهر أدوات التظليل والملاحظات والبحث في شريط عائم أسفل الصفحة، بعيداً عن النص.'),
      ],
    },
    {
      blocks: [
        p('المهام القادمة: ربط محرك عرض PDF، وقراءة الفهرس من الملف، وتجهيز نسخة سطح المكتب.'),
        p('يُعقد الاجتماع القادم بعد اكتمال عرض الصفحات الحقيقية.'),
      ],
    },
  ],
}

export const sampleDocuments: readonly PdfDocument[] = [readingGuide, productBrief, meetingNotes]

/** Flatten an outline in reading order, keeping each entry's depth. */
export function flattenOutline(items: OutlineItem[], depth = 0): Array<OutlineItem & { depth: number }> {
  return items.flatMap((item) => [
    { ...item, depth },
    ...flattenOutline(item.children ?? [], depth + 1),
  ])
}
