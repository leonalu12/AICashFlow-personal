import React from 'react';

const SECTION_TITLES = new Set([
  'ANALYSIS',
  'RISKS',
  'ACTION PLAN',
  'SUMMARY',
  'KEY METRICS'
]);

function getHighlightClass(isDark: boolean) {
  return isDark
    ? 'font-bold text-[#7aa7ff] bg-[#0b1f3a] px-1 rounded mx-0.5'
    : 'font-bold text-blue-600 bg-blue-50 px-1 rounded mx-0.5';
}

function tokenizeLine(line: string) {
  const tokenRegex =
    /(\bNZ\$(?:\d{1,3}(?:,\d{3})*|\d+)(?:\.\d+)?\b|\$(?:\d{1,3}(?:,\d{3})*|\d+)(?:\.\d+)?|\b\d+%\b|\b\d{4}-\d{2}-\d{2}\b|\b(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+\d{4}\b|"[^"]+")/g;
  return line.split(tokenRegex).filter((t) => t !== '');
}

function isSectionHeader(line: string) {
  const t = line.trim();
  if (!t) return false;
  if (SECTION_TITLES.has(t)) return true;
  return /^[A-Z][A-Z\s]{2,}$/.test(t) && t.length <= 28;
}

function shouldSkipHighlightLine(line: string) {
  const t = line.trim();
  // Do not highlight the main report title line like:
  // "Cash Flow Performance Insight (January 2026):"
  return /^Cash Flow Performance Insight\s*(?:\([^)]*\)|for\s+.+?)\s*:\s*$/i.test(t);
}

function isActionPlanLabelLine(line: string) {
  return /^Action Plan:\s*$/i.test(line.trim());
}

function splitEntities(text: string) {
  // Heuristic entity matcher for company/project/contract names:
  // - Title Case phrases with 2-6 words (e.g., "Warehouse Build Invoice", "EastBuild Construction")
  // - Optional common company suffixes
  const entityRegex =
    /(\b[A-Z][a-zA-Z0-9&.-]+(?:\s+[A-Z][a-zA-Z0-9&.-]+){1,5}(?:\s+(?:Ltd|Limited|Inc|LLC|Co|Company|Group|Holdings|Construction|Plumbing|Services|Service))?\b)/g;
  return text.split(entityRegex).filter((t) => t !== '');
}

function renderInline(line: string, isDark: boolean) {
  const highlightClass = getHighlightClass(isDark);
  const parts = tokenizeLine(line);

  return parts.map((part, idx) => {
    const isToken =
      part.startsWith('$') ||
      part.startsWith('NZ$') ||
      part.endsWith('%') ||
      /^\d{4}-\d{2}-\d{2}$/.test(part) ||
      /^(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+\d{4}$/.test(part) ||
      (part.startsWith('"') && part.endsWith('"'));

    if (!isToken) {
      const entityParts = splitEntities(part);
      if (entityParts.length <= 1) return <React.Fragment key={idx}>{part}</React.Fragment>;
      return (
        <React.Fragment key={idx}>
          {entityParts.map((ep, j) => {
            const isEntity = /\b[A-Z][a-zA-Z0-9&.-]+(?:\s+[A-Z][a-zA-Z0-9&.-]+){1,}/.test(ep);
            if (!isEntity) return <React.Fragment key={j}>{ep}</React.Fragment>;
            return (
              <span key={j} className={highlightClass}>
                {ep}
              </span>
            );
          })}
        </React.Fragment>
      );
    }
    return (
      <span key={idx} className={highlightClass}>
        {part}
      </span>
    );
  });
}

export function renderHighlightedInsightText(text: string, isDark: boolean) {
  const lines = String(text || '').split('\n');
  const elements: React.ReactNode[] = [];
  const titleLineClass = isDark
    ? 'text-[13px] bg-white/15 px-2 py-1 rounded'
    : 'text-[13px] bg-slate-300/80 px-2 py-1 rounded';

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i] ?? '';
    const trimmed = raw.trim();

    if (!trimmed) {
      elements.push(<div key={`spacer-${i}`} className="h-2" />);
      continue;
    }

    if (shouldSkipHighlightLine(trimmed)) {
      elements.push(
        <div key={`plain-${i}`} className={`leading-snug whitespace-pre-wrap inline-block ${titleLineClass}`}>
          {trimmed}
        </div>
      );
      continue;
    }

    if (isActionPlanLabelLine(trimmed)) {
      elements.push(
        <div key={`actionplan-label-${i}`} className={`leading-snug whitespace-pre-wrap inline-block ${titleLineClass}`}>
          {trimmed}
        </div>
      );
      // Match the visual gap of a blank line, but only if the next line isn't already blank.
      const next = (lines[i + 1] ?? '').trim();
      if (next) {
        elements.push(<div key={`actionplan-spacer-${i}`} className="h-2" />);
      }
      continue;
    }

    if (isSectionHeader(trimmed)) {
      elements.push(
        <div
          key={`section-${i}`}
          className="text-sm font-black uppercase mt-2 mb-1 tracking-wide border-b border-current/20 pb-1"
        >
          {trimmed}
        </div>
      );
      continue;
    }

    const bulletMatch = raw.match(/^(\s*[-•]\s+)(.*)$/);
    const content = bulletMatch ? bulletMatch[2] : raw;
    const prefix = bulletMatch ? bulletMatch[1] : '';

    const labelMatch = content.match(/^([^:]{2,40}):\s*(.*)$/);
    if (labelMatch) {
      const label = labelMatch[1];
      const rest = labelMatch[2] ?? '';
      elements.push(
        <div key={`line-${i}`} className="leading-snug whitespace-pre-wrap">
          {prefix}
          <span className="font-bold">{label}:</span> {renderInline(rest, isDark)}
        </div>
      );
      continue;
    }

    elements.push(
      <div key={`line-${i}`} className="leading-snug whitespace-pre-wrap">
        {prefix}
        {renderInline(content, isDark)}
      </div>
    );
  }

  return <>{elements}</>;
}


