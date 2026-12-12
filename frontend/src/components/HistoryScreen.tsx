import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Leaf,
  MessageSquareText,
  Recycle,
  RotateCcw,
  ScanLine,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { CATEGORY_META } from '../data/mockData';
import { ScanHistoryRecord, WasteCategory } from '../types';

interface HistoryScreenProps {
  history: ScanHistoryRecord[];
  selectedRecord: ScanHistoryRecord | null;
  onSelectRecord: (record: ScanHistoryRecord | null) => void;
  onOpenInScanner: (record: ScanHistoryRecord) => void;
  onAskAssistant: (record: ScanHistoryRecord) => void;
  onRestoreDemoHistory: () => void;
}

type FilterCategory = 'ALL' | WasteCategory;

export const HistoryScreen: React.FC<HistoryScreenProps> = ({
  history,
  selectedRecord,
  onSelectRecord,
  onOpenInScanner,
  onAskAssistant,
  onRestoreDemoHistory,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<FilterCategory>('ALL');

  const filteredHistory = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return history.filter((item) => {
      if (categoryFilter !== 'ALL' && item.category !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.materialSummary.toLowerCase().includes(q) ||
        item.binName.toLowerCase().includes(q)
      );
    });
  }, [history, searchQuery, categoryFilter]);

  return (
    <section aria-labelledby="history-heading" className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#9CB3A6]">
            <span className="text-emerald-400 font-medium">Scan History</span>
            <span aria-hidden="true">·</span>
            <span>Local demonstration records — not persisted to a backend database</span>
          </div>
          <h1
            id="history-heading"
            className="font-display text-2xl sm:text-3xl font-medium tracking-tight text-[#F4F3EE] [text-wrap:balance]"
          >
            Recorded classifications &amp; detailed inspection
          </h1>
        </div>

        <span className="font-mono-tabular text-xs text-[#7D9387]">
          {filteredHistory.length} of {history.length} records
        </span>
      </div>

      {/* Search & Category Filter */}
      <div className="surface-panel rounded-2xl p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#7D9387] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search scan history by material or bin…"
            aria-label="Search scan history"
            className="w-full min-h-[44px] pl-10 pr-4 rounded-xl bg-[#080D0B] border border-white/[0.09] focus:border-emerald-400/50 text-sm text-[#F4F3EE] placeholder:text-[#698074] focus:outline-none transition-colors"
          />
        </div>

        <div
          role="tablist"
          aria-label="Filter history by category"
          className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#080D0B] border border-white/[0.08] self-start md:self-auto"
        >
          {(
            [
              { id: 'ALL', label: 'All' },
              { id: 'ORGANIC', label: 'Organic' },
              { id: 'RECYCLABLE', label: 'Recyclable' },
              { id: 'NON-RECYCLABLE', label: 'Non-Recyclable' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              role="tab"
              type="button"
              aria-selected={categoryFilter === tab.id}
              onClick={() => setCategoryFilter(tab.id)}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                categoryFilter === tab.id
                  ? 'bg-emerald-500/18 text-emerald-200'
                  : 'text-[#9CB3A6] hover:text-[#F4F3EE]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* History List or Empty State */}
      {history.length === 0 ? (
        <div className="surface-panel rounded-2xl p-10 text-center space-y-4">
          <p className="font-display text-xl font-medium text-[#F4F3EE]">
            Scan history is empty
          </p>
          <p className="text-xs sm:text-sm text-[#9CB3A6] max-w-md mx-auto leading-relaxed">
            Confirm items in Smart Scan Studio to add local session entries, or reload the
            built-in demonstration scan records.
          </p>
          <button
            type="button"
            onClick={onRestoreDemoHistory}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/22 border border-emerald-400/30 text-xs font-semibold text-emerald-300 inline-flex items-center gap-2"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Restore Demonstration Records
          </button>
        </div>
      ) : filteredHistory.length === 0 ? (
        <div className="surface-panel rounded-2xl p-10 text-center space-y-3">
          <p className="font-display text-lg font-medium text-[#F4F3EE]">
            No scans match your filter
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setCategoryFilter('ALL');
            }}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-white/[0.06] text-xs font-medium text-[#F4F3EE]"
          >
            Clear Search &amp; Filters
          </button>
        </div>
      ) : (
        <div className="surface-panel rounded-2xl divide-y divide-white/[0.07] overflow-hidden">
          {filteredHistory.map((record) => {
            const meta = CATEGORY_META[record.category];
            const Icon =
              record.category === 'ORGANIC'
                ? Leaf
                : record.category === 'RECYCLABLE'
                  ? Recycle
                  : Trash2;

            return (
              <button
                key={record.id}
                type="button"
                onClick={() => onSelectRecord(record)}
                className="w-full p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-left hover:bg-white/[0.025] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-emerald-400/70"
              >
                <div className="flex items-center gap-4 min-w-0">
                  <img
                    src={record.imageUrl}
                    alt={record.title}
                    referrerPolicy="no-referrer"
                    className="w-16 h-16 rounded-xl object-cover border border-white/[0.09] shrink-0 bg-[#080D0B]"
                  />

                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                      <span
                        className={`inline-flex items-center gap-1 font-semibold ${meta.textClass}`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        {meta.label}
                      </span>
                      <span aria-hidden="true" className="text-white/20">
                        ·
                      </span>
                      <span className="font-mono-tabular text-[#D9E2DC]">
                        {record.confidence}% demo confidence
                      </span>
                      <span aria-hidden="true" className="text-white/20">
                        ·
                      </span>
                      <span
                        className={
                          record.isSessionRecord
                            ? 'text-emerald-400 font-medium'
                            : 'text-[#7D9387]'
                        }
                      >
                        {record.status}
                      </span>
                    </div>

                    <p className="font-display text-base font-medium text-[#F4F3EE] truncate">
                      {record.title}
                    </p>

                    <div className="flex flex-wrap items-center gap-x-2 text-xs text-[#9CB3A6]">
                      <span className="truncate">{record.binName}</span>
                      <span aria-hidden="true" className="text-white/20">
                        ·
                      </span>
                      <span className="text-[#7D9387]">{record.scanDateLabel}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0 pl-20 sm:pl-0">
                  <div className="font-mono-tabular text-xs text-right">
                    <p className="text-[#F4F3EE]">{record.weightKg.toFixed(2)} kg</p>
                    <p className="text-[#7D9387]">
                      {record.co2SavedKg.toFixed(2)} kg CO₂e*
                    </p>
                  </div>
                  <ArrowRight className="w-4 h-4 text-[#7D9387]" />
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Detailed Scan Inspection Modal */}
      <AnimatePresence>
        {selectedRecord && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => onSelectRecord(null)}
            className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="history-detail-title"
              initial={{ opacity: 0, y: 18, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.98 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-2xl surface-glass border border-white/[0.14] rounded-3xl overflow-hidden shadow-2xl my-auto max-h-[90vh] flex flex-col"
            >
              {/* Modal Top Bar */}
              <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between gap-3">
                <div className="text-xs text-[#9CB3A6]">
                  <span className="text-[#F4F3EE] font-medium">Scan Detail</span>
                  <span aria-hidden="true"> · </span>
                  <span>{selectedRecord.scanDateLabel}</span>
                </div>
                <button
                  type="button"
                  onClick={() => onSelectRecord(null)}
                  aria-label="Close scan details"
                  className="min-h-[38px] min-w-[38px] rounded-xl flex items-center justify-center text-[#9CB3A6] hover:text-white hover:bg-white/[0.06]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Scrollable Detail Content */}
              <div className="overflow-y-auto p-5 sm:p-6 space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 items-center">
                  <div className="sm:col-span-5">
                    <img
                      src={selectedRecord.imageUrl}
                      alt={selectedRecord.title}
                      referrerPolicy="no-referrer"
                      className="w-full aspect-[4/3] object-cover rounded-2xl border border-white/[0.1]"
                    />
                  </div>
                  <div className="sm:col-span-7 space-y-2.5">
                    <div className="flex flex-wrap items-center gap-x-2 text-xs">
                      <span
                        className={`font-semibold ${
                          CATEGORY_META[selectedRecord.category].textClass
                        }`}
                      >
                        {CATEGORY_META[selectedRecord.category].label}
                      </span>
                      <span aria-hidden="true" className="text-white/20">
                        ·
                      </span>
                      <span className="font-mono-tabular text-[#F4F3EE] font-semibold">
                        {selectedRecord.confidence}% demo confidence
                      </span>
                    </div>

                    <h2
                      id="history-detail-title"
                      className="font-display text-xl font-medium text-[#F4F3EE]"
                    >
                      {selectedRecord.title}
                    </h2>

                    <p className="text-xs text-[#9CB3A6]">
                      {selectedRecord.materialSummary}
                    </p>

                    <div className="pt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                      <span className="text-[#D9E2DC]">
                        {selectedRecord.binName}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 ${
                          selectedRecord.verificationStatus === 'verified'
                            ? 'text-emerald-400'
                            : 'text-amber-300'
                        }`}
                      >
                        {selectedRecord.verificationStatus === 'verified' ? (
                          <>
                            <ShieldCheck className="w-3.5 h-3.5" />
                            Report-aligned
                          </>
                        ) : (
                          <>
                            <ShieldAlert className="w-3.5 h-3.5" />
                            Pending BMC Verification
                          </>
                        )}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Top 3 Predictions */}
                <div className="pt-4 border-t border-white/[0.08] space-y-2.5">
                  <h3 className="font-display text-sm font-semibold text-[#F4F3EE]">
                    Recorded Predictions (Demonstration)
                  </h3>
                  <div className="space-y-2">
                    {selectedRecord.topPredictions.slice(0, 3).map((pred, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between gap-3 text-xs"
                      >
                        <span className="text-[#D9E2DC] truncate">
                          {pred.label}
                        </span>
                        <span
                          className={`font-mono-tabular font-semibold shrink-0 ${
                            CATEGORY_META[pred.category].textClass
                          }`}
                        >
                          {pred.probability}%
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Prep Checklist */}
                <div className="pt-4 border-t border-white/[0.08] space-y-2.5">
                  <h3 className="font-display text-sm font-semibold text-[#F4F3EE]">
                    Preparation &amp; Disposal Guidance
                  </h3>
                  <ol className="space-y-1.5">
                    {selectedRecord.prepChecklist.map((step, idx) => (
                      <li
                        key={idx}
                        className="flex items-start gap-2.5 text-xs sm:text-sm text-[#D9E2DC] leading-relaxed"
                      >
                        <span className="font-mono-tabular text-xs text-[#7D9387] shrink-0">
                          0{idx + 1}.
                        </span>
                        <span>{step}</span>
                      </li>
                    ))}
                  </ol>
                  <p className="text-xs text-[#9CB3A6] pt-1 leading-relaxed">
                    {selectedRecord.circularTip}
                  </p>
                </div>
              </div>

              {/* Modal Actions */}
              <div className="p-4 sm:p-5 border-t border-white/[0.08] bg-[#080D0B] flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    onAskAssistant(selectedRecord);
                    onSelectRecord(null);
                  }}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.1] text-xs sm:text-sm font-medium text-[#F4F3EE] inline-flex items-center justify-center gap-2"
                >
                  <MessageSquareText className="w-4 h-4 text-sky-400" />
                  Ask AI Assistant
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onOpenInScanner(selectedRecord);
                    onSelectRecord(null);
                  }}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#04120B] text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2"
                >
                  <ScanLine className="w-4 h-4" />
                  Inspect in Smart Scan
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
};
