import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  getDeviceId,
  getDisposalRules,
  getGlobalStatistics,
  getHealth,
  getMetrics,
  getScanHistory,
  getUserProfile,
  logDisposal,
} from '../api/client';
import { GlobalStatisticsResponse } from '../api/types';
import { DashboardShell } from './components/DashboardShell';
import { CommandPalette, type PaletteAction } from './v2/CommandPalette';
import { RankUp, rankIndex } from './v2/Gamify';
import { haptic } from './v2/env';
import { shareImpactCard } from './utils/impactCard';
import { AccountScreen } from './screens/AccountScreen';
import { AssistantScreen } from './screens/AssistantScreen';
import { FaqScreen } from './screens/FaqScreen';
import { HistoryScreen } from './screens/HistoryScreen';
import { ModelIntelligenceScreen } from './screens/ModelIntelligenceScreen';
import { OverviewScreen } from './screens/OverviewScreen';
import { ReportsScreen } from './screens/ReportsScreen';
import { SmartScanScreen } from './screens/SmartScanScreen';
import { SortingGuideScreen } from './screens/SortingGuideScreen';
import {
  BackendHealth,
  DashboardChatMessage,
  DashboardPreferences,
  DashboardSection,
  DisposalRule,
  HistoryItem,
  PredictResponse,
  StationRank,
  UserStationProfile,
  WasteStreamCategory,
} from './types';

interface DashboardAppProps {
  section: DashboardSection;
  onNavigateSection: (section: DashboardSection) => void;
  onReturnToLanding: () => void;
}

const PREFS_STORAGE_KEY = 'rechakra_dashboard_prefs_v1';

function loadPreferences(): DashboardPreferences {
  try {
    const raw = window.localStorage.getItem(PREFS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<DashboardPreferences>;
      return {
        language:
          parsed.language === 'hi' || parsed.language === 'mr' ? parsed.language : 'en',
        compactDensity: Boolean(parsed.compactDensity),
        showConfidenceBars: parsed.showConfidenceBars !== false,
        presenterMode: Boolean(parsed.presenterMode),
      };
    }
  } catch {
    // ignore storage errors
  }
  return {
    language: 'en',
    compactDensity: false,
    showConfidenceBars: true,
    presenterMode: false,
  };
}

