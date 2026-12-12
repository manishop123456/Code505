import React, { useCallback, useEffect, useMemo, useState } from 'react';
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
    </DashboardShell>
  );
};
