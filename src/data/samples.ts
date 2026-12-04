import JSZip from 'jszip';
import type { LabChallenge, LoadedPackage, SmaliScenario } from '../types/lab';
import { dissectBuffer } from '../utils/binaryParser';

function writeAscii(buf: Uint8Array, offset: number, text: string) {
  for (let i = 0; i < text.length && offset + i < buf.length; i++) {
    buf[offset + i] = text.charCodeAt(i);
  }
}

export function buildSampleDexBytes(strings: string[], methodCount: number, classCount: number): Uint8Array {
  const stringPayload = strings.join('\0') + '\0';
  const dataOff = 112 + strings.length * 4 + 32;
  const totalSize = dataOff + stringPayload.length + 64;
  const buf = new Uint8Array(totalSize);
  const dv = new DataView(buf.buffer);

  // DEX Magic: dex\n035\0
  buf.set([0x64, 0x65, 0x78, 0x0a, 0x30, 0x33, 0x35, 0x00], 0);
  // Checksum (educational deterministic Adler-like tag)
  dv.setUint32(8, 0x9b4f21a7, true);
  // 20-byte SHA-1 placeholder signature
  for (let i = 0; i < 20; i++) {
    buf[12 + i] = (0x41 + i * 7) & 0xff;
  }
  dv.setUint32(32, totalSize, true); // file_size
  dv.setUint32(36, 0x70, true); // header_size = 112
  dv.setUint32(40, 0x12345678, true); // endian_tag
  dv.setUint32(52, totalSize - 32, true); // map_off
  dv.setUint32(56, strings.length, true); // string_ids_size
  dv.setUint32(60, 112, true); // string_ids_off
  dv.setUint32(64, 4, true); // type_ids_size
  dv.setUint32(68, 112 + strings.length * 4, true); // type_ids_off
  dv.setUint32(88, methodCount, true); // method_ids_size
  dv.setUint32(92, 112 + strings.length * 4 + 16, true); // method_ids_off
  dv.setUint32(96, classCount, true); // class_defs_size
  dv.setUint32(100, 112 + strings.length * 4 + 24, true); // class_defs_off
  dv.setUint32(104, stringPayload.length + 64, true); // data_size
  dv.setUint32(108, dataOff, true); // data_off

  writeAscii(buf, dataOff, stringPayload);
  return buf;
}

export function buildSampleElf64Bytes(embeddedStrings: string[]): Uint8Array {
  const payload = embeddedStrings.join('\0') + '\0';
  const buf = new Uint8Array(128 + payload.length);
  const dv = new DataView(buf.buffer);

  // ELF64 Little-Endian AArch64 Shared Object
  buf.set([0x7f, 0x45, 0x4c, 0x46, 2, 1, 1, 0], 0);
  dv.setUint16(16, 3, true); // ET_DYN
  dv.setUint16(18, 0xb7, true); // EM_AARCH64
  dv.setUint32(20, 1, true); // EV_CURRENT
  dv.setBigUint64(24, 0x0000000000001040n, true); // e_entry
  dv.setBigUint64(32, 64n, true); // e_phoff
  dv.setUint16(52, 64, true); // e_ehsize
  dv.setUint16(54, 56, true); // e_phentsize
  dv.setUint16(56, 1, true); // e_phnum

  writeAscii(buf, 128, payload);
  return buf;
}

