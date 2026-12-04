import React, { useState } from 'react';
import { CheckCircle2, HelpCircle, XCircle } from 'lucide-react';
import type { Language } from '../types/lab';
import { COPY } from '../data/i18n';
import { LAB_CHALLENGES } from '../data/samples';

interface ChallengesViewProps {
  lang: Language;
  onJumpToSample: (sampleFileName: string) => void;
}

export const ChallengesView: React.FC<ChallengesViewProps> = ({ lang, onJumpToSample }) => {
  const t = COPY[lang];
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [statuses, setStatuses] = useState<Record<string, 'correct' | 'incorrect' | undefined>>({});
  const [openHints, setOpenHints] = useState<Record<string, boolean>>({});

  const solvedCount = Object.values(statuses).filter((s) => s === 'correct').length;

  const verify = (challengeId: string, accepted: string[]) => {
    const raw = (answers[challengeId] || '').trim();
    const isMatch = accepted.some((a) => a.toLowerCase() === raw.toLowerCase());
    setStatuses((prev) => ({ ...prev, [challengeId]: isMatch ? 'correct' : 'incorrect' }));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">{t.challengesTitle}</h2>
          <p className="mt-1 text-sm text-slate-600">{t.challengesSubtitle}</p>
        </div>
        <div className="text-sm font-medium text-slate-700 tabular-nums">
          {t.progressLabel}: {solvedCount} / {LAB_CHALLENGES.length}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {LAB_CHALLENGES.map((ch) => {
          const status = statuses[ch.id];
          const hintVisible = Boolean(openHints[ch.id]);

          return (
            <div
              key={ch.id}
              className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-3 text-xs text-slate-500">
                  <span className="font-mono font-semibold text-slate-700 tabular-nums">
                    {ch.number} · {ch.sampleId}
                  </span>
                  <button
                    type="button"
                    onClick={() => onJumpToSample(ch.sampleId)}
                    className="text-sky-700 hover:text-sky-900 font-medium underline-offset-2 hover:underline cursor-pointer"
                  >
                    {t.loadSampleBtn}
                  </button>
                </div>

                <h3 className="text-base font-semibold text-slate-900">
                  {lang === 'ar' ? ch.titleAr : ch.titleEn}
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  {lang === 'ar' ? ch.promptAr : ch.promptEn}
                </p>
              </div>

              <div className="space-y-3 pt-2">
                <div className="flex gap-2">
                  <input
                    type="text"
                    dir="ltr"
                    value={answers[ch.id] || ''}
                    onChange={(e) => setAnswers((prev) => ({ ...prev, [ch.id]: e.target.value }))}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') verify(ch.id, ch.acceptedAnswers);
                    }}
                    placeholder={t.answerPlaceholder}
                    className="flex-1 px-3 py-2 text-xs font-mono bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-sky-600"
                  />
                  <button
                    type="button"
                    onClick={() => verify(ch.id, ch.acceptedAnswers)}
                    className="px-4 py-2 text-xs font-medium bg-sky-600 hover:bg-sky-700 text-white rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {t.submitAnswer}
                  </button>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setOpenHints((prev) => ({ ...prev, [ch.id]: !prev[ch.id] }))
                    }
                    className="inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-slate-800 cursor-pointer"
                  >
                    <HelpCircle className="w-3.5 h-3.5" />
                    <span>{hintVisible ? t.hideHint : t.showHint}</span>
                  </button>
                </div>

                {hintVisible && (
                  <p className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg p-3">
                    {lang === 'ar' ? ch.hintAr : ch.hintEn}
                  </p>
                )}

                {status === 'correct' && (
                  <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-900 space-y-1">
                    <div className="flex items-center gap-1.5 font-semibold">
                      <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                      <span>{t.correctLabel}</span>
                    </div>
                    <p className="text-emerald-800">
                      {lang === 'ar' ? ch.solutionExplainAr : ch.solutionExplainEn}
                    </p>
                  </div>
                )}

                {status === 'incorrect' && (
                  <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-900 flex items-center gap-1.5 font-medium">
                    <XCircle className="w-4 h-4 text-red-700 shrink-0" />
                    <span>{t.incorrectLabel}</span>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
