/**
 * Isolated Frontend Data Adapter
 * ------------------------------
 * Strictly separated from the live FastAPI HTTP client (`src/api/client.ts`).
 * Supplies representative reference data so the complete frontend UI can be
 * demonstrated and explored independently before connecting the FastAPI backend.
 */

import {
  DEMO_INITIAL_HISTORY,
  DEMO_SCAN_PRESETS,
  MODEL_INTELLIGENCE_DATA,
  MUMBAI_DISPOSAL_RULES,
  computeDemoProfile,
} from '../dashboard/data/mumbaiRulesAndFaq';
import { generateDemoGradCamHeatmap } from '../dashboard/utils/imageProcessor';
import { getDeviceId } from './config';
import {
  ChatResponse,
  DisposalRule,
  ExplainabilityResponse,
  FeedbackRequest,
  FeedbackResponse,
  GlobalStatisticsResponse,
  HealthResponse,
  LogDisposalRequest,
  LogDisposalResponse,
  MetricsResponse,
  PredictResponse,
  ScanHistoryItem,
  SupportedLanguage,
  UserProfileResponse,
} from './types';

let adapterHistory: ScanHistoryItem[] = [...DEMO_INITIAL_HISTORY];
let adapterFeedbackCount = 0;

export function adapterGetHealth(): HealthResponse {
  return {
    ok: true,
    is_dummy_model: false,
    gemini_enabled: false,
    explain_enabled: true,
    db_ok: true,
    model_version: 'MobileNetV3-Large',
    confidence_threshold: 0.72,
    nonrec_threshold: 0.68,
  };
}

export function adapterPredictImage(
  file: File,
  previewUrl?: string
): PredictResponse {
  const lower = file.name.toLowerCase();
  let template = DEMO_SCAN_PRESETS[1];
  if (
    lower.includes('coffee') ||
    lower.includes('food') ||
    lower.includes('organic') ||
    lower.includes('peel')
  ) {
    template = DEMO_SCAN_PRESETS[0];
  } else if (
    lower.includes('cardboard') ||
    lower.includes('box') ||
    lower.includes('carton')
  ) {
    template = DEMO_SCAN_PRESETS[2];
  } else if (
    lower.includes('cup') ||
    lower.includes('foil') ||
    lower.includes('wrapper')
  ) {
    template = DEMO_SCAN_PRESETS[3];
  } else if (
    lower.includes('pouch') ||
    lower.includes('bag') ||
    lower.includes('unclear')
  ) {
    template = DEMO_SCAN_PRESETS[4];
  }

  const scanId = `scan-${Date.now().toString(36)}`;
  const resolvedUrl = previewUrl || URL.createObjectURL(file);

  return {
    ...template,
    scan_id: scanId,
    material_name: file.name.replace(/\.[^.]+$/, '') || template.material_name,
    image_url: resolvedUrl,
    is_demo: true,
    created_at: new Date().toISOString(),
  };
}

export function adapterGetExplainability(scanId: string): ExplainabilityResponse {
  return {
    scan_id: scanId,
    heatmap_url: generateDemoGradCamHeatmap(scanId),
    width: 448,
    height: 448,
    highlighted_regions:
      'Highlighted warm regions indicate the primary surface textures, reflections, and structural contours weighted by MobileNetV3-Large.',
    is_demo: true,
  };
}