export async function buildSamplePackages(): Promise<LoadedPackage[]> {
  // Sample 1: AuthVault.apk
  const zip1 = new JSZip();
  zip1.file(
    'AndroidManifest.xml',
    `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android"
    package="com.lab.authvault"
    android:versionCode="14"
    android:versionName="2.4.1">
    <uses-sdk android:minSdkVersion="24" android:targetSdkVersion="34" />
    <uses-permission android:name="android.permission.INTERNET" />
    <uses-permission android:name="android.permission.USE_BIOMETRIC" />
    <application android:allowBackup="true" android:debuggable="false">
        <activity android:name="com.lab.authvault.LoginActivity" android:exported="true" />
        <activity android:name="com.lab.authvault.AdminDebugActivity" android:exported="true" />
        <service android:name="com.lab.authvault.TokenSyncService" android:exported="false" />
    </application>
</manifest>`
  );
  zip1.file(
    'classes.dex',
    buildSampleDexBytes(
      [
        'Lcom/lab/authvault/LoginActivity;',
        'Lcom/lab/authvault/NativeGate;',
        'verifyPin(Ljava/lang/String;)Z',
        'https://auth.internal-lab.example/v2/verify',
        'API_KEY=AV_LAB_7741_DEMO',
        'System.loadLibrary("native-auth")',
      ],
      18,
      5
    )
  );
  zip1.file(
    'lib/arm64-v8a/libnative-auth.so',
    buildSampleElf64Bytes([
      'JNI_OnLoad',
      'Java_com_lab_authvault_NativeGate_verifyPin',
      'XOR_KEY=0x5A',
      'PIN_TARGET=4829',
      'libnative-auth.so',
    ])
  );
  zip1.file('META-INF/CERT.RSA', 'RSA-2048-EDUCATIONAL-DEBUG-CERT\nIssuer: CN=Android Lab');

  const buf1 = await zip1.generateAsync({ type: 'arraybuffer' });
  const pkg1 = await dissectBuffer('AuthVault.apk', buf1, {
    id: 'authvault',
    isUserUploaded: false,
    descriptionEn:
      'Educational authentication APK featuring an exported admin activity, Dalvik classes.dex, and an ARM64 JNI native library.',
    descriptionAr:
      'تطبيق مصادقة تعليمي يحتوي على نشاط إداري مكشوف وملف classes.dex ومكتبة أصلية ARM64 JNI.',
  });

  // Sample 2: TelemetryTracker.apk
  const zip2 = new JSZip();
  zip2.file(
    'AndroidManifest.xml',
    `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android"
    package="com.lab.telemetrytracker"
    android:versionCode="3"
    android:versionName="1.0.3">
    <uses-sdk android:minSdkVersion="21" android:targetSdkVersion="33" />
    <uses-permission android:name="android.permission.INTERNET" />
    <uses-permission android:name="android.permission.READ_SMS" />
    <uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" />
    <uses-permission android:name="android.permission.RECEIVE_BOOT_COMPLETED" />
    <application android:allowBackup="true" android:debuggable="true">
        <receiver android:name="com.lab.telemetrytracker.BootReceiver" android:exported="true" />
        <service android:name="com.lab.telemetrytracker.CollectorService" android:exported="false" />
    </application>
</manifest>`
  );
  zip2.file(
    'classes.dex',
    buildSampleDexBytes(
      [
        'Lcom/lab/telemetrytracker/CollectorService;',
        'Lcom/lab/telemetrytracker/SmsHarvester;',
        'https://collector.telemetry-sim.example/ingest',
        'android.provider.Telephony.SMS_RECEIVED',
        'AES_KEY=LAB-SIM-9921-KEY',
      ],
      24,
      7
    )
  );
  // Pseudo-random high entropy buffer to demonstrate Shannon entropy detection (~7.9 bits/byte)
  const encBlob = new Uint8Array(512);
  let seed = 0x13579bdf;
  for (let i = 0; i < encBlob.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    encBlob[i] = (seed >>> 24) & 0xff;
  }
  zip2.file('assets/config.enc', encBlob);

  const buf2 = await zip2.generateAsync({ type: 'arraybuffer' });
  const pkg2 = await dissectBuffer('TelemetryTracker.apk', buf2, {
    id: 'telemetry',
    isUserUploaded: false,
    descriptionEn:
      'Malware-analysis training sample demonstrating over-privileged SMS/Location permissions, debuggable flag, and high-entropy encrypted assets.',
    descriptionAr:
      'عينة تدريبية لتحليل البرمجيات الخبيثة توضح الأذونات الحساسة ووضع التصحيح والملفات المشفرة عالية الإنتروبيا.',
  });

  // Sample 3: SecurePay.dex
  const dexBytes = buildSampleDexBytes(
    [
      'Lcom/lab/securepay/IntegrityGuard;',
      'isDeviceRooted()Z',
      'checkSignature()Z',
      '/system/xbin/su',
      '/system/app/Superuser.apk',
      'SECURE_PAY_SIGN_V2',
    ],
    14,
    3
  );
  const dexCopy = new ArrayBuffer(dexBytes.byteLength);
  new Uint8Array(dexCopy).set(dexBytes);
  const pkg3 = await dissectBuffer('SecurePay.dex', dexCopy, {
    id: 'securepay',
    isUserUploaded: false,
    descriptionEn:
      'Standalone Dalvik Executable (.dex) focused on DEX header anatomy, string pool inspection, and root-detection indicators.',
    descriptionAr:
      'ملف Dalvik تنفيذي مستقل يركز على تشريح ترويسة DEX وفحص جدول النصوص ومؤشرات كشف الروت.',
  });

  return [pkg1, pkg2, pkg3];
}

