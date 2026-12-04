import React, { useEffect, useState } from 'react';
import { Pause, Play, RotateCcw, SkipBack, SkipForward, Wrench } from 'lucide-react';
import type { Language } from '../types/lab';
import { COPY } from '../data/i18n';
import { SMALI_SCENARIOS } from '../data/samples';

interface SmaliSimulatorViewProps {
  lang: Language;
}

interface Snapshot {
  pc: number;
  regs: Record<string, string>;
  log: string[];
  finished: boolean;
}

export const SmaliSimulatorView: React.FC<SmaliSimulatorViewProps> = ({ lang }) => {
  const t = COPY[lang];
  const [scenarioId, setScenarioId] = useState<string>(SMALI_SCENARIOS[0].id);
  const [isPatched, setIsPatched] = useState<boolean>(false);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);

  const scenario =
    SMALI_SCENARIOS.find((s) => s.id === scenarioId) || SMALI_SCENARIOS[0];

  const [history, setHistory] = useState<Snapshot[]>([
    {
      pc: 0,
      regs: { ...scenario.initialRegs },
      log: [],
      finished: false,
    },
  ]);

  const current = history[history.length - 1];

  const resetSimulation = (nextScenarioId = scenarioId) => {
    const target = SMALI_SCENARIOS.find((s) => s.id === nextScenarioId) || SMALI_SCENARIOS[0];
    setIsPlaying(false);
    setHistory([
      {
        pc: 0,
        regs: { ...target.initialRegs },
        log: [],
        finished: false,
      },
    ]);
  };

  const stepForward = () => {
    if (current.finished) {
      setIsPlaying(false);
      return;
    }
    const inst = scenario.instructions[current.pc];
    if (!inst) return;
    const outcome = inst.execute(current.regs, isPatched);
    const nextPc = current.pc + outcome.nextIndexOffset;
    const isReturn = outcome.nextIndexOffset === 0 || nextPc >= scenario.instructions.length;

    const note = lang === 'ar' ? outcome.noteAr : outcome.noteEn;
    setHistory((prev) => [
      ...prev,
      {
        pc: isReturn ? current.pc : nextPc,
        regs: outcome.regs,
        log: [...current.log, `[${inst.address}] ${note}`],
        finished: isReturn,
      },
    ]);
    if (isReturn) setIsPlaying(false);
  };

  const stepBack = () => {
    setIsPlaying(false);
    if (history.length > 1) {
      setHistory((prev) => prev.slice(0, -1));
    }
  };

  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setInterval(() => {
      stepForward();
    }, 900);
    return () => window.clearInterval(timer);
  });

  const activeInst = scenario.instructions[current.pc];

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">{t.smaliTitle}</h2>
          <p className="mt-1 text-sm text-slate-600">{t.smaliSubtitle}</p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg overflow-x-auto">
          {SMALI_SCENARIOS.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                setScenarioId(s.id);
                setIsPatched(false);
                resetSimulation(s.id);
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                s.id === scenario.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {lang === 'ar' ? s.titleAr : s.titleEn}
            </button>
          ))}
        </div>
      </div>

      {/* Controls & Patch Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={stepBack}
            disabled={history.length <= 1}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-slate-100 hover:bg-slate-200 disabled:opacity-40 text-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <SkipBack className="w-3.5 h-3.5" />
            <span>{t.stepBack}</span>
          </button>

          <button
            type="button"
            onClick={() => setIsPlaying((p) => !p)}
            disabled={current.finished}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-sky-600 hover:bg-sky-700 disabled:opacity-40 text-white rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>{isPlaying ? t.pause : t.play}</span>
          </button>

          <button
            type="button"
            onClick={stepForward}
            disabled={current.finished}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-slate-100 hover:bg-slate-200 disabled:opacity-40 text-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <SkipForward className="w-3.5 h-3.5" />
            <span>{t.stepForward}</span>
          </button>

          <button
            type="button"
            onClick={() => resetSimulation()}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{t.reset}</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            setIsPatched((p) => !p);
            resetSimulation();
          }}
          className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            isPatched
              ? 'bg-amber-50 border-amber-400 text-amber-900'
              : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
          }`}
        >
          <Wrench className="w-3.5 h-3.5" />
          <span>{lang === 'ar' ? scenario.patchLabelAr : scenario.patchLabelEn}</span>
        </button>
      </div>

      {/* Two-Zone Sandbox: Smali Bytecode Stage + Registers/Trace Deck */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between gap-2">
            <span dir="ltr" className="text-xs font-mono font-semibold text-slate-800">
              {scenario.methodSignature}
            </span>
            <span className="text-xs text-slate-500 tabular-nums">
              PC: 0x{activeInst?.address || '0000'}
            </span>
          </div>

          <div dir="ltr" className="divide-y divide-slate-100 font-mono text-xs">
            {scenario.instructions.map((inst, idx) => {
              const isCurrent = idx === current.pc;
              const shownOpcode =
                isPatched && inst.patchedOpcode ? inst.patchedOpcode : inst.opcode;
              const shownOperands =
                isPatched && inst.patchedOperands ? inst.patchedOperands : inst.operands;
              const wasModified = isPatched && Boolean(inst.patchedOpcode);

              return (
                <div
                  key={inst.address}
                  className={`px-4 py-3 flex items-start justify-between gap-4 transition-colors ${
                    isCurrent
                      ? 'bg-sky-50 text-slate-900'
                      : 'bg-white text-slate-700'
                  }`}
                >
                  <div className="flex items-center gap-4 min-w-0">
                    <span className="text-slate-400 tabular-nums w-10 shrink-0">
                      {inst.address}
                    </span>
                    <span className="text-slate-400 tabular-nums w-24 shrink-0 hidden sm:inline">
                      {inst.rawHex}
                    </span>
                    <span
                      className={`font-semibold shrink-0 ${
                        wasModified ? 'text-amber-700' : isCurrent ? 'text-sky-700' : 'text-slate-900'
                      }`}
                    >
                      {shownOpcode}
                    </span>
                    <span className="text-slate-800 truncate">{shownOperands}</span>
                  </div>
                  {isCurrent && (
                    <span className="text-[11px] font-sans font-semibold text-sky-700 shrink-0">
                      ACTIVE
                    </span>
                  )}
                </div>
              );
            })}
          </div>

          {activeInst && (
            <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 text-xs text-slate-700 leading-relaxed">
              {lang === 'ar' ? activeInst.explainAr : activeInst.explainEn}
            </div>
          )}
        </div>

        {/* Right Panel: Virtual Registers + Trace */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <h3 className="text-sm font-semibold text-slate-900 mb-3">{t.registersTitle}</h3>
            <div className="grid grid-cols-2 gap-2.5">
              {Object.entries(current.regs).map(([reg, val]) => (
                <div
                  key={reg}
                  dir="ltr"
                  className="p-3 bg-slate-50 border border-slate-200 rounded-lg"
                >
                  <div className="text-[11px] font-mono text-slate-500">{reg}</div>
                  <div className="mt-1 text-xs font-mono font-semibold text-slate-900 tabular-nums truncate">
                    {val}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <h3 className="text-sm font-semibold text-slate-900 mb-3">{t.executionLogTitle}</h3>
            {current.log.length === 0 ? (
              <p className="text-xs text-slate-500">
                {lang === 'ar'
                  ? 'اضغط "خطوة للأمام" أو "تشغيل" لبدء محاكاة التنفيذ.'
                  : 'Click Step Forward or Play to trace register updates.'}
              </p>
            ) : (
              <ol className="space-y-2 text-xs font-mono text-slate-700">
                {current.log.map((entry, idx) => (
                  <li key={idx} className="p-2 bg-slate-50 border border-slate-100 rounded-md">
                    {entry}
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
