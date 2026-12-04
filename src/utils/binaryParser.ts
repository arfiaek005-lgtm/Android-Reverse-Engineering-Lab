import JSZip from 'jszip';
import type {
  ArtifactEntry,
  BinaryFormat,
  ExtractedString,
  HeaderField,
  LoadedPackage,
  ManifestAudit,
  PermissionFinding,
} from '../types/lab';

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function toHex(bytes: Uint8Array, offset = 0, length = bytes.length): string {
  const end = Math.min(bytes.length, offset + length);
  const parts: string[] = [];
  for (let i = offset; i < end; i++) {
    parts.push(bytes[i].toString(16).padStart(2, '0'));
  }
  return parts.join(' ');
}

export function detectFormat(bytes: Uint8Array, path: string): BinaryFormat {
  if (bytes.length >= 4) {
    if (bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04) {
      return path.toLowerCase().endsWith('.apk') ? 'APK' : 'ZIP';
    }
    if (bytes[0] === 0x64 && bytes[1] === 0x65 && bytes[2] === 0x78 && bytes[3] === 0x0a) {
      return 'DEX';
    }
    if (bytes[0] === 0x7f && bytes[1] === 0x45 && bytes[2] === 0x4c && bytes[3] === 0x46) {
      return 'ELF';
    }
    if (bytes[0] === 0x03 && bytes[1] === 0x00 && bytes[2] === 0x08 && bytes[3] === 0x00) {
      return 'AXML';
    }
    if (bytes[0] === 0x02 && bytes[1] === 0x00 && bytes[2] === 0x0c && bytes[3] === 0x00) {
      return 'ARSC';
    }
  }
  if (path.toLowerCase().endsWith('androidmanifest.xml')) {
    return 'AXML';
  }
  return 'RAW';
}

export function calculateEntropy(bytes: Uint8Array): number {
  if (bytes.length === 0) return 0;
  const counts = new Uint32Array(256);
  const sampleLimit = Math.min(bytes.length, 262144);
  for (let i = 0; i < sampleLimit; i++) {
    counts[bytes[i]]++;
  }
  let entropy = 0;
  for (let i = 0; i < 256; i++) {
    if (counts[i] === 0) continue;
    const p = counts[i] / sampleLimit;
    entropy -= p * Math.log2(p);
  }
  return Number(entropy.toFixed(2));
}

