import type { Language } from '../types/lab';

export const COPY: Record<
  Language,
  {
    brand: string;
    navDissector: string;
    navDexAnatomy: string;
    navSmaliSim: string;
    navChallenges: string;
    uploadBtn: string;
    sampleLabel: string;
    langToggle: string;
    subtitle: string;
    filesTitle: string;
    tabStructure: string;
    tabHex: string;
    tabStrings: string;
    tabManifest: string;
    conceptDeckTitle: string;
    fileSize: string;
    format: string;
    entropy: string;
    sha256: string;
    offsetCol: string;
    fieldCol: string;
    valueCol: string;
    hexCol: string;
    searchStringsPlaceholder: string;
    filterAll: string;
    filterSecrets: string;
    filterUrls: string;
    filterJni: string;
    filterPerms: string;
    noStringsFound: string;
    manifestSummary: string;
    permissionsAudit: string;
    componentsTitle: string;
    exportedLabel: string;
    internalLabel: string;
    debuggableWarn: string;
    debuggableSafe: string;
    dexTitle: string;
    dexSubtitle: string;
    dexPointersLabel: string;
    dexSampleEntries: string;
    smaliTitle: string;
    smaliSubtitle: string;
    stepForward: string;
    stepBack: string;
    play: string;
    pause: string;
    reset: string;
    registersTitle: string;
    executionLogTitle: string;
    challengesTitle: string;
    challengesSubtitle: string;
    submitAnswer: string;
    showHint: string;
    hideHint: string;
    answerPlaceholder: string;
    correctLabel: string;
    incorrectLabel: string;
    loadSampleBtn: string;
    progressLabel: string;
  }
