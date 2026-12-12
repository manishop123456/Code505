import React, { useState } from 'react';
import {
  BarChart3,
  BookOpen,
  CheckCircle2,
  Clock,
  LayoutGrid,
  Menu,
  MessageSquareText,
  PanelLeftClose,
  PanelLeftOpen,
  ScanLine,
  Settings,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { ScreenId, ToastNotice } from '../types';

interface NavigationShellProps {
  activeScreen: ScreenId;
  onNavigate: (screen: ScreenId) => void;
  onQuickScan: () => void;
  sessionLoggedCount: number;
  toasts: ToastNotice[];
  onDismissToast: (id: string) => void;
  children: React.ReactNode;
}

const ALL_NAV_ITEMS: {
  id: ScreenId;
  label: string;
  shortLabel: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    id: 'overview',
    label: 'Overview',
    shortLabel: 'Overview',
    subtitle: 'Executive sustainability summary',
    icon: LayoutGrid,
  },
  {
    id: 'scan',
    label: 'Smart Scan',
    shortLabel: 'Scan',
    subtitle: 'Optical material classification studio',
    icon: ScanLine,
  },
  {
    id: 'assistant',
    label: 'AI Assistant',
    shortLabel: 'Assistant',
    subtitle: 'Scan-aware circular economy advisor',
    icon: MessageSquareText,
  },
  {
    id: 'guide',
    label: 'Sorting Guide',
    shortLabel: 'Guide',
    subtitle: 'Mumbai material intelligence & prep rules',
    icon: BookOpen,
  },
  {
    id: 'impact',
    label: 'Impact Centre',
    shortLabel: 'Impact',
    subtitle: 'Diversion analytics & CO₂e estimates',
    icon: BarChart3,
  },
  {
    id: 'history',
    label: 'Scan History',
    shortLabel: 'History',
    subtitle: 'Local demonstration scan records',
    icon: Clock,
  },
  {
    id: 'settings',
    label: 'Settings',
    shortLabel: 'Settings',
    subtitle: 'Prototype preferences & transparency',
    icon: Settings,
  },
];

const MOBILE_PRIMARY_IDS: ScreenId[] = ['overview', 'scan', 'assistant', 'impact'];
const MOBILE_MORE_IDS: ScreenId[] = ['guide', 'history', 'settings'];

