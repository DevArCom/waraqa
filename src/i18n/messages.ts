export type Locale = 'ar' | 'en'

export const localeDirection: Record<Locale, 'rtl' | 'ltr'> = { ar: 'rtl', en: 'ltr' }

const en = {
  appName: 'Waraqa',
  madeBy: 'A DevArCom app',

  openPdf: 'Open PDF',
  openAnotherPdf: 'Open another PDF',
  openDocuments: 'Open documents',
  closeDocument: 'Close {name}',

  zoomIn: 'Zoom in',
  zoomOut: 'Zoom out',
  resetZoom: 'Reset zoom to 100%',
  currentPage: 'Current page',
  ofPages: 'of {total}',
  pageLabel: 'Page {page} of {total}',
  goToPage: 'Go to page {page}',

  switchLanguage: 'Switch to Arabic',
  languageShort: 'ع',
  darkMode: 'Switch to dark mode',
  minimizeWindow: 'Minimize window',
  maximizeWindow: 'Maximize window',
  restoreWindow: 'Restore window',
  closeWindow: 'Close window',
  pagesInDark: 'Pages in dark mode',
  darkReading: 'Dark reading',
  darkReadingHint: 'Pages turn dark like the app, and colours keep their hue.',
  whitePaper: 'White paper',
  whitePaperHint: 'Pages keep their original colours.',
  lightMode: 'Switch to light mode',

  showSidebar: 'Show sidebar',
  hideSidebar: 'Hide sidebar',
  sidebar: 'Sidebar',
  sidebarViews: 'Sidebar views',
  pages: 'Pages',
  contents: 'Contents',
  noContents: 'This document has no table of contents.',
  expandSection: 'Expand {title}',
  collapseSection: 'Collapse {title}',

  readingTools: 'Reading tools',
  highlight: 'Highlight',
  addNote: 'Add note',
  search: 'Search in document',
  searchPlaceholder: 'Search in document',
  matchPosition: '{current} of {total}',
  noMatches: 'No matches',
  searching: 'Searching…',
  previousMatch: 'Previous match',
  nextMatch: 'Next match',
  closeSearch: 'Close search',

  emptyTitle: 'Open a PDF to start reading',
  emptyBody: 'Drop a file anywhere in this window, or choose one from your device.',
  openSamples: 'Open sample documents',
  dropToOpen: 'Drop to open',
  onlyPdf: 'Only PDF files can be opened.',

  opening: 'Opening {name}…',
  closeFile: 'Close file',
  lockedTitle: 'This PDF is password-protected',
  lockedBody: 'Enter its password to open it.',
  password: 'Password',
  showPassword: 'Show password',
  hidePassword: 'Hide password',
  wrongPassword: 'That password is incorrect. Check it and try again.',
  unlock: 'Open',
  checkingPassword: 'Checking…',
  failedInvalidTitle: 'This file can’t be read as a PDF',
  failedInvalidBody: 'It may be damaged, or it isn’t a PDF file.',
  failedUnknownTitle: 'This PDF couldn’t be opened',
  failedUnknownBody: 'Close it and try again. If it fails again, the file may be damaged.',
} as const

export type MessageKey = keyof typeof en
export type Messages = Record<MessageKey, string>

const ar: Messages = {
  appName: 'ورقة',
  madeBy: 'تطبيق من DevArCom',

  openPdf: 'فتح ملف PDF',
  openAnotherPdf: 'فتح ملف PDF آخر',
  openDocuments: 'المستندات المفتوحة',
  closeDocument: 'إغلاق {name}',

  zoomIn: 'تكبير',
  zoomOut: 'تصغير',
  resetZoom: 'إعادة التكبير إلى 100%',
  currentPage: 'الصفحة الحالية',
  ofPages: 'من {total}',
  pageLabel: 'الصفحة {page} من {total}',
  goToPage: 'الانتقال إلى الصفحة {page}',

  switchLanguage: 'التبديل إلى الإنجليزية',
  languageShort: 'EN',
  darkMode: 'التبديل إلى الوضع الليلي',
  minimizeWindow: 'تصغير النافذة',
  maximizeWindow: 'تكبير النافذة',
  restoreWindow: 'استعادة حجم النافذة',
  closeWindow: 'إغلاق النافذة',
  pagesInDark: 'الصفحات في الوضع الليلي',
  darkReading: 'وضع القراءة الداكن',
  darkReadingHint: 'تصبح الصفحة داكنة مثل التطبيق، وتحتفظ الألوان بدرجاتها.',
  whitePaper: 'الورقة البيضاء',
  whitePaperHint: 'تبقى الصفحة بألوانها الأصلية.',
  lightMode: 'التبديل إلى الوضع النهاري',

  showSidebar: 'إظهار الشريط الجانبي',
  hideSidebar: 'إخفاء الشريط الجانبي',
  sidebar: 'الشريط الجانبي',
  sidebarViews: 'عروض الشريط الجانبي',
  pages: 'الصفحات',
  contents: 'الفهرس',
  noContents: 'لا يحتوي هذا المستند على فهرس.',
  expandSection: 'توسيع {title}',
  collapseSection: 'طيّ {title}',

  readingTools: 'أدوات القراءة',
  highlight: 'تظليل',
  addNote: 'إضافة ملاحظة',
  search: 'البحث في المستند',
  searchPlaceholder: 'ابحث في المستند',
  matchPosition: '{current} من {total}',
  noMatches: 'لا نتائج',
  searching: 'جارٍ البحث…',
  previousMatch: 'النتيجة السابقة',
  nextMatch: 'النتيجة التالية',
  closeSearch: 'إغلاق البحث',

  emptyTitle: 'افتح ملف PDF لتبدأ القراءة',
  emptyBody: 'أفلت الملف في أي مكان من هذه النافذة، أو اختره من جهازك.',
  openSamples: 'فتح المستندات التجريبية',
  dropToOpen: 'أفلت الملف لفتحه',
  onlyPdf: 'يمكن فتح ملفات PDF فقط.',

  opening: 'جارٍ فتح {name}…',
  closeFile: 'إغلاق الملف',
  lockedTitle: 'هذا الملف محميّ بكلمة مرور',
  lockedBody: 'أدخل كلمة المرور لفتحه.',
  password: 'كلمة المرور',
  showPassword: 'إظهار كلمة المرور',
  hidePassword: 'إخفاء كلمة المرور',
  wrongPassword: 'كلمة المرور غير صحيحة. تحقّق منها وحاول مرة أخرى.',
  unlock: 'فتح',
  checkingPassword: 'جارٍ التحقق…',
  failedInvalidTitle: 'تعذّرت قراءة هذا الملف كملف PDF',
  failedInvalidBody: 'قد يكون تالفاً، أو ليس ملف PDF.',
  failedUnknownTitle: 'تعذّر فتح هذا الملف',
  failedUnknownBody: 'أغلقه وحاول مرة أخرى. إن تكرر الخطأ فقد يكون الملف تالفاً.',
}

export const messages: Record<Locale, Messages> = { ar, en }

export function interpolate(template: string, vars?: Record<string, string | number>): string {
  if (!vars) return template
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    key in vars ? String(vars[key]) : match,
  )
}
