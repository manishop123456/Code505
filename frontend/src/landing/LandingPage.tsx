import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Camera, Clock, MessageSquare, ScanLine, Trash2, X } from 'lucide-react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import QRCode from 'qrcode';
import card from '../data/model_card_data.json';
import { getGlobalStatistics, lookupRule } from '../api/client';
import type { GlobalStatisticsResponse } from '../api/types';
import { AnimatedNumber } from '../components/AnimatedNumber';
import { DoomsdayClock } from '../dashboard/components/DoomsdayClock';
import { Boot } from './Boot';
import { Cursor } from './Cursor';
import { DecodeText } from './DecodeText';
import type { ScrollState } from './Scene';
import { CAT_COLOR, CAT_LABEL, COLORS, SOURCES, WASTE_ITEMS, WasteItem } from './theme';
import { getCaps } from './useCaps';

const Scene = lazy(() => import('./Scene'));

gsap.registerPlugin(ScrollTrigger);

interface Props {
  onEnterApp: (section?: 'overview' | 'model') => void;
}

const SITE_URL: string =
  (import.meta.env as Record<string, string | undefined>).VITE_SITE_URL || window.location.origin;

const MONO_LABEL = 'font-mono text-[11px] tracking-[0.16em] text-[#8FA895]';

function SectionTag({ n, children }: { n: string; children: React.ReactNode }) {
  return (
    <p className={MONO_LABEL}>
      [{n}] {children}
    </p>
  );
}

interface Pick {
  item: WasteItem;
  bin?: string;
  unverified?: boolean;
}

const BINS = [
  {
    name: 'WET',
    color: COLORS.organic,
    examples: 'Food scraps, vegetable and fruit peels, tea leaves, flowers',
  },
  {
    name: 'DRY',
    color: COLORS.recyclable,
    examples: 'Paper, cardboard, clean plastic bottles, metal cans, glass',
  },
  {
    name: 'SANITARY',
    color: COLORS.nonRecyclable,
    examples: 'Used diapers, sanitary pads, soiled tissues, bandages',
  },
  {
    name: 'SPECIAL CARE',
    color: COLORS.specialCare,
    examples: 'Batteries, e-waste, expired medicines, tube lights',
  },
];

const STEPS = [
  { icon: Camera, title: 'Photo', body: 'Snap or upload one item. The image is re-encoded and its location data removed.' },
  { icon: ScanLine, title: 'Classify', body: 'A MobileNetV3-Large model sorts it into organic, recyclable or non-recyclable.' },
  { icon: MessageSquare, title: 'Clarify', body: 'If the model is unsure, the agent asks at most two tap-to-answer questions.' },
  { icon: Trash2, title: 'Right bin', body: 'You get the Mumbai bin and prep steps. Rules we have not verified are tagged unverified.' },
  { icon: Clock, title: 'Clock moves back', body: 'Confirm and log it. The clock moves back as your diversion rate rises.' },
];

