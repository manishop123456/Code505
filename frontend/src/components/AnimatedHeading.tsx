import React, { useEffect, useState } from 'react';

interface AnimatedHeadingProps {
  text: string;
  initialDelay?: number;
  charDelay?: number;
  charDuration?: number;
  className?: string;
  style?: React.CSSProperties;
}

export const AnimatedHeading: React.FC<AnimatedHeadingProps> = ({
  text,
  initialDelay = 200,
  charDelay = 30,
  charDuration = 500,
  className = '',
  style,
}) => {
  const [triggered, setTriggered] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setTriggered(true);
    }, initialDelay);

    return () => window.clearTimeout(timer);
  }, [initialDelay]);

  const lines = text.split('\n');

  return (
    <h1 className={className} style={style}>
      {lines.map((line, lineIndex) => {
        const chars = Array.from(line);
        const lineLength = chars.length;

        return (
          <span key={lineIndex} className="block">
            {chars.map((char, charIndex) => {
              const delayMs =
                lineIndex * lineLength * charDelay + charIndex * charDelay;

              return (
                <span
                  key={`${lineIndex}-${charIndex}`}
                  className="inline-block transition-[opacity,transform] ease-out"
                  style={{
                    opacity: triggered ? 1 : 0,
                    transform: triggered ? 'translateX(0px)' : 'translateX(-18px)',
                    transitionDuration: `${charDuration}ms`,
                    transitionDelay: `${delayMs}ms`,
                  }}
                >
                  {char === ' ' ? '\u00A0' : char}
                </span>
              );
            })}
          </span>
        );
      })}
    </h1>
  );
};
