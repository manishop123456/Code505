import React from 'react';
import { motion } from 'motion/react';
import { AnimatedNumber } from '../../components/AnimatedNumber';
import { MetricsResponse } from '../../api/types';
import { CATEGORY_THEME } from '../components/categoryStyles';

interface ModelIntelligenceScreenProps {
  metrics: MetricsResponse;
}

export const ModelIntelligenceScreen: React.FC<ModelIntelligenceScreenProps> = ({
  metrics,
}) => {
  const trainTotal =
    metrics.dataset_splits.train.organic +
    metrics.dataset_splits.train.recyclable +
    metrics.dataset_splits.train.non_recyclable;
  const valTotal =
    metrics.dataset_splits.validation.organic +
    metrics.dataset_splits.validation.recyclable +
    metrics.dataset_splits.validation.non_recyclable;
  const testTotal =
    metrics.dataset_splits.test.organic +
    metrics.dataset_splits.test.recyclable +
    metrics.dataset_splits.test.non_recyclable;

  const classNotes: Record<'ORGANIC' | 'RECYCLABLE' | 'NON-RECYCLABLE', string> = {
    ORGANIC:
      'High recall on kitchen peels, coffee grounds, and biodegradable biomass with distinct organic surface texture.',
    RECYCLABLE:
      'Strong precision across clean PET bottles, aluminum cans, glass jars, and dry corrugated cardboard.',
    'NON-RECYCLABLE':
      'Smallest training set (488 images from the trash class of Kaggle Garbage Classification). Uncertainty routing raised auto-classified precision to 0.792.',
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="space-y-2 pb-6 border-b border-white/10">
        <div className="flex flex-wrap items-center gap-x-2 text-xs text-[#8FA895]">
          <span>ABOUT & MODEL CARD</span>
          <span aria-hidden="true">·</span>
          <span>SURVIVAL STATION · CODE505</span>
        </div>
        <h1
          className="text-2xl sm:text-3xl font-semibold tracking-tight text-white"
          style={{ letterSpacing: '-0.03em' }}
        >
          How ReChakra Works & Model Card
        </h1>
        <p className="text-sm text-zinc-400 max-w-3xl">
          How the vision model and 2-question agent work together, our real held-out
          test accuracy numbers, known limitations, and the team behind Survival
          Station.
        </p>
      </div>

      {/* How It Works (4-Step System Flow) */}
      <section className="rounded-2xl border border-white/10 bg-[#0B0D10] p-6 space-y-5">
        <div>
          <p className="text-[11px] font-medium tracking-[0.14em] text-[#8FA895]">
            HOW IT WORKS
          </p>
          <h2 className="text-lg font-medium text-white mt-0.5">
            Four-Stage Waste Sorting Pipeline
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            {
              step: '01',
              title: 'Capture or Sample',
              body: 'Snap a photo, upload an image (JPEG/PNG/WebP/HEIC), or test 5 built-in samples offline without camera or Wi-Fi.',
            },
            {
              step: '02',
              title: 'MobileNetV3-Large Vision',
              body: 'A 3-class CNN predicts Organic, Recyclable, or Non-Recyclable with calibrated confidence and 448×448 Grad-CAM focus maps.',
            },
            {
              step: '03',
              title: 'Confidence Gate & Agent',
              body: 'If confidence is low, the orb pulses grey and the Assistant asks up to 2 tap-to-answer questions before assigning the final bin.',
            },
            {
              step: '04',
              title: 'Confirm, Log & Teach',
              body: 'Nothing counts until you tap Confirm & Log. Corrections are stored separately as “items teaching the model”.',
            },
          ].map((stage) => (
            <div
              key={stage.step}
              className="rounded-xl border border-white/10 bg-black/40 p-4 space-y-2"
            >
              <span className="text-[11px] font-mono text-[#6FBF73]">
                STEP {stage.step}
              </span>
              <p className="text-sm font-medium text-white">{stage.title}</p>
              <p className="text-xs text-zinc-400 leading-relaxed">
                {stage.body}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Headline Verified Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 tabular-nums">
        <div className="rounded-2xl border border-white/10 bg-[#0B0D10] p-5 space-y-1">
          <p className="text-xs text-zinc-400">Architecture</p>
          <p className="text-xl font-semibold text-white mt-1">
            {metrics.architecture}
          </p>
          <p className="text-[11px] text-zinc-500">Three-class vision backbone</p>
        </div>

        <div className="rounded-2xl border border-[#6FBF73]/30 bg-[#0B0D10] p-5 space-y-1">
          <p className="text-xs text-[#6FBF73]">Overall Test Accuracy</p>
          <p className="text-3xl font-semibold text-white mt-1">
            <AnimatedNumber
              value={metrics.overall_test_accuracy}
              decimals={1}
              suffix="%"
            />
          </p>
          <p className="text-[11px] text-zinc-500">
            All {metrics.test_images.toLocaleString()} held-out test images
          </p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#0B0D10] p-5 space-y-1">
          <p className="text-xs text-zinc-400">Test Macro-F1</p>
          <p className="text-3xl font-semibold text-white mt-1">
            <AnimatedNumber value={metrics.test_macro_f1} decimals={3} />
          </p>
          <p className="text-[11px] text-zinc-500">Unweighted 3-class mean</p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#0B0D10] p-5 space-y-1">
          <p className="text-xs text-zinc-400">Held-Out Test Set</p>
          <p className="text-3xl font-semibold text-white mt-1">
            <AnimatedNumber value={metrics.test_images} />
          </p>
          <p className="text-[11px] text-zinc-500">Evaluated photographs</p>
        </div>
      </div>

      {/* Class-Wise Performance */}
      <section className="rounded-2xl border border-white/10 bg-[#0B0D10] p-6 space-y-6">
        <div>
          <p className="text-[11px] font-medium tracking-[0.14em] text-zinc-400">
            PER-CLASS PERFORMANCE
          </p>
          <h2 className="text-lg font-medium text-white mt-0.5">
            Precision, Recall & F1-Score
          </h2>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {metrics.classes.map((cls) => {
            const theme = CATEGORY_THEME[cls.name];
            return (
              <div
                key={cls.name}
                className="rounded-xl border border-white/10 bg-black/40 p-5 space-y-4"
              >
                <div className="flex items-center justify-between">
                  <span className={`text-sm font-semibold ${theme.textClass}`}>
                    {cls.name}
                  </span>
                  <span className="text-xs font-mono text-zinc-400 tabular-nums">
                    F1 {cls.f1.toFixed(3)}
                  </span>
                </div>

                <div className="space-y-3 tabular-nums">
                  {[
                    { label: 'Precision', value: cls.precision },
                    { label: 'Recall', value: cls.recall },
                    { label: 'F1-Score', value: cls.f1 },
                  ].map((item) => (
                    <div key={item.label} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-zinc-400">{item.label}</span>
                        <span className="text-white font-medium">
                          {item.value.toFixed(3)}
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                        <motion.div
                          className="h-full rounded-full"
                          style={{ backgroundColor: theme.hex }}
                          initial={{ width: 0 }}
                          animate={{ width: `${item.value * 100}%` }}
                          transition={{ duration: 0.7 }}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                <p className="text-xs text-zinc-400 leading-relaxed pt-2 border-t border-white/10">
                  {classNotes[cls.name]}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Clarification Routing Results */}
      <section className="rounded-2xl border border-white/10 bg-[#0B0D10] p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-medium tracking-[0.14em] text-zinc-400">
              HUMAN-IN-THE-LOOP SAFETY
            </p>
            <h2 className="text-lg font-medium text-white mt-0.5">
              Clarification Routing Results
            </h2>
          </div>
          <span className="text-xs font-medium text-[#D97757]">
            Auto-classified subset accuracy (0.937) is distinct from overall test accuracy (90.6%)
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 tabular-nums">
          <div className="rounded-xl border border-white/10 bg-black/40 p-5 space-y-1.5">
            <p className="text-xs text-zinc-400">Routed to Clarification</p>
            <p className="text-2xl font-semibold text-[#D97757]">
              {metrics.clarification_routed_percent}% ({metrics.clarification_routed_count}{' '}
              images)
            </p>
            <p className="text-xs text-zinc-400">
              Uncertain items trigger “NOT SURE YET” rather than silent guessing.
            </p>
          </div>

          <div className="rounded-xl border border-white/10 bg-black/40 p-5 space-y-1.5">
            <p className="text-xs text-zinc-400">
              Non-Recyclable Precision Gain
            </p>
            <p className="text-2xl font-semibold text-[#6FBF73]">
              {metrics.non_recyclable_precision_before.toFixed(3)} →{' '}
              {metrics.non_recyclable_precision_after.toFixed(3)}
            </p>
            <p className="text-xs text-zinc-400">
              Measured across the {metrics.auto_classified_count.toLocaleString()}{' '}
              remaining auto-classified images.
            </p>
          </div>

          <div className="rounded-xl border border-white/10 bg-black/40 p-5 space-y-1.5">
            <p className="text-xs text-zinc-400">
              Auto-Classified Subset Accuracy
            </p>
            <p className="text-2xl font-semibold text-[#4FA8D8]">
              {metrics.auto_classified_subset_accuracy.toFixed(3)} (93.7%)
            </p>
            <p className="text-xs text-zinc-400">
              Subset metric only — overall test accuracy on all 2,617 images is 90.6%.
            </p>
          </div>
        </div>
      </section>

      {/* Dataset Splits & Data Hygiene Audit */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Dataset Split Table */}
        <section className="lg:col-span-7 rounded-2xl border border-white/10 bg-[#0B0D10] p-6 space-y-4">
          <div>
            <p className="text-[11px] font-medium tracking-[0.14em] text-zinc-400">
              DATASET COMPOSITION
            </p>
            <h2 className="text-lg font-medium text-white mt-0.5">
              Training, Validation & Test Splits
            </h2>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-white/10 text-zinc-400">
                  <th className="py-2.5 pr-4 font-medium">Split</th>
                  <th className="py-2.5 px-3 font-medium text-right text-[#6FBF73]">
                    Organic
                  </th>
                  <th className="py-2.5 px-3 font-medium text-right text-[#4FA8D8]">
                    Recyclable
                  </th>
                  <th className="py-2.5 px-3 font-medium text-right text-[#D97757]">
                    Non-Recyclable
                  </th>
                  <th className="py-2.5 pl-3 font-medium text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10 tabular-nums">
                <tr>
                  <td className="py-3 pr-4 font-medium text-white">Training</td>
                  <td className="py-3 px-3 text-right text-zinc-200">
                    {metrics.dataset_splits.train.organic.toLocaleString()}
                  </td>
                  <td className="py-3 px-3 text-right text-zinc-200">
                    {metrics.dataset_splits.train.recyclable.toLocaleString()}
                  </td>
                  <td className="py-3 px-3 text-right text-[#D97757] font-medium">
                    {metrics.dataset_splits.train.non_recyclable.toLocaleString()}
                  </td>
                  <td className="py-3 pl-3 text-right text-white font-semibold">
                    {trainTotal.toLocaleString()}
                  </td>
                </tr>
                <tr>
                  <td className="py-3 pr-4 font-medium text-white">Validation</td>
                  <td className="py-3 px-3 text-right text-zinc-200">
                    {metrics.dataset_splits.validation.organic.toLocaleString()}
                  </td>
                  <td className="py-3 px-3 text-right text-zinc-200">
                    {metrics.dataset_splits.validation.recyclable.toLocaleString()}
                  </td>
                  <td className="py-3 px-3 text-right text-[#D97757] font-medium">
                    {metrics.dataset_splits.validation.non_recyclable.toLocaleString()}
                  </td>
                  <td className="py-3 pl-3 text-right text-white font-semibold">
                    {valTotal.toLocaleString()}
                  </td>
                </tr>
                <tr>
                  <td className="py-3 pr-4 font-medium text-white">Testing</td>
                  <td className="py-3 px-3 text-right text-zinc-200">
                    {metrics.dataset_splits.test.organic.toLocaleString()}
                  </td>
                  <td className="py-3 px-3 text-right text-zinc-200">
                    {metrics.dataset_splits.test.recyclable.toLocaleString()}
                  </td>
                  <td className="py-3 px-3 text-right text-[#D97757] font-medium">
                    {metrics.dataset_splits.test.non_recyclable.toLocaleString()}
                  </td>
                  <td className="py-3 pl-3 text-right text-white font-semibold">
                    {testTotal.toLocaleString()}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="space-y-2 pt-3 border-t border-white/10 text-xs text-zinc-400 leading-relaxed">
            <p>
              <strong className="text-zinc-200">Minority-Class Limitation:</strong>{' '}
              Organic and Recyclable images come from the Waste Classification corpus,
              while Non-Recyclable comes from the{' '}
              <span className="text-zinc-200">trash</span> class of Kaggle Garbage
              Classification (488 training images vs. 10,412 Organic and 8,490
              Recyclable). This class imbalance causes higher false-positive pressure
              on raw Non-Recyclable precision (0.539), which clarification routing
              mitigates to 0.792.
            </p>
            <p>
              <strong className="text-zinc-200">Validation / Test Performance Gap:</strong>{' '}
              Validation metrics appear slightly stronger than held-out test metrics
              because the test split originates from separate real-world photography
              with varied lighting and packaging textures (after removing 285
              train-copy test duplicates). We report the stricter held-out test
              figures (90.6% accuracy, 0.831 macro-F1) as our primary benchmark.
            </p>
          </div>
        </section>

        {/* Data Cleaning Audit */}
        <section className="lg:col-span-5 rounded-2xl border border-white/10 bg-[#0B0D10] p-6 space-y-4">
          <div>
            <p className="text-[11px] font-medium tracking-[0.14em] text-zinc-400">
              DATA HYGIENE & LEAKAGE AUDIT
            </p>
            <h2 className="text-lg font-medium text-white mt-0.5">
              Pre-Training Data Cleaning
            </h2>
          </div>

          <div className="space-y-3 tabular-nums text-sm divide-y divide-white/10">
            <div className="flex items-center justify-between pt-1">
              <span className="text-zinc-300">
                Train-copy test duplicates removed
              </span>
              <span className="font-semibold text-white">
                {metrics.data_cleaning.train_copy_test_duplicates_removed}
              </span>
            </div>
            <div className="flex items-center justify-between pt-3">
              <span className="text-zinc-300">Duplicate images removed</span>
              <span className="font-semibold text-white">
                {metrics.data_cleaning.duplicate_images_removed}
              </span>
            </div>
            <div className="flex items-center justify-between pt-3">
              <span className="text-zinc-300">
                Conflicting-label images removed
              </span>
              <span className="font-semibold text-white">
                {metrics.data_cleaning.conflicting_label_images_removed}
              </span>
            </div>
            <div className="flex items-center justify-between pt-3">
              <span className="text-zinc-300">Images failed to decode</span>
              <span className="font-semibold text-[#6FBF73]">
                {metrics.data_cleaning.failed_to_decode}
              </span>
            </div>
          </div>

          <p className="text-xs text-zinc-400 leading-relaxed pt-2 border-t border-white/10">
            Removing 285 train-copy duplicates from the test set eliminated data
            leakage and ensures the reported 90.6% accuracy and 0.831 macro-F1 reflect
            genuine held-out generalization.
          </p>
        </section>
      </div>

      {/* Team & Hackathon Identity Card */}
      <section className="rounded-2xl border border-white/10 bg-gradient-to-br from-[#0F1215] to-[#080A0C] p-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-1.5">
          <p className="text-[11px] font-medium tracking-[0.16em] text-[#8FA895]">
            TEAM & MISSION
          </p>
          <h2 className="text-xl font-semibold text-white tracking-tight">
            DOCTOR DOOM · TEAM11
          </h2>
          <p className="text-xs sm:text-sm text-zinc-400 max-w-2xl leading-relaxed">
            Built for TRIGON 2.0 (Problem Code505 — Environment, Agriculture &
            Resource Management). Survival Station · ReChakra AI focuses on honest
            waste-sorting computer vision, human-in-the-loop clarification, and
            transparent local disposal guidance without fabricated metrics or
            invented municipal claims.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3 shrink-0 text-xs">
          <div className="rounded-xl border border-white/10 bg-black/45 px-4 py-3">
            <p className="text-zinc-500">Product</p>
            <p className="text-white font-medium mt-0.5">ReChakra AI</p>
          </div>
          <div className="rounded-xl border border-white/10 bg-black/45 px-4 py-3">
            <p className="text-zinc-500">Event</p>
            <p className="text-white font-medium mt-0.5">TRIGON 2.0</p>
          </div>
          <div className="rounded-xl border border-white/10 bg-black/45 px-4 py-3">
            <p className="text-zinc-500">Problem Code</p>
            <p className="text-[#6FBF73] font-medium mt-0.5">CODE505</p>
          </div>
          <div className="rounded-xl border border-white/10 bg-black/45 px-4 py-3">
            <p className="text-zinc-500">Domain</p>
            <p className="text-white font-medium mt-0.5">Circular Economy</p>
          </div>
        </div>
      </section>
    </div>
  );
};