export function adapterSendChatMessage(
  message: string,
  scanId: string | null,
  sessionId: string | null,
  language: SupportedLanguage,
  activeScan?: PredictResponse | null,
  diversionRate = 0.71
): ChatResponse {
  const q = message.toLowerCase();
  const nextSession = sessionId || `session-${Date.now().toString(36)}`;

  const langPrefix =
    language === 'hi'
      ? '**[हिन्दी]** '
      : language === 'mr'
        ? '**[मराठी]** '
        : '';

  if (activeScan?.needs_clarification || (scanId && (q.includes('liner') || q.includes('plain paper') || q.includes('matte') || q.includes('clean and dry') || q.includes('oil') || q.includes('grease')))) {
    // Immediate resolution if shiny foil/plastic liner or oil/food stain
    if (
      q.includes('shiny') ||
      q.includes('foil') ||
      q.includes('plastic liner') ||
      q.includes('soiled') ||
      q.includes('stained') ||
      q.includes('oil') ||
      q.includes('grease')
    ) {
      return {
        reply: `${langPrefix}Got it — multi-layer foil, plastic lamination, or oil-stained fibres cannot be repulped by standard paper mills.\n\n**Final Bin: Non-Recyclable Residual.**`,
        session_id: nextSession,
        chips: [],
        resolved: true,
        final_category: 'NON-RECYCLABLE',
        rule: 'Keep dry and place in the Non-Recyclable residual bin so clean dry paper and PET remain uncontaminated.',
        provider: 'ReChakra Offline Agent',
      };
    }

    // Question 2 of 2 when user confirms plain paper or matte surface
    if (
      q.includes('plain') ||
      q.includes('paper inside') ||
      q.includes('matte')
    ) {
      return {
        reply: `${langPrefix}**Question 2 of 2:** Great — uncoated paper can often be recycled. Is the inside completely clean and dry, or is it stained with food oil or grease?`,
        session_id: nextSession,
        chips: [
          'Clean and dry',
          'Stained with oil or food residue',
        ],
        resolved: false,
        final_category: null,
        rule: null,
        provider: 'ReChakra Offline Agent',
      };
    }

    // Resolution after Question 2 ("Clean and dry")
    if (q.includes('clean and dry')) {
      return {
        reply: `${langPrefix}Confirmed — clean, dry, uncoated kraft paper resolves directly to **RECYCLABLE**.\n\n**Final Bin: Dry Recyclable Bin.**`,
        session_id: nextSession,
        chips: [],
        resolved: true,
        final_category: 'RECYCLABLE',
        rule: 'Flatten the clean, dry uncoated kraft pouch and place it in the Dry recyclable bin.',
        provider: 'ReChakra Offline Agent',
      };
    }
  }

  if (q.includes('batter') || q.includes('e-waste') || q.includes('hazardous') || q.includes('special')) {
    return {
      reply: `${langPrefix}**Special-Care Battery Handling (SWM Rules 2026)**\n\n- **Isolate immediately**: Never discard AA, AAA, button-cell, or lithium-ion batteries in regular Wet or Dry household bins.\n- **Tape terminals**: Apply non-conductive tape over battery ends to prevent short-circuit sparks during storage.\n- **Store dry & hand over safely**: Keep in a cool, dry container away from heat until you can hand them to an authorized e-waste or battery take-back channel.\n\n*UNVERIFIED — GENERAL GUIDANCE: Check your housing society or authorized e-waste collection drive for local handover availability.*`,
      session_id: nextSession,
      chips: ['Can this material be reused?', 'How should I dispose of this item?'],
      resolved: false,
      final_category: null,
      rule: null,
      provider: 'ReChakra Offline Agent',
    };
  }

  if (q.includes('reuse') || q.includes('reused') || q.includes('upcycle')) {
    const itemRef = activeScan?.material_name
      ? `for **${activeScan.material_name}**`
      : 'before recycling or disposal';
    return {
      reply: `${langPrefix}**Circular Reuse Guidance ${itemRef}**\n\n- **Glass jars & rigid PP tubs**: Wash thoroughly and reuse for dry pantry storage, spice refills, or hardware organizers.\n- **Corrugated cartons**: Flatten and reuse for parcel shipping or storage before entering the Dry paper stream.\n- **Spent coffee grounds**: Reuse in small amounts as nitrogen-rich aerobic compost input or odor absorber before composting.\n- **Multi-layer foils & PE-lined cups**: Avoid reusing for hot food or drinks; focus on switching to a reusable steel tumbler or glass container.`,
      session_id: nextSession,
      chips: ['Does this material need cleaning?', 'What happens after recycling?'],
      resolved: false,
      final_category: null,
      rule: null,
      provider: 'ReChakra Offline Agent',
    };
  }

  if (q.includes('doomsday')) {
    const minutes = (2 + 13 * diversionRate).toFixed(1);
    return {
      reply: `${langPrefix}The **Doomsday Clock** is a visual metaphor driven by your confirmed waste diversion rate:\n\n- Formula: \`minutesToMidnight = 2 + (13 × diversion_rate)\`\n- Range: **2.0 to 15.0 minutes** to midnight\n- Current reading: **${minutes} minutes** (at ${(diversionRate * 100).toFixed(1)}% confirmed diversion)\n\nIt is strictly a visual metaphor — not a real environmental prediction.`,
      session_id: nextSession,
      chips: ['Does this material need cleaning?', 'What happens after recycling?'],
      resolved: false,
      final_category: null,
      rule: null,
      provider: 'ReChakra Offline Agent',
    };
  }

  if (q.includes('clean') || q.includes('wash') || q.includes('rinse')) {
    return {
      reply: `${langPrefix}**Yes — dry recyclables should be empty and lightly rinsed.** A quick water rinse and air-drying prevents liquid, milk, or oil residue from contaminating clean paper and cardboard bundles.`,
      session_id: nextSession,
      chips: ['Can this material be reused?', 'What happens after recycling?'],
      resolved: false,
      final_category: null,
      rule: null,
      provider: 'ReChakra Offline Agent',
    };
  }

  if (q.includes('after recycling') || q.includes('happens')) {
    return {
      reply: `${langPrefix}Segregated **Dry** materials reach recovery facilities where PET is flaked into rPET resin, aluminum is remelted with major energy savings, and clean kraft board is repulped. **Wet** organics go to Organic Waste Converters (OWCs) to create soil compost.\n\n- **Reuse suggestion**: Clean glass jars and sturdy PP tubs can be reused for dry pantry storage before entering recycling.`,
      session_id: nextSession,
      chips: ['Can this material be reused?', 'Does this material need cleaning?'],
      resolved: false,
      final_category: null,
      rule: null,
      provider: 'ReChakra Offline Agent',
    };
  }

  if (
    activeScan &&
    (q.includes('dispose') ||
      q.includes('explain') ||
      q.includes('why') ||
      q.includes('this') ||
      q.includes('scan') ||
      q.includes('recyclable'))
  ) {
    if (activeScan.needs_clarification) {
      return {
        reply: `${langPrefix}Confidence on **${activeScan.material_name || 'this photograph'}** is **${activeScan.confidence}%** — **NOT SURE YET.**\n\n${activeScan.clarification_prompt || 'Please select the inner material condition below:'}`,
        session_id: nextSession,
        chips: activeScan.clarification_chips || [
          'Yes — shiny foil or plastic liner inside',
          'No — plain dry paper inside and out',
          'It is soiled with food or oil',
        ],
        resolved: false,
        final_category: null,
        rule: null,
        provider: 'ReChakra Offline Agent',
      };
    }

    return {
      reply: `${langPrefix}**Active Scan — ${activeScan.material_name || activeScan.category}**\n\n- Category: **${activeScan.category}** (${activeScan.confidence}% confidence)\n- Visual basis: ${activeScan.explanation}\n- Disposal guidance: ${activeScan.disposal_guidance}`,
      session_id: nextSession,
      chips: ['Does this material need cleaning?', 'Can this material be reused?'],
      resolved: false,
      final_category: null,
      rule: null,
      provider: 'ReChakra Offline Agent',
    };
  }

  return {
    reply: `${langPrefix}I am your **ReChakra AI Sustainability Agent**. Ask how to dispose of your scanned item, check SWM Rules 2026 preparation steps, handle batteries safely, or explore reuse ideas.`,
    session_id: nextSession,
    chips: [
      'How should I dispose of this item?',
      'Does this material need cleaning?',
      'How do I handle batteries safely?',
    ],
    resolved: false,
    final_category: null,
    rule: null,
    provider: 'ReChakra Offline Agent',
  };
}

