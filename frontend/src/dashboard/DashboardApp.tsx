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
import { adapterGetMetrics } from '../api/frontendAdapter';
import { GlobalStatisticsResponse, MetricsResponse } from '../api/types';
import {
  DEMO_SCAN_PRESETS,
  computeDemoProfile,
} from './data/mumbaiRulesAndFaq';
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
      };
    }
  } catch {
    // ignore storage errors
  }
  return {
    language: 'en',
    compactDensity: false,
    showConfidenceBars: true,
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
  const [metrics, setMetrics] = useState<MetricsResponse>(() =>
    adapterGetMetrics()
  );
  const [feedbackCount, setFeedbackCount] = useState(0);

  const [activeScan, setActiveScan] = useState<PredictResponse | null>(
    DEMO_SCAN_PRESETS[0]
  );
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

  useEffect(() => {
    let mounted = true;
    async function bootstrap() {
      setIsLoadingData(true);
      try {
        const [h, me, hist, rls, met, globalData] = await Promise.all([
          getHealth(),
          getUserProfile(),
          getScanHistory(20),
          getDisposalRules(),
          getMetrics(),
          getGlobalStatistics(),
        ]);
        if (!mounted) return;
        setHealth(h);
        setProfile(me);
        setHistory(hist);
        setLoggedScanIds(
          hist.filter((i) => i.confirmed_disposal).map((i) => i.scan_id)
        );
        setRules(rls);
        setMetrics(met);
        setGlobalStats(globalData);
      } finally {
        if (mounted) setIsLoadingData(false);
      }
    }
    void bootstrap();
    return () => {
      mounted = false;
    };
  }, []);

  const handleScanCompleted = (result: PredictResponse) => {
    setActiveScan(result);
    const newItem: HistoryItem = {
      scan_id: result.scan_id,
      image_url: result.image_url ?? null,
      item_name: result.material_name || result.category,
      category: result.category,
      confidence: result.confidence,
      timestamp: result.created_at,
      needs_clarification: result.needs_clarification,
      clarified: false,
      confirmed_disposal: false,
      is_special_care: result.is_special_care,
      stream: result.stream,
      co2_estimate_kg:
        result.category === 'ORGANIC'
          ? 0.22
          : result.category === 'RECYCLABLE'
            ? 0.34
            : 0,
    };

    setHistory((prev) => {
      const next = [newItem, ...prev.filter((h) => h.scan_id !== result.scan_id)];
      setProfile(computeDemoProfile(deviceId, next, feedbackCount));
      return next;
    });
  };

  const handleDisposalLogged = (scan: PredictResponse) => {
    setLoggedScanIds((prev) =>
      prev.includes(scan.scan_id) ? prev : [...prev, scan.scan_id]
    );
    setHistory((prev) => {
      const next = prev.map((item) =>
        item.scan_id === scan.scan_id
          ? { ...item, confirmed_disposal: true }
          : item
      );
      setProfile(computeDemoProfile(deviceId, next, feedbackCount));
      return next;
    });
    void getGlobalStatistics().then((g) => setGlobalStats(g));
  };

  const handleConfirmDisposalFromHistory = (item: HistoryItem) => {
    void logDisposal({
      scan_id: item.scan_id,
      category: item.category,
      material_name: item.item_name,
    });
    setLoggedScanIds((prev) =>
      prev.includes(item.scan_id) ? prev : [...prev, item.scan_id]
    );
    setHistory((prev) => {
      const next = prev.map((h) =>
        h.scan_id === item.scan_id ? { ...h, confirmed_disposal: true } : h
      );
      setProfile(computeDemoProfile(deviceId, next, feedbackCount));
      return next;
    });
    void getGlobalStatistics().then((g) => setGlobalStats(g));
  };

  const handleFeedbackSubmitted = () => {
    setFeedbackCount((prev) => {
      const next = prev + 1;
      setProfile(computeDemoProfile(deviceId, history, next));
      return next;
    });
    void getGlobalStatistics().then((g) => setGlobalStats(g));
  };

  const handleClarificationResolved = (
    scanId: string,
    finalCategory: WasteStreamCategory,
    rule: string | null
  ) => {
    setActiveScan((prev) => {
      if (!prev || prev.scan_id !== scanId) return prev;
      return {
        ...prev,
        category: finalCategory,
        needs_clarification: false,
        disposal_guidance: rule || prev.disposal_guidance,
      };
    });

    setHistory((prev) => {
      const next = prev.map((item) =>
        item.scan_id === scanId
          ? {
              ...item,
              category: finalCategory,
              needs_clarification: false,
              clarified: true,
            }
          : item
      );
      setProfile(computeDemoProfile(deviceId, next, feedbackCount));
      return next;
    });
  };

  const handleOpenAssistantWithScan = (scan: PredictResponse) => {
    setActiveScan(scan);
    if (scan.needs_clarification) {
      const alreadyPrompted = chatMessages.some(
        (m) => m.scanId === scan.scan_id && m.role === 'assistant'
      );
      if (!alreadyPrompted) {
        setChatMessages((prev) => [
          ...prev,
          {
            id: `clarify-${Date.now()}`,
            role: 'assistant',
            content: `Confidence on **${scan.material_name || 'your photograph'}** is **${scan.confidence}%** — **NOT SURE YET**.\n\n${
              scan.clarification_prompt ||
              'Select the option that best matches the material so we can confirm the right disposal stream.'
            }`,
            timestamp: new Date().toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
            }),
            scanId: scan.scan_id,
            chips: scan.clarification_chips || [
              'Yes — shiny foil or plastic liner inside',
              'No — plain dry paper inside and out',
              'It is soiled with food or oil',
            ],
            provider: 'ReChakra Agent',
          },
        ]);
      }
    }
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
      disposal_guidance:
        item.category === 'ORGANIC'
          ? 'Route to the Wet / Organic biodegradable stream.'
          : item.category === 'RECYCLABLE'
            ? 'Ensure clean and dry, then place in the Dry recyclable stream.'
            : 'Keep isolated in the Non-Recyclable or Special Care stream.',
      prep_steps: [
        'Verify the item is free from cross-stream residue before disposal.',
      ],
      needs_clarification: item.needs_clarification && !item.clarified,
      is_special_care: item.is_special_care,
      explain_enabled: health?.explain_enabled ?? true,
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
          feedbackCount={feedbackCount}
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

      {section === 'model' && <ModelIntelligenceScreen metrics={metrics} />}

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
