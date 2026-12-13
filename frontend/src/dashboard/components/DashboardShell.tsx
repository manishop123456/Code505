import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  BarChart3,
  BookOpen,
  Camera,
  ChevronDown,
  Clock,
  Cpu,
  Flame,
  HelpCircle,
  Home,
  Menu,
  MessageSquare,
  PanelBottomOpen,
  PanelLeftClose,
  PanelLeftOpen,
  Shield,
  UserCheck,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { BackendHealth, DashboardSection, UserStationProfile } from '../types';
import { TourCard } from './TourCard';
import { useCardTilt } from './useCardTilt';
import { useMagnetic, useSwipeTabs } from '../v2/interactions';
import { haptic } from '../v2/env';

export interface NavItemConfig {
  id: DashboardSection;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}

export const DASHBOARD_NAV_ITEMS: NavItemConfig[] = [
  { id: 'overview', label: 'Home', shortLabel: 'Home', icon: Home },
  { id: 'scan', label: 'Scan', shortLabel: 'Scan', icon: Camera },
  { id: 'assistant', label: 'Assistant', shortLabel: 'Assistant', icon: MessageSquare },
  { id: 'reports', label: 'Impact', shortLabel: 'Impact', icon: BarChart3 },
  { id: 'history', label: 'History', shortLabel: 'History', icon: Clock },
  { id: 'guide', label: 'Disposal Guide', shortLabel: 'Guide', icon: BookOpen },
  { id: 'model', label: 'About & Model', shortLabel: 'Model', icon: Cpu },
  { id: 'faq', label: 'FAQs', shortLabel: 'FAQs', icon: HelpCircle },
  { id: 'account', label: 'Account', shortLabel: 'Account', icon: UserCheck },
];

const MOBILE_PRIMARY_TABS: DashboardSection[] = [
  'overview',
  'scan',
  'assistant',
  'reports',
];

interface DashboardShellProps {
  activeSection: DashboardSection;
  profile: UserStationProfile | null;
  offline?: boolean;
  health?: BackendHealth | null;
  presenterMode?: boolean;
  onNavigate: (section: DashboardSection) => void;
  onReturnToLanding: () => void;
  children: React.ReactNode;
}

