import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileCode2,
  FileText,
  FolderArchive,
  Search,
  ShieldAlert,
} from 'lucide-react';
import type { ArtifactEntry, HeaderField, Language, LoadedPackage } from '../types/lab';
import { COPY } from '../data/i18n';
import { formatBytes } from '../utils/binaryParser';

interface DissectorViewProps {
  lang: Language;
  pkg: LoadedPackage;
  selectedArtifactPath: string;
  onSelectArtifact: (path: string) => void;
}

type InspectorTab = 'structure' | 'hex' | 'strings' | 'manifest';
type StringFilter = 'all' | 'secret' | 'url' | 'jni' | 'permission';

export const DissectorView: React.FC<DissectorViewProps> = ({
  lang,
  pkg,
  selectedArtifactPath,
  onSelectArtifact,
}) => {
  const t = COPY[lang];
  const [activeTab, setActiveTab] = useState<InspectorTab>('structure');
  const [highlightRange, setHighlightRange] = useState<{ start: number; length: number } | null>(
    null
  );
  const [stringQuery, setStringQuery] = useState('');
  const [stringCategory, setStringCategory] = useState<StringFilter>('all');

  const artifact: ArtifactEntry | undefined = useMemo(
    () =>
      pkg.artifacts.find((a) => a.path === selectedArtifactPath) || pkg.artifacts[0],
    [pkg.artifacts, selectedArtifactPath]
  );

  const effectiveTab: InspectorTab =
    activeTab === 'manifest' && !artifact?.manifestAudit ? 'structure' : activeTab;

  const filteredStrings = useMemo(() => {
    if (!artifact) return [];
    const q = stringQuery.trim().toLowerCase();
    return artifact.strings.filter((s) => {
      if (stringCategory !== 'all' && s.category !== stringCategory) return false;
      if (q && !s.value.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [artifact, stringQuery, stringCategory]);

  const hexRows = useMemo(() => {
    if (!artifact) return [];
    const maxBytes = Math.min(artifact.bytes.length, 512);
    const rows: { offset: number; bytes: number[] }[] = [];
    for (let i = 0; i < maxBytes; i += 16) {
      rows.push({
        offset: i,
        bytes: Array.from(artifact.bytes.slice(i, Math.min(i + 16, maxBytes))),
      });
    }
    return rows;
  }, [artifact]);

  const handleFieldSelect = (field: HeaderField) => {
    setHighlightRange({ start: field.offset, length: field.length });
    setActiveTab('hex');
  };

  if (!artifact) {
    return null;
  }

  const entropyNote =
    artifact.entropy >= 7.2
      ? lang === 'ar'
        ? 'مرتفع · يشير إلى بيانات مشفرة أو مضغوطة'
        : 'ELEVATED · Suggests encrypted or packed data'
      : artifact.entropy >= 5.0
        ? lang === 'ar'
          ? 'متوسط · شيفرة برمجية أو تعليمات ثنائية قياسية'
          : 'MODERATE · Typical compiled bytecode or machine instructions'
        : lang === 'ar'
          ? 'منخفض · نصوص أو ترويسات منظمة'
          : 'LOW · Structured headers or plain-text strings';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left Column: Archive Entry Tree */}
      <aside className="lg:col-span-3 bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <FolderArchive className="w-4 h-4 text-sky-600 shrink-0" />
            <h2 className="text-sm font-semibold text-slate-900 truncate">{t.filesTitle}</h2>
          </div>
          <span className="text-xs text-slate-500 tabular-nums shrink-0">
            {pkg.artifacts.length}
          </span>
        </div>
        <div className="divide-y divide-slate-100 max-h-[540px] overflow-y-auto">
          {pkg.artifacts.map((entry) => {
            const isSelected = entry.path === artifact.path;
            return (
              <button
                key={entry.path}
                type="button"
                onClick={() => {
                  onSelectArtifact(entry.path);
                  setHighlightRange(null);
                }}
                className={`w-full text-start px-4 py-3 transition-colors flex items-start gap-2.5 cursor-pointer ${
                  isSelected
                    ? 'bg-sky-50/80 text-slate-900'
                    : 'hover:bg-slate-50 text-slate-700'
                }`}
              >
                {entry.format === 'DEX' || entry.format === 'ELF' ? (
                  <FileCode2
                    className={`w-4 h-4 mt-0.5 shrink-0 ${
                      isSelected ? 'text-sky-600' : 'text-slate-400'
                    }`}
                  />
                ) : (
                  <FileText
                    className={`w-4 h-4 mt-0.5 shrink-0 ${
                      isSelected ? 'text-sky-600' : 'text-slate-400'
                    }`}
                  />
                )}
                <div className="min-w-0 flex-1">
                  <div
                    dir="ltr"
                    className={`text-xs font-mono truncate ${
                      isSelected ? 'font-semibold text-sky-900' : 'text-slate-800'
                    }`}
                  >
                    {entry.path}
                  </div>
                  <div className="mt-1 flex items-center gap-2 text-xs text-slate-500 tabular-nums">
                    <span>{entry.format}</span>
                    <span aria-hidden="true">·</span>
                    <span>{formatBytes(entry.size)}</span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </aside>

      {/* Center Stage: Interactive Dissection Tabs */}
      <section className="lg:col-span-6 bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div dir="ltr" className="text-sm font-mono font-semibold text-slate-900 truncate">
            {artifact.path}
          </div>
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
            <button
              type="button"
              onClick={() => setActiveTab('structure')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                effectiveTab === 'structure'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.tabStructure}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('hex')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                effectiveTab === 'hex'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.tabHex}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('strings')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                effectiveTab === 'strings'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.tabStrings} ({artifact.strings.length})
            </button>
            {artifact.manifestAudit && (
              <button
                type="button"
                onClick={() => setActiveTab('manifest')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  effectiveTab === 'manifest'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t.tabManifest}
              </button>
            )}
          </div>
        </div>

        {/* Structure & Headers Tab */}
        {effectiveTab === 'structure' && (
          <div className="overflow-x-auto">
            <table className="w-full text-start border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-600">
                  <th className="py-2.5 px-4 text-start">{t.offsetCol}</th>
                  <th className="py-2.5 px-4 text-start">{t.fieldCol}</th>
                  <th className="py-2.5 px-4 text-start">{t.valueCol}</th>
                  <th className="py-2.5 px-4 text-start">{t.hexCol}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {artifact.headerFields.map((field) => (
                  <tr
                    key={field.id}
                    onClick={() => handleFieldSelect(field)}
                    className="hover:bg-sky-50/50 transition-colors cursor-pointer"
                  >
                    <td dir="ltr" className="py-3 px-4 font-mono text-slate-500 tabular-nums">
                      0x{field.offset.toString(16).padStart(4, '0')}
                    </td>
                    <td className="py-3 px-4">
                      <div dir="ltr" className="font-mono font-medium text-slate-900">
                        {field.name}
                      </div>
                      <p className="mt-1 text-slate-500 leading-relaxed">
                        {lang === 'ar' ? field.descriptionAr : field.descriptionEn}
                      </p>
                    </td>
                    <td dir="ltr" className="py-3 px-4 font-mono text-sky-800 tabular-nums">
                      {field.value}
                    </td>
                    <td dir="ltr" className="py-3 px-4 font-mono text-slate-500 tabular-nums">
                      {field.hex}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Hex & ASCII Tab */}
        {effectiveTab === 'hex' && (
          <div className="p-4">
            {highlightRange && (
              <div className="mb-3 flex items-center justify-between gap-2 px-3 py-2 bg-sky-50 border border-sky-200 rounded-lg text-xs text-sky-900">
                <span dir="ltr" className="font-mono tabular-nums">
                  Highlighted offset: 0x{highlightRange.start.toString(16).padStart(4, '0')} ({highlightRange.length} B)
                </span>
                <button
                  type="button"
                  onClick={() => setHighlightRange(null)}
                  className="text-sky-700 hover:text-sky-900 font-medium cursor-pointer"
                >
                  Clear
                </button>
              </div>
            )}
            <div
              dir="ltr"
              className="font-mono text-xs bg-slate-950 text-slate-200 rounded-lg p-4 overflow-x-auto leading-6 tabular-nums"
            >
              <div className="grid grid-cols-[72px_1fr_144px] gap-4 pb-2 mb-2 border-b border-slate-800 text-slate-400">
                <span>OFFSET</span>
                <span>00 01 02 03 04 05 06 07  08 09 0A 0B 0C 0D 0E 0F</span>
                <span>ASCII</span>
              </div>
              {hexRows.map((row) => (
                <div
                  key={row.offset}
                  className="grid grid-cols-[72px_1fr_144px] gap-4 hover:bg-slate-900/80 px-1 rounded"
                >
                  <span className="text-slate-500">
                    {row.offset.toString(16).padStart(8, '0')}
                  </span>
                  <span className="flex flex-wrap gap-x-1.5">
                    {row.bytes.map((b, idx) => {
                      const absOffset = row.offset + idx;
                      const isHighlighted =
                        highlightRange !== null &&
                        absOffset >= highlightRange.start &&
                        absOffset < highlightRange.start + highlightRange.length;
                      return (
                        <span
                          key={absOffset}
                          className={`${idx === 8 ? 'ml-1.5' : ''} ${
                            isHighlighted
                              ? 'bg-sky-500 text-white px-0.5 rounded-xs'
                              : b === 0
                                ? 'text-slate-600'
                                : 'text-slate-200'
                          }`}
                        >
                          {b.toString(16).padStart(2, '0')}
                        </span>
                      );
                    })}
                  </span>
                  <span className="text-sky-300/90 whitespace-pre">
                    {row.bytes
                      .map((b) => (b >= 0x20 && b <= 0x7e ? String.fromCharCode(b) : '.'))
                      .join('')}
                  </span>
                </div>
              ))}
              {artifact.bytes.length > 512 && (
                <div className="mt-3 pt-2 border-t border-slate-800 text-slate-400">
                  Showing first 512 of {artifact.bytes.length} bytes.
                </div>
              )}
            </div>
          </div>
        )}

        {/* Strings Tab */}
        {effectiveTab === 'strings' && (
          <div className="p-4 space-y-4">
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute top-2.5 start-3 pointer-events-none" />
                <input
                  type="text"
                  value={stringQuery}
                  onChange={(e) => setStringQuery(e.target.value)}
                  placeholder={t.searchStringsPlaceholder}
                  className="w-full ps-9 pe-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-sky-600"
                />
              </div>
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
                {(
                  [
                    ['all', t.filterAll],
                    ['secret', t.filterSecrets],
                    ['url', t.filterUrls],
                    ['jni', t.filterJni],
                    ['permission', t.filterPerms],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setStringCategory(key)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      stringCategory === key
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {filteredStrings.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-500">{t.noStringsFound}</p>
            ) : (
              <div className="border border-slate-200 rounded-lg divide-y divide-slate-100 max-h-[420px] overflow-y-auto">
                {filteredStrings.map((item, i) => (
                  <div
                    key={`${item.offset}-${i}`}
                    className="px-3 py-2.5 flex items-center justify-between gap-4 text-xs hover:bg-slate-50"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span dir="ltr" className="font-mono text-slate-400 tabular-nums shrink-0">
                        0x{item.offset.toString(16).padStart(4, '0')}
                      </span>
                      <span dir="ltr" className="font-mono text-slate-900 break-all">
                        {item.value}
                      </span>
                    </div>
                    <span className="text-xs font-medium text-slate-500 uppercase shrink-0">
                      {item.category}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Manifest Audit Tab */}
        {effectiveTab === 'manifest' && artifact.manifestAudit && (
          <div className="p-4 space-y-6">
            <div>
              <h3 className="text-xs font-semibold text-slate-700 mb-3">{t.manifestSummary}</h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                  <div className="text-slate-500">Package</div>
                  <div dir="ltr" className="mt-1 font-mono font-semibold text-slate-900 truncate">
                    {artifact.manifestAudit.packageName}
                  </div>
                </div>
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                  <div className="text-slate-500">Version</div>
                  <div dir="ltr" className="mt-1 font-mono font-semibold text-slate-900 tabular-nums">
                    {artifact.manifestAudit.versionName} ({artifact.manifestAudit.versionCode})
                  </div>
                </div>
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                  <div className="text-slate-500">SDK Range</div>
                  <div dir="ltr" className="mt-1 font-mono font-semibold text-slate-900 tabular-nums">
                    min {artifact.manifestAudit.minSdk} / target {artifact.manifestAudit.targetSdk}
                  </div>
                </div>
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                  <div className="text-slate-500">allowBackup</div>
                  <div dir="ltr" className="mt-1 font-mono font-semibold text-slate-900">
                    {String(artifact.manifestAudit.allowBackup)}
                  </div>
                </div>
              </div>

              <div
                className={`mt-3 px-3 py-2.5 rounded-lg border text-xs flex items-center gap-2 ${
                  artifact.manifestAudit.debuggable
                    ? 'bg-amber-50 border-amber-200 text-amber-900'
                    : 'bg-emerald-50 border-emerald-200 text-emerald-900'
                }`}
              >
                {artifact.manifestAudit.debuggable ? (
                  <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                )}
                <span className="font-medium">
                  {artifact.manifestAudit.debuggable ? t.debuggableWarn : t.debuggableSafe}
                </span>
              </div>
            </div>

            <div>
              <h3 className="text-xs font-semibold text-slate-700 mb-3">{t.permissionsAudit}</h3>
              <div className="border border-slate-200 rounded-lg divide-y divide-slate-100">
                {artifact.manifestAudit.permissions.map((perm) => (
                  <div key={perm.name} className="p-3 flex items-start justify-between gap-4 text-xs">
                    <div>
                      <div dir="ltr" className="font-mono font-medium text-slate-900">
                        {perm.name}
                      </div>
                      <p className="mt-1 text-slate-500">
                        {lang === 'ar' ? perm.reasonAr : perm.reasonEn}
                      </p>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 font-medium shrink-0 ${
                        perm.risk === 'high'
                          ? 'text-red-700'
                          : perm.risk === 'medium'
                            ? 'text-amber-700'
                            : 'text-slate-600'
                      }`}
                    >
                      {perm.risk === 'high' && <ShieldAlert className="w-3.5 h-3.5" />}
                      {perm.risk.toUpperCase()}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {artifact.manifestAudit.components.length > 0 && (
              <div>
                <h3 className="text-xs font-semibold text-slate-700 mb-3">{t.componentsTitle}</h3>
                <div className="border border-slate-200 rounded-lg divide-y divide-slate-100">
                  {artifact.manifestAudit.components.map((comp) => (
                    <div
                      key={`${comp.type}-${comp.name}`}
                      className="p-3 flex items-center justify-between gap-4 text-xs"
                    >
                      <div>
                        <span className="text-slate-500 font-medium uppercase">{comp.type}</span>
                        <span className="mx-2 text-slate-300" aria-hidden="true">
                          ·
                        </span>
                        <span dir="ltr" className="font-mono text-slate-900">
                          {comp.name}
                        </span>
                      </div>
                      <span
                        className={`font-medium shrink-0 ${
                          comp.exported ? 'text-amber-700' : 'text-slate-500'
                        }`}
                      >
                        {comp.exported ? t.exportedLabel : t.internalLabel}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Right Column: Concept Deck & Real Binary Metrics */}
      <aside className="lg:col-span-3 bg-white border border-slate-200 rounded-xl p-4 space-y-5">
        <h2 className="text-sm font-semibold text-slate-900">{t.conceptDeckTitle}</h2>

        <dl className="space-y-3 text-xs">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
            <dt className="text-slate-500">{t.format}</dt>
            <dd className="font-mono font-semibold text-slate-900">{artifact.format}</dd>
          </div>
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
            <dt className="text-slate-500">{t.fileSize}</dt>
            <dd className="font-mono font-semibold text-slate-900 tabular-nums">
              {formatBytes(artifact.size)}
            </dd>
          </div>
          <div className="pb-2 border-b border-slate-100">
            <div className="flex items-center justify-between gap-2">
              <dt className="text-slate-500">{t.entropy}</dt>
              <dd className="font-mono font-semibold text-slate-900 tabular-nums">
                {artifact.entropy.toFixed(2)} / 8.00
              </dd>
            </div>
            <div className="mt-2 h-1.5 bg-slate-100 rounded-full overflow-hidden">
              <div
                className={`h-full transition-all ${
                  artifact.entropy >= 7.2 ? 'bg-amber-600' : 'bg-sky-600'
                }`}
                style={{ width: `${Math.min(100, (artifact.entropy / 8) * 100)}%` }}
              />
            </div>
            <p className="mt-1.5 text-slate-500 leading-relaxed">{entropyNote}</p>
          </div>
          <div>
            <dt className="text-slate-500 mb-1">{t.sha256}</dt>
            <dd
              dir="ltr"
              className="font-mono text-[11px] text-slate-700 bg-slate-50 border border-slate-200 rounded-md p-2 break-all"
            >
              {artifact.sha256}
            </dd>
          </div>
        </dl>

        <div className="pt-3 border-t border-slate-200 text-xs text-slate-600 space-y-2 leading-relaxed">
          <div className="font-semibold text-slate-900">
            {lang === 'ar' ? 'ملاحظة هندسة عكسية' : 'Reverse Engineering Note'}
          </div>
          <p>{lang === 'ar' ? pkg.descriptionAr : pkg.descriptionEn}</p>
        </div>
      </aside>
    </div>
  );
};