export interface DexAnatomySegment {
  id: string;
  name: string;
  offsetLabel: string;
  sizeLabel: string;
  summaryEn: string;
  summaryAr: string;
  pointersTo: string[];
  sampleEntries: string[];
}

export const DEX_ANATOMY_SEGMENTS: DexAnatomySegment[] = [
  {
    id: 'header',
    name: 'header_item',
    offsetLabel: '0x0000',
    sizeLabel: '112 bytes',
    summaryEn:
      'Fixed 112-byte metadata block holding magic signature ("dex\\n035"), Adler32 checksum, SHA-1 hash, and offsets to every index table.',
    summaryAr:
      'كتلة بيانات ثابتة بحجم 112 بايت تضم التوقيع السحري وقيمة Adler32 وبصمة SHA-1 وإزاحات كافة الجداول.',
    pointersTo: ['string_ids', 'type_ids', 'proto_ids', 'field_ids', 'method_ids', 'class_defs'],
    sampleEntries: ['magic = "dex\\n035\\0"', 'endian_tag = 0x12345678', 'header_size = 0x70'],
  },
  {
    id: 'string_ids',
    name: 'string_ids',
    offsetLabel: '0x0070',
    sizeLabel: '4 B / entry',
    summaryEn:
      'Sorted array of 32-bit offsets pointing into the data section. Stores every class name, method name, and string constant.',
    summaryAr:
      'مصفوفة مرتبة من الإزاحات (32-بت) تشير إلى قسم البيانات وتخزن أسماء الأصناف والدوال والنصوص الثابتة.',
    pointersTo: ['data'],
    sampleEntries: ['str[0] -> "API_KEY=AV_LAB_7741_DEMO"', 'str[1] -> "Lcom/lab/authvault/LoginActivity;"', 'str[2] -> "verifyPin"'],
  },
  {
    id: 'type_ids',
    name: 'type_ids',
    offsetLabel: '0x0180',
    sizeLabel: '4 B / entry',
    summaryEn:
      'Maps each Java/Dalvik type descriptor index to an entry in string_ids (e.g., Z for boolean, Ljava/lang/String;).',
    summaryAr:
      'يربط كل نوع بيانات في Dalvik بفهرس داخل جدول النصوص مثل Z للقيم المنطقية أو أسماء الأصناف.',
    pointersTo: ['string_ids'],
    sampleEntries: ['type[0] -> string_ids[12] ("Z")', 'type[1] -> string_ids[1] ("Lcom/lab/authvault/LoginActivity;")'],
  },
  {
    id: 'proto_ids',
    name: 'proto_ids',
    offsetLabel: '0x0240',
    sizeLabel: '12 B / entry',
    summaryEn:
      'Method prototype descriptors containing return type index and parameter type list.',
    summaryAr:
      'واصفات تواقيع الدوال التي تحدد نوع القيمة المرجعة وقائمة أنواع المعاملات.',
    pointersTo: ['string_ids', 'type_ids'],
    sampleEntries: ['proto[0]: (Ljava/lang/String;)Z', 'proto[1]: ()V'],
  },
  {
    id: 'field_ids',
    name: 'field_ids',
    offsetLabel: '0x0320',
    sizeLabel: '8 B / entry',
    summaryEn:
      'Identifies class fields via defining class (type_ids), field type (type_ids), and field name (string_ids).',
    summaryAr:
      'يعرف متغيرات الأصناف عبر الصنف المالك ونوع المتغير واسمه في جدول النصوص.',
    pointersTo: ['type_ids', 'string_ids'],
    sampleEntries: ['field[0]: LoginActivity.isAuthenticated:Z', 'field[1]: NativeGate.PIN_LENGTH:I'],
  },
  {
    id: 'method_ids',
    name: 'method_ids',
    offsetLabel: '0x0410',
    sizeLabel: '8 B / entry',
    summaryEn:
      'Catalog of every invoked or declared method: class_idx (type_ids), proto_idx (proto_ids), and name_idx (string_ids).',
    summaryAr:
      'فهرس كل دالة مستدعاة أو معرفة: يربط بين الصنف وتوقيع الدالة واسمها.',
    pointersTo: ['type_ids', 'proto_ids', 'string_ids'],
    sampleEntries: ['method[0]: NativeGate->verifyPin(String)Z', 'method[1]: Cipher->doFinal([B)[B'],
  },
  {
    id: 'class_defs',
    name: 'class_defs',
    offsetLabel: '0x0580',
    sizeLabel: '32 B / entry',
    summaryEn:
      'Class metadata linking superclass, access flags, interfaces, and offset to encoded method bytecode inside data.',
    summaryAr:
      'بيانات الأصناف التي تربط الصنف الأب وصلاحيات الوصول وإزاحة الشيفرة البرمجية داخل قسم البيانات.',
    pointersTo: ['type_ids', 'data'],
    sampleEntries: ['class[0]: com.lab.authvault.LoginActivity (public)', 'class[1]: com.lab.authvault.NativeGate (final)'],
  },
  {
    id: 'data',
    name: 'data (Bytecode & Payloads)',
    offsetLabel: '0x0800',
    sizeLabel: 'Variable',
    summaryEn:
      'Contains MUTF-8 encoded string bytes, class_data_item tables, and raw Dalvik opcodes (code_item) executed by ART.',
    summaryAr:
      'يحتوي على النصوص الفعلية وجداول بيانات الأصناف وتعليمات Dalvik الثنائية التي ينفذها نظام التشغيل.',
    pointersTo: [],
    sampleEntries: ['code_item: const/16 v0, 0x12dd', 'code_item: if-eqz v0, :cond_fail', 'MUTF-8: "API_KEY=AV_LAB_7741_DEMO"'],
  },
];

