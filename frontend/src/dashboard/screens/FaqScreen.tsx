import React, { useMemo, useState } from 'react';
import { ChevronDown, Search } from 'lucide-react';
import { FAQ_ITEMS, FaqEntry } from '../data/faq';

const CATEGORIES: ('ALL' | FaqEntry['category'])[] = [
  'ALL',
  'Platform',
  'Machine Learning',
  'Segregation & Rules',
  'Privacy & Metrics',
];

const ENHANCED_FAQ: FaqEntry[] = [
  {
    id: 'faq-code505',
    number: 1,
    question: 'What is Code505?',
    category: 'Platform',
    answer:
      'Code505 is the TRIGON 2.0 Doomsday Data Hackathon 2026 problem statement in Environment, Agriculture and Resource Management: building a Waste Sorting & Circular Economy Agent. Team Doctor Doom (TEAM11) built ReChakra AI to answer this challenge.',
  },
  ...FAQ_ITEMS.map((item, idx) => ({
    ...item,
    number: idx + 2,
  })),
];

export const FaqScreen: React.FC = () => {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<'ALL' | FaqEntry['category']>('ALL');
  const [openId, setOpenId] = useState<string | null>(ENHANCED_FAQ[0].id);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return ENHANCED_FAQ.filter((item) => {
      const catOk = category === 'ALL' || item.category === category;
      const textOk =
        !q ||
        item.question.toLowerCase().includes(q) ||
        item.answer.toLowerCase().includes(q);
      return catOk && textOk;
    });
  }, [search, category]);

  return (
    <div className="space-y-6">
      <div className="space-y-2 pb-6 border-b border-white/10">
        <p className="text-xs text-[#8FA895]">KNOWLEDGE BASE · FAQS</p>
        <h1
          className="text-2xl sm:text-3xl font-semibold tracking-tight text-white"
          style={{ letterSpacing: '-0.03em' }}
        >
          Frequently Asked Questions
        </h1>
        <p className="text-sm text-zinc-400 max-w-2xl">
          Clear explanations of Code505, MobileNetV3-Large waste classification,
          Grad-CAM explainability, SWM Rules 2026 streams, and circular impact.
        </p>
      </div>

      <div className="flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search FAQs"
                placeholder="Search FAQs (e.g. Code505, Grad-CAM, Doomsday Clock, circular economy)…"
            className="w-full rounded-xl border border-white/15 bg-[#0B0D10] pl-10 pr-4 py-2.5 text-sm text-white placeholder:text-zinc-400 focus:outline-none focus:border-white/35"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-3 py-2 rounded-xl text-xs font-medium border transition-colors whitespace-nowrap cursor-pointer ${
                category === cat
                  ? 'bg-white text-black border-white'
                  : 'border-white/10 bg-[#0B0D10] text-zinc-400 hover:text-white'
              }`}
            >
              {cat === 'ALL' ? 'All Topics' : cat}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-white/15 bg-[#0B0D10] p-10 text-center text-sm text-zinc-400">
          No FAQ entries match “{search}”.
        </div>
      ) : (
        <div className="rounded-2xl border border-white/10 bg-[#0B0D10] divide-y divide-white/10 overflow-hidden">
          {filtered.map((item) => {
            const isOpen = openId === item.id;
            return (
              <div key={item.id}>
                <button
                  type="button"
                  onClick={() => setOpenId(isOpen ? null : item.id)}
                  aria-expanded={isOpen}
                  className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left hover:bg-white/[0.03] transition-colors cursor-pointer"
                >
                  <div className="flex items-baseline gap-3 min-w-0">
                    <span className="text-xs font-mono text-zinc-400 tabular-nums shrink-0">
                      {String(item.number).padStart(2, '0')}.
                    </span>
                    <span className="text-sm sm:text-base font-medium text-white">
                      {item.question}
                    </span>
                  </div>
                  <ChevronDown
                    className={`w-4 h-4 text-zinc-400 shrink-0 transition-transform duration-200 ${
                      isOpen ? 'rotate-180 text-[#6FBF73]' : ''
                    }`}
                  />
                </button>

                {isOpen && (
                  <div className="px-5 pb-5 pl-12 space-y-2">
                    <p className="text-xs text-[#6FBF73] font-medium">
                      {item.category}
                    </p>
                    <p className="text-sm text-zinc-300 leading-relaxed max-w-3xl">
                      {item.answer}
                    </p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
