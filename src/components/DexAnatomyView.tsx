import React, { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import type { Language } from '../types/lab';
import { COPY } from '../data/i18n';
import { DEX_ANATOMY_SEGMENTS } from '../data/samples';

interface DexAnatomyViewProps {
  lang: Language;
}

export const DexAnatomyView: React.FC<DexAnatomyViewProps> = ({ lang }) => {
  const t = COPY[lang];
  const [selectedId, setSelectedId] = useState<string>('header');

  const activeSegment =
    DEX_ANATOMY_SEGMENTS.find((s) => s.id === selectedId) || DEX_ANATOMY_SEGMENTS[0];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold text-slate-900">{t.dexTitle}</h2>
        <p className="mt-1 text-sm text-slate-600">{t.dexSubtitle}</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Interactive Segment Map */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 space-y-2.5">
          {DEX_ANATOMY_SEGMENTS.map((seg, idx) => {
            const isSelected = seg.id === activeSegment.id;
            const isTarget = activeSegment.pointersTo.includes(seg.id);
            return (
              <button
                key={seg.id}
                type="button"
                onClick={() => setSelectedId(seg.id)}
                className={`w-full text-start px-4 py-3.5 rounded-lg border transition-colors flex items-center justify-between gap-4 cursor-pointer ${
                  isSelected
                    ? 'bg-sky-50 border-sky-600 text-slate-900'
                    : isTarget
                      ? 'bg-emerald-50/60 border-emerald-300 text-slate-900'
                      : 'bg-slate-50/50 border-slate-200 hover:border-slate-300 text-slate-800'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="text-xs font-mono text-slate-400 tabular-nums shrink-0">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <div className="min-w-0">
                    <div dir="ltr" className="text-sm font-mono font-semibold truncate">
                      {seg.name}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5 flex items-center gap-2 tabular-nums">
                      <span dir="ltr">{seg.offsetLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span>{seg.sizeLabel}</span>
                    </div>
                  </div>
                </div>
                {isTarget && (
                  <span className="text-xs font-medium text-emerald-800 shrink-0">
                    {lang === 'ar' ? 'مشار إليه' : 'TARGET'}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Segment Inspector Detail */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-5">
          <div className="pb-4 border-b border-slate-200">
            <div dir="ltr" className="text-lg font-mono font-semibold text-slate-900">
              {activeSegment.name}
            </div>
            <div className="mt-1 text-xs text-slate-500 tabular-nums">
              Offset {activeSegment.offsetLabel} · {activeSegment.sizeLabel}
            </div>
            <p className="mt-3 text-sm text-slate-700 leading-relaxed">
              {lang === 'ar' ? activeSegment.summaryAr : activeSegment.summaryEn}
            </p>
          </div>

          <div>
            <h3 className="text-xs font-semibold text-slate-700 mb-2">{t.dexPointersLabel}</h3>
            {activeSegment.pointersTo.length === 0 ? (
              <p className="text-xs text-slate-500">
                {lang === 'ar'
                  ? 'قسم نهائي يحتوي على البيانات الفعلية بدون مؤشرات خارجية.'
                  : 'Terminal payload section storing raw MUTF-8 bytes and Dalvik opcodes.'}
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {activeSegment.pointersTo.map((targetId) => {
                  const target = DEX_ANATOMY_SEGMENTS.find((s) => s.id === targetId);
                  if (!target) return null;
                  return (
                    <button
                      key={targetId}
                      type="button"
                      onClick={() => setSelectedId(targetId)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-sky-50 border border-slate-200 rounded-lg text-xs font-mono text-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <ArrowRight className="w-3.5 h-3.5 text-sky-600" />
                      <span>{target.name}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div>
            <h3 className="text-xs font-semibold text-slate-700 mb-2">{t.dexSampleEntries}</h3>
            <div dir="ltr" className="bg-slate-950 text-slate-100 rounded-lg p-3.5 space-y-1.5 font-mono text-xs">
              {activeSegment.sampleEntries.map((entry) => (
                <div key={entry} className="truncate">
                  {entry}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
