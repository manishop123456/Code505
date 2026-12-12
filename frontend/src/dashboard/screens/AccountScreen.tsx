import React, { useState } from 'react';
import { Check, Copy, Globe, ShieldCheck } from 'lucide-react';
import { AnimatedNumber } from '../../components/AnimatedNumber';
import {
  DashboardPreferences,
  StationRank,
  SupportedLanguage,
  UserStationProfile,
} from '../types';

interface AccountScreenProps {
  profile: UserStationProfile | null;
  deviceId: string;
  preferences: DashboardPreferences;
  onUpdatePreferences: (patch: Partial<DashboardPreferences>) => void;
}

const RANK_TIERS: { rank: StationRank; description: string }[] = [
  { rank: 'ROOKIE', description: 'Starting station operative' },
  { rank: 'OPERATIVE', description: 'Consistent segregated disposals' },
  { rank: 'GUARDIAN', description: 'Sustained high-diversion stewardship' },
];

export const AccountScreen: React.FC<AccountScreenProps> = ({
  profile,
  deviceId,
  preferences,
  onUpdatePreferences,
}) => {
  const [copied, setCopied] = useState(false);

  const activeRank: StationRank = profile?.rank ?? 'ROOKIE';
  const itemsLogged = profile?.items_logged ?? 0;
  const streakDays = profile?.streak_days ?? 0;
  const totalScans = profile?.total_scans ?? 0;
  const diversionPct = Number(((profile?.diversion_rate ?? 0) * 100).toFixed(1));

  const handleCopyId = async () => {
    try {
      await navigator.clipboard.writeText(deviceId);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard permissions
    }
  };

  return (
    <div className="space-y-8">
      <div className="space-y-2 pb-6 border-b border-white/10">
        <p className="text-xs text-[#8FA895]">MY STATION · ANONYMOUS ACCOUNT</p>
        <h1
          className="text-2xl sm:text-3xl font-semibold tracking-tight text-white"
          style={{ letterSpacing: '-0.03em' }}
        >
          Station Profile & Preferences
        </h1>
        <p className="text-sm text-zinc-400 max-w-2xl">
          Your activity is associated with an anonymous device identifier. No email
          address, password, or personal identity is required.
        </p>
      </div>

      {/* Rank, Logged Items, Streak */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 tabular-nums">
        <div className="rounded-2xl border border-[#6FBF73]/30 bg-[#0B0D10] p-6 space-y-1.5">
          <p className="text-xs text-[#6FBF73]">Current Rank</p>
          <p className="text-3xl font-semibold text-white tracking-tight">
            {activeRank}
          </p>
          <p className="text-xs text-zinc-400">ReChakra rank</p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#0B0D10] p-6 space-y-1.5">
          <p className="text-xs text-zinc-400">Items Logged</p>
          <p className="text-3xl font-semibold text-white">
            <AnimatedNumber value={itemsLogged} />
          </p>
          <p className="text-xs text-zinc-400">
            Confirmed across {totalScans} total classifications
          </p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#0B0D10] p-6 space-y-1.5">
          <p className="text-xs text-zinc-400">Active Streak</p>
          <p className="text-3xl font-semibold text-[#4FA8D8]">
            <AnimatedNumber value={streakDays} suffix=" days" />
          </p>
          <p className="text-xs text-zinc-400">
            Diversion rate: {diversionPct}%
          </p>
        </div>
      </div>

      {/* Rank Tiers */}
      <section className="rounded-2xl border border-white/10 bg-[#0B0D10] p-6 space-y-4">
        <div>
          <p className="text-[11px] font-medium tracking-[0.14em] text-zinc-400">
            PROGRESSION
          </p>
          <h2 className="text-lg font-medium text-white mt-0.5">Station Ranks</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {RANK_TIERS.map((tier, idx) => {
            const isCurrent = tier.rank === activeRank;
            return (
              <div
                key={tier.rank}
                className={`rounded-xl border p-4 space-y-1 ${
                  isCurrent
                    ? 'border-[#6FBF73]/40 bg-[#6FBF73]/10'
                    : 'border-white/10 bg-black/40'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`text-sm font-semibold ${
                      isCurrent ? 'text-[#6FBF73]' : 'text-zinc-300'
                    }`}
                  >
                    0{idx + 1}. {tier.rank}
                  </span>
                  {isCurrent && (
                    <span className="text-[11px] text-[#6FBF73] font-medium">
                      Active
                    </span>
                  )}
                </div>
                <p className="text-xs text-zinc-400">{tier.description}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Anonymous Identity + Preferences */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-6 rounded-2xl border border-white/10 bg-[#0B0D10] p-6 space-y-4">
          <div className="flex items-center gap-2 text-[#6FBF73]">
            <ShieldCheck className="w-4 h-4" />
            <p className="text-xs font-medium tracking-wider">
              ANONYMOUS DEVICE IDENTITY
            </p>
          </div>

          <div className="rounded-xl border border-white/10 bg-black/50 p-4 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[11px] text-zinc-500">Device Identifier</p>
              <p className="text-xs sm:text-sm font-mono text-white truncate mt-0.5">
                {deviceId}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleCopyId()}
              className="px-3 py-1.5 rounded-lg border border-white/15 text-xs text-zinc-200 hover:bg-white/10 inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#6FBF73]" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  Copy
                </>
              )}
            </button>
          </div>

          <p className="text-xs text-zinc-300 leading-relaxed">
            Your activity is associated with an anonymous device identifier stored
            locally on this device, keeping your sustainability history private
            without requiring email or password registration.
          </p>

          <div className="pt-3 border-t border-white/10 grid grid-cols-3 gap-3 text-xs tabular-nums">
            <div>
              <p className="text-[#6FBF73]">Organic</p>
              <p className="text-white text-base font-medium mt-0.5">
                {profile?.organic_count ?? 0}
              </p>
            </div>
            <div>
              <p className="text-[#4FA8D8]">Recyclable</p>
              <p className="text-white text-base font-medium mt-0.5">
                {profile?.recyclable_count ?? 0}
              </p>
            </div>
            <div>
              <p className="text-[#D97757]">Non-Recyclable</p>
              <p className="text-white text-base font-medium mt-0.5">
                {profile?.non_recyclable_count ?? 0}
              </p>
            </div>
          </div>
        </section>

        <section className="lg:col-span-6 rounded-2xl border border-white/10 bg-[#0B0D10] p-6 space-y-5">
          <div>
            <p className="text-[11px] font-medium tracking-[0.14em] text-zinc-400">
              APPLICATION PREFERENCES
            </p>
            <h2 className="text-lg font-medium text-white mt-0.5">
              Language & Display
            </h2>
          </div>

          <div className="space-y-2">
            <label className="text-xs text-zinc-400 flex items-center gap-1.5">
              <Globe className="w-3.5 h-3.5" />
              Assistant Language
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { code: 'en', label: 'English' },
                  { code: 'hi', label: 'हिन्दी' },
                  { code: 'mr', label: 'मराठी' },
                ] as { code: SupportedLanguage; label: string }[]
              ).map((lang) => (
                <button
                  key={lang.code}
                  type="button"
                  onClick={() => onUpdatePreferences({ language: lang.code })}
                  className={`py-2.5 px-3 rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
                    preferences.language === lang.code
                      ? 'bg-white text-black border-white'
                      : 'border-white/10 bg-black/40 text-zinc-300 hover:text-white'
                  }`}
                >
                  {lang.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3 pt-2 border-t border-white/10">
            <label className="flex items-center justify-between gap-4 text-sm cursor-pointer">
              <div>
                <p className="text-white font-medium">Compact Table Density</p>
                <p className="text-xs text-zinc-400">
                  Tighter row spacing across reports and scan history
                </p>
              </div>
              <input
                type="checkbox"
                checked={preferences.compactDensity}
                onChange={(e) =>
                  onUpdatePreferences({ compactDensity: e.target.checked })
                }
                className="w-4 h-4 accent-[#6FBF73]"
              />
            </label>

            <label className="flex items-center justify-between gap-4 text-sm cursor-pointer">
              <div>
                <p className="text-white font-medium">Presenter mode</p>
                <p className="text-xs text-zinc-400">
                  Larger text and no dev badges. Every honesty label stays.
                </p>
              </div>
              <input
                type="checkbox"
                checked={preferences.presenterMode}
                onChange={(e) => onUpdatePreferences({ presenterMode: e.target.checked })}
                className="w-4 h-4 accent-[#6FBF73]"
              />
            </label>

            <label className="flex items-center justify-between gap-4 text-sm cursor-pointer">
              <div>
                <p className="text-white font-medium">Show Confidence Bars</p>
                <p className="text-xs text-zinc-400">
                  Display top-three probability bars on Smart Scan results
                </p>
              </div>
              <input
                type="checkbox"
                checked={preferences.showConfidenceBars}
                onChange={(e) =>
                  onUpdatePreferences({ showConfidenceBars: e.target.checked })
                }
                className="w-4 h-4 accent-[#6FBF73]"
              />
            </label>
          </div>
        </section>
      </div>
    </div>
  );
};