export const DashboardShell: React.FC<DashboardShellProps> = ({
  activeSection,
  profile,
  offline = false,
  health = null,
  presenterMode = false,
  onNavigate,
  onReturnToLanding,
  children,
}) => {
  const [desktopNavOpen, setDesktopNavOpen] = useState(true);
  const [mobileBottomBarOpen, setMobileBottomBarOpen] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const mainRef = useRef<HTMLElement | null>(null);
  useCardTilt(mainRef);
  useMagnetic(mainRef);
  useSwipeTabs(MOBILE_PRIMARY_TABS, activeSection, (id) => onNavigate(id as DashboardSection));

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mobileMenuOpen]);

  const rawRank = profile?.rank ?? 'ROOKIE';
  const rankLabel =
    rawRank === 'GUARDIAN'
      ? 'Guardian'
      : rawRank === 'OPERATIVE'
        ? 'Operative'
        : 'Rookie';
  const streakDays = profile?.streak_days ?? 0;
  const rankAccent =
    rawRank === 'GUARDIAN'
      ? 'text-[#6FBF73]'
      : rawRank === 'OPERATIVE'
        ? 'text-[#4FA8D8]'
        : 'text-zinc-300';

  const activeMeta =
    DASHBOARD_NAV_ITEMS.find((i) => i.id === activeSection) ?? DASHBOARD_NAV_ITEMS[0];

  // Global keyboard shortcut (Ctrl+B / Cmd+B) to toggle navigation on all devices
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.isContentEditable;
      if (isInput) return;

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        if (window.innerWidth >= 1024) {
          setDesktopNavOpen((open) => !open);
        } else {
          setMobileBottomBarOpen((open) => !open);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleMobileNav = (section: DashboardSection) => {
    haptic(10);
    onNavigate(section);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen bg-[#050607] text-white font-sans flex flex-col lg:flex-row">
      {/* ============================================================
          DESKTOP SIDEBAR (lg+) — Collapsible via Navbar Shortcut
         ============================================================ */}
      {desktopNavOpen && (
        <aside className="hidden lg:flex lg:flex-col lg:w-[260px] lg:shrink-0 lg:sticky lg:top-0 lg:h-screen bg-[#080A0C] border-r border-white/10 print:hidden">
          {/* Brand Lockup + Close Navbar Shortcut Button */}
          <div className="px-5 pt-5 pb-4 border-b border-white/10 flex items-start justify-between gap-2">
            <button
              type="button"
              onClick={onReturnToLanding}
              className="flex-1 min-w-0 text-left group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6FBF73]/60 rounded-lg"
              title="Return to ReChakra AI home"
            >
              <p className="text-[11px] font-medium tracking-[0.18em] text-[#8FA895] group-hover:text-[#6FBF73] transition-colors">
                CODE505 · DOOMSDAY PROTOCOL
              </p>
              <div className="flex items-center gap-2 mt-1">
                <span className="text-lg font-semibold tracking-tight text-white truncate">
                  RECHAKRA AI
                </span>
              </div>
              <p className="text-[11px] text-zinc-400 mt-1 tracking-wide">
                TEAM DOCTOR DOOM (TEAM11)
              </p>
            </button>

            <button
              type="button"
              onClick={() => setDesktopNavOpen(false)}
              aria-label="Close navigation bar (Ctrl+B)"
              title="Close navbar (Ctrl+B)"
              className="w-9 h-9 rounded-lg border border-white/10 bg-white/[0.03] hover:bg-white/10 text-zinc-400 hover:text-white flex items-center justify-center shrink-0 transition-colors cursor-pointer"
            >
              <PanelLeftClose className="w-4 h-4" />
            </button>
          </div>

          {/* Clean Navigation Items (No Numeric Prefixes) */}
          <nav
            aria-label="Dashboard navigation"
            className="flex-1 overflow-y-auto px-3 py-4 space-y-1"
          >
            {DASHBOARD_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  data-tour={item.id}
                  onClick={() => onNavigate(item.id)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm transition-all whitespace-nowrap cursor-pointer ${
                    isActive
                      ? 'liquid-glass border border-white/20 text-white font-medium'
                      : 'text-zinc-400 hover:text-white hover:bg-white/[0.04] border border-transparent'
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      isActive ? 'text-[#6FBF73]' : 'text-zinc-400'
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Sidebar Footer */}
          <div className="px-5 py-4 border-t border-white/10 space-y-3 bg-[#060809]">
            <button
              type="button"
              onClick={onReturnToLanding}
              className="w-full py-2 px-3 rounded-lg border border-white/10 text-xs font-medium text-zinc-300 hover:text-white hover:bg-white/[0.06] transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Return to Home
            </button>
            {health?.is_dummy_model && (
              <p className="font-mono text-[10px] tracking-widest text-[#E5322D]" role="status">
                [WARNING: DUMMY MODEL]
              </p>
            )}
            {health && !(presenterMode && !health.is_dummy_model) && (
              <p className="font-mono text-[10px] tracking-wider text-zinc-400 break-all">
                [DEV] {health.model_version} · {health.llm_provider ?? 'offline'}
              </p>
            )}
            <div className="space-y-0.5 text-[11px] tracking-wider text-zinc-400">
              <p className="text-white font-medium">Team Doctor Doom (TEAM11)</p>
              <p className="text-zinc-400">Code505 · Doomsday Protocol</p>
            </div>
          </div>
        </aside>
      )}

      {/* ============================================================
          MAIN VIEWPORT COLUMN
         ============================================================ */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Compact Mobile Header (< lg) */}
        <header className="rc-safe-top lg:hidden sticky top-0 z-30 px-4 bg-[#07090B]/95 backdrop-blur-md border-b border-white/10 flex items-center justify-between gap-2.5 print:hidden">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onReturnToLanding}
              aria-label="Return to ReChakra AI home"
              className="w-9 h-9 rounded-lg border border-white/10 flex items-center justify-center text-zinc-300 hover:text-white shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-white truncate">
                {activeMeta.label}
              </p>
              <p className="text-[10px] tracking-[0.14em] text-[#8FA895] truncate">
                CODE505 · DOOMSDAY PROTOCOL
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Compact Rank & Streak readout in Mobile Header */}
            <button
              type="button"
              onClick={() => onNavigate('account')}
              title={`Rank: ${rankLabel} · ${streakDays}-day streak`}
              className="min-h-[36px] px-2.5 rounded-lg border border-white/10 bg-white/[0.03] text-[11px] font-medium flex items-center gap-2 shrink-0 tabular-nums"
            >
              <span className={`inline-flex items-center gap-1 ${rankAccent}`}>
                <Shield className="w-3 h-3" />
                <span>{rankLabel}</span>
              </span>
              <span className="text-white/20" aria-hidden="true">|</span>
              <span className="inline-flex items-center gap-1 text-amber-300">
                <Flame className="w-3 h-3" />
                <span>{streakDays}d</span>
              </span>
            </button>

            <button
              type="button"
              onClick={() => setMobileBottomBarOpen((open) => !open)}
              aria-label={
                mobileBottomBarOpen ? 'Hide bottom navbar' : 'Show bottom navbar'
              }
              title={
                mobileBottomBarOpen ? 'Hide bottom navbar' : 'Show bottom navbar'
              }
              className="min-h-[40px] min-w-[40px] px-2 rounded-lg border border-white/15 bg-white/[0.04] text-xs font-medium text-zinc-200 hover:text-white flex items-center justify-center"
            >
              {mobileBottomBarOpen ? (
                <ChevronDown className="w-4 h-4" />
              ) : (
                <PanelBottomOpen className="w-4 h-4 text-[#6FBF73]" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open station menu"
              className="min-h-[40px] min-w-[40px] px-2.5 rounded-lg border border-white/15 text-xs font-medium text-white flex items-center gap-1.5"
            >
              <Menu className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Clean Desktop Top Bar (lg+) with Navbar Open/Close Shortcut */}
        <header className="hidden lg:flex sticky top-0 z-20 h-14 px-8 bg-[#050607]/90 backdrop-blur-md border-b border-white/10 items-center justify-between gap-6 print:hidden">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setDesktopNavOpen((open) => !open)}
              aria-label={
                desktopNavOpen
                  ? 'Close navigation sidebar (Ctrl+B)'
                  : 'Open navigation sidebar (Ctrl+B)'
              }
              title={
                desktopNavOpen
                  ? 'Close navbar (Ctrl+B)'
                  : 'Open navbar (Ctrl+B)'
              }
              className="px-2.5 py-1.5 rounded-lg border border-white/12 bg-white/[0.04] hover:bg-white/10 text-xs font-medium text-zinc-200 hover:text-white inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              {desktopNavOpen ? (
                <>
                  <PanelLeftClose className="w-3.5 h-3.5" />
                  <span>Hide Nav</span>
                </>
              ) : (
                <>
                  <PanelLeftOpen className="w-3.5 h-3.5 text-[#6FBF73]" />
                  <span>Open Nav</span>
                </>
              )}
              <kbd className="ml-1 text-[10px] font-mono text-zinc-400">⌘B</kbd>
            </button>

            <div className="flex items-center gap-2 text-xs text-zinc-400 whitespace-nowrap shrink-0">
              <button
                type="button"
                onClick={onReturnToLanding}
                className="hover:text-white transition-colors cursor-pointer"
              >
                ReChakra AI
              </button>
              <span aria-hidden="true">/</span>
              <button
                type="button"
                onClick={() => onNavigate('overview')}
                className="hover:text-white transition-colors cursor-pointer"
              >
                Doomsday Protocol
              </button>
              <span aria-hidden="true">/</span>
              <span className="text-white font-medium">{activeMeta.label}</span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {/* Desktop Header Rank & Streak */}
            <button
              type="button"
              onClick={() => onNavigate('account')}
              title="View your rank and sorting streak"
              className="px-3 py-1.5 rounded-lg border border-white/10 bg-white/[0.03] hover:bg-white/[0.07] transition-colors inline-flex items-center gap-2.5 text-xs tabular-nums whitespace-nowrap cursor-pointer"
            >
              <span className={`inline-flex items-center gap-1.5 font-medium ${rankAccent}`}>
                <Shield className="w-3.5 h-3.5" />
                <span>{rankLabel}</span>
              </span>
              <span className="text-white/20" aria-hidden="true">|</span>
              <span className="inline-flex items-center gap-1 text-amber-300 font-medium">
                <Flame className="w-3.5 h-3.5" />
                <span>{streakDays}-day streak</span>
              </span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('scan')}
              className="rc-mag px-3.5 py-1.5 rounded-lg bg-white text-black text-xs font-medium hover:bg-zinc-200 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5" />
              Scan an item
            </button>
          </div>
        </header>

        {/* Main Screen Viewport */}
        <main
          ref={mainRef}
          className={`rc-main flex-1 px-4 sm:px-6 lg:px-8 pt-6 lg:pb-12 max-w-7xl w-full mx-auto ${
            mobileBottomBarOpen ? 'pb-24' : 'pb-16'
          }`}
        >
          <AnimatePresence mode="wait">
            <motion.div
              key={activeSection}
              initial={{ opacity: 0, y: 18, scale: 0.99 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            >
              {offline && (
              <div
                role="alert"
                className="mb-6 rounded-xl border border-[#D97757]/40 bg-[#D97757]/10 px-4 py-3 text-sm text-[#F2B8A4]"
              >
                Backend offline. Start it with scripts/start_backend.ps1, then reload. Numbers on
                this page come only from the backend, so they stay empty until it answers.
              </div>
            )}
            {children}
            {activeSection === 'overview' && !offline && <TourCard />}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* ============================================================
          MOBILE FIXED BOTTOM NAVIGATION BAR (< lg) WITH CLOSE SHORTCUT
         ============================================================ */}
      <AnimatePresence mode="wait">
        {mobileBottomBarOpen ? (
          <motion.nav
            key="mobile-bottom-bar"
            aria-label="Mobile primary navigation"
            initial={{ y: 80, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 80, opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#080A0C]/95 backdrop-blur-xl border-t border-white/15 print:hidden"
            style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
          >
            <div className="px-2 py-1.5 grid grid-cols-6 gap-1 items-center">
              {MOBILE_PRIMARY_TABS.map((tabId) => {
                const item = DASHBOARD_NAV_ITEMS.find((i) => i.id === tabId)!;
                const Icon = item.icon;
                const isActive = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleMobileNav(item.id)}
                    className={`min-h-[48px] rounded-xl flex flex-col items-center justify-center gap-1 transition-colors ${
                      isActive
                        ? 'bg-white/12 text-[#6FBF73]'
                        : 'text-zinc-400 active:bg-white/10'
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                    <span className="text-[10px] font-medium leading-none truncate max-w-full px-0.5">
                      {item.shortLabel}
                    </span>
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className={`min-h-[48px] rounded-xl flex flex-col items-center justify-center gap-1 transition-colors ${
                  !MOBILE_PRIMARY_TABS.includes(activeSection)
                    ? 'bg-white/12 text-[#6FBF73]'
                    : 'text-zinc-400 active:bg-white/10'
                }`}
              >
                <Menu className="w-5 h-5" />
                <span className="text-[10px] font-medium leading-none">More</span>
              </button>

              {/* Mobile Close Bottom Bar Shortcut */}
              <button
                type="button"
                onClick={() => setMobileBottomBarOpen(false)}
                aria-label="Hide bottom navigation bar"
                title="Hide navbar"
                className="min-h-[48px] rounded-xl flex flex-col items-center justify-center gap-1 text-zinc-400 hover:text-white active:bg-white/10 transition-colors"
              >
                <ChevronDown className="w-5 h-5" />
                <span className="text-[10px] font-medium leading-none">Hide</span>
              </button>
            </div>
          </motion.nav>
        ) : (
          <motion.button
            key="mobile-reopen-nav"
            type="button"
            initial={{ y: 24, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 24, opacity: 0 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            onClick={() => setMobileBottomBarOpen(true)}
            aria-label="Show bottom navigation bar"
            className="lg:hidden fixed bottom-4 right-4 z-40 min-h-[44px] px-4 rounded-xl liquid-glass border border-white/20 bg-[#0B0D10]/95 text-xs font-medium text-white shadow-2xl inline-flex items-center gap-2 print:hidden"
            style={{ marginBottom: 'env(safe-area-inset-bottom, 0px)' }}
          >
            <PanelBottomOpen className="w-4 h-4 text-[#6FBF73]" />
            <span>Open Nav</span>
          </motion.button>
        )}
      </AnimatePresence>

      {/* Mobile Full Section Bottom Sheet (No Numeric Prefixes) */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="lg:hidden fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end print:hidden"
            onClick={() => setMobileMenuOpen(false)}
          >
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="w-full rounded-t-3xl bg-[#0B0D10] border-t border-white/15 px-5 pt-3 pb-[calc(2rem+env(safe-area-inset-bottom,0px))] max-h-[85vh] overflow-y-auto"
            >
              <div className="w-10 h-1 rounded-full bg-white/20 mx-auto mb-4" />
              <div className="flex items-center justify-between mb-4">
                <div>
                  <p className="text-[10px] tracking-[0.18em] text-[#8FA895]">
                    CODE505 · DOOMSDAY PROTOCOL
                  </p>
                  <p className="text-base font-semibold text-white">
                    RECHAKRA AI
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Close navigation menu"
                  className="w-10 h-10 rounded-xl border border-white/10 flex items-center justify-center text-zinc-300"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="grid grid-cols-1 gap-1.5">
                {DASHBOARD_NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeSection === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleMobileNav(item.id)}
                      className={`min-h-[48px] px-4 rounded-xl flex items-center justify-between text-sm transition-colors ${
                        isActive
                          ? 'bg-white/10 text-white font-medium border border-white/15'
                          : 'text-zinc-300 hover:bg-white/[0.05] border border-transparent'
                      }`}
                    >
                      <span className="flex items-center gap-3">
                        <Icon
                          className={`w-4 h-4 ${
                            isActive ? 'text-[#6FBF73]' : 'text-zinc-400'
                          }`}
                        />
                        <span>{item.label}</span>
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="mt-5 pt-4 border-t border-white/10 flex items-center justify-between gap-3">
                <div className="text-[11px] text-zinc-400">
                  <p className="text-white font-medium">Team Doctor Doom (TEAM11)</p>
                  <p className="text-zinc-400">Code505 · Doomsday Protocol</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onReturnToLanding();
                  }}
                  className="px-4 py-2.5 rounded-xl bg-white text-black text-xs font-medium inline-flex items-center gap-1.5"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Landing Page
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
