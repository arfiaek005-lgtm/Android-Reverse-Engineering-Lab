export type Language = 'en' | 'ar';

export type LabTab = 'dissector' | 'dex-anatomy' | 'smali-sim' | 'challenges';

export type BinaryFormat = 'APK' | 'DEX' | 'ELF' | 'AXML' | 'ARSC' | 'ZIP' | 'RAW';

export interface HeaderField {
  id: string;
  name: string;
  offset: number;
  length: number;
  value: string;
  hex: string;
  descriptionEn: string;
  descriptionAr: string;
}

export interface ExtractedString {
  offset: number;
  value: string;
  category: 'url' | 'secret' | 'jni' | 'permission' | 'ascii';
}

export interface PermissionFinding {
  name: string;
  risk: 'high' | 'medium' | 'low';
  reasonEn: string;
  reasonAr: string;
}

export interface ComponentInfo {
  type: 'activity' | 'service' | 'receiver' | 'provider';
  name: string;
  exported: boolean;
}

export interface ManifestAudit {
  packageName: string;
  versionName: string;
  versionCode: string;
  minSdk: string;
  targetSdk: string;
  debuggable: boolean;
  allowBackup: boolean;
  permissions: PermissionFinding[];
  components: ComponentInfo[];
  rawPreview: string;
}

export interface ArtifactEntry {
  path: string;
  size: number;
  compressedSize: number;
  compressionMethod: string;
  format: BinaryFormat;
  bytes: Uint8Array;
  entropy: number;
  sha256: string;
  headerFields: HeaderField[];
  strings: ExtractedString[];
  manifestAudit?: ManifestAudit;
}

export interface LoadedPackage {
  id: string;
  fileName: string;
  totalSize: number;
  containerFormat: 'APK' | 'DEX' | 'ELF' | 'ZIP' | 'BIN';
  isUserUploaded: boolean;
  descriptionEn: string;
  descriptionAr: string;
  artifacts: ArtifactEntry[];
}

export interface SmaliInstruction {
  address: string;
  rawHex: string;
  opcode: string;
  operands: string;
  patchedOpcode?: string;
  patchedOperands?: string;
  explainEn: string;
  explainAr: string;
  execute: (
    regs: Record<string, string>,
    isPatched: boolean
  ) => {
    regs: Record<string, string>;
    nextIndexOffset: number;
    noteEn: string;
    noteAr: string;
    branchTaken?: boolean;
  };
}

export interface SmaliScenario {
  id: string;
  titleEn: string;
  titleAr: string;
  methodSignature: string;
  goalEn: string;
  goalAr: string;
  patchLabelEn: string;
  patchLabelAr: string;
  initialRegs: Record<string, string>;
  instructions: SmaliInstruction[];
}

export interface LabChallenge {
  id: string;
  number: string;
  sampleId: string;
  titleEn: string;
  titleAr: string;
  promptEn: string;
  promptAr: string;
  hintEn: string;
  hintAr: string;
  acceptedAnswers: string[];
  solutionExplainEn: string;
  solutionExplainAr: string;
}
