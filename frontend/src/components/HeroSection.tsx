import React from 'react';
import { AnimatedHeading } from './AnimatedHeading';
import { FadeIn } from './FadeIn';

interface HeroSectionProps {
  onStartChat: () => void;
  onExploreNow: () => void;
}

const VIDEO_URL =
  'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260403_050628_c4e32401-fab4-4a27-b7a8-6e9291cd5959.mp4';

export const HeroSection: React.FC<HeroSectionProps> = ({
  onStartChat,
  onExploreNow,
}) => {
  return (
    <section className="relative w-full min-h-screen flex flex-col overflow-hidden bg-black">
      {/* Raw full-screen background video — zero dark/gradient/semi-transparent overlays */}
      <video
        className="absolute inset-0 w-full h-full object-cover"
        src={VIDEO_URL}
        autoPlay
        loop
        muted
        playsInline
      />

      {/* Navbar */}
      <header className="relative z-10 px-6 md:px-12 lg:px-16 pt-6">
        <div className="liquid-glass rounded-xl px-4 py-2 flex items-center justify-between">
          <a
            href="#top"
            className="text-2xl font-semibold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            VEX
          </a>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-8 text-sm text-white"
          >
            <a
              href="#story"
              className="hover:text-gray-300 transition-colors whitespace-nowrap shrink-0"
            >
              Story
            </a>
            <a
              href="#investing"
              className="hover:text-gray-300 transition-colors whitespace-nowrap shrink-0"
            >
              Investing
            </a>
            <a
              href="#building"
              className="hover:text-gray-300 transition-colors whitespace-nowrap shrink-0"
            >
              Building
            </a>
            <a
              href="#advisory"
              className="hover:text-gray-300 transition-colors whitespace-nowrap shrink-0"
            >
              Advisory
            </a>
          </nav>

          <button
            type="button"
            onClick={onStartChat}
            className="bg-white text-black px-6 py-2 rounded-lg text-sm font-medium hover:bg-gray-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Start a Chat
          </button>
        </div>
      </header>

      {/* Hero Content (Bottom of viewport) */}
      <div className="relative z-10 px-6 md:px-12 lg:px-16 flex-1 flex flex-col justify-end pb-12 lg:pb-16">
        <div className="flex flex-col gap-8 lg:grid lg:grid-cols-2 lg:items-end">
          {/* Left Column - Main Content */}
          <div>
            <AnimatedHeading
              text={'Shaping tomorrow\nwith vision and action.'}
              initialDelay={200}
              charDelay={30}
              charDuration={500}
              className="text-4xl md:text-5xl lg:text-6xl xl:text-7xl font-normal mb-4 text-white leading-[1.05]"
              style={{ letterSpacing: '-0.04em' }}
            />

            <FadeIn delay={800} duration={1000}>
              <p className="text-base md:text-lg text-gray-300 mb-5">
                We back visionaries and craft ventures that define what comes next.
              </p>
            </FadeIn>

            <FadeIn delay={1200} duration={1000}>
              <div className="flex flex-wrap gap-4">
                <button
                  type="button"
                  onClick={onStartChat}
                  className="bg-white text-black px-8 py-3 rounded-lg font-medium hover:bg-gray-100 transition-colors whitespace-nowrap cursor-pointer"
                >
                  Start a Chat
                </button>
                <button
                  type="button"
                  onClick={onExploreNow}
                  className="liquid-glass border border-white/20 text-white px-8 py-3 rounded-lg font-medium hover:bg-white hover:text-black transition-colors whitespace-nowrap cursor-pointer"
                >
                  Explore Now
                </button>
              </div>
            </FadeIn>
          </div>

          {/* Right Column - Tag */}
          <div className="flex items-end justify-start lg:justify-end">
            <FadeIn delay={1400} duration={1000}>
              <div className="liquid-glass border border-white/20 px-6 py-3 rounded-xl">
                <p className="text-lg md:text-xl lg:text-2xl font-light text-white whitespace-nowrap">
                  Investing. Building. Advisory.
                </p>
              </div>
            </FadeIn>
          </div>
        </div>
      </div>
    </section>
  );
};
