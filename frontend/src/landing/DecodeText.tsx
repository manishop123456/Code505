import React, { useEffect, useRef, useState } from 'react';

const UP = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const LOW = 'abcdefghijklmnopqrstuvwxyz';
const DIG = '0123456789';

function scramble(ch: string): string {
  if (/[A-Z]/.test(ch)) return UP[Math.floor(Math.random() * UP.length)];
  if (/[a-z]/.test(ch)) return LOW[Math.floor(Math.random() * LOW.length)];
  if (/[0-9]/.test(ch)) return DIG[Math.floor(Math.random() * DIG.length)];
  return ch;
}

interface Props {
  text: string;
  as?: 'h1' | 'h2' | 'h3' | 'p' | 'span';
  className?: string;
  /** ms before the decode starts */
  delay?: number;
  reduced?: boolean;
}

/**
 * Heading "decode" effect. The real text is always the accessible name; words never break
 * mid-word (each word is an inline-block).
 */
export const DecodeText: React.FC<Props> = ({ text, as = 'span', className, delay = 0, reduced = false }) => {
  const Tag = as as React.ElementType;
  const ref = useRef<HTMLElement | null>(null);
  const [shown, setShown] = useState(text);
  const started = useRef(false);

  useEffect(() => {
    if (reduced) return;
    const el = ref.current;
    if (!el) return;
    setShown(text.replace(/[A-Za-z0-9]/g, scramble));
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting) || started.current) return;
        started.current = true;
        io.disconnect();
        const start = performance.now() + delay;
        const dur = 900;
        const tick = () => {
          const t = (performance.now() - start) / dur;
          if (t < 0) return void requestAnimationFrame(tick);
          if (t >= 1) return void setShown(text);
          const reveal = Math.floor(t * text.length);
          setShown(
            text
              .split('')
              .map((ch, i) => (i < reveal ? ch : scramble(ch)))
              .join('')
          );
          requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      },
      { threshold: 0.4 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [text, delay, reduced]);

  const words = shown.split(' ');
  return (
    <Tag ref={ref} className={className} aria-label={text}>
      <span aria-hidden="true">
        {words.map((w, i) => (
          <React.Fragment key={i}>
            <span className="inline-block whitespace-nowrap">{w}</span>
            {i < words.length - 1 ? ' ' : null}
          </React.Fragment>
        ))}
      </span>
    </Tag>
  );
};