export const SMALI_SCENARIOS: SmaliScenario[] = [
  {
    id: 'pin-check',
    titleEn: 'PIN Verification Branch Patch',
    titleAr: 'تصحيح شرط التحقق من رمز PIN',
    methodSignature: '.method public verifyPin(I)Z',
    goalEn:
      'Trace how Dalvik compares user input (p1 = 1234) against expected PIN (4829), then toggle the patch to observe control-flow inversion.',
    goalAr:
      'تتبع مقارنة رمز الإدخال (p1 = 1234) مع الرمز الصحيح (4829)، ثم فعّل التعديل لملاحظة انعكاس مسار التنفيذ.',
    patchLabelEn: 'Patch instruction 0006: if-ne -> if-eq (invert branch)',
    patchLabelAr: 'تعديل التعليمة 0006: تبديل if-ne إلى if-eq (عكس الشرط)',
    initialRegs: { p0: 'this', p1: '1234 (0x4d2)', v0: '0x0', v1: '0x0' },
    instructions: [
      {
        address: '0000',
        rawHex: '13 00 dd 12',
        opcode: 'const/16',
        operands: 'v0, 0x12dd',
        explainEn: 'Loads expected PIN constant 4829 (0x12dd) into register v0.',
        explainAr: 'تحميل الرمز المتوقع 4829 (0x12dd) إلى السجل v0.',
        execute: (regs) => ({
          regs: { ...regs, v0: '4829 (0x12dd)' },
          nextIndexOffset: 1,
          noteEn: 'v0 set to 4829 (0x12dd).',
          noteAr: 'تم ضبط قيمة v0 إلى 4829 (0x12dd).',
        }),
      },
      {
        address: '0004',
        rawHex: '33 10 04 00',
        opcode: 'if-ne',
        operands: 'p1, v0, :cond_reject',
        patchedOpcode: 'if-eq',
        patchedOperands: 'p1, v0, :cond_reject',
        explainEn: 'Compares p1 (1234) with v0 (4829). Jumps to :cond_reject when not equal.',
        explainAr: 'يقارن p1 (1234) مع v0 (4829) ويقفز إلى الرفض عند عدم التساوي.',
        execute: (regs, isPatched) => {
          const jump = isPatched ? false : true;
          return {
            regs,
            nextIndexOffset: jump ? 2 : 1,
            branchTaken: jump,
            noteEn: isPatched
              ? 'PATCHED (if-eq): 1234 != 4829 so branch NOT taken — falls through to grant access.'
              : '1234 != 4829 -> condition true, jumping to :cond_reject.',
            noteAr: isPatched
              ? 'مُعدّل (if-eq): القيمتان غير متساويتين فلم يتحقق القفز وانتقل التنفيذ لمنح الصلاحية.'
              : '1234 لا يساوي 4829 -> تحقق الشرط وانتقل إلى :cond_reject.',
          };
        },
      },
      {
        address: '0008',
        rawHex: '12 11',
        opcode: 'const/4',
        operands: 'v1, 0x1',
        explainEn: 'Sets return register v1 = 1 (true / access granted).',
        explainAr: 'تعيين سجل الإرجاع v1 = 1 (نجاح التحقق).',
        execute: (regs) => ({
          regs: { ...regs, v1: '1 (true)' },
          nextIndexOffset: 2,
          noteEn: 'v1 = 1 (true). Jumping past rejection block to return.',
          noteAr: 'v1 = 1 (صحيح). الانتقال إلى تعليمة الإرجاع.',
        }),
      },
      {
        address: '000a',
        rawHex: '12 01',
        opcode: ':cond_reject  const/4',
        operands: 'v1, 0x0',
        explainEn: 'Rejection target: sets return register v1 = 0 (false / denied).',
        explainAr: 'كتلة الرفض: تعيين سجل الإرجاع v1 = 0 (فشل التحقق).',
        execute: (regs) => ({
          regs: { ...regs, v1: '0 (false)' },
          nextIndexOffset: 1,
          noteEn: 'v1 = 0 (false). Access denied.',
          noteAr: 'v1 = 0 (خطأ). تم رفض الدخول.',
        }),
      },
      {
        address: '000c',
        rawHex: '0f 01',
        opcode: 'return',
        operands: 'v1',
        explainEn: 'Returns boolean value stored in v1 to the caller.',
        explainAr: 'إرجاع القيمة المنطقية المخزنة في v1 إلى المستدعي.',
        execute: (regs) => ({
          regs,
          nextIndexOffset: 0,
          noteEn: `Method returned ${regs.v1}.`,
          noteAr: `أرجعت الدالة القيمة ${regs.v1}.`,
        }),
      },
    ],
  },
  {
    id: 'xor-decode',
    titleEn: 'XOR String Deobfuscation Loop',
    titleAr: 'فك تشفير نص مخفي بعملية XOR',
    methodSignature: '.method private decodeByte(B)C',
    goalEn:
      'Step through a single-byte XOR deobfuscation routine commonly used to hide API keys inside DEX/JNI methods.',
    goalAr:
      'تتبع روتين فك التشفير الأحادي باستخدام XOR المستخدم لإخفاء المفاتيح داخل تطبيقات أندرويد.',
    patchLabelEn: 'Override input byte p1 to 0x1b (decodes to "A")',
    patchLabelAr: 'تغيير قيمة البايت المدخل p1 إلى 0x1b',
    initialRegs: { p0: 'this', p1: '0x11', v0: '0x00' },
    instructions: [
      {
        address: '0000',
        rawHex: 'dd 00 01 5a',
        opcode: 'xor-int/lit8',
        operands: 'v0, p1, 0x5a',
        patchedOpcode: 'xor-int/lit8',
        patchedOperands: 'v0, 0x1b, 0x5a',
        explainEn: 'XORs obfuscated byte p1 with key 0x5a and writes decoded byte to v0.',
        explainAr: 'يجري عملية XOR بين البايت المشفر p1 والمفتاح 0x5a ويحفظ الناتج في v0.',
        execute: (regs, isPatched) => {
          const input = isPatched ? 0x1b : 0x11;
          const decoded = input ^ 0x5a;
          return {
            regs: {
              ...regs,
              p1: `0x${input.toString(16)}`,
              v0: `0x${decoded.toString(16)} ('${String.fromCharCode(decoded)}')`,
            },
            nextIndexOffset: 1,
            noteEn: `0x${input.toString(16)} ^ 0x5a = 0x${decoded.toString(16)} ('${String.fromCharCode(decoded)}').`,
            noteAr: `ناتج XOR هو 0x${decoded.toString(16)} ويقابل الحرف '${String.fromCharCode(decoded)}'.`,
          };
        },
      },
      {
        address: '0004',
        rawHex: '8e 00',
        opcode: 'int-to-char',
        operands: 'v0, v0',
        explainEn: 'Masks integer register v0 to a 16-bit UTF-16 char.',
        explainAr: 'تحويل القيمة الصحيحة في v0 إلى محرف 16-بت.',
        execute: (regs) => ({
          regs,
          nextIndexOffset: 1,
          noteEn: `Character confirmed in v0: ${regs.v0}.`,
          noteAr: `تم تأكيد المحرف في v0: ${regs.v0}.`,
        }),
      },
      {
        address: '0006',
        rawHex: '0f 00',
        opcode: 'return',
        operands: 'v0',
        explainEn: 'Returns decoded character to string builder.',
        explainAr: 'إرجاع المحرف المفكوك إلى الدالة المستدعية.',
        execute: (regs) => ({
          regs,
          nextIndexOffset: 0,
          noteEn: `Decoded char returned: ${regs.v0}.`,
          noteAr: `تم إرجاع المحرف: ${regs.v0}.`,
        }),
      },
    ],
  },
  {
    id: 'root-check',
    titleEn: 'Root Detection Bypass Simulation',
    titleAr: 'محاكاة تجاوز فحص صلاحيات الروت',
    methodSignature: '.method public isDeviceRooted()Z',
    goalEn:
      'Observe how a static return patch forces a root-detection guard to always report false.',
    goalAr:
      'شاهد كيف يجبر تعديل تعليمة الإرجاع دالة كشف الروت على إرجاع false دائماً.',
    patchLabelEn: 'Patch 0004: return v0 -> const/4 v0, 0x0 (always false)',
    patchLabelAr: 'تعديل 0004: فرض v0 = 0 (تقرير أن الجهاز غير مكسور الحماية)',
    initialRegs: { p0: 'this', v0: '0x0', v1: '"/system/xbin/su"' },
    instructions: [
      {
        address: '0000',
        rawHex: '70 10 08 00',
        opcode: 'invoke-direct',
        operands: '{v1}, File->exists()Z',
        explainEn: 'Checks whether /system/xbin/su exists on the device filesystem.',
        explainAr: 'يفحص وجود المسار /system/xbin/su في نظام الملفات.',
        execute: (regs) => ({
          regs,
          nextIndexOffset: 1,
          noteEn: 'Invoking java.io.File.exists() on /system/xbin/su.',
          noteAr: 'استدعاء دالة File.exists() لفحص ملف su.',
        }),
      },
      {
        address: '0004',
        rawHex: '0a 00',
        opcode: 'move-result',
        operands: 'v0',
        patchedOpcode: 'const/4',
        patchedOperands: 'v0, 0x0',
        explainEn: 'Captures File.exists() return value (1 = rooted device detected) into v0.',
        explainAr: 'يلتقط نتيجة الفحص (1 = تم اكتشاف روت) ويخزنها في v0.',
        execute: (regs, isPatched) => ({
          regs: { ...regs, v0: isPatched ? '0 (false)' : '1 (true)' },
          nextIndexOffset: 1,
          noteEn: isPatched
            ? 'PATCHED: Overwrote move-result with const/4 v0, 0x0.'
            : 'Device flagged as rooted: v0 = 1 (true).',
          noteAr: isPatched
            ? 'مُعدّل: تم استبدال النتيجة بالقيمة الثابتة 0.'
            : 'تم رصد صلاحيات روت: v0 = 1.',
        }),
      },
      {
        address: '0006',
        rawHex: '0f 00',
        opcode: 'return',
        operands: 'v0',
        explainEn: 'Returns root status flag to caller.',
        explainAr: 'إرجاع حالة الروت إلى التطبيق.',
        execute: (regs) => ({
          regs,
          nextIndexOffset: 0,
          noteEn: `isDeviceRooted() returned ${regs.v0}.`,
          noteAr: `أرجعت الدالة القيمة ${regs.v0}.`,
        }),
      },
    ],
  },
];