export const DashboardApp: React.FC<DashboardAppProps> = ({
  section,
  onNavigateSection,
  onReturnToLanding,
}) => {
  const deviceId = useMemo(() => getDeviceId(), []);
  const sectionRef = useRef(section);
  sectionRef.current = section;
  const onNavigateRef = useRef(onNavigateSection);
  onNavigateRef.current = onNavigateSection;

  const [health, setHealth] = useState<BackendHealth | null>(null);
  const [isLoadingData, setIsLoadingData] = useState(true);

  const [profile, setProfile] = useState<UserStationProfile | null>(null);
  const [globalStats, setGlobalStats] = useState<GlobalStatisticsResponse | null>(
    null
  );
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [rules, setRules] = useState<DisposalRule[]>([]);
  const [offline, setOffline] = useState(false);

  const [activeScan, setActiveScan] = useState<PredictResponse | null>(null);
  const [loggedScanIds, setLoggedScanIds] = useState<string[]>([]);
  const [chatSessionId, setChatSessionId] = useState<string | null>(null);
  const [chatMessages, setChatMessages] = useState<DashboardChatMessage[]>([]);

  const [preferences, setPreferences] = useState<DashboardPreferences>(loadPreferences);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [dropActive, setDropActive] = useState(false);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [rankUp, setRankUp] = useState<{ from: StationRank | null; to: StationRank } | null>(null);

  const updatePreferences = useCallback((patch: Partial<DashboardPreferences>) => {
    setPreferences((prev) => {
      const next = { ...prev, ...patch };
      try {
        window.localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }, []);

  const refresh = useCallback(async () => {
    const [me, hist, globalData] = await Promise.allSettled([
      getUserProfile(),
      getScanHistory(50),
      getGlobalStatistics(),
    ]);
    if (me.status === 'fulfilled') setProfile(me.value);
    if (hist.status === 'fulfilled') {
      setHistory(hist.value);
      setLoggedScanIds(
        hist.value.filter((i) => i.confirmed_disposal).map((i) => i.scan_id)
      );
    }
    if (globalData.status === 'fulfilled') setGlobalStats(globalData.value);
    const allFailed = [me, hist, globalData].every((r) => r.status === 'rejected');
    setOffline(allFailed);
  }, []);

  // Rank-up: compare /me rank with the last one seen on this device (first visit only records it).
  useEffect(() => {
    if (!profile) return;
    const key = `rc_last_rank_v2:${deviceId}`;
    let prev: StationRank | null = null;
    try {
      prev = window.localStorage.getItem(key) as StationRank | null;
      window.localStorage.setItem(key, profile.rank);
    } catch {
      return;
    }
    if (prev && rankIndex(profile.rank) > rankIndex(prev)) setRankUp({ from: prev, to: profile.rank });
  }, [profile, deviceId]);

  // Ctrl+K / Cmd+K opens the command palette.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((o) => !o);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Drop a photo anywhere to scan it. The scan screen's own drop zone handles its own drops.
  useEffect(() => {
    const hasFiles = (e: DragEvent) => Array.from(e.dataTransfer?.types ?? []).includes('Files');
    let depth = 0;
    const enter = (e: DragEvent) => { if (hasFiles(e)) { depth++; setDropActive(true); } };
    const leave = (e: DragEvent) => { if (hasFiles(e) && --depth <= 0) { depth = 0; setDropActive(false); } };
    const over = (e: DragEvent) => { if (hasFiles(e)) e.preventDefault(); };
    const drop = (e: DragEvent) => {
      depth = 0;
      setDropActive(false);
      if (!hasFiles(e)) return;
      if ((e.target as HTMLElement | null)?.closest?.('[data-scan-drop]')) return; // the scan screen handles its own zone
      e.preventDefault();
      const f = Array.from(e.dataTransfer?.files ?? []).find((x) => x.type.startsWith('image/'));
      if (!f) return;
      haptic(15);
      setPendingFile(f);
      if (sectionRef.current !== 'scan') onNavigateRef.current('scan');
    };
    window.addEventListener('dragenter', enter);
    window.addEventListener('dragleave', leave);
    window.addEventListener('dragover', over);
    window.addEventListener('drop', drop, true);
    return () => {
      window.removeEventListener('dragenter', enter);
      window.removeEventListener('dragleave', leave);
      window.removeEventListener('dragover', over);
      window.removeEventListener('drop', drop, true);
    };
  }, []);

  // Presenter mode: larger text everywhere (rem-based).
  useEffect(() => {
    document.documentElement.style.fontSize = preferences.presenterMode ? '118%' : '';
    return () => {
      document.documentElement.style.fontSize = '';
    };
  }, [preferences.presenterMode]);

  // Space = scan (desktop). Ignored while typing or when a control has focus.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== ' ' || e.repeat) return;
      if (!window.matchMedia('(pointer: fine)').matches) return;
      const t = e.target as HTMLElement | null;
      if (t && t.closest('input,textarea,select,button,a,[role="button"],[contenteditable="true"]')) return;
      e.preventDefault();
      if (section !== 'scan') onNavigateSection('scan');
      window.setTimeout(() => window.dispatchEvent(new Event('rc:scan')), section === 'scan' ? 0 : 120);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [section, onNavigateSection]);

  useEffect(() => {
    let mounted = true;
    async function bootstrap() {
      setIsLoadingData(true);
      const [h, rls] = await Promise.allSettled([getHealth(), getDisposalRules()]);
      if (!mounted) return;
      if (h.status === 'fulfilled') setHealth(h.value);
      if (rls.status === 'fulfilled') setRules(rls.value);
      await refresh();
      if (h.status === 'rejected') setOffline(true);
      if (mounted) setIsLoadingData(false);
    }
    void bootstrap();
    return () => {
      mounted = false;
    };
  }, [refresh]);

  const handleScanCompleted = (result: PredictResponse) => {
    setActiveScan(result);
    void refresh();
  };

  const handleDisposalLogged = (scan: PredictResponse) => {
    setLoggedScanIds((prev) =>
      prev.includes(scan.scan_id) ? prev : [...prev, scan.scan_id]
    );
    void refresh();
  };

  const handleConfirmDisposalFromHistory = async (item: HistoryItem) => {
    try {
      await logDisposal({
        scan_id: item.scan_id,
        category: item.category,
        material_name: item.item_name,
      });
    } finally {
      await refresh();
    }
  };

  const handleFeedbackSubmitted = () => {
    void refresh();
  };

  const handleClarificationResolved = (
    scanId: string,
    finalCategory: WasteStreamCategory,
    rule: DisposalRule | null
  ) => {
    setActiveScan((prev) => {
      if (!prev || prev.scan_id !== scanId) return prev;
      return {
        ...prev,
        category: finalCategory,
        needs_clarification: false,
        material_name: rule?.material ?? prev.material_name,
        disposal_guidance: rule ? `Bin: ${rule.bin}` : prev.disposal_guidance,
        bin_label: rule?.bin ?? prev.bin_label,
        stream: rule?.stream ?? prev.stream,
        prep_steps: rule?.prep_steps ?? prev.prep_steps,
        dos: rule?.dos ?? prev.dos,
        donts: rule?.donts ?? prev.donts,
        rule_item: rule?.material ?? prev.rule_item,
        rule_id: rule?.id ?? prev.rule_id,
        unverified_guidance: rule ? rule.needs_verification : prev.unverified_guidance,
        verification_notes: rule?.verification_notes ?? prev.verification_notes,
        is_special_care: rule ? rule.bin.toLowerCase().includes('special') : prev.is_special_care,
      };
    });
    void refresh();
  };

  const handleOpenAssistantWithScan = (scan: PredictResponse) => {
    setActiveScan(scan);
    onNavigateSection('assistant');
  };

  const handleInspectHistoryItem = (item: HistoryItem) => {
    const hydrated: PredictResponse = {
      scan_id: item.scan_id,
      category: item.category,
      material_name: item.item_name,
      confidence: item.confidence ?? 0,
      top_predictions: [
        {
          category: item.category,
          label: item.item_name,
          probability: item.confidence ?? 0,
        },
      ],
      explanation: 'Loaded from your classification history.',
      disposal_guidance: item.bin ? `Bin: ${item.bin}` : '',
      prep_steps: [],
      needs_clarification: item.needs_clarification && !item.clarified,
      is_special_care: item.is_special_care,
            stream: item.stream,
      image_url: item.image_url ?? undefined,
      created_at: item.timestamp,
    };
    setActiveScan(hydrated);
    onNavigateSection('assistant');
  };

  const diversionRate = profile?.diversion_rate ?? 0;

  const paletteActions: PaletteAction[] = [
    { id: 'overview', label: 'Home', hint: 'Sorting chamber', run: () => onNavigateSection('overview') },
    { id: 'scan', label: 'Scan an item', hint: 'Camera or photo', run: () => onNavigateSection('scan') },
    { id: 'assistant', label: 'Assistant', hint: 'Ask about disposal', run: () => onNavigateSection('assistant') },
    { id: 'reports', label: 'Impact', hint: 'Clock, streak, badges', run: () => onNavigateSection('reports') },
    { id: 'history', label: 'History', hint: 'Past scans', run: () => onNavigateSection('history') },
    { id: 'guide', label: 'Disposal Guide', hint: 'Rules by item', run: () => onNavigateSection('guide') },
    { id: 'model', label: 'About & Model', hint: 'Accuracy and caveats', run: () => onNavigateSection('model') },
    { id: 'faq', label: 'FAQs', hint: 'Questions', run: () => onNavigateSection('faq') },
    { id: 'account', label: 'Account', hint: 'Rank, presenter mode', run: () => onNavigateSection('account') },
    {
      id: 'share',
      label: 'Share my impact card',
      hint: 'PNG of your numbers',
      run: () =>
        void shareImpactCard({
          diversionRate: profile?.diversion_rate ?? 0,
          itemsLogged: profile?.items_logged ?? 0,
          rank: profile?.rank ?? 'ROOKIE',
          streakDays: profile?.streak_days ?? 0,
          co2Kg: profile?.co2_saved_estimate_kg ?? 0,
          organic: profile?.organic_count,
          recyclable: profile?.recyclable_count,
          nonRecyclable: profile?.non_recyclable_count,
        }),
    },
    { id: 'presenter', label: preferences.presenterMode ? 'Presenter mode: turn off' : 'Presenter mode: turn on', hint: 'Larger text', run: () => updatePreferences({ presenterMode: !preferences.presenterMode }) },
    { id: 'protocol', label: 'Doomsday Protocol experience', hint: 'Cinematic landing', run: () => { window.location.href = '/protocol'; } },
    { id: 'home', label: 'Landing page', hint: 'Back to start', run: () => onReturnToLanding() },
  ];

  return (
    <DashboardShell
      offline={offline}
      health={health}
      presenterMode={preferences.presenterMode}
      activeSection={section}
      profile={profile}
      onNavigate={onNavigateSection}
      onReturnToLanding={onReturnToLanding}
    >
      {section === 'overview' && (
        <OverviewScreen
          profile={profile}
          history={history}
          isLoading={isLoadingData}
          onNavigate={onNavigateSection}
          onInspectHistoryItem={handleInspectHistoryItem}
        />
      )}

      {section === 'scan' && (
        <SmartScanScreen
          health={health}
          activeScan={activeScan}
          loggedScanIds={loggedScanIds}
          onScanCompleted={handleScanCompleted}
          onClearActiveScan={() => setActiveScan(null)}
          onDisposalLogged={handleDisposalLogged}
          onFeedbackSubmitted={handleFeedbackSubmitted}
          onOpenAssistantWithScan={handleOpenAssistantWithScan}
          incomingFile={pendingFile}
          onIncomingFileConsumed={() => setPendingFile(null)}
          onClarificationResolved={handleClarificationResolved}
        />
      )}

      {section === 'assistant' && (
        <AssistantScreen
          health={health}
          activeScan={activeScan}
          loggedScanIds={loggedScanIds}
          diversionRate={diversionRate}
          language={preferences.language}
          onLanguageChange={(lang) => updatePreferences({ language: lang })}
          messages={chatMessages}
          sessionId={chatSessionId}
          onMessagesChange={setChatMessages}
          onSessionIdChange={(id) => setChatSessionId(id || null)}
          onClarificationResolved={handleClarificationResolved}
          onDisposalLogged={handleDisposalLogged}
          onClearScanContext={() => setActiveScan(null)}
          onNavigateToScan={() => onNavigateSection('scan')}
        />
      )}

      {section === 'reports' && (
        <ReportsScreen
          profile={profile}
          globalStats={globalStats}
          history={history}
        />
      )}

      {section === 'history' && (
        <HistoryScreen
          history={history}
          isLoading={isLoadingData}
          onAskAssistantAboutHistory={handleInspectHistoryItem}
          onConfirmDisposalFromHistory={handleConfirmDisposalFromHistory}
        />
      )}

      {section === 'guide' && (
        <SortingGuideScreen rules={rules} isLoading={isLoadingData} />
      )}

      {section === 'model' && <ModelIntelligenceScreen />}

      {section === 'faq' && <FaqScreen />}

      {section === 'account' && (
        <AccountScreen
          profile={profile}
          deviceId={deviceId}
          preferences={preferences}
          onUpdatePreferences={updatePreferences}
        />
      )}
      <CommandPalette open={paletteOpen} actions={paletteActions} onClose={() => setPaletteOpen(false)} />
      {dropActive && (
        <div aria-hidden="true" className="fixed inset-0 z-[75] flex items-center justify-center bg-[#6FBF73]/10 backdrop-blur-sm border-4 border-dashed border-[#6FBF73]/70 pointer-events-none">
          <p className="text-xl font-semibold text-white">Drop a photo to scan it</p>
        </div>
      )}
      {rankUp && <RankUp from={rankUp.from} to={rankUp.to} onClose={() => setRankUp(null)} />}
    </DashboardShell>
  );
};
