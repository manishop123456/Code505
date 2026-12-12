import React, { useMemo, useState } from 'react';
import { AlertTriangle, Check, Search, X } from 'lucide-react';
import { CATEGORY_THEME, STREAM_THEME } from '../components/categoryStyles';
import { DisposalRule, SwmStream } from '../types';

interface SortingGuideScreenProps {
  rules: DisposalRule[];
  isLoading: boolean;
}

const STREAMS: SwmStream[] = ['WET', 'DRY', 'SANITARY', 'SPECIAL CARE'];

export const SortingGuideScreen: React.FC<SortingGuideScreenProps> = ({
  rules,
  isLoading,
}) => {
  const [search, setSearch] = useState('');
  const [selectedStream, setSelectedStream] = useState<'ALL' | SwmStream>('ALL');
  const [verificationFilter, setVerificationFilter] = useState<
    'ALL' | 'ALIGNED' | 'UNVERIFIED'
  >('ALL');

  const unverifiedCount = rules.filter((r) => r.needs_verification).length;
  const verifiedCount = rules.length - unverifiedCount;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rules.filter((rule) => {
      const streamOk = selectedStream === 'ALL' || rule.stream === selectedStream;
      const verOk =
        verificationFilter === 'ALL'
          ? true
          : verificationFilter === 'UNVERIFIED'
            ? rule.needs_verification
            : !rule.needs_verification;
      const textOk =
        !q ||
        rule.material.toLowerCase().includes(q) ||
        rule.bin.toLowerCase().includes(q) ||
        rule.aliases.some((a) => a.toLowerCase().includes(q)) ||
        rule.stream.toLowerCase().includes(q);
      return streamOk && verOk && textOk;
    });
  }, [rules, search, selectedStream, verificationFilter]);

  return (
    <div className="space-y-6">
      <div className="space-y-2 pb-6 border-b border-white/10">
        <div className="flex flex-wrap items-center gap-x-2 text-xs text-[#8FA895]">
          <span>DISPOSAL GUIDE</span>
          <span aria-hidden="true">·</span>
          <span>SWM RULES 2026 FRAMEWORK</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums text-zinc-400">
            {rules.length} Mumbai rules ({unverifiedCount} marked unverified)
          </span>
        </div>
        <h1
          className="text-2xl sm:text-3xl font-semibold tracking-tight text-white"
          style={{ letterSpacing: '-0.03em' }}
        >
          Disposal Guide & Material Knowledge Centre
        </h1>
        <p className="text-sm text-zinc-400 max-w-3xl">
          Search 29 Mumbai household disposal rules across four SWM waste streams.
          Rules requiring local ward-level verification display an explicit{' '}
          <strong className="text-amber-300">UNVERIFIED — GENERAL GUIDANCE</strong>{' '}
          label.
        </p>
      </div>

      {/* Explicit Distinction: 3 ML Image Categories vs 4 Disposal Streams */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-2xl border border-white/10 bg-[#0B0D10] p-4 space-y-2">
          <p className="text-[11px] font-medium tracking-[0.14em] text-zinc-400">
            COMPUTER VISION MODEL · 3 IMAGE CATEGORIES
          </p>
          <p className="text-xs text-zinc-300 leading-relaxed">
            MobileNetV3-Large classifies photographs into three visual classes:{' '}
            <span className="text-[#6FBF73] font-medium">Organic</span>,{' '}
            <span className="text-[#4FA8D8] font-medium">Recyclable</span>, and{' '}
            <span className="text-[#D97757] font-medium">Non-Recyclable</span>.
          </p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-[#0B0D10] p-4 space-y-2">
          <p className="text-[11px] font-medium tracking-[0.14em] text-[#8FA895]">
            HOUSEHOLD DISPOSAL GUIDANCE · 4 WASTE STREAMS
          </p>
          <p className="text-xs text-zinc-300 leading-relaxed">
            Practical disposal routes items into four distinct streams:{' '}
            <span className="text-[#6FBF73] font-medium">Wet</span>,{' '}
            <span className="text-[#4FA8D8] font-medium">Dry</span>,{' '}
            <span className="text-[#D97757] font-medium">Sanitary</span>, and{' '}
            <span className="text-amber-300 font-medium">Special Care</span>.
          </p>
        </div>
      </div>

      {/* 4 Disposal Streams */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {STREAMS.map((stream) => {
          const meta = STREAM_THEME[stream];
          const count = rules.filter((r) => r.stream === stream).length;
          const active = selectedStream === stream;
          return (
            <button
              key={stream}
              type="button"
              onClick={() => setSelectedStream(active ? 'ALL' : stream)}
              className={`p-4 rounded-xl border text-left transition-colors cursor-pointer ${
                active
                  ? `${meta.borderClass} bg-white/[0.08]`
                  : 'border-white/10 bg-[#0B0D10] hover:bg-white/[0.04]'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className={`text-sm font-semibold ${meta.textClass}`}>
                  {meta.title}
                </span>
                <span className="text-xs text-zinc-400 tabular-nums">
                  {count} rules
                </span>
              </div>
              <p className="text-xs text-zinc-400 mt-1.5 leading-relaxed">
                {meta.subtitle}
              </p>
            </button>
          );
        })}
      </div>

      {/* Search & Verification Filter */}
      <div className="flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search disposal rules"
                placeholder="Search materials (e.g. coffee grounds, PET bottles, pizza box, batteries)…"
            className="w-full rounded-xl border border-white/15 bg-[#0B0D10] pl-10 pr-4 py-2.5 text-sm text-white placeholder:text-zinc-400 focus:outline-none focus:border-white/35"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'ALL', label: 'All Rules' },
              { id: 'ALIGNED', label: `Verified (${verifiedCount})` },
              { id: 'UNVERIFIED', label: `Unverified (${unverifiedCount})` },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setVerificationFilter(f.id)}
              className={`px-3 py-2 rounded-xl text-xs font-medium border transition-colors whitespace-nowrap cursor-pointer ${
                verificationFilter === f.id
                  ? 'bg-white text-black border-white'
                  : 'border-white/10 bg-[#0B0D10] text-zinc-400 hover:text-white'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="h-44 rounded-2xl border border-white/10 bg-[#0B0D10] animate-pulse"
            />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-white/15 bg-[#0B0D10] p-10 text-center text-sm text-zinc-400">
          No sorting rules match your search and stream filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((rule) => {
            const catTheme = CATEGORY_THEME[rule.category];
            const streamMeta = STREAM_THEME[rule.stream];
            return (
              <article
                key={rule.id}
                className="rounded-2xl border border-white/10 bg-[#0B0D10] p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2">
                      <span className={`font-semibold ${streamMeta.textClass}`}>
                        {rule.stream}
                      </span>
                      <span aria-hidden="true" className="text-zinc-400">
                        ·
                      </span>
                      <span className={catTheme.textClass}>{catTheme.label}</span>
                    </div>

                    {rule.needs_verification ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-300">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        UNVERIFIED — GENERAL GUIDANCE
                      </span>
                    ) : (
                      <span className="text-[11px] font-medium text-[#6FBF73]">
                        Report-Aligned
                      </span>
                    )}
                  </div>

                  <h2 className="text-base font-semibold text-white">
                    {rule.material}
                  </h2>

                  <p className="text-xs sm:text-sm text-zinc-200 leading-relaxed">
                    Bin: {rule.bin}
                  </p>

                  {rule.prep_steps.length > 0 && (
                    <div className="pt-2 border-t border-white/10 space-y-1">
                      <p className="text-[11px] font-medium text-zinc-400">
                        Preparation & Cleaning Instructions
                      </p>
                      <ul className="space-y-1 text-xs text-zinc-300">
                        {rule.prep_steps.map((step, i) => (
                          <li key={i} className="flex items-start gap-2">
                            <span className="font-mono text-zinc-400">
                              0{i + 1}.
                            </span>
                            <span>{step}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {(rule.dos.length > 0 || rule.donts.length > 0) && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-white/10 text-xs">
                      <div className="space-y-1">
                        <p className="text-[#6FBF73] font-medium">Do</p>
                        {rule.dos.map((d, i) => (
                          <p
                            key={i}
                            className="text-zinc-300 flex items-start gap-1.5"
                          >
                            <Check className="w-3.5 h-3.5 text-[#6FBF73] shrink-0 mt-0.5" />
                            <span>{d}</span>
                          </p>
                        ))}
                      </div>
                      <div className="space-y-1">
                        <p className="text-[#D97757] font-medium">Don’t</p>
                        {rule.donts.map((d, i) => (
                          <p
                            key={i}
                            className="text-zinc-300 flex items-start gap-1.5"
                          >
                            <X className="w-3.5 h-3.5 text-[#D97757] shrink-0 mt-0.5" />
                            <span>{d}</span>
                          </p>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-white/10 text-[11px] text-zinc-400">
                  Source: {rule.source}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