export function adapterLogDisposal(
  data: LogDisposalRequest
): LogDisposalResponse {
  const existing = adapterHistory.find((i) => i.scan_id === data.scan_id);
  if (existing?.confirmed_disposal) {
    return {
      ok: true,
      logged_at: existing.timestamp,
      duplicate: true,
      message: 'Disposal already logged for this scan.',
    };
  }

  if (existing) {
    adapterHistory = adapterHistory.map((item) =>
      item.scan_id === data.scan_id
        ? { ...item, confirmed_disposal: true }
        : item
    );
  } else {
    adapterHistory = [
      {
        scan_id: data.scan_id,
        image_url: null,
        item_name: data.material_name || data.category,
        category: data.category,
        confidence: null,
        timestamp: new Date().toISOString(),
        needs_clarification: false,
        clarified: false,
        confirmed_disposal: true,
        co2_estimate_kg:
          data.category === 'ORGANIC'
            ? 0.22
            : data.category === 'RECYCLABLE'
              ? 0.34
              : 0,
      },
      ...adapterHistory,
    ];
  }

  return {
    ok: true,
    logged_at: new Date().toISOString(),
    duplicate: false,
    message: 'Disposal confirmed and added to your sustainability impact.',
  };
}

export function adapterSubmitFeedback(
  data: FeedbackRequest
): FeedbackResponse {
  adapterFeedbackCount += 1;
  return {
    ok: true,
    message: `Correction recorded as ${data.correct_category}. Thank you for improving classification accuracy.`,
  };
}

