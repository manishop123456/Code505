import React from 'react';
import { Info, RotateCcw, Trash2 } from 'lucide-react';
import { UserPreferences } from '../types';

interface SettingsScreenProps {
  preferences: UserPreferences;
  onUpdatePreferences: (next: Partial<UserPreferences>) => void;
  historyCount: number;
  onRestoreDemoHistory: () => void;
  onClearHistory: () => void;
}

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  preferences,
  onUpdatePreferences,
  historyCount,
  onRestoreDemoHistory,
  onClearHistory,
}) => {
  return (
    <section aria-labelledby="settings-heading" className="space-y-6 max-w-4xl">
      {/* Header */}
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#9CB3A6]">
          <span className="text-emerald-400 font-medium">Workspace Settings</span>
          <span aria-hidden="true">·</span>
          <span>Local session preferences &amp; prototype transparency</span>
        </div>
        <h1
          id="settings-heading"
          className="font-display text-2xl sm:text-3xl font-medium tracking-tight text-[#F4F3EE]"
        >
          Preferences, goals &amp; model disclosures
        </h1>
      </div>

      {/* Preferences Panel */}
      <div className="surface-panel rounded-2xl divide-y divide-white/[0.07] overflow-hidden">
        {/* Toggle Engagement Features */}
        <div className="p-5 sm:p-6 flex items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-sm font-semibold text-[#F4F3EE]">
              Optional Sustainability Goals &amp; Milestones
            </h2>
            <p className="text-xs text-[#9CB3A6] leading-relaxed max-w-xl">
              Show non-intrusive personal sorting goals, example weekly challenges, and
              learning milestones on the Overview screen.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={preferences.enableEngagement}
            onClick={() =>
              onUpdatePreferences({
                enableEngagement: !preferences.enableEngagement,
              })
            }
            className={`relative w-12 h-7 rounded-full transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/70 ${
              preferences.enableEngagement
                ? 'bg-emerald-500'
                : 'bg-white/[0.12]'
            }`}
          >
            <span
              className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                preferences.enableEngagement ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </button>
        </div>

        {/* Weekly Sorting Goal Slider */}
        <div className="p-5 sm:p-6 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-[#F4F3EE]">
                Personal Sorting Goal Target
              </h2>
              <p className="text-xs text-[#9CB3A6] mt-0.5">
                Adjust the item count target used in your Overview progress bar
              </p>
            </div>
            <span className="font-mono-tabular text-sm font-semibold text-emerald-300">
              {preferences.weeklyGoalItems} items
            </span>
          </div>
          <input
            type="range"
            min={5}
            max={30}
            step={1}
            value={preferences.weeklyGoalItems}
            onChange={(e) =>
              onUpdatePreferences({ weeklyGoalItems: Number(e.target.value) })
            }
            aria-label="Personal sorting goal target"
            className="w-full accent-emerald-500 cursor-pointer"
          />
        </div>

        {/* Toggle Guidance Verification Indicators */}
        <div className="p-5 sm:p-6 flex items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-sm font-semibold text-[#F4F3EE]">
              Show Mumbai Guidance Verification Status
            </h2>
            <p className="text-xs text-[#9CB3A6] leading-relaxed max-w-xl">
              Explicitly highlight whether sorting instructions are aligned with the
              project report or pending local Mumbai BMC verification.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={preferences.showVerificationBadges}
            onClick={() =>
              onUpdatePreferences({
                showVerificationBadges: !preferences.showVerificationBadges,
              })
            }
            className={`relative w-12 h-7 rounded-full transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/70 ${
              preferences.showVerificationBadges
                ? 'bg-emerald-500'
                : 'bg-white/[0.12]'
            }`}
          >
            <span
              className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                preferences.showVerificationBadges
                  ? 'translate-x-6'
                  : 'translate-x-1'
              }`}
            />
          </button>
        </div>

        {/* Reduced Motion Override */}
        <div className="p-5 sm:p-6 flex items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-sm font-semibold text-[#F4F3EE]">
              Force Reduced Motion
            </h2>
            <p className="text-xs text-[#9CB3A6] leading-relaxed max-w-xl">
              Minimize screen transitions and animated indicators in addition to your
              operating system accessibility preference.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={preferences.reducedMotionOverride}
            onClick={() =>
              onUpdatePreferences({
                reducedMotionOverride: !preferences.reducedMotionOverride,
              })
            }
            className={`relative w-12 h-7 rounded-full transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/70 ${
              preferences.reducedMotionOverride
                ? 'bg-emerald-500'
                : 'bg-white/[0.12]'
            }`}
          >
            <span
              className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                preferences.reducedMotionOverride
                  ? 'translate-x-6'
                  : 'translate-x-1'
              }`}
            />
          </button>
        </div>
      </div>

      {/* Local Demonstration Data Controls */}
      <div className="surface-panel rounded-2xl p-5 sm:p-6 space-y-4">
        <div>
          <h2 className="font-display text-lg font-medium text-[#F4F3EE]">
            Local Demonstration Data Controls
          </h2>
          <p className="text-xs text-[#9CB3A6] mt-1">
            Currently storing{' '}
            <span className="font-mono-tabular text-[#F4F3EE]">
              {historyCount}
            </span>{' '}
            local record{historyCount === 1 ? '' : 's'} in browser memory. Clear records to
            inspect empty states across Overview, Impact Centre, and Scan History.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onRestoreDemoHistory}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.1] text-xs sm:text-sm font-medium text-[#F4F3EE] inline-flex items-center gap-2 transition-colors"
          >
            <RotateCcw className="w-4 h-4 text-emerald-400" />
            Restore Default Demo Records
          </button>

          <button
            type="button"
            onClick={onClearHistory}
            disabled={historyCount === 0}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-amber-500/10 hover:bg-amber-500/18 disabled:opacity-40 disabled:cursor-not-allowed border border-amber-400/25 text-xs sm:text-sm font-medium text-amber-300 inline-flex items-center gap-2 transition-colors"
          >
            <Trash2 className="w-4 h-4" />
            Clear Local Records
          </button>
        </div>
      </div>

      {/* Project & ML Transparency Statement */}
      <div className="surface-panel rounded-2xl p-5 sm:p-6 space-y-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-[#F4F3EE]">
          <Info className="w-4 h-4 text-emerald-400" />
          <span>About ReChakra AI — Prototype &amp; Dataset Disclosure</span>
        </div>

        <div className="space-y-2 text-xs sm:text-sm text-[#9CB3A6] leading-relaxed">
          <p>
            <span className="text-[#F4F3EE] font-medium">Project:</span> ReChakra AI —
            &ldquo;Turning Waste Into Tomorrow.&rdquo; · Problem Code: Code505
            (Environment, Agriculture and Resource Management) · Team Doctor Doom (TEAM11) ·
            TRIGON 2.0 ML Application Development Hackathon.
          </p>
          <p>
            <span className="text-[#F4F3EE] font-medium">ML &amp; Data Scope:</span> This
            Google AI Studio workspace is an independent interactive visual prototype using
            local demonstration data only. No live backend, database persistence,
            authentication, or trained model inference API is connected here.
          </p>
          <p>
            <span className="text-[#F4F3EE] font-medium">Class Sourcing Note:</span> The
            original supplied dataset contains Organic and Recyclable classes; the third
            Non-Recyclable class is being sourced separately. Regional Mumbai disposal rules
            shown in the Sorting Guide distinguish verified project-report rules from entries
            requiring direct municipal confirmation.
          </p>
        </div>
      </div>
    </section>
  );
};