> = {
  en: {
    brand: 'Android Reverse Engineering Lab',
    navDissector: 'Dissector',
    navDexAnatomy: 'DEX Anatomy',
    navSmaliSim: 'Smali Simulator',
    navChallenges: 'Challenges',
    uploadBtn: 'Upload Binary',
    sampleLabel: 'Active Sample',
    langToggle: 'العربية',
    subtitle:
      'Educational sandbox for inspecting APK containers, Dalvik DEX headers, ARM64 ELF binaries, and Smali control flow locally in the browser.',
    filesTitle: 'Container Entries',
    tabStructure: 'Structure & Headers',
    tabHex: 'Hex & ASCII',
    tabStrings: 'Strings',
    tabManifest: 'Manifest Audit',
    conceptDeckTitle: 'Inspection Metrics & Guide',
    fileSize: 'Size',
    format: 'Detected Format',
    entropy: 'Shannon Entropy',
    sha256: 'SHA-256',
    offsetCol: 'Offset',
    fieldCol: 'Header Field',
    valueCol: 'Decoded Value',
    hexCol: 'Raw Bytes',
    searchStringsPlaceholder: 'Filter extracted ASCII strings...',
    filterAll: 'All',
    filterSecrets: 'Secrets',
    filterUrls: 'URLs',
    filterJni: 'JNI',
    filterPerms: 'Permissions',
    noStringsFound: 'No strings match the active filter.',
    manifestSummary: 'Package Identity & Flags',
    permissionsAudit: 'Declared Permissions',
    componentsTitle: 'Application Components',
    exportedLabel: 'EXPORTED',
    internalLabel: 'INTERNAL',
    debuggableWarn: 'ELEVATED · android:debuggable="true"',
    debuggableSafe: 'NOMINAL · Release Build (debuggable=false)',
    dexTitle: 'Dalvik Executable (.dex) Binary Layout',
    dexSubtitle:
      'Click any segment in the DEX file map to trace cross-table index pointers and inspect real structures.',
    dexPointersLabel: 'References / Pointers',
    dexSampleEntries: 'Example Decoded Entries',
    smaliTitle: 'Dalvik Smali Execution & Patching Simulator',
    smaliSubtitle:
      'Step through Dalvik register operations or toggle a binary instruction patch to observe control-flow changes.',
    stepForward: 'Step Forward',
    stepBack: 'Step Back',
    play: 'Play',
    pause: 'Pause',
    reset: 'Reset',
    registersTitle: 'Virtual Registers',
    executionLogTitle: 'Execution Trace',
    challengesTitle: 'Guided Reverse Engineering Exercises',
    challengesSubtitle:
      'Apply binary inspection inside the Dissector to extract answers from the built-in samples.',
    submitAnswer: 'Verify Answer',
    showHint: 'Show Hint',
    hideHint: 'Hide Hint',
    answerPlaceholder: 'Enter extracted value...',
    correctLabel: 'VERIFIED · Correct Finding',
    incorrectLabel: 'INCORRECT · Re-check the sample artifact',
    loadSampleBtn: 'Open Sample in Dissector',
    progressLabel: 'Completed',
  },
  ar: {
    brand: 'مختبر الهندسة العكسية لأندرويد',
    navDissector: 'تشريح الملفات',
    navDexAnatomy: 'بنية DEX',
    navSmaliSim: 'محاكي Smali',
    navChallenges: 'التحديات',
    uploadBtn: 'رفع ملف ثنائي',
    sampleLabel: 'العينة النشطة',
    langToggle: 'English',
    subtitle:
      'بيئة تعليمية لمحاكاة الهندسة العكسية وتشريح حزم APK وترويسات Dalvik DEX ومكتبات ELF الأصلية ومسار تنفيذ Smali محلياً داخل المتصفح.',
    filesTitle: 'محتويات الحزمة',
    tabStructure: 'البنية والترويسات',
    tabHex: 'عرض Hex و ASCII',
    tabStrings: 'النصوص المستخرجة',
    tabManifest: 'فحص Manifest',
    conceptDeckTitle: 'قياسات الفحص والدليل التعليمي',
    fileSize: 'الحجم',
    format: 'التنسيق المكتشف',
    entropy: 'إنتروبيا شانون',
    sha256: 'بصمة SHA-256',
    offsetCol: 'الإزاحة',
    fieldCol: 'حقل الترويسة',
    valueCol: 'القيمة المفككة',
    hexCol: 'البايتات الخام',
    searchStringsPlaceholder: 'تصفية النصوص المستخرجة...',
    filterAll: 'الكل',
    filterSecrets: 'أسرار',
    filterUrls: 'روابط',
    filterJni: 'JNI',
    filterPerms: 'أذونات',
    noStringsFound: 'لا توجد نصوص مطابقة لمرشح البحث الحالي.',
    manifestSummary: 'هوية الحزمة وإعدادات الأمان',
    permissionsAudit: 'الأذونات المصرح بها',
    componentsTitle: 'مكونات التطبيق',
    exportedLabel: 'مكشوف (EXPORTED)',
    internalLabel: 'داخلي (INTERNAL)',
    debuggableWarn: 'تنبيه · android:debuggable="true"',
    debuggableSafe: 'آمن · نسخة إصدار (debuggable=false)',
    dexTitle: 'الهيكل الثنائي لملف Dalvik التنفيذي (.dex)',
    dexSubtitle:
      'اختر أي قسم في خريطة ملف DEX لتتبع المؤشرات المترابطة وفحص البنية الداخلية.',
    dexPointersLabel: 'المؤشرات والارتباطات',
    dexSampleEntries: 'أمثلة على البيانات المفهرسة',
    smaliTitle: 'محاكي تنفيذ شيفرة Smali والتعديل الثنائي',
    smaliSubtitle:
      'تتبع تغير السجلات خطوة بخطوة أو فعّل تعديل التعليمة البرمجية لمراقبة تغير مسار التنفيذ.',
    stepForward: 'خطوة للأمام',
    stepBack: 'خطوة للخلف',
    play: 'تشغيل',
    pause: 'إيقاف مؤقت',
    reset: 'إعادة ضبط',
    registersTitle: 'السجلات الافتراضية',
    executionLogTitle: 'سجل التنفيذ',
    challengesTitle: 'تمارين الهندسة العكسية التطبيقية',
    challengesSubtitle:
      'استخدم أداة تشريح الملفات لاستخراج الإجابات من العينات التعليمية المدمجة.',
    submitAnswer: 'تحقق من الإجابة',
    showHint: 'إظهار تلميح',
    hideHint: 'إخفاء التلميح',
    answerPlaceholder: 'أدخل القيمة المستخرجة...',
    correctLabel: 'صحيح · تم التحقق بنجاح',
    incorrectLabel: 'غير صحيح · أعد فحص العينة في أداة التشريح',
    loadSampleBtn: 'فتح العينة في المشرح',
    progressLabel: 'المكتملة',
  },
};
