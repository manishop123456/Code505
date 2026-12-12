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
    const tokens = text.split(/(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\(https?:\/\/[^)\s]+\)|(?<![*\w])\*[^*\s][^*]*\*(?!\*))/g);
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
      const link = /^\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)$/.exec(tok);
      if (link) {
        return (
          <a key={idx} href={link[2]} target="_blank" rel="noopener noreferrer" className="underline text-emerald-300">
            {link[1]}
          </a>
        );
      }
      if (tok.length > 2 && tok.startsWith('*') && tok.endsWith('*')) {
        return <em key={idx}>{tok.slice(1, -1)}</em>;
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
    const numbered = /^\d+[.)]\s+(.*)$/.exec(trimmed);
    const heading = /^#{1,4}\s+(.*)$/.exec(trimmed);
    if (trimmed.startsWith('- ') || trimmed.startsWith('* ') || trimmed.startsWith('• ')) {
      listBuffer.push(trimmed.slice(2));
    } else if (numbered) {
      listBuffer.push(numbered[1]);
    } else if (heading) {
      flushList(index);
      blocks.push(
        <p key={`h-${index}`} className="text-sm font-semibold text-white pt-1">
          {renderInline(heading[1])}
        </p>
      );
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