export default function LandingPage({ onEnterApp }: Props) {
  const caps = useMemo(getCaps, []);
  const use3d = !caps.no3d && !caps.reduced && caps.webgl;
  const bootSeen = (() => {
    try {
      return sessionStorage.getItem('rc_boot_seen') === '1';
    } catch {
      return false;
    }
  })();
  const [booted, setBooted] = useState(caps.reduced || bootSeen);
  const [show3d, setShow3d] = useState(false);
  const [sceneActive, setSceneActive] = useState(true);
  const [stats, setStats] = useState<GlobalStatisticsResponse | null>(null);
  const [statsErr, setStatsErr] = useState(false);
  const [pick, setPick] = useState<Pick | null>(null);
  const [qr, setQr] = useState<string | null>(null);

  const scroll = useRef<ScrollState>({ s: 0 });
  const glitchRef = useRef<HTMLDivElement | null>(null);
  const spanRef = useRef<HTMLDivElement | null>(null);
  const threatRef = useRef<HTMLElement | null>(null);
  const protoRef = useRef<HTMLElement | null>(null);
  const lenisRef = useRef<Lenis | null>(null);

  // First paint, then 3D.
  useEffect(() => {
    if (!use3d) return;
    const id = window.setTimeout(() => setShow3d(true), 350);
    return () => window.clearTimeout(id);
  }, [use3d]);

  useEffect(() => {
    getGlobalStatistics()
      .then(setStats)
      .catch(() => setStatsErr(true));
    QRCode.toDataURL(SITE_URL, { margin: 1, width: 220, color: { dark: '#000000', light: '#ffffff' } })
      .then(setQr)
      .catch(() => setQr(null));
  }, []);

  // Smooth scroll + scroll-driven scene state + section glitches.
  useEffect(() => {
    let lenis: Lenis | null = null;
    let tick: ((t: number) => void) | null = null;
    if (!caps.reduced) {
      lenis = new Lenis({ lerp: 0.1 });
      lenisRef.current = lenis;
      lenis.on('scroll', ScrollTrigger.update);
      tick = (t: number) => lenis!.raf(t * 1000);
      gsap.ticker.add(tick);
      gsap.ticker.lagSmoothing(0);
    }
    const sections = document.querySelectorAll<HTMLElement>('[data-glitch]');
    const triggers: ScrollTrigger[] = [];
    const flash = () => {
      const el = glitchRef.current;
      if (!el || caps.reduced) return;
      el.classList.remove('lp-glitch-flash');
      void el.offsetWidth;
      el.classList.add('lp-glitch-flash');
    };
    sections.forEach((sec) => {
      triggers.push(
        ScrollTrigger.create({ trigger: sec, start: 'top 55%', onEnter: flash, onEnterBack: flash })
      );
    });
    // Two-stage scene progress: [threat enters] 0 -> 1, [protocol enters] 1 -> 2.
    const update = () => {
      const th = threatRef.current;
      const pr = protoRef.current;
      if (!th || !pr) return;
      const vh = window.innerHeight;
      const a = clamp((vh - th.getBoundingClientRect().top) / (vh * 0.75));
      const b = clamp((vh - pr.getBoundingClientRect().top) / (vh * 0.8));
      scroll.current.s = a + b;
    };
    const onScroll = () => update();
    window.addEventListener('scroll', onScroll, { passive: true });
    update();
    return () => {
      window.removeEventListener('scroll', onScroll);
      triggers.forEach((t) => t.kill());
      if (tick) gsap.ticker.remove(tick);
      lenis?.destroy();
      lenisRef.current = null;
    };
  }, [caps.reduced]);

  // Only render the scene while the hero..protocol band is on screen.
  useEffect(() => {
    const el = spanRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setSceneActive(e.isIntersecting), { threshold: 0 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const scrollTo = useCallback((id: string) => {
    const el = document.getElementById(id);
    if (!el) return;
    if (lenisRef.current) lenisRef.current.scrollTo(el, { offset: -8 });
    else el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  const onPickItem = useCallback(async (item: WasteItem) => {
    setPick({ item });
    try {
      let r = await lookupRule(item.name);
      if (!r.found || (r.category && r.category.replace('-', '_') !== item.cat)) {
        r = await lookupRule(item.cat === 'NON_RECYCLABLE' ? 'non-recyclable' : item.cat.toLowerCase());
      }
      if (r.found) setPick({ item, bin: r.bin, unverified: r.needs_verification });
    } catch {
      /* backend offline: category only */
    }
  }, []);

  useEffect(() => {
    if (!pick) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPick(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [pick]);

  const noItems = stats !== null && stats.total_scans === 0 && stats.confirmed_disposals === 0;
  const diversion = stats && stats.confirmed_disposals > 0 ? stats.diversion_rate : 0;
  const decode = (t: string) => (
    <DecodeText text={t} reduced={caps.reduced} as="span" />
  );

  return (
    <div
      className={`relative bg-black text-white min-h-screen ${caps.finePointer && !caps.reduced ? 'lp-cursor' : ''}`}
    >
      {!booted && (
        <Boot
          onDone={() => {
            try {
              sessionStorage.setItem('rc_boot_seen', '1');
            } catch {
              /* ignore */
            }
            setBooted(true);
          }}
        />
      )}
      {caps.finePointer && !caps.reduced && <Cursor />}
      <div ref={glitchRef} aria-hidden="true" className="lp-glitch-layer pointer-events-none fixed inset-0 z-[80]" />

      {/* Fixed 3D layer (hero -> protocol) */}
      <div className="fixed inset-0 z-0" aria-hidden={use3d ? undefined : true}>
        {use3d && show3d ? (
          <Suspense fallback={null}>
            <Scene scroll={scroll} active={sceneActive && booted} phone={caps.phone} onPick={onPickItem} />
          </Suspense>
        ) : (
          <div className="absolute inset-0 flex items-center justify-center lg:justify-end lg:pr-[10%] opacity-70">
            <div className="relative h-[46vmin] w-[46vmin] rounded-full bg-[radial-gradient(circle_at_35%_30%,#1d3b2a,#06121b_60%,#000)] shadow-[0_0_80px_rgba(229,50,45,0.25)]">
              <div className="absolute -inset-[14%] rounded-full border border-dashed border-white/25" />
            </div>
          </div>
        )}
      </div>

      {/* Top bar */}
      <header className="fixed top-0 left-0 right-0 z-40 flex items-center justify-between px-5 sm:px-10 py-3 pointer-events-none bg-gradient-to-b from-black/90 to-transparent">
        <span className="font-mono text-xs tracking-[0.2em] text-white pointer-events-auto">RECHAKRA AI</span>
        <button
          type="button"
          onClick={() => onEnterApp('overview')}
          className="pointer-events-auto min-h-[44px] px-4 rounded-full border border-white/25 bg-black/40 text-xs font-medium hover:bg-white hover:text-black transition-colors"
        >
          Open app
        </button>
      </header>

      <div ref={spanRef}>
        {/* [01] HERO */}
        <section
          id="hero"
          className="relative z-10 min-h-screen px-5 sm:px-10 lg:px-16 pt-24 pb-16 flex flex-col justify-center pointer-events-none"
        >
          <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/40 to-transparent" />
          <div className="relative max-w-7xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-7 space-y-6">
              <p className={MONO_LABEL}>[01] DOOMSDAY PROTOCOL 505</p>
              <h1
                className="text-4xl sm:text-6xl lg:text-7xl font-semibold leading-[1.02] tracking-tight"
                style={{ letterSpacing: '-0.04em' }}
              >
                <DecodeText text="The world isn't ending in fire." reduced={caps.reduced} as="span" className="block" />
                <span className="block text-[#E5322D]">
                  <DecodeText text="It's ending in landfill." reduced={caps.reduced} delay={500} />
                </span>
              </h1>
              <p className="text-base sm:text-lg text-zinc-300 max-w-xl">
                ReChakra AI · Waste Sorting &amp; Circular Economy Agent
              </p>
              <div className="flex flex-wrap gap-3 pointer-events-auto">
                <button
                  type="button"
                  onClick={() => onEnterApp('overview')}
                  className="min-h-[48px] px-6 rounded-full bg-white text-black text-sm font-semibold inline-flex items-center gap-2 hover:bg-zinc-200 transition-colors"
                >
                  INITIATE PROTOCOL <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollTo('how')}
                  className="min-h-[48px] px-6 rounded-full border border-white/30 bg-black/40 text-sm font-medium hover:bg-white/10 transition-colors"
                >
                  SEE HOW IT WORKS
                </button>
              </div>
              <div className="flex items-center gap-4 pt-2 pointer-events-auto">
                {qr && (
                  <img
                    src={qr}
                    alt={`QR code that opens ${SITE_URL}`}
                    width={96}
                    height={96}
                    className="rounded-lg bg-white p-1.5"
                  />
                )}
                <p className="text-xs text-zinc-300 max-w-[12rem]">
                  Scan to open on your phone
                  <span className="block font-mono text-[10px] text-zinc-400 break-all">{SITE_URL}</span>
                </p>
              </div>
            </div>
            <div className="lg:col-span-5 lg:self-end pointer-events-auto max-w-sm w-full lg:ml-auto">
              <DoomsdayClock diversionRate={diversion} totalClassified={stats?.confirmed_disposals ?? 0} variant="mini" scopeLabel="Everyone" />
            </div>
          </div>
        </section>

        {/* [02] THREAT */}
        <section
          id="threat"
          ref={threatRef}
          data-glitch
          className="relative z-10 px-5 sm:px-10 lg:px-16 py-24 lg:py-32 bg-gradient-to-b from-transparent via-black/75 to-black/85 pointer-events-none"
        >
          <div className="max-w-7xl mx-auto space-y-12">
            <div className="space-y-3">
              <SectionTag n="02">THREAT ASSESSMENT</SectionTag>
              <h2 className="text-3xl sm:text-5xl font-semibold tracking-tight" style={{ letterSpacing: '-0.03em' }}>
                {decode('The numbers behind the clock.')}
              </h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pointer-events-auto">
              <article className="rounded-2xl border border-[#E5322D]/40 bg-[#0B0D10]/90 p-6 space-y-3">
                <p className="font-mono text-3xl sm:text-4xl text-[#E5322D]">~62 million tonnes</p>
                <p className="text-sm text-zinc-200">
                  (620 lakh) of solid waste is generated in India every year.
                </p>
                <a href={SOURCES.waste} target="_blank" rel="noopener noreferrer" className="inline-block min-h-[44px] py-3 text-xs text-[#8FA895] underline">
                  Source: The Better India
                </a>
              </article>
              <article className="rounded-2xl border border-white/15 bg-[#0B0D10]/90 p-6 space-y-3">
                <p className="font-mono text-3xl sm:text-4xl text-white">1 April 2026</p>
                <p className="text-sm text-zinc-200">
                  SWM Rules 2026 are in force, with four-stream segregation at source.
                </p>
                <a href={SOURCES.law} target="_blank" rel="noopener noreferrer" className="inline-block min-h-[44px] py-3 text-xs text-[#8FA895] underline">
                  Source: PIB
                </a>
              </article>
              <article className="rounded-2xl border border-white/15 bg-[#0B0D10]/90 p-6 space-y-3">
                <p className="font-mono text-2xl sm:text-3xl text-white">Mixed waste</p>
                <p className="text-sm text-zinc-200">Mixed waste contaminates recyclables.</p>
              </article>
            </div>
            <p className="text-4xl sm:text-6xl font-semibold text-[#E5322D] tracking-tight" style={{ letterSpacing: '-0.04em' }}>
              {decode('UNLESS WE SORT IT.')}
            </p>
          </div>
        </section>

        {/* [03] PROTOCOL */}
        <section
          id="protocol"
          ref={protoRef}
          data-glitch
          className="relative z-10 min-h-[130vh] px-5 sm:px-10 lg:px-16 py-24 pointer-events-none"
        >
          <div className="max-w-7xl mx-auto"><div className="sticky top-24 max-w-xl space-y-6 rounded-2xl bg-black/55 backdrop-blur-sm p-5 -ml-5">
            <SectionTag n="03">THE PROTOCOL</SectionTag>
            <h2
              className="text-3xl sm:text-5xl lg:text-6xl font-semibold tracking-tight max-w-3xl"
              style={{ letterSpacing: '-0.04em' }}
            >
              {decode('ONE PHOTO. ONE CLASSIFICATION. THE RIGHT BIN.')}
            </h2>
            <ul className="flex flex-wrap gap-4 font-mono text-xs">
              {(['ORGANIC', 'RECYCLABLE', 'NON_RECYCLABLE'] as const).map((c) => (
                <li key={c} className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-black/60 px-3 py-1.5">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: CAT_COLOR[c] }} />
                  {CAT_LABEL[c]}
                </li>
              ))}
            </ul>
            <p className="text-sm text-zinc-300">
              {use3d ? 'Drag the globe. Tap any item to see its bin.' : 'Tap an item to see its bin.'}
            </p>
            {(!use3d || !show3d) && (
              <ul className="flex flex-wrap gap-2 pointer-events-auto">
                {WASTE_ITEMS.map((w) => (
                  <li key={w.name}>
                    <button
                      type="button"
                      onClick={() => void onPickItem(w)}
                      className="min-h-[44px] px-4 rounded-full border text-sm bg-black/60 hover:bg-white/10"
                      style={{ borderColor: CAT_COLOR[w.cat] }}
                    >
                      {w.name}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div></div>
        </section>
      </div>

      {pick && (
        <div
          role="dialog"
          aria-label={`${pick.item.name} sorting card`}
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 w-[min(92vw,22rem)] rounded-2xl border bg-[#0B0D10] p-4 shadow-2xl"
          style={{ borderColor: CAT_COLOR[pick.item.cat] }}
        >
          <button
            type="button"
            aria-label="Close card"
            onClick={() => setPick(null)}
            className="absolute top-1 right-1 h-11 w-11 flex items-center justify-center text-zinc-400 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
          <p className="font-mono text-[11px] tracking-widest text-zinc-400">ITEM</p>
          <p className="text-lg font-semibold">{pick.item.name}</p>
          <p className="text-sm mt-1" style={{ color: CAT_COLOR[pick.item.cat] }}>
            {CAT_LABEL[pick.item.cat]}
          </p>
          {pick.bin && (
            <p className="text-sm text-zinc-200 mt-1">
              Bin: <strong>{pick.bin}</strong>
              {pick.unverified && (
                <span className="ml-2 font-mono text-[10px] uppercase text-[#C9A227]">unverified</span>
              )}
            </p>
          )}
        </div>
      )}

      {/* [04] HOW IT WORKS */}
      <section id="how" data-glitch className="relative z-10 bg-black px-5 sm:px-10 lg:px-16 py-24 lg:py-32 border-t border-white/10">
        <div className="max-w-7xl mx-auto space-y-12">
          <div className="space-y-3">
            <SectionTag n="04">HOW IT WORKS</SectionTag>
            <h2 className="text-3xl sm:text-5xl font-semibold tracking-tight" style={{ letterSpacing: '-0.03em' }}>
              {decode('Five steps from photo to clock.')}
            </h2>
          </div>
          <ol className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {STEPS.map((s, i) => (
              <li key={s.title} className="rounded-2xl border border-white/10 bg-[#0B0D10] p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <s.icon className="w-5 h-5 text-[#6FBF73]" aria-hidden="true" />
                  <span className="font-mono text-[11px] text-zinc-400">STEP {String(i + 1).padStart(2, '0')}</span>
                </div>
                <h3 className="text-lg font-medium">{s.title}</h3>
                <p className="text-sm text-zinc-300 leading-relaxed">{s.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* [05] THE LAW */}
      <section id="law" data-glitch className="relative z-10 bg-black px-5 sm:px-10 lg:px-16 py-24 lg:py-32 border-t border-white/10">
        <div className="max-w-7xl mx-auto space-y-12">
          <div className="space-y-3">
            <SectionTag n="05">THE LAW</SectionTag>
            <h2 className="text-3xl sm:text-5xl font-semibold tracking-tight" style={{ letterSpacing: '-0.03em' }}>
              {decode('Four bins. One rulebook.')}
            </h2>
          </div>
          <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {BINS.map((b) => (
              <li key={b.name} className="rounded-2xl border bg-[#0B0D10] p-5 space-y-3" style={{ borderColor: `${b.color}66` }}>
                <p className="font-mono text-sm tracking-widest" style={{ color: b.color }}>
                  {b.name}
                </p>
                <p className="text-sm text-zinc-200 leading-relaxed">{b.examples}</p>
              </li>
            ))}
          </ul>
          <p className="text-xs text-zinc-400 max-w-2xl">
            Four-stream segregation under the SWM Rules 2026.{' '}
            <a href={SOURCES.law} target="_blank" rel="noopener noreferrer" className="underline text-[#8FA895] inline-block py-3">
              Source: PIB
            </a>
            . Local details we could not confirm are tagged unverified in the app.
          </p>
        </div>
      </section>

      {/* [06] LIVE NUMBERS */}
      <section id="live" data-glitch className="relative z-10 bg-black px-5 sm:px-10 lg:px-16 py-24 lg:py-32 border-t border-white/10">
        <div className="max-w-7xl mx-auto space-y-10">
          <div className="space-y-3">
            <SectionTag n="06">LIVE NUMBERS</SectionTag>
            <h2 className="text-3xl sm:text-5xl font-semibold tracking-tight" style={{ letterSpacing: '-0.03em' }}>
              {decode('What people have sorted so far.')}
            </h2>
          </div>
          {statsErr && <p className="text-sm text-zinc-300">Backend offline, so live numbers are unavailable right now.</p>}
          {noItems && <p className="text-xl text-white">No items sorted yet — be the first.</p>}
          {stats && !noItems && (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 tabular-nums">
              {[
                { label: 'Total scans', v: stats.total_scans, d: 0, suffix: '' },
                { label: 'Disposals logged', v: stats.confirmed_disposals, d: 0, suffix: '' },
                { label: 'Diversion rate', v: stats.diversion_rate * 100, d: 1, suffix: '%' },
                { label: 'Items teaching the model', v: stats.feedback_count, d: 0, suffix: '' },
              ].map((c) => (
                <div key={c.label} className="rounded-2xl border border-white/10 bg-[#0B0D10] p-5 space-y-1">
                  <p className="text-xs text-zinc-400">{c.label}</p>
                  <p className="text-3xl font-semibold">
                    <AnimatedNumber value={c.v} decimals={c.d} suffix={c.suffix} />
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* [07] PROOF */}
      <section id="proof" data-glitch className="relative z-10 bg-black px-5 sm:px-10 lg:px-16 py-24 lg:py-32 border-t border-white/10">
        <div className="max-w-7xl mx-auto space-y-10">
          <div className="space-y-3">
            <SectionTag n="07">PROOF</SectionTag>
            <h2 className="text-3xl sm:text-5xl font-semibold tracking-tight" style={{ letterSpacing: '-0.03em' }}>
              {decode('Measured, not promised.')}
            </h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-3xl tabular-nums">
            <div className="rounded-2xl border border-[#6FBF73]/30 bg-[#0B0D10] p-6">
              <p className="text-xs text-[#6FBF73]">Test accuracy</p>
              <p className="text-5xl font-semibold mt-1">{card.test.accuracy.toFixed(3)}</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-[#0B0D10] p-6">
              <p className="text-xs text-zinc-400">Test macro-F1</p>
              <p className="text-5xl font-semibold mt-1">{card.test.macro_f1.toFixed(3)}</p>
            </div>
          </div>
          <p className="text-sm text-zinc-300 max-w-2xl">
            Held-out test set of {card.test_split_images.toLocaleString()} images. Non-recyclable is the weakest class
            (precision {card.test.per_class.NON_RECYCLABLE.precision.toFixed(3)}), so uncertain items go to the agent
            instead of being guessed.
          </p>
          <button
            type="button"
            onClick={() => onEnterApp('model')}
            className="min-h-[48px] px-6 rounded-full border border-white/30 text-sm font-medium inline-flex items-center gap-2 hover:bg-white/10"
          >
            Read the model card <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </section>

      {/* [08] CTA + FOOTER */}
      <section id="cta" data-glitch className="relative z-10 bg-black px-5 sm:px-10 lg:px-16 py-28 lg:py-40 border-t border-white/10 text-center">
        <div className="max-w-4xl mx-auto space-y-8">
          <SectionTag n="08">FINAL PROTOCOL</SectionTag>
          <h2 className="text-4xl sm:text-7xl font-semibold tracking-tight" style={{ letterSpacing: '-0.04em' }}>
            {decode('TURN BACK THE CLOCK.')}
          </h2>
          <button
            type="button"
            onClick={() => onEnterApp('overview')}
            className="min-h-[52px] px-8 rounded-full bg-white text-black text-sm font-semibold inline-flex items-center gap-2 hover:bg-zinc-200"
          >
            INITIATE PROTOCOL <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </section>
      <footer className="relative z-10 bg-black px-5 sm:px-10 lg:px-16 py-10 border-t border-white/10 text-xs text-zinc-400">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
          <p>
            <span className="text-white font-semibold">ReChakra AI</span> · Team Doctor Doom · TEAM11 · Code505
          </p>
          <p>
            <a href={SOURCES.github} target="_blank" rel="noopener noreferrer" className="underline inline-block py-3 px-2">
              GitHub
            </a>
            {' · '}Data: Waste Classification dataset (Organic/Recyclable) and the trash class of Kaggle Garbage Classification
          </p>
        </div>
      </footer>
    </div>
  );
}

function clamp(v: number) {
  return Math.min(1, Math.max(0, v));
}