export const NavigationShell: React.FC<NavigationShellProps> = ({
  activeScreen,
  onNavigate,
  onQuickScan,
  sessionLoggedCount,
  toasts,
  onDismissToast,
  children,
}) => {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const currentNav =
    ALL_NAV_ITEMS.find((item) => item.id === activeScreen) ?? ALL_NAV_ITEMS[0];
  const isMoreActive = MOBILE_MORE_IDS.includes(activeScreen);

  const handleSelectScreen = (id: ScreenId) => {
    setMobileMenuOpen(false);
    onNavigate(id);
  };

  return (
    <div className="min-h-screen bg-[#060908] text-[#F4F3EE] relative overflow-x-hidden flex">
      {/* Controlled obsidian-forest atmospheric lighting */}
      <div
        className="pointer-events-none fixed inset-0 z-0"
        aria-hidden="true"
        style={{
          background:
            'radial-gradient(60% 42% at 62% 0%, rgba(16, 185, 129, 0.08) 0%, rgba(14, 165, 233, 0.025) 45%, rgba(6, 9, 8, 0) 100%)',
        }}
      />

      {/* Desktop Collapsible Sidebar (lg+) */}
      <aside
        aria-label="Workspace navigation"
        className={`hidden lg:flex flex-col shrink-0 sticky top-0 h-screen z-30 border-r border-white/[0.07] bg-[#080D0B]/95 backdrop-blur-md transition-[width] duration-200 ease-out ${
          sidebarCollapsed ? 'w-[78px]' : 'w-[254px]'
        }`}
      >
        {/* Brand Zone */}
        <div className="h-16 px-4 border-b border-white/[0.07] flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => handleSelectScreen('overview')}
            className="flex items-center gap-2.5 min-w-0 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/70 rounded-lg py-1"
          >
            {/* Geometric Circular Leaf/Chakra Monogram */}
            <span
              className="w-8 h-8 rounded-xl bg-gradient-to-br from-emerald-500/25 via-emerald-500/10 to-sky-500/15 border border-emerald-400/30 flex items-center justify-center shrink-0"
              aria-hidden="true"
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4 text-emerald-300" fill="none">
                <path
                  d="M12 3.5a8.5 8.5 0 1 1-7.36 4.25"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                />
                <path
                  d="M4.5 3.8v4h4"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <circle cx="12" cy="12" r="2.2" fill="currentColor" />
              </svg>
            </span>
            {!sidebarCollapsed && (
              <span className="font-display text-lg font-semibold tracking-tight text-[#F4F3EE] whitespace-nowrap truncate">
                ReChakra AI
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setSidebarCollapsed((c) => !c)}
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-[#9CB3A6] hover:text-white hover:bg-white/[0.05] transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/70"
          >
            {sidebarCollapsed ? (
              <PanelLeftOpen className="w-4 h-4" />
            ) : (
              <PanelLeftClose className="w-4 h-4" />
            )}
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {ALL_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeScreen === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectScreen(item.id)}
                title={sidebarCollapsed ? item.label : undefined}
                className={`relative w-full min-h-[42px] px-3 rounded-xl flex items-center gap-3 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/70 ${
                  sidebarCollapsed ? 'justify-center px-0' : 'justify-start'
                } ${
                  isActive
                    ? 'text-emerald-200'
                    : 'text-[#9CB3A6] hover:text-[#F4F3EE] hover:bg-white/[0.04]'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="sidebar-active-surface"
                    transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                    className="absolute inset-0 rounded-xl bg-emerald-500/14 border border-emerald-400/25"
                    aria-hidden="true"
                  />
                )}
                <Icon className="relative z-10 w-[18px] h-[18px] shrink-0" />
                {!sidebarCollapsed && (
                  <>
                    <span className="relative z-10 text-sm font-medium whitespace-nowrap truncate">
                      {item.label}
                    </span>
                    {item.id === 'history' && sessionLoggedCount > 0 && (
                      <span className="relative z-10 ml-auto font-mono-tabular text-xs text-emerald-400">
                        +{sessionLoggedCount}
                      </span>
                    )}
                  </>
                )}
              </button>
            );
          })}
        </nav>

        {/* Quiet Hackathon Attribution Footer in Sidebar */}
        <div className="p-4 border-t border-white/[0.07]">
          {sidebarCollapsed ? (
            <div className="text-center font-mono-tabular text-[11px] text-[#7D9387]">
              505
            </div>
          ) : (
            <div className="space-y-1 text-xs text-[#7D9387]">
              <p className="text-[#D9E2DC] font-medium">Turning Waste Into Tomorrow.</p>
              <p>Code505 · Doctor Doom (TEAM11)</p>
              <p className="text-[11px] text-[#698074]">
                TRIGON 2.0 · Visual Prototype
              </p>
            </div>
          )}
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col relative z-10">
        {/* Top Contextual Header */}
        <header className="relative lg:sticky lg:top-0 z-30 border-b border-white/[0.07] bg-[#060908]/90 lg:backdrop-blur-md">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 lg:h-16 flex items-center justify-between gap-4">
            {/* Mobile Brand / Desktop Contextual Breadcrumb */}
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => handleSelectScreen('overview')}
                className="lg:hidden font-display text-lg font-semibold tracking-tight text-[#F4F3EE] whitespace-nowrap shrink-0"
              >
                ReChakra AI
              </button>

              <div className="hidden lg:flex items-center gap-2.5 text-sm min-w-0">
                <span className="text-[#7D9387] whitespace-nowrap">ReChakra AI</span>
                <span aria-hidden="true" className="text-white/20">
                  /
                </span>
                <span className="font-medium text-[#F4F3EE] whitespace-nowrap">
                  {currentNav.label}
                </span>
                <span aria-hidden="true" className="text-white/20 hidden xl:inline">
                  ·
                </span>
                <span className="text-xs text-[#7D9387] truncate hidden xl:inline">
                  {currentNav.subtitle}
                </span>
              </div>
            </div>

            {/* Single Primary Contextual CTA */}
            <div className="flex items-center shrink-0">
              <button
                type="button"
                onClick={onQuickScan}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 active:scale-[0.98] text-[#04120B] text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-all whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300 focus-visible:ring-offset-2 focus-visible:ring-offset-[#060908]"
              >
                <ScanLine className="w-4 h-4" />
                <span>Smart Scan</span>
              </button>
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-28 lg:pt-8 lg:pb-16">
          {children}
        </main>

        {/* Quiet Footer */}
        <footer className="border-t border-white/[0.06] pb-28 lg:pb-8 pt-6">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-[#7D9387]">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="text-[#D9E2DC] font-medium">ReChakra AI</span>
              <span aria-hidden="true">·</span>
              <span>Code505 · Team Doctor Doom (TEAM11)</span>
              <span aria-hidden="true">·</span>
              <span>TRIGON 2.0 Hackathon</span>
            </div>
            <p>
              Independent visual prototype using local demonstration data — not live ML predictions.
            </p>
          </div>
        </footer>
      </div>

      {/* Fixed Floating Glass Bottom Navigation Bar (Mobile & Tablet < lg) */}
      <div className="lg:hidden pointer-events-none fixed inset-x-0 bottom-3.5 z-40 flex justify-center px-3">
        <nav
          aria-label="Mobile navigation"
          className="pointer-events-auto surface-glass rounded-2xl border border-white/[0.14] shadow-[0_18px_48px_rgba(0,0,0,0.8),inset_0_1px_0_rgba(255,255,255,0.08)] p-1.5 grid grid-cols-5 gap-0.5 w-full max-w-[410px]"
        >
          {MOBILE_PRIMARY_IDS.map((id) => {
            const item = ALL_NAV_ITEMS.find((n) => n.id === id)!;
            const Icon = item.icon;
            const isActive = activeScreen === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectScreen(item.id)}
                className={`relative min-h-[48px] rounded-xl flex flex-col items-center justify-center gap-1 transition-colors active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/70 ${
                  isActive
                    ? 'text-emerald-300'
                    : 'text-[#9CB3A6] hover:text-[#F4F3EE]'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="mobile-floating-active"
                    transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                    className="absolute inset-0 rounded-xl bg-emerald-500/15 border border-emerald-400/25"
                    aria-hidden="true"
                  />
                )}
                <Icon className="relative z-10 w-[18px] h-[18px]" />
                <span className="relative z-10 text-[10px] font-medium leading-none whitespace-nowrap">
                  {item.shortLabel}
                </span>
              </button>
            );
          })}

          {/* More Sheet Trigger for Sorting Guide, Scan History & Settings */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            aria-label="More screens"
            className={`relative min-h-[48px] rounded-xl flex flex-col items-center justify-center gap-1 transition-colors active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/70 ${
              isMoreActive || mobileMenuOpen
                ? 'text-emerald-300'
                : 'text-[#9CB3A6] hover:text-[#F4F3EE]'
            }`}
          >
            {(isMoreActive || mobileMenuOpen) && (
              <motion.span
                layoutId="mobile-floating-active"
                transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                className="absolute inset-0 rounded-xl bg-emerald-500/15 border border-emerald-400/25"
                aria-hidden="true"
              />
            )}
            <Menu className="relative z-10 w-[18px] h-[18px]" />
            <span className="relative z-10 text-[10px] font-medium leading-none whitespace-nowrap">
              More
            </span>
          </button>
        </nav>
      </div>

      {/* Mobile Bottom Sheet for Guide, History & Settings */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => setMobileMenuOpen(false)}
            className="lg:hidden fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-end justify-center p-3"
          >
            <motion.div
              initial={{ y: 36, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 24, opacity: 0 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[420px] surface-glass border border-white/[0.14] rounded-3xl p-4 pb-5 space-y-3 shadow-2xl"
            >
              <div className="w-10 h-1 rounded-full bg-white/20 mx-auto mb-1" />
              <div className="flex items-center justify-between px-1">
                <div>
                  <p className="font-display text-base font-semibold text-[#F4F3EE]">
                    More Workspaces
                  </p>
                  <p className="text-xs text-[#9CB3A6]">
                    Sorting Guide, Scan History &amp; Settings
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Close menu"
                  className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-[#9CB3A6] hover:text-white hover:bg-white/[0.06]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="divide-y divide-white/[0.07] border-t border-white/[0.07]">
                {MOBILE_MORE_IDS.map((id) => {
                  const item = ALL_NAV_ITEMS.find((n) => n.id === id)!;
                  const Icon = item.icon;
                  const isActive = activeScreen === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelectScreen(item.id)}
                      className={`w-full min-h-[56px] px-2 py-3 flex items-center justify-between gap-3 text-left transition-colors ${
                        isActive ? 'text-emerald-300' : 'text-[#F4F3EE]'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <Icon className="w-5 h-5 shrink-0 text-emerald-400" />
                        <div className="min-w-0">
                          <p className="text-sm font-medium truncate">{item.label}</p>
                          <p className="text-xs text-[#9CB3A6] truncate">
                            {item.subtitle}
                          </p>
                        </div>
                      </div>
                      {item.id === 'history' && sessionLoggedCount > 0 && (
                        <span className="font-mono-tabular text-xs text-emerald-400 shrink-0">
                          +{sessionLoggedCount}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Non-Intrusive Toast Notification Stack */}
      <div
        aria-live="polite"
        className="pointer-events-none fixed top-4 right-4 left-4 sm:left-auto sm:w-[360px] z-[60] flex flex-col gap-2"
      >
        <AnimatePresence>
          {toasts.map((toast) => {
            const accent =
              toast.tone === 'emerald'
                ? 'text-emerald-400 border-emerald-400/30'
                : toast.tone === 'sky'
                  ? 'text-sky-400 border-sky-400/30'
                  : 'text-amber-400 border-amber-400/30';
            return (
              <motion.div
                key={toast.id}
                initial={{ opacity: 0, y: -12, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -8, scale: 0.98 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                className={`pointer-events-auto surface-glass rounded-2xl border ${accent} px-4 py-3 shadow-[0_16px_40px_rgba(0,0,0,0.75)] flex items-start justify-between gap-3`}
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#F4F3EE] leading-snug">
                      {toast.title}
                    </p>
                    {toast.detail && (
                      <p className="text-xs text-[#9CB3A6] mt-0.5 leading-snug">
                        {toast.detail}
                      </p>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onDismissToast(toast.id)}
                  aria-label="Dismiss notification"
                  className="text-[#7D9387] hover:text-white p-1 rounded-md shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </div>
  );
};