export const LAB_CHALLENGES: LabChallenge[] = [
  {
    id: 'ch-1',
    number: '01',
    sampleId: 'AuthVault.apk',
    titleEn: 'Locate the Hardcoded API Key',
    titleAr: 'استخراج مفتاح API المخفي',
    promptEn:
      'Open AuthVault.apk -> classes.dex -> Strings tab. What is the full hardcoded API_KEY value?',
    promptAr:
      'افتح AuthVault.apk ثم classes.dex ثم تبويب النصوص (Strings). ما هي القيمة الكاملة لـ API_KEY؟',
    hintEn: 'Filter strings by "API_KEY" inside classes.dex.',
    hintAr: 'ابحث عن كلمة "API_KEY" في نصوص ملف classes.dex.',
    acceptedAnswers: ['AV_LAB_7741_DEMO', 'API_KEY=AV_LAB_7741_DEMO'],
    solutionExplainEn:
      'classes.dex embeds the literal "API_KEY=AV_LAB_7741_DEMO" inside its data string pool—a classic CWE-798 hardcoded credential finding.',
    solutionExplainAr:
      'يحتوي ملف classes.dex على النص الثابت "API_KEY=AV_LAB_7741_DEMO" داخل جدول النصوص، وهو خطأ شائع في تخزين الأسرار برمجياً.',
  },
  {
    id: 'ch-2',
    number: '02',
    sampleId: 'AuthVault.apk',
    titleEn: 'Inspect Native ELF XOR Key',
    titleAr: 'فحص مفتاح XOR في المكتبة الأصلية',
    promptEn:
      'Inspect lib/arm64-v8a/libnative-auth.so in AuthVault.apk. What hexadecimal XOR_KEY is embedded in the binary?',
    promptAr:
      'افحص المكتبة lib/arm64-v8a/libnative-auth.so داخل AuthVault.apk. ما هي قيمة XOR_KEY الست عشرية؟',
    hintEn: 'Check the Strings tab of libnative-auth.so for "XOR_KEY=".',
    hintAr: 'راجع تبويب النصوص داخل libnative-auth.so وابحث عن "XOR_KEY=".',
    acceptedAnswers: ['0x5A', '0x5a', '5A', '5a'],
    solutionExplainEn:
      'Native .so binaries store static constants in .rodata, making strings tools effective at spotting simple XOR keys like 0x5A.',
    solutionExplainAr:
      'تخزن المكتبات الأصلية الثوابت النصية في قسم .rodata مما يسهل استخراج مفاتيح XOR البسيطة مثل 0x5A.',
  },
  {
    id: 'ch-3',
    number: '03',
    sampleId: 'TelemetryTracker.apk',
    titleEn: 'Spot the Encrypted Payload via Entropy',
    titleAr: 'اكتشاف الملف المشفر عبر الإنتروبيا',
    promptEn:
      'In TelemetryTracker.apk, which file exhibits near-maximum Shannon entropy (> 7.5 bits/byte), indicating encryption or packing?',
    promptAr:
      'في عينة TelemetryTracker.apk، أي ملف يظهر أعلى قيمة إنتروبيا (أكبر من 7.5 بت/بايت) مما يدل على تشفيره؟',
    hintEn: 'Click through the entries in TelemetryTracker.apk and check the Entropy metric in the Concept Deck.',
    hintAr: 'تنقل بين ملفات العينة وراقب مقياس Entropy في اللوحة الجانبية.',
    acceptedAnswers: ['assets/config.enc', 'config.enc'],
    solutionExplainEn:
      'assets/config.enc measures ~7.8+ bits/byte of Shannon entropy because encrypted/compressed data distributes byte values uniformly.',
    solutionExplainAr:
      'ملف assets/config.enc يسجل إنتروبيا عالية تقارب 7.8 لأن التشفير يوزع قيم البايتات بشكل شبه عشوائي.',
  },
  {
    id: 'ch-4',
    number: '04',
    sampleId: 'SecurePay.dex',
    titleEn: 'Verify the Dalvik Header Size',
    titleAr: 'التحقق من حجم ترويسة ملف DEX',
    promptEn:
      'Open SecurePay.dex -> Structure & Headers. What is the standard DEX header_size in hex (e.g. 0x..)?',
    promptAr:
      'افتح SecurePay.dex ثم تبويب البنية والترويسات. ما هو حجم ترويسة DEX القياسي بالنظام الست عشري (0x..)؟',
    hintEn: 'Inspect offset 0x24 (decimal 36) in the DEX header breakdown.',
    hintAr: 'تحقق من الإزاحة 36 (header_size) في جدول ترويسة DEX.',
    acceptedAnswers: ['0x70', '70', '112'],
    solutionExplainEn:
      'Every standard Dalvik Executable (.dex) header is 112 bytes (0x70) long, immediately followed by the string_ids table at 0x70.',
    solutionExplainAr:
      'حجم الترويسة القياسية لأي ملف DEX هو 112 بايت (0x70)، ويليها مباشرة جدول string_ids عند الإزاحة 0x70.',
  },
];
