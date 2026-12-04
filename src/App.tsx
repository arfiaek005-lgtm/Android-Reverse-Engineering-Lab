import React, { useEffect, useRef, useState } from 'react';
import { Globe, Upload } from 'lucide-react';
import type { LabTab, Language, LoadedPackage } from './types/lab';
import { COPY } from './data/i18n';
import { buildSamplePackages } from './data/samples';
import { dissectBuffer, formatBytes } from './utils/binaryParser';
import { DissectorView } from './components/DissectorView';
import { DexAnatomyView } from './components/DexAnatomyView';
import { SmaliSimulatorView } from './components/SmaliSimulatorView';
import { ChallengesView } from './components/ChallengesView';

export function App() {
  const [lang, setLang] = useState<Language>('en');
  const [activeTab, setActiveTab] = useState<LabTab>('dissector');
  const [packages, setPackages] = useState<LoadedPackage[]>([]);
  const [activePkgId, setActivePkgId] = useState<string>('authvault');
  const [selectedArtifactPath, setSelectedArtifactPath] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const t = COPY[lang];

  useEffect(() => {
    let mounted = true;
    buildSamplePackages()
      .then((built) => {
        if (!mounted) return;
        setPackages(built);
        if (built[0]) {
          setActivePkgId(built[0].id);
          setSelectedArtifactPath(built[0].artifacts[0]?.path || '');
        }
        setLoading(false);
      })
      .catch(() => {
        if (!mounted) return;
        setUploadError('Failed to initialize built-in binary samples.');
        setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const activePackage = packages.find((p) => p.id === activePkgId) || packages[0];

  const handleSelectPackage = (pkg: LoadedPackage) => {
    setActivePkgId(pkg.id);
    setSelectedArtifactPath(pkg.artifacts[0]?.path || '');
    setUploadError(null);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    try {
      const buffer = await file.arrayBuffer();
      const dissected = await dissectBuffer(file.name, buffer, {
        isUserUploaded: true,
      });
      setPackages((prev) => [dissected, ...prev.filter((p) => p.id !== dissected.id)]);
      setActivePkgId(dissected.id);
      setSelectedArtifactPath(dissected.artifacts[0]?.path || '');
      setActiveTab('dissector');
    } catch {
      setUploadError(
        lang === 'ar'
          ? `تعذر تحليل الملف "${file.name}". تأكد من أنه بصيغة APK أو DEX أو ELF أو ZIP صالحة.`
          : `Could not parse "${file.name}". Ensure it is a valid APK, DEX, ELF, or ZIP binary.`
      );
    } finally {
      e.target.value = '';
    }
  };

  const handleJumpToSample = (sampleFileName: string) => {
    const found = packages.find((p) => p.fileName === sampleFileName);
    if (found) {
      handleSelectPackage(found);
      setActiveTab('dissector');
    }
  };

  return (
    <div dir={lang === 'ar' ? 'rtl' : 'ltr'} className="min-h-screen bg-slate-50 text-slate-900">
      {/* Three-Zone Top Bar Contract */}
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-[1440px] mx-auto px-6 py-4 flex items-center justify-between gap-8">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('dissector');
            }}
            className="text-base sm:text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            {t.brand}
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            {(
              [
                ['dissector', t.navDissector],
                ['dex-anatomy', t.navDexAnatomy],
                ['smali-sim', t.navSmaliSim],
                ['challenges', t.navChallenges],
              ] as const
            ).map(([tabKey, label]) => (
              <button
                key={tabKey}
                type="button"
                onClick={() => setActiveTab(tabKey)}
                className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === tabKey
                    ? 'border-sky-600 text-slate-900'
                    : 'border-transparent hover:text-slate-900 hover:border-slate-300'
                }`}
              >
                {label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <input
              ref={fileInputRef}
              type="file"
              accept=".apk,.dex,.so,.zip,.bin,.xml"
              onChange={handleFileUpload}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-sky-600 hover:bg-sky-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>{t.uploadBtn}</span>
            </button>
          </div>
        </div>

        {/* Mobile navigation row */}
        <div className="md:hidden border-t border-slate-100 px-4 py-2 flex items-center gap-4 overflow-x-auto text-xs font-medium text-slate-600">
          {(
            [
              ['dissector', t.navDissector],
              ['dex-anatomy', t.navDexAnatomy],
              ['smali-sim', t.navSmaliSim],
              ['challenges', t.navChallenges],
            ] as const
          ).map(([tabKey, label]) => (
            <button
              key={tabKey}
              type="button"
              onClick={() => setActiveTab(tabKey)}
              className={`py-1 whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === tabKey ? 'text-sky-700 font-semibold' : 'text-slate-600'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </header>

      <main className="max-w-[1440px] mx-auto px-6 py-8 space-y-6">
        {/* Intro + Workspace Toolbar */}
        <section className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-6 border-b border-slate-200">
          <p className="text-sm text-slate-600 max-w-3xl leading-relaxed">{t.subtitle}</p>

          <div className="flex flex-wrap items-center gap-3">
            {activeTab === 'dissector' && packages.length > 0 && (
              <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg overflow-x-auto">
                {packages.map((pkg) => (
                  <button
                    key={pkg.id}
                    type="button"
                    onClick={() => handleSelectPackage(pkg)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      pkg.id === activePkgId
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <span dir="ltr" className="font-mono">
                      {pkg.fileName}
                    </span>
                    <span className="mx-1.5 text-slate-400" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-slate-500 tabular-nums">
                      {formatBytes(pkg.totalSize)}
                    </span>
                  </button>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={() => setLang((prev) => (prev === 'en' ? 'ar' : 'en'))}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white border border-slate-200 hover:border-slate-300 text-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Globe className="w-3.5 h-3.5 text-slate-500" />
              <span>{t.langToggle}</span>
            </button>
          </div>
        </section>

        {uploadError && (
          <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-xs font-medium text-red-900">
            {uploadError}
          </div>
        )}

        {loading ? (
          <div className="bg-white border border-slate-200 rounded-xl p-12 text-center text-sm text-slate-500">
            Loading educational binary workspace...
          </div>
        ) : (
          <>
            {activeTab === 'dissector' && activePackage && (
              <DissectorView
                lang={lang}
                pkg={activePackage}
                selectedArtifactPath={selectedArtifactPath}
                onSelectArtifact={setSelectedArtifactPath}
              />
            )}
            {activeTab === 'dex-anatomy' && <DexAnatomyView lang={lang} />}
            {activeTab === 'smali-sim' && <SmaliSimulatorView lang={lang} />}
            {activeTab === 'challenges' && (
              <ChallengesView lang={lang} onJumpToSample={handleJumpToSample} />
            )}
          </>
        )}
      </main>
    </div>
  );
}

export default App;
