import React from 'react';

interface SafeMarkdownProps {
  content: string;
}

/**
 * Renders lightweight markdown (**bold**, `inline code`, bullet lists, line breaks)
 * strictly as safe React elements — zero dangerouslySetInnerHTML.
 */
export const SafeMarkdown: React.FC<SafeMarkdownProps> = ({ content }) => {
  const lines = content.split('\n');

  const renderInline = (text: string): React.ReactNode[] => {
    const tokens = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
    return tokens.map((tok, idx) => {
      if (tok.startsWith('**') && tok.endsWith('**')) {
        return (
          <strong key={idx} className="font-semibold text-white">
            {tok.slice(2, -2)}
          </strong>
        );
      }
      if (tok.startsWith('`') && tok.endsWith('`')) {
        return (
          <code
            key={idx}
            className="px-1.5 py-0.5 rounded bg-white/10 text-emerald-300 font-mono text-[0.85em]"
          >
            {tok.slice(1, -1)}
          </code>
        );
      }
      return <React.Fragment key={idx}>{tok}</React.Fragment>;
    });
  };

  const blocks: React.ReactNode[] = [];
  let listBuffer: string[] = [];

  const flushList = (keySuffix: number) => {
    if (listBuffer.length === 0) return;
    blocks.push(
      <ul
        key={`ul-${keySuffix}`}
        className="space-y-1.5 my-2 pl-4 list-disc marker:text-emerald-400/70"
      >
        {listBuffer.map((item, idx) => (
          <li key={idx} className="text-sm leading-relaxed text-zinc-200">
            {renderInline(item)}
          </li>
        ))}
      </ul>
    );
    listBuffer = [];
  };

  lines.forEach((rawLine, index) => {
    const trimmed = rawLine.trim();
    if (trimmed.startsWith('- ') || trimmed.startsWith('• ')) {
      listBuffer.push(trimmed.slice(2));
    } else {
      flushList(index);
      if (trimmed.length === 0) {
        blocks.push(<div key={`sp-${index}`} className="h-2" />);
      } else {
        blocks.push(
          <p key={`p-${index}`} className="text-sm leading-relaxed text-zinc-200">
            {renderInline(trimmed)}
          </p>
        );
      }
    }
  });
  flushList(lines.length);

  return <div className="space-y-1">{blocks}</div>;
};
