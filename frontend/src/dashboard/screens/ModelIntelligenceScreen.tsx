import card from '../../data/model_card_data.json';
import { CATEGORY_THEME } from '../components/categoryStyles';
import { AnimatedNumber } from '../../components/AnimatedNumber';
import { motion } from 'motion/react';
import React from 'react';

// Every number on this page comes from docs/model_card_data.json (copied verbatim at build time).
type ClassKey = 'ORGANIC' | 'RECYCLABLE' | 'NON_RECYCLABLE';
const CLASS_KEYS: ClassKey[] = ['ORGANIC', 'RECYCLABLE', 'NON_RECYCLABLE'];
const THEME_KEY = { ORGANIC: 'ORGANIC', RECYCLABLE: 'RECYCLABLE', NON_RECYCLABLE: 'NON-RECYCLABLE' } as const;
const sum = (o: Record<string, number>) => Object.values(o).reduce((x, y) => x + y, 0);

export const ModelIntelligenceScreen: React.FC = () => {
  const test = card.test;
  const clar = card.test_with_clarification;
  const splits = card.splits;
  const unfreeze = card.experiments.unfreeze4;

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="space-y-2 pb-6 border-b border-white/10">
        <div className="flex flex-wrap items-center gap-x-2 text-xs text-[#8FA895]">
          <span>ABOUT & MODEL CARD</span>
          <span aria-hidden="true">·</span>
          <span>RECHAKRA AI · CODE505 · DOOMSDAY PROTOCOL</span>
        </div>
        <h1
          className="text-2xl sm:text-3xl font-semibold tracking-tight text-white"
          style={{ letterSpacing: '-0.03em' }}
        >
          How ReChakra Works & Model Card
        </h1>
        <p className="text-sm text-zinc-400 max-w-3xl">
          How the vision model and 2-question agent work together, the held-out
          test numbers, known limitations, and the team behind Survival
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
              body: 'Snap a photo or upload an image (JPEG, PNG or WebP). The backend must be running.',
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

      {/* Headline numbers */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 tabular-nums">
        <div className="rounded-2xl border border-white/10 bg-[#0B0D10] p-5 space-y-1">
          <p className="text-xs text-zinc-400">Model</p>
          <p className="text-sm font-semibold text-white mt-1">{card.model}</p>
        </div>
        <div className="rounded-2xl border border-[#6FBF73]/30 bg-[#0B0D10] p-5 space-y-1">
          <p className="text-xs text-[#6FBF73]">Test accuracy</p>
          <p className="text-3xl font-semibold text-white mt-1">
            <AnimatedNumber value={test.accuracy} decimals={3} />
          </p>
          <p className="text-[11px] text-zinc-400">All {card.test_split_images.toLocaleString()} held-out test images</p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-[#0B0D10] p-5 space-y-1">
          <p className="text-xs text-zinc-400">Test macro-F1</p>
          <p className="text-3xl font-semibold text-white mt-1">
            <AnimatedNumber value={test.macro_f1} decimals={3} />
          </p>
          <p className="text-[11px] text-zinc-400">Unweighted 3-class mean</p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-[#0B0D10] p-5 space-y-1">
          <p className="text-xs text-zinc-400">Validation macro-F1</p>
          <p className="text-3xl font-semibold text-white mt-1">
            <AnimatedNumber value={card.validation_macro_f1_selected_checkpoint} decimals={4} />
          </p>
          <p className="text-[11px] text-zinc-400">Selected checkpoint</p>
        </div>
      </div>

      {/* Per-class */}
      <section className="rounded-2xl border border-white/10 bg-[#0B0D10] p-6 space-y-6">
        <div>
          <p className="text-[11px] font-medium tracking-[0.14em] text-zinc-400">PER-CLASS PERFORMANCE (TEST SET)</p>
          <h2 className="text-lg font-medium text-white mt-0.5">Precision, Recall & F1-Score</h2>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {CLASS_KEYS.map((key) => {
            const cls = test.per_class[key];
            const theme = CATEGORY_THEME[THEME_KEY[key]];
            return (
              <div key={key} className="rounded-xl border border-white/10 bg-black/40 p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <span className={`text-sm font-semibold ${theme.textClass}`}>{THEME_KEY[key]}</span>
                  <span className="text-xs font-mono text-zinc-400 tabular-nums">{cls.support.toLocaleString()} test images</span>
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
                        <span className="text-white font-medium">{item.value.toFixed(3)}</span>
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
              </div>
            );
          })}
        </div>
        <p className="text-xs text-zinc-400 leading-relaxed">{card.caveat}</p>
      </section>

      {/* Confusion matrix */}
      <section className="rounded-2xl border border-white/10 bg-[#0B0D10] p-6 space-y-4">
        <div>
          <p className="text-[11px] font-medium tracking-[0.14em] text-zinc-400">CONFUSION MATRIX (TEST SET)</p>
          <h2 className="text-lg font-medium text-white mt-0.5">Where the model gets it wrong</h2>
        </div>
        <img
          src="/confusion_matrix.png"
          alt="Confusion matrix of the served model on the held-out test set"
          className="w-full max-w-xl rounded-xl border border-white/10 bg-white"
          loading="lazy"
        />
      </section>

      {/* Clarification */}
      <section className="rounded-2xl border border-white/10 bg-[#0B0D10] p-6 space-y-5">
        <div>
          <p className="text-[11px] font-medium tracking-[0.14em] text-zinc-400">HUMAN-IN-THE-LOOP SAFETY</p>
          <h2 className="text-lg font-medium text-white mt-0.5">With the clarification rule</h2>
          <p className="text-xs text-zinc-400 mt-1">Rule: {clar.rule}. These numbers cover auto-classified items only and are not directly comparable to the plain test numbers.</p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 tabular-nums">
          <div className="rounded-xl border border-white/10 bg-black/40 p-5 space-y-1.5">
            <p className="text-xs text-zinc-400">Sent to clarification</p>
            <p className="text-2xl font-semibold text-[#D97757]">
              {clar.sent_to_clarification} of {card.test_split_images.toLocaleString()}
            </p>
          </div>
          <div className="rounded-xl border border-white/10 bg-black/40 p-5 space-y-1.5">
            <p className="text-xs text-zinc-400">Non-recyclable precision</p>
            <p className="text-2xl font-semibold text-[#6FBF73]">
              {test.per_class.NON_RECYCLABLE.precision.toFixed(3)} → {clar.per_class.NON_RECYCLABLE.precision.toFixed(3)}
            </p>
            <p className="text-xs text-zinc-400">Measured on the {clar.auto_classified.toLocaleString()} auto-classified images.</p>
          </div>
          <div className="rounded-xl border border-white/10 bg-black/40 p-5 space-y-1.5">
            <p className="text-xs text-zinc-400">Auto-classified macro-F1 / accuracy</p>
            <p className="text-2xl font-semibold text-[#4FA8D8]">
              {clar.macro_f1.toFixed(3)} / {clar.accuracy.toFixed(3)}
            </p>
          </div>
        </div>
      </section>

      {/* Splits */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 rounded-2xl border border-white/10 bg-[#0B0D10] p-6 space-y-4">
          <div>
            <p className="text-[11px] font-medium tracking-[0.14em] text-zinc-400">DATASET COMPOSITION</p>
            <h2 className="text-lg font-medium text-white mt-0.5">Training, Validation & Test Splits</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-white/10 text-zinc-400">
                  <th className="py-2.5 pr-4 font-medium">Split</th>
                  <th className="py-2.5 px-3 font-medium text-right text-[#6FBF73]">Organic</th>
                  <th className="py-2.5 px-3 font-medium text-right text-[#4FA8D8]">Recyclable</th>
                  <th className="py-2.5 px-3 font-medium text-right text-[#D97757]">Non-Recyclable</th>
                  <th className="py-2.5 pl-3 font-medium text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10 tabular-nums">
                {([['Training', splits.counts.train], ['Validation', splits.counts.val], ['Testing', splits.counts.test]] as const).map(([name, c]) => (
                  <tr key={name}>
                    <td className="py-3 pr-4 font-medium text-white">{name}</td>
                    <td className="py-3 px-3 text-right text-zinc-200">{c.ORGANIC.toLocaleString()}</td>
                    <td className="py-3 px-3 text-right text-zinc-200">{c.RECYCLABLE.toLocaleString()}</td>
                    <td className="py-3 px-3 text-right text-[#D97757] font-medium">{c.NON_RECYCLABLE.toLocaleString()}</td>
                    <td className="py-3 pl-3 text-right text-white font-semibold">{sum(c).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="pt-3 border-t border-white/10 text-xs text-zinc-400 leading-relaxed">
            <strong className="text-zinc-200">Validation vs test gap:</strong> {card.val_vs_test_note}
          </p>
        </section>

        <section className="lg:col-span-5 rounded-2xl border border-white/10 bg-[#0B0D10] p-6 space-y-4">
          <div>
            <p className="text-[11px] font-medium tracking-[0.14em] text-zinc-400">DATA HYGIENE</p>
            <h2 className="text-lg font-medium text-white mt-0.5">Pre-training data cleaning</h2>
          </div>
          <div className="space-y-3 tabular-nums text-sm divide-y divide-white/10">
            {[
              ['Train copies of test images removed', splits.dropped_train_copy_of_test_dup],
              ['Duplicates within a split removed', splits.dropped_within_set_dup],
              ['Conflicting-label images removed', splits.dropped_conflict_n],
              ['Images that failed to decode', splits.dropped_undecodable_n],
            ].map(([label, value], i) => (
              <div key={label as string} className={`flex items-center justify-between ${i ? 'pt-3' : 'pt-1'}`}>
                <span className="text-zinc-300">{label}</span>
                <span className="font-semibold text-white">{value}</span>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Experiment */}
      <section className="rounded-2xl border border-white/10 bg-[#0B0D10] p-6 space-y-2 text-sm text-zinc-300">
        <p className="text-[11px] font-medium tracking-[0.14em] text-zinc-400">EXPERIMENT (NOT ADOPTED)</p>
        <p>
          Unfreezing 4 more blocks: test macro-F1 {unfreeze.test.macro_f1.toFixed(3)} and accuracy {unfreeze.test.accuracy.toFixed(3)}, versus {test.macro_f1.toFixed(3)} and {test.accuracy.toFixed(3)} for the served model, so it was not adopted.
        </p>
        <p className="text-xs text-zinc-400">No evaluation on our own photographs has been run yet.</p>
      </section>

      {/* Team & Hackathon Identity Card */}
      <section className="rounded-2xl border border-white/10 bg-gradient-to-br from-[#0F1215] to-[#080A0C] p-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-1.5">
          <p className="text-[11px] font-medium tracking-[0.16em] text-[#8FA895]">
            TEAM & MISSION
          </p>
          <h2 className="text-xl font-semibold text-white tracking-tight">
            Team Doctor Doom (TEAM11)
          </h2>
          <p className="text-xs sm:text-sm text-zinc-400 max-w-2xl leading-relaxed">
            Built for TRIGON 2.0 (Problem Code505 — Environment, Agriculture &
            Resource Management). ReChakra AI focuses on honest
            waste-sorting computer vision, human-in-the-loop clarification, and
            transparent local disposal guidance without fabricated metrics or
            invented municipal claims.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3 shrink-0 text-xs">
          <div className="rounded-xl border border-white/10 bg-black/45 px-4 py-3">
            <p className="text-zinc-400">Product</p>
            <p className="text-white font-medium mt-0.5">ReChakra AI</p>
          </div>
          <div className="rounded-xl border border-white/10 bg-black/45 px-4 py-3">
            <p className="text-zinc-400">Event</p>
            <p className="text-white font-medium mt-0.5">TRIGON 2.0</p>
          </div>
          <div className="rounded-xl border border-white/10 bg-black/45 px-4 py-3">
            <p className="text-zinc-400">Problem Code</p>
            <p className="text-[#6FBF73] font-medium mt-0.5">CODE505</p>
          </div>
          <div className="rounded-xl border border-white/10 bg-black/45 px-4 py-3">
            <p className="text-zinc-400">Domain</p>
            <p className="text-white font-medium mt-0.5">Circular Economy</p>
          </div>
        </div>
      </section>
    </div>
  );
};
