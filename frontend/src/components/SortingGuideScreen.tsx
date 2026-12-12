import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  Info,
  Leaf,
  Recycle,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { CATEGORY_META, MATERIAL_GUIDE_ITEMS } from '../data/mockData';
import { VerificationStatus, WasteCategory } from '../types';

interface SortingGuideScreenProps {
  showVerificationBadges: boolean;
}

type CategoryFilter = 'ALL' | WasteCategory;
type VerificationFilter = 'ALL' | VerificationStatus;

export const SortingGuideScreen: React.FC<SortingGuideScreenProps> = ({
  showVerificationBadges,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('ALL');
  const [verificationFilter, setVerificationFilter] =
    useState<VerificationFilter>('ALL');

  const filteredMaterials = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return MATERIAL_GUIDE_ITEMS.filter((item) => {
      if (categoryFilter !== 'ALL' && item.category !== categoryFilter) {
        return false;
      }
      if (
        verificationFilter !== 'ALL' &&
        item.verificationStatus !== verificationFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.commonExamples.toLowerCase().includes(q) ||
        item.disposalRecommendation.toLowerCase().includes(q) ||
        item.contaminationTip.toLowerCase().includes(q)
      );
    });
  }, [searchQuery, categoryFilter, verificationFilter]);

  return (
    <section aria-labelledby="guide-heading" className="space-y-6">
      {/* Page Header */}
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#9CB3A6]">
          <span className="text-emerald-400 font-medium">Material Intelligence</span>
          <span aria-hidden="true">·</span>
          <span>Mumbai project-report sorting reference</span>
        </div>
        <h1
          id="guide-heading"
          className="font-display text-2xl sm:text-3xl font-medium tracking-tight text-[#F4F3EE] [text-wrap:balance]"
        >
          Sorting guide &amp; contamination prevention
        </h1>
      </div>

      {/* Mandatory Dataset & Mumbai Verification Transparency Banner */}
      <div className="surface-panel rounded-2xl p-4 sm:p-5 flex items-start gap-3.5">
        <Info className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
        <div className="space-y-1.5 text-xs sm:text-sm text-[#B7C9BF] leading-relaxed">
          <p>
            <span className="text-[#F4F3EE] font-semibold">
              Dataset &amp; Mumbai Rules Transparency:{' '}
            </span>
            The supplied original ML dataset contains{' '}
            <span className="text-emerald-300 font-medium">Organic</span> and{' '}
            <span className="text-sky-300 font-medium">Recyclable</span> classes; the
            third <span className="text-amber-300 font-medium">Non-Recyclable</span>{' '}
            class is being sourced separately and is not presented as a completed trained
            three-class model.
          </p>
          <p className="text-xs text-[#9CB3A6]">
            Disposal instructions below derive from the Mumbai rules summarized in our
            project report. Entries marked{' '}
            <span className="text-amber-300 font-medium">Pending BMC Verification</span>{' '}
            require local ward or society confirmation—no official BMC bylaws have been
            invented.
          </p>
        </div>
      </div>

      {/* Search & Interactive Filters */}
      <div className="surface-panel rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#7D9387] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search materials, wrappers, bottles, peels, glass…"
              aria-label="Search sorting guide"
              className="w-full min-h-[44px] pl-10 pr-4 rounded-xl bg-[#080D0B] border border-white/[0.09] focus:border-emerald-400/50 text-sm text-[#F4F3EE] placeholder:text-[#698074] focus:outline-none transition-colors"
            />
          </div>

          {/* Verification Status Filter */}
          <div
            role="tablist"
            aria-label="Filter by verification status"
            className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#080D0B] border border-white/[0.08] self-start md:self-auto"
          >
            {(
              [
                { id: 'ALL', label: 'All Status' },
                { id: 'verified', label: 'Verified' },
                { id: 'pending_verification', label: 'Needs Verification' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                role="tab"
                type="button"
                aria-selected={verificationFilter === opt.id}
                onClick={() => setVerificationFilter(opt.id)}
                className={`min-h-[36px] px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  verificationFilter === opt.id
                    ? 'bg-white/[0.11] text-[#F4F3EE]'
                    : 'text-[#9CB3A6] hover:text-[#F4F3EE]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label="Filter by waste category"
            className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#080D0B] border border-white/[0.08]"
          >
            {(
              [
                { id: 'ALL', label: 'All Materials' },
                { id: 'ORGANIC', label: 'Organic' },
                { id: 'RECYCLABLE', label: 'Recyclable' },
                { id: 'NON-RECYCLABLE', label: 'Non-Recyclable' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                role="tab"
                type="button"
                aria-selected={categoryFilter === tab.id}
                onClick={() => setCategoryFilter(tab.id)}
                className={`min-h-[36px] px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  categoryFilter === tab.id
                    ? 'bg-emerald-500/18 text-emerald-200'
                    : 'text-[#9CB3A6] hover:text-[#F4F3EE]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <span className="font-mono-tabular text-xs text-[#7D9387]">
            {filteredMaterials.length} of {MATERIAL_GUIDE_ITEMS.length} materials
          </span>
        </div>
      </div>

      {/* Materials Directory */}
      {filteredMaterials.length === 0 ? (
        <div className="surface-panel rounded-2xl p-10 text-center space-y-3">
          <p className="font-display text-lg font-medium text-[#F4F3EE]">
            No matching materials found
          </p>
          <p className="text-xs sm:text-sm text-[#9CB3A6] max-w-sm mx-auto">
            Try clearing your search query or switching category and verification filters.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setCategoryFilter('ALL');
              setVerificationFilter('ALL');
            }}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] border border-white/[0.1] text-xs font-medium text-[#F4F3EE]"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredMaterials.map((item) => {
            const meta = CATEGORY_META[item.category];
            const Icon =
              item.category === 'ORGANIC'
                ? Leaf
                : item.category === 'RECYCLABLE'
                  ? Recycle
                  : Trash2;
            const isVerified = item.verificationStatus === 'verified';

            return (
              <article
                key={item.id}
                className="surface-panel rounded-2xl overflow-hidden"
              >
                {/* Material Header */}
                <div className="p-5 sm:p-6 border-b border-white/[0.07] flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                      <span
                        className={`inline-flex items-center gap-1.5 font-semibold ${meta.textClass}`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        {meta.label}
                      </span>
                      <span aria-hidden="true" className="text-white/20">
                        ·
                      </span>
                      <span className="text-[#D9E2DC]">
                        {item.disposalRecommendation}
                      </span>
                    </div>

                    <h2 className="font-display text-lg sm:text-xl font-medium text-[#F4F3EE]">
                      {item.name}
                    </h2>
                    <p className="text-xs text-[#9CB3A6]">
                      Examples: {item.commonExamples}
                    </p>
                  </div>

                  {showVerificationBadges && (
                    <div className="shrink-0 flex items-center gap-1.5 text-xs font-medium">
                      {isVerified ? (
                        <span className="inline-flex items-center gap-1.5 text-emerald-400">
                          <ShieldCheck className="w-4 h-4" />
                          Verified (Report Guidance)
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-amber-300">
                          <ShieldAlert className="w-4 h-4" />
                          Pending BMC Verification
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {/* Preparation, Cleaning & Separation Grid */}
                <div className="p-5 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
                  {/* Left: Prep Checklist + Cleaning + Separation */}
                  <div className="lg:col-span-6 space-y-4">
                    <div>
                      <h3 className="text-xs font-semibold text-[#F4F3EE] mb-2">
                        Preparation Checklist
                      </h3>
                      <ol className="space-y-1.5">
                        {item.preparationChecklist.map((step, idx) => (
                          <li
                            key={idx}
                            className="flex items-start gap-2.5 text-xs sm:text-sm text-[#D9E2DC] leading-relaxed"
                          >
                            <span className="font-mono-tabular text-xs text-[#7D9387] mt-0.5 shrink-0">
                              0{idx + 1}.
                            </span>
                            <span>{step}</span>
                          </li>
                        ))}
                      </ol>
                    </div>

                    <div className="pt-3 border-t border-white/[0.06] grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      <div>
                        <p className="font-medium text-[#F4F3EE]">Cleaning</p>
                        <p className="text-[#9CB3A6] mt-0.5 leading-relaxed">
                          {item.cleaningNote}
                        </p>
                      </div>
                      <div>
                        <p className="font-medium text-[#F4F3EE]">Separation</p>
                        <p className="text-[#9CB3A6] mt-0.5 leading-relaxed">
                          {item.separationNote}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Right: Do / Don't + Contamination Tip */}
                  <div className="lg:col-span-6 space-y-4 lg:border-l lg:border-white/[0.07] lg:pl-6">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <h3 className="text-xs font-semibold text-emerald-400">Do</h3>
                        <ul className="space-y-1.5">
                          {item.dos.map((d, idx) => (
                            <li
                              key={idx}
                              className="flex items-start gap-2 text-xs text-[#D9E2DC] leading-relaxed"
                            >
                              <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                              <span>{d}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div className="space-y-2">
                        <h3 className="text-xs font-semibold text-amber-300">Don&apos;t</h3>
                        <ul className="space-y-1.5">
                          {item.donts.map((d, idx) => (
                            <li
                              key={idx}
                              className="flex items-start gap-2 text-xs text-[#D9E2DC] leading-relaxed"
                            >
                              <X className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                              <span>{d}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-white/[0.06] space-y-1.5">
                      <div className="flex items-start gap-2 text-xs text-[#9CB3A6] leading-relaxed">
                        <AlertCircle className="w-3.5 h-3.5 text-sky-400 shrink-0 mt-0.5" />
                        <p>
                          <span className="text-[#F4F3EE] font-medium">
                            Contamination prevention:{' '}
                          </span>
                          {item.contaminationTip}
                        </p>
                      </div>
                      <p className="text-[11px] text-[#7D9387] pl-5.5">
                        {item.verificationNote}
                      </p>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
};
