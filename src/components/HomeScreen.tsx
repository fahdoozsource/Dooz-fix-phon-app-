import React, { useState } from 'react';
import { ArrowRight, Check, Cpu, Smartphone, Wrench } from 'lucide-react';
import { FAULT_CATEGORIES, PHONE_CATALOG } from '../lib/deviceCatalog';
import heroImg from '../assets/images/diagnostic_workbench_hero_1796510388380.jpg';
import { FAULT_I18N, UI_STRINGS } from '../lib/i18n';
import type { AppLanguage, DeviceSelection, FaultCategory, VerifiedFixRecord } from '../types';

interface HomeScreenProps {
  lang: AppLanguage;
  initialSelection: DeviceSelection;
  verifiedFixes: VerifiedFixRecord[];
  totalResolvedCases: number;
  onStartDiagnosis: (selection: DeviceSelection) => void;
  onOpenKnowledge: () => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  lang,
  initialSelection,
  verifiedFixes,
  totalResolvedCases,
  onStartDiagnosis,
  onOpenKnowledge,
}) => {
  const t = UI_STRINGS[lang].home;
  const faultLabels = FAULT_I18N[lang];

  const [brand, setBrand] = useState(initialSelection.brand || 'Apple');
  const [model, setModel] = useState(initialSelection.model || 'iPhone 14 Pro');
  const [customModel, setCustomModel] = useState('');
  const [faultCategory, setFaultCategory] = useState<FaultCategory>(
    initialSelection.faultCategory || 'Power & Charging',
  );
  const [faultDescription, setFaultDescription] = useState(
    initialSelection.faultDescription || '',
  );
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const selectedBrandEntry =
    PHONE_CATALOG.find((entry) => entry.brand === brand) || PHONE_CATALOG[0];
  const activeModels = selectedBrandEntry.models;
  const activeFaultMeta = faultLabels[faultCategory];

  const effectiveModel =
    brand === 'Other' || model === 'Custom Model'
      ? customModel.trim() || 'Custom Smartphone'
      : model;

  const matchingMemoryCount = verifiedFixes.filter(
    (f) =>
      f.brand.toLowerCase() === brand.toLowerCase() ||
      f.faultCategory.toLowerCase() === faultCategory.toLowerCase(),
  ).length;

  const handleSelectBrand = (nextBrand: string) => {
    setBrand(nextBrand);
    const entry = PHONE_CATALOG.find((item) => item.brand === nextBrand);
    if (entry && entry.models.length > 0) {
      setModel(entry.models[0]);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedFault =
      faultDescription.trim() || activeFaultMeta.presets[0] || activeFaultMeta.label;
    onStartDiagnosis({
      brand,
      model: effectiveModel,
      faultCategory,
      faultDescription: cleanedFault,
    });
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
      {/* Main column: Compact Glassmorphic Device & Fault Intake */}
      <form
        onSubmit={handleSubmit}
        className="lg:col-span-7 glass-panel rounded-2xl p-4 sm:p-5 space-y-4"
      >
        <div>
          <p className="text-xs font-medium text-sky-400 mb-1">{t.stepKicker}</p>
          <h1 className="font-display text-xl sm:text-2xl font-bold text-white tracking-tight text-balance">
            {t.heroTitle}
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 mt-1.5 leading-relaxed">{t.heroDesc}</p>
        </div>

        {/* Brand Selection */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-xs sm:text-sm font-semibold text-slate-100">
              {t.brandLabel}
            </label>
            <span className="text-xs text-slate-400 font-mono-tabular">
              {t.manufacturersCount(PHONE_CATALOG.length)}
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {PHONE_CATALOG.map((item) => {
              const selected = item.brand === brand;
              return (
                <button
                  key={item.brand}
                  type="button"
                  onClick={() => handleSelectBrand(item.brand)}
                  className={`min-h-[44px] px-3 py-2 rounded-xl text-xs sm:text-sm font-medium border transition-colors flex items-center justify-between whitespace-nowrap ${
                    selected
                      ? 'bg-gradient-to-r from-blue-600/90 to-sky-500/90 border-sky-400/50 text-white shadow-md shadow-blue-950/50'
                      : 'bg-white/5 border-white/10 text-slate-200 hover:bg-white/10'
                  }`}
                >
                  <span className="truncate">{item.brand}</span>
                  {selected && <Check className="w-3.5 h-3.5 shrink-0 ms-1" />}
                </button>
              );
            })}
          </div>
        </div>

        {/* Model Selection */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label
              htmlFor="phone-model-select"
              className="text-xs sm:text-sm font-semibold text-slate-100"
            >
              {t.modelLabel}
            </label>
            <span className="text-xs text-slate-400">{brand}</span>
          </div>
          <select
            id="phone-model-select"
            value={model}
            onChange={(e) => setModel(e.target.value)}
            className="w-full min-h-[46px] px-3.5 py-2 rounded-xl bg-slate-950/70 border border-white/10 text-sm font-medium text-white focus:outline-none focus:ring-2 focus:ring-sky-400/70"
          >
            {activeModels.map((m) => (
              <option key={m} value={m} className="bg-slate-900 text-white">
                {m}
              </option>
            ))}
            {brand !== 'Other' && (
              <option value="Custom Model" className="bg-slate-900 text-white">
                {t.customModelOption}
              </option>
            )}
          </select>

          {(brand === 'Other' || model === 'Custom Model') && (
            <input
              type="text"
              value={customModel}
              onChange={(e) => setCustomModel(e.target.value)}
              placeholder={t.customModelPlaceholder}
              maxLength={90}
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-slate-950/70 border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-sky-400/70"
            />
          )}
        </div>

        {/* Fault Category */}
        <div className="space-y-2">
          <label className="block text-xs sm:text-sm font-semibold text-slate-100">
            {t.faultSubsystemLabel}
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {FAULT_CATEGORIES.map((item) => {
              const selected = item.category === faultCategory;
              const loc = faultLabels[item.category];
              return (
                <button
                  key={item.category}
                  type="button"
                  onClick={() => setFaultCategory(item.category)}
                  className={`min-h-[50px] px-3.5 py-2 rounded-xl text-start border transition-colors ${
                    selected
                      ? 'bg-sky-500/15 border-sky-400/50 text-white'
                      : 'bg-white/[0.04] border-white/10 text-slate-300 hover:bg-white/[0.08]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs sm:text-sm font-semibold text-white truncate">
                      {loc.label}
                    </span>
                    {selected && <Check className="w-3.5 h-3.5 text-sky-400 shrink-0" />}
                  </div>
                  <p className="text-[11px] text-slate-400 mt-0.5 line-clamp-1">{loc.summary}</p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Specific Fault Description */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="fault-description"
              className="text-xs sm:text-sm font-semibold text-slate-100"
            >
              {t.specifyFaultLabel}
            </label>
            <span className="text-[11px] text-slate-400">{t.presetHint}</span>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {activeFaultMeta.presets.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setFaultDescription(preset)}
                className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-medium border text-start transition-colors ${
                  faultDescription === preset
                    ? 'bg-sky-500/20 border-sky-400/60 text-sky-100'
                    : 'bg-white/[0.04] border-white/10 text-slate-300 hover:bg-white/[0.08]'
                }`}
              >
                {preset}
              </button>
            ))}
          </div>

          <textarea
            id="fault-description"
            rows={2}
            maxLength={380}
            value={faultDescription}
            onChange={(e) => setFaultDescription(e.target.value)}
            placeholder={t.faultPlaceholder(brand, effectiveModel)}
            className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/70 border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-sky-400/70 resize-none"
          />
        </div>

        {/* Primary Gradient CTA */}
        <button
          type="submit"
          className="w-full min-h-[48px] px-5 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-sky-500 text-white text-sm font-semibold hover:from-blue-500 hover:to-sky-400 active:scale-[0.99] transition-colors shadow-lg shadow-blue-950/60 flex items-center justify-center gap-2 whitespace-nowrap"
        >
          <span>{t.startAgentBtn}</span>
          <ArrowRight className="w-4 h-4 shrink-0 rtl:rotate-180" />
        </button>
      </form>

      {/* Secondary column: Hardware Bench Preview & Firestore Memory Summary */}
      <div className="lg:col-span-5 space-y-4">
        <div className="glass-panel rounded-2xl overflow-hidden">
          <div className="aspect-video w-full bg-slate-950 relative overflow-hidden">
            {!heroImgFailed ? (
              <img
                src={heroImg}
                loading="lazy"
                decoding="async"
                alt="Smartphone hardware diagnostic workbench with multimeter probe and ESD mat"
                referrerPolicy="no-referrer"
                onError={() => setHeroImgFailed(true)}
                className="w-full h-full object-cover opacity-85"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-slate-400 bg-slate-950">
                <Smartphone className="w-8 h-8 text-slate-500" />
                <span className="text-xs font-medium">DooZ Diagnostic Workbench</span>
              </div>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-[#080D1B] via-[#080D1B]/35 to-transparent" />
          </div>

          <div className="p-4 space-y-3">
            <div>
              <h2 className="font-display text-sm sm:text-base font-semibold text-white">
                {t.workbenchTitle}
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">{t.workbenchSubtitle}</p>
            </div>

            <div className="divide-y divide-white/8 text-xs sm:text-sm">
              <div className="py-2 flex items-start gap-3">
                <Wrench className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
                <div>
                  <p className="font-medium text-slate-100">{t.feature1Title}</p>
                  <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">{t.feature1Desc}</p>
                </div>
              </div>
              <div className="py-2 flex items-start gap-3">
                <Cpu className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
                <div>
                  <p className="font-medium text-slate-100">{t.feature2Title}</p>
                  <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">{t.feature2Desc}</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Trained Knowledge Summary */}
        <div className="glass-panel rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <h3 className="font-display text-sm font-semibold text-white">{t.memoryPoolTitle}</h3>
            <button
              type="button"
              onClick={onOpenKnowledge}
              className="text-xs font-semibold text-sky-400 hover:text-sky-300 whitespace-nowrap"
            >
              {t.browsePlaybooks}
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div className="glass-subpanel rounded-xl p-3">
              <p className="text-xs text-slate-400">{t.resolvedCasesLabel}</p>
              <p className="font-mono-tabular text-xl font-semibold text-white mt-0.5">
                {totalResolvedCases}
              </p>
            </div>
            <div className="glass-subpanel rounded-xl p-3">
              <p className="text-xs text-slate-400">{t.brandMatchesLabel(brand)}</p>
              <p className="font-mono-tabular text-xl font-semibold text-sky-400 mt-0.5">
                {matchingMemoryCount}
              </p>
            </div>
          </div>
          <p className="text-xs text-slate-400 leading-relaxed">{t.memoryPoolFooter}</p>
        </div>
      </div>
    </div>
  );
};