export function adapterGetMetrics(): MetricsResponse {
  const m = MODEL_INTELLIGENCE_DATA;
  return {
    architecture: m.architecture,
    overall_test_accuracy: m.overallTestAccuracy,
    test_macro_f1: m.testMacroF1,
    test_images: m.testImages,
    clarification_routed_count: m.clarificationRoutedCount,
    clarification_routed_percent: m.clarificationRoutedPercent,
    auto_classified_count: m.autoClassifiedCount,
    auto_classified_subset_accuracy: m.autoClassifiedSubsetAccuracy,
    non_recyclable_precision_before: m.nonRecyclablePrecisionBefore,
    non_recyclable_precision_after: m.nonRecyclablePrecisionAfter,
    classes: m.classes.map(({ name, precision, recall, f1 }) => ({
      name,
      precision,
      recall,
      f1,
    })),
    dataset_splits: {
      train: { organic: 10412, recyclable: 8490, non_recyclable: 488 },
      validation: { organic: 1837, recyclable: 1498, non_recyclable: 105 },
      test: { organic: 1401, recyclable: 1112, non_recyclable: 104 },
    },
    data_cleaning: {
      train_copy_test_duplicates_removed: 285,
      duplicate_images_removed: 40,
      conflicting_label_images_removed: 2,
      failed_to_decode: 0,
    },
  };
}

export function adapterGetUserProfile(): UserProfileResponse {
  return computeDemoProfile(getDeviceId(), adapterHistory, adapterFeedbackCount);
}

export function adapterGetScanHistory(limit = 20): ScanHistoryItem[] {
  return adapterHistory.slice(0, limit);
}

export function adapterGetDisposalRules(): DisposalRule[] {
  return MUMBAI_DISPOSAL_RULES;
}

export function adapterGetGlobalStatistics(): GlobalStatisticsResponse {
  const profile = adapterGetUserProfile();
  // Community totals include your device's live logged activity plus collective station activity
  const organic = 148 + profile.organic_count;
  const recyclable = 184 + profile.recyclable_count;
  const nonRecyclable = 72 + profile.non_recyclable_count;
  const specialCare = 19 + profile.special_care_count;
  const ordinaryTotal = organic + recyclable + nonRecyclable;
  return {
    total_scans: 512 + profile.total_scans,
    confirmed_disposals: ordinaryTotal + specialCare,
    organic_count: organic,
    recyclable_count: recyclable,
    non_recyclable_count: nonRecyclable,
    special_care_count: specialCare,
    diversion_rate: ordinaryTotal > 0 ? (organic + recyclable) / ordinaryTotal : 0,
    co2_saved_estimate_kg: Number(
      (94.6 + (profile.co2_saved_estimate_kg ?? 0)).toFixed(2)
    ),
    items_teaching_model: 34 + (profile.feedback_count ?? 0),
  };
}