export async function computeSha256(bytes: Uint8Array): Promise<string> {
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle) {
      const copy = new Uint8Array(bytes.byteLength);
      copy.set(bytes);
      const digest = await crypto.subtle.digest('SHA-256', copy.buffer);
      return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
  } catch {
    // Fallback if subtle crypto is unavailable in non-secure context
  }
  let h = 0x811c9dc5;
  for (let i = 0; i < bytes.length; i++) {
    h ^= bytes[i];
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

function classifyString(val: string): ExtractedString['category'] {
  if (/^https?:\/\//i.test(val) || /\.(onion|xyz|top|io|com)\//i.test(val)) return 'url';
  if (val.startsWith('Java_') || val.includes('JNI_OnLoad')) return 'jni';
  if (val.includes('android.permission.')) return 'permission';
  if (
    /(api[_-]?key|secret|token|xor|pin|passwd|aes[_-]?key|bearer)/i.test(val) ||
    /^[A-Za-z0-9+/]{20,}={0,2}$/.test(val)
  ) {
    return 'secret';
  }
  return 'ascii';
}

export function extractStrings(bytes: Uint8Array, minLen = 4, limit = 180): ExtractedString[] {
  const results: ExtractedString[] = [];
  const scanLimit = Math.min(bytes.length, 524288);
  let current = '';
  let startOffset = 0;

  for (let i = 0; i < scanLimit; i++) {
    const b = bytes[i];
    if (b >= 0x20 && b <= 0x7e) {
      if (current.length === 0) startOffset = i;
      current += String.fromCharCode(b);
    } else {
      if (current.length >= minLen) {
        results.push({
          offset: startOffset,
          value: current,
          category: classifyString(current),
        });
        if (results.length >= limit) return results;
      }
      current = '';
    }
  }

  if (current.length >= minLen && results.length < limit) {
    results.push({
      offset: startOffset,
      value: current,
      category: classifyString(current),
    });
  }

  return results;
}

export function parseAxmlStrings(bytes: Uint8Array): string[] {
  // Check if plain UTF-8 XML text first (e.g. educational readable manifest)
  if (bytes.length > 5 && bytes[0] === 0x3c && bytes[1] === 0x3f) {
    const text = new TextDecoder().decode(bytes);
    return text.split(/\r?\n/).filter((line) => line.trim().length > 0);
  }

  // Binary AXML string pool extraction (UTF-16LE + ASCII fallback)
  const found = new Set<string>();
  const scanLimit = Math.min(bytes.length, 262144);
  let utf16 = '';
  for (let i = 0; i + 1 < scanLimit; i += 2) {
    const code = bytes[i] | (bytes[i + 1] << 8);
    if (code >= 0x20 && code <= 0x7e) {
      utf16 += String.fromCharCode(code);
    } else {
      if (utf16.length >= 4) found.add(utf16);
      utf16 = '';
    }
  }
  if (utf16.length >= 4) found.add(utf16);

  for (const s of extractStrings(bytes, 4, 120)) {
    found.add(s.value);
  }
  return Array.from(found);
}

export function parseDexHeader(bytes: Uint8Array): HeaderField[] {
  if (bytes.length < 112) {
    return [
      {
        id: 'raw',
        name: 'Truncated DEX Buffer',
        offset: 0,
        length: bytes.length,
        value: `${bytes.length} bytes (expected >= 112 byte DEX header)`,
        hex: toHex(bytes, 0, Math.min(16, bytes.length)),
        descriptionEn: 'Standard Dalvik Executable headers require at least 112 bytes.',
        descriptionAr: 'يتطلب رأس ملف Dalvik التنفيذي (DEX) 112 بايت على الأقل.',
      },
    ];
  }

  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const magicStr = new TextDecoder()
    .decode(bytes.slice(0, 8))
    .replace(/\n/g, '\\n')
    .replace(/\0/g, '\\0');
  const endianTag = dv.getUint32(40, true);
  const littleEndian = endianTag === 0x12345678;

  const u32 = (off: number) => dv.getUint32(off, littleEndian);

  return [
    {
      id: 'magic',
      name: 'magic',
      offset: 0,
      length: 8,
      value: `"${magicStr}"`,
      hex: toHex(bytes, 0, 8),
      descriptionEn: 'Identifies the file as a Dalvik Executable (DEX) and specifies the format version (e.g., 035).',
      descriptionAr: 'يميز الملف كملف Dalvik التنفيذي (DEX) ويحدد إصدار التنسيق مثل 035.',
    },
    {
      id: 'checksum',
      name: 'checksum (Adler32)',
      offset: 8,
      length: 4,
      value: `0x${u32(8).toString(16).padStart(8, '0')}`,
      hex: toHex(bytes, 8, 4),
      descriptionEn: 'Adler32 checksum of the entire file excluding magic and checksum; verified by Android Runtime.',
      descriptionAr: 'قيمة تحقق Adler32 لكامل الملف باستثناء البصمة السحرية وقيمة التحقق نفسها.',
    },
    {
      id: 'signature',
      name: 'signature (SHA-1)',
      offset: 12,
      length: 20,
      value: `${toHex(bytes, 12, 8).replace(/ /g, '')}...`,
      hex: toHex(bytes, 12, 20),
      descriptionEn: '20-byte SHA-1 hash of everything after offset 32; used for DEX integrity verification.',
      descriptionAr: 'بصمة SHA-1 بطول 20 بايت لبقية الملف بعد الإزاحة 32 لضمان سلامة الملف.',
    },
    {
      id: 'file_size',
      name: 'file_size',
      offset: 32,
      length: 4,
      value: `${u32(32)} bytes`,
      hex: toHex(bytes, 32, 4),
      descriptionEn: 'Total expected size of the DEX file in bytes.',
      descriptionAr: 'الحجم الإجمالي المتوقع لملف DEX بوحدة البايت.',
    },
    {
      id: 'header_size',
      name: 'header_size',
      offset: 36,
      length: 4,
      value: `${u32(36)} bytes (0x${u32(36).toString(16)})`,
      hex: toHex(bytes, 36, 4),
      descriptionEn: 'Size of the header section in bytes (standard is 0x70 = 112 bytes).',
      descriptionAr: 'حجم قسم الرأس بالبايت (القيمة القياسية هي 0x70 أي 112 بايت).',
    },
    {
      id: 'endian_tag',
      name: 'endian_tag',
      offset: 40,
      length: 4,
      value: `0x${endianTag.toString(16).padStart(8, '0')} (${littleEndian ? 'Little Endian' : 'Big Endian'})`,
      hex: toHex(bytes, 40, 4),
      descriptionEn: 'Byte-order constant (0x12345678 for little-endian ARM/x86 Android devices).',
      descriptionAr: 'ثابت ترتيب البايتات (0x12345678 للأجهزة بنظام Little-Endian).',
    },
    {
      id: 'string_ids',
      name: 'string_ids_size / off',
      offset: 56,
      length: 8,
      value: `${u32(56)} strings @ 0x${u32(60).toString(16)}`,
      hex: toHex(bytes, 56, 8),
      descriptionEn: 'Count and offset of the String ID table indexing all class, method, and literal strings.',
      descriptionAr: 'عدد وموقع جدول معرفات النصوص الذي يفهرس أسماء الأصناف والدوال والنصوص.',
    },
    {
      id: 'type_ids',
      name: 'type_ids_size / off',
      offset: 64,
      length: 8,
      value: `${u32(64)} types @ 0x${u32(68).toString(16)}`,
      hex: toHex(bytes, 64, 8),
      descriptionEn: 'Count and offset of Type descriptors (primitives, classes, arrays).',
      descriptionAr: 'عدد وموقع واصفات الأنواع (الأنواع الأولية، الأصناف، والمصفوفات).',
    },
    {
      id: 'method_ids',
      name: 'method_ids_size / off',
      offset: 88,
      length: 8,
      value: `${u32(88)} methods @ 0x${u32(92).toString(16)}`,
      hex: toHex(bytes, 88, 8),
      descriptionEn: 'Count and offset of Method references; reverse engineers search here for sensitive API calls.',
      descriptionAr: 'عدد وموقع مراجع الدوال؛ يبحث المحللون هنا عن استدعاءات النظام الحساسة.',
    },
    {
      id: 'class_defs',
      name: 'class_defs_size / off',
      offset: 96,
      length: 8,
      value: `${u32(96)} classes @ 0x${u32(100).toString(16)}`,
      hex: toHex(bytes, 96, 8),
      descriptionEn: 'Count and offset of Class definitions pointing to bytecode and static fields.',
      descriptionAr: 'عدد وموقع تعريفات الأصناف التي تشير إلى شيفرة Dalvik والبيانات الساكنة.',
    },
    {
      id: 'data',
      name: 'data_size / off',
      offset: 104,
      length: 8,
      value: `${u32(104)} bytes @ 0x${u32(108).toString(16)}`,
      hex: toHex(bytes, 104, 8),
      descriptionEn: 'Data section holding string payloads, class data, and Dalvik bytecode instructions.',
      descriptionAr: 'قسم البيانات الذي يحتوي على النصوص الفعلية وتعليمات Dalvik البرمجية.',
    },
  ];
}

export function parseElfHeader(bytes: Uint8Array): HeaderField[] {
  if (bytes.length < 52) {
    return [];
  }
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const eiClass = bytes[4] === 2 ? 'ELF64 (64-bit)' : bytes[4] === 1 ? 'ELF32 (32-bit)' : 'Unknown';
  const littleEndian = bytes[5] === 1;
  const eTypeVal = dv.getUint16(16, littleEndian);
  const eMachineVal = dv.getUint16(18, littleEndian);

  const typeMap: Record<number, string> = {
    1: 'ET_REL (Relocatable)',
    2: 'ET_EXEC (Executable)',
    3: 'ET_DYN (Shared Object .so)',
  };
  const machineMap: Record<number, string> = {
    0x28: 'ARM (32-bit)',
    0xb7: 'AArch64 (ARM64-v8a)',
    0x03: 'x86',
    0x3e: 'x86_64',
  };

  const is64 = bytes[4] === 2;
  const entryOff = 24;
  const entryLen = is64 ? 8 : 4;
  const entryVal = is64
    ? `0x${dv.getBigUint64(24, littleEndian).toString(16)}`
    : `0x${dv.getUint32(24, littleEndian).toString(16)}`;

  return [
    {
      id: 'e_ident_magic',
      name: 'e_ident[EI_MAG]',
      offset: 0,
      length: 4,
      value: '\\x7fELF',
      hex: toHex(bytes, 0, 4),
      descriptionEn: 'ELF magic header identifying an Executable and Linkable Format native library.',
      descriptionAr: 'التوقيع السحري لملف ELF الذي يحدد المكتبات البرمجية الأصلية (.so).',
    },
    {
      id: 'e_ident_class',
      name: 'EI_CLASS / EI_DATA',
      offset: 4,
      length: 2,
      value: `${eiClass}, ${littleEndian ? 'Little Endian' : 'Big Endian'}`,
      hex: toHex(bytes, 4, 2),
      descriptionEn: 'Architecture word size (32-bit vs 64-bit) and byte ordering.',
      descriptionAr: 'عرض الكلمة المعمارية (32 أو 64 بت) وترتيب البايتات في الذاكرة.',
    },
    {
      id: 'e_type',
      name: 'e_type',
      offset: 16,
      length: 2,
      value: typeMap[eTypeVal] || `0x${eTypeVal.toString(16)}`,
      hex: toHex(bytes, 16, 2),
      descriptionEn: 'Object file type. Android JNI native libraries (.so) are compiled as ET_DYN shared objects.',
      descriptionAr: 'نوع الملف؛ مكتبات JNI في أندرويد تُبنى كمكتبات ديناميكية مشتركة (ET_DYN).',
    },
    {
      id: 'e_machine',
      name: 'e_machine',
      offset: 18,
      length: 2,
      value: machineMap[eMachineVal] || `0x${eMachineVal.toString(16)}`,
      hex: toHex(bytes, 18, 2),
      descriptionEn: 'Target CPU instruction set architecture (e.g., AArch64 for modern Android devices).',
      descriptionAr: 'معمارية المعالج المستهدف لتشغيل التعليمات الثنائية (مثل AArch64).',
    },
    {
      id: 'e_entry',
      name: 'e_entry',
      offset: entryOff,
      length: entryLen,
      value: entryVal,
      hex: toHex(bytes, entryOff, entryLen),
      descriptionEn: 'Virtual address of the entry point (usually 0x0 for shared libraries loaded via System.loadLibrary).',
      descriptionAr: 'العنوان الافتراضي لنقطة الدخول عند تحميل المكتبة عبر System.loadLibrary.',
    },
  ];
}

export function parseZipHeader(bytes: Uint8Array): HeaderField[] {
  if (bytes.length < 30) return [];
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const versionNeeded = dv.getUint16(4, true);
  const flags = dv.getUint16(6, true);
  const compression = dv.getUint16(8, true);
  const nameLen = dv.getUint16(26, true);
  const firstEntryName =
    bytes.length >= 30 + nameLen
      ? new TextDecoder().decode(bytes.slice(30, 30 + nameLen))
      : '';

  return [
    {
      id: 'zip_sig',
      name: 'Local File Header Signature',
      offset: 0,
      length: 4,
      value: 'PK\\x03\\x04 (0x04034b50)',
      hex: toHex(bytes, 0, 4),
      descriptionEn: 'ZIP archive magic signature. Android APK packages are standard ZIP containers.',
      descriptionAr: 'التوقيع القياسي لأرشيف ZIP؛ حزم APK في أندرويد هي ملفات ZIP قياسية.',
    },
    {
      id: 'zip_ver',
      name: 'Version / GP Flags',
      offset: 4,
      length: 4,
      value: `v${(versionNeeded / 10).toFixed(1)} · flags 0x${flags.toString(16)}`,
      hex: toHex(bytes, 4, 4),
      descriptionEn: 'Minimum PKZIP specification version and bit flags.',
      descriptionAr: 'الحد الأدنى لإصدار فك الضغط وأعلام الأرشفة العامة.',
    },
    {
      id: 'zip_comp',
      name: 'Compression Method',
      offset: 8,
      length: 2,
      value: compression === 8 ? 'DEFLATE (8)' : compression === 0 ? 'STORED (0)' : `Method ${compression}`,
      hex: toHex(bytes, 8, 2),
      descriptionEn: 'DEFLATE (8) compresses entries; STORED (0) leaves resources uncompressed for mmap.',
      descriptionAr: 'طريقة الضغط: DEFLATE لضغط البيانات أو STORED لتخزينها مباشرة.',
    },
    {
      id: 'zip_first',
      name: 'First Entry Filename',
      offset: 30,
      length: Math.min(nameLen, Math.max(0, bytes.length - 30)),
      value: firstEntryName || '(empty)',
      hex: toHex(bytes, 30, Math.min(nameLen, 16)),
      descriptionEn: 'Filename of the very first file stored in this archive container.',
      descriptionAr: 'اسم أول ملف مخزن داخل حاوية الأرشيف.',
    },
  ];
}

export function buildHeaderFields(bytes: Uint8Array, format: BinaryFormat): HeaderField[] {
  if (format === 'DEX') return parseDexHeader(bytes);
  if (format === 'ELF') return parseElfHeader(bytes);
  if (format === 'APK' || format === 'ZIP') return parseZipHeader(bytes);
  if (format === 'AXML') {
    return [
      {
        id: 'axml_magic',
        name: 'Resource Chunk Header',
        offset: 0,
        length: Math.min(8, bytes.length),
        value: bytes[0] === 0x3c ? 'Readable XML Manifest' : 'AXML Binary Chunk (0x00080003)',
        hex: toHex(bytes, 0, Math.min(8, bytes.length)),
        descriptionEn: 'AndroidManifest.xml declares package identity, permissions, and exported entrypoints.',
        descriptionAr: 'ملف AndroidManifest.xml يحدد هوية التطبيق والأذونات والمكونات المكشوفة.',
      },
    ];
  }
  return [
    {
      id: 'raw_head',
      name: 'Leading Bytes',
      offset: 0,
      length: Math.min(16, bytes.length),
      value: `${bytes.length} bytes`,
      hex: toHex(bytes, 0, Math.min(16, bytes.length)),
      descriptionEn: 'Raw binary payload inspected without a specialized container header.',
      descriptionAr: 'محتوى ثنائي خام يتم فحصه مباشرة بدون ترويسة حاوية مخصصة.',
    },
  ];
}

const RISKY_PERMISSIONS: Record<
  string,
  { risk: PermissionFinding['risk']; reasonEn: string; reasonAr: string }
> = {
  'android.permission.READ_SMS': {
    risk: 'high',
    reasonEn: 'Can intercept incoming SMS verification codes (OTP) and private messages.',
    reasonAr: 'يسمح بقراءة الرسائل النصية واعتراض رموز التحقق (OTP).',
  },
  'android.permission.RECEIVE_BOOT_COMPLETED': {
    risk: 'medium',
    reasonEn: 'Allows background services to auto-start persistently on device reboot.',
    reasonAr: 'يسمح بتشغيل خدمات خلفية تلقائياً عند إعادة تشغيل الجهاز.',
  },
  'android.permission.ACCESS_FINE_LOCATION': {
    risk: 'high',
    reasonEn: 'Grants precise GPS coordinates; frequently audited for silent tracking.',
    reasonAr: 'يمنح إحداثيات الموقع الدقيقة؛ يُفحص عادةً لمنع التتبع الصامت.',
  },
  'android.permission.INTERNET': {
    risk: 'low',
    reasonEn: 'Enables outbound network sockets and HTTP/TLS communication.',
    reasonAr: 'يتيح الاتصال بالشبكة وإرسال البيانات عبر الإنترنت.',
  },
  'android.permission.WRITE_EXTERNAL_STORAGE': {
    risk: 'medium',
    reasonEn: 'Allows reading or writing shared storage accessible by other apps.',
    reasonAr: 'يتيح الكتابة على التخزين الخارجي المشترك بين التطبيقات.',
  },
  'android.permission.USE_BIOMETRIC': {
    risk: 'low',
    reasonEn: 'Requests hardware biometric authentication prompts.',
    reasonAr: 'يطلب التحقق عبر المستشعرات الحيوية للجهاز.',
  },
};

export function auditManifestBytes(bytes: Uint8Array): ManifestAudit {
  const isPlainXml = bytes.length > 2 && bytes[0] === 0x3c;
  const rawText = isPlainXml
    ? new TextDecoder().decode(bytes)
    : parseAxmlStrings(bytes).join('\n');

  const pkgMatch = rawText.match(/package="([^"]+)"/) || rawText.match(/(com\.[a-zA-Z0-9_.]+)/);
  const verNameMatch = rawText.match(/versionName="([^"]+)"/);
  const verCodeMatch = rawText.match(/versionCode="([^"]+)"/);
  const minSdkMatch = rawText.match(/minSdkVersion="([^"]+)"/);
  const targetSdkMatch = rawText.match(/targetSdkVersion="([^"]+)"/);
  const debuggable = /debuggable="true"/i.test(rawText);
  const allowBackup = /allowBackup="true"/i.test(rawText);

  const permMatches = Array.from(
    new Set(rawText.match(/android\.permission\.[A-Z0-9_]+/g) || [])
  );

  const permissions: PermissionFinding[] = permMatches.map((name) => {
    const known = RISKY_PERMISSIONS[name];
    return {
      name,
      risk: known ? known.risk : 'low',
      reasonEn: known
        ? known.reasonEn
        : 'Standard Android permission declared by package manifest.',
      reasonAr: known
        ? known.reasonAr
        : 'إذن قياسي مصرح به في بيان التطبيق.',
    };
  });

  const components: ManifestAudit['components'] = [];
  const compRegex = /<(activity|service|receiver|provider)[^>]*android:name="([^"]+)"([^>]*)>/g;
  let match: RegExpExecArray | null;
  while ((match = compRegex.exec(rawText)) !== null) {
    components.push({
      type: match[1] as ManifestAudit['components'][number]['type'],
      name: match[2],
      exported: /android:exported="true"/.test(match[3]),
    });
  }

  return {
    packageName: pkgMatch ? pkgMatch[1] : 'unknown.package',
    versionName: verNameMatch ? verNameMatch[1] : '1.0',
    versionCode: verCodeMatch ? verCodeMatch[1] : '1',
    minSdk: minSdkMatch ? minSdkMatch[1] : '24',
    targetSdk: targetSdkMatch ? targetSdkMatch[1] : '34',
    debuggable,
    allowBackup,
    permissions,
    components,
    rawPreview: rawText.slice(0, 4000),
  };
}

