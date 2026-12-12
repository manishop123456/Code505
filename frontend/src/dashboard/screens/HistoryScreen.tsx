import React, { useMemo, useState } from 'react';
import { CheckCircle2, Clock, MessageSquare, Search, X } from 'lucide-react';
import { CATEGORY_THEME } from '../components/categoryStyles';
import { HistoryItem, WasteStreamCategory } from '../types';

interface HistoryScreenProps {
  history: HistoryItem[];
  isLoading: boolean;
  onAskAssistantAboutHistory: (item: HistoryItem) => void;
  onConfirmDisposalFromHistory: (item: HistoryItem) => void;
}

type StatusFilter = 'ALL' | 'CONFIRMED' | 'SCAN_ONLY' | 'CLARIFIED';

function getDateGroupLabel(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  if (
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate()
  ) {
    return 'Today';
  }
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (
    d.getFullYear() === yesterday.getFullYear() &&
    d.getMonth() === yesterday.getMonth() &&
    d.getDate() === yesterday.getDate()
  ) {
    return 'Yesterday';
  }
  return 'Earlier Activity';
}

export const HistoryScreen: React.FC<HistoryScreenProps> = ({
  history,
  isLoading,
  onAskAssistantAboutHistory,
  onConfirmDisposalFromHistory,
}) => {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | WasteStreamCategory>(
    'ALL'
  );
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [selectedItem, setSelectedItem] = useState<HistoryItem | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...history]
      .sort(
        (a, b) =>
          new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
      )
      .filter((item) => {
        const catOk = categoryFilter === 'ALL' || item.category === categoryFilter;
        const statusOk =
          statusFilter === 'ALL'
            ? true
            : statusFilter === 'CONFIRMED'
              ? item.confirmed_disposal
              : statusFilter === 'SCAN_ONLY'
                ? !item.confirmed_disposal
                : item.clarified || item.needs_clarification;
        const textOk =
          !q ||
          item.item_name.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q);
        return catOk && statusOk && textOk;
      });
  }, [history, search, categoryFilter, statusFilter]);

  const grouped = useMemo(() => {
    const map = new Map<string, HistoryItem[]>();
    filtered.forEach((item) => {
      const key = getDateGroupLabel(item.timestamp);
      const list = map.get(key) || [];
      list.push(item);
      map.set(key, list);
    });
    return Array.from(map.entries());
  }, [filtered]);

  const confirmedTotal = history.filter((h) => h.confirmed_disposal).length;
  const scanOnlyTotal = history.length - confirmedTotal;

  return (
    <div className="space-y-6">
      <div className="space-y-1.5 pb-6 border-b border-white/10">
        <p className="text-xs text-[#8FA895]">SCAN HISTORY</p>
        <h1
          className="text-2xl sm:text-3xl font-semibold tracking-tight text-white"
          style={{ letterSpacing: '-0.03em' }}
        >
          Analysed Items & Confirmed Disposals
        </h1>
        <p className="text-sm text-zinc-400">
          Review every analysed photograph separately from items you have actually
          confirmed and disposed of.
        </p>
      </div>

      {/* Explicit Separation Strip: Analysed Items vs Confirmed Disposals */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 tabular-nums">
        <div className="rounded-xl border border-white/10 bg-[#0B0D10] p-4">
          <p className="text-[11px] font-medium tracking-wider text-zinc-400">
            ANALYSED ITEMS
          </p>
          <p className="text-2xl font-semibold text-white mt-1">{history.length}</p>
          <p className="text-xs text-zinc-400 mt-0.5">All scanned photographs</p>
        </div>
        <div className="rounded-xl border border-[#6FBF73]/30 bg-[#0B0D10] p-4">
          <p className="text-[11px] font-medium tracking-wider text-[#6FBF73]">
            CONFIRMED DISPOSALS
          </p>
          <p className="text-2xl font-semibold text-[#6FBF73] mt-1">
            {confirmedTotal}
          </p>
          <p className="text-xs text-zinc-400 mt-0.5">Counted toward diversion</p>
        </div>
        <div className="rounded-xl border border-white/10 bg-[#0B0D10] p-4">
          <p className="text-[11px] font-medium tracking-wider text-zinc-400">
            ANALYSED ONLY
          </p>
          <p className="text-2xl font-semibold text-zinc-200 mt-1">
            {scanOnlyTotal}
          </p>
          <p className="text-xs text-zinc-400 mt-0.5">Not yet confirmed</p>
        </div>
      </div>

      {/* Search & Filters */}
      <div className="flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search scan history"
                placeholder="Search by item name or category…"
            className="w-full rounded-xl border border-white/15 bg-[#0B0D10] pl-10 pr-4 py-2.5 text-sm text-white placeholder:text-zinc-400 focus:outline-none focus:border-white/35"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(['ALL', 'ORGANIC', 'RECYCLABLE', 'NON-RECYCLABLE'] as const).map(
            (cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`px-3 py-2 rounded-xl text-xs font-medium border transition-colors whitespace-nowrap cursor-pointer ${
                  categoryFilter === cat
                    ? 'bg-white text-black border-white'
                    : 'border-white/10 bg-[#0B0D10] text-zinc-400 hover:text-white'
                }`}
              >
                {cat === 'ALL' ? 'All Streams' : CATEGORY_THEME[cat].short}
              </button>
            )
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs">
        {(
          [
            { id: 'ALL', label: `All Analysed (${history.length})` },
            { id: 'CONFIRMED', label: `Confirmed Disposals (${confirmedTotal})` },
            { id: 'SCAN_ONLY', label: `Analysed Only (${scanOnlyTotal})` },
            { id: 'CLARIFIED', label: 'Clarified' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setStatusFilter(tab.id)}
            className={`px-3 py-1.5 rounded-lg border transition-colors cursor-pointer ${
              statusFilter === tab.id
                ? 'border-[#6FBF73]/40 bg-[#6FBF73]/12 text-[#6FBF73] font-medium'
                : 'border-white/10 text-zinc-400 hover:text-white'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="h-20 rounded-xl border border-white/10 bg-[#0B0D10] animate-pulse"
            />
          ))}
        </div>
      ) : grouped.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-white/15 bg-[#0B0D10] p-10 text-center space-y-2">
          <p className="text-sm font-medium text-white">No matching scan records</p>
          <p className="text-xs text-zinc-400">
            Clear your filters or analyse a new waste photograph in Smart Scan.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {grouped.map(([groupLabel, items]) => (
            <div key={groupLabel} className="space-y-3">
              <p className="text-xs font-medium text-zinc-400 tracking-wide">
                {groupLabel} · {items.length}
              </p>

              <div className="rounded-2xl border border-white/10 bg-[#0B0D10] divide-y divide-white/10 overflow-hidden">
                {items.map((item) => {
                  const theme = CATEGORY_THEME[item.category];
                  return (
                    <button
                      key={item.scan_id}
                      type="button"
                      onClick={() => setSelectedItem(item)}
                      className="w-full p-4 flex items-center justify-between gap-4 text-left hover:bg-white/[0.03] transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        {item.image_url ? (
                          <img
                            src={item.image_url}
                            alt={item.item_name}
                            referrerPolicy="no-referrer"
                            className="w-12 h-12 rounded-xl object-cover border border-white/15 shrink-0"
                          />
                        ) : (
                          <div className="w-12 h-12 rounded-xl border border-white/10 bg-white/[0.04] flex items-center justify-center text-zinc-400 shrink-0">
                            <Clock className="w-4 h-4" />
                          </div>
                        )}

                        <div className="min-w-0 space-y-1">
                          <p className="text-sm font-medium text-white truncate">
                            {item.item_name}
                          </p>
                          <div className="flex flex-wrap items-center gap-x-2 text-xs text-zinc-400">
                            <span className={`font-medium ${theme.textClass}`}>
                              {theme.label}
                            </span>
                            <span aria-hidden="true">·</span>
                            {item.confirmed_disposal ? (
                              <span className="text-[#6FBF73] inline-flex items-center gap-1">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                Confirmed Disposal
                              </span>
                            ) : (
                              <span>Analysed Only</span>
                            )}
                            {item.clarified && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="text-[#4FA8D8]">Clarified</span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="text-right shrink-0 tabular-nums">
                        <p className="text-sm font-medium text-white">
                          {item.confidence !== null ? `${item.confidence}%` : '—'}
                        </p>
                        <p className="text-[11px] text-zinc-400 mt-0.5">
                          {new Date(item.timestamp).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Detail Modal */}
      {selectedItem && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setSelectedItem(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-2xl border border-white/15 bg-[#0B0D10] overflow-hidden shadow-2xl"
          >
            <div className="p-5 border-b border-white/10 flex items-center justify-between">
              <div>
                <p className="text-xs text-zinc-400">Scan Detail</p>
                <h2 className="text-lg font-semibold text-white mt-0.5">
                  {selectedItem.item_name}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedItem(null)}
                aria-label="Close scan details"
                className="w-9 h-9 rounded-lg border border-white/10 flex items-center justify-center text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {selectedItem.image_url && (
              <div className="aspect-[16/10] w-full bg-black overflow-hidden border-b border-white/10">
                <img
                  src={selectedItem.image_url}
                  alt={selectedItem.item_name}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            )}

            <div className="p-5 space-y-4 text-sm">
              <div className="grid grid-cols-2 gap-3 tabular-nums">
                <div className="rounded-xl border border-white/10 bg-black/40 p-3">
                  <p className="text-xs text-zinc-400">Predicted Category</p>
                  <p
                    className={`font-semibold mt-0.5 ${
                      CATEGORY_THEME[selectedItem.category].textClass
                    }`}
                  >
                    {selectedItem.category}
                  </p>
                </div>
                <div className="rounded-xl border border-white/10 bg-black/40 p-3">
                  <p className="text-xs text-zinc-400">Confidence</p>
                  <p className="font-semibold text-white mt-0.5">
                    {selectedItem.confidence !== null
                      ? `${selectedItem.confidence}%`
                      : '—'}
                  </p>
                </div>
                <div className="rounded-xl border border-white/10 bg-black/40 p-3">
                  <p className="text-xs text-zinc-400">Disposal Status</p>
                  <p className="font-medium text-white mt-0.5">
                    {selectedItem.confirmed_disposal
                      ? 'Confirmed & Logged'
                      : 'Scanned Only'}
                  </p>
                </div>
                <div className="rounded-xl border border-white/10 bg-black/40 p-3">
                  <p className="text-xs text-zinc-400">Clarification</p>
                  <p className="font-medium text-white mt-0.5">
                    {selectedItem.clarified
                      ? 'Resolved via Assistant'
                      : selectedItem.needs_clarification
                        ? 'Pending Clarification'
                        : 'Direct Classification'}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10">
                <span className="text-xs text-zinc-400">
                  {new Date(selectedItem.timestamp).toLocaleString()}
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  {!selectedItem.confirmed_disposal && (
                    <button
                      type="button"
                      onClick={() => {
                        const target = selectedItem;
                        onConfirmDisposalFromHistory(target);
                        setSelectedItem({ ...target, confirmed_disposal: true });
                      }}
                      className="px-4 py-2 rounded-xl bg-[#6FBF73] text-black text-xs font-semibold hover:bg-[#82cf86] inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Confirm & Log
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      const target = selectedItem;
                      setSelectedItem(null);
                      onAskAssistantAboutHistory(target);
                    }}
                    className="px-4 py-2 rounded-xl bg-white text-black text-xs font-medium hover:bg-zinc-200 inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    Discuss in AI Assistant
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
