export type {
  ApiErrorInfo,
  BackendHealth as HealthResponse,
  ChatRequest,
  ChatResponse,
  DisposalRule,
  ExplainResponse as ExplainabilityResponse,
  FeedbackRequest,
  FeedbackResponse,
  HistoryItem as ScanHistoryItem,
  LogDisposalRequest,
  LogDisposalResponse,
  PredictResponse,
  PredictionScore,
  StationRank,
  SupportedLanguage,
  SwmStream,
  UserStationProfile as UserProfileResponse,
  WasteStreamCategory,
} from '../dashboard/types';

export interface MetricsResponse {
  architecture: string;
  overall_test_accuracy: number;
  test_macro_f1: number;
  test_images: number;
  clarification_routed_count: number;
  clarification_routed_percent: number;
  auto_classified_count: number;
  auto_classified_subset_accuracy: number;
  non_recyclable_precision_before: number;
  non_recyclable_precision_after: number;
  classes: {
    name: 'ORGANIC' | 'RECYCLABLE' | 'NON-RECYCLABLE';
    precision: number;
    recall: number;
    f1: number;
  }[];
  dataset_splits: {
    train: { organic: number; recyclable: number; non_recyclable: number };
    validation: { organic: number; recyclable: number; non_recyclable: number };
    test: { organic: number; recyclable: number; non_recyclable: number };
  };
  data_cleaning: {
    train_copy_test_duplicates_removed: number;
    duplicate_images_removed: number;
    conflicting_label_images_removed: number;
    failed_to_decode: number;
  };
}

export interface GlobalStatisticsResponse {
  total_scans: number;
  confirmed_disposals: number;
  organic_count: number;
  recyclable_count: number;
  non_recyclable_count: number;
  special_care_count: number;
  diversion_rate: number;
  co2_saved_estimate_kg: number;
  items_teaching_model?: number;
}