export async function dissectBuffer(
  fileName: string,
  buffer: ArrayBuffer,
  meta?: {
    id?: string;
    isUserUploaded?: boolean;
    descriptionEn?: string;
    descriptionAr?: string;
  }
): Promise<LoadedPackage> {
  const rootBytes = new Uint8Array(buffer);
  const rootFormat = detectFormat(rootBytes, fileName);

  const artifacts: ArtifactEntry[] = [];

  if (rootFormat === 'APK' || rootFormat === 'ZIP') {
    const zip = await JSZip.loadAsync(buffer);
    const entries = Object.values(zip.files).filter((f) => !f.dir);

    for (const entry of entries.slice(0, 60)) {
      const entryBytes = await entry.async('uint8array');
      const format = detectFormat(entryBytes, entry.name);
      const sha256 = await computeSha256(entryBytes);
      const entropy = calculateEntropy(entryBytes);
      const strings = extractStrings(entryBytes);
      const headerFields = buildHeaderFields(entryBytes, format);
      const manifestAudit =
        entry.name.toLowerCase().endsWith('androidmanifest.xml')
          ? auditManifestBytes(entryBytes)
          : undefined;

      artifacts.push({
        path: entry.name,
        size: entryBytes.length,
        compressedSize: entryBytes.length,
        compressionMethod: format === 'ARSC' ? 'STORED' : 'DEFLATE',
        format,
        bytes: entryBytes,
        entropy,
        sha256,
        headerFields,
        strings,
        manifestAudit,
      });
    }
  } else {
    const sha256 = await computeSha256(rootBytes);
    const entropy = calculateEntropy(rootBytes);
    const strings = extractStrings(rootBytes);
    const headerFields = buildHeaderFields(rootBytes, rootFormat);
    artifacts.push({
      path: fileName,
      size: rootBytes.length,
      compressedSize: rootBytes.length,
      compressionMethod: 'NONE',
      format: rootFormat,
      bytes: rootBytes,
      entropy,
      sha256,
      headerFields,
      strings,
    });
  }

  const containerFormat =
    rootFormat === 'APK' || rootFormat === 'DEX' || rootFormat === 'ELF' || rootFormat === 'ZIP'
      ? rootFormat
      : 'BIN';

  return {
    id: meta?.id || `upload-${Date.now()}`,
    fileName,
    totalSize: rootBytes.length,
    containerFormat,
    isUserUploaded: meta?.isUserUploaded ?? true,
    descriptionEn:
      meta?.descriptionEn ||
      'User-supplied binary dissected locally in browser memory.',
    descriptionAr:
      meta?.descriptionAr ||
      'ملف ثنائي مرفوع من المستخدم وتم تشريحه محلياً داخل المتصفح.',
    artifacts,
  };
}
