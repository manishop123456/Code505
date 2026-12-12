export type WasteCategory = 'ORGANIC' | 'RECYCLABLE' | 'NON-RECYCLABLE';

export type ScreenId =
  | 'overview'
  | 'scan'
  | 'assistant'
  | 'guide'
  | 'impact'
  | 'history'
  | 'settings';

export type VerificationStatus = 'verified' | 'pending_verification';

export interface PredictionCandidate {
  label: string;
  category: WasteCategory;
  probability: number;
  note: string;
}

export interface ClarificationOption {
  id: string;
  label: string;
  detail: string;
  resolvedCategory: WasteCategory;
  resolvedConfidence: number;
  resolvedBin: string;
  resolvedSteps: string[];
  resolvedCircularTip: string;
}

export interface ScanSample {
  id: string;
  shortLabel: string;
  title: string;
  materialSummary: string;
  imageUrl: string;
  category: WasteCategory;
  confidence: number;
  isLowConfidence?: boolean;
  topPredictions: PredictionCandidate[];
  binName: string;
  verificationStatus: VerificationStatus;
  estimatedWeightKg: number;
  co2SavedKg: number;
  prepChecklist: string[];
  circularTip: string;
  clarificationQuestion?: string;
  clarificationOptions?: ClarificationOption[];
}

export interface ScanHistoryRecord {
  id: string;
  sampleId: string;
  title: string;
  materialSummary: string;
  imageUrl: string;
  category: WasteCategory;
  confidence: number;
  binName: string;
  weightKg: number;
  co2SavedKg: number;
  scanDateLabel: string;
  status: 'Logged (Demo)' | 'Logged (Session)' | 'Clarified (Session)';
  prepChecklist: string[];
  circularTip: string;
  topPredictions: PredictionCandidate[];
  verificationStatus: VerificationStatus;
  isSessionRecord: boolean;
}

export interface MaterialGuideItem {
  id: string;
  name: string;
  category: WasteCategory;
  commonExamples: string;
  preparationChecklist: string[];
  cleaningNote: string;
  separationNote: string;
  disposalRecommendation: string;
  dos: string[];
  donts: string[];
  contaminationTip: string;
  verificationStatus: VerificationStatus;
  verificationNote: string;
}

export interface DisposalRecommendation {
  category: WasteCategory;
  binName: string;
  summary: string;
  steps: string[];
  verificationStatus?: VerificationStatus;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  linkedScanTitle?: string;
  recommendation?: DisposalRecommendation;
}

export interface UserPreferences {
  enableEngagement: boolean;
  weeklyGoalItems: number;
  reducedMotionOverride: boolean;
  showVerificationBadges: boolean;
  regionLabel: string;
}

export interface ToastNotice {
  id: string;
  title: string;
  detail?: string;
  tone: 'emerald' | 'sky' | 'amber';
}
